import { describe, expect, it } from 'vitest';
import * as M from '../src/match';

const T = 1_000_000;
const on = (...ids: string[]) => new Set(ids);
const shot = (o: Partial<M.Shot> = {}): M.Shot => ({ club: 0, crit: false, power: 1, start: [0, 0], a: 0, fl: [200, 0, 0, 30, 2], pts: [[0, -200]], n: 1, res: 'stop', lie: 'fairway', d: 150, ...o });
function room(n = 2, holes = 3) {
  const s = M.createRoom('ABCD', holes, false, T);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id) => M.join(s, null, id, id, T));
  return { s, ids: on(...ids) };
}
const hit = (s: M.RoomState, ids: Set<string>, o: Partial<M.Shot> = {}, rand = () => 0.9) => M.applyShot(s, M.current(s)!.id, s.turn, shot(o), ids, T, rand);

describe('방', () => {
  it('코드는 헷갈리는 글자가 없다', () => {
    for (let i = 0; i < 200; i++) expect(M.isRoomCode(M.randomRoomCode())).toBe(true);
    expect(M.isRoomCode('AIOB')).toBe(false);
  });
  it('4명까지, 시작한 뒤에는 새로 못 들어오고 원래 사람은 돌아온다', () => {
    const { s, ids } = room(4);
    expect(() => M.join(s, null, 'x', 'x', T)).toThrow('가득');
    M.start(s, 'p0', ids, T);
    expect(() => M.join(s, null, 'x', 'x', T)).toThrow('이미 시작');
    expect(M.join(s, 'p2', '', 'new', T)).toBe('p2');
  });
  it('방장만, 2명부터 시작. 끊긴 사람은 빠진다', () => {
    const { s, ids } = room(3);
    expect(() => M.start(s, 'p1', ids, T)).toThrow('방장');
    expect(() => M.start(s, 'p0', on('p0'), T)).toThrow('2명');
    M.start(s, 'p1', on('p1', 'p2'), T); // 방장이 끊기면 다음 사람이 방장
    expect(s.players.map((p) => p.id)).toEqual(['p1', 'p2']);
  });
  it('다른 사람 playerId는 보내지 않는다', () => {
    const { s, ids } = room();
    s.players[1].id = 'SECRET-ID';
    s.players[1].name = '민수';
    expect(JSON.stringify(M.viewFor(s, 'p0', ids, T))).not.toContain('SECRET-ID');
  });
  it('이름을 다듬는다', () => expect(M.cleanName('  아주아주긴이름입니다\u202e ')).toBe('아주아주긴이름입'));
});

describe('차례', () => {
  it('내 차례가 아니거나 지난 차례 샷은 거절', () => {
    const { s, ids } = room();
    M.start(s, 'p0', ids, T);
    expect(() => M.applyShot(s, 'p1', s.turn, shot(), ids, T)).toThrow();
    const old = s.turn;
    hit(s, ids);
    hit(s, ids);
    expect(() => M.applyShot(s, M.current(s)!.id, old, shot(), ids, T)).toThrow();
  });
  it('바퀴가 끝나야 바람이 바뀌고, 먼 사람부터 친다', () => {
    const { s, ids } = room();
    M.start(s, 'p0', ids, T);
    const w = s.wind;
    hit(s, ids, { d: 100 }, () => 0.1);
    expect(s.wind).toBe(w);
    hit(s, ids, { d: 180 }, () => 0.1);
    expect(s.wind).not.toBe(w);
    expect(M.current(s)!.id).toBe('p1');
  });
  it('바람은 약 40%만 바뀐다', () => {
    let changed = 0;
    for (let i = 0; i < 2000; i++) {
      const { s, ids } = room();
      M.start(s, 'p0', ids, T);
      const w = s.wind;
      hit(s, ids, {}, Math.random);
      hit(s, ids, {}, Math.random);
      if (s.wind !== w) changed++;
    }
    expect(changed / 2000).toBeGreaterThan(0.35);
    expect(changed / 2000).toBeLessThan(0.45);
  });
  it('OB·물은 1벌타, 자리는 그대로', () => {
    const { s, ids } = room();
    M.start(s, 'p0', ids, T);
    hit(s, ids, { res: 'ob' });
    expect(s.players[0]).toMatchObject({ strokes: 2, x: 0, y: 0, lie: 'tee' });
  });
  it('더블파면 홀을 끝낸다', () => {
    const { s, ids } = room();
    M.start(s, 'p0', ids, T);
    hit(s, ids);
    s.players[1].strokes = s.pars[0] * 2 - 1;
    hit(s, ids);
    expect(s.players[1]).toMatchObject({ done: true, picked: true });
  });
});

