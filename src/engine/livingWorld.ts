import { SeededRng } from './prng';
import {
  CareerState,
  CrisisEvent,
  GrowthArchetype,
  LivingRival,
  TransferOffer,
} from './types';
import { LEAGUES, TACTIC_INFO, getRoleById, getRolesForPosition } from './worldData';

const RIVAL_NAMES_KR = ['박지훈', '김도윤', '이승우', '최민혁', '정우영', '강태오', '윤재원', '서준호'];
const RIVAL_NAMES_INTL = ['마르코 실바', '루카스 뮐러', '엔조 페레스', '해리 코너', '레오나르도 비타', '아키라 사토'];

export const ARCHETYPE_LIST: GrowthArchetype[] = [
  'EARLY_PRODIGY',
  'LATE_BLOOMER',
  'BIG_GAME_MONSTER',
  'TRAINING_GRINDER',
  'GLASS_WUNDERKIND',
  'MENTOR_SYNERGY',
];

export const ARCHETYPE_META: Record<
  GrowthArchetype,
  { name: string; discoveryTitle: string; discoveryDesc: string }
> = {
  EARLY_PRODIGY: {
    name: '조기 개화 천재',
    discoveryTitle: '잠재력 발현 · 조기 개화 천재!',
    discoveryDesc: '10대 나이에 믿기 힘든 폭발 성장이 터졌습니다. 유럽 스카우트들이 일제히 주목합니다!',
  },
  LATE_BLOOMER: {
    name: '대기만성형 거물',
    discoveryTitle: '잠재력 발현 · 대기만성 대폭발!',
    discoveryDesc: '조용히 쌓아온 기량이 20대 중반 한꺼번에 터졌습니다. 진짜 전성기가 지금 시작됩니다!',
  },
  BIG_GAME_MONSTER: {
    name: '큰 경기의 괴물',
    discoveryTitle: '잠재력 발현 · 큰 경기의 괴물!',
    discoveryDesc: '결승·대표팀 같은 빅매치 압박 속에서 오히려 기량이 각성하는 희귀 체질입니다!',
  },
  TRAINING_GRINDER: {
    name: '지독한 노력형',
    discoveryTitle: '잠재력 발현 · 한계를 뚫는 노력형!',
    discoveryDesc: '고강도 훈련이 누적되며 스스로 잠재력 천장을 끌어올리고 있습니다!',
  },
  GLASS_WUNDERKIND: {
    name: '유리몸 초신성',
    discoveryTitle: '잠재력 발현 · 유리몸 초신성!',
    discoveryDesc: '성장 속도는 세대 최상급이지만 몸이 재능을 버거워합니다. 피로 관리가 생명입니다!',
  },
  MENTOR_SYNERGY: {
    name: '전술 각성형',
    discoveryTitle: '잠재력 발현 · 전술 각성형!',
    discoveryDesc: '잘 맞는 감독의 전술을 만나자 잠들어 있던 재능이 폭발적으로 깨어났습니다!',
  },
};

export function getLifeStage(state: CareerState): {
  tag: string;
  question: string;
} {
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];

  if (league.tier === 5) {
    return {
      tag: '고교 유망주',
      question: '졸업 전 프로 구단이나 해외 유스 오퍼를 따낼 수 있을까?',
    };
  }
  if (state.age <= 20) {
    return {
      tag: '프로 신인',
      question: '어떻게 주전 자리를 꿰차고 존재감을 증명할까?',
    };
  }
  if (league.tier >= 3 && state.age <= 24) {
    return {
      tag: '리그 스타',
      question: '유럽 어느 리그로 건너가야 커리어가 폭발할까?',
    };
  }
  if (state.age >= 35) {
    return {
      tag: '은퇴 직전',
      question: '마지막 불꽃 — 축구사에 어떤 전설로 기억될 것인가?',
    };
  }
  if (state.age >= 30) {
    return {
      tag: '30대 베테랑',
      question: '떨어지는 스피드와 체력을 노련함과 역할 전환으로 버틸 수 있을까?',
    };
  }
  if (league.tier === 1 && state.ovr >= 84) {
    return {
      tag: '월드클래스',
      question: '라이벌을 제치고 챔피언스 컵과 발롱도르를 거머쥘 수 있을까?',
    };
  }
  if (league.tier <= 2) {
    return {
      tag: '유럽 주전',
      question: '감독 전술에 녹아들어 빅클럽 핵심으로 올라설 수 있을까?',
    };
  }
  return {
    tag: '프로 주축',
    question: '이번 시즌 확실한 임팩트로 다음 단계로 도약할 때다.',
  };
}

