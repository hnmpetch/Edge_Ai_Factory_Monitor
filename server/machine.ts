import {EventEmitter} from 'node:events';
import {
  CallbackTransport,
  MockingMachineClient,
  type RawHeartbeat,
  type RawProfile,
  type RawTelemetry,
  type Transport,
} from '@modulemore/mocking-machine-api';
import {SerialPort} from 'serialport';
import type {CommandName, MachineInfo, ProfileInfo, RigInfo, TelemetrySample} from '../shared/protocol.ts';
import {createSimTransport} from './simDevice.ts';

export const VALID_BAUDS = [115200, 230400, 460800, 921600];

export interface MachineOptions {
  simulated: boolean;
  serialPath?: string;
  baud: number;
}

const HEARTBEAT_LOST_MS = 3500;
const NO_HEARTBEAT_DIAGNOSIS_MS = 4000;
const RECONNECT_MS = 3000;

/** u64/i64 telemetry fields are BigInt: convert before they reach JSON or charts. */
export function toSample(t: RawTelemetry): TelemetrySample {
  return {
    timestampUs: Number(t.timestampUs),
    encoderCount: Number(t.encoderCount),
    desiredVelocityRadS: t.desiredVelocityRadS,
    measuredVelocityRadS: t.measuredVelocityRadS,
    controllerOutput: t.controllerOutput,
    currentA: t.currentA,
    supplyVoltageV: t.supplyVoltageV,
    faults: t.faults,
    profileId: t.profileId,
    state: t.state,
    pTerm: t.controllerProportionalTerm,
    iTerm: t.controllerIntegralTerm,
    dTerm: t.controllerDerivativeTerm,
    rotorPositionDeg: Number.isFinite(t.rotorPositionDeg) ? t.rotorPositionDeg : null,
    zeroIndexSequence: t.zeroIndexSequence,
    zeroIndexRejectedCount: t.zeroIndexRejectedCount,
  };
}

export function toProfileInfo(p: RawProfile): ProfileInfo {
  return {
    profileId: p.profileId,
    kind: p.kind,
    name: p.name,
    targetVelocityRadS: p.targetVelocityRadS,
    durationMs: p.durationMs,
  };
}

async function resolveSerialPath(preferred?: string): Promise<string | undefined> {
  if (preferred) return preferred;
  const ports = await SerialPort.list();
  return ports.find(p => /ttyUSB|ttyACM|usbserial|usbmodem|^COM/i.test(p.path))?.path;
}

function createSerialTransport(path: string, baudRate: number, onPortClose: () => void): Transport {
  const port = new SerialPort({path, baudRate, autoOpen: false});
  port.on('close', onPortClose);
  return new CallbackTransport({
    write: bytes =>
      new Promise<void>((resolve, reject) => port.write(Buffer.from(bytes), error => (error ? reject(error) : resolve()))),
    subscribe: (onData, onError) => {
      const data = (chunk: Buffer) => onData(new Uint8Array(chunk));
      port.on('data', data);
      port.on('error', onError);
      return () => {
        port.off('data', data);
        port.off('error', onError);
      };
    },
    open: () => new Promise<void>((resolve, reject) => port.open(error => (error ? reject(error) : resolve()))),
    close: () => new Promise<void>(resolve => (port.isOpen ? port.close(() => resolve()) : resolve())),
  });
}

/**
 * Owns the serial port and the single MockingMachineClient.
 * Connecting only syncs and starts the telemetry stream: it never arms or runs.
 */
