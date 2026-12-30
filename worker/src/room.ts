import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { RoomError, type RoomState, OFFLINE_MS, again, applyShot, createRoom, current, isHoles, join, leave, nextIfReady, parseAim, parseShot, ready, seatOf, start, timeout, viewFor } from './match';

/** 아무도 접속해 있지 않은 방은 이 시간 뒤 지운다. */
const IDLE_MS = 15 * 60 * 1000;
/** 접속해 있어도 이 시간 넘게 아무 일이 없으면 지운다. */
const ABANDON_MS = 2 * 60 * 60 * 1000;
const MAX_MESSAGE = 8192;

/** 방 하나 = Durable Object 하나. 방 코드로 찾는다. */
export class GolfRoom extends DurableObject<Env> {
  private queue: Promise<unknown> = Promise.resolve();
  /** 상태 변경을 한 번에 하나씩 처리한다. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 접속 유지용 ping은 객체를 깨우지 않고 바로 응답한다.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private load(): Promise<RoomState | undefined> {
    return this.ctx.storage.get<RoomState>('state');
  }

  private sockets(except?: WebSocket): { ws: WebSocket; id: string }[] {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, id: (ws.deserializeAttachment() as { id: string } | null)?.id ?? '' }))
      .filter((s) => s.id);
  }

  private online(except?: WebSocket): Set<string> {
    return new Set(this.sockets(except).map((s) => s.id));
  }

  /** 저장하고 다음 알람(제한 시간 또는 빈 방 정리)을 맞춘 뒤 모두에게 보낸다. */
  private async commit(s: RoomState, except?: WebSocket): Promise<void> {
    const now = Date.now();
    const on = this.online(except);
    const timed = on.size > 0 && (s.phase === 'playing' || s.phase === 'card');
    await this.ctx.storage.put('state', s);
    await this.ctx.storage.setAlarm(timed ? Math.max(now + 200, s.deadline) : Math.max(now + 60_000, s.updatedAt + (on.size ? ABANDON_MS : IDLE_MS)));
    for (const { ws, id } of this.sockets(except)) if (seatOf(s, id) >= 0) send(ws, viewFor(s, id, on, now));
  }

  private static reject(message: string, code: number): Response {
    const pair = new WebSocketPair();
    pair[1].accept();
    send(pair[1], { type: 'error', message, fatal: true });
    pair[1].close(code, 'rejected');
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async fetch(request: Request): Promise<Response> {
    return this.serial(() => this.handleFetch(request));
  }

  private async handleFetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/init') {
      const holes = Number(url.searchParams.get('holes'));
      if (!isHoles(holes)) return new Response('bad settings', { status: 400 });
      if (await this.load()) return new Response('exists', { status: 409 });
      await this.commit(createRoom(url.searchParams.get('code') ?? '', holes, url.searchParams.get('own') === '1', Date.now()));
      return new Response('created', { status: 201 });
    }
    if (url.pathname !== '/ws') return new Response('not found', { status: 404 });

    const s = await this.load();
    if (!s) return GolfRoom.reject('없는 방이에요. 코드를 확인해 주세요', 4004);
    let id: string;
    try {
      id = join(s, url.searchParams.get('pid'), url.searchParams.get('name') ?? '', crypto.randomUUID(), Date.now());
    } catch (e) {
      if (e instanceof RoomError) return GolfRoom.reject(e.message, 4009);
      throw e;
    }
    // 같은 자리의 예전 연결(끊긴 연결·다른 화면)은 닫는다.
    for (const o of this.sockets()) {
      if (o.id === id) {
        send(o.ws, { type: 'error', message: '다른 화면에서 이 자리로 들어왔어요', fatal: true });
        o.ws.close(4001, 'replaced');
      }
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ id });
    send(pair[1], { type: 'welcome', pid: id });
    await this.commit(s);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return;
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    await this.serial(async () => {
      const id = (ws.deserializeAttachment() as { id: string } | null)?.id;
      const s = await this.load();
      if (!id || !s) return;
      if (seatOf(s, id) < 0) {
        send(ws, { type: 'error', message: '방에서 나간 상태예요', fatal: true });
        ws.close(4003, 'gone');
        return;
      }
      const now = Date.now();
      const on = this.online();
      try {
        switch (m.type) {
          case 'aim': {
            if (current(s)?.id !== id) return;
            const aim = { type: 'aim', turn: s.turn, ...parseAim(m) };
            for (const o of this.sockets(ws)) send(o.ws, aim);
            return;
          }
          case 'shot': {
            const shot = parseShot(m);
            const msg = { type: 'shot', turn: s.turn, seat: seatOf(s, id), shot };
            applyShot(s, id, m.turn, shot, on, now);
            for (const o of this.sockets(ws)) send(o.ws, msg);
            break;
          }
          case 'start':
            start(s, id, on, now);
            break;
          case 'ready':
            ready(s, id, on, now);
            break;
          case 'again':
            again(s, id, on, now);
            break;
          case 'leave':
            on.delete(id);
            leave(s, id, on, now);
            await this.commit(s, ws);
            ws.close(1000, 'left');
            return;
          default:
            return;
        }
        await this.commit(s);
      } catch (e) {
        if (!(e instanceof RoomError)) throw e;
        send(ws, { type: 'error', message: e.message });
        // 화면이 서버와 어긋났을 수 있으니 저장된 상태를 다시 보낸다.
        const saved = await this.load();
        if (saved) send(ws, viewFor(saved, id, on, now));
      }
    });
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    // 끊겨도 자리는 남겨 둔다(다시 들어올 수 있게). 끊긴 사람 차례면 기다리는 시간만 줄인다.
    await this.serial(async () => {
      const s = await this.load();
      if (!s) return;
      const now = Date.now();
      const on = this.online(ws);
      const p = current(s);
      if (p && !on.has(p.id)) s.deadline = Math.min(s.deadline, now + OFFLINE_MS);
      if (on.size) nextIfReady(s, on, now);
      await this.commit(s, ws);
    });
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    await this.serial(async () => {
      const s = await this.load();
      if (!s) return;
      const now = Date.now();
      const on = this.online();
      if (now - s.updatedAt >= (on.size ? ABANDON_MS : IDLE_MS)) {
        for (const { ws } of this.sockets()) {
          send(ws, { type: 'error', message: '오래 쉬어서 방이 닫혔어요', fatal: true });
          ws.close(4010, 'expired');
        }
        await this.ctx.storage.deleteAll();
        return;
      }
      if (on.size) timeout(s, on, now);
      await this.commit(s);
    });
  }
}

function send(ws: WebSocket, msg: unknown): void {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // 이미 닫힌 연결
  }
}