export function calculateMarketValue(state: CareerState): number {
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  if (league.tier === 5) return 0; // High school amateur
  const ageMult =
    state.age <= 19
      ? 1.55
      : state.age <= 23
        ? 1.38
        : state.age <= 27
          ? 1.15
          : state.age <= 30
            ? 0.82
            : state.age <= 33
              ? 0.48
              : 0.22;
  const ovrBase = Math.pow(Math.max(1, state.ovr - 44), 2.08) * 0.14;
  const repMult = 0.65 + (league.reputation / 100) * 0.75;
  const val = Math.round(ovrBase * ageMult * repMult);
  return Math.max(1, val);
}

export function createInitialRival(state: CareerState, rng: SeededRng): LivingRival {
  const pool = state.nationality === 'KR' ? RIVAL_NAMES_KR : RIVAL_NAMES_INTL;
  const name = rng.pick(pool.filter((n) => n !== state.name));
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  // Starts slightly ahead of you so you immediately have someone to chase!
  const startOvr = Math.min(82, state.ovr + rng.int(2, 5));
  const startClubId =
    league.tier === 5
      ? rng.pick(['kr_hs_suwon', 'kr_hs_pohang', 'kr_busan_m'].filter((id) => id !== club.id))
      : club.id;
  return {
    name,
    clubId: startClubId,
    ovr: startOvr,
    peakOvr: startOvr,
    statusNote: `동갑내기 유망주 · 시작 OVR ${startOvr}로 스카우트 주목`,
    ballonDors: 0,
    goals: 0,
  };
}

