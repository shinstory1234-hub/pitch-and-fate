import { SeededRng, hashStringToSeed } from '../engine/prng';

export const names = [
  '인천 파도',
  '대전 시티',
  '안산 위너스',
  '전주 성벽',
  '성남 블랙',
  '강릉 솔',
  '청주 폭스',
  '수원 레드',
  '광주 로버스',
  '울산 웨일스',
  '부천 나인',
  '천안 유니온',
  '창원 그린',
  '서울 북부',
  '부산 마린',
  '춘천 블루',
  '서울 왕관',
  '포항 제철',
  '제주 선셋',
  '수영 베이',
  '한강 애슬레틱',
  '대구 윙스',
  '경기 아틀라스',
  '용인 타운',
];
export const colors = [
  '#1161e8',
  '#6638ce',
  '#09896b',
  '#cf6626',
  '#323a56',
  '#0094be',
  '#df4f86',
  '#e33145',
  '#ea5d18',
  '#114dab',
  '#9e253b',
  '#4e6a98',
  '#18805b',
  '#902b8c',
  '#00958d',
  '#3145ae',
  '#181f33',
  '#db2b43',
  '#e67d13',
  '#06997c',
  '#5741cd',
  '#235a8b',
  '#b62a65',
  '#354593',
];
export const styles = ['전방 압박', '두 줄 수비', '측면 돌파', '중앙 장악'];
export const leagues = ['챌린지 리그', '내셔널 리그', '프리미어 리그'];
export const roles = ['골키퍼', '수비수', '미드필더', '공격수'];
export const slots = [
  'GK',
  'LB',
  'CB',
  'CB',
  'RB',
  'DM',
  'CM',
  'AM',
  'LW',
  'ST',
  'RW',
  'GK',
  'CB',
  'LB',
  'CM',
  'AM',
  'ST',
  'RW',
];
export const role = (i: number) =>
  i === 0 || i === 11 ? 0 : i <= 4 || i === 12 || i === 13 ? 1 : i <= 7 || i === 14 || i === 15 ? 2 : 3;
const first = [
  '김',
  '한',
  '윤',
  '이',
  '이',
  '차',
  '정',
  '오',
  '홍',
  '박',
  '강',
  '진',
  '신',
  '권',
  '배',
  '송',
  '장',
  '서',
  '안',
  '조',
  '고',
  '문',
  '손',
  '류',
  '노',
  '최',
  '백',
];
const last = [
  '도영',
  '주원',
  '건호',
  '연우',
  '지호',
  '현민',
  '우진',
  '승재',
  '시온',
  '강민',
  '태오',
  '서준',
  '도윤',
  '준서',
  '이준',
  '해준',
  '하진',
  '준성',
  '선호',
  '윤재',
  '승민',
  '산',
  '지후',
  '승혁',
  '준영',
  '채훈',
  '현우',
  '유찬',
  '이안',
  '지한',
  '한별',
  '수현',
  '민성',
  '성준',
  '지완',
  '태현',
  '주혁',
  '도하',
  '지훈',
  '성원',
  '찬우',
  '민재',
  '재원',
  '원준',
  '준우',
];
export const traits = ['속도전', '플레이메이커', '해결사', '철벽', '슈퍼 서브', '지구력', '유망주'];
export const effects = [
  '측면 침투와 뒷공간 커버에 강해요',
  '패스 전개와 동료의 마무리를 도와요',
  '박스 안에서 마무리할 때 강해요',
  '수비 경합과 골문 방어에 강해요',
  '교체 투입 시 모든 능력 +10',
  '체력 소모가 절반으로 줄어요',
  '훈련과 경기 경험으로 더 빨리 성장해요',
];
export const limit = (x: number, l = 0, h = 100) => Math.min(h, Math.max(l, x));
export type Player = {
  id: string;
  name: string;
  age: number;
  role: number;
  trait: number;
  pace: number;
  touch: number;
  power: number;
  energy: number;
  xp: number;
  goals: number;
  apps: number;
  assists: number;
};
export type Club = { id: number; tier: number; players: Player[] };
export type Result = { a: number; b: number; x: number; y: number; round: number };
export type Rank = { id: number; pts: number; w: number; d: number; l: number; gf: number; ga: number };
export type Season = {
  year: number;
  tier: number;
  rank: number;
  pts: number;
  gf: number;
  ga: number;
  w: number;
  d: number;
  l: number;
  star: string;
  goals: number;
};
export type Phase = 'attack' | 'defend' | 'box';
export type Log = { at: number; text: string; side?: 'us' | 'them' };
export type Match = {
  field?: import('./match').Field;
  opp: number;
  index: number;
  minutes: number[];
  us: number;
  them: number;
  phase: Phase;
  lane: number;
  out: string[];
  log: Log[];
  last: number;
  counter: boolean;
  shots: number;
  against: number;
  starterIds: string[];
  pressure: number;
  corner?: boolean;
  corners?: number;
  lastFinish?: number;
};
export type Plan = 'balanced' | 'attack' | 'protect';
export type Game = {
  v: 1;
  seed: number;
  year: number;
  round: number;
  clubs: Club[];
  fixtures: [number, number][][];
  results: Result[];
  live?: Match;
  plan: Plan;
  funds: number;
  offers: Player[];
  trained: boolean;
  history: Season[];
  roundUp?: { match: Match; income: number; place: number };
  bid?: { id: string; price: number; club: number };
  note: string;
  academy: number;
  level: number;
};
export const roll = (...keys: (string | number)[]) => new SeededRng(hashStringToSeed(keys.join('-')));
export const overall = (p: Player) => Math.round((p.pace + p.touch + p.power) / 3);
export const skill = (p: Player, stat: 'pace' | 'power' | 'touch', m?: Match) =>
  Math.round(
    p[stat] -
      Math.max(0, 75 - p.energy) * 0.34 +
      (p.trait === 4 && m && !m.starterIds.includes(p.id) ? 10 : 0),
  );
