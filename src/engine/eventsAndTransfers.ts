import { SeededRng } from './prng';
import {
  CareerState,
  CompatibilityGrade,
  CrisisEvent,
  NegotiationState,
  SquadRole,
  TacticalStyle,
  TraitId,
  TransferOffer,
} from './types';
import {
  LEAGUES,
  MANAGER_NAME_POOL,
  TACTIC_INFO,
  TACTIC_LIST,
  TRAITS,
  getRoleById,
} from './worldData';

const COMPAT_ORDER: CompatibilityGrade[] = ['D', 'C', 'B', 'A', 'S'];

export function getEffectiveCompatibility(
  roleId: string,
  tactic: TacticalStyle,
  traits: TraitId[]
): CompatibilityGrade {
  const role = getRoleById(roleId);
  const raw = role.compat[tactic];
  if (traits.includes('TACTICAL_CHAMELEON')) {
    const idx = COMPAT_ORDER.indexOf(raw);
    return COMPAT_ORDER[Math.min(COMPAT_ORDER.length - 1, idx + 1)];
  }
  return raw;
}

export function generateCrisisEvent(state: CareerState, rng: SeededRng): CrisisEvent {
  const club = state.clubs[state.contract.clubId];
  const roll = rng.next();

  // 1. Manager Sacked! (Major FM-lite disruption)
  if (roll < 0.24 && state.seasonsAtClub >= 1) {
    const otherTactics = TACTIC_LIST.filter((t) => t !== club.tactic);
    const newTactic = rng.pick(otherTactics);
    const newManager = rng.pick(MANAGER_NAME_POOL.filter((m) => m !== club.managerName));
    const newCompat = getEffectiveCompatibility(state.roleId, newTactic, state.traits);
    return {
      id: `crisis_mgr_${state.seasonYear}_${state.half}`,
      category: 'MANAGER',
      title: `속보: ${club.name}, ${club.managerName} 감독 전격 경질`,
      description: `성적 부진으로 감독이 경질되고 신임 사령탑 ${newManager} 감독이 부임했습니다. 새 전술은 [${TACTIC_INFO[newTactic].name}]이며, 현재 내 역할과의 궁합은 ${newCompat}등급입니다.`,
      payload: { newTactic, newManager },
      options: [
        {
          id: 'adapt_hard',
          label: '야간 전술 분석으로 새 감독에게 어필',
          effectHint: '신뢰도 +10, 역할 전환 진도 +1',
          riskHint: '피로도 +14 누적',
        },
        {
          id: 'stay_own_way',
          label: '내 플레이 스타일을 고수하며 실력으로 증명',
          effectHint: '폼 +1, 자존심 유지',
          riskHint: '궁합 C~D일 경우 감독 신뢰도 -12',
        },
        {
          id: 'talk_agent',
          label: '에이전트에게 타 구단 이적 물밑 작업 지시',
          effectHint: '다음 이적시장 오퍼 품질 상승',
          riskHint: '언론 유출 시 신뢰도 -8',
        },
      ],
    };
  }

  // 2. Legend Mentoring / Trait Unlock (Roguelike build defining!)
  const availableTraits = (Object.keys(TRAITS) as TraitId[]).filter(
    (tid) =>
      !state.traits.includes(tid) &&
      TRAITS[tid].groups.includes(state.positionGroup) &&
      tid !== 'GLASS_GENIUS'
  );
  if (roll < 0.48 && availableTraits.length > 0 && state.traits.length < 3) {
    const offered = rng.pick(availableTraits);
    const tDef = TRAITS[offered];
    return {
      id: `crisis_trait_${state.seasonYear}_${state.half}`,
      category: 'MENTOR',
      title: `전환점: 베테랑 멘토링 — [${tDef.name}] 특성 개화`,
      description: `팀의 전설적 선배가 당신의 잠재력을 눈여겨보고 특별 지도를 제안했습니다. [${tDef.name}]: ${tDef.upside}${tDef.downside ? ` / 단점: ${tDef.downside}` : ''}`,
      payload: { traitOffer: offered },
      options: [
        {
          id: 'accept_trait',
          label: `[${tDef.name}] 특성 각인하기 (${state.traits.length}/3 슬롯)`,
          effectHint: tDef.upside,
          riskHint: tDef.downside ?? '피로도 +10',
        },
        {
          id: 'decline_focus',
          label: '정중히 사양하고 기본기 집중 훈련',
          effectHint: '집중 육성 스탯 +2 확정',
          riskHint: '특성 슬롯 미사용',
        },
      ],
    };
  }

  // 3. Club Financial Crisis
  if (roll < 0.64 && club.financeTier <= 3 && state.contract.wage >= 1.5) {
    return {
      id: `crisis_fin_${state.seasonYear}_${state.half}`,
      category: 'FINANCE',
      title: `${club.name} 재정 페어플레이 위기 — 주급 삭감 요청`,
      description: `구단이 중계권·스폰서 차질로 심각한 현금난에 빠졌습니다. 이사회가 고연봉자인 당신에게 잔여 계약 연봉 20% 삭감을 요청했습니다.`,
      payload: { wageCutRatio: 0.2 },
      options: [
        {
          id: 'accept_cut',
          label: '구단을 위해 연봉 20% 자진 삭감 수용',
          effectHint: '신뢰도 +18, 팬덤·명성 +6, 방출 면제',
          riskHint: '연봉 20% 영구 삭감',
        },
        {
          id: 'reject_cut',
          label: '계약서대로 전액 지급 요구',
          effectHint: '연봉 유지',
          riskHint: '신뢰도 -16, 구단이 매각(이적 허용) 모드로 전환',
        },
      ],
    };
  }

  // 4. Painkiller Gamble / Physical Strain
  if (roll < 0.82 && state.fatigue >= 45) {
    return {
      id: `crisis_pain_${state.seasonYear}_${state.half}`,
      category: 'INJURY',
      title: '의료진 경고: 미세 근육 손상과 진통제 투혼',
      description: `중요한 일정이 몰린 가운데 허벅지 통증이 감지됐습니다. 구단 의무실은 2주 휴식을 권하지만, 감독은 출전을 원하고 있습니다.`,
      options: [
        {
          id: 'painkiller',
          label: '진통제를 맞고 강행군 출전',
          effectHint: '신뢰도 +12, 출전 수 유지, 명성 +3',
          riskHint: '피로도 +18, 장기 부상 확률 급증',
        },
        {
          id: 'rest_rehab',
          label: '의료진 권고대로 2주 완전 휴식',
          effectHint: '피로도 -22, 부상 예방',
          riskHint: '감독 신뢰도 -6, 경쟁자 출전 기회 증가',
        },
      ],
    };
  }

  // 5. Media / Slump / Locker Room Pressure
  return {
    id: `crisis_media_${state.seasonYear}_${state.half}`,
    category: 'MEDIA',
    title: '현지 언론 집중 포화: "과대평가인가, 핵심인가"',
    description: `최근 경기력을 두고 현지 스포츠지와 팬 커뮤니티에서 치열한 논쟁이 벌어졌습니다. 공식 인터뷰를 앞두고 대응 방향을 정해야 합니다.`,
    options: [
      {
        id: 'confident_quote',
        label: '"경기력으로 입을 닫게 하겠다" 강한 자신감 표출',
        effectHint: '폼 +1, 명성 +5 (성공 시 대폭 상승)',
        riskHint: '후반기 부진 시 신뢰도 -10 역풍',
      },
      {
        id: 'humble_team',
        label: '"모든 것은 팀과 감독님의 결정 덕분" 겸손한 인터뷰',
        effectHint: '감독 신뢰도 +9, 안정적 분위기',
        riskHint: '화제성 변화 없음',
      },
      {
        id: 'sns_silence',
        label: 'SNS 비공개 전환 후 훈련에만 매진',
        effectHint: '집중 육성 스탯 +1, 슬럼프 즉시 회복',
        riskHint: '명성 -2',
      },
    ],
  };
}

