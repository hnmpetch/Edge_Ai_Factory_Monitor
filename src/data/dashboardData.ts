import { FaultFlag, RunState as LibRunState } from '@modulemore/mocking-machine-api';

// UI-side types for the live dashboard. Framing, CRC and payload codecs live in
// lib/mocking-machine on the host server; nothing here talks to the wire.

export type RunState = 'DISARMED' | 'ARMED' | 'RUNNING' | 'FAULT';

/** Maps the library's numeric RunState (0..3) to the names the UI uses. */
export function runStateName(state: number): RunState {
  switch (state) {
    case LibRunState.ARMED:
      return 'ARMED';
    case LibRunState.RUNNING:
      return 'RUNNING';
    case LibRunState.FAULT:
      return 'FAULT';
    default:
      return 'DISARMED';
  }
}

export type ProfileKind = 0 | 1 | 2; // 0 RAMP, 1 SINE, 2 WAYPOINTS

export const PROFILE_KIND_LABEL: Record<number, string> = { 0: 'Ramp', 1: 'Sine', 2: 'Waypoints' };

export interface MachineProfile {
  profileId: number;
  kind: number;
  name: string;
  targetVelocityRadS: number;
  durationMs: number;
}

export interface RotorLoadEntry {
  slotId: number;
  positionDeg: number;
  strength: number; // 0 = empty, 1..10 = weight label
}

export interface TelemetrySampleRow {
  timestampUs: number;
  desiredVelocityRadS: number;
  measuredVelocityRadS: number;
  controllerOutput: number;
  currentA: number;
  supplyVoltageV: number;
  rotorPositionDeg: number;
  encoderCount: number;
  zeroIndexSequence: number;
  zeroIndexRejectedCount: number;
  proportionalTerm: number;
  integralTerm: number;
  derivativeTerm: number;
  state: RunState;
  faults: number;
  bearingCondition: 'good' | 'broken';
}

export interface ProtocolLogEntry {
  id: number;
  time: string;
  direction: 'TX' | 'RX' | 'SYS';
  message: string;
}

export const FAULT_FLAG_DEFS = [
  { bit: FaultFlag.CONTROL_OVERRUN, name: 'CONTROL_OVERRUN', label: 'Control Deadline Overrun' },
  { bit: FaultFlag.DRIVER_DIAGNOSTIC, name: 'DRIVER_DIAGNOSTIC', label: 'EN/DIAG Driver Fault' },
  { bit: FaultFlag.OVER_CURRENT, name: 'OVER_CURRENT', label: 'Software Overcurrent Trip' },
  { bit: FaultFlag.ENCODER_TIMEOUT, name: 'ENCODER_TIMEOUT', label: 'Encoder Activity Watchdog' },
  { bit: FaultFlag.INVALID_CONFIGURATION, name: 'INVALID_CONFIGURATION', label: 'Invalid Configuration' },
  { bit: FaultFlag.UNDER_VOLTAGE, name: 'UNDER_VOLTAGE', label: 'VIN Undervoltage (<5.5 V)' },
  { bit: FaultFlag.OVER_VOLTAGE, name: 'OVER_VOLTAGE', label: 'VIN Overvoltage (>16.0 V)' },
] as const;

/** Shown until the machine reports its real rotor configuration. */
export const EMPTY_ROTOR_LOADS: RotorLoadEntry[] = Array.from({ length: 12 }, (_, slotId) => ({
  slotId,
  positionDeg: slotId * 30,
  strength: 0,
}));

/** Firmware limit used only to scale the velocity chart axis. */
export const CHART_MAX_VELOCITY_RAD_S = 150;