export function advanceLivingWorld(
  state: CareerState,
  rng: SeededRng,
  playerAvgRating: number
): { rivalSummary: string; nationalNote?: string; worldCupClutchPending?: boolean } {
  const allClubs = Object.values(state.clubs);

  // 1. Track Mentor Manager (first pro manager with high trust / tenure)
  const currentClub = state.clubs[state.contract.clubId];
  const currentLeague = LEAGUES[currentClub.leagueId];
  if (currentLeague.tier <= 4 && !state.firstProClubId) {
    state.firstProClubId = currentClub.id;
  }
  if (!state.mentor && currentLeague.tier <= 4 && state.seasonsAtClub >= 1 && state.trust >= 68) {
    state.mentor = {
      name: currentClub.managerName,
      originClubId: currentClub.id,
      currentClubId: currentClub.id,
      movedToBigClub: false,
    };
  } else if (
    state.mentor &&
    !state.mentor.movedToBigClub &&
    state.age >= 22 &&
    state.mentor.originClubId !== state.contract.clubId &&
    rng.chance(0.24)
  ) {
    const bigClubs = allClubs.filter(
      (c) => LEAGUES[c.leagueId].tier <= 2 && c.id !== state.contract.clubId
    );
    if (bigClubs.length > 0) {
      const target = rng.pick(bigClubs);
      state.mentor.currentClubId = target.id;
      state.mentor.movedToBigClub = true;
      target.managerName = state.mentor.name;
      state.news.unshift({
        id: `mentor_up_${state.seasonYear}`,
        seasonYear: state.seasonYear,
        phaseLabel: '해외 축구',
        source: '유럽 속보',
        headline: `과거 ${state.name}을(를) 발굴한 ${state.mentor.name} 감독, ${target.name} 사령탑 전격 부임!`,
        tone: 'POSITIVE',
      });
    }
  }

  // 2. Advance Living Rival
  if (!state.rival) {
    state.rival = createInitialRival(state, rng);
  }
  const rival = state.rival;
  const rivalInjured = rng.chance(0.14);
  rival.injured = rivalInjured;

  if (state.age <= 24) {
    const gain = rivalInjured ? rng.int(0, 2) : rng.int(3, 8);
    rival.ovr = Math.min(94, rival.ovr + gain);
  } else if (state.age <= 29) {
    const gain = rivalInjured ? rng.int(-2, 0) : rng.int(0, 3);
    rival.ovr = Math.min(95, rival.ovr + gain);
  } else {
    rival.ovr = Math.max(66, rival.ovr - rng.int(1, 3));
  }
  rival.peakOvr = Math.max(rival.peakOvr, rival.ovr);
  const seasonGoals = rivalInjured ? rng.int(2, 7) : rng.int(8, 26);
  rival.goals += seasonGoals;

  // Rival organically transfers up (or drops down if injured/aging)
  const rClub = state.clubs[rival.clubId] ?? currentClub;
  const rLeague = LEAGUES[rClub.leagueId];
  let movedText = '';
  if (rLeague.tier === 5 && state.age >= 17) {
    const nextClubs = allClubs.filter((c) => LEAGUES[c.leagueId].tier === 3 || LEAGUES[c.leagueId].tier === 4);
    if (nextClubs.length > 0) {
      const picked = rng.pick(nextClubs);
      rival.clubId = picked.id;
      movedText = ` → ${picked.name} 프로 입단`;
    }
  } else if (!rivalInjured && rival.ovr >= rClub.avgOvr + 5 && rLeague.tier > 1 && rng.chance(0.58)) {
    const stepUp = allClubs.filter(
      (c) => LEAGUES[c.leagueId].tier < rLeague.tier && c.avgOvr <= rival.ovr + 7
    );
    if (stepUp.length > 0) {
      const picked = rng.pick(stepUp);
      rival.clubId = picked.id;
      movedText = ` → ${picked.name} 이적!`;
    }
  } else if (rivalInjured && rLeague.tier === 1 && rival.ovr < rClub.avgOvr - 6 && rng.chance(0.45)) {
    const mid = allClubs.filter((c) => LEAGUES[c.leagueId].tier === 2);
    if (mid.length > 0) {
      const picked = rng.pick(mid);
      rival.clubId = picked.id;
      movedText = ` → ${picked.name}로 이적`;
    }
  }

  const updatedRClub = state.clubs[rival.clubId] ?? rClub;
  const gapText =
    state.ovr > rival.ovr
      ? `내가 +${state.ovr - rival.ovr} 앞섬`
      : state.ovr < rival.ovr
        ? `내가 -${rival.ovr - state.ovr} 뒤짐`
        : '동급 OVR';
  const rivalSummary = rivalInjured
    ? `${rival.name} (${updatedRClub.name} · OVR ${rival.ovr}) — 부상으로 주춤 (${gapText})${movedText}`
    : `${rival.name} (${updatedRClub.name} · OVR ${rival.ovr}) — 시즌 ${seasonGoals}공격포인트 (${gapText})${movedText}`;
  rival.statusNote = rivalSummary;

  // 3. National Team & 4-Year World Cup Cycle
  if (!state.nationalTeam) {
    state.nationalTeam = {
      caps: 0,
      goals: 0,
      calledUp: false,
      worldCups: 0,
      worldCupWon: false,
    };
  }
  const nt = state.nationalTeam;
  let nationalNote: string | undefined;
  let worldCupClutchPending = false;

  const callupThreshold = state.nationality === 'KR' || state.nationality === 'JP' ? 68 : 78;
  const isWorldCupYear = (state.seasonYear - 2026) % 4 === 0 && state.seasonYear >= 2026;
  const qualifies =
    currentLeague.tier <= 4 &&
    (state.ovr >= callupThreshold || (state.ovr >= callupThreshold - 4 && playerAvgRating >= 7.45));

  if (qualifies) {
    const firstCallup = !nt.calledUp;
    nt.calledUp = true;
    const addedCaps = isWorldCupYear ? rng.int(8, 12) : rng.int(4, 8);
    const addedGoals =
      state.positionGroup === 'FW'
        ? rng.int(2, 6)
        : state.positionGroup === 'MF'
          ? rng.int(0, 3)
          : rng.int(0, 1);
    nt.caps += addedCaps;
    nt.goals += addedGoals;

    if (isWorldCupYear) {
      nt.worldCups += 1;
      const runRoll = rng.next() + (state.ovr - 78) * 0.014;
      if (runRoll >= 0.88 && state.ovr >= 78) {
        nt.worldCupWon = true;
        const trophy = `${state.seasonYear} 월드컵 우승`;
        if (!state.trophies.includes(trophy)) state.trophies.push(trophy);
        state.reputation = Math.min(100, state.reputation + 12);
        nationalNote = `🏆 ${state.seasonYear} 월드컵 우승! (A매치 통산 ${nt.caps}경기 ${nt.goals}골)`;
        worldCupClutchPending = true;
      } else if (runRoll >= 0.62) {
        // Dramatic penalty / quarterfinal trauma chance!
        if (!nt.pkTrauma && rng.chance(0.32)) {
          nt.pkTrauma = true;
          nationalNote = `${state.seasonYear} 월드컵 8강 승부차기 실축… 4년 뒤 설욕을 다짐 (A매치 ${nt.caps}경기)`;
        } else {
          nationalNote = `${state.seasonYear} 월드컵 4강 진출 돌풍! (A매치 통산 ${nt.caps}경기 ${nt.goals}골)`;
        }
      } else {
        nationalNote = `${state.seasonYear} 월드컵 본선 출전 · 16강 마감 (A매치 통산 ${nt.caps}경기)`;
      }
      state.news.unshift({
        id: `wc_${state.seasonYear}`,
        seasonYear: state.seasonYear,
        phaseLabel: '월드컵',
        source: '국제 축구 특보',
        headline: `${state.name}, ${nationalNote}`,
        tone: nt.worldCupWon ? 'POSITIVE' : nt.pkTrauma ? 'CRITICAL' : 'NEUTRAL',
      });
    } else if (firstCallup) {
      nationalNote = `🇰🇷 성인 국가대표팀 생애 첫 발탁! (A매치 ${addedCaps}경기 ${addedGoals}골)`;
      state.reputation = Math.min(100, state.reputation + 5);
      state.news.unshift({
        id: `nt_first_${state.seasonYear}`,
        seasonYear: state.seasonYear,
        phaseLabel: '대표팀',
        source: '대한축구협회',
        headline: `[경축] ${state.name}, 성인 국가대표팀 첫 발탁!`,
        tone: 'POSITIVE',
      });
    } else {
      nationalNote = `대표팀 주축 활약 (A매치 통산 ${nt.caps}경기 ${nt.goals}골)`;
    }
    nt.lastNote = nationalNote;
  }

  return { rivalSummary, nationalNote, worldCupClutchPending };
}

