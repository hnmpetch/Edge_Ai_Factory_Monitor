import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {ServerMessage} from '../shared/protocol.ts';
import {SessionManager, type SessionClient} from './sessions.ts';

function makeClient(id: string): SessionClient & {messages: ServerMessage[]} {
  const messages: ServerMessage[] = [];
  return {id, messages, send: m => void messages.push(m)};
}

function setup(sessionMs = 60_000) {
  const stops: string[] = [];
  const manager = new SessionManager({
    sessionMs,
    tickMs: 10,
    onControllerLost: async reason => {
      stops.push(reason);
    },
  });
  return {manager, stops};
}

test('first client controls, others queue in order', () => {
  const {manager} = setup();
  const [a, b, c] = ['a', 'b', 'c'].map(makeClient);
  manager.add(a);
  manager.add(b);
  manager.add(c);
  assert.equal(manager.sessionInfo('a')?.role, 'controller');
  assert.equal(manager.sessionInfo('b')?.position, 1);
  assert.equal(manager.sessionInfo('c')?.position, 2);
  manager.dispose();
});

test('waiting clients cannot command, but anyone can stop', () => {
  const {manager} = setup();
  manager.add(makeClient('a'));
  manager.add(makeClient('b'));
  assert.equal(manager.canCommand('a', 'arm'), true);
  assert.equal(manager.canCommand('b', 'arm'), false);
  assert.equal(manager.canCommand('b', 'run'), false);
  assert.equal(manager.canCommand('b', 'stop'), true);
  assert.equal(manager.canCommand('ghost', 'stop'), false);
  manager.dispose();
});

test('lost controller: machine stopped before next client is promoted', async () => {
  const order: string[] = [];
  const manager = new SessionManager({
    sessionMs: 60_000,
    tickMs: 10,
    onControllerLost: async () => {
      order.push('stop-start');
      await new Promise(r => setTimeout(r, 30));
      order.push('stop-done');
    },
  });
  manager.add(makeClient('a'));
  manager.add(makeClient('b'));
  manager.add(makeClient('c'));
  const pending = manager.remove('a');
  // During the stop, b must not control yet.
  assert.equal(manager.canCommand('b', 'arm'), false);
  await pending;
  assert.deepEqual(order, ['stop-start', 'stop-done']);
  assert.equal(manager.sessionInfo('b')?.role, 'controller');
  assert.equal(manager.sessionInfo('c')?.position, 1);
  manager.dispose();
});

test('a waiting client that drops is removed without stopping the machine', async () => {
  const {manager, stops} = setup();
  manager.add(makeClient('a'));
  manager.add(makeClient('b'));
  manager.add(makeClient('c'));
  await manager.remove('b');
  assert.equal(stops.length, 0);
  assert.equal(manager.sessionInfo('c')?.position, 1);
  assert.equal(manager.controllerId, 'a');
  manager.dispose();
});

test('session timeout detaches the controller to idle and promotes the next', async () => {
  const {manager, stops} = setup(100);
  const a = makeClient('a');
  manager.add(a);
  manager.add(makeClient('b'));
  await new Promise(r => setTimeout(r, 160));
  assert.deepEqual(stops, ['timeout']);
  assert.equal(manager.sessionInfo('a')?.role, 'idle');
  assert.equal(manager.sessionInfo('a')?.detachedReason, 'timeout');
  assert.equal(manager.sessionInfo('b')?.role, 'controller');
  manager.dispose();
});

test('explicit detach, then idle client can queue again', async () => {
  const {manager, stops} = setup();
  manager.add(makeClient('a'));
  manager.add(makeClient('b'));
  await manager.detach('a');
  assert.deepEqual(stops, ['detach']);
  assert.equal(manager.sessionInfo('b')?.role, 'controller');
  manager.requestControl('a');
  assert.equal(manager.sessionInfo('a')?.position, 1);
  manager.dispose();
});

test('controller leaving with an empty queue frees the machine', async () => {
  const {manager, stops} = setup();
  manager.add(makeClient('a'));
  await manager.remove('a');
  assert.deepEqual(stops, ['connection-lost']);
  assert.equal(manager.controllerId, null);
  manager.add(makeClient('b'));
  assert.equal(manager.sessionInfo('b')?.role, 'controller');
  manager.dispose();
});

test('a failing stop does not wedge the queue', async () => {
  const manager = new SessionManager({
    sessionMs: 60_000,
    tickMs: 10,
    onControllerLost: async () => {
      throw new Error('serial gone');
    },
  });
  manager.add(makeClient('a'));
  manager.add(makeClient('b'));
  await manager.remove('a');
  assert.equal(manager.sessionInfo('b')?.role, 'controller');
  manager.dispose();
});
