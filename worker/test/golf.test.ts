import { describe, expect, it } from 'vitest';
import worker, { isAllowedOrigin, type Env } from '../src/index';
import { stripPathPrefix } from '../src/routing';

const env = { ALLOWED_ORIGINS: 'https://today-golf.ohsangplay.com,http://localhost,capacitor://localhost' } as Env;

describe('routing', () => {
  it('/golf 앞부분을 뗀다', () => {
    expect(stripPathPrefix('/golf/api/health')).toBe('/api/health');
    expect(stripPathPrefix('/golf')).toBe('/');
    expect(stripPathPrefix('/api/health')).toBe('/api/health');
  });
});

describe('origin', () => {
  it('허용 목록', () => {
    expect(isAllowedOrigin('https://today-golf.ohsangplay.com', env)).toBe(true);
    expect(isAllowedOrigin('http://localhost:8080', env)).toBe(true);
    expect(isAllowedOrigin('capacitor://localhost', env)).toBe(true);
    expect(isAllowedOrigin('https://evil.example', env)).toBe(false);
  });
});

describe('health', () => {
  it('api.ohsangplay.com/golf/api/health', async () => {
    const res = await worker.fetch(new Request('https://api.ohsangplay.com/golf/api/health'), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, app: 'golf' });
  });
  it('모르는 주소는 404', async () => {
    const res = await worker.fetch(new Request('https://api.ohsangplay.com/golf/api/nope'), env);
    expect(res.status).toBe(404);
  });
  it('허용되지 않은 Origin은 403', async () => {
    const res = await worker.fetch(new Request('https://api.ohsangplay.com/golf/api/health', { headers: { Origin: 'https://evil.example' } }), env);
    expect(res.status).toBe(403);
  });
});
