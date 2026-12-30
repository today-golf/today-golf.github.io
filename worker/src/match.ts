/**
 * 온라인 같이하기 규칙 (순수 함수, 저장·통신은 room.ts).
 * 서버가 정하는 것: 코스 씨앗, 홀마다 파, 바람, 치는 순서, 타수, 제한 시간.
 * 샷 계산은 친 사람 기기가 하고, 서버는 결과를 확인해 기록하고 다른 사람에게 그대로 보여 준다.
 */
export const MAX_PLAYERS = 4;
export const HOLE_CHOICES = [1, 3, 9, 18] as const;
/** 한 번 치는 제한 시간 */
export const TURN_MS = 60_000;
/** 연결이 끊긴 사람 차례에 기다리는 시간 */
export const OFFLINE_MS = 20_000;
/** 홀 결과를 보여 주는 최대 시간 */
export const CARD_MS = 20_000;
/** 연속으로 이만큼 시간을 넘기면 기권 */
export const MAX_MISS = 3;
const WIND_CHANGE = 0.4;
const PAR_PATTERN = [4, 3, 5, 4, 4, 3, 4, 5, 4];

export type Lie = 'tee' | 'fairway' | 'rough' | 'bunker' | 'green' | 'fringe';
export type ShotResult = 'stop' | 'holed' | 'water' | 'ob' | 'bunker';
type Rand = () => number;

export interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  lie: Lie;
  /** 핀까지 거리(친 사람 기기가 알려 준다). 먼 사람부터 치는 순서에 쓴다. */
  d: number;
  strokes: number;
  done: boolean;
  picked: boolean;
  left: boolean;
  miss: number;
  scores: number[];
}

export interface RoomState {
  code: string;
  holes: number;
  ownClub: boolean;
  phase: 'lobby' | 'playing' | 'card' | 'over';
  players: Player[];
  seed: number;
  pars: number[];
  hole: number;
  wind: { dir: number; spd: number };
  /** 이번 바퀴에 칠 순서(자리 번호)와 지금 위치 */
  order: number[];
  oi: number;
  honor: number[];
  /** 차례가 바뀔 때마다 1씩 커진다 */
  turn: number;
  deadline: number;
  ready: number[];
  note: { id: number; kind: 'skip' | 'left' | 'out'; name: string } | null;
  updatedAt: number;
}

export interface Shot {
  club: number;
  crit: boolean;
  power: number;
  start: [number, number];
  a: number;
  /** 날아가는 샷: [캐리, 밀림, 휨, 높이, 시간]. 퍼팅은 null */
  fl: [number, number, number, number, number] | null;
  /** 굴러간 길 (줄인 점들)과 원래 점 개수 */
  pts: [number, number][];
  n: number;
  res: ShotResult;
  lie: Lie;
  d: number;
}

export class RoomError extends Error {}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function randomRoomCode(): string {
  const b = crypto.getRandomValues(new Uint32Array(4));
  return [...b].map((n) => CODE_CHARS[n % CODE_CHARS.length]).join('');
}
export const isRoomCode = (v: unknown): v is string => typeof v === 'string' && /^[A-HJ-NP-Z]{4}$/.test(v);
export const isHoles = (v: unknown): v is number => (HOLE_CHOICES as readonly unknown[]).includes(v);

export function createRoom(code: string, holes: number, ownClub: boolean, now: number): RoomState {
  return {
    code, holes, ownClub, phase: 'lobby', players: [], seed: 0, pars: [], hole: 0, wind: { dir: 0, spd: 0 },
    order: [], oi: 0, honor: [], turn: 0, deadline: 0, ready: [], note: null, updatedAt: now,
  };
}

export function cleanName(name: string): string {
  // eslint-disable-next-line no-control-regex
  return [...name.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, 8).join('');
}

