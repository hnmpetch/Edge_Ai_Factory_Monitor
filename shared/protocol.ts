// WebSocket protocol between the host server and browser clients.
// Plain JSON only: every u64/i64 machine field is converted to Number on the server.

export type MachineStatus =
  | 'connecting' // opening the serial port
  | 'waiting-heartbeat' // port open, waiting for the first heartbeat (board may be resetting)
  | 'online' // heartbeat seen, telemetry streaming
  | 'baud-mismatch' // bytes arrive but no valid heartbeat
  | 'offline'; // port closed / not available

export interface MachineInfo {
  status: MachineStatus;
  detail: string;
  /** RunState from the library: 0 DISARMED, 1 ARMED, 2 RUNNING, 3 FAULT. */
  runState: number;
  faults: number;
  build: string;
  baud: number;
  simulated: boolean;
}

export interface TelemetrySample {
  timestampUs: number;
  encoderCount: number;
  desiredVelocityRadS: number;
  measuredVelocityRadS: number;
  controllerOutput: number;
  currentA: number;
  supplyVoltageV: number;
  faults: number;
  profileId: number;
  state: number;
  pTerm: number;
  iTerm: number;
  dTerm: number;
  /** null when the firmware does not report rotor position. */
  rotorPositionDeg: number | null;
  zeroIndexSequence: number;
  zeroIndexRejectedCount: number;
}

export interface ProfileInfo {
  profileId: number;
  /** ProfileKind: 0 RAMP, 1 SINE, 2 WAYPOINTS. */
  kind: number;
  name: string;
  targetVelocityRadS: number;
  durationMs: number;
}

export interface RigInfo {
  settingId: number;
  /** Rotor load slots (read-only here: editing is out of scope). */
  loads: Array<{slotId: number; positionDeg: number; strength: number}>;
  brokenBearing: boolean;
}

export type Role = 'controller' | 'waiting' | 'idle';
export type DetachReason = 'timeout' | 'detach' | 'connection-lost';

export interface SessionInfo {
  clientId: string;
  role: Role;
  /** 0 for controller and idle clients, 1-based for waiting clients. */
  position: number;
  queueLength: number;
  /** Seconds left in the controller's session; null while waiting or idle. */
  secondsLeft: number | null;
  /** Why an idle client lost control (null if it never had it). */
  detachedReason: DetachReason | null;
}

export type CommandName = 'arm' | 'run' | 'stop' | 'clearFaults' | 'selectProfile';

export type ServerMessage =
  | {type: 'machine'; machine: MachineInfo}
  | {type: 'telemetry'; sample: TelemetrySample}
  | {type: 'profiles'; profiles: ProfileInfo[]}
  | {type: 'rig'; rig: RigInfo}
  | {type: 'session'; session: SessionInfo}
  | {type: 'ack'; requestId: string; command: CommandName; ok: boolean; message: string}
  | {type: 'ping'};

export type ClientMessage =
  | {type: 'command'; requestId: string; command: CommandName; profileId?: number}
  | {type: 'detach'}
  | {type: 'request-control'}
  | {type: 'pong'};

export const SESSION_SECONDS = 5 * 60;
export const PING_INTERVAL_MS = 2000;
export const PONG_TIMEOUT_MS = 5000;
