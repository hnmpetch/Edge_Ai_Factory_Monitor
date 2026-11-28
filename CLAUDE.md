
# Project rules

## Goal
Build a single web app that controls the Mocking Machine rig over Web Serial
and shows the factory-monitor dashboard. Demo deadline is tight: keep scope small.

## Hard constraints (do not violate)
- Do NOT modify firmware, protocol.md, or anything under the original console.
  Original controller stays untouched as the fallback.
- Use the existing JS library in lib/mocking-machine (MockingMachineClient,
  WebSerialTransport). Do NOT reimplement framing, CRC, or payload codecs.
- Read docs/protocol.md, docs/api.md, docs/architecture.md before coding.
- Never auto-arm or auto-run. Connecting only calls .startStream().
  Arm/Run require an explicit operator confirmation dialog.
- A prominent Stop button (.stop()) must be visible at all times.
  Call .stop() on disconnect/unload as best effort. Do not assume firmware
  has a host-loss watchdog.

## Connection rules
- Register the heartbeat listener BEFORE .connect(), then wait for the first
  heartbeat before sending any request (opening USB serial can reset the ESP32).
- Baud must match firmware settings (115200/230400/460800/921600). If bytes arrive
  but no heartbeat, show a clear baud mismatch or port busy message.
- Telemetry u64/i64 fields are BigInt: convert before charting or JSON.stringify.
- Only one process may own the serial port.

## Scope (in)
Connection + status, profile select, Arm/Run/Stop, live telemetry,
dashboard integration, one-command startup, short README, intro page (static).
## Scope (out)
Calibration, characterization, tuning, profile editor, firmware changes.

## Workflow
- Test against a fake transport (CallbackTransport) first; real board only at the end,
  starting with read-only telemetry, then Stop, then low speed, no load, guard closed.
- Small commits per feature so any step can be reverted.
- Ask before adding dependencies. Keep UI simple; clarity over polish.

