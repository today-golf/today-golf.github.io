/**
 * 오늘부터 골퍼 게임 서버 (Cloudflare Worker)
 * 지금은 상태 확인만 있다. 온라인 같이하기(방·턴 동기화) 같은 기능은 여기에 붙인다.
 */
import { HttpError, json } from './http';
import { withoutPrefix } from './routing';

export interface Env {
  ALLOWED_ORIGINS?: string;
}

export function isAllowedOrigin(origin: string, env: Env): boolean {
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

async function route(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const key = `${request.method} ${url.pathname.replace(/\/+$/, '')}`;
  switch (key) {
    case 'GET /api/health':
      return json({ ok: true, app: 'golf' });
    default:
      throw new HttpError(404, '없는 주소예요');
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
      res = await route(req);
    } catch (e) {
      res = e instanceof HttpError ? json({ error: e.message }, e.status) : json({ error: '서버 오류가 났어요' }, 500);
      if (!(e instanceof HttpError)) console.error(e);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
} satisfies ExportedHandler<Env>;
