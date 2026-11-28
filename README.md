# Edge AI Factory Monitor

Web console for the Mocking Machine rig. A small Node **host server** on the laptop
that has the USB cable owns the serial port. Anyone who opens the host's URL controls
the machine through it, **one operator at a time**. Everyone else waits in a queue
with a live view they can watch but not control.

```
Browsers --WebSocket--> host server (Node) --serial--> ESP32 rig
```

## Run

```bash
npm run setup             # fetches the rig library into ./vendor (see Credits)
npm install
npm start                 # builds the UI and serves it on http://localhost:8090
```

No hardware? `npm run start:sim` runs against a simulated rig. `npm run dev` runs the
Vite dev server (port 3000, proxied to the simulated host server) for UI work.

| Env var       | Default        | Meaning                                                        |
|---------------|----------------|----------------------------------------------------------------|
| `SERIAL_PORT` | auto-detect    | e.g. `/dev/ttyUSB0` or `COM3`                                  |
| `BAUD`        | `115200`       | Must match the firmware: 115200, 230400, 460800 or 921600       |
| `PORT`        | `8090`         | HTTP + WebSocket port                                          |

Needs Node 20+ (developed on Node 26). `npm run setup` clones
[fxprime/mocking_machine](https://github.com/fxprime/mocking_machine) and copies its
`lib/mocking-machine` into `./vendor/mocking-machine`, which `package.json` depends on.
To use a local checkout instead: `MACHINE_LIB_PATH=/path/to/mocking_machine/lib/mocking-machine npm run setup`.

## Docker + nginx

nginx (port 80) proxies the UI and the `/ws` WebSocket to the app container.

```bash
npm run docker:up      # real rig: passes /dev/ttyUSB0 into the container
npm run docker:sim     # simulated rig, no hardware
npm run docker:down
```

- `npm run docker:up` and `docker:sim` run `scripts/fetch-lib.sh` first, so the build
  has the rig library in `./vendor` (same `MACHINE_LIB_PATH` option as above).
- `.env` or shell variables: `SERIAL_DEVICE` (host device, default `/dev/ttyUSB0`),
  `BAUD`, `HTTP_PORT` (default `80`).
- The compose stack has no TLS. For a public domain, terminate HTTPS in front of it
  (browsers then use `wss://` automatically).
- Serial ports can only be owned by one process: don't run the container and
  `npm start` at the same time.

## Behaviour

- **Connect** only syncs and starts telemetry. It never arms or runs.
- **ARM** and **RUN** each need an explicit confirmation dialog. **STOP** is always visible.
- The first client in becomes the controller for 5 minutes. Everyone else queues.
- If the controller closes the tab, loses its connection (no pong for 5 s), times out
  or presses *Release Control*, the server sends STOP, then hands control to the next
  client, who must ARM for themselves.
- Heartbeat first: the server waits for the first heartbeat before sending any request
  (opening USB serial can reset the ESP32). Bytes without a heartbeat show a
  "baud mismatch or port busy" message.

## Safety notes

- Only one process may own the serial port. Close the original console, serial monitors
  and other tabs/apps first.
- The firmware has no known watchdog for a lost host. Stopping on disconnect is best effort,
  so the guard, the fuse and the emergency stop remain the real protection.
- No authentication (prototype). Keep it on a trusted network.

## Test

```bash
npm run lint    # tsc --noEmit
npm test        # session rules, plus a full WebSocket scenario against the simulated rig
```

## Layout

- `Dockerfile`, `docker-compose*.yml`, `nginx/` container setup
- `server/` host server: `machine.ts` (serial + client), `sessions.ts` (queue/lock), `simDevice.ts` (fake rig)
- `shared/protocol.ts` WebSocket message types
- `src/` React UI (prototype look and feel), `src/hooks/useMachineSession.ts` is the WebSocket client
- `types/mocking-machine.d.ts` minimal typings for the JS library

Out of scope: calibration, characterization, PID tuning, profile editor, firmware changes.

## Credits

The Mocking Machine itself (rig design, firmware, protocol and the JavaScript control
library this app is built on) is by **[fxprime/mocking_machine](https://github.com/fxprime/mocking_machine)**.
This console only talks to it through that library and does not modify it.
The repository has no license file, so its code is fetched at setup time rather than
copied into this repo (git ignores `vendor/`).

The UI design started as a Google AI Studio prototype from the Phuket Vocational College
and depa (Coding Thailand) team, who are credited in the app's footer.