describe('홀과 경기', () => {
  it('모두 끝나면 결과 → 모두 준비 → 다음 홀, 마지막 홀이면 끝, 한 판 더', () => {
    const { s, ids } = room(2, 3);
    M.start(s, 'p0', ids, T);
    for (let h = 0; h < 3; h++) {
      expect(s.hole).toBe(h);
      hit(s, ids);
      hit(s, ids, { res: 'holed' }); // 두 번째 사람 홀인원
      hit(s, ids, { res: 'holed' });
      if (h === 2) break;
      expect(s.phase).toBe('card');
      M.ready(s, 'p0', ids, T);
      expect(s.phase).toBe('card');
      M.ready(s, 'p1', ids, T);
      expect(s.phase).toBe('playing');
    }
    expect(s.phase).toBe('over');
    expect(s.players.every((p) => p.scores.length === 3)).toBe(true);
    M.again(s, 'p0', ids, T);
    M.start(s, 'p0', ids, T);
    expect(s.players[0].scores).toEqual([]);
  });
  it('이긴 사람이 다음 홀에서 먼저 친다', () => {
    const { s, ids } = room();
    M.start(s, 'p0', ids, T);
    hit(s, ids);
    hit(s, ids, { res: 'holed' });
    hit(s, ids, { res: 'holed' });
    M.ready(s, 'p0', ids, T);
    M.ready(s, 'p1', ids, T);
    expect(M.current(s)!.id).toBe('p1');
  });
});

describe('시간 초과와 나가기', () => {
  it('시간이 지나면 1타 더하고 넘어가고, 세 번 연속이면 기권', () => {
    const { s, ids } = room(3);
    M.start(s, 'p0', ids, T);
    expect(M.timeout(s, ids, s.deadline - 1)).toBe(false);
    M.timeout(s, ids, s.deadline);
    expect(s.players[0]).toMatchObject({ strokes: 1, left: false });
    for (let i = 0; i < 20 && !s.players[0].left; i++) {
      if (M.current(s)!.id === 'p0') M.timeout(s, ids, s.deadline);
      else hit(s, ids);
    }
    expect(s.players[0].left).toBe(true);
    expect(s.phase).toBe('playing');
    expect(s.note?.kind).toBe('out');
  });
  it('끊긴 사람 차례는 짧게 기다린다', () => {
    const { s } = room();
    M.start(s, 'p0', on('p0', 'p1'), T);
    M.applyShot(s, 'p0', s.turn, shot(), on('p0'), T);
    expect(s.deadline - T).toBeLessThan(M.TURN_MS);
  });
  it('둘 중 하나가 나가면 끝나고, 셋이면 이어서 친다', () => {
    const a = room(2);
    M.start(a.s, 'p0', a.ids, T);
    M.leave(a.s, 'p0', on('p1'), T);
    expect(a.s.phase).toBe('over');
    const b = room(3);
    M.start(b.s, 'p0', b.ids, T);
    M.leave(b.s, 'p0', on('p1', 'p2'), T);
    expect(M.current(b.s)!.id).toBe('p1');
  });
  it('홀을 못 끝낸 마지막 한 사람이 나가면 홀이 끝난다', () => {
    const { s, ids } = room(3);
    M.start(s, 'p0', ids, T);
    hit(s, ids);
    hit(s, ids, { res: 'holed' });
    hit(s, ids, { res: 'holed' });
    M.leave(s, 'p0', on('p1', 'p2'), T);
    expect(s.phase).toBe('card');
    expect(s.players[0].scores).toEqual([]);
  });
});

describe('샷 검사', () => {
  it('이상한 값은 거절', () => {
    const ok = shot() as unknown as Record<string, unknown>;
    expect(M.parseShot(ok).fl).toEqual([200, 0, 0, 30, 2]);
    for (const bad of [{ pts: [] }, { pts: Array(101).fill([0, 0]) }, { res: 'win' }, { lie: 'moon' }, { a: NaN }, { fl: [1] }, { d: '3' }])
      expect(() => M.parseShot({ ...ok, ...bad })).toThrow();
  });
});
