import {randomUUID} from 'node:crypto';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer, type WebSocket} from 'ws';
import {
  PING_INTERVAL_MS,
  PONG_TIMEOUT_MS,
  SESSION_SECONDS,
  type ClientMessage,
  type CommandName,
  type ServerMessage,
} from '../shared/protocol.ts';
import {Machine, VALID_BAUDS} from './machine.ts';
import {SessionManager} from './sessions.ts';

const simulated = process.argv.includes('--sim') || process.env.SIM === '1';
const port = Number(process.env.PORT ?? 8090);
const baud = Number(process.env.BAUD ?? 115200);
if (!VALID_BAUDS.includes(baud)) {
  console.error(`BAUD must be one of ${VALID_BAUDS.join(', ')} (got ${process.env.BAUD})`);
  process.exit(1);
}
const COMMANDS: CommandName[] = ['arm', 'run', 'stop', 'clearFaults', 'selectProfile'];

const machine = new Machine({simulated, serialPath: process.env.SERIAL_PORT, baud});
machine.on('log', line => console.log(`[machine] ${line}`));
machine.on('info', info => console.log(`[machine] ${info.status}: ${info.detail}`));

const sessions = new SessionManager({
  sessionMs: SESSION_SECONDS * 1000,
  // Controller left (closed tab, dead connection, timeout, detach): stop the rig first.
  onControllerLost: async reason => {
    console.log(`[session] controller released (${reason}), stopping machine`);
    await machine.safeStop();
  },
});

// ---- static UI (dist/) ----
const distDir = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2',
};

const http = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = normalize(join(distDir, urlPath));
  if (!file.startsWith(distDir)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(distDir, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404, {'content-type': 'text/plain'}).end('UI not built. Run "npm run build" (or "npm start").');
    return;
  }
  res.writeHead(200, {'content-type': MIME[extname(file)] ?? 'application/octet-stream'});
  res.end(readFileSync(file));
});

// ---- WebSocket ----
const wss = new WebSocketServer({server: http, path: '/ws'});
const sockets = new Map<string, WebSocket>();

function sendTo(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

function broadcast(message: ServerMessage): void {
  const data = JSON.stringify(message);
  for (const ws of sockets.values()) if (ws.readyState === ws.OPEN) ws.send(data);
}

machine.on('telemetry', sample => broadcast({type: 'telemetry', sample}));
machine.on('info', machineInfo => broadcast({type: 'machine', machine: machineInfo}));
machine.on('profiles', profiles => broadcast({type: 'profiles', profiles}));
machine.on('rig', rig => broadcast({type: 'rig', rig}));

wss.on('connection', ws => {
  const id = randomUUID();
  sockets.set(id, ws);
  let lastPong = Date.now();
  let gone = false;

  const drop = () => {
    if (gone) return;
    gone = true;
    clearInterval(pinger);
    sockets.delete(id);
    void sessions.remove(id);
  };

  // Lost-client detection: socket close, or no pong within PONG_TIMEOUT_MS.
  const pinger = setInterval(() => {
    if (Date.now() - lastPong > PONG_TIMEOUT_MS) {
      console.log(`[ws] ${id.slice(0, 8)} ping timeout`);
      ws.terminate();
      drop();
      return;
    }
    sendTo(ws, {type: 'ping'});
  }, PING_INTERVAL_MS);

  ws.on('close', drop);
  ws.on('error', drop);

  sendTo(ws, {type: 'machine', machine: machine.info});
  sendTo(ws, {type: 'profiles', profiles: machine.profiles});
  if (machine.rig) sendTo(ws, {type: 'rig', rig: machine.rig});
  sessions.add({id, send: message => sendTo(ws, message)});

  ws.on('message', async raw => {
    let message: ClientMessage;
    try {
      message = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      return;
    }
    if (message.type === 'pong') {
      lastPong = Date.now();
    } else if (message.type === 'detach') {
      await sessions.detach(id);
    } else if (message.type === 'request-control') {
      sessions.requestControl(id);
    } else if (message.type === 'command') {
      const {requestId, command, profileId} = message;
      const reply = (ok: boolean, text: string) =>
        sendTo(ws, {type: 'ack', requestId, command, ok, message: text});
      if (!COMMANDS.includes(command)) return reply(false, 'Unknown command');
      if (!sessions.canCommand(id, command)) return reply(false, 'Another client is controlling the machine');
      try {
        reply(true, await machine.command(command, profileId));
      } catch (error) {
        reply(false, error instanceof Error ? error.message : String(error));
      }
    }
  });
});

http.listen(port, '0.0.0.0', () => {
  console.log(`Edge AI Factory Monitor on http://0.0.0.0:${port} (${simulated ? 'SIMULATED machine' : `serial @ ${baud} baud`})`);
  void machine.start();
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: stopping machine and exiting`);
  await machine.shutdown();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
