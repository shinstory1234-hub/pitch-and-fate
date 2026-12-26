import type { Ambition, CareerState, Objective, SquadRole, StaffState } from './types';
import { hashStringToSeed } from './prng';
import { LEAGUES, STAFF_CATALOG } from './worldData';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const money = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const hierarchy: SquadRole[] = ['BENCH', 'ROTATION', 'STARTER', 'KEY'];
export const promises = { BENCH: 1, ROTATION: 4, STARTER: 10, KEY: 14 };

export function competition(s: CareerState, id: string, role: SquadRole, fit: string, trust: number) {
  const club = s.clubs[id];
  const cycle = Math.floor((s.seasonYear - 2026) / 3);
  const hash = hashStringToSeed([s.seed, id, s.position, cycle].join('/'));
  const domestic = club.leagueId.startsWith('kr_');
  const names = domestic ? ['이건호','차도원','유민성','오지안','김태윤','윤재현','한우진','배서준']
    : ['로시','베가','아길라르','밀러','마르틴','데커','실바','노박'];
  const rival = names[hash % names.length];
  const level = club.avgOvr + ((hash >>> 8) % 9) - 5 + ((s.seasonYear - 2026) % 3);
  const edge = clamp(s.ovr - level, -12, 12);
  const fitBonus = 'DCBAS'.indexOf(fit) - 2;
  const raw = [4,10,16,19][hierarchy.indexOf(role)] + edge * 0.34 + fitBonus
    + clamp((trust - 50) / 10, -4, 3) + s.form;
  const apps = Math.round(clamp(raw + (identity(s,'TEAM').earned?1:0), 2, 20));
  const share = clamp([0.22,0.5,0.79,0.92][hierarchy.indexOf(role)] + edge * 0.009 + (trust - 50) / 500, 0.1, 1);
  return { rival, level, apps, share, starts: Math.round(apps * share) };
}

export function goals(s: CareerState): Objective[] {
  const rank = hierarchy.indexOf(s.contract.squadRole);
  const unit = { FW: '공격 포인트', MF: '키패스', DF: '태클 성공', GK: '선방' }[s.positionGroup];
  const target = { FW:[3,6,9,14], MF:[8,17,31,44], DF:[9,19,34,48], GK:[18,39,68,92] }[s.positionGroup][rank];
  return [
    { kind:'TEAM', title:rank < 2 ? '선발 도전' : '주전 굳히기', unit:'선발', target:[3,10,21,29][rank],
      reward:rank < 3 ? '팀 내 입지 한 단계 상승' : '신뢰 +10, 명성 +4', cost:'미달 시 신뢰 -4' },
    { kind:'SCOUT', title:'이적 도전', unit, target, reward:'명성 +7, 여름 영입 관심 증가', cost:'미달 시 명성 -3' },
    { kind:'CRAFT', title:'큰 경기의 승부사', unit:'빅매치 평점 7.5 이상', target:1,
      reward:'다음 시즌 빅매치 성공률 +5%p', cost:'미달 시 폼 -1' },
  ];
}

export function progress(s: CareerState, kind: Ambition) {
  if (kind === 'TEAM') return s.currentHalfStarts;
  if (kind === 'CRAFT') return s.streak ?? 0;
  const m = s.currentHalfMetrics;
  return { FW:m.goals+m.assists, MF:m.keyPasses, DF:m.tacklesWon, GK:m.saves }[s.positionGroup];
}

export function review(s: CareerState, rating: number, finish: number) {
  const goal = s.objective ?? goals(s)[0];
  const value = progress(s, goal.kind);
  const success = value >= goal.target;
  const rank = hierarchy.indexOf(s.contract.squadRole);
  const missed = s.currentHalfStarts < promises[s.contract.squadRole] * 2;
  let standing = '기존 입지 유지';
  let change = Math.round(clamp((rating - 6.6) * 5, -4, 6)) + (finish <= 3 ? 2 : 0);
  s.marketBoost = 0;
  if (goal.kind === 'TEAM' && success && goal.target===29) change += 4;
  if (goal.kind === 'TEAM' && (!success || goal.target===29)) s.trust = clamp(s.trust + (success ? 10 : -4), 5, 100);
  if (goal.kind === 'SCOUT') {
    change += success ? 7 : -3;
    if (success) s.marketBoost = 3;
  }
  if (goal.kind === 'CRAFT' && !success) s.form = Math.max(-2,s.form-1);
  if (s.firstClub) {
    if (success && goal.kind === 'TEAM' && goal.target<29) {
      const contract = s.previousContract ?? s.contract;
      const originalRank=hierarchy.indexOf(contract.squadRole);
      contract.squadRole=hierarchy[Math.min(3,originalRank+1)];
      standing = '감독이 다음 시즌 출전 비중을 늘립니다.';
    } else if (missed && rank > 0 && s.firstClub===s.contract.clubId) {
      s.trust = Math.max(5,s.trust-5);
      s.marketBoost += 2;
      standing = '약속한 선발 수 미달로 신뢰 -5. 에이전트가 새 팀을 찾습니다.';
    }
  }
  s.reputation = clamp(s.reputation + change, 10, 100);
  return { goal, value, result: success ? goal.reward : goal.cost.replace('미달 시 ',''), standing,
    reputationDelta:s.reputation - (s.openingReputation ?? s.reputation-change), growth:s.growthLog ?? [] };
}

export function budget(s: CareerState, staff: StaffState = s.staff, settling = false) {
  const league = LEAGUES[s.clubs[s.contract.clubId].leagueId];
  const wage = money(((settling ? s.firstWage : undefined) ?? s.contract.wage) / 2 + s.contract.wage / 2);
  const sponsor = money([0,0.9,4.2,13][staff.pr] * (s.reputation / 100) * (league.reputation / 100));
  const agent = money(wage * (STAFF_CATALOG.agent[staff.agent].agentFeePct ?? 0) / 100);
  const upkeep = money(STAFF_CATALOG.coach[staff.coach].annualCost + STAFF_CATALOG.medical[staff.medical].annualCost + STAFF_CATALOG.pr[staff.pr].annualCost);
  const tax = money((wage + sponsor) * 0.22);
  const net = money(wage + sponsor - agent - upkeep - tax);
  return { wage, sponsor, agent, upkeep, tax, net, balance:money(s.wealth+net) };
}

// Career milestones are derived from completed seasons, including after a reload.
export function identity(s:CareerState, kind:Ambition) {
  const count=s.history.filter(({report:r})=>r && r.goal.kind===kind && r.value>=r.goal.target).length;
  const labels={
    TEAM:['라커룸 리더','반시즌 출전 전망 +1경기'],
    SCOUT:['협상의 달인','계약 협상 한도 +6점'],
    CRAFT:['승부사','빅매치 마지막 턴 성공률 +6%p']
  };
  const [name,bonus]=labels[kind];
  return {name,bonus,count,earned:count>=3};
}