/** 들어오기. 원래 있던 사람이면(playerId) 어느 때나 자기 자리로 돌아온다. */
export function join(s: RoomState, playerId: string | null, name: string, newId: string, now: number): string {
  const old = playerId ? s.players.find((p) => p.id === playerId && !p.left) : undefined;
  if (old) {
    if (s.phase === 'lobby') old.name = cleanName(name) || old.name;
    old.miss = 0;
    if (s.phase === 'playing' && current(s) === old) s.deadline = Math.max(s.deadline, now + OFFLINE_MS * 1.5);
    s.updatedAt = now;
    return old.id;
  }
  if (s.phase !== 'lobby') throw new RoomError('이미 시작한 방이에요. 끝난 뒤에 들어와 주세요');
  if (s.players.length >= MAX_PLAYERS) throw new RoomError('방이 가득 찼어요 (최대 4명)');
  s.players.push({
    id: newId, name: cleanName(name) || `골퍼${s.players.length + 1}`, x: 0, y: 0, lie: 'tee', d: 0,
    strokes: 0, done: false, picked: false, left: false, miss: 0, scores: [],
  });
  s.updatedAt = now;
  return newId;
}

export const seatOf = (s: RoomState, id: string): number => s.players.findIndex((p) => p.id === id && !p.left);
export const current = (s: RoomState): Player | undefined => (s.phase === 'playing' ? s.players[s.order[s.oi]] : undefined);
/** 방장 = 접속해 있는 사람 중 가장 먼저 들어온 사람 */
export const hostSeat = (s: RoomState, online: Set<string>): number => s.players.findIndex((p) => !p.left && online.has(p.id));

export function rollWind(rand: Rand): { dir: number; spd: number } {
  return { dir: rand() * Math.PI * 2, spd: Math.round(Math.pow(rand(), 1.25) * 9 * 10) / 10 };
}

export function start(s: RoomState, id: string, online: Set<string>, now: number, rand: Rand = Math.random): void {
  if (s.phase !== 'lobby') throw new RoomError('이미 시작했어요');
  if (s.players[hostSeat(s, online)]?.id !== id) throw new RoomError('방장만 시작할 수 있어요');
  // 대기실에서 나가 버린(끊긴) 사람은 빼고 시작한다.
  const ready = s.players.filter((p) => online.has(p.id));
  if (ready.length < 2) throw new RoomError('2명부터 시작할 수 있어요');
  s.players = ready;
  s.seed = Math.floor(rand() * 2 ** 31);
  const shift = Math.floor(rand() * PAR_PATTERN.length);
  s.pars = Array.from({ length: s.holes }, (_, i) => PAR_PATTERN[(i + shift) % PAR_PATTERN.length]);
  for (const p of s.players) Object.assign(p, { scores: [], left: false, miss: 0 });
  s.honor = s.players.map((_, i) => i);
  s.hole = 0;
  s.note = null;
  startHole(s, online, now, rand);
}

function startHole(s: RoomState, online: Set<string>, now: number, rand: Rand): void {
  s.phase = 'playing';
  s.ready = [];
  for (const p of s.players) Object.assign(p, { x: 0, y: 0, lie: 'tee', d: 0, strokes: 0, done: false, picked: false });
  s.wind = rollWind(rand);
  s.order = s.honor.filter((i) => !s.players[i].left);
  s.oi = 0;
  beginTurn(s, online, now, 2500);
}

function beginTurn(s: RoomState, online: Set<string>, now: number, wait: number): void {
  s.turn++;
  const p = current(s);
  s.deadline = now + wait + (p && online.has(p.id) ? TURN_MS : OFFLINE_MS);
  s.updatedAt = now;
}

const num = (v: unknown, lo: number, hi: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new RoomError('샷 정보가 올바르지 않아요');
  return Math.min(hi, Math.max(lo, v));
};
const point = (v: unknown): [number, number] => {
  if (!Array.isArray(v) || v.length !== 2) throw new RoomError('샷 정보가 올바르지 않아요');
  return [num(v[0], -2000, 2000), num(v[1], -2000, 2000)];
};
const LIES: readonly unknown[] = ['tee', 'fairway', 'rough', 'bunker', 'green', 'fringe'];
const RESULTS: readonly unknown[] = ['stop', 'holed', 'water', 'ob', 'bunker'];

