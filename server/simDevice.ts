import {
  CallbackTransport,
  FrameParser,
  MessageId,
  ProfileKind,
  RunState,
  encodeFrame,
  encodeProfile,
  type Frame,
  type Transport,
} from '@modulemore/mocking-machine-api';

// Fake rig for --sim and tests. It speaks real frames (framing/CRC come from the library)
// and follows the firmware rules: ARM first, RUN only from ARMED, STOP disarms,
// telemetry only after START_STREAM, a heartbeat every second.

const RESULT_OK = 0;
const RESULT_INVALID_MESSAGE = 1;
const RESULT_UNSAFE_STATE = 4;
const COUNTS_PER_REV = 184;

const PROFILES = [
  {profileId: 1, kind: ProfileKind.RAMP, name: 'Nominal Ramp', targetVelocityRadS: 20, durationMs: 15000},
  {profileId: 2, kind: ProfileKind.SINE, name: 'Excitation Sine', targetVelocityRadS: 0, durationMs: 20000, sineMeanRadS: 15, sineAmplitudeRadS: 5, sineFrequencyHz: 0.5},
  {profileId: 3, kind: ProfileKind.WAYPOINTS, name: 'Multi-Step', targetVelocityRadS: 0, durationMs: 12000, points: [
    {timeMs: 0, velocityRadS: 5}, {timeMs: 4000, velocityRadS: 15}, {timeMs: 8000, velocityRadS: 10}, {timeMs: 12000, velocityRadS: 0},
  ]},
];

export interface SimOptions {
  /** Delay before the first heartbeat, mimicking the ESP32 reset when the port opens. */
  bootDelayMs?: number;
  streamRateHz?: number;
}

