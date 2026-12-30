import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Node에서 규칙만 시험한다. cloudflare:workers는 빈 껍데기로 바꾼다.
export default defineConfig({
  resolve: { alias: { 'cloudflare:workers': fileURLToPath(new URL('./test/cloudflare-stub.ts', import.meta.url)) } },
});
