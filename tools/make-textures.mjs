// 바닥 질감 만들기: node tools/make-textures.mjs → game/assets/tex/{turf,rough,sand}.jpg
//  - 풀잎·모래 알갱이를 코드로 그린다. 가장자리를 넘어간 부분은 반대편에도 그려서 이음새가 없다
//  - 평균색을 회색(128)으로 맞춰 둔다. 실제 색은 src/theme.js 의 THEME.course 가 정한다 (질감은 밝고 어두운 결만 담당)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../game/assets/tex');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage();
const res = await page.evaluate(() => {
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const N = 512;
  const wrap = (x, y, m, f) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -m && x + ox < N + m && y + oy > -m && y + oy < N + m) f(x + ox, y + oy); };
  // 이어지는 잡음 (0~1)
  const noise = (n) => { const g = Array.from({ length: n * n }, rnd), u = (t) => t * t * (3 - 2 * t); return (x, y) => { x = x / N * n; y = y / N * n; const i = Math.floor(x), j = Math.floor(y), a = u(x - i), b = u(y - j), v = (p, q) => g[((q + n) % n) * n + (p + n) % n]; return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; }; };
  const finish = (c, gain) => { const x = c.getContext('2d'), im = x.getImageData(0, 0, N, N), d = im.data, m = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / (N * N);
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = 128 + (d[i + k] - m[k]) * gain;
    x.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', .85); };
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const grass = (o) => { const c = canvas(), x = c.getContext('2d'); x.fillStyle = `hsl(98,34%,${o.dark}%)`; x.fillRect(0, 0, N, N); x.lineCap = 'round'; const dir = noise(5), tone = noise(9);
    for (let i = 0; i < o.n; i++) { const t = i / o.n, px = rnd() * N, py = rnd() * N, a = dir(px, py) * 9 + (rnd() - .5) * o.spread, L = o.len * (.6 + rnd() * .8), b = (rnd() - .5) * L * .7;
      const dry = rnd() < o.dry, l = o.dark + 5 + t * o.range * (.45 + rnd() * .55) + (tone(px, py) - .5) * 9;
      x.strokeStyle = dry ? `hsla(${58 + rnd() * 14},34%,${l + 7}%,.75)` : `hsla(${84 + rnd() * 26},${32 + rnd() * 14}%,${l}%,.9)`; x.lineWidth = o.w * (.6 + rnd() * .7);
      wrap(px, py, L * 1.5, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * L * .5 - Math.sin(a) * b, Y + Math.sin(a) * L * .5 + Math.cos(a) * b, X + Math.cos(a) * L, Y + Math.sin(a) * L); x.stroke(); }); }
    return finish(c, o.gain); };
  const sand = () => { const c = canvas(), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, a = noise(4), b = noise(28), e = noise(90);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const rake = Math.sin((j / N * 14 + (a(i, j) - .5) * .9) * Math.PI * 2), g = (rnd() + rnd() - 1) * 26;
      const v = 150 + rake * 11 + (b(i, j) - .5) * 20 + (e(i, j) - .5) * 26 + g, k = (j * N + i) * 4; d[k] = v + 3; d[k + 1] = v; d[k + 2] = v - (rnd() * 8); d[k + 3] = 255; }
    x.putImageData(im, 0, 0); return finish(c, 1); };
  return {
    turf: grass({ n: 26000, len: 13, w: 1.5, dark: 20, range: 24, spread: 3.2, dry: .07, gain: .95 }),
    rough: grass({ n: 9000, len: 46, w: 2.6, dark: 12, range: 32, spread: 2.2, dry: .08, gain: 1.1 }),
    sand: sand(),
  };
});
for (const k in res) { const b = Buffer.from(res[k].split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, k + '.jpg'), b); console.log(k + '.jpg', Math.round(b.length / 1024) + 'KB'); }
const S = process.argv[2]; // 확인용 그림(2×2로 이어 붙임)을 저장할 경로
if (S) { await page.setViewportSize({ width: 1536, height: 512 }); await page.setContent('<body style="margin:0;display:flex">' + Object.values(res).map((u) => `<div style="width:512px;height:512px;background:url(${u});background-size:256px"></div>`).join('')); await page.screenshot({ path: S }); }
await browser.close();
