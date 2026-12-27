import { identity } from './strategy';
import { enrichOfferWithDilemma } from './livingWorld';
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
          effectHint: '집중 육성 두 능력치 +1씩',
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
      title: `${club.name} 재정 페어플레이 위기 — 연봉 삭감 요청`,
      description: `구단이 중계권·스폰서 차질로 심각한 현금난에 빠졌습니다. 이사회가 고연봉자인 당신에게 잔여 계약 연봉 20% 삭감을 요청했습니다.`,
      payload: { wageCutRatio: 0.2 },
      options: [
        {
          id: 'accept_cut',
          label: '구단을 위해 연봉 20% 자진 삭감 수용',
          effectHint: '신뢰도 +18, 명성 +6',
          riskHint: '이번 계약 연봉 20% 삭감',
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
        effectHint: '폼 +1, 명성 +5',
        riskHint: '후반기 평점 6.5 미만 시 신뢰 -10',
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
  const allClubs = Object.values(state.clubs).filter(
    (c) => c.id !== currentClub.id && LEAGUES[c.leagueId].tier <= 4
  );

  const last = state.history.at(-1);
  const rating = isWinter
    ? state.currentHalfRatingSum / Math.max(1, state.currentHalfApps)
    : last?.avgRating ?? 6.5;

  // Special Path: High School Youth (Tier 5) → Pro / European Youth Entry Offers!
  if (currentLeague.tier === 5) {
    if (isWinter) return [];
    const k2Pool = allClubs.filter((c) => LEAGUES[c.leagueId].tier === 4);
    const k1Pool = allClubs.filter((c) => LEAGUES[c.leagueId].tier === 3 && c.leagueId.startsWith('kr_'));
    const euroYouthPool = allClubs.filter(
      (c) => LEAGUES[c.leagueId].tier === 2 && (c.youthFocus || c.avgOvr <= 73)
    );

    const youthPicked = [];
    // Always guarantee at least 1-2 K League 2 pro offers
    const shuffledK2 = [...k2Pool].sort(() => rng.next() - 0.5);
    if (shuffledK2[0]) youthPicked.push(shuffledK2[0]);
    if (shuffledK2[1] && (state.contract.yearsLeft <= 0 || state.ovr < 53)) {
      youthPicked.push(shuffledK2[1]);
    }
    // K League 1 offer if standing out or graduating with solid OVR
    if ((state.ovr >= 51 || rating >= 7.0) && k1Pool.length > 0) {
      youthPicked.push(rng.pick(k1Pool));
    }
    // Dream High-School → Europe direct jump if prodigy OVR or explosive rating!
    if ((state.ovr >= 56 || (state.ovr >= 53 && rating >= 7.35)) && euroYouthPool.length > 0) {
      youthPicked.push(rng.pick(euroYouthPool));
    }

    return youthPicked.slice(0, 3).map((club, idx) => {
      const league = LEAGUES[club.leagueId];
      const gap = state.ovr - club.avgOvr;
      const squadRole: SquadRole =
        league.tier === 4 ? (gap >= -3 ? 'STARTER' : 'ROTATION') : league.tier === 3 ? 'ROTATION' : 'BENCH';
      const baseWage = Math.max(
        0.5,
        Number(((0.45 + Math.max(0, state.ovr - 44) * 0.11) * league.wageMultiplier * 0.34).toFixed(1))
      );
      const offer: TransferOffer = {
        id: `offer_youth_${state.seasonYear}_${club.id}_${idx}`,
        clubId: club.id,
        isLoan: false,
        baseWage,
        years: rng.int(2, 3),
        buyout: Math.max(5, Math.round(baseWage * 14)),
        squadRole,
        transferFee: 0,
        blockedByClub: false,
        compatGrade: getEffectiveCompatibility(state.roleId, club.tactic, state.traits),
      };
      return enrichOfferWithDilemma(state, offer, rng);
    });
  }

  const performance = Math.round((rating - 6.65) * 3) + (!isWinter && last && last.leagueFinish <= 3 ? 1 : 0);
  const poorSeason = rating < 6.55 && state.contract.yearsLeft > 0 && !(isWinter && state.winterActionUsed);
  const breakoutSeason =
    rating >= 7.35 || (!isWinter && Boolean(last && (last.trophies.length > 0 || last.awards.length > 0)));
  const interest =
    performance +
    state.staff.agent +
    (state.marketBoost ?? 0) +
    (state.contract.yearsLeft === 0 ? 2 : 0) -
    Math.max(0, state.contract.yearsLeft - 1) +
    (isWinter && state.winterActionUsed ? 4 : 0);
  const ceiling = poorSeason
    ? state.ovr + 1
    : state.ovr +
      Math.min(
        13,
        Math.max(
          3,
          (state.age <= 21 ? 7 : 5) + (breakoutSeason ? 3 : 0) + (state.reputation - 40) * 0.08 + interest
        )
      );
  const recentMove = isWinter && state.history.length > 0 && !state.seasonsAtClub;
  if (recentMove && !state.winterActionUsed) return [];
  const eligible = allClubs.filter(
    (c) =>
      c.avgOvr >= state.ovr - 12 &&
      c.avgOvr <= ceiling &&
      (!poorSeason || LEAGUES[c.leagueId].tier >= currentLeague.tier)
  );
  const wantsLoan = isWinter && (state.currentHalfStarts < 7 || state.trust < 35);
  const rawCount = Math.max(
    0,
    Math.min(
      isWinter ? 2 : 3,
      (isWinter ? (wantsLoan ? 1 : 0) : poorSeason ? 1 : 2) + Math.floor((interest + rng.int(-1, 2)) / 2)
    )
  );
  const count = poorSeason ? Math.min(1, rawCount) : rawCount;
  // For a busy market, prioritize a genuine step-up club plus a contrasting tactic/role alternative.
  const ranked = eligible
    .map((c) => ({
      c,
      score:
        rng.float(0, 8) +
        c.avgOvr * 0.45 +
        (LEAGUES[c.leagueId].tier < currentLeague.tier && breakoutSeason ? 9 : 0) +
        (c.youthFocus && state.age <= 22 ? 4 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);
  if (count > 1) {
    const first = ranked[0];
    const alternative = ranked.findIndex(
      (c) => c !== first && c.avgOvr <= state.ovr + 1 && c.tactic !== first.tactic
    );
    if (alternative > 1) ranked.splice(1, 0, ...ranked.splice(alternative, 1));
  }
  const picked = ranked.slice(0, count);

  // Inject Mentor Manager's big club offer when available!
  if (!isWinter && state.mentor?.movedToBigClub && state.mentor.currentClubId !== currentClub.id) {
    const mentorClub = state.clubs[state.mentor.currentClubId];
    if (
      mentorClub &&
      state.ovr >= mentorClub.avgOvr - 9 &&
      !picked.some((c) => c.id === mentorClub.id)
    ) {
      if (picked.length >= 3) picked[picked.length - 1] = mentorClub;
      else picked.push(mentorClub);
    }
  }

  const contractLocked = state.contract.yearsLeft > 1 && !state.contract.isLoan;

  return picked.map((club, idx) => {
    const league = LEAGUES[club.leagueId];
    const gap = state.ovr - club.avgOvr;
    let squadRole: SquadRole = 'ROTATION';
    if (gap >= 3) squadRole = 'KEY';
    else if (gap >= -1) squadRole = 'STARTER';
    else if (gap >= -5) squadRole = 'ROTATION';
    else squadRole = 'BENCH';

    const isLoan = isWinter && wantsLoan && gap >= -4 && !state.winterActionUsed;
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
    const valuation = isLoan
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

    let transferFee = state.contract.yearsLeft ? valuation : 0;
    // Contract Lock / Buyout Enforcement!
    let blockedByClub = false;
    let blockReason: string | undefined;
    if (!isLoan && contractLocked) {
      const clubCanPayBuyout =
        state.contract.buyout > 0 &&
        club.financeTier * 260 >= state.contract.buyout &&
        transferFee * 1.35 >= state.contract.buyout;
      if (clubCanPayBuyout) transferFee = state.contract.buyout;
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

    const buyout = isLoan ? 0 : Math.max(5, Math.round(valuation * rng.float(1.2, 1.8)));
    const compatGrade = getEffectiveCompatibility(state.roleId, club.tactic, state.traits);

    const offer: TransferOffer = {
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

    return enrichOfferWithDilemma(state, offer, rng);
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

export function terms(state: CareerState, wage:number, years:number, buyout:number, role:SquadRole) {
  const neg=state.activeNegotiation!;
  const { offer } = neg;
  const club=state.clubs[offer.clubId];
  const ranks:SquadRole[]=['BENCH','ROTATION','STARTER','KEY'];
  const pay = offer.baseWage > 0 ? (wage / offer.baseWage - 1) * 100 : 0;
  const duration = (offer.years-years)*8;
  const release = offer.buyout ? (1-buyout/offer.buyout)*38 : 0;
  const promise = (ranks.indexOf(role)-ranks.indexOf(offer.squadRole))*24;
  const demand = Math.round(pay+duration+release+promise);
  const limit = Math.max(0,Math.round(10+(identity(state,'SCOUT').earned?6:0)+state.staff.agent*5+Math.min(12,Math.max(0,state.ovr-club.avgOvr))+
    (state.reputation>75?6:0)-(state.trust<30 && neg.isRenewal?10:0)));
  const excess = demand-limit;
  const reason = [['연봉',pay],['계약 기간',duration],['바이아웃',release],['출전 약속',promise]]
    .sort((a,b)=>Number(b[1])-Number(a[1]))[0][0];
  return {demand,limit,excess,reason};
}

export function submitNegotiationRound(
  state:CareerState, askedWage:number, askedYears:number, askedBuyout:number, askedRole:SquadRole
):NegotiationState {
  const neg=structuredClone(state.activeNegotiation!);
  if(neg.status!=='ACTIVE') return neg;
  const {excess,reason}=terms(state,askedWage,askedYears,askedBuyout,askedRole);
  Object.assign(neg,{askedWage,askedYears,askedBuyout,askedRole});
  if(excess<=0){
    neg.status='ACCEPTED';
    neg.lastFeedback=`${state.clubs[neg.offer.clubId].name}에서 최종 조건을 수락했습니다.`;
  }else{
    neg.patience--;
    neg.lastFeedback=`${reason} 부담으로 한도보다 ${excess}점 높습니다. 연봉이나 출전 약속을 낮추면 여유가 생깁니다.`;
    if(neg.patience<=0){
      neg.status='WALKED_AWAY';
      neg.lastFeedback='합의에 도달하지 못해 협상이 끝났습니다.';
    }
  }
  return neg;
}
