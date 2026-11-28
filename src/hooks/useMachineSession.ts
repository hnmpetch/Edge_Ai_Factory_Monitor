import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SESSION_SECONDS,
  type ClientMessage,
  type CommandName,
  type MachineInfo,
  type RigInfo,
  type ServerMessage,
  type SessionInfo,
  type TelemetrySample,
} from '../../shared/protocol';
import {
  EMPTY_ROTOR_LOADS,
  runStateName,
  type MachineProfile,
  type ProtocolLogEntry,
  type RotorLoadEntry,
  type RunState,
  type TelemetrySampleRow,
} from '../data/dashboardData';

export const SESSION_DURATION_SEC = SESSION_SECONDS;

const HISTORY_LIMIT = 600; // ~12 s at 50 Hz
const FLUSH_MS = 66; // React updates at ~15 Hz; the buffer itself takes every sample
const COMMAND_TIMEOUT_MS = 8000;
const RECONNECT_MS = 2000;
const LOG_LIMIT = 200;

const IDLE_SAMPLE: TelemetrySampleRow = {
  timestampUs: 0,
  desiredVelocityRadS: 0,
  measuredVelocityRadS: 0,
  controllerOutput: 0,
  currentA: 0,
  supplyVoltageV: 0,
  rotorPositionDeg: 0,
  encoderCount: 0,
  zeroIndexSequence: 0,
  zeroIndexRejectedCount: 0,
  proportionalTerm: 0,
  integralTerm: 0,
  derivativeTerm: 0,
  state: 'DISARMED',
  faults: 0,
  bearingCondition: 'good',
};

export type LinkState = 'connecting' | 'open' | 'closed';

export interface CommandResult {
  ok: boolean;
  message: string;
}

function toRow(s: TelemetrySample, broken: boolean): TelemetrySampleRow {
  return {
    timestampUs: s.timestampUs,
    desiredVelocityRadS: s.desiredVelocityRadS,
    measuredVelocityRadS: s.measuredVelocityRadS,
    controllerOutput: s.controllerOutput,
    currentA: s.currentA,
    supplyVoltageV: s.supplyVoltageV,
    rotorPositionDeg: s.rotorPositionDeg ?? 0,
    encoderCount: s.encoderCount,
    zeroIndexSequence: s.zeroIndexSequence,
    zeroIndexRejectedCount: s.zeroIndexRejectedCount,
    proportionalTerm: s.pTerm,
    integralTerm: s.iTerm,
    derivativeTerm: s.dTerm,
    state: runStateName(s.state),
    faults: s.faults,
    bearingCondition: broken ? 'broken' : 'good',
  };
}