export class Machine extends EventEmitter<{
  info: [MachineInfo];
  telemetry: [TelemetrySample];
  profiles: [ProfileInfo[]];
  rig: [RigInfo];
  log: [string];
}> {
  info: MachineInfo;
  profiles: ProfileInfo[] = [];
  rig: RigInfo | null = null;
  latest: TelemetrySample | null = null;

  #client: MockingMachineClient | null = null;
  #bytesSeen = false;
  #lastHeartbeatAt = 0;
  #openedAt = 0;
  #synced = false;
  #syncing = false;
  #stopped = false;
  #watchdog: ReturnType<typeof setInterval> | undefined;
  #reconnect: ReturnType<typeof setTimeout> | undefined;
  readonly #options: MachineOptions;

  constructor(options: MachineOptions) {
    super();
    this.#options = options;
    this.info = {
      status: 'connecting',
      detail: 'Starting',
      runState: 0,
      faults: 0,
      build: '',
      baud: options.baud,
      simulated: options.simulated,
    };
  }

  async start(): Promise<void> {
    this.#stopped = false;
    this.#watchdog = setInterval(() => this.#checkLink(), 1000);
    this.#watchdog.unref?.();
    await this.#open();
  }

  async shutdown(): Promise<void> {
    this.#stopped = true;
    clearInterval(this.#watchdog);
    clearTimeout(this.#reconnect);
    await this.safeStop();
    await this.#teardown();
  }

  /** Best-effort STOP (disarm). Never throws. Used on detach, shutdown and link loss. */
  async safeStop(): Promise<void> {
    if (!this.#client?.connected) return;
    try {
      await this.#client.stop({timeoutMs: 1500});
    } catch (error) {
      this.emit('log', `stop failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async command(command: CommandName, profileId?: number): Promise<string> {
    const client = this.#client;
    if (!client?.connected) throw new Error('Machine is not connected');
    if (command === 'stop') {
      await client.stop();
      return 'Stopped and disarmed';
    }
    if (this.info.status !== 'online') throw new Error(`Machine not ready (${this.info.status})`);
    switch (command) {
      case 'arm':
        await client.arm();
        return 'Armed';
      case 'run':
        await client.startRun();
        return 'Run started';
      case 'clearFaults':
        await client.clearFaults();
        return 'Faults cleared';
      case 'selectProfile':
        if (!Number.isInteger(profileId)) throw new Error('profileId required');
        await client.selectProfile(profileId as number);
        return `Profile ${profileId} selected`;
    }
  }

  #setInfo(patch: Partial<MachineInfo>): void {
    const next = {...this.info, ...patch};
    if (JSON.stringify(next) === JSON.stringify(this.info)) return;
    this.info = next;
    this.emit('info', this.info);
  }

  async #open(): Promise<void> {
    if (this.#stopped) return;
    this.#setInfo({status: 'connecting', detail: 'Opening serial port'});
    try {
      let transport: Transport;
      if (this.#options.simulated) {
        transport = createSimTransport();
      } else {
        const path = await resolveSerialPath(this.#options.serialPath);
        if (!path) throw new Error('No serial port found. Set SERIAL_PORT (for example /dev/ttyUSB0).');
        transport = createSerialTransport(path, this.#options.baud, () => this.#onPortClosed());
      }
      const client = new MockingMachineClient({transport});
      this.#client = client;
      this.#bytesSeen = false;
      this.#synced = false;
      this.#syncing = false;
      this.#lastHeartbeatAt = 0;
      this.#openedAt = Date.now();

      // Listeners go in BEFORE connect(): opening USB serial can reset the ESP32,
      // and no request may be sent until the first heartbeat arrives.
      transport.on('data', () => {
        this.#bytesSeen = true;
      });
      client.on('heartbeat', hb => this.#onHeartbeat(hb));
      client.on('telemetry', t => this.#onTelemetry(t));
      client.on('transportError', (error: Error) => this.emit('log', `transport error: ${error.message}`));
      client.on('text', (text: string) => this.emit('log', `console: ${text.trim()}`));

      await client.connect();
      this.#setInfo({status: 'waiting-heartbeat', detail: 'Port open, waiting for heartbeat'});
    } catch (error) {
      await this.#teardown();
      this.#setInfo({status: 'offline', detail: error instanceof Error ? error.message : String(error)});
      this.#scheduleReconnect();
    }
  }

  #onHeartbeat(hb: RawHeartbeat): void {
    this.#lastHeartbeatAt = Date.now();
    this.#setInfo({runState: hb.state, faults: hb.faults, build: hb.buildVersion});
    if (!this.#synced && !this.#syncing) void this.#sync();
  }

  // The board may reset right after the port opens and swallow early requests,
  // so (re)try the sync on each heartbeat until telemetry actually arrives.
  async #sync(): Promise<void> {
    const client = this.#client;
    if (!client) return;
    this.#syncing = true;
    try {
      await client.getSettings();
      const profiles = await client.getProfiles();
      this.profiles = profiles.map(toProfileInfo);
      this.emit('profiles', this.profiles);
      await this.#readRig(client);
      await client.startStream();
      this.#setInfo({detail: 'Streaming telemetry'});
    } catch (error) {
      this.emit('log', `sync failed, will retry on next heartbeat: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.#syncing = false;
    }
  }

  // Read-only rotor load / bearing metadata. Never fatal: older firmware may not answer.
  async #readRig(client: MockingMachineClient): Promise<void> {
    try {
      const load = await client.getLoadConfiguration();
      const bearing = await client.getBearingConfiguration();
      this.rig = {settingId: load.settingId, loads: load.loads, brokenBearing: bearing.brokenBearing};
      this.emit('rig', this.rig);
    } catch (error) {
      this.emit('log', `rig configuration unavailable: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  #onTelemetry(t: RawTelemetry): void {
    const sample = toSample(t);
    this.latest = sample;
    this.#synced = true;
    this.#setInfo({status: 'online', detail: 'Streaming telemetry', runState: sample.state, faults: sample.faults});
    this.emit('telemetry', sample);
  }

  #checkLink(): void {
    if (this.#stopped || !this.#client) return;
    const now = Date.now();
    if (this.#lastHeartbeatAt === 0) {
      if (now - this.#openedAt > NO_HEARTBEAT_DIAGNOSIS_MS && this.info.status === 'waiting-heartbeat') {
        this.#setInfo(
          this.#bytesSeen
            ? {status: 'baud-mismatch', detail: `Bytes are arriving but no heartbeat at ${this.#options.baud} baud. Baud mismatch: set BAUD to the firmware setting (${VALID_BAUDS.join('/')}).`}
            : {detail: 'No data from the board. Check the cable, SERIAL_PORT, or whether another program holds the port.'},
        );
      }
      return;
    }
    if (now - this.#lastHeartbeatAt > HEARTBEAT_LOST_MS && this.info.status === 'online') {
      this.#synced = false; // re-sync when the board comes back (it may have reset)
      this.#setInfo({status: 'waiting-heartbeat', detail: 'Heartbeat lost'});
      this.emit('log', 'heartbeat lost');
    } else if (now - this.#lastHeartbeatAt > HEARTBEAT_LOST_MS && this.info.status === 'waiting-heartbeat') {
      this.#lastHeartbeatAt = 0;
      this.#openedAt = now;
    }
  }

  #onPortClosed(): void {
    if (this.#stopped) return;
    this.emit('log', 'serial port closed');
    void this.#teardown().then(() => {
      this.#setInfo({status: 'offline', detail: 'Serial port closed (unplugged?)'});
      this.#scheduleReconnect();
    });
  }

  #scheduleReconnect(): void {
    if (this.#stopped) return;
    clearTimeout(this.#reconnect);
    this.#reconnect = setTimeout(() => void this.#open(), RECONNECT_MS);
  }

  async #teardown(): Promise<void> {
    const client = this.#client;
    this.#client = null;
    try {
      await client?.disconnect();
    } catch {
      // already closed
    }
  }
}