export function createSimTransport(options: SimOptions = {}): Transport {
  const bootDelayMs = options.bootDelayMs ?? 400;
  const streamRateHz = options.streamRateHz ?? 50;
  const parser = new FrameParser();
  let emitData: ((bytes: Uint8Array) => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let bootTimer: ReturnType<typeof setTimeout> | undefined;
  let telemetryTimer: ReturnType<typeof setInterval> | undefined;

  let state: number = RunState.DISARMED;
  let faults = 0;
  let selectedProfile = 1;
  let desired = 0;
  let measured = 0;
  let positionDeg = 0;
  let encoderCount = 0;
  let runStartedAt = 0;
  const startedAt = Date.now();

  const send = (messageId: number, payload: Uint8Array, sequence: number) =>
    emitData?.(encodeFrame(messageId, payload, {sequence}));
  const ack = (requestId: number, sequence: number, result = RESULT_OK) => {
    const payload = new Uint8Array(3);
    const view = new DataView(payload.buffer);
    view.setUint16(0, requestId, true);
    view.setUint8(2, result);
    send(MessageId.ACK, payload, sequence);
  };

  const heartbeat = () => {
    const payload = new Uint8Array(65);
    const view = new DataView(payload.buffer);
    view.setBigUint64(0, BigInt(Date.now() - startedAt) * 1000n, true);
    view.setUint32(4, 28, true);
    view.setUint32(8, 0, true);
    view.setUint32(12, faults, true);
    view.setUint8(16, state);
    payload.set(new TextEncoder().encode('sim-0.1'), 17);
    send(MessageId.HEARTBEAT, payload, 0);
  };

  const settings = () => {
    const payload = new Uint8Array(240);
    const view = new DataView(payload.buffer);
    view.setUint32(0, 28, true);
    view.setUint32(4, 115200, true);
    view.setUint32(8, 2000, true);
    view.setUint32(12, COUNTS_PER_REV, true);
    view.setUint16(16, streamRateHz, true);
    view.setUint16(18, selectedProfile, true);
    return payload;
  };

  const desiredFor = (elapsedMs: number): number => {
    const profile = PROFILES.find(p => p.profileId === selectedProfile) ?? PROFILES[0];
    if (profile.kind === ProfileKind.RAMP) {
      return profile.targetVelocityRadS * Math.min(1, elapsedMs / 3000);
    }
    if (profile.kind === ProfileKind.SINE) {
      return (profile.sineMeanRadS ?? 0) + (profile.sineAmplitudeRadS ?? 0) * Math.sin(2 * Math.PI * (profile.sineFrequencyHz ?? 0) * (elapsedMs / 1000));
    }
    const points = profile.points ?? [];
    for (let i = 1; i < points.length; i++) {
      if (elapsedMs <= points[i].timeMs) {
        const a = points[i - 1];
        const b = points[i];
        return a.velocityRadS + ((b.velocityRadS - a.velocityRadS) * (elapsedMs - a.timeMs)) / (b.timeMs - a.timeMs);
      }
    }
    return 0;
  };

  const telemetry = () => {
    const dt = 1 / streamRateHz;
    if (state === RunState.RUNNING) {
      const elapsed = Date.now() - runStartedAt;
      const profile = PROFILES.find(p => p.profileId === selectedProfile) ?? PROFILES[0];
      if (elapsed >= profile.durationMs) {
        state = RunState.DISARMED; // profile completion disarms
        desired = 0;
      } else {
        desired = desiredFor(elapsed);
      }
    }
    measured += (desired - measured) * Math.min(1, dt * 6) + (state === RunState.RUNNING ? (Math.random() - 0.5) * 0.15 : 0);
    positionDeg = (positionDeg + ((measured * dt * 180) / Math.PI) + 360) % 360;
    encoderCount += Math.round(((measured * dt) / (2 * Math.PI)) * COUNTS_PER_REV);

    const payload = new Uint8Array(84);
    const view = new DataView(payload.buffer);
    view.setBigUint64(0, BigInt(Date.now() - startedAt) * 1000n, true);
    view.setBigUint64(8, 0n, true);
    view.setBigInt64(16, BigInt(encoderCount), true);
    view.setBigInt64(24, 0n, true);
    view.setFloat32(32, desired, true);
    view.setFloat32(36, measured, true);
    view.setFloat32(40, Math.max(-1, Math.min(1, desired / 40)), true);
    view.setFloat32(44, 0.25 + Math.abs(measured) * 0.03, true);
    view.setFloat32(48, 12 - Math.abs(measured) * 0.01, true);
    view.setUint32(52, faults, true);
    view.setUint16(56, selectedProfile, true);
    view.setUint8(58, 0);
    view.setUint8(59, state);
    view.setFloat32(72, positionDeg, true);
    view.setUint32(76, 1, true);
    view.setUint32(80, 0, true);
    send(MessageId.TELEMETRY, payload, 0);
  };

  const handle = (frame: Frame) => {
    const {messageId, sequence} = frame;
    switch (messageId) {
      case MessageId.GET_SETTINGS:
        send(MessageId.SETTINGS, settings(), sequence);
        break;
      case MessageId.GET_PROFILES:
        for (const profile of PROFILES) send(MessageId.PROFILE_CONFIGURATION, encodeProfile(profile), sequence);
        break;
      case MessageId.GET_LOAD_CONFIGURATION: {
        const payload = new Uint8Array(86);
        const view = new DataView(payload.buffer);
        view.setUint8(0, 1);
        view.setUint8(1, 12);
        for (let slot = 0; slot < 12; slot++) {
          view.setUint8(2 + slot * 7, slot);
          view.setUint16(3 + slot * 7, slot * 30, true);
          view.setFloat32(5 + slot * 7, slot === 0 ? 4 : slot === 4 ? 2 : 0, true);
        }
        send(MessageId.LOAD_CONFIGURATION, payload, sequence);
        break;
      }
      case MessageId.GET_BEARING_CONFIGURATION:
        send(MessageId.BEARING_CONFIGURATION, Uint8Array.of(1, 0), sequence);
        break;
      case MessageId.START_STREAM:
        ack(messageId, sequence);
        if (!telemetryTimer) telemetryTimer = setInterval(telemetry, 1000 / streamRateHz);
        break;
      case MessageId.STOP_STREAM:
        ack(messageId, sequence);
        clearInterval(telemetryTimer);
        telemetryTimer = undefined;
        break;
      case MessageId.ARM:
        if (state === RunState.FAULT || faults !== 0) ack(messageId, sequence, RESULT_UNSAFE_STATE);
        else {
          state = RunState.ARMED;
          ack(messageId, sequence);
        }
        break;
      case MessageId.START_RUN:
        if (state !== RunState.ARMED) ack(messageId, sequence, RESULT_UNSAFE_STATE);
        else {
          state = RunState.RUNNING;
          runStartedAt = Date.now();
          ack(messageId, sequence);
        }
        break;
      case MessageId.STOP_RUN:
        state = RunState.DISARMED;
        desired = 0;
        ack(messageId, sequence);
        break;
      case MessageId.CLEAR_FAULTS:
        faults = 0;
        if (state === RunState.FAULT) state = RunState.DISARMED;
        ack(messageId, sequence);
        break;
      case MessageId.SELECT_PROFILE: {
        const id = new DataView(frame.payload.buffer, frame.payload.byteOffset, frame.payload.byteLength).getUint16(0, true);
        if (PROFILES.some(p => p.profileId === id) && state !== RunState.RUNNING) {
          selectedProfile = id;
          ack(messageId, sequence);
        } else ack(messageId, sequence, RESULT_UNSAFE_STATE);
        break;
      }
      default:
        ack(messageId, sequence, RESULT_INVALID_MESSAGE);
    }
  };

  parser.on('frame', handle);

  return new CallbackTransport({
    write: bytes => parser.push(bytes),
    subscribe: onData => {
      emitData = onData;
      return () => {
        emitData = null;
      };
    },
    open: () => {
      bootTimer = setTimeout(() => {
        heartbeat();
        heartbeatTimer = setInterval(heartbeat, 1000);
      }, bootDelayMs);
    },
    close: () => {
      clearTimeout(bootTimer);
      clearInterval(heartbeatTimer);
      clearInterval(telemetryTimer);
      telemetryTimer = undefined;
    },
  });
}
