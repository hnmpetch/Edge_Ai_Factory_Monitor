// Hand-written minimal typings for lib/mocking-machine (the library ships no .d.ts).
// Only the surface this app uses is declared. u64/i64 telemetry fields are BigInt.
declare module '@modulemore/mocking-machine-api' {
  export const MessageId: Readonly<Record<string, number>>;
  export const RunState: Readonly<{DISARMED: 0; ARMED: 1; RUNNING: 2; FAULT: 3}>;
  export const FaultFlag: Readonly<Record<string, number>>;
  export const ProfileKind: Readonly<{RAMP: 0; SINE: 1; WAYPOINTS: 2}>;

  export interface RawTelemetry {
    timestampUs: bigint;
    lastZeroTimestampUs: bigint;
    encoderCount: bigint;
    lastZeroEncoderCount: bigint;
    desiredVelocityRadS: number;
    measuredVelocityRadS: number;
    controllerOutput: number;
    currentA: number;
    supplyVoltageV: number;
    faults: number;
    profileId: number;
    loadSettingId: number;
    state: number;
    controllerProportionalTerm: number;
    controllerIntegralTerm: number;
    controllerDerivativeTerm: number;
    rotorPositionDeg: number;
    zeroIndexSequence: number;
    zeroIndexRejectedCount: number;
  }

  export interface RawHeartbeat {
    uptimeUs: bigint;
    settingsSchema: number;
    faults: number;
    state: number;
    buildVersion: string;
  }

  export interface RawProfile {
    profileId: number;
    kind: number;
    name: string;
    targetVelocityRadS: number;
    sineMeanRadS: number;
    sineAmplitudeRadS: number;
    sineFrequencyHz: number;
    durationMs: number;
    points: Array<{timeMs: number; velocityRadS: number}>;
  }

  export interface RawSettings {
    baud: number;
    streamRateHz: number;
    selectedProfileId: number;
    maximumVelocityRadS: number;
    [key: string]: unknown;
  }

  export interface Transport {
    on(event: string, listener: (value?: any) => void): () => void;
    emit?(event: string, value?: unknown): void;
    open?(): Promise<void>;
    close?(): Promise<void>;
    write(bytes: Uint8Array): Promise<void>;
  }

  export interface Frame {
    messageId: number;
    sequence: number;
    flags: number;
    payload: Uint8Array;
  }

  export class MockingMachineClient {
    constructor(options: {transport: Transport; requestTimeoutMs?: number; initialSequence?: number});
    readonly connected: boolean;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    on(event: 'heartbeat', fn: (v: RawHeartbeat) => void): () => void;
    on(event: 'telemetry', fn: (v: RawTelemetry) => void): () => void;
    on(event: 'disconnect' | 'transportError' | 'protocolError', fn: (v?: any) => void): () => void;
    on(event: 'text', fn: (v: string) => void): () => void;
    on(event: string, fn: (v: any) => void): () => void;
    getSettings(options?: {timeoutMs?: number}): Promise<RawSettings>;
    getProfiles(options?: {settleMs?: number}): Promise<RawProfile[]>;
    getLoadConfiguration(options?: {timeoutMs?: number}): Promise<{settingId: number; loads: Array<{slotId: number; positionDeg: number; strength: number}>}>;
    getBearingConfiguration(options?: {timeoutMs?: number}): Promise<{settingId: number; brokenBearing: boolean}>;
    startStream(): Promise<unknown>;
    stopStream(): Promise<unknown>;
    arm(options?: {timeoutMs?: number}): Promise<unknown>;
    startRun(options?: {timeoutMs?: number}): Promise<unknown>;
    stop(options?: {timeoutMs?: number}): Promise<unknown>;
    clearFaults(options?: {timeoutMs?: number}): Promise<unknown>;
    selectProfile(profileId: number): Promise<unknown>;
  }

  export class CallbackTransport implements Transport {
    constructor(options: {
      write: (bytes: Uint8Array) => void | Promise<void>;
      subscribe: (onData: (bytes: Uint8Array) => void, onError: (error: Error) => void) => (() => void | Promise<void>) | void;
      open?: () => void | Promise<void>;
      close?: () => void | Promise<void>;
    });
    on(event: string, listener: (value?: any) => void): () => void;
    open(): Promise<void>;
    close(): Promise<void>;
    write(bytes: Uint8Array): Promise<void>;
  }

  export class FrameParser {
    on(event: 'frame', fn: (frame: Frame) => void): () => void;
    on(event: string, fn: (v: any) => void): () => void;
    push(bytes: Uint8Array): void;
  }

  export function encodeFrame(
    messageId: number,
    payload?: Uint8Array,
    options?: {sequence?: number; flags?: number},
  ): Uint8Array;
  export function encodeProfile(profile: Partial<RawProfile> & {profileId: number; kind: number; name: string; durationMs: number}): Uint8Array;
}