export const price = (p: Player) =>
  Math.max(2, Math.round((overall(p) - 45) * 0.87 + (25 - p.age) * 0.36 + (p.trait === 6 ? 3 : 0)));
export const strength = (c: Club) =>
  Math.round(c.players.slice(0, 11).reduce((sum, p) => sum + overall(p), 0) / 11);
function player(seed: number, id: string, r: number, base: number, used: Set<string>) {
  const rng = roll(seed, id);
  let name = '';
  for (let j = 0; j < 300; j++) {
    name = rng.pick(first) + rng.pick(last);
    if (!used.has(name)) break;
  }
  used.add(name);
  const trait = rng.pick(
    [
      [3, 3, 5, 6],
      [3, 0, 5, 4, 6],
      [1, 1, 5, 4, 6],
      [2, 0, 4, 6],
    ][r],
  );
  const age = trait === 6 ? rng.int(17, 20) : rng.int(21, 32);
  const quality = base + rng.int(-4, 4);
  const stat = (plus: number) => limit(quality + rng.int(-6, 6) + plus, 34, 94);
  return {
    id,
    name,
    role: r,
    age,
    trait,
    pace: stat(trait === 0 ? 12 : 0),
    touch: stat(trait === 1 ? 9 : 0),
    power: stat(trait === 2 || trait === 3 ? 8 : 0),
    xp: 0,
    energy: 100,
    apps: 0,
    goals: 0,
    assists: 0,
  };
}
function fixtures(g: Game) {
  const weeks: [number, number][][] = Array.from({ length: 7 }, () => []);
  for (let tier = 0; tier < 3; tier++) {
    const ids = g.clubs.filter((c) => c.tier === tier).map((c) => c.id);
    const rng = roll(g.seed, g.year, tier);
    if (g.year > 1)
      for (let j = 7; j > 0; j--) {
        const k = rng.int(0, j);
        [ids[j], ids[k]] = [ids[k], ids[j]];
      }
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 4; j++) weeks[i].push([ids[j], ids[7 - j]]);
      ids.splice(1, 0, ids.pop()!);
    }
  }
  return weeks;
}
export function table(g: Game, tier = g.clubs[0].tier) {
  const data: Rank[] = g.clubs.map((c) => ({ id: c.id, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }));
  for (const { a, b, x, y } of g.results) {
    const l = data[a],
      r = data[b];
    l.gf += x;
    l.ga += y;
    r.gf += y;
    r.ga += x;
    if (x === y) {
      l.d++;
      r.d++;
      l.pts++;
      r.pts++;
    } else {
      const [w, loser] = x > y ? [l, r] : [r, l];
      w.w++;
      w.pts += 3;
      loser.l++;
    }
  }
  return data
    .filter((r) => g.clubs[r.id].tier === tier)
    .sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.id - b.id);
}
export const opponent = (g: Game, week = g.round) =>
  g.fixtures[week]?.find((pair) => pair.includes(0))?.find((id) => id !== 0) ?? -1;
