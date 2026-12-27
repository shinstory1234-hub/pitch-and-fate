import { getPositionGroup, getStatLabels, POSITIONS } from '../engine/worldData';
import {
  clamp,
  clubs,
  countries,
  world,
  peers,
  odds,
  compete,
  moveWorld,
  updatePeers,
  rating,
  rng,
  debutStats,
  person,
  profiles,
  tactics,
  type Position,
  type Peer,
  type Club,
} from './world';
export const drills = ['균형 훈련', '개인 훈련', '회복 우선', '주전 경쟁'];
const archetypes = [
  '조기 개화',
  '대기만성',
  '큰 경기의 해결사',
  '훈련광',
  '유리몸의 천재',
  '전술가의 제자',
  '철인',
];
export const chapters: Record<string, string> = {
  youth: '첫 스카우트',
  pro: '프로 데뷔',
  break: '폭발적인 성장',
  bench: '주전 경쟁에서 밀리다',
  oldCoach: '은사의 부름',
  abroad: '해외 진출',
  europe: '유럽 무대',
  duel: '동기와 맞대결',
  friends: '한솥밥',
  star: '동기를 추월하다',
  call: '첫 국가대표',
  league: '리그 우승',
  champions: '유럽 정상',
  runner: '결승에서 만난 동기',
  world: '월드컵 우승',
  ballon: '발롱도르',
  three: '세 번의 황금 공',
  injury: '긴 재활',
  return: '친정팀 복귀',
  gold: '대륙 정상',
  loan: '임대로 찾은 기회',
  top: '득점왕',
  late: '늦게 핀 꽃',
  captain: '주장 완장',
  future: '지도자의 길',
  record: '구단의 전설',
  legend: '마지막 월드컵',
  switch: '포지션 전환',
  rift: '감독과의 결별',
  revenge: '친정팀을 상대로',
  transfer: '세기의 계약',
  mentor: '후배의 성장',
  final: '마지막 시즌',
  best: '올해의 베스트 일레븐',
  hometown: '고향의 영웅',
  faith: '기다려 준 구단',
  rival: '동기의 발롱도르',
  veteran: '노장의 반전',
  national: '대표팀 주장',
  miss: '결승전의 상처',
  dream: '꿈의 구단',
};
type Offer = {
  id: number;
  salary: number;
  years: number;
  kind: '잔류' | '입단' | '이적' | '임대' | '재계약' | '복귀';
  reason: string;
};
type Scene = { id: string; title: string; text: string; a: string; b: string };
type Log = { id: string; text: string };
type Line = {
  age: number;
  club: number;
  youth: boolean;
  pos: Position;
  apps: number;
  starts: number;
  goals: number;
  assists: number;
  clean: number;
  score: number;
  ovr: number;
  before: number;
  stats: number[];
  value: number;
  salary: number;
  injury: number;
  caps: number;
  international: string;
  titles: string[];
  news: Log[];
  ranking: string[];
  place: number;
  cup: string;
  friend: Peer[];
  head: string;
  reason: string;
  coach: string;
  film?: 'SHOT' | 'PASS' | 'SAVE' | 'CUT';
  match?: string;
  note: string;
};
export type Life = {
  version: 1;
  name: string;
  seed: number;
  nation: number;
  pos: Position;
  dream: number;
  style: number;
  age: number;
  stats: number[];
  trait: number;
  peak: number;
  burst: number;
  club: number;
  start: number;
  trust: number;
  coach: string;
  mentor: string;
  years: number;
  salary: number;
  bank: number;
  value: number;
  fitness: number;
  clubYears: number;
  caps: number;
  total: number;
  awards: number;
  world: Club[];
  friends: Peer[];
  history: Line[];
  offers: Offer[];
  scene?: Scene;
  seen: string[];
  flags: string[];
  parent?: { id: number; years: number; salary: number };
  ended: boolean;
  phase: 'plan' | 'review' | 'retired';
  moves: string[];
  previous: number;
  streak: number;
  intlGoals: number;
};
export type Setup = {
  name: string;
  seed: number;
  nation: number;
  pos: Position;
  style: number;
  dream: number;
};
export type Plan = { offer: number; drill: number; focus: number; answer: number };
export const nextPlan = (): Plan => ({ offer: 0, drill: 0, focus: 1, answer: 0 });
export const current = (g: Life) => rating(g.pos, g.stats);
export const ageNow = (g: Life) => (g.phase === 'plan' ? g.age : g.history.at(-1)!.age);
export function money(n: number) {
  return n === 0
    ? '0'
    : n >= 10000
      ? (n / 10000).toFixed(1).replace(/\.0$/, '') + '억'
      : Math.round(n).toLocaleString('ko-KR') + '만';
}
export const talent = (g: Life) =>
  g.seen.includes('break') || g.age >= 24 || g.ended ? archetypes[g.trait] : '아직 발견되지 않음';