function wsUrl(): string {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws`;
}

/**
 * Browser side of the host server. The server owns the serial port and decides who
 * may control the machine: this hook only mirrors its state and forwards commands.
 */
export function useMachineSession() {
  const [link, setLink] = useState<LinkState>('connecting');
  const [machine, setMachine] = useState<MachineInfo | null>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [profiles, setProfiles] = useState<MachineProfile[]>([]);
  const [rig, setRig] = useState<RigInfo | null>(null);
  const [latestSample, setLatestSample] = useState<TelemetrySampleRow>(IDLE_SAMPLE);
  const [historyBuffer, setHistoryBuffer] = useState<TelemetrySampleRow[]>([]);
  const [telemetryHz, setTelemetryHz] = useState(0);
  const [runtimeProfileId, setRuntimeProfileId] = useState(0);
  const [protocolLogs, setProtocolLogs] = useState<ProtocolLogEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<SessionInfo | null>(null);
  const rigRef = useRef<RigInfo | null>(null);
  const bufferRef = useRef<TelemetrySampleRow[]>([]);
  const latestRef = useRef<TelemetrySampleRow>(IDLE_SAMPLE);
  const profileIdRef = useRef(0);
  const dirtyRef = useRef(false);
  const rateCountRef = useRef(0);
  const logIdRef = useRef(1);
  const bootRef = useRef(Date.now());
  const pendingRef = useRef(new Map<string, (r: CommandResult) => void>());

  const appendLog = useCallback((direction: ProtocolLogEntry['direction'], message: string) => {
    const seconds = (Date.now() - bootRef.current) / 1000;
    const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
    const entry: ProtocolLogEntry = { id: logIdRef.current++, time, direction, message };
    setProtocolLogs((prev) => [...prev.slice(-(LOG_LIMIT - 1)), entry]);
  }, []);

  const sendRaw = useCallback((message: ClientMessage): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(message));
    return true;
  }, []);

  useEffect(() => {
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let lastRole: string | null = null;
    let lastStatus: string | null = null;

    const handle = (message: ServerMessage) => {
      switch (message.type) {
        case 'ping':
          sendRaw({ type: 'pong' });
          break;
        case 'machine':
          setMachine(message.machine);
          if (message.machine.status !== lastStatus) {
            lastStatus = message.machine.status;
            appendLog('SYS', `Machine ${message.machine.status}: ${message.machine.detail}`);
          }
          break;
        case 'session':
          sessionRef.current = message.session;
          setSession(message.session);
          if (message.session.role !== lastRole) {
            lastRole = message.session.role;
            const extra =
              message.session.role === 'waiting'
                ? ` (position ${message.session.position})`
                : message.session.detachedReason
                ? ` (${message.session.detachedReason})`
                : '';
            appendLog('SYS', `Session role: ${message.session.role}${extra}`);
          }
          break;
        case 'profiles':
          setProfiles(message.profiles);
          break;
        case 'rig':
          rigRef.current = message.rig;
          setRig(message.rig);
          break;
        case 'telemetry': {
          const row = toRow(message.sample, rigRef.current?.brokenBearing ?? false);
          latestRef.current = row;
          profileIdRef.current = message.sample.profileId;
          const buffer = bufferRef.current;
          buffer.push(row);
          if (buffer.length > HISTORY_LIMIT) buffer.splice(0, buffer.length - HISTORY_LIMIT);
          dirtyRef.current = true;
          rateCountRef.current++;
          break;
        }
        case 'ack': {
          const resolve = pendingRef.current.get(message.requestId);
          if (resolve) {
            pendingRef.current.delete(message.requestId);
            resolve({ ok: message.ok, message: message.message });
          }
          break;
        }
      }
    };

    const open = () => {
      if (disposed) return;
      setLink('connecting');
      const ws = new WebSocket(wsUrl());
      wsRef.current = ws;
      ws.onopen = () => {
        setLink('open');
        appendLog('SYS', 'Connected to host server');
      };
      ws.onmessage = (event) => {
        try {
          handle(JSON.parse(String(event.data)) as ServerMessage);
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        if (disposed) return;
        setLink('closed');
        sessionRef.current = null;
        setSession(null);
        lastRole = null;
        for (const resolve of pendingRef.current.values()) resolve({ ok: false, message: 'Connection lost' });
        pendingRef.current.clear();
        appendLog('SYS', 'Host connection lost, retrying');
        retryTimer = setTimeout(open, RECONNECT_MS);
      };
    };
    open();

    // React state is flushed at ~15 Hz so 50 Hz telemetry doesn't re-render every sample.
    const flush = setInterval(() => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      setLatestSample(latestRef.current);
      setRuntimeProfileId(profileIdRef.current);
      setHistoryBuffer(bufferRef.current.slice());
    }, FLUSH_MS);
    const rate = setInterval(() => {
      setTelemetryHz(rateCountRef.current);
      rateCountRef.current = 0;
    }, 1000);

    // Best effort STOP when leaving. The server also stops the rig when the socket closes.
    const onLeave = () => {
      if (sessionRef.current?.role === 'controller') {
        sendRaw({ type: 'command', requestId: 'unload', command: 'stop' });
      }
    };
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('beforeunload', onLeave);

    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      clearInterval(flush);
      clearInterval(rate);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('beforeunload', onLeave);
      onLeave();
      wsRef.current?.close();
    };
  }, [appendLog, sendRaw]);

  const command = useCallback(
    (name: CommandName, profileId?: number): Promise<CommandResult> => {
      const requestId = `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return new Promise<CommandResult>((resolve) => {
        const timer = setTimeout(() => {
          pendingRef.current.delete(requestId);
          resolve({ ok: false, message: 'No reply from host' });
        }, COMMAND_TIMEOUT_MS);
        pendingRef.current.set(requestId, (result) => {
          clearTimeout(timer);
          appendLog('RX', `${name}: ${result.ok ? 'OK' : 'REFUSED'} · ${result.message}`);
          resolve(result);
        });
        appendLog('TX', profileId === undefined ? name : `${name} ${profileId}`);
        if (!sendRaw({ type: 'command', requestId, command: name, profileId })) {
          clearTimeout(timer);
          pendingRef.current.delete(requestId);
          appendLog('RX', `${name}: not connected`);
          resolve({ ok: false, message: 'Not connected to host' });
        }
      });
    },
    [appendLog, sendRaw]
  );

  const role = session?.role ?? null;
  const rotorLoads: RotorLoadEntry[] = rig
    ? EMPTY_ROTOR_LOADS.map((slot) => rig.loads.find((l) => l.slotId === slot.slotId) ?? slot)
    : EMPTY_ROTOR_LOADS;
  const runState: RunState = runStateName(machine?.runState ?? 0);

  return {
    link,
    machine,
    machineReady: machine?.status === 'online',
    session,
    role,
    isController: role === 'controller',
    isWaiting: role === 'waiting',
    isIdle: role === 'idle',
    queuePosition: session?.position ?? 0,
    queueLength: session?.queueLength ?? 0,
    sessionRemainingSec: session?.secondsLeft ?? 0,
    detachedReason: session?.detachedReason ?? null,
    runState,
    faults: machine?.faults ?? 0,
    latestSample,
    historyBuffer,
    telemetryHz,
    profiles,
    runtimeProfileId,
    rotorLoads,
    loadSettingId: rig?.settingId ?? 0,
    bearingCondition: (rig?.brokenBearing ? 'broken' : 'good') as 'good' | 'broken',
    protocolLogs,
    arm: () => command('arm'),
    run: () => command('run'),
    stop: () => command('stop'),
    clearFaults: () => command('clearFaults'),
    selectProfile: (profileId: number) => command('selectProfile', profileId),
    detach: () => void sendRaw({ type: 'detach' }),
    requestControl: () => void sendRaw({ type: 'request-control' }),
  };
}

