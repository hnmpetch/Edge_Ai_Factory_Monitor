import type {CommandName, DetachReason, Role, ServerMessage, SessionInfo} from '../shared/protocol.ts';

export interface SessionClient {
  id: string;
  send(message: ServerMessage): void;
}

interface Entry {
  client: SessionClient;
  role: Role;
  detachedReason: DetachReason | null;
}

export interface SessionManagerOptions {
  /** Called whenever the controller leaves (lost, timed out, detached). Must stop the machine. */
  onControllerLost: (reason: DetachReason) => Promise<void>;
  sessionMs: number;
  tickMs?: number;
}

/**
 * One controller at a time, everyone else waits in a FIFO queue (read-only).
 * A controller that leaves for any reason triggers a machine stop first,
 * and only then is the next waiting client promoted (DISARMED, must Arm themselves).
 */
export class SessionManager {
  readonly #entries = new Map<string, Entry>();
  readonly #queue: string[] = [];
  #controllerId: string | null = null;
  #deadline = 0;
  #handoff: Promise<void> = Promise.resolve();
  #timer: ReturnType<typeof setInterval>;
  readonly #options: Required<SessionManagerOptions>;

  constructor(options: SessionManagerOptions) {
    this.#options = {tickMs: 1000, ...options};
    this.#timer = setInterval(() => this.#tick(), this.#options.tickMs);
    this.#timer.unref?.();
  }

  get controllerId(): string | null {
    return this.#controllerId;
  }

  get queueIds(): readonly string[] {
    return this.#queue;
  }

  dispose(): void {
    clearInterval(this.#timer);
  }

  /** A new connection: becomes controller if the machine is free, otherwise queues. */
  add(client: SessionClient): void {
    this.#entries.set(client.id, {client, role: 'waiting', detachedReason: null});
    this.#queue.push(client.id);
    this.#promoteIfFree();
    this.#broadcast();
  }

  /** Connection closed or ping timed out. */
  remove(clientId: string): Promise<void> {
    const entry = this.#entries.get(clientId);
    if (!entry) return this.#handoff;
    this.#entries.delete(clientId);
    const queueIndex = this.#queue.indexOf(clientId);
    if (queueIndex >= 0) this.#queue.splice(queueIndex, 1);
    if (this.#controllerId === clientId) return this.#releaseController('connection-lost');
    this.#broadcast();
    return this.#handoff;
  }

  /** Controller leaves voluntarily. Idle clients and waiting clients are unaffected. */
  detach(clientId: string): Promise<void> {
    if (this.#controllerId !== clientId) return this.#handoff;
    return this.#releaseController('detach');
  }

  /** An idle client asks to queue again. */
  requestControl(clientId: string): void {
    const entry = this.#entries.get(clientId);
    if (!entry || entry.role !== 'idle') return;
    entry.role = 'waiting';
    entry.detachedReason = null;
    this.#queue.push(clientId);
    this.#promoteIfFree();
    this.#broadcast();
  }

  /** Stop is a safety command: any connected client may send it. */
  canCommand(clientId: string, command: CommandName): boolean {
    if (!this.#entries.has(clientId)) return false;
    if (command === 'stop') return true;
    return this.#controllerId === clientId;
  }

  sessionInfo(clientId: string): SessionInfo | null {
    const entry = this.#entries.get(clientId);
    if (!entry) return null;
    const position = entry.role === 'waiting' ? this.#queue.indexOf(clientId) + 1 : 0;
    return {
      clientId,
      role: entry.role,
      position,
      queueLength: this.#queue.length,
      secondsLeft:
        entry.role === 'controller' ? Math.max(0, Math.ceil((this.#deadline - Date.now()) / 1000)) : null,
      detachedReason: entry.detachedReason,
    };
  }

  #promoteIfFree(): void {
    if (this.#controllerId !== null) return;
    const nextId = this.#queue.shift();
    if (!nextId) return;
    const entry = this.#entries.get(nextId);
    if (!entry) return;
    entry.role = 'controller';
    entry.detachedReason = null;
    this.#controllerId = nextId;
    this.#deadline = Date.now() + this.#options.sessionMs;
  }

  #releaseController(reason: DetachReason): Promise<void> {
    const leavingId = this.#controllerId;
    if (leavingId === null) return this.#handoff;
    // Block new promotions until the machine has been stopped.
    this.#controllerId = '__handoff__';
    const leaving = this.#entries.get(leavingId);
    if (leaving) {
      leaving.role = 'idle';
      leaving.detachedReason = reason;
    }
    this.#handoff = this.#handoff
      .then(() => this.#options.onControllerLost(reason))
      .catch(() => {
        // Best effort: the machine layer reports its own errors.
      })
      .then(() => {
        this.#controllerId = null;
        this.#promoteIfFree();
        this.#broadcast();
      });
    this.#broadcast();
    return this.#handoff;
  }

  #tick(): void {
    if (this.#controllerId && this.#controllerId !== '__handoff__' && Date.now() >= this.#deadline) {
      void this.#releaseController('timeout');
      return;
    }
    this.#broadcast();
  }

  #broadcast(): void {
    for (const id of this.#entries.keys()) {
      const info = this.sessionInfo(id);
      if (info) this.#entries.get(id)?.client.send({type: 'session', session: info});
    }
  }
}