export function parseShot(m: Record<string, unknown>): Shot {
  if (!Array.isArray(m.pts) || m.pts.length < 1 || m.pts.length > 100) throw new RoomError('샷 정보가 올바르지 않아요');
  if (!RESULTS.includes(m.res) || !LIES.includes(m.lie)) throw new RoomError('샷 정보가 올바르지 않아요');
  let fl: Shot['fl'] = null;
  if (m.fl != null) {
    if (!Array.isArray(m.fl) || m.fl.length !== 5) throw new RoomError('샷 정보가 올바르지 않아요');
    fl = [num(m.fl[0], 0, 500), num(m.fl[1], -300, 300), num(m.fl[2], -300, 300), num(m.fl[3], 0, 100), num(m.fl[4], 0.3, 4)];
  }
  return {
    club: Math.floor(num(m.club, 0, 7)), crit: m.crit === true, power: num(m.power, 0, 1.2), start: point(m.start), a: num(m.a, -100, 100),
    fl, pts: m.pts.map(point), n: Math.floor(num(m.n, 1, 3000)), res: m.res as ShotResult, lie: m.lie as Lie, d: num(m.d, 0, 2000),
  };
}

/** 조준 중 모습. 저장하지 않고 다른 사람에게만 보낸다. */
export function parseAim(m: Record<string, unknown>): { a: number; club: number } {
  return { a: num(m.a, -100, 100), club: Math.floor(num(m.club, 0, 7)) };
}

/** 화면에서 공이 멈추고 결과 글자가 사라질 때까지 걸리는 시간 (다음 사람 제한 시간에 더해 준다) */
export const shotMs = (shot: Shot): number => Math.min(20_000, 700 + (shot.fl ? shot.fl[4] * 1000 : 0) + (shot.n / 64) * 1000 + 2500);

export function applyShot(s: RoomState, id: string, turn: unknown, shot: Shot, online: Set<string>, now: number, rand: Rand = Math.random): void {
  const p = current(s);
  if (!p || p.id !== id || turn !== s.turn) throw new RoomError('지금은 칠 차례가 아니에요');
  p.miss = 0;
  p.strokes++;
  if (shot.res === 'holed') {
    p.done = true;
    p.d = 0;
  } else if (shot.res === 'water' || shot.res === 'ob') {
    p.strokes++; // 1벌타, 친 자리에서 다시
  } else {
    [p.x, p.y] = shot.pts[shot.pts.length - 1];
    p.lie = shot.lie;
    p.d = shot.d;
  }
  advance(s, online, now, shotMs(shot), rand);
}

function advance(s: RoomState, online: Set<string>, now: number, wait: number, rand: Rand): void {
  const maxed = s.players[s.order[s.oi]];
  if (maxed && !maxed.done && maxed.strokes >= s.pars[s.hole] * 2) {
    maxed.done = true;
    maxed.picked = true;
  }
  if (finishIfAlone(s, now)) return;
  const waiting = (i: number) => !s.players[i].done && !s.players[i].left;
  do s.oi++;
  while (s.oi < s.order.length && !waiting(s.order[s.oi]));
  if (s.oi < s.order.length) return beginTurn(s, online, now, wait);

  const rest = s.players.map((_, i) => i).filter(waiting);
  if (!rest.length) return endHole(s, now, wait);
  // 모두 한 번씩 쳤으면 새 바퀴: 바람은 60% 유지, 40% 변경. 홀에서 먼 사람부터.
  if (rand() < WIND_CHANGE) s.wind = rollWind(rand);
  s.order = rest.sort((a, b) => s.players[b].d - s.players[a].d);
  s.oi = 0;
  beginTurn(s, online, now, wait);
}

