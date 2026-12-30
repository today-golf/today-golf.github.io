/**
 * 오늘부터 골퍼 게임 서버 (Cloudflare Worker)
 * 온라인 같이하기: 방 만들기(POST /api/rooms), 방 연결(GET /api/rooms/코드/ws). 규칙은 match.ts, 방은 room.ts.
 */
import { HttpError, json, readJson } from './http';
import { isHoles, isRoomCode, randomRoomCode } from './match';
import { GolfRoom } from './room';
import { withoutPrefix } from './routing';

export { GolfRoom };

export interface Env {
  ROOMS: DurableObjectNamespace<GolfRoom>;
  ALLOWED_ORIGINS?: string;
}

export function isAllowedOrigin(origin: string, env: Pick<Env, 'ALLOWED_ORIGINS'>): boolean {
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.some(
    (entry) =>
      origin === entry ||
      ((entry.endsWith('://localhost') || entry.endsWith('://127.0.0.1')) && origin.startsWith(`${entry}:`)),
  );
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (!origin || !isAllowedOrigin(origin, env)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const { holes, ownClub } = await readJson(request);
  if (!isHoles(holes)) throw new HttpError(400, '홀 수를 골라 주세요');
  for (let i = 0; i < 5; i++) {
    const code = randomRoomCode();
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const res = await stub.fetch(`https://room/init?code=${code}&holes=${holes}&own=${ownClub === true ? 1 : 0}`, { method: 'POST' });
    if (res.status === 201) return json({ code }, 201);
  }
  throw new HttpError(503, '방을 만들지 못했어요. 잠시 후 다시 시도해 주세요');
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const key = `${request.method} ${url.pathname.replace(/\/+$/, '')}`;
  switch (key) {
    case 'GET /api/health':
      return json({ ok: true, app: 'golf' });
    case 'POST /api/rooms':
      return createRoom(request, env);
    default: {
      const m = /^GET \/api\/rooms\/([A-Za-z]+)\/ws$/.exec(key);
      if (m) {
        const code = m[1].toUpperCase();
        if (!isRoomCode(code)) throw new HttpError(400, '방 코드가 올바르지 않아요');
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new HttpError(426, 'WebSocket 연결이 필요해요');
        return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(`https://room/ws${url.search}`, request);
      }
      throw new HttpError(404, '없는 주소예요');
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const req = withoutPrefix(request);
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res: Response;
    try {
      const origin = req.headers.get('Origin');
      if (origin && !isAllowedOrigin(origin, env)) throw new HttpError(403, '허용되지 않은 주소예요');
      res = await route(req, env);
    } catch (e) {
      res = e instanceof HttpError ? json({ error: e.message }, e.status) : json({ error: '서버 오류가 났어요' }, 500);
      if (!(e instanceof HttpError)) console.error(e);
    }
    if (res.webSocket) return res; // WebSocket 연결(101)은 그대로
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
} satisfies ExportedHandler<Env>;
