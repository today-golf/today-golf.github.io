// 디자인 확인용 스크린샷: node tools/shots.mjs [출력폴더] [--page=game|preview]
//  - 처음 화면, 스테이지 목록·안내, 티샷 시점, 비행 중, 퍼팅 시점, 깃발 가까이, 지도, 클럽 도감, 클럽 성장·훈련을 찍는다
//  - 같은 코스·바람·나무 배치로 찍어서(난수 고정) 바꾸기 전/후를 나란히 비교할 수 있다
//  처음 한 번: cd tools && npm install && npx playwright install chromium
//  크롬이 이미 있으면 CHROME_PATH=/경로/chrome 으로 써도 된다
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const OUT = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(ROOT, 'shots'));
const PAGE = (args.find((a) => a.startsWith('--page=')) || '--page=game').slice(7);
fs.mkdirSync(OUT, { recursive: true });

// game/ 폴더를 띄우는 작은 서버 (preview.html은 저장소 루트)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const base = PAGE === 'preview' ? ROOT : path.join(ROOT, 'game');
  const f = path.join(base, u === '/' ? (PAGE === 'preview' ? 'preview.html' : 'index.html') : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 400, height: 840 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// 난수 고정 → 매번 같은 화면
await page.addInitScript(() => { let s = 12345; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); });
await page.goto(`http://localhost:${port}/`);
await page.waitForTimeout(1200);
const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log('  ' + name + '.png'); };
const js = (code) => page.evaluate(code);

await shot('01-home');
await js(`openStages(1)`); await shot('02-stages');
await js(`openStageInfo(3)`); await shot('03-stage-info');
await js(`G.stage=stageDef(3);G.parHist=[];startGame()`);
await page.waitForFunction('G.realGolfer', null, { timeout: 30000 }).catch(() => {});
await js(`G.wind={dir:1.2,spd:4.5}`);
await page.waitForTimeout(1500); await shot('04-tee');
await js(`startSwing();G.gauge.v=G.gauge.zc;stopSwing()`); await page.waitForTimeout(900); await shot('05-flight');
await page.waitForFunction(`G.phase==='aim'||G.phase==='idle'`, null, { timeout: 30000 }).catch(() => {});
await js(`(()=>{const p=cur(),c=G.course;p.pos={x:c.pin.x+4,y:c.pin.y+6};p.lie=surface(p.pos);beginTurn(true)})()`);
await page.waitForTimeout(1800); await shot('06-putt');
await js(`(()=>{const c=G.course.pin;G.debugCam={p:V3(c.x+2.4,1.9,c.y+1.6),l:V3(c.x,1.9,c.y)}})()`); await page.waitForTimeout(800); await shot('07-flag');
await js(`(()=>{const t=G.course.trees[3];G.debugCam={p:V3(t.x+45,7,t.y+38),l:V3(t.x,9,t.y)}})()`); await page.waitForTimeout(800); await shot('08-trees');
await js(`G.debugCam=null;toggleMap(true)`); await shot('09-map');
await js(`toggleMap(false);$('#book').classList.add('on')`); await shot('10-book');

await js(`$('#book').classList.remove('on');Object.assign(SAVE,{coins:2350,lv:{'1W':4,'3W':2,'7I':5,'PT':8},parts:{wood:4,iron:12,wedge:7,putter:21}});openClubs()`); await shot('11-clubs');
await js(`openTrain()`); await shot('12-train');
await js(`startTraining('wedge')`); await page.waitForTimeout(1800); await shot('13-drill');
await js(`G.training.pts=[3,2,1,0,3];showTrainResult()`); await shot('14-train-result');

await browser.close(); server.close();
if (errors.length) { console.log('페이지 오류:'); errors.forEach((e) => console.log('  ' + e)); process.exitCode = 1; }
console.log('저장: ' + OUT);
