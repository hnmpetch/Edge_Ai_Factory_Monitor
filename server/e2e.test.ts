import assert from 'node:assert/strict';
import {spawn, type ChildProcess} from 'node:child_process';
import {after, before, test} from 'node:test';
import WebSocket from 'ws';
import type {ClientMessage, ServerMessage, SessionInfo} from '../shared/protocol.ts';

const PORT = 8191;
let server: ChildProcess;

class TestClient {
  ws: WebSocket;
  session: SessionInfo | null = null;
  lastTelemetryState: number | null = null;
  telemetryCount = 0;
  machineStatus = '';
  acks = new Map<string, {ok: boolean; message: string}>();
  bigintSeen = false;
  constructor(public name: string, private autoPong = true) {
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    this.ws.on('message', raw => {
      const text = raw.toString();
      if (/\d{17,}/.test(text)) this.bigintSeen = true;
      const m = JSON.parse(text) as ServerMessage;
      if (m.type === 'ping' && this.autoPong) this.send({type: 'pong'});
      if (m.type === 'session') this.session = m.session;
      if (m.type === 'machine') this.machineStatus = m.machine.status;
      if (m.type === 'telemetry') {
        this.telemetryCount++;
        this.lastTelemetryState = m.sample.state;
      }
      if (m.type === 'ack') this.acks.set(m.requestId, {ok: m.ok, message: m.message});
    });
  }
  send(m: ClientMessage) {
    this.ws.send(JSON.stringify(m));
  }
  async command(command: 'arm' | 'run' | 'stop' | 'clearFaults', id = `${this.name}-${Math.random()}`) {
    this.send({type: 'command', requestId: id, command});
    await waitFor(() => this.acks.has(id), `ack for ${command} from ${this.name}`);
    return this.acks.get(id)!;
  }
  opened() {
    return new Promise<void>(resolve => this.ws.once('open', () => resolve()));
  }
}

async function waitFor(cond: () => boolean, what: string, timeoutMs = 10_000) {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeoutMs) throw new Error(`timeout waiting for: ${what}`);
    await new Promise(r => setTimeout(r, 25));
  }
}

before(async () => {
  server = spawn('npx', ['tsx', 'server/index.ts', '--sim'], {
    env: {...process.env, PORT: String(PORT)},
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start')), 15_000);
    server.stdout!.on('data', d => {
      if (String(d).includes('Edge AI Factory Monitor on')) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
});

after(() => {
  server.kill('SIGTERM');
});

test('queueing, command gating, stop-on-detach, handoff and ping timeout', async () => {
  const a = new TestClient('a');
  const b = new TestClient('b');
  const c = new TestClient('c');
  await Promise.all([a.opened(), b.opened(), c.opened()]);
  await waitFor(() => a.session !== null && b.session !== null && c.session !== null, 'sessions');
  // opening order isn't guaranteed to match connect order, so identify roles from the server
  const all = [a, b, c];
  const controller = all.find(x => x.session?.role === 'controller')!;
  const waiting = all.filter(x => x !== controller).sort((x, y) => x.session!.position - y.session!.position);
  assert.equal(all.filter(x => x.session?.role === 'controller').length, 1, 'exactly one controller');
  assert.deepEqual(waiting.map(x => x.session!.position), [1, 2]);

  // machine comes online only after heartbeat + sync; connecting never arms
  await waitFor(() => controller.machineStatus === 'online' && controller.telemetryCount > 3, 'online + telemetry');
  assert.equal(controller.lastTelemetryState, 0, 'connecting must not arm');
  assert.equal(controller.bigintSeen, false, 'no 17+ digit (BigInt-sized) numbers leaked');

  // waiting client cannot arm, but can stop
  const [next, last] = waiting;
  assert.equal((await next.command('arm')).ok, false);
  assert.equal((await next.command('run')).ok, false);
  assert.equal((await next.command('stop')).ok, true);

  // controller: run needs ARM first (firmware rule), then run
  assert.equal((await controller.command('run')).ok, false, 'run from DISARMED is refused');
  assert.equal((await controller.command('arm')).ok, true);
  assert.equal((await controller.command('run')).ok, true);
  await waitFor(() => controller.lastTelemetryState === 2, 'RUNNING telemetry');

  // controller connection dies mid-run: machine stops, next client promoted DISARMED
  controller.ws.terminate();
  await waitFor(() => next.session?.role === 'controller', 'next promoted');
  await waitFor(() => next.lastTelemetryState === 0, 'machine disarmed after detach');
  assert.equal(last.session?.position, 1);

  // new controller must arm explicitly
  assert.equal((await next.command('arm')).ok, true);
  assert.equal((await next.command('stop')).ok, true);
  next.ws.close();
  last.ws.close();
});

test('a client that stops answering pings is detached', async () => {
  const mute = new TestClient('mute', false);
  await mute.opened();
  await waitFor(() => mute.session?.role === 'controller', 'mute controller');
  const waiter = new TestClient('waiter');
  await waiter.opened();
  await waitFor(() => waiter.session?.role === 'waiting', 'waiter queued');
  // PONG_TIMEOUT_MS is 5 s; allow ping interval slack
  await waitFor(() => waiter.session?.role === 'controller', 'promotion after ping timeout', 12_000);
  waiter.ws.close();
});