export function story(g: Life) {
  const last = g.history.at(-1);
  if (!last) return;
  const home = clubs[g.club].name,
    age = g.age;
  const possible = (id: string) => !g.flags.includes('event:' + id);
  const story = (id: string, title: string, text: string, a: string, b: string): Scene => ({
    id,
    title,
    text,
    a,
    b,
  });
  if (last.injury >= 13 && possible('rehab'))
    return story(
      'rehab',
      '수술 뒤 첫 훈련',
      '의료진은 복귀를 늦추고 하체를 보강하자고 합니다. 주전 자리는 이미 다른 선수에게 넘어갔습니다.',
      '재활에 집중  /  초반 결장, 체력 회복',
      '조기 복귀  /  주전 경쟁, 재발 위험',
    );
  if (age >= 34 && g.caps > 0 && age % 4 === 0 && possible('lastCup'))
    return story(
      'lastCup',
      '마지막 월드컵',
      '대표팀에서 한 번 더 뛰어달라는 요청이 왔습니다. 구단은 시즌 후반 체력을 걱정합니다.',
      '대표팀에 도전  /  선발 경쟁 가산',
      '대표팀 은퇴  /  소속팀에 집중',
    );
  if (g.awards >= 3 && possible('icon'))
    return story(
      'icon',
      '세 번째 발롱도르',
      '후배들에게 기회를 양보할지, 개인 기록을 더 늘릴지 결정할 때입니다.',
      '후배를 키운다  /  구단 전력 +4',
      '기록에 도전  /  출전 증가, 체력 소모',
    );
  if (last.news.some((n) => n.id === 'miss') && possible('redemption'))
    return story(
      'redemption',
      '결승전 다음 날',
      '승부차기 실패 후 코치가 전담 키커를 바꾸려 합니다.',
      '계속 맡는다  /  킥 집중 훈련',
      '내려놓는다  /  컨디션 회복',
    );
  if (g.clubYears >= 4 && age >= 21 && possible('armband') && last.starts >= 18)
    return story(
      'armband',
      home + '의 주장 제안',
      '계속 남는다면 감독이 완장을 맡기겠다고 합니다. 이번 제안은 다른 팀으로 옮기면 사라집니다.',
      '잔류 시 주장 수락  /  신뢰 상승',
      '경쟁을 택한다  /  훈련 효과 상승',
    );
  if (age >= 30 && possible('reinvent') && g.pos !== 'GK')
    return story(
      'reinvent',
      '한 줄 아래서 다시 시작할까?',
      '스피드가 떨어지고 있습니다. 코치가 ' + newRole(g.pos) + ' 전환을 권했습니다.',
      '전환  /  새 포지션의 핵심 능력 강화',
      '기존 역할 유지  /  스피드 훈련',
    );
  if (age >= 32 && possible('coach'))
    return story(
      'coach',
      '지도자 과정에 초대받았습니다',
      '훈련 시간을 나눠 유소년팀 코치로 일할 수 있습니다.',
      '코치를 겸한다  /  후배 육성, 출전 감소',
      '선수에 집중  /  체력 회복',
    );
  if (age >= 19 && last.starts < 10 && possible('row'))
    return story(
      'row',
      '왜 나를 쓰지 않나요?',
      home + ' 감독과 면담이 잡혔습니다. 구단에서 주전을 보장하기 어렵다고 합니다.',
      '이적을 공개 요구  /  타 팀에서 의욕 상승, 잔류 시 신뢰 하락',
      '기다린다  /  잔류 시 신뢰 상승',
    );
  if (age >= 18 && g.friends[0].club === g.club && possible('partner'))
    return story(
      'partner',
      g.friends[0].name + '와 같은 라커룸',
      '동기와 함께 뛰려면 한 명이 움직임을 바꿔야 합니다.',
      '역할을 나눈다  /  잔류 시 경쟁 완화',
      '정면 승부  /  개인 훈련 강화',
    );
  if (age >= 20 && last.goals >= 16 && possible('spot'))
    return story(
      'spot',
      '페널티킥을 맡아달라는 부탁',
      '골든 부츠를 노릴 기회입니다. 동료는 자신이 전담 키커로 남고 싶어 합니다.',
      '내가 찬다  /  이번 시즌 득점 기회 증가',
      '동료에게 양보  /  팀워크 증가',
    );
  if (age >= 18 && g.bank >= 2500 && possible('staff'))
    return story(
      'staff',
      '개인 트레이너의 제안',
      '연봉 중 2,500만 원으로 매 시즌 몸을 관리해 줄 전담 코치를 고용할 수 있습니다.',
      '고용  /  일시금 2,500만 원, 부상 위험 감소',
      '보류  /  비용 절약',
    );
  if (age >= 24 && g.bank >= 30000 && possible('academy'))
    return story(
      'academy',
      '모교에서 온 편지',
      '후배들의 해외 연수를 지원하면 친정 구단에 유망주가 합류합니다.',
      '3억 원 후원  /  친정팀 전력 상승',
      '개인 훈련  /  성장 보너스',
    );
}
function newRole(pos: Position): Position {
  return pos === 'CB'
    ? 'CDM'
    : pos === 'CDM' || pos === 'LB' || pos === 'RB'
      ? 'CB'
      : pos === 'CM' || pos === 'CAM'
        ? 'CDM'
        : pos === 'ST'
          ? 'CAM'
          : 'CM';
}
export function create(setup: Setup): Life {
  const { seed, nation, pos, style, dream } = setup,
    s = rng(seed, 'setup'),
    league = countries[nation][2];
  const start = league * 6 + s.int(0, 2),
    table = world(seed),
    name = setup.name.trim().slice(0, 12) || person(s, league);
  const trait = s.int(0, 6),
    peak = clamp(s.int(82, 98) + (trait === 4 ? 6 : 0), 82, 99);
  const g: Life = {
    version: 1,
    name,
    seed,
    nation,
    pos,
    dream,
    style,
    age: 16,
    stats: debutStats(pos, style),
    trait,
    peak,
    burst: trait === 0 ? 17 : trait === 1 ? s.int(23, 27) : s.int(18, 22),
    club: start,
    start,
    trust: 0,
    coach: table[start].coach,
    mentor: table[start].coach,
    years: 1,
    salary: 0,
    bank: 0,
    value: 0,
    fitness: 100,
    clubYears: 0,
    caps: 0,
    total: 0,
    awards: 0,
    world: table,
    friends: peers(seed, start, name),
    history: [],
    offers: [],
    seen: [],
    flags: [],
    ended: false,
    phase: 'plan',
    moves: [],
    previous: -1,
    streak: 0,
    intlGoals: 0,
  };
  g.offers = [{ id: start, salary: 0, years: 1, kind: '잔류', reason: '유소년팀 첫 시즌' }];
  return g;
}
export function forecast(g: Life, id: number) {
  const c = g.world[id];
  const trust = id === g.club && c.coach === g.coach ? g.trust : c.coach === g.mentor ? 4 : 0;
  return odds(c, g.pos, g.stats, g.age, trust, g.friends, id, g.age < 18);
}
const salary = (pow: number, ovr: number) =>
  Math.round(Math.max(600, 1200 * Math.pow(1.157, ovr - 52)) * (0.6 + pow / 160));