export function generateTransferOffers(
  state: CareerState,
  rng: SeededRng,
  isWinter: boolean
): TransferOffer[] {
  if (state.scenario?.scenarioId === 'ONE_CLUB_LEGEND') {
    return [];
  }

  const currentClub = state.clubs[state.contract.clubId];
  const currentLeague = LEAGUES[currentClub.leagueId];
  const allClubs = Object.values(state.clubs).filter((c) => c.id !== currentClub.id);

  // Target OVR range boosted by reputation and agent tier
  const agentBoost = state.staff.agent * 2.5;
  const effectiveScore = state.ovr + (state.reputation - 50) * 0.14 + agentBoost;

  const eligible = allClubs.filter((c) => {
    const diff = c.avgOvr - effectiveScore;
    if (state.age <= 21) return diff >= -10 && diff <= 11;
    return diff >= -9 && diff <= 7;
  });

  const pool = eligible.length >= 3 ? eligible : allClubs;
  const offerCount = isWinter ? rng.int(1, 2) : rng.int(2, 4);
  const picked: typeof allClubs = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < offerCount * 3 && picked.length < offerCount; i++) {
    const candidate = rng.pick(pool);
    if (!usedIds.has(candidate.id)) {
      usedIds.add(candidate.id);
      picked.push(candidate);
    }
  }

  const contractLocked =
    state.contract.yearsLeft > 1 &&
    state.trust >= 38 &&
    !state.contract.isLoan;

  return picked.map((club, idx) => {
    const league = LEAGUES[club.leagueId];
    const gap = state.ovr - club.avgOvr;
    let squadRole: SquadRole = 'ROTATION';
    if (gap >= 3) squadRole = 'KEY';
    else if (gap >= -1) squadRole = 'STARTER';
    else if (gap >= -5) squadRole = 'ROTATION';
    else squadRole = 'BENCH';

    const isLoan =
      (isWinter && gap <= -2 && state.age <= 24) ||
      (state.trust < 35 && idx === picked.length - 1 && rng.chance(0.45));

    const roleWageMult =
      squadRole === 'KEY' ? 1.35 : squadRole === 'STARTER' ? 1.05 : squadRole === 'ROTATION' ? 0.78 : 0.6;
    const baseWage = Math.max(
      0.8,
      Number(
        (
          (0.6 + Math.max(0, state.ovr - 48) * 0.16) *
          league.wageMultiplier *
          0.35 *
          roleWageMult *
          rng.float(0.88, 1.15)
        ).toFixed(1)
      )
    );

    const years = isLoan ? 1 : rng.int(2, 4);
    const transferFee = isLoan
      ? 0
      : Math.max(
          2,
          Math.round(
            Math.pow(Math.max(1, state.ovr - 45), 1.85) *
              (state.age <= 23 ? 1.35 : state.age >= 31 ? 0.45 : 1.0) *
              (currentLeague.reputation / 70) *
              0.42
          )
        );

    // Contract Lock / Buyout Enforcement!
    let blockedByClub = false;
    let blockReason: string | undefined;
    if (!isLoan && contractLocked) {
      const clubCanPayBuyout =
        state.contract.buyout > 0 &&
        club.financeTier * 260 >= state.contract.buyout &&
        transferFee * 1.35 >= state.contract.buyout;
      if (state.contract.buyout === 0) {
        // No buyout clause: current club blocks transfer unless massive overpay or player forced exit
        if (club.reputation <= currentClub.reputation + 8) {
          blockedByClub = true;
          blockReason = `잔여 계약 ${state.contract.yearsLeft}년 · 바이아웃 조항 없음 (구단이 이적 거부)`;
        }
      } else if (!clubCanPayBuyout) {
        blockedByClub = true;
        blockReason = `바이아웃 ${state.contract.buyout}억 미충족 (제시 이적료 ${transferFee}억)`;
      }
    }

    const buyout = isLoan ? 0 : Math.round(transferFee * rng.float(1.4, 2.2));
    const compatGrade = getEffectiveCompatibility(state.roleId, club.tactic, state.traits);

    return {
      id: `offer_${state.seasonYear}_${club.id}_${idx}`,
      clubId: club.id,
      isLoan,
      baseWage,
      years,
      buyout,
      squadRole,
      transferFee,
      blockedByClub,
      blockReason,
      compatGrade,
    };
  });
}