/**
 * 8 Conditional Hidden Rare Events — only trigger when authentic career conditions match!
 */
export function maybeGenerateHiddenRareEvent(state: CareerState, rng: SeededRng): CrisisEvent | null {
  const seen = new Set(state.triggeredRareEvents ?? []);
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const ballonCount = state.awards.filter((a) => a.includes('발롱도르')).length;

  // 1. Mentor Manager calls you to a European big club!
  if (
    !seen.has('MENTOR_BIG_CLUB_CALL') &&
    state.mentor?.movedToBigClub &&
    state.mentor.currentClubId !== club.id &&
    state.age >= 21 &&
    rng.chance(0.35)
  ) {
    const target = state.clubs[state.mentor.currentClubId];
    if (target) {
      return {
        id: `rare_mentor_${state.seasonYear}`,
        category: 'RARE',
        rareEventId: 'MENTOR_BIG_CLUB_CALL',
        title: `히든 이벤트: 은사 ${state.mentor.name} 감독의 직접 전화`,
        description: `무명 시절 당신을 키워준 ${state.mentor.name} 감독이 ${target.name} 부임 직후 직접 연락해 왔습니다. "내 전술에 네가 필요하다. 당장 합류해 주겠나?"`,
        payload: { targetClubId: target.id },
        options: [
          {
            id: 'rare_mentor_join',
            label: `은사를 믿고 ${target.name} 전격 합류 (주전 보장)`,
            effectHint: `${target.name} 즉시 이적 · 신뢰 85 · 명성 +8`,
            riskHint: '기존 계약 종료 및 새 무대 적응 필요',
          },
          {
            id: 'rare_mentor_stay',
            label: '감사 인사를 전하고 현재 팀에서 증명하기',
            effectHint: '현재 구단 신뢰 +15 · 명성 +4',
            riskHint: '은사와의 재회 기회 보류',
          },
        ],
      };
    }
  }

  // 2. Ballon d'Or 2+ GOAT Debate!
  if (!seen.has('GOAT_DEBATE') && ballonCount >= 2 && rng.chance(0.55)) {
    return {
      id: `rare_goat_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'GOAT_DEBATE',
      title: '히든 이벤트: "역대 최고(GOAT)인가?" 전 세계 논쟁 폭발',
      description: `발롱도르 ${ballonCount}회 수상 이후 전 세계 언론이 당신을 역사상 최고 선수 반열에 올리기 시작했습니다. 레전드들의 시선이 집중됩니다.`,
      options: [
        {
          id: 'rare_goat_push',
          label: '"아직 배고프다. 다음 발롱도르도 내 것이다"',
          effectHint: '잠재력 한계 +2 · 폼 +2 · 명성 100',
          riskHint: '피로 +14 누적',
        },
        {
          id: 'rare_goat_legacy',
          label: '"기록보다 팀과 팬들의 기억이 중요하다"',
          effectHint: '감독 신뢰 100 · 영구 폼 안정 · 명성 +10',
          riskHint: '능력치 변화 없음',
        },
      ],
    };
  }

  // 3. World Cup PK Trauma Redemption!
  if (!seen.has('WC_PK_REDEMPTION') && state.nationalTeam?.pkTrauma && rng.chance(0.45)) {
    return {
      id: `rare_pk_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'WC_PK_REDEMPTION',
      title: '히든 이벤트: 월드컵 PK 실축의 악몽을 이겨내다',
      description: `지난 월드컵 승부차기 실축 이후 밤마다 홀로 슈팅 훈련을 반복했습니다. 오늘 팀의 결정적 순간, 동료들이 다시 공을 당신에게 건넵니다.`,
      options: [
        {
          id: 'rare_pk_face',
          label: '정면으로 마주하고 차분하게 꽂아 넣는다',
          effectHint: '트라우마 극복 · 집중 능력치 +3 · 명성 +8 · 폼 +2',
          riskHint: '정신적 피로 +10',
        },
        {
          id: 'rare_pk_pass',
          label: '동료에게 양보하고 경기 운영에 집중한다',
          effectHint: '감독 신뢰 +10 · 피로 -10',
          riskHint: '트라우마는 남음',
        },
      ],
    };
  }

  // 4. Post-Injury Role Rebirth (25세+ after injury history)!
  if (
    !seen.has('INJURY_REBIRTH_ROLE') &&
    (state.injuryHistoryCount ?? 0) >= 1 &&
    state.age >= 25 &&
    rng.chance(0.22)
  ) {
    const roles = getRolesForPosition(state.position).filter((r) => r.id !== state.roleId);
    const altRole = roles[0];
    return {
      id: `rare_rebirth_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'INJURY_REBIRTH_ROLE',
      title: '히든 이벤트: 부상 이후 플레이스타일 대변신',
      description: `크고 작은 부상 끝에 예전 같은 폭발력 대신, 시야와 위치선정으로 경기를 지배하는 법을 깨달았습니다.`,
      options: [
        {
          id: 'rare_rebirth_switch',
          label: altRole
            ? `[${altRole.name}] 역할로 즉시 전환해 제2의 전성기 개막`
            : '노련한 테크니션으로 스타일 재정립',
          effectHint: '역할 즉시 전환 · 패스/기술 능력치 +4 · 피로 -15',
          riskHint: '스피드 -1',
        },
        {
          id: 'rare_rebirth_keep',
          label: '끝까지 내 원래 스타일을 밀고 나간다',
          effectHint: '기존 역할 유지 · 폼 +1',
          riskHint: '피로 +8',
        },
      ],
    };
  }

  // 5. Home Club Rescue Call (28세+, star player OVR 80+, away from first pro club)!
  if (
    !seen.has('HOMECLUB_RESCUE') &&
    state.firstProClubId &&
    state.firstProClubId !== club.id &&
    state.age >= 28 &&
    state.ovr >= 80 &&
    rng.chance(0.18)
  ) {
    const homeClub = state.clubs[state.firstProClubId];
    if (homeClub) {
      return {
        id: `rare_home_${state.seasonYear}`,
        category: 'RARE',
        rareEventId: 'HOMECLUB_RESCUE',
        title: `히든 이벤트: 위기에 빠진 친정팀 ${homeClub.name}의 구원 요청`,
        description: `프로 데뷔 기회를 줬던 친정팀 ${homeClub.name}이 강등 위기에 놓였습니다. 팬들이 "돌아와 달라"며 현수막을 걸었습니다.`,
        payload: { targetClubId: homeClub.id },
        options: [
          {
            id: 'rare_home_return',
            label: `낭만의 복귀! ${homeClub.name}로 돌아가 팀을 구한다`,
            effectHint: `${homeClub.name} 핵심 주전 합류 · 명성 +15 · 팬 열광`,
            riskHint: '연봉 대폭 삭감 및 하위 리그 이동',
          },
          {
            id: 'rare_home_donate',
            label: '유스 발전기금 2억을 기부하고 현재 무대에 집중',
            effectHint: '명성 +7 · 자산 -2억 · 현재 팀 잔류',
            riskHint: '직접 복귀는 다음 기회에',
          },
        ],
      };
    }
  }

  // 6. Rival Showdown (22세+, close OVR)!
  if (
    !seen.has('RIVAL_FINAL_SHOWDOWN') &&
    state.rival &&
    state.age >= 22 &&
    Math.abs(state.ovr - state.rival.ovr) <= 6 &&
    league.tier <= 3 &&
    rng.chance(0.18)
  ) {
    const rClub = state.clubs[state.rival.clubId];
    return {
      id: `rare_rival_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'RIVAL_FINAL_SHOWDOWN',
      title: `히든 이벤트: 동갑내기 라이벌 ${state.rival.name}과의 정면 대결`,
      description: `고교 시절부터 비교되던 동갑내기 ${state.rival.name}(${rClub?.name ?? '라이벌 팀'}, OVR ${state.rival.ovr})과 빅매치 무대에서 정면 충돌합니다. 경기 전 인터뷰가 뜨겁습니다.`,
      options: [
        {
          id: 'rare_rival_fire',
          label: '"이번 경기에서 누가 진짜인지 증명하겠다"',
          effectHint: '집중 능력치 +2 · 명성 +6 · 폼 +1',
          riskHint: '피로 +12',
        },
        {
          id: 'rare_rival_respect',
          label: '"서로 여기까지 올라온 것만으로도 대단하다"',
          effectHint: '감독 신뢰 +10 · 안정적 컨디션',
          riskHint: '폭발 보너스 없음',
        },
      ],
    };
  }

  // 7. High School Classmate Appointed as Manager (30세+)!
  if (!seen.has('HIGH_SCHOOL_CLASSMATE_COACH') && state.age >= 30 && rng.chance(0.14)) {
    const mateName = state.rival?.name ? `${state.rival.name.slice(0, 1)}민수` : '박민수';
    return {
      id: `rare_classmate_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'HIGH_SCHOOL_CLASSMATE_COACH',
      title: `히든 이벤트: 고교 시절 동료 ${mateName}, 신임 감독으로 부임!`,
      description: `16살 때 함께 땀 흘리던 고교 동창 ${mateName}가 일찍 지도자 길을 걸어 ${club.name} 신임 감독으로 부임했습니다. "야, 아직 뛸 수 있지?"`,
      payload: { newManager: mateName },
      options: [
        {
          id: 'rare_mate_captain',
          label: '베테랑 주장으로 라커룸을 이끌며 함께 우승 도전',
          effectHint: `신임 감독 ${mateName} 신뢰 95 · 폼 +1 · 명성 +5`,
          riskHint: '피로 +8',
        },
        {
          id: 'rare_mate_pro',
          label: '사적인 감정은 접고 철저히 프로 선수로 경쟁한다',
          effectHint: '집중 능력치 +2 · 신뢰 +8',
          riskHint: '추가 보너스 없음',
        },
      ],
    };
  }

  // 8. One Last World Cup (35세+, World Cup year)!
  const isWorldCupYear = (state.seasonYear - 2026) % 4 === 0;
  if (!seen.has('ONE_LAST_WORLD_CUP') && state.age >= 35 && isWorldCupYear && rng.chance(0.55)) {
    return {
      id: `rare_lastwc_${state.seasonYear}`,
      category: 'RARE',
      rareEventId: 'ONE_LAST_WORLD_CUP',
      title: '히든 이벤트: 은퇴를 미룬 마지막 월드컵 라스트 댄스',
      description: `만 ${state.age}세, 축구화를 벗을 고민을 하던 찰나 대표팀 감독이 마지막 월드컵 승선을 요청했습니다.`,
      options: [
        {
          id: 'rare_lastwc_go',
          label: '은퇴를 미루고 마지막 월드컵에 모든 걸 태운다',
          effectHint: '전 능력치 +2 회춘 · 명성 +10 · 폼 +2',
          riskHint: '피로 +20',
        },
        {
          id: 'rare_lastwc_pass',
          label: '후배들에게 자리를 물려주고 클럽에 집중한다',
          effectHint: '피로 -20 · 구단 신뢰 +15',
          riskHint: '마지막 대표팀 기회 포기',
        },
      ],
    };
  }

  return null;
}

/**
 * Enrich every transfer offer with an agonizing FM-style squad dilemma!
 */
export function enrichOfferWithDilemma(
  state: CareerState,
  offer: TransferOffer,
  rng: SeededRng
): TransferOffer {
  const club = state.clubs[offer.clubId];
  const league = LEAGUES[club.leagueId];
  const curClub = state.clubs[state.contract.clubId];
  const curLeague = LEAGUES[curClub.leagueId];

  // 1. Mentor Manager Direct Call
  if (state.mentor?.movedToBigClub && state.mentor.currentClubId === club.id) {
    return {
      ...offer,
      isMentorCall: true,
      dilemmaTitle: `은사 ${state.mentor.name} 감독 직접 요청`,
      dilemmaDetail: '당신의 장점을 가장 잘 아는 은사가 직접 원합니다 (신뢰 80 시작)',
    };
  }

  // 2. Rival Plays in Same Club!
  if (state.rival && state.rival.clubId === club.id) {
    return {
      ...offer,
      hasRivalInClub: true,
      dilemmaTitle: `동갑내기 라이벌 ${state.rival.name}과 한솥밥`,
      dilemmaDetail: `OVR ${state.rival.ovr} 라이벌과 같은 팀에서 주전·에이스 자리를 두고 정면 경쟁`,
    };
  }

  // 3. Youth Factory Club (age <= 22)
  if (club.youthFocus && state.age <= 22) {
    return {
      ...offer,
      dilemmaTitle: '유망주 육성 특화 구단',
      dilemmaDetail: `${club.managerName} 감독이 22세 이하 성장 속도 +30% 보너스를 제공`,
    };
  }

  // 4. Big Club Bench / World-Class Competitor Warning
  if (league.tier === 1 && (offer.squadRole === 'BENCH' || offer.squadRole === 'ROTATION') && club.avgOvr >= 84) {
    const rivalAge = rng.int(20, 23);
    const rivalOvr = Math.min(92, club.avgOvr + rng.int(1, 4));
    return {
      ...offer,
      dilemmaTitle: `${rivalAge}세 월드클래스 경쟁자(OVR ${rivalOvr}) 존재`,
      dilemmaDetail: '연봉과 명성은 압도적이지만 1~2시즌 치열한 주전 경쟁 각오 필요',
    };
  }

  // 5. Aging Starter Expiring Next Year (hidden opportunity!)
  if (offer.squadRole === 'ROTATION' && rng.chance(0.5)) {
    return {
      ...offer,
      dilemmaTitle: '현 주전 계약 내년 만료 예정',
      dilemmaDetail: '첫 시즌은 로테이션이지만 내년부터 확고한 주전 승격 유력',
    };
  }

  // 6. Domestic Asian Games Call-up Advantage (KR pending military)
  if (
    state.nationality === 'KR' &&
    state.militaryStatus === 'PENDING' &&
    club.leagueId.startsWith('kr_') &&
    state.age <= 24
  ) {
    return {
      ...offer,
      dilemmaTitle: '아시안게임 대표팀 발탁 유리',
      dilemmaDetail: '국내 리그에서 꾸준히 선발 출전하면 병역 면제 기회 확보에 유리',
    };
  }

  // 7. Tactical Fit Contrast
  const roleName = getRoleById(state.roleId).name;
  if (offer.compatGrade === 'S' || offer.compatGrade === 'A') {
    return {
      ...offer,
      dilemmaTitle: `${TACTIC_INFO[club.tactic].short} 전술 완벽 궁합`,
      dilemmaDetail: `[${roleName}] 역할이 빛나는 시스템 — 첫 시즌부터 평점·성장 보너스`,
    };
  }
  if (offer.compatGrade === 'C' || offer.compatGrade === 'D') {
    return {
      ...offer,
      dilemmaTitle: `전술 충돌 주의 (${TACTIC_INFO[club.tactic].short})`,
      dilemmaDetail: '더 큰 무대지만 역할 전환 훈련 없이는 주전 유지가 까다로움',
    };
  }

  // Fallback
  if (league.tier < curLeague.tier) {
    return {
      ...offer,
      dilemmaTitle: `${league.name} 승격 무대`,
      dilemmaDetail: '더 높은 리그 명성과 몸값 점프, 대신 치열한 주전 생존 경쟁',
    };
  }
  return {
    ...offer,
    dilemmaTitle: `${club.managerName} 감독의 신뢰 제안`,
    dilemmaDetail: '안정적인 출전 시간을 확보하며 다음 도약을 노릴 수 있는 선택지',
  };
}