function endHole(s: RoomState, now: number, wait: number): void {
  for (const p of s.players) if (!p.left) p.scores.push(p.strokes);
  s.honor = s.honor.slice().sort((a, b) => s.players[a].strokes - s.players[b].strokes);
  s.phase = s.hole >= s.holes - 1 ? 'over' : 'card';
  s.ready = [];
  s.deadline = now + wait + CARD_MS;
  s.updatedAt = now;
}

/** 남은 사람이 한 명뿐이면 경기를 끝낸다. */
function finishIfAlone(s: RoomState, now: number): boolean {
  if (s.players.filter((p) => !p.left).length > 1) return false;
  s.phase = 'over';
  s.updatedAt = now;
  return true;
}

const note = (s: RoomState, kind: 'skip' | 'left' | 'out', name: string) => {
  s.note = { id: (s.note?.id ?? 0) + 1, kind, name };
};

/** 홀 결과를 다 봤어요. 접속한 사람이 모두 누르면 다음 홀. */
export function ready(s: RoomState, id: string, online: Set<string>, now: number, rand: Rand = Math.random): void {
  if (s.phase !== 'card') return;
  const seat = seatOf(s, id);
  if (seat >= 0 && !s.ready.includes(seat)) s.ready.push(seat);
  nextIfReady(s, online, now, rand);
}

export function nextIfReady(s: RoomState, online: Set<string>, now: number, rand: Rand = Math.random): void {
  if (s.phase !== 'card') return;
  if (s.players.some((p, i) => !p.left && online.has(p.id) && !s.ready.includes(i))) return;
  s.hole++;
  startHole(s, online, now, rand);
}

/** 제한 시간이 지났을 때. 바뀐 게 있으면 true */
export function timeout(s: RoomState, online: Set<string>, now: number, rand: Rand = Math.random): boolean {
  if (now < s.deadline) return false;
  if (s.phase === 'card') {
    s.hole++;
    startHole(s, online, now, rand);
    return true;
  }
  const p = current(s);
  if (!p) return false;
  p.miss++;
  p.strokes++;
  if (p.miss >= MAX_MISS) {
    p.left = true;
    note(s, 'out', p.name);
  } else note(s, 'skip', p.name);
  advance(s, online, now, 0, rand);
  return true;
}

export function leave(s: RoomState, id: string, online: Set<string>, now: number, rand: Rand = Math.random): void {
  const seat = seatOf(s, id);
  if (seat < 0) return;
  s.updatedAt = now;
  if (s.phase === 'lobby') {
    s.players.splice(seat, 1);
    return;
  }
  const p = s.players[seat];
  const mine = current(s) === p;
  p.left = true;
  if (s.phase === 'over') return;
  note(s, 'left', p.name);
  if (mine) advance(s, online, now, 0, rand);
  else if (!finishIfAlone(s, now)) nextIfReady(s, online, now, rand);
}

/** 한 판 더: 방장이 누르면 같은 방 대기실로 */
export function again(s: RoomState, id: string, online: Set<string>, now: number): void {
  if (s.phase !== 'over') return;
  if (s.players[hostSeat(s, online)]?.id !== id) throw new RoomError('방장만 다시 시작할 수 있어요');
  s.players = s.players.filter((p) => !p.left);
  s.phase = 'lobby';
  s.updatedAt = now;
}

/** 각자에게 보내는 방 모습. 다른 사람의 playerId는 절대 넣지 않는다(자리를 뺏을 수 있어서). */
export function viewFor(s: RoomState, id: string, online: Set<string>, now: number) {
  return {
    type: 'state', code: s.code, holes: s.holes, ownClub: s.ownClub, phase: s.phase, seed: s.seed, pars: s.pars, hole: s.hole,
    wind: s.wind, seat: s.phase === 'playing' ? s.order[s.oi] : -1, turn: s.turn, left: Math.max(0, s.deadline - now),
    ready: s.ready, note: s.note, me: seatOf(s, id), host: hostSeat(s, online),
    players: s.players.map(({ id: pid, miss, ...p }) => ({ ...p, on: online.has(pid) })),
  };
}