export function startNegotiation(
  state: CareerState,
  offer: TransferOffer,
  isRenewal: boolean
): NegotiationState {
  const maxPatience = 3 + (state.staff.agent >= 2 ? 1 : 0) + (state.staff.agent === 3 ? 1 : 0);
  return {
    offer,
    isRenewal,
    patience: maxPatience,
    maxPatience,
    askedWage: offer.baseWage,
    askedYears: offer.years,
    askedBuyout: offer.buyout,
    askedRole: offer.squadRole,
    lastFeedback: isRenewal
      ? '구단 단장이 재계약 초안을 테이블 위에 올렸습니다. 조건을 조율하거나 바로 서명할 수 있습니다.'
      : '상대 구단 단장이 영입 제안서를 건넸습니다. 연봉·기간·바이아웃·역할을 조율해 보세요.',
    status: 'ACTIVE',
  };
}

export function submitNegotiationRound(
  state: CareerState,
  askedWage: number,
  askedYears: number,
  askedBuyout: number,
  askedRole: SquadRole,
  rng: SeededRng
): NegotiationState {
  const neg = structuredClone(state.activeNegotiation!);
  const offer = neg.offer;
  const club = state.clubs[offer.clubId];

  const roleOrder: SquadRole[] = ['BENCH', 'ROTATION', 'STARTER', 'KEY'];
  const roleStepDiff = roleOrder.indexOf(askedRole) - roleOrder.indexOf(offer.squadRole);

  // Calculate demand pressure score (0 = base offer, higher = harder for club to accept)
  const wageRatio = askedWage / Math.max(0.5, offer.baseWage);
  let pressure = 0;
  pressure += Math.max(0, (wageRatio - 1) * 115); // +20% wage => +23 pressure
  if (askedYears < offer.years) pressure += (offer.years - askedYears) * 10; // shorter deal hurts club
  if (askedBuyout > 0 && offer.buyout > 0 && askedBuyout < offer.buyout) {
    const buyoutDiscount = (offer.buyout - askedBuyout) / offer.buyout;
    pressure += buyoutDiscount * 48; // low buyout is huge demand
  }
  if (roleStepDiff > 0) pressure += roleStepDiff * 24;

  // Player leverage reduces pressure!
  const leverage =
    state.staff.agent * 9 +
    Math.max(0, state.ovr - club.avgOvr) * 2.4 +
    (state.reputation > 75 ? 8 : 0) -
    (state.trust < 30 && neg.isRenewal ? 12 : 0);

  const netDifficulty = pressure - leverage;
  const acceptProb = Math.max(0.05, Math.min(0.97, 0.86 - netDifficulty * 0.015));

  neg.askedWage = Number(askedWage.toFixed(1));
  neg.askedYears = askedYears;
  neg.askedBuyout = Math.round(askedBuyout);
  neg.askedRole = askedRole;

  if (rng.chance(acceptProb)) {
    neg.status = 'ACCEPTED';
    neg.lastFeedback = `${club.name} 단장이 조건을 수락했습니다! 계약서에 서명합니다.`;
  } else {
    neg.patience -= 1;
    if (neg.patience <= 0) {
      neg.status = 'WALKED_AWAY';
      neg.lastFeedback = `${club.name} 측이 과도한 요구에 협상 결렬을 선언하고 자리를 떴습니다.`;
    } else {
      const reasons: string[] = [];
      if (wageRatio > 1.15) reasons.push('연봉 요구치가 구단 상한선을 넘습니다');
      if (askedBuyout > 0 && offer.buyout > 0 && askedBuyout < offer.buyout * 0.8) {
        reasons.push('바이아웃 금액이 너무 낮아 구단 리스크가 큽니다');
      }
      if (roleStepDiff > 0) reasons.push('요구하신 출전 등급을 보장하기 어렵습니다');
      if (askedYears < offer.years) reasons.push('계약 기간이 너무 짧습니다');
      neg.lastFeedback =
        reasons.length > 0
          ? `구단 반응: "${reasons.join(', ')}. 조금만 양보해 주시죠." (남은 인내심 ${neg.patience}턴)`
          : `구단 반응: "조건이 아쉽습니다. 다시 한 번 조정해 보시죠." (남은 인내심 ${neg.patience}턴)`;
    }
  }

  return neg;
}
