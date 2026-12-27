// Compact fictional competition model. Club names are anchors for the player,
// all squads, coaches, finances and schedules belong to this alternate career.
import { SeededRng, hashStringToSeed } from '../engine/prng';
import { calculateOvr, arrayToStats, getPositionGroup } from '../engine/worldData';
import type { Position } from '../engine/types';

export type { Position };
export const rng = (seed: number, ...args: (string | number)[]) =>
  new SeededRng(hashStringToSeed([seed, ...args].join('/')));
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const leagues = [
  'K리그',
  'J리그',
  '브라질 리그',
  '에레디비시',
  '포르투갈 리그',
  '분데스리가',
  '세리에 A',
  '라리가',
  '프리미어리그',
  '리그 1',
  '사우디 리그',
];
export const countries = [
  ['대한민국', '한국', 0, 71],
  ['일본', '일본', 1, 73],
  ['브라질', '브라질', 2, 84],
  ['독일', '독일', 5, 82],
  ['스페인', '스페인', 7, 84],
  ['잉글랜드', '잉글랜드', 8, 84],
  ['프랑스', '프랑스', 9, 85],
] as const;
const data: [string, number[]][] = [
  ['부천 FC|대전 하나|포항 스틸러스|FC 서울|전북 현대|울산 HD', [52, 56, 60, 62, 65, 66]],
  [
    '쇼난 벨마레|교토 상가|가시마 앤틀러스|요코하마 F. 마리노스|우라와 레즈|비셀 고베',
    [54, 57, 62, 64, 65, 67],
  ],
  ['산투스|그레미우|보타포구|상파울루|플라멩구|파우메이라스', [60, 66, 68, 71, 74, 76]],
  ['스파르타 로테르담|헤이렌베인|AZ 알크마르|페예노르트|아약스|PSV', [61, 64, 70, 74, 76, 77]],
  ['히우 아브|보아비스타|브라가|스포르팅|포르투|벤피카', [62, 64, 72, 78, 79, 80]],
  ['마인츠|프라이부르크|라이프치히|레버쿠젠|도르트문트|바이에른 뮌헨', [69, 73, 78, 82, 83, 90]],
  ['파르마|피오렌티나|나폴리|AC 밀란|유벤투스|인터 밀란', [69, 76, 82, 84, 85, 87]],
  [
    '지로나|레알 소시에다드|아틀레틱 빌바오|아틀레티코 마드리드|바르셀로나|레알 마드리드',
    [71, 77, 80, 85, 90, 92],
  ],
  ['브라이턴|토트넘|맨체스터 유나이티드|아스널|리버풀|맨체스터 시티', [76, 81, 83, 88, 89, 91]],
  ['툴루즈|렌|릴|모나코|마르세유|파리 생제르맹', [67, 71, 74, 76, 78, 89]],
  ['알파테흐|알샤바브|알아흘리|알이티하드|알나스르|알힐랄', [62, 65, 72, 74, 76, 78]],
];
export const clubs = data.flatMap(([list, ratings], league) =>
  list
    .split('|')
    .map((name, i) => ({ name, league, base: ratings[i], europe: league >= 3 && league <= 9 })),
);
export const tactics = ['역습', '점유율', '강한 압박', '측면 전개'];
export const profiles = ['육성형', '실력 우선', '베테랑 선호'];
export const roles = ['벤치', '교체', '주전', '핵심'];
export const lastNames = [
  '장',
  '김',
  '신',
  '서',
  '황',
  '오',
  '박',
  '홍',
  '이',
  '권',
  '송',
  '강',
  '윤',
  '한',
];
export const firstNames = [
  '시온',
  '현우',
  '준서',
  '서진',
  '민규',
  '지호',
  '도윤',
  '진우',
  '도현',
  '이안',
  '유찬',
  '선우',
  '재민',
  '지한',
  '은호',
  '준영',
  '민재',
  '태오',
  '규민',
  '승현',
  '경민',
  '재윤',
];
const foreign = [
  '마테오',
  '엘리엇',
  '니코',
  '하비',
  '노아',
  '브루누',
  '사미',
  '레온',
  '데니스',
  '주앙',
  '알렉스',
  '루카',
  '다비드',
  '휴고',
  '네이선',
  '레미',
  '티아고',
  '제임스',
];
const families = [
  '모레노',
  '윌슨',
  '비에이라',
  '베르너',
  '로시',
  '실바',
  '프레이',
  '카터',
  '바르가스',
  '마이어',
  '클라인',
  '페레이라',
  '크루스',
  '루소',
  '샤를',
  '아우베스',
  '슈미트',
  '고메스',
  '베가',
  '로메로',
  '다 코스타',
  '포레',
  '뮐러',
  '브라운',
  '스토크스',
];
export function person(s: SeededRng, league = 0) {
  return league === 0
    ? s.pick(lastNames) + s.pick(firstNames)
    : league === 1
      ? s.pick(['이토', '사토', '고바야시', '다나카', '야마다', '이시이', '스즈키']) +
        ' ' +
        s.pick(['렌', '하루', '유토', '소타', '다이키', '카이', '리쿠'])
      : s.pick(foreign) + ' ' + s.pick(families);
}
export const rating = (pos: Position, stats: number[]) => calculateOvr(pos, arrayToStats(stats));
export type Club = {
  coach: string;
  style: number;
  profile: number;
  power: number;
  blocker: string;
  level: number;
  years: number;
  age: number;
  place: number;
  points: number;
  gd: number;
  cup: boolean;
  qualified: boolean;
};
export type Peer = {
  name: string;
  age: number;
  ovr: number;
  peak: number;
  club: number;
  goals: number;
  apps: number;
  awards: number;
  injury: number;
  late: boolean;
};
export function debutStats(pos: Position, style: number) {
  const base = {
    FW: [49, 49, 38, 45, 24, 43],
    MF: [45, 39, 51, 50, 39, 38],
    DF: [46, 25, 42, 32, 51, 48],
    GK: [50, 45, 49, 39, 43, 43],
  }[getPositionGroup(pos)];
  const a = base.map(
    (x, i) =>
      x +
      [
        [8, -2, -3, 4, -4, -3],
        [-3, 0, 9, 2, 0, -6],
        [-3, 5, -4, -5, 0, 8],
      ][style][i],
  );
  const offset = 46 - rating(pos, a);
  return a.map((x) => clamp(x + offset, 20, 75));
}
export function world(seed: number) {
  return clubs.map(({ base, league }, id): Club => {
    const s = rng(seed, id, 'staff'),
      age = s.int(20, 34);
    return {
      coach: person(s, league),
      style: s.int(0, 3),
      profile: [18, 19, 22, 27, 28, 29, 34].includes(id) ? 0 : s.int(0, 2),
      power: base,
      level: base + s.int(-5, 6),
      blocker: person(s, league),
      age,
      years: s.int(1, 4),
      points: 0,
      gd: 0,
      place: 6 - (id % 6),
      cup: false,
      qualified: id % 6 >= 4,
    };
  });
}
export function peers(seed: number, home: number, name: string) {
  const s = rng(seed, 'friends'),
    used = new Set([name]);
  return Array.from({ length: 10 }, (_, i): Peer => {
    const club =
      i === 0 ? home : i === 1 ? home + 1 : s.pick([19, 22, 29, 33, 45, 46, 49, 51, 53, 59, 41, 35, 37]);
    const league = i < 2 ? clubs[home].league : clubs[club].league;
    let who = person(s, league);
    while (used.has(who)) who = person(s, league);
    used.add(who);
    return {
      name: who,
      age: i < 2 ? 16 : s.int(19, 28),
      ovr: i === 0 ? 49 : i === 1 ? 43 : clubs[club].base + s.int(0, 6),
      peak: i === 0 ? s.int(81, 97) : i === 1 ? s.int(84, 99) : s.int(87, 99),
      club,
      goals: 0,
      apps: 0,
      awards: 0,
      injury: 0,
      late: i === 1,
    };
  });
}
export function odds(
  c: Club,
  pos: Position,
  stats: number[],
  age: number,
  trust: number,
  peers: Peer[],
  id: number,
  academy = false,
) {
  const ovr = rating(pos, stats);
  const fit = Math.round((stats[[0, 2, 5, 3][c.style]] - ovr) / 3);
  const training = c.profile === 0 && age <= 22 ? 5 : c.profile === 2 && age < 22 ? -4 : 0;
  const rival = peers
    .filter((p, i) => i < 2 && p.club === id && p.injury <= 4)
    .sort((a, b) => b.ovr - a.ovr)[0];
  const level = academy ? Math.round(46 + (c.power - 55) * 0.32) : Math.max(c.level, rival?.ovr ?? 0);
  const blocker = rival && (rival.ovr >= level || academy) ? rival.name : c.blocker;
  const gap = ovr - level + clamp(fit, -4, 4) + training + trust;
  const share = clamp(0.56 + gap * 0.035, 0.075, 0.98);
  const role = share >= 0.83 ? 3 : share >= 0.55 ? 2 : share >= 0.29 ? 1 : 0;
  return { role, share, level, blocker, fit, training };
}
export function updatePeers(list: Peer[], table: Club[], seed: number, age: number) {
  for (const [i, p] of list.entries()) {
    const s = rng(seed, age, i, 'peer'),
      c = table[p.club];
    p.injury = s.chance(0.12) ? s.int(6, 27) : 0;
    const youth = p.age < 18;
    p.apps = Math.max(
      0,
      Math.round(
        (youth ? 22 : 30) * clamp(0.7 + (p.ovr - c.power + (youth ? 18 : 0)) * 0.032, 0.16, 1),
      ) - p.injury,
    );
    p.goals = Math.round(p.apps * s.float(0.21, 0.94) * clamp(p.ovr / 78, 0.6, 1.25));
    const delta =
      p.age >= 32
        ? -s.int(1, 5)
        : p.age < 26
          ? s.int(i < 2 ? 3 : 1, i < 2 ? 8 : 6) * (p.late ? (p.age < 21 ? 0.47 : 1.6) : 1)
          : s.int(0, 2);
    p.ovr = clamp(p.ovr + Math.round(delta * (delta > 0 ? 0.48 + p.apps / 57 : 1)), 40, p.peak);
  }
}
export function moveWorld(table: Club[], list: Peer[], seed: number, age: number) {
  const moves: string[] = [];
  table.forEach((c, id) => {
    const s = rng(seed, age, id, 'move'),
      meta = clubs[id];
    c.power = clamp(
      c.power + (c.place === 1 ? 1 : c.place === 6 ? -1 : 0) + s.int(-1, 1),
      meta.base - 6,
      meta.base + 6,
    );
    c.qualified = c.place <= 2 || c.cup;
    if (--c.years <= 0 || ++c.age > 35) {
      c.years = s.int(1, 4);
      c.age = s.int(19, 29);
      c.blocker = person(s, meta.league);
      c.level = c.power + s.int(-6, 6);
    } else c.level = clamp(c.level + (c.age < 25 ? 2 : c.age > 31 ? -2 : 0), c.power - 9, c.power + 9);
    if (s.chance(c.place > 4 ? 0.48 : 0.092)) {
      c.coach = person(s, meta.league);
      c.style = s.int(0, 3);
      c.profile = s.int(0, 2);
    }
  });
  for (const [i, p] of list.entries()) {
    const s = rng(seed, age, p.name, 'move');
    p.age++;
    if (p.age > 37 && i >= 2) {
      p.age = 19;
      p.name = person(s, clubs[p.club].league);
      p.ovr = s.int(68, 82);
      p.awards = 0;
    }
    if (p.age === 18 || s.chance(p.apps < 12 ? 0.64 : 0.3)) {
      const target = table
        .map((c, id) => ({
          id,
          v:
            Math.abs(c.power - (p.ovr + s.int(-4, 5))) +
            s.float(0, 5) +
            (clubs[id].league === 10 && p.age < 30 ? 10 : 0),
        }))
        .sort((a, b) => a.v - b.v)[0].id;
      if (target !== p.club) {
        if (i < 2) moves.push(p.name + ' 이적　' + clubs[p.club].name + ' → ' + clubs[target].name);
        p.club = target;
      }
    }
  }
  return moves;
}
export type Fixture = { a: number; b: number; x: number; y: number; cup: boolean };
export function compete(
  table: Club[],
  list: Peer[],
  seed: number,
  age: number,
  club: number,
  boost: number,
) {
  const s = rng(seed, age, 'league'),
    games: Fixture[] = [];
  const quality = table.map(
    (c, i) =>
      c.power +
      (i === club ? boost : 0) +
      list.reduce(
        (sum, p) => sum + (p.club === i && p.apps > 15 ? clamp((p.ovr - c.power) * 0.38, -1, 5) : 0),
        0,
      ),
  );
  for (const c of table) {
    c.gd = c.points = 0;
    c.cup = false;
  }
  const game = (a: number, b: number, cup = false) => {
    const goals = (d: number) =>
      Array.from({ length: 6 }, () => +s.chance(clamp(0.223 + d * 0.009, 0.045, 0.66))).reduce(
        (x, y) => x + y,
        0,
      );
    let x = goals(quality[a] - quality[b] + 1),
      y = goals(quality[b] - quality[a]);
    if (cup && x === y) {
      if (s.chance(0.5)) x++;
      else y++;
    } else if (!cup) {
      table[a].points += x === y ? 1 : x > y ? 3 : 0;
      table[b].points += x === y ? 1 : y > x ? 3 : 0;
      table[a].gd += x - y;
      table[b].gd += y - x;
    }
    games.push({ a, b, x, y, cup });
    return x > y ? a : b;
  };
  leagues.forEach((_, l) => {
    const ids = Array.from({ length: 6 }, (_, i) => l * 6 + i);
    for (const a of ids) for (const b of ids) if (a !== b) for (let i = 0; i < 3; i++) game(a, b);
    ids
      .sort(
        (a, b) =>
          table[b].points - table[a].points || table[b].gd - table[a].gd || quality[b] - quality[a],
      )
      .forEach((id, i) => (table[id].place = i + 1));
  });
  const entries = clubs
    .map((_, i) => i)
    .filter((i) => clubs[i].europe)
    .sort((a, b) => Number(table[b].qualified) - Number(table[a].qualified) || quality[b] - quality[a])
    .slice(0, 16);
  for (let i = 15; i > 0; i--) {
    const j = s.int(0, i);
    [entries[i], entries[j]] = [entries[j], entries[i]];
  }
  let draw = entries;
  while (draw.length > 1)
    draw = draw.slice(0, draw.length / 2).map((a, i) => game(a, draw[draw.length - 1 - i], true));
  table[draw[0]].cup = true;
  return games;
}