function market(g: Game) {
  const used = new Set(g.clubs[0].players.map((p) => p.name));
  const rng = roll(g.seed, g.year, g.round, 'market');
  g.offers = Array.from({ length: 5 }, (_, i) =>
    player(
      g.seed,
      'sign-' + g.year + '-' + g.round + '-' + i,
      i < 4 ? i : rng.int(1, 3),
      56 + g.clubs[0].tier * 9 + rng.int(-4, 6) + (i === 4 ? 6 : 0),
      used,
    ),
  );
  g.bid = undefined;
  if (g.round % 2 === 1) {
    const p = rng.pick(g.clubs[0].players.slice(0, 11));
    g.bid = { club: opponent(g, g.round - 1), id: p.id, price: price(p) + rng.int(3, 7) };
  }
}
export function fresh(seed: number, level = 0): Game {
  const hero = [
    '백도겸',
    '김강우',
    '조민석',
    '이찬혁',
    '권재희',
    '박진',
    '한승현',
    '송지호',
    '윤시온',
    '장태오',
    '정우찬',
    '박현석',
    '문준',
    '오희승',
    '이로운',
    '진영호',
    '강현우',
    '최빈',
  ];
  const clubs = names.map((_, id) => {
    const tier = Math.floor(id / 8);
    const used = new Set(hero);
    const players = slots.map((_, i) =>
      player(
        seed,
        id + 'p' + i,
        role(i),
        53 + tier * 9 + (id % 8) - 3 + (id === 0 ? 4 : 0) - (i > 10 ? 5 : 0),
        used,
      ),
    );
    if (id === 0) {
      players.forEach((p, i) => (p.name = hero[i]));
      Object.assign(players[8], { pace: 78, power: 56, touch: 60, trait: 0, age: 20 });
      Object.assign(players[9], { pace: 48, power: 71, touch: 56, trait: 2, age: 30 });
      Object.assign(players[7], { pace: 52, power: 49, touch: 65, trait: 1, age: 25 });
      Object.assign(players[16], { pace: 60, power: 57, touch: 46, trait: 4, age: 19 });
    }
    return { id, tier, players };
  });
  const g: Game = {
    v: 1,
    seed,
    year: 1,
    round: 0,
    clubs,
    fixtures: [],
    results: [],
    plan: 'balanced',
    funds: 12,
    offers: [],
    trained: false,
    history: [],
    note: '',
    academy: 0,
    level,
  };
  g.fixtures = fixtures(g);
  market(g);
  kickoff(g, true);
  return g;
}
export function kickoff(g: Game, intro = false) {
  if (g.live || g.roundUp || g.round >= 7) return;
  const opp = opponent(g);
  const rng = roll(g.seed, g.year, g.round, 'kickoff');
  const minutes = intro ? [72] : [1];

  g.live = {
    opp,
    index: 0,
    minutes,
    us: 0,
    them: intro ? 1 : 0,
    phase: intro || rng.chance(0.55) ? 'attack' : 'defend',
    lane: -1,
    last: -1,
    counter: false,
    out: [],
    log: intro ? [{ at: 61, text: '수원 선제골, 코너킥에서 실점', side: 'them' }] : [],
    shots: 0,
    against: intro ? 1 : 0,
    starterIds: g.clubs[0].players.slice(0, 11).map((p) => p.id),
    pressure: 0,
  };
  if (intro)
    g.clubs[0].players.slice(0, 11).forEach((p, i) => (p.energy = i === 9 ? 39 : i === 8 ? 82 : 64));
}
export function swap(g: Game, i: number, j: number) {
  const team = g.clubs[0].players,
    m = g.live;
  if (i === j || !team[i] || !team[j] || team[i].role !== team[j].role || g.roundUp) return;
  if (m) {
    if (
      m.phase === 'box' ||
      m.field?.action === 'shot' ||
      m.out.length >= 3 ||
      i > 10 ||
      j < 11 ||
      m.out.includes(team[j].id)
    )
      return;
    if (m.field) {
      if (m.field.assist === i) m.field.assist = -1;
      m.field.message = team[j].name + ' 투입, ' + team[i].name + ' 교체';
    }
    m.out.push(team[i].id);
    m.log.push({ at: m.minutes[m.index], text: team[j].name + ' 투입, ' + team[i].name + ' 교체' });
  }
  [team[i], team[j]] = [team[j], team[i]];
}
export function sign(g: Game, id: string, index: number) {
  const p = g.offers.find((x) => x.id === id),
    old = g.clubs[0].players[index];
  if (!p || g.live || g.roundUp || old?.role !== p.role) return;
  const cost = price(p) - Math.floor(price(old) * 0.5);
  if (g.funds < cost) return;
  g.clubs[0].players[index] = p;
  g.funds -= cost;
  g.offers = g.offers.filter((x) => x !== p);
  if (g.bid?.id === old.id) g.bid = undefined;
  g.note = p.name + ' 영입 완료. ' + old.name + ' 이적';
}
export function sell(g: Game) {
  const team = g.clubs[0].players,
    b = g.bid;
  if (!b || g.live || g.roundUp) return;
  const i = team.findIndex((p) => p.id === b.id);
  if (i < 0) return;
  const prospect = player(
    g.seed,
    'academy-' + g.year + '-' + g.round,
    team[i].role,
    48 + g.clubs[0].tier * 7 + g.academy * 3,
    new Set(team.map((p) => p.name)),
  );
  prospect.trait = 6;
  prospect.age = 18;
  g.note = team[i].name + ' 이적, 유스 ' + prospect.name + ' 합류';
  team[i] = prospect;
  g.funds += b.price;
  g.bid = undefined;
}
function develop(p: Player, amount: number) {
  p.xp += amount * (p.trait === 6 ? 1.5 : 1);
  while (p.xp >= 100) {
    p.xp -= 100;
    for (const key of ['power', 'touch', 'pace'] as const) p[key] = Math.min(96, p[key] + 1);
  }
}
export function train(g: Game, index: number, type: 'rest' | 'drill' | 'build') {
  if (g.trained || g.live || g.roundUp) return;
  if (type === 'build') {
    if (g.funds < 10 || g.academy >= 3) return;
    g.academy++;
    g.funds -= 10;
    g.note = '육성 시설 확장 완료. 경기 경험치와 유스 능력이 올라요.';
  } else if (type === 'rest') {
    for (const p of g.clubs[0].players) p.energy = limit(p.energy + 18);
    g.note = '선수단 전체 회복 완료';
  } else {
    const p = g.clubs[0].players[index];
    if (!p || p.energy < 20) return;
    develop(p, 80);
    p.energy -= 15;
    g.note = p.name + ' 집중 훈련 완료';
  }
  g.trained = true;
}
export function finish(g: Game) {
  const m = g.live!;
  const players = g.clubs[0].players;
  for (const p of players) {
    const appeared = m.starterIds.includes(p.id) || m.out.includes(p.id) || players.indexOf(p) < 11;
    if (appeared) {
      p.apps++;
      develop(p, (p.age < 25 ? 38 : 22) + g.academy * 6);
    }
    p.energy = limit(p.energy + (appeared ? 23 : 46));
  }
  // Simulate every other fixture using the same schedule as the manager.
  for (const [a, b] of g.fixtures[g.round]) {
    const rng = roll(g.seed, g.year, g.round, a, b);
    const edge = (strength(g.clubs[a]) - strength(g.clubs[b])) * 0.023;
    const goals = (diff: number) =>
      Array.from({ length: 5 }, () => Number(rng.chance(limit(0.265 + diff, 0.08, 0.55)))).reduce(
        (x, y) => x + y,
        0,
      );
    g.results.push({
      a,
      b,
      x: a === 0 ? m.us : b === 0 ? m.them : goals(edge),
      y: a === 0 ? m.them : b === 0 ? m.us : goals(-edge),
      round: g.round,
    });
  }
  const income = m.us > m.them ? 5 : m.us === m.them ? 3 : 2;
  g.funds += income;
  const place = table(g).findIndex((r) => r.id === 0) + 1;
  g.roundUp = { match: m, income, place };
  g.round++;
  delete g.live;
  g.trained = false;
  g.note = '';
  if (g.round === 7) {
    const r = table(g)[place - 1];
    const star = [...players].sort((a, b) => b.goals - a.goals || b.assists - a.assists)[0];
    g.history.unshift({
      year: g.year,
      tier: g.clubs[0].tier,
      rank: place,
      pts: r.pts,
      w: r.w,
      d: r.d,
      l: r.l,
      gf: r.gf,
      ga: r.ga,
      star: star.name,
      goals: star.goals,
    });
  } else market(g);
}
export function advance(g: Game) {
  if (!g.roundUp) return;
  delete g.roundUp;
  if (g.round < 7) return;
  const tables = [0, 1, 2].map((t) => table(g, t));
  tables.forEach((list, t) =>
    list.forEach(({ id }, i) => {
      const c = g.clubs[id];
      c.tier = limit(t + (i < 2 ? 1 : i >= 6 ? -1 : 0), 0, 2);
      c.players.forEach((p, j) => {
        p.age++;
        p.energy = 100;
        p.goals = p.apps = p.assists = 0;
        if (p.age > 31) {
          p.pace = Math.max(30, p.pace - 3);
          p.power = Math.max(30, p.power - 1);
        }
        if (p.age >= 37 || (id > 0 && j === g.year % 11)) {
          const replacement = player(
            g.seed,
            'y' + g.year + '-' + id + '-' + j,
            p.role,
            52 + c.tier * 9 + (id ? 4 : g.academy * 3),
            new Set(c.players.map((x) => x.name)),
          );
          replacement.age = 19;
          c.players[j] = replacement;
          if (!id) g.note += p.name + ' 은퇴, ' + replacement.name + ' 합류. ';
        }
      });
    }),
  );
  g.year++;
  g.funds += 10;
  g.round = 0;
  g.results = [];
  g.fixtures = fixtures(g);
  market(g);
}