function market(g: Life) {
  const o = current(g),
    s = rng(g.seed, g.age, 'market'),
    youth = g.age < 18,
    last = g.history.at(-1)!;
  const offers: Offer[] = [];
  function add(id: number, reason: string, kind: Offer['kind'] = '이적') {
    if (id < 0 || offers.some((c) => c.id === id) || offers.length >= 5) return;
    const team = g.world[id],
      stay = kind === '잔류';
    const pay = youth
      ? 0
      : kind === '임대'
        ? g.salary
        : stay
          ? g.salary
          : Math.round(salary(team.power, o) * (clubs[id].league === 10 ? 3 : 1) * s.float(0.85, 1.3));
    offers.push({
      id,
      reason,
      kind,
      salary: pay,
      years: youth || kind === '임대' ? 1 : stay ? g.years : s.int(2, 4),
    });
  }
  if (g.parent) {
    g.club = g.parent.id;
    g.years = g.parent.years;
    g.salary = g.parent.salary;
    delete g.parent;
    g.trust = 0;
    g.clubYears = 0;
    add(g.club, '임대 계약이 끝나 원소속팀으로 돌아갑니다.', '복귀');
    offers[0].salary = g.salary;
    offers[0].years = g.years;
  } else if (youth) add(g.club, '유소년팀이 한 시즌 더 함께하길 원합니다.');
  else if (g.years > 0)
    add(
      g.club,
      g.coach !== g.world[g.club].coach
        ? '감독 교체로 주전 경쟁이 다시 시작됩니다.'
        : '기존 계약과 감독의 신뢰를 이어갑니다.',
      '잔류',
    );
  else if (g.age <= 32 || last.apps >= 10)
    add(
      g.club,
      g.age === 18 ? '유소년팀에서 1군 계약을 제안했습니다.' : '새 계약 조건을 제시했습니다.',
      g.age === 18 ? '입단' : '재계약',
    );
  if (g.age === 17) {
    const l = clubs[g.start].league;
    add(l * 6 + (last.score >= 6.95 ? 5 : 4), '전국 대회에서 지켜본 국내 강팀의 제안입니다.', '입단');
    const scouting = last.score >= 7.65 ? [22, 28, 34] : last.score >= 7 ? [19, 26, 31] : [18, 24, 19];
    const european = s.pick(scouting.filter((id) => clubs[id].league !== l));
    add(
      european,
      last.score >= 7
        ? '지난 시즌 활약에 해외 유스팀이 먼저 연락했습니다.'
        : '해외 유스팀이 성장 가능성을 보고 자리를 내줬습니다.',
      '입단',
    );
    offers[0].kind = '잔류';
    return offers;
  }
  const candidates = g.world.map((c, id) => ({ id, strength: c.power, role: forecast(g, id).role }));
  const pick = (target: number, test: (t: (typeof candidates)[number]) => boolean) => {
    const pool = candidates.filter(
      (t) => t.id !== g.club && !offers.some((v) => v.id === t.id) && test(t),
    );
    return (
      pool
        .map((t) => ({ ...t, score: Math.abs(target - t.strength) + s.float(0, 4) }))
        .sort((a, b) => a.score - b.score)[0]?.id ?? -1
    );
  };
  const reputation = clamp(
    o + Math.floor((last.score - 6.7) * 5) + Math.min(5, last.titles.length * 2),
    50,
    99,
  );
  if (g.years > 1 && forecast(g, g.club).role <= 1)
    add(
      pick(o - 6, (t) => t.role > 1),
      '출전 시간을 확보하고 1년 뒤 원소속팀에 복귀합니다.',
      '임대',
    );
  if (g.age >= 26 && g.start !== g.club && g.world[g.start].place >= 5)
    add(g.start, '하위권으로 밀린 친정팀이 도움을 청했습니다.');
  if (g.age >= 30)
    add(
      pick(75, (t) => clubs[t.id].league === 10),
      '베테랑을 위한 고액 계약입니다.',
    );
  const coach = g.world.findIndex(
    (c, i) => c.coach === g.mentor && i !== g.club && c.power <= reputation + 12,
  );
  if (coach >= 0 && s.chance(0.45)) add(coach, '유소년 시절 은사가 다시 함께하자고 합니다.');
  if (g.dream !== g.club && reputation >= clubs[g.dream].base - 5 && s.chance(0.58))
    add(g.dream, '어릴 때부터 응원하던 팀의 영입 제안입니다.');
  const peer = g.friends[0];
  if (
    peer.club !== g.club &&
    g.age > 18 &&
    s.chance(0.24) &&
    Math.abs(g.world[peer.club].power - o) < 11
  )
    add(peer.club, peer.name + '와 같은 포지션을 놓고 경쟁할 수 있습니다.');
  add(
    pick(reputation + 7, (t) => t.strength <= reputation + 11 && clubs[t.id].league !== 10),
    '한 단계 높은 무대에서 자리를 두고 경쟁합니다.',
  );
  add(
    pick(o - 6, (t) => t.role >= 2 && clubs[t.id].league !== 10),
    '선발 출전을 우선한다면 유리한 조건입니다.',
  );
  if (s.chance(0.6) || offers.length < 3)
    add(
      pick(o, (t) => t.strength <= reputation + 5 && clubs[t.id].europe),
      '유럽 스카우트가 지켜본 구단입니다.',
    );
  return offers;
}
export function training(g: Life) {
  const group = getPositionGroup(g.pos);
  return { FW: [1, 0, 3], MF: [2, 3, 5], DF: [4, 5, 0], GK: [0, 2, 1] }[group];
}
export function outline(g: Life, o: Offer) {
  const c = g.world[o.id],
    f = forecast(g, o.id);
  return [
    c.coach + ' 감독',
    profiles[c.profile],
    tactics[c.style],
    f.fit >= 2 ? '전술 적합' : f.fit <= -2 ? '전술 부적합' : '',
  ]
    .filter(Boolean)
    .join('  /  ');
}
export function simulate(input: Life, plan: Plan): Life {
  if (input.ended || input.phase !== 'plan' || !input.offers[plan.offer]) return input;
  const g = structuredClone(input),
    age = g.age,
    youth = age < 18,
    s = rng(g.seed, age, 'life');
  const offer = g.offers[plan.offer],
    id = offer.id,
    c = g.world[id],
    club = clubs[id],
    old = g.club,
    prior = g.history.at(-1);
  const news: Log[] = [],
    titles: string[] = [];
  const note = (id: string, text: string) => {
    if (!g.seen.includes(id)) g.seen.push(id);
    news.push({ id, text });
  };
  const active = (key: string, choice = 0) => g.scene?.id === key && plan.answer === choice;
  if (g.scene) g.flags.push('event:' + g.scene.id);
  const initial = current(g);
  if (offer.kind === '임대') {
    g.parent = { id: old, years: g.years - 1, salary: g.salary };
    note('loan', club.name + '에서 한 시즌 동안 임대로 뛰었습니다.');
  }
  if (id !== old) {
    g.previous = old;
    g.trust = 0;
    g.clubYears = 0;
    g.club = id;
    if (id === g.start) note('return', age + '세에 다시 ' + club.name + ' 유니폼을 입었습니다.');
    if (c.coach === g.mentor) note('oldCoach', g.mentor + ' 감독과 첫 훈련을 함께했습니다.');
    if (club.league !== countries[g.nation][2] && !g.seen.includes('abroad'))
      note('abroad', '첫 해외 진출. ' + club.name + '에서 생활을 시작했습니다.');
  }
  if (c.coach !== g.coach) g.trust = c.coach === g.mentor ? 4 : 0;
  g.coach = c.coach;
  g.clubYears++;
  g.years = offer.years - 1;
  g.salary = offer.salary;
  g.bank += g.salary;
  if (active('staff')) {
    g.bank -= 2500;
    g.flags.push('staff');
  }
  if (active('academy')) {
    g.bank -= 30000;
    g.world[g.start].power += 4;
    note('mentor', '모교의 해외 연수생이 ' + clubs[g.start].name + '에 합류했습니다.');
  }
  if (active('armband') && id === old) {
    g.trust += 5;
    g.flags.push('captain:' + id);
    note('captain', club.name + '의 주장으로 선출됐습니다.');
  }
  if (active('coach')) {
    c.power += 2;
    note('future', '유소년 코치 겸 선수로 계약했습니다.');
  }
  if (active('lastCup', 1)) g.flags.push('retireNT');
  if (active('row')) {
    g.trust = id === old ? -6 : 3;
    note(
      'rift',
      id === old
        ? '이적 요청이 무산되며 감독의 신뢰가 떨어졌습니다.'
        : '면담 끝에 팀을 떠나 다시 기회를 얻었습니다.',
    );
  }
  if (active('row', 1) && id === old) {
    g.trust += 5;
    note('faith', '기다림 끝에 감독이 더 많은 기회를 약속했습니다.');
  }
  if (active('partner') && id === old) g.trust += 6;
  if (active('reinvent')) {
    const from = g.pos;
    g.pos = newRole(g.pos);
    for (const k of training(g)) g.stats[k] = Math.min(97, g.stats[k] + 8);
    note('switch', from + '에서 ' + g.pos + '로 전환했습니다.');
  } else if (active('reinvent', 1)) g.stats[0] = Math.min(97, g.stats[0] + 3);
  const group = getPositionGroup(g.pos),
    forward = group === 'FW',
    keeper = group === 'GK',
    def = group === 'DF',
    mid = group === 'MF';
  const before = current(g),
    f = forecast(g, id),
    drill = plan.drill,
    heavy = drill === 3,
    rest = drill === 2;
  const fitness = clamp(
    g.fitness +
      (rest ? 23 : 0) +
      (active('coach', 1) || active('redemption', 1) || active('lastCup', 1) ? 14 : 0),
    30,
    100,
  );
  const hazard =
    (0.12 +
      Math.max(0, 76 - fitness) * 0.007 +
      (heavy ? 0.15 : rest ? -0.07 : 0) +
      (g.trait === 4 ? 0.14 : 0) +
      (age >= 31 ? 0.08 : 0) +
      (active('rehab', 1) ? 0.22 : 0)) *
    (g.flags.includes('staff') ? 0.53 : 1) *
    (g.trait === 6 ? 0.42 : 1);
  const injury = active('rehab') ? 5 : s.chance(hazard) ? s.int(3, youth ? 12 : 21) : 0;
  const share = clamp(
    f.share +
      (heavy ? 0.16 : rest ? -0.06 : 0) +
      (active('icon', 1) ? 0.09 : active('coach') || active('icon') ? -0.16 : 0) +
      s.float(-0.065, 0.065),
    0.04,
    1,
  );
  const fixtures = youth ? 22 : 30,
    available = fixtures - injury;
  let starts = Math.round(available * clamp(share * 1.22 - 0.2, 0, 1)),
    apps = Math.min(available, starts + Math.round((available - starts) * (0.12 + share * 0.54)));
  if (age === 16) {
    apps = Math.max(apps, Math.min(available, 13));
    starts = Math.max(starts, Math.min(apps, 6));
  }
  const minutes = starts + (apps - starts) * 0.32;
  const relative = before - (youth ? 44 : club.base) + f.fit;
  const form =
    s.float(-0.5, 0.54) +
    (fitness - 76) * 0.006 +
    clamp(relative * 0.026, -0.39, 0.48) +
    (active('row') && old !== id ? 0.15 : 0);
  const attack = clamp(0.43 + form * 0.34 + (g.stats[keeper ? 0 : 1] - before) * 0.008, 0.1, 1.15);
  const boost =
    clamp((before - c.power + form * 11) * share * 0.46, -6, 9) +
    (active('spot', 1) ? 2 : 0) +
    (active('icon') ? 4 : 0) +
    (g.flags.includes('captain:' + id) && g.clubYears >= 4 ? 1 : 0);
  updatePeers(g.friends, g.world, g.seed, age);
  const games = compete(g.world, g.friends, g.seed, age, id, youth ? 0 : boost);
  const mine = games.filter((r) => r.a === id || r.b === id),
    cup = mine.filter((r) => r.cup);
  const won = (r: (typeof games)[number]) => (r.a === id ? r.x > r.y : r.y > r.x);
  const cupApps = youth ? 0 : Math.min(cup.length, Math.round(cup.length * share));
  apps += cupApps;
  starts += Math.min(cupApps, Math.floor(cupApps * share));
  const totalM = minutes + cupApps * 0.8;
  const goalsFor = mine.reduce((a, r) => a + (r.a === id ? r.x : r.y), 0);
  const goals = Math.min(
    youth ? 40 : goalsFor,
    Math.max(
      0,
      Math.round(
        totalM * attack * (forward ? 1.35 : mid ? 0.54 : def ? 0.15 : 0) +
          (active('spot') ? s.int(2, 5) : 0) +
          (!keeper && totalM > 1 ? s.float(-1.5, 1.8) : 0),
      ),
    ),
  );
  const assists = Math.min(
    youth ? 35 : goalsFor - goals,
    Math.max(
      0,
      Math.round(
        totalM *
          (mid ? 0.39 : forward ? 0.23 : keeper ? 0.022 : 0.115) *
          clamp(1 + form * 0.6 + (g.stats[keeper ? 3 : 2] - before) * 0.018, 0.35, 2) *
          s.float(0.68, 1.25),
      ),
    ),
  );
  const clean = youth
    ? Math.round(apps * clamp(0.3 + form * 0.15, 0, 0.62))
    : Math.min(
        apps,
        Math.round((mine.filter((r) => (r.a === id ? !r.y : !r.x)).length * apps) / mine.length),
      );
  const score = apps
    ? +clamp(
        6.6 + form + ((goals + assists) / apps) * 0.75 + (keeper || def ? (clean / apps) * 1.32 : 0),
        5.2,
        9.9,
      ).toFixed(2)
    : 0;
  const played = clamp(totalM / fixtures, 0, 1);
  const surge = g.burst === age && played > 0.16;
  const late = g.trait === 1 && age < g.burst;
  const p = age < 20 ? 5.3 : age <= 23 ? 3.7 : age < 27 ? 2 : age < 30 ? 0.7 : 0;
  const bonus =
    (g.trait === 3 && drill === 1 ? 1.9 : 0) +
    (g.trait === 5 && f.fit > 0 ? 1.7 : 0) +
    (c.profile === 0 && age < 23 ? 1.25 : 0) +
    (active('armband', 1) || active('academy', 1) || active('partner', 1) ? 1 : 0);
  const growth =
    (p + bonus + s.float(-1.2, 1.4) + clamp((score - 6.6) * 1.3, -1, 1.4)) *
      (0.39 + 0.74 * played) *
      (late ? 0.7 : 1) *
      (rest ? 0.81 : 1) +
    (surge ? s.int(6, 11) : 0);
  const decline = age >= 30 ? (age - 29) * 0.58 * (keeper ? 0.64 : 1) * (g.trait === 6 ? 0.76 : 1) : 0;
  const focus = clamp(plan.focus, 0, 5);
  const gain = Math.min(g.peak - before, Math.max(0, growth)) - decline;
  const oldStats = [...g.stats];
  g.stats = g.stats.map((x, i) =>
    clamp(
      Math.round(
        x +
          gain +
          (drill === 1 ? (i === focus ? 4 : -0.55) : 0) +
          (i === 1 && active('redemption') ? 3 : 0) +
          s.float(-1.2, 1.2) -
          (age >= 30 && i === 0 && !keeper ? 1 : 0),
      ),
      22,
      99,
    ),
  );
  if (before >= g.peak && age < 30) g.stats = g.stats.map((n, i) => Math.max(n, oldStats[i] - 1));
  if (before > g.peak) g.peak = before;
  while (current(g) > g.peak) g.stats = g.stats.map((x) => Math.max(20, x - 1));
  const ovr = current(g);
  g.total += apps;
  g.trust = clamp(g.trust + (score >= 7 ? 2 : score >= 6.5 ? 1 : -1), -6, 7);
  g.fitness = clamp(
    fitness +
      14 -
      23 * played -
      (heavy ? 13 : 0) -
      (injury ? 7 : 0) +
      (active('rehab') ? 26 : 0) +
      (rest ? 14 : 0) -
      (active('icon', 1) ? 14 : 0),
    32,
    100,
  );
  g.value = Math.round(
    (youth ? 600 : 2250) *
      Math.pow(1.148, ovr - 50) *
      (0.7 + 0.5 * played) *
      Math.pow(0.78, Math.max(0, age - 28)),
  );
  if (age === 16)
    note(
      'youth',
      g.friends[0].name +
        '도 같은 해 ' +
        g.friends[0].apps +
        '경기 ' +
        g.friends[0].goals +
        '골을 기록했습니다.',
    );
  if (!youth && apps && !g.seen.includes('pro'))
    note('pro', club.name + '에서 프로 데뷔. 첫 시즌 선발 ' + starts + '경기.');
  if (!youth && apps && club.europe && !g.seen.includes('europe'))
    note('europe', '유럽 1군에서 처음으로 출전했습니다.');
  if (id === g.dream && !youth && apps && !g.seen.includes('dream'))
    note('dream', '꿈꾸던 ' + club.name + '에서 데뷔했습니다.');
  if (injury >= 13)
    note('injury', injury + '경기 결장. 재활 기간에 ' + f.blocker + ' 선수가 기회를 잡았습니다.');
  if (!youth && starts < 8 && injury < 10)
    note('bench', f.blocker + '에게 밀려 선발은 ' + starts + '경기에 그쳤습니다.');
  if (surge || ovr - before >= 10)
    note('break', '종합 능력 ' + before + ' → ' + ovr + '. 스카우트 평가가 바뀌었습니다.');
  if (g.trait === 1 && surge) note('late', age + '세에 찾아온 뒤늦은 성장기입니다.');
  if (g.clubYears === 9) note('record', club.name + ' 입단 9년째, 구단 명예의 전당에 올랐습니다.');
  if (g.salary >= 1000000 && offer.kind !== '잔류')
    note('transfer', club.name + '와 연봉 ' + money(g.salary) + ' 원 계약을 체결했습니다.');
  if (age >= 32 && score >= 7.45 && apps > 20)
    note('veteran', '베테랑의 반격. ' + apps + '경기 평균 평점 ' + score + '를 기록했습니다.');
  let match = '';
  if (!youth && apps) {
    if (c.place === 1) {
      titles.push('리그 우승');
      note('league', club.name + '이 승점 ' + c.points + '점으로 리그 정상에 올랐습니다.');
      if (id === g.start) note('hometown', '첫 소속팀에 우승컵을 안겼습니다.');
    }
    if (c.cup && cupApps) {
      titles.push('챔피언스리그');
      note('champions', '유럽 챔피언스리그 우승을 차지했습니다.');
    }
    if (cup.length === 4 && cupApps) {
      const final = cup.at(-1)!;
      match =
        '챔피언스리그 결승　' +
        clubs[final.a].name +
        ' ' +
        final.x +
        ' : ' +
        final.y +
        ' ' +
        clubs[final.b].name;
    }
    for (const [i, p] of g.friends.slice(0, 2).entries()) {
      if (p.club === id) {
        note('friends', p.name + '와 주전 경쟁. 나 ' + apps + '경기, 동기 ' + p.apps + '경기.');
        continue;
      }
      const duel = mine.filter((r) => r.a === p.club || r.b === p.club).at(-1);
      if (duel && p.apps && apps >= 6 && (!duel.cup || cupApps)) {
        const final = duel === games.at(-1);
        note(
          final ? 'runner' : 'duel',
          p.name +
            '와 ' +
            (final ? '유럽 결승' : '맞대결') +
            '　' +
            club.name +
            ' ' +
            (duel.a === id ? duel.x + ' : ' + duel.y : duel.y + ' : ' + duel.x) +
            ' ' +
            clubs[p.club].name,
        );
      }
      if (
        i === 0 &&
        !g.seen.includes('star') &&
        prior &&
        prior.ovr <= prior.friend[0].ovr &&
        ovr > p.ovr
      )
        note('star', '처음으로 ' + p.name + '보다 높은 종합 능력을 기록했습니다.');
    }
    if (
      g.previous >= 0 &&
      id !== g.previous &&
      mine.some((r) => (r.a === g.previous || r.b === g.previous) && won(r)) &&
      goals >= 5
    )
      note('revenge', '이전 소속팀 ' + clubs[g.previous].name + '를 상대로 승리했습니다.');
    if (
      goals >=
      Math.max(
        19,
        ...g.friends.filter((p) => clubs[p.club].league === club.league).map((p) => p.goals + 1),
      )
    ) {
      titles.push('득점왕');
      note('top', goals + '골로 득점왕에 올랐습니다.');
    }
    if (score >= 7.44 && apps >= 20) {
      titles.push('베스트 11');
      note('best', '리그 베스트 일레븐에 선정됐습니다.');
    }
  }
  const nt = countries[g.nation],
    called =
      !youth &&
      !g.flags.includes('retireNT') &&
      apps >= 8 &&
      ovr + clamp((score - 6.8) * 5, -4, 6) + (active('lastCup') ? 9 : 0) >= nt[3];
  const caps = called ? s.int(4, 10) : 0;
  let international = '';
  if (called) {
    if (!g.caps) note('call', nt[0] + ' 성인 대표팀에 처음 발탁됐습니다.');
    if (g.caps < 80 && g.caps + caps >= 80) {
      g.flags.push('national');
      note('national', '대표팀 주장 완장을 받았습니다.');
    }
    g.caps += caps;
    g.intlGoals += Math.round(caps * (goals / (apps || 1)) * s.float(0.35, 1.05));
    if (age % 2 === 0) {
      const wc = age % 4 === 0,
        event = wc ? '월드컵' : g.nation < 2 ? '아시안컵' : g.nation === 2 ? '코파 아메리카' : '유로';
      const strength =
        ovr * 0.44 + nt[3] * 0.56 + (g.trait === 2 ? 6 : 0) + (g.flags.includes('national') ? 2 : 0);
      let wins = 0;
      while (
        wins < 4 &&
        s.chance(clamp(0.66 + (strength - (wc ? 84 : 77)) * 0.019 - wins * 0.048, 0.24, 0.92))
      )
        wins++;
      international = event + ' ' + ['16강', '8강', '4강', '준우승', '우승'][wins];
      if (active('lastCup')) note('legend', '마지막 도전에서 ' + international + '을 기록했습니다.');
      if (wins === 4) {
        titles.push(event);
        note(wc ? 'world' : 'gold', nt[0] + ' 대표로 ' + event + ' 우승컵을 들었습니다.');
      }
      if (wins === 3 && !keeper && s.chance(0.5))
        note('miss', event + ' 결승 승부차기에서 내 킥이 골대를 맞았습니다.');
    }
  }
  const award = (ability: number, performance: number, team: Club) =>
    ability * 0.74 +
    performance +
    (team.cup ? 10 : 0) +
    (team.place === 1 ? 4 : 0) +
    team.power * 0.16 -
    Math.max(0, 84 - team.power) * 0.88;
  const race = g.friends.map((p, i) => ({
    i,
    name: p.name,
    score: award(p.ovr, p.goals * 0.65 + p.apps * 0.19 + s.float(15, 22), g.world[p.club]),
  }));
  race.push({
    i: -1,
    name: g.name,
    score:
      !youth && apps >= 12 && ovr >= 85
        ? award(
            ovr,
            goals * 0.5 +
              assists * (mid ? 0.59 : 0.47) +
              (keeper ? clean * 0.96 : def ? clean * 0.76 : 0) +
              (score - 6) * 5 +
              apps * 0.14 +
              (titles.includes('월드컵') ? 16 : 0) +
              (titles.includes('득점왕') ? 2 : 0) +
              (g.trait === 2 && c.cup ? 4 : 0),
            c,
          )
        : -1,
  });
  race.sort((a, b) => b.score - a.score);
  const win = race[0];
  if (win.i < 0) {
    g.awards++;
    titles.unshift('발롱도르');
    note('ballon', g.awards + '번째 발롱도르를 수상했습니다.');
    if (g.awards === 3) note('three', '통산 세 번째 발롱도르입니다.');
  } else {
    g.friends[win.i].awards++;
    if (win.i < 2) note('rival', win.name + ' 선수가 발롱도르를 받았습니다.');
  }
  const ranking = race.filter((p) => p.score > 0).map((p) => p.name);
  const delta = ovr - initial;

  const debut = keeper || def ? clean + '경기 무실점' : mid ? assists + '도움' : goals + '골';
  const head =
    win.i < 0
      ? g.awards + '번째 발롱도르'
      : titles.includes('월드컵')
        ? '월드컵 우승'
        : match
          ? c.cup
            ? '유럽 정상에 서다'
            : '결승에서 멈춘 도전'
          : age === 16
            ? debut + ', 첫 영입 제안'
            : injury >= 13
              ? injury + '경기를 잃은 시즌'
              : delta >= 9
                ? '올해만 종합 능력 +' + delta
                : !youth && starts < 8
                  ? '주전에서 밀린 한 해'
                  : titles[0] ||
                    (goals > 15
                      ? goals + '골을 터뜨린 시즌'
                      : club.name + '에서의 ' + g.clubYears + '년 차');
  const reason =
    news.find((n) => !['duel', 'friends', 'best'].includes(n.id))?.text ??
    (share > 0.6
      ? c.coach + ' 감독이 믿고 맡긴 선발 ' + starts + '경기.'
      : f.blocker + '와 경쟁하며 ' + apps + '경기에 출전했습니다.');
  const film: Line['film'] = !apps
    ? undefined
    : keeper || def
      ? clean
        ? keeper
          ? 'SAVE'
          : 'CUT'
        : undefined
      : goals > assists
        ? 'SHOT'
        : assists
          ? 'PASS'
          : undefined;
  const noteText =
    (surge ? '숨은 재능 발현　' : '') +
    (played >= 0.66 ? '충분한 출전' : played < 0.34 ? '출전 부족' : '제한된 출전') +
    (c.profile === 0 && age <= 22 ? '　육성형 감독' : '') +
    (age >= 30 ? '　노화' : '') +
    (drill === 1 ? '　' + getStatLabels(g.pos)[focus] + ' 집중' : '') +
    (injury ? '　' + injury + '경기 결장' : '');
  g.history.push({
    age,
    club: id,
    pos: g.pos,
    youth,
    apps,
    starts,
    goals,
    assists,
    score,
    clean,
    ovr,
    before: initial,
    stats: [...g.stats],
    value: g.value,
    salary: g.salary,
    injury,
    caps,
    international,
    titles,
    news,
    ranking,
    place: youth ? 0 : c.place,
    cup: cup.length ? (c.cup ? '우승' : ['16강', '8강', '4강', '준우승'][cup.length - 1]) : '',
    friend: structuredClone(g.friends.slice(0, 2)),
    head,
    reason,
    coach: c.coach,
    film,
    match,
    note: noteText,
  });
  if (age >= 39 || (age >= 34 && ovr < 58)) {
    g.ended = true;
    g.moves = [];
  } else {
    const oldCoach = c.coach;
    g.moves = moveWorld(g.world, g.friends, g.seed, age);

    if (age === 20 || age === 25) {
      const dest = g.world.findIndex(
        (a, j) => a.power >= ovr - 3 && a.power < ovr + 10 && j !== g.club && clubs[j].europe,
      );
      if (dest !== -1) {
        for (const a of g.world) if (a.coach === g.mentor) a.coach = person(s, 3);
        g.world[dest].coach = g.mentor;
        g.moves.push('은사 ' + g.mentor + ' 감독, ' + clubs[dest].name + ' 부임');
      }
    }
    if (g.coach !== c.coach)
      g.moves.unshift(oldCoach + ' 감독이 떠났습니다. 후임은 ' + c.coach + ' 감독입니다.');
    g.age++;
    g.offers = market(g);
    g.scene = story(g);
    const line = g.history.at(-1)!;
    if (age === 16) {
      const foreign = clubs[g.offers[2].id].name;
      line.reason =
        clubs[g.offers[1].id].name +
        ', ' +
        foreign +
        '에서 연락이 왔습니다. 동기 ' +
        g.friends[0].name +
        ' 선수와 비교하면 ' +
        (ovr === g.friends[0].ovr
          ? '종합 능력이 같습니다.'
          : '종합 능력이 ' +
            Math.abs(ovr - g.friends[0].ovr) +
            (ovr > g.friends[0].ovr ? ' 높습니다.' : ' 낮습니다.'));
    }
  }
  g.phase = g.ended ? 'retired' : 'review';
  if (g.ended) note('final', '선수 생활을 마쳤습니다.');
  return g;
}
export { POSITIONS };
