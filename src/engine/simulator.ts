import { identity } from './strategy';
import { budget, competition, goals, review } from './strategy';
import { generateMidseasonReactions, generateSeasonReactions } from './reactions';
import { createClutchMatch, resolveClutchChoice } from './clutchEngine';
import {
  ARCHETYPE_LIST,
  ARCHETYPE_META,
  advanceLivingWorld,
  calculateMarketValue,
  createInitialRival,
} from './livingWorld';
import { chooseInkStoryOption, maybeStartInkHiddenStory } from './inkStories';
import {
  generateCrisisEvent,
  generateTransferOffers,
  getEffectiveCompatibility,
  startNegotiation,
  submitNegotiationRound,
} from './eventsAndTransfers';
import { SeededRng, getWeeklySeedInfo, hashStringToSeed } from './prng';
import {
  CareerState,
  CareerSummary,
  CoachDiagnostic,
  Difficulty,
  DraftCandidate,
  GameMode,
  MatchHighlight,
  Position,
  PositionMetrics,
  RareEventId,
  ScenarioId,
  SeasonRecord,
  SquadRole,
  StaffState,
  Stats,
  TrainingPreset,
  TransferOffer,
} from './types';
import {
  COMPAT_META,
  LEAGUES,
  SCENARIOS,
  TACTIC_INFO,
  TRAITS,
  arrayToStats,
  calculateOvr,
  cloneInitialClubs,
  getPositionGroup,
  getRoleById,
  getRolesForPosition,
  getStatLabels,
  statsToArray,
} from './worldData';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function emptyMetrics(): PositionMetrics {
  return {
    goals: 0,
    assists: 0,
    xgDelta: 0,
    keyPasses: 0,
    passAcc: 0,
    tacklesWon: 0,
    cleanSheets: 0,
    aerialWinPct: 0,
    saves: 0,
    savePct: 0,
    xgaPrevented: 0,
  };
}

export function generateDraftCandidates(
  position: Position,
  seed: number,
  difficulty: Difficulty
): DraftCandidate[] {
  const rng = new SeededRng(seed ^ 0x9e3779b9);
  const roles = getRolesForPosition(position);
  const labels = getStatLabels(position);

  return roles.map((role, idx) => {
    const base = [40, 40, 40, 40, 40, 40];
    const [p1, p2] = role.preferredStats;
    base[p1] += rng.int(7, 11);
    base[p2] += rng.int(5, 9);

    // Balance budget to 258 total so 16yo starting OVR lands cleanly around 45-47
    for (let i = 0; i < 6; i++) {
      if (i !== p1 && i !== p2) {
        base[i] += rng.int(-4, 4);
      }
    }
    const sum = base.reduce((a, b) => a + b, 0);
    const diff = 258 - sum;
    base[p1] += Math.floor(diff / 2);
    base[p2] += diff - Math.floor(diff / 2);

    const stats = arrayToStats(base);
    const ovr = calculateOvr(position, stats);

    // Hidden potential range depends on difficulty (never spoiled at draft!)
    const potMin = difficulty === 'HARDCORE' ? 78 : difficulty === 'WORLD_CLASS' ? 82 : 85;
    const potMax = difficulty === 'HARDCORE' ? 95 : 99;
    const hiddenPotential = rng.int(potMin, potMax);

    return {
      id: `cand_${idx}_${role.id}`,
      archetypeName: role.name,
      roleId: role.id,
      stats,
      ovr,
      scoutSummary: `${labels[p1]}·${labels[p2]} 중심 · ${role.description}`,
      potentialHint: '잠재력: 미확인 — 시즌을 뛰며 숨겨진 성장 특성 발견',
      hiddenPotential,
    };
  });
}

export function computeDiagnostics(state: CareerState): CoachDiagnostic[] {
  const diags: CoachDiagnostic[] = [];
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const compat = getEffectiveCompatibility(state.roleId, club.tactic, state.traits);
  const statArr = statsToArray(state.stats);
  const statLabels = getStatLabels(state.position);

  // 1. Tactical compatibility
  if (compat === 'S' || compat === 'A') {
    diags.push({
      severity: 'GOOD',
      title: `전술 궁합 ${compat}등급 (${TACTIC_INFO[club.tactic].short})`,
      detail: `${club.managerName} 감독의 전술과 내 역할이 잘 맞아 평점·성장 보너스를 받습니다.`,
    });
  } else if (compat === 'C' || compat === 'D') {
    diags.push({
      severity: 'DANGER',
      title: `전술 부조화 경고 (${compat}등급)`,
      detail: `${club.name}의 [${TACTIC_INFO[club.tactic].name}] 전술과 맞지 않습니다. 역할 변경 훈련을 하거나 궁합이 맞는 팀으로 이적하세요.`,
    });
  }

  // 2. League cutline check
  const [req1, req2] = league.requiredStatIndices;
  const threshold = league.cutlineThreshold - (state.staff.coach === 3 ? 4 : 0);
  if (state.position !== 'GK' && (statArr[req1] < threshold || statArr[req2] < threshold)) {
    const missing: string[] = [];
    if (statArr[req1] < threshold) missing.push(`${statLabels[req1]} ${statArr[req1]}/${threshold}`);
    if (statArr[req2] < threshold) missing.push(`${statLabels[req2]} ${statArr[req2]}/${threshold}`);
    diags.push({
      severity: 'WARN',
      title: `${league.name} 요구 스탯 미달`,
      detail: `${missing.join(', ')} — ${league.cutlinePenaltyDesc}. 약점 보완 훈련을 권장합니다.`,
    });
  }

  // 3. Fatigue & injury risk
  if (state.fatigue >= 70) {
    diags.push({
      severity: 'DANGER',
      title: `부상 적신호 (피로도 ${state.fatigue}/100)`,
      detail: '장기 부상 위험이 매우 높습니다. 이번 구간은 [몸 관리] 훈련이나 메디컬 팀 보강이 필수입니다.',
    });
  } else if (state.fatigue >= 50) {
    diags.push({
      severity: 'WARN',
      title: `피로 누적 주의 (${state.fatigue}/100)`,
      detail: '고강도 훈련을 강행하면 근육 부상이 발생할 수 있습니다.',
    });
  }

  // 4. Manager trust & playing time
  if (state.trust < 35) {
    diags.push({
      severity: 'DANGER',
      title: `감독 신뢰 위기 (${state.trust}/100)`,
      detail: '벤치 강등 또는 방출 위기입니다. 겨울 임대 탈출이나 빅매치 활약을 노려야 합니다.',
    });
  } else if (state.contract.squadRole === 'BENCH') {
    diags.push({
      severity: 'WARN',
      title: '출전 시간 부족 (벤치 신분)',
      detail: '빅클럽 벤치에 머무르면 성장 속도가 반토막 납니다. 주전 뛸 팀으로 임대를 검토하세요.',
    });
  }

  // 5. Military service reminder for KR
  if (state.nationality === 'KR' && state.militaryStatus === 'PENDING' && state.age >= 22) {
    diags.push({
      severity: state.age >= 25 ? 'DANGER' : 'WARN',
      title: `병역 미해결 (만 ${state.age}세 / 마감 27세)`,
      detail: '아시안게임 금메달로 면제받지 못하면 만 27세에 상무/입대로 2시즌 경력 단절이 발생합니다.',
    });
  }

  // 6. Potential ceiling hint
  if (state.ovr >= state.hiddenPotential - 2) {
    diags.push({
      severity: 'GOOD',
      title: '성장 잠재력 정점 도달',
      detail: '신체·기술 잠재력이 최고치에 근접했습니다. 이제는 폼 관리와 빅매치 우승에 집중할 시기입니다.',
    });
  }

  return diags;
}

export function createNewCareer(params: {
  name: string;
  nationality: CareerState['nationality'];
  position: Position;
  candidate: DraftCandidate;
  focusStats: [number, number];
  mode: GameMode;
  difficulty: Difficulty;
  scenarioId?: ScenarioId;
  customSeed?: number;
}): CareerState {
  const weekly = getWeeklySeedInfo();
  const seed =
    params.mode === 'WEEKLY_SEED'
      ? weekly.seed
      : params.customSeed ?? hashStringToSeed(`${params.name}_${Date.now()}_${Math.random()}`);
  const seedLabel =
    params.mode === 'WEEKLY_SEED'
      ? `주간시드 ${weekly.label}`
      : params.mode === 'SCENARIO'
        ? `시나리오`
        : `#${(seed % 100000).toString(16).toUpperCase().padStart(4, '0')}`;

  const rng = new SeededRng(seed);
  const clubs = cloneInitialClubs();
  const scenarioDef =
    params.mode === 'SCENARIO' && params.scenarioId
      ? SCENARIOS.find((s) => s.id === params.scenarioId)
      : undefined;

  let startClubId = 'kr_hs_seoul';
  let nationality = params.nationality;
  let age = 16;
  let squadRole: SquadRole = 'STARTER';
  let wealth = 0;
  let trust = 62;
  let roleId = params.candidate.roleId;
  const statsArr = statsToArray(params.candidate.stats);
  const traits = params.candidate.startingTrait ? [params.candidate.startingTrait] : [];

  if (scenarioDef) {
    startClubId = scenarioDef.startClubId;
    age = scenarioDef.startAge;
    squadRole = scenarioDef.startSquadRole;
    wealth = scenarioDef.startWealth;
    if (scenarioDef.forcedNationality) nationality = scenarioDef.forcedNationality;
    if (scenarioDef.startTrust !== undefined) trust = scenarioDef.startTrust;
    if (scenarioDef.forcedTrait && !traits.includes(scenarioDef.forcedTrait)) {
      traits.push(scenarioDef.forcedTrait);
    }
    if (scenarioDef.startRoleId && params.position === 'ST') {
      roleId = scenarioDef.startRoleId;
    }
    for (let i = 0; i < 6; i++) {
      statsArr[i] = clamp(statsArr[i] + scenarioDef.startOvrBonus + 2, 30, 92);
    }
  } else {
    if (nationality === 'KR') {
      startClubId = rng.pick(['kr_hs_seoul', 'kr_hs_suwon', 'kr_hs_pohang']);
      age = 16;
    } else if (nationality === 'EN') {
      startClubId = rng.pick(['uk_bristol_r', 'uk_coventry_s', 'uk_norwich_c']);
      age = 17;
      for (let i = 0; i < 6; i++) statsArr[i] += 7;
    } else if (nationality === 'JP') {
      startClubId = rng.pick(['kr_incheon_h', 'kr_gwangju_p']);
      age = 17;
      for (let i = 0; i < 6; i++) statsArr[i] += 5;
    } else {
      startClubId = rng.pick(['be_bruges', 'nl_eindhoven', 'nl_amsterdam']);
      age = 17;
      for (let i = 0; i < 6; i++) statsArr[i] += 8;
    }
  }

  const stats: Stats = arrayToStats(statsArr);
  const ovr = calculateOvr(params.position, stats);
  const startClub = clubs[startClubId];
  const startLeague = LEAGUES[startClub.leagueId];
  const isYouth = startLeague.tier === 5;
  const initWage = isYouth
    ? 0
    : Number(Math.max(0.4, (0.55 + (ovr - 45) * 0.08) * startLeague.wageMultiplier * 0.45).toFixed(1));
  const growthArchetype = rng.pick(ARCHETYPE_LIST);

  const state: CareerState = {
    id: `career_${Date.now()}`,
    seed,
    seedLabel,
    rngState: rng.state,
    mode: params.mode,
    difficulty: params.difficulty,
    scenario: scenarioDef
      ? {
          scenarioId: scenarioDef.id,
          title: scenarioDef.title,
          objectiveText: scenarioDef.objectiveText,
          deadlineSeason: 2026 + scenarioDef.deadlineSeasons - 1,
          status: 'IN_PROGRESS',
        }
      : undefined,
    name: params.name.trim() || '김도전',
    nationality,
    position: params.position,
    positionGroup: getPositionGroup(params.position),
    roleId,
    roleTrainingProgress: 0,
    age,
    seasonYear: 2026,
    stats,
    ovr,
    peakOvr: ovr,
    hiddenPotential: Math.max(ovr + 10, params.candidate.hiddenPotential),
    growthArchetype,
    archetypeDiscovered: false,
    archetypeBurstUsed: false,
    firstProClubId: isYouth ? undefined : startClubId,
    nationalTeam: {
      caps: 0,
      goals: 0,
      calledUp: false,
      worldCups: 0,
      worldCupWon: false,
    },
    triggeredRareEvents: [],
    injuryHistoryCount: 0,
    focusStats: params.focusStats,
    trainingPreset: 'BALANCED',
    traits,
    fatigue: 12,
    trust,
    form: 0,
    reputation: clamp(Math.round(startClub.reputation * 0.55), 14, 65),
    wealth,
    militaryStatus: nationality === 'KR' ? 'PENDING' : 'NOT_APPLICABLE',
    clubs,
    contract: {
      clubId: startClubId,
      wage: initWage,
      yearsLeft: 2,
      buyout: isYouth ? 0 : Math.round(initWage * 14),
      squadRole,
    },
    seasonsAtClub: 0,
    staff: { agent: 0, coach: 0, medical: 0, pr: 0 },
    phase: 'PRESEASON',
    half: 1,
    seasonOvrStart: ovr,
    currentHalfApps: 0,
    currentHalfStarts: 0,
    currentHalfRatingSum: 0,
    currentHalfMetrics: emptyMetrics(),
    clutchBonusRating: 0,
    winterActionUsed: false,
    pendingClutchQueue: [],
    pendingOffers: [],
    diagnostics: [],
    history: [],
    news: [
      {
        id: 'news_init',
        seasonYear: 2026,
        phaseLabel: '데뷔',
        source: isYouth ? '고교 축구 통신' : '풋볼 인사이드',
        headline: isYouth
          ? `만 16세 ${params.name.trim() || '김도전'}, ${startClub.name} 1군 콜업 — "고교 무대를 넘어 프로와 유럽까지!"`
          : `${params.name.trim() || '김도전'}, ${startClub.name} 입단 확정 — "${startLeague.name}에서 증명하겠다"`,
        tone: 'POSITIVE',
      },
    ],
    trophies: [],
    awards: [],
  };

  state.marketValue = calculateMarketValue(state);
  state.rival = createInitialRival(state, rng);
  state.rngState = rng.state;
  state.diagnostics = computeDiagnostics(state);
  return state;
}

export function updatePreseasonConfig(
  state: CareerState,
  patch: {
    trainingPreset?: TrainingPreset;
    focusStats?: [number, number];
    roleTrainingTargetId?: string | undefined;
    staff?: StaffState;
  }
): CareerState {
  const next = structuredClone(state);
  if (patch.trainingPreset) next.trainingPreset = patch.trainingPreset;
  if (patch.focusStats) next.focusStats = patch.focusStats;
  if ('roleTrainingTargetId' in patch) {
    if (patch.roleTrainingTargetId !== next.roleTrainingTargetId) {
      next.roleTrainingTargetId = patch.roleTrainingTargetId;
      next.roleTrainingProgress = 0;
    }
  }
  if (patch.staff && state.phase==='PRESEASON') next.staff = patch.staff;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

function simulateHalfMetrics(
  state: CareerState,
  rng: SeededRng
): {
  apps: number;
  starts: number;
  avgRating: number;
  metrics: PositionMetrics;
  fatigueGain: number;
  trustDelta: number;
  injuryMsg?: string;
} {
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const compat = getEffectiveCompatibility(state.roleId, club.tactic, state.traits);
  const compatMeta = COMPAT_META[compat];
  const statArr = statsToArray(state.stats);

  const ovrGap = clamp(state.ovr - club.avgOvr, -10, 10);
  const duel = competition(state, club.id, state.contract.squadRole, compat, state.trust);
  const missed = Math.min(20,state.activeInjury?.weeksOut ?? 0);
  const available = 20 - missed;
  const apps = Math.round(clamp(duel.apps + rng.int(-2,2), 2, 20) * available / 20);
  const starts = Math.round(apps * duel.share);
  if (state.activeInjury) {
    state.activeInjury.weeksOut -= missed;
    if (state.activeInjury.weeksOut <= 0) state.activeInjury = undefined;
  }

  // League cutline penalty
  const [req1, req2] = league.requiredStatIndices;
  const threshold = league.cutlineThreshold - (state.staff.coach === 3 ? 4 : 0);
  let cutlinePen = 0;
  if (state.position !== 'GK') {
    const deficit = Math.max(0, threshold - statArr[req1]) + Math.max(0, threshold - statArr[req2]);
    if (deficit > 0) {
      cutlinePen = Math.min(0.65, deficit * 0.032) * (state.traits.includes('AERIAL_DOMINATOR') ? 0.7 : 1);
    }
  }

  // Difficulty penalty
  const diffPen = state.difficulty === 'HARDCORE' ? 0.25 : state.difficulty === 'WORLD_CLASS' ? 0.1 : 0;

  // Match rating calculation
  let baseRating =
    6.65 - (state.adaptation ?? 0) - Math.max(0,state.fatigue-65)*0.008 +
    ovrGap * 0.046 +
    compatMeta.ratingBonus +
    state.form * 0.22 -
    cutlinePen -
    diffPen +
    rng.float(-0.28, 0.34);

  if (state.traits.includes('BIG_GAME_HUNTER')) baseRating -= 0.14;
  if (state.traits.includes('COUNTER_SPEAR') && (club.tactic === 'COUNTER' || club.tactic === 'FLUID_TRANSITION')) {
    baseRating += 0.3;
  }
  if (state.traits.includes('PRESS_RESISTANT') && club.tactic === 'GEGENPRESS') {
    baseRating += 0.25;
  }
  if (state.seasonsAtClub === 0 && league.tier <= 2 && state.traits.includes('ONE_CLUB_LOYAL')) {
    baseRating -= 0.28;
  }

  const avgRating = clamp(Number(baseRating.toFixed(2)), 5.3, 9.2);

  // Position-specific metrics!
  const metrics = emptyMetrics();
  const perfScale = clamp((avgRating - 5.6) / 2.2, 0.2, 1.85);
  const spBonus = state.traits.includes('SET_PIECE_MASTER') ? rng.int(1, 3) : 0;

  if (state.positionGroup === 'FW') {
    const shoRatio = statArr[1] / 70;
    const pasRatio = statArr[2] / 70;
    metrics.goals = Math.max(
      0,
      Math.round(apps * 0.32 * perfScale * shoRatio * (state.position === 'ST' ? 1.25 : 0.85) + spBonus * 0.6 + rng.float(-1, 2))
    );
    metrics.assists = Math.max(
      0,
      Math.round(apps * 0.17 * perfScale * pasRatio * (state.position === 'ST' ? 0.65 : 1.25) + spBonus * 0.4 + rng.float(-0.5, 1.5))
    );
    metrics.xgDelta = Number(
      ((state.traits.includes('ICE_FINISHER') ? 1.2 : 0) + rng.float(-1.4, 2.2) * perfScale).toFixed(1)
    );
  } else if (state.positionGroup === 'MF') {
    metrics.goals = Math.max(0, Math.round(apps * 0.13 * perfScale * (state.position === 'CAM' ? 1.5 : 0.7) + spBonus * 0.5));
    metrics.assists = Math.max(0, Math.round(apps * 0.22 * perfScale * (statArr[2] / 68) + spBonus * 0.5));
    metrics.keyPasses = Math.max(4, Math.round(apps * 1.9 * perfScale * (statArr[2] / 65)));
    metrics.passAcc = clamp(Math.round(76 + (statArr[2] - 50) * 0.34 + rng.int(-3, 3)), 68, 96);
    metrics.tacklesWon = Math.max(5, Math.round(apps * (state.position === 'CDM' ? 2.6 : 1.3) * (statArr[4] / 62)));
  } else if (state.positionGroup === 'DF') {
    const defScale = (statArr[4] / 68) * (state.traits.includes('DEFENSIVE_GENERAL') ? 1.18 : 1.0);
    metrics.goals = Math.max(0, Math.round(apps * 0.05 * perfScale + (state.traits.includes('AERIAL_DOMINATOR') ? 1 : 0)));
    metrics.assists = Math.max(0, Math.round(apps * (state.position === 'CB' ? 0.03 : 0.14) * perfScale));
    metrics.tacklesWon = Math.max(8, Math.round(apps * 2.5 * defScale * perfScale));
    metrics.cleanSheets = Math.max(0, Math.min(apps, Math.round(apps * 0.34 * defScale * (club.reputation / 75))));
    metrics.aerialWinPct = clamp(
      Math.round(54 + (statArr[5] - 50) * 0.48 + (state.traits.includes('AERIAL_DOMINATOR') ? 10 : 0)),
      42,
      89
    );
  } else {
    // GK
    const gkScale = ((statArr[0] + statArr[2]) / 135) * (state.traits.includes('SUPER_STOPPER') ? 1.15 : 1.0);
    metrics.saves = Math.max(10, Math.round(apps * 3.1 * gkScale));
    metrics.savePct = clamp(Math.round(67 + (statArr[0] - 50) * 0.36 + (state.traits.includes('SUPER_STOPPER') ? 4 : 0) + rng.int(-2, 3)), 58, 89);
    metrics.cleanSheets = Math.max(0, Math.min(apps, Math.round(apps * 0.36 * gkScale * (club.reputation / 75))));
    metrics.xgaPrevented = Number(((avgRating - 6.5) * apps * 0.28 + rng.float(-1.0, 1.8)).toFixed(1));
  }

  // Fatigue gain
  let fatigueGain =
    apps * 1.15 +
    (state.trainingPreset === 'INTENSE' ? 18 : state.trainingPreset === 'BALANCED' ? 8 : -14) +
    (club.tactic === 'GEGENPRESS' ? 8 : 0) +
    (cutlinePen > 0.25 ? 8 : 0) +
    (state.traits.includes('TRAINING_MANIAC') ? 6 : 0) -
    state.staff.medical * 7;

  if (state.traits.includes('GLASS_GENIUS')) fatigueGain = Math.round(fatigueGain * 1.45);
  if (state.growthArchetype === 'GLASS_WUNDERKIND') fatigueGain = Math.round(fatigueGain * 1.22);
  if (state.traits.includes('IRON_LUNGS')) fatigueGain = Math.round(fatigueGain * 0.68);

  // Random training/match injury if fatigue is high
  let injuryMsg: string | undefined;
  const projectedFatigue = clamp(state.fatigue + fatigueGain, 0, 100);
  const injBaseChance =
    projectedFatigue >= 80
      ? 0.36
      : projectedFatigue >= 65
        ? 0.16
        : projectedFatigue >= 50
          ? 0.06
          : 0.015;
  const injMult =
    (state.difficulty === 'HARDCORE' ? 1.35 : state.difficulty === 'WORLD_CLASS' ? 1.1 : 0.8) *
    (state.traits.includes('GLASS_GENIUS') ? 1.55 : 1.0) *
    (state.growthArchetype === 'GLASS_WUNDERKIND' ? 1.32 : 1.0) *
    Math.max(0.4, 1 - state.staff.medical * 0.18);

  if (apps && !state.activeInjury && rng.chance(injBaseChance * injMult)) {
    const severe = rng.chance(projectedFatigue >= 82 ? 0.3 : 0.12);
    if (severe) {
      injuryMsg = '장기 부상(십자인대/발목) 발생! 24주 결장 및 스피드 -2 영구 감소';
    } else {
      injuryMsg = '근육 부상 발생(6주 결장). 회복이 필요합니다.';
    }
  }

  let trustDelta = Math.round((avgRating - 6.65) * 14 + compatMeta.trustDelta * 0.6);
  if (state.traits.includes('LOCKER_LEADER') && trustDelta < 0) {
    trustDelta = Math.round(trustDelta * 0.6);
  }
  if (state.traits.includes('MEDIA_DARLING') && avgRating < 6.5) {
    trustDelta -= 6;
  }

  return {
    apps,
    starts,
    avgRating,
    metrics: apps ? metrics : emptyMetrics(),
    fatigueGain: Math.round(fatigueGain),
    trustDelta: apps ? trustDelta : 0,
    injuryMsg,
  };
}

function discoverArchetype(state: CareerState) {
  if (!state.growthArchetype || state.archetypeDiscovered) return;
  state.archetypeDiscovered = true;
  const meta = ARCHETYPE_META[state.growthArchetype];
  state.pendingDiscoveryBanner = `${meta.discoveryTitle} — ${meta.discoveryDesc}`;
  state.news.unshift({
    id: `arch_${state.seasonYear}_${state.half}`,
    seasonYear: state.seasonYear,
    phaseLabel: '재능 개화',
    source: '스카우트 특보',
    headline: `[재능 발견] ${state.name}, ${meta.name} 체질 확인!`,
    tone: 'POSITIVE',
  });
}

function applyStatGrowth(state: CareerState, halfApps: number, avgRating: number, rng: SeededRng): string {
  const club = state.clubs[state.contract.clubId];
  const compat = getEffectiveCompatibility(state.roleId, club.tactic, state.traits);
  const compatMeta = COMPAT_META[compat];
  const arr = statsToArray(state.stats);

  // Age curve: peak growth 16..23, slow 24..28, plateau 29..30, decline 31+
  if (state.age >= 31) {
    state.growthLog?.push(`${state.half===1?'전':'후'}반기　만 ${state.age}세 신체 능력 하락 / 의료팀 ${state.staff.medical}단계`);
    const declineBase = (state.age - 30) * (state.difficulty === 'HARDCORE' ? 0.9 : 0.65);
    const medicalShield = state.staff.medical === 3 ? 0.5 : state.staff.medical === 2 ? 0.72 : 1.0;
    const decline = declineBase * medicalShield;
    // Physical & Speed decline first
    arr[0] -= rng.float(0.3, 1.3) * decline;
    arr[5] -= rng.float(0.2, 1.1) * decline;
    if (state.age >= 34) {
      arr[3] -= rng.float(0.2, 0.8) * decline;
    }
    state.stats = arrayToStats(arr);
    state.ovr = calculateOvr(state.position, state.stats);
    return `만 ${state.age}세 노쇠 진행 (신체 능력치 소폭 하락)`;
  }

  const arch = state.growthArchetype;
  let archMult = 1.0;
  let burstTriggered = false;

  // Hidden Growth Archetype Rules (discovered dynamically!)
  if (arch === 'EARLY_PRODIGY') {
    archMult = state.age <= 20 ? 1.18 : 0.95;
    if (!state.archetypeBurstUsed && state.age >= 17 && state.age <= 19 && halfApps >= 8) {
      const burstChance = state.age >= 18 ? 0.68 : 0.42;
      if (rng.chance(burstChance)) {
        burstTriggered = true;
        state.archetypeBurstUsed = true;
        state.hiddenPotential = Math.max(state.hiddenPotential, 92);
        for (let i = 0; i < 6; i++) {
          const boost = state.focusStats.includes(i) ? rng.int(10, 14) : rng.int(7, 11);
          arr[i] = Math.min(92, arr[i] + boost);
        }
        discoverArchetype(state);
        state.growthLog?.push(`⚡ 조기 개화 천재 대폭발! 만 ${state.age}세에 기량이 폭등했습니다.`);
      }
    }
  } else if (arch === 'LATE_BLOOMER') {
    if (state.age <= 21) {
      archMult = 0.78;
    } else if (!state.archetypeBurstUsed && state.age >= 22 && state.age <= 25 && halfApps >= 8) {
      const burstChance = state.age >= 24 ? 0.78 : 0.44;
      if (rng.chance(burstChance)) {
        burstTriggered = true;
        state.archetypeBurstUsed = true;
        state.hiddenPotential = Math.max(state.hiddenPotential, 93);
        for (let i = 0; i < 6; i++) {
          const boost = state.focusStats.includes(i) ? rng.int(10, 15) : rng.int(8, 12);
          arr[i] = Math.min(95, arr[i] + boost);
        }
        discoverArchetype(state);
        state.growthLog?.push(`🔥 대기만성 대폭발! 만 ${state.age}세에 잠들어 있던 재능이 한꺼번에 터졌습니다.`);
      }
    }
  } else if (arch === 'TRAINING_GRINDER') {
    if (state.trainingPreset === 'INTENSE') {
      archMult = 1.2;
      if (state.half === 2) {
        state.hiddenPotential = Math.min(99, state.hiddenPotential + 1);
      }
      if (state.age >= 18 && !state.archetypeDiscovered) {
        discoverArchetype(state);
      }
    }
  } else if (arch === 'GLASS_WUNDERKIND') {
    archMult = 1.28;
    if (state.age <= 22 && state.ovr - state.seasonOvrStart >= 5 && !state.archetypeDiscovered) {
      discoverArchetype(state);
    }
  } else if (arch === 'MENTOR_SYNERGY') {
    if (compat === 'S' || compat === 'A') {
      archMult = 1.34;
      if (state.age >= 17 && !state.archetypeDiscovered) {
        discoverArchetype(state);
      }
    } else if (compat === 'C' || compat === 'D') {
      archMult = 0.76;
    }
  }

  const youthClubBonus =
    club.youthFocus && LEAGUES[club.leagueId].tier <= 4 && state.age <= 22 ? 1.26 : 1.0;

  if (!burstTriggered) {
    const room = clamp((state.hiddenPotential - state.ovr) / 13, 0, 1);
    const age = state.age <= 22 ? 1 : state.age <= 26 ? 0.86 : 0.57;
    const exposure = state.contract.squadRole === 'BENCH' ? 0.38 : state.contract.squadRole === 'ROTATION' ? 0.91 : 1;
    const time = clamp(halfApps / 15, 0.12, 1.08) * exposure;
    const rating = clamp(1 + (avgRating - 6.7) * 0.13, 0.84, 1.12);
    const load = state.trainingPreset === 'INTENSE' ? 1.23 : state.trainingPreset === 'RECOVERY' ? 0.76 : 1;
    const fatigue = 1 - Math.max(0, state.fatigue - 60) * 0.006;
    const fit = 1 + (compatMeta.growthMult - 1) * 0.44;
    const coach = 1 + state.staff.coach * 0.08;
    const talent = state.traits.includes('GLASS_GENIUS') ? 1.14 : 1;
    const base = Math.min(
      3.25,
      2.85 * age * room * time * rating * load * fatigue * fit * coach * talent * archMult * youthClubBonus * (1 - (state.adaptation ?? 0) / 2)
    );
    const runs = state.focusRun ?? Array(6).fill(0);
    const cap = state.age < 24 ? 94 : 99;
    for (let i = 0; i < 6; i++) {
      const focus = state.focusStats.includes(i);
      const multiplier = focus ? 1.31 - Math.min(0.36, runs[i] * 0.06) : 0.78;
      const bonus = focus && state.traits.includes('TRAINING_MANIAC') ? 1.15 : 1;
      const gain = base * multiplier * bonus * (arr[i] >= 88 ? 0.68 : 1);
      arr[i] = Math.min(Math.max(cap, arr[i]), arr[i] + Math.floor(gain + rng.next()));
      runs[i] = focus ? runs[i] + 1 : 0;
    }
    state.focusRun = runs;
  }

  (state.growthLog ??= []).push(
    `${state.half === 1 ? '전' : '후'}반기  ${halfApps}경기 / 평점 ${halfApps ? avgRating : '—'} / 궁합 ${compat} / 피로 ${state.fatigue}${state.adaptation ? ' / 이적 적응 중' : ''}`
  );
  state.stats = arrayToStats(arr);
  const newOvr = calculateOvr(state.position, state.stats);
  const delta = newOvr - state.ovr;
  state.ovr = newOvr;
  state.peakOvr = Math.max(state.peakOvr, newOvr);
  return delta > 0 ? `OVR +${delta} 상승 (${newOvr})` : `OVR 유지 (${newOvr})`;
}

function closeHalf(next: CareerState, sim: ReturnType<typeof simulateHalfMetrics>, rng: SeededRng) {
  applyStatGrowth(next, sim.apps, sim.avgRating, rng);
  if (sim.injuryMsg) {
    next.injuryHistoryCount = (next.injuryHistoryCount ?? 0) + 1;
    if (next.growthArchetype === 'GLASS_WUNDERKIND' && !next.archetypeDiscovered) {
      discoverArchetype(next);
    }
    const severe = sim.injuryMsg.includes('장기');
    next.activeInjury = {
      name: severe ? '십자인대/발목 중상' : '근육 파열',
      weeksOut: severe ? 24 : 6,
      severity: severe ? 'SEVERE' : 'MODERATE',
      permanentDrop: severe ? '스피드 -2' : undefined,
    };
    if (severe) {
      const arr = statsToArray(next.stats);
      arr[0] = Math.max(25, arr[0] - 2);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
    }
    next.news.unshift({
      id: `inj_${next.seasonYear}_${next.half}_${rng.int(100, 999)}`,
      seasonYear: next.seasonYear,
      phaseLabel: next.half === 1 ? '전반기' : '후반기',
      source: '메디컬 데스크',
      headline: `${next.name}, ${sim.injuryMsg}`,
      tone: 'CRITICAL',
    });
  }

  // Role change training progress
  if (next.roleTrainingTargetId) {
    const step = next.staff.coach >= 2 || next.traits.includes('TACTICAL_CHAMELEON') ? 2 : 1;
    next.roleTrainingProgress += step;
    if (next.roleTrainingProgress >= 2) {
      next.roleId = next.roleTrainingTargetId;
      next.roleTrainingTargetId = undefined;
      next.roleTrainingProgress = 0;
      next.news.unshift({
        id: `role_${next.seasonYear}_${next.half}`,
        seasonYear: next.seasonYear,
        phaseLabel: next.half === 1 ? '전반기' : '후반기',
        source: '전술 리포트',
        headline: `${next.name}, 새 역할 [${getRoleById(next.roleId).name}] 완벽 습득!`,
        tone: 'POSITIVE',
      });
    }
  }

  next.adaptation = 0;
}

function mergeSecondHalfMetrics(
  next: CareerState,
  sim: ReturnType<typeof simulateHalfMetrics>
) {
  next.currentHalfApps += sim.apps;
  next.currentHalfStarts += sim.starts;
  next.currentHalfRatingSum += sim.avgRating * sim.apps;

  const m = next.currentHalfMetrics;
  const weighted = (prev: number, cur: number) =>
    Math.round((prev * (next.currentHalfApps - sim.apps) + cur * sim.apps) / Math.max(1, next.currentHalfApps));
  m.goals += sim.metrics.goals;
  m.assists += sim.metrics.assists;
  m.xgDelta = Number((m.xgDelta + sim.metrics.xgDelta).toFixed(1));
  m.keyPasses += sim.metrics.keyPasses;
  m.passAcc = weighted(m.passAcc, sim.metrics.passAcc);
  m.tacklesWon += sim.metrics.tacklesWon;
  m.cleanSheets += sim.metrics.cleanSheets;
  m.aerialWinPct = weighted(m.aerialWinPct, sim.metrics.aerialWinPct);
  m.saves += sim.metrics.saves;
  m.savePct = weighted(m.savePct, sim.metrics.savePct);
  m.xgaPrevented = Number((m.xgaPrevented + sim.metrics.xgaPrevented).toFixed(1));
}

/**
 * 1-Button Full-Season Simulation ("시즌 보내기"):
 * Runs both halves in one click and ONLY pauses for genuine climax matches
 * (Cup Final, Asian Games Final, World Cup, High School Final) or Hidden Rare / Turning-Point Events.
 * Routine seasons jump straight to the explosive Summer Season Recap!
 */
export function playFullSeason(state: CareerState): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);

  next.half = 1;
  next.objective = goals(next).find((g) => g.kind === next.ambition) ?? goals(next)[0];
  next.publicPromise = false;
  next.streak = 0;
  next.leagueSwing = 0;
  next.cupResult = undefined;
  next.openingReputation = next.reputation;
  next.firstClub = next.contract.clubId;
  next.firstWage = next.contract.wage;
  next.growthLog = [];
  next.marketBoost = 0;
  next.seasonOvrStart = next.ovr;
  next.seasonStatsStart = structuredClone(next.stats);
  next.winterActionUsed = false;
  next.clutchBonusRating = 0;
  next.lastEventMessage = undefined;
  next.pendingDiscoveryBanner = undefined;

  // 1st Half
  const sim1 = simulateHalfMetrics(next, rng);
  next.currentHalfApps = sim1.apps;
  next.currentHalfStarts = sim1.starts;
  next.currentHalfRatingSum = sim1.avgRating * sim1.apps;
  next.currentHalfMetrics = sim1.metrics;
  next.fatigue = clamp(next.fatigue + sim1.fatigueGain, 0, 100);
  next.trust = clamp(next.trust + sim1.trustDelta, 5, 100);
  if (next.traits.includes('ONE_CLUB_LOYAL') && next.seasonsAtClub >= 3) {
    next.trust = Math.max(55, next.trust);
  }
  closeHalf(next, sim1, rng);

  // 2nd Half
  next.half = 2;
  const sim2 = simulateHalfMetrics(next, rng);
  mergeSecondHalfMetrics(next, sim2);
  next.fatigue = clamp(next.fatigue + sim2.fatigueGain, 0, 100);
  next.trust = clamp(next.trust + sim2.trustDelta, 5, 100);
  closeHalf(next, sim2, rng);

  const club = next.clubs[next.contract.clubId];
  const league = LEAGUES[club.leagueId];
  next.pendingHighlight = undefined;

  const makeHighlight = (opts: {
    competition: string;
    homeName: string;
    awayName: string;
    homeColor: string;
    awayColor: string;
    scoreFor: number;
    scoreAgainst: number;
    won: boolean;
    title: string;
  }): MatchHighlight => {
    const kind: MatchHighlight['kind'] =
      next.positionGroup === 'GK'
        ? 'SAVE'
        : next.positionGroup === 'DF'
          ? 'TACKLE'
          : next.positionGroup === 'MF'
            ? 'ASSIST'
            : 'GOAL';
    const minute = rng.int(74, 92);
    const commentary: [string, string, string] =
      kind === 'GOAL'
        ? [
            `${minute}' 중원에서 수비 뒷공간으로 날카로운 스루패스가 찔러 들어갑니다!`,
            `${next.name}, 수비수 한 명을 완벽히 따돌리고 골키퍼와 1대1!`,
            opts.won
              ? `골!! ${next.name}의 오른발 감아차기가 골문 구석에 꽂힙니다! (${opts.scoreFor}:${opts.scoreAgainst})`
              : `아쉬운 슈팅이 골대를 살짝 비켜갑니다… 끝까지 투혼을 불태운 ${next.name}`,
          ]
        : kind === 'ASSIST'
          ? [
              `${minute}' ${next.name}이(가) 압박을 등지고 완벽한 턴으로 시야를 엽니다!`,
              `수비 라인 사이를 단번에 가르는 킬러 침투 패스!`,
              opts.won
                ? `결승 어시스트!! 팀 동료가 완벽히 마무리하며 승부를 결정짓습니다! (${opts.scoreFor}:${opts.scoreAgainst})`
                : `결정적 찬스를 만들어냈지만 아쉽게 골키퍼 선방에 막힙니다`,
            ]
          : kind === 'TACKLE'
            ? [
                `${minute}' 상대 공격수가 역습으로 페널티 박스 앞까지 치고 올라옵니다!`,
                `${next.name}, 완벽한 타이밍의 슬라이딩 태클로 공만 깔끔하게 빼냅니다!`,
                opts.won
                  ? `철벽 수비! 실점 위기를 막아내며 ${opts.scoreFor}:${opts.scoreAgainst} 승리를 지켜냅니다!`
                  : `끝까지 몸을 던진 수비! 경기장 팬들이 박수를 보냅니다`,
              ]
            : [
                `${minute}' 상대의 강력한 중거리 감아차기가 골문 상단을 향해 날아옵니다!`,
                `${next.name}, 동물적인 반사신경으로 몸을 끝까지 날립니다!`,
                opts.won
                  ? `슈퍼 세이브!! 손끝으로 쳐내며 팀의 ${opts.scoreFor}:${opts.scoreAgainst} 승리를 지켜냅니다!`
                  : `연속 선방쇼! 끝까지 골문을 지킨 ${next.name}`,
              ];
    return { ...opts, minute, kind, commentary };
  };

  // Resolve major finals directly from squad strength, player OVR, form & traits (NO probability-bar minigame!)
  if (sim2.apps > 0 && !sim2.injuryMsg) {
    const bigGameBoost =
      (next.growthArchetype === 'BIG_GAME_MONSTER' ? 6 : 0) +
      (next.traits.includes('BIG_GAME_HUNTER') ? 5 : 0) +
      next.form * 2;

    // 1. Asian Games Final (KR military exemption at age 22 or 25)
    if (
      next.nationality === 'KR' &&
      next.militaryStatus === 'PENDING' &&
      (next.age === 22 || next.age === 25) &&
      next.ovr >= 62
    ) {
      const teamPower = (next.ovr + 72) / 2 + bigGameBoost;
      const wonAG = teamPower + rng.int(-6, 8) >= 75;
      const scoreFor = wonAG ? rng.int(2, 3) : rng.int(0, 1);
      const scoreAgainst = wonAG ? rng.int(0, scoreFor - 1) : rng.int(scoreFor + 1, 3);
      next.pendingHighlight = makeHighlight({
        competition: '아시안게임 결승 한일전',
        homeName: '대한민국 U23',
        awayName: '일본 U23',
        homeColor: '#e11d48',
        awayColor: '#1d4ed8',
        scoreFor,
        scoreAgainst,
        won: wonAG,
        title: wonAG ? '아시안게임 결승 승리 · 병역 특례 확정!' : '아시안게임 결승전 결정적 순간',
      });
      if (wonAG) {
        next.militaryStatus = 'EXEMPT';
        next.trophies.push(`${next.seasonYear} 아시안게임 금메달`);
        next.reputation = clamp(next.reputation + 8, 10, 100);
        next.streak = (next.streak ?? 0) + 1;
        next.news.unshift({
          id: `ag_gold_${next.seasonYear}`,
          seasonYear: next.seasonYear,
          phaseLabel: '대표팀',
          source: '대한체육특보',
          headline: `[경축] ${next.name}, 아시안게임 결승 한일전 승리(${scoreFor}:${scoreAgainst})! 병역 특례 확정`,
          tone: 'POSITIVE',
        });
      } else {
        next.news.unshift({
          id: `ag_silver_${next.seasonYear}`,
          seasonYear: next.seasonYear,
          phaseLabel: '대표팀',
          source: '대한체육특보',
          headline: `${next.name}, 아시안게임 결승 석패(${scoreFor}:${scoreAgainst})… 병역 면제 무산`,
          tone: 'CRITICAL',
        });
      }
    }

    // 2. Continental Cup Final (Champions / Europa / Asian)
    const reachedFinal =
      club.continentalCup !== 'NONE' &&
      rng.chance(clamp(0.18 + (sim2.avgRating - 6.7) * 0.16 + (club.avgOvr - 76) * 0.008, 0.06, 0.52));
    if (reachedFinal) {
      const cupName =
        club.continentalCup === 'CHAMPIONS'
          ? '유러피언 챔피언스 컵'
          : club.continentalCup === 'EUROPA'
            ? '유로파 챌린지 컵'
            : '아시안 챔피언스 컵';
      const topClubs = Object.values(next.clubs).filter(
        (c) => c.continentalCup === club.continentalCup && c.id !== club.id
      );
      const opp = topClubs.length > 0 ? rng.pick(topClubs) : club;
      const myStrength = club.avgOvr * 0.6 + next.ovr * 0.4 + bigGameBoost;
      const wonCup = myStrength + rng.int(-7, 8) >= opp.avgOvr + 1;
      const scoreFor = wonCup ? rng.int(2, 3) : rng.int(0, 1);
      const scoreAgainst = wonCup ? rng.int(0, scoreFor - 1) : rng.int(scoreFor + 1, 3);
      next.cupResult = wonCup;
      next.pendingHighlight = makeHighlight({
        competition: `${cupName} 결승`,
        homeName: club.name,
        awayName: opp.name,
        homeColor: club.primaryColor,
        awayColor: opp.primaryColor,
        scoreFor,
        scoreAgainst,
        won: wonCup,
        title: wonCup ? `${cupName} 결승 우승 결정적 순간!` : `${cupName} 결승전 하이라이트`,
      });
      if (wonCup) {
        next.streak = (next.streak ?? 0) + 1;
        next.reputation = clamp(next.reputation + 6, 10, 100);
        if (next.positionGroup === 'FW' || next.positionGroup === 'MF') {
          next.currentHalfMetrics.goals += 1;
        }
        next.news.unshift({
          id: `cup_win_${next.seasonYear}`,
          seasonYear: next.seasonYear,
          phaseLabel: '결승',
          source: '유럽 특보',
          headline: `🏆 ${next.name}, ${cupName} 결승 ${opp.name}전 승리(${scoreFor}:${scoreAgainst})! 트로피를 들어올리다`,
          tone: 'POSITIVE',
        });
        if (next.growthArchetype === 'BIG_GAME_MONSTER') {
          next.hiddenPotential = Math.min(99, next.hiddenPotential + 1);
          const statCap = next.age < 24 ? 94 : 99;
          const arr = statsToArray(next.stats);
          arr[next.focusStats[0]] = Math.min(Math.max(statCap, arr[next.focusStats[0]]), arr[next.focusStats[0]] + 2);
          next.stats = arrayToStats(arr);
          next.ovr = calculateOvr(next.position, next.stats);
          next.peakOvr = Math.max(next.peakOvr, next.ovr);
          discoverArchetype(next);
        }
      } else {
        next.news.unshift({
          id: `cup_loss_${next.seasonYear}`,
          seasonYear: next.seasonYear,
          phaseLabel: '결승',
          source: '매치데이 리포트',
          headline: `${next.name}, ${cupName} 결승에서 ${opp.name}에 분패(${scoreFor}:${scoreAgainst})`,
          tone: 'NEUTRAL',
        });
      }
    }

    // 3. High School National Final showcase (age 17)
    if (league.tier === 5 && next.age === 17) {
      const oppPool = Object.values(next.clubs).filter((c) => c.leagueId === 'kr_youth' && c.id !== club.id);
      const opp = oppPool.length > 0 ? rng.pick(oppPool) : club;
      const wonHS = next.ovr + bigGameBoost + rng.int(-5, 7) >= 51;
      const scoreFor = wonHS ? 2 : 1;
      const scoreAgainst = wonHS ? 1 : 2;
      next.pendingHighlight = makeHighlight({
        competition: '전국 고교 선수권 결승',
        homeName: club.name,
        awayName: opp.name,
        homeColor: club.primaryColor,
        awayColor: opp.primaryColor,
        scoreFor,
        scoreAgainst,
        won: wonHS,
        title: wonHS ? '전국 고교 선수권 우승 결승골!' : '고교 결승전 스카우트 쇼케이스',
      });
      if (wonHS) {
        next.trophies.push(`${next.seasonYear} 전국 고교 선수권 우승`);
        next.reputation = clamp(next.reputation + 5, 10, 100);
        next.streak = (next.streak ?? 0) + 1;
        if (next.growthArchetype === 'BIG_GAME_MONSTER') {
          discoverArchetype(next);
        }
      }
    }

    // 4. Standout League Season Highlight (gives every exciting season a watchable 60fps 2D PixiJS replay!)
    if (!next.pendingHighlight && (sim2.avgRating >= 6.95 || next.currentHalfMetrics.goals >= 8)) {
      const sameLeague = Object.values(next.clubs).filter((c) => c.leagueId === club.leagueId && c.id !== club.id);
      const opp = sameLeague.length > 0 ? rng.pick(sameLeague) : club;
      const wonMatch = sim2.avgRating >= 6.85;
      const scoreFor = wonMatch ? rng.int(2, 3) : 1;
      const scoreAgainst = wonMatch ? rng.int(0, scoreFor - 1) : 2;
      next.pendingHighlight = makeHighlight({
        competition: `${league.name} 시즌 베스트 매치`,
        homeName: club.name,
        awayName: opp.name,
        homeColor: club.primaryColor,
        awayColor: opp.primaryColor,
        scoreFor,
        scoreAgainst,
        won: wonMatch,
        title: `${next.seasonYear} 시즌 하이라이트 vs ${opp.name}`,
      });
    }

    // 5. Strong clutch season triggers BIG_GAME_MONSTER discovery naturally
    if (next.growthArchetype === 'BIG_GAME_MONSTER' && sim2.avgRating >= 7.5 && next.age >= 19) {
      next.hiddenPotential = Math.min(99, next.hiddenPotential + 1);
      discoverArchetype(next);
    }
  }

  // Only pause for genuine Conditional InkJS Hidden Stories (multi-beat branching narrative, ZERO probability bars!)
  const inkStory = maybeStartInkHiddenStory(next, rng);
  if (inkStory) {
    next.triggeredRareEvents = [...(next.triggeredRareEvents ?? []), inkStory.storyId as RareEventId];
    next.activeInkStory = inkStory;
    next.phase = 'CRISIS_EVENT';
    next.rngState = rng.state;
    next.diagnostics = computeDiagnostics(next);
    return next;
  }

  // Straight to explosive single-screen Season Recap & Offers in ONE click!
  return finalizeSeason(next, rng);
}

export function advanceInkStory(state: CareerState, choiceIndex: number): CareerState {
  const next = structuredClone(state);
  if (!next.activeInkStory) return next;
  const { session } = chooseInkStoryOption(next, choiceIndex);
  next.activeInkStory = session;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function finishInkStory(state: CareerState): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);
  next.activeInkStory = undefined;
  return finalizeSeason(next, rng);
}

export function startSeasonFirstHalf(state: CareerState): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);

  next.half = 1;
  next.objective = goals(next).find((g) => g.kind === next.ambition) ?? goals(next)[0];
  next.publicPromise = false;
  next.streak = 0;
  next.leagueSwing = 0;
  next.cupResult = undefined;
  next.openingReputation = next.reputation;
  next.firstClub = next.contract.clubId;
  next.firstWage = next.contract.wage;
  next.growthLog = [];
  next.marketBoost = 0;
  next.seasonOvrStart = next.ovr;
  next.seasonStatsStart = structuredClone(next.stats);
  next.winterActionUsed = false;
  next.clutchBonusRating = 0;
  next.lastEventMessage = undefined;
  next.pendingDiscoveryBanner = undefined;

  const sim = simulateHalfMetrics(next, rng);

  next.currentHalfApps = sim.apps;
  next.currentHalfStarts = sim.starts;
  next.currentHalfRatingSum = sim.avgRating * sim.apps;
  next.currentHalfMetrics = sim.metrics;
  next.fatigue = clamp(next.fatigue + sim.fatigueGain, 0, 100);
  next.trust = clamp(next.trust + sim.trustDelta, 5, 100);
  if (next.traits.includes('ONE_CLUB_LOYAL') && next.seasonsAtClub >= 3) {
    next.trust = Math.max(55, next.trust);
  }

  closeHalf(next, sim, rng);

  // Generate midseason sports pulse & fan comments right away (no tedious 1st-half routine clutch!)
  const mid = generateMidseasonReactions(next, sim.avgRating, rng);
  next.midseasonHeadline = mid.headline;
  next.midseasonComments = mid.comments;

  next.activeClutchMatch = undefined;
  next.activeCrisis = generateCrisisEvent(next, rng);
  next.phase = 'CRISIS_EVENT';
  next.rngState = rng.state;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function playClutchTurn(state: CareerState, choiceId: string): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);
  const { match, injury } = resolveClutchChoice(next, choiceId, rng);
  next.activeClutchMatch = match;
  if (injury) {
    if (!next.activeInjury || next.activeInjury.weeksOut < injury.weeksOut) next.activeInjury = injury;
    if (injury.severity === 'SEVERE') {
      const arr = statsToArray(next.stats);
      arr[0] = Math.max(25, arr[0] - 2);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
    }
  }
  next.rngState = rng.state;
  return next;
}

export function quickSimClutchMatch(state: CareerState): CareerState {
  let cur = structuredClone(state);
  while (cur.phase === 'CLUTCH_MATCH' && cur.activeClutchMatch && !cur.activeClutchMatch.completed) {
    const m = cur.activeClutchMatch;
    const turn = m.turns[m.currentTurnIndex];
    // Pick balanced/clutch choice automatically for quick sim
    const pick =
      m.scoreFor <= m.scoreAgainst
        ? (turn.choices.find((c) => c.styleTag === 'CLUTCH') ?? turn.choices[0])
        : (turn.choices.find((c) => c.styleTag === 'SAFE') ?? turn.choices[0]);
    cur = playClutchTurn(cur, pick.id);
  }
  return cur;
}

export function finishClutchMatch(state: CareerState): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);
  const match = next.activeClutchMatch!;

  // Apply clutch match results into current season stats & form
  next.currentHalfMetrics.goals += match.goals;
  next.currentHalfMetrics.assists += match.assists;
  if (next.positionGroup === 'DF') next.currentHalfMetrics.tacklesWon += match.keyActions * 2;
  if (next.positionGroup === 'GK') next.currentHalfMetrics.saves += match.keyActions * 2;
  if (next.positionGroup === 'MF') next.currentHalfMetrics.keyPasses += match.keyActions * 2;

  const won = match.scoreFor > match.scoreAgainst;
  if (match.matchRating >= 7.5) next.streak = (next.streak ?? 0) + 1;
  if (!match.isInternational) {
    const cup = next.half === 2 && match.stageLabel.includes('컵 결승');
    if (cup) next.cupResult = won;
    else next.leagueSwing = (next.leagueSwing ?? 0) + Math.sign(match.scoreFor - match.scoreAgainst);
  }
  const ratingBoost = (match.matchRating - 6.6) * 0.24;
  next.clutchBonusRating += ratingBoost;
  next.fatigue = clamp(next.fatigue + Math.round((100 - match.playerStamina) * 0.16), 0, 100);
  next.trust = clamp(
    next.trust + (match.trustDeltaTotal ?? Math.round((match.matchRating - 6.5) * 6)),
    5,
    100
  );
  next.reputation = clamp(
    next.reputation +
      (match.repDeltaTotal ?? 0) +
      (won && match.matchRating >= 7.5 ? 2 : match.matchRating < 6.0 ? -2 : 0),
    10,
    100
  );

  const hadGambleSuccess = match.outcomes.some(
    (o) => o.resultType === 'SUCCESS' && (o.reputationDelta ?? 0) >= 5
  );
  if (match.matchRating >= 7.7 || hadGambleSuccess) next.form = clamp(next.form + 1, -2, 2);
  else if (match.matchRating <= 5.8 || match.sentOff) next.form = clamp(next.form - 1, -2, 2);

  // BIG_GAME_MONSTER hidden archetype awakening on clutch heroics!
  if (next.growthArchetype === 'BIG_GAME_MONSTER' && match.matchRating >= 7.4) {
    next.hiddenPotential = Math.min(99, next.hiddenPotential + 1);
    const statCap = next.age < 24 ? 94 : 99;
    const arr = statsToArray(next.stats);
    arr[next.focusStats[0]] = Math.min(Math.max(statCap, arr[next.focusStats[0]]), arr[next.focusStats[0]] + 2);
    arr[next.focusStats[1]] = Math.min(Math.max(statCap, arr[next.focusStats[1]]), arr[next.focusStats[1]] + 1);
    next.stats = arrayToStats(arr);
    next.ovr = calculateOvr(next.position, next.stats);
    next.peakOvr = Math.max(next.peakOvr, next.ovr);
    discoverArchetype(next);
  }

  // Asian Games Final military exemption check!
  if (match.isAsianGamesFinal) {
    if (won) {
      next.militaryStatus = 'EXEMPT';
      next.trophies.push(`${next.seasonYear} 아시안게임 금메달`);
      next.reputation = clamp(next.reputation + 8, 10, 100);
      next.news.unshift({
        id: `ag_gold_${next.seasonYear}`,
        seasonYear: next.seasonYear,
        phaseLabel: '대표팀',
        source: '대한체육특보',
        headline: `[경축] ${next.name}, 아시안게임 결승 승리(${match.scoreFor}:${match.scoreAgainst})! 병역 특례 확정`,
        tone: 'POSITIVE',
      });
    } else {
      next.news.unshift({
        id: `ag_silver_${next.seasonYear}`,
        seasonYear: next.seasonYear,
        phaseLabel: '대표팀',
        source: '대한체육특보',
        headline: `${next.name}, 아시안게임 결승 석패(${match.scoreFor}:${match.scoreAgainst})… 병역 면제 무산`,
        tone: 'CRITICAL',
      });
    }
  } else {
    next.news.unshift({
      id: `match_${match.id}`,
      seasonYear: next.seasonYear,
      phaseLabel: next.half === 1 ? '전반기' : '후반기',
      source: '매치데이 리포트',
      headline: `${match.stageLabel} vs ${match.opponentName} (${match.scoreFor}:${match.scoreAgainst}) · 평점 ${match.matchRating.toFixed(1)}`,
      tone: match.matchRating >= 7.3 ? 'POSITIVE' : match.matchRating < 6.2 ? 'CRITICAL' : 'NEUTRAL',
    });
  }

  next.activeClutchMatch = undefined;

  // Check if another clutch match is queued (e.g. Asian Games + Continental final)
  if (match.outcomes.some(o=>o.injuryTriggered)) next.pendingClutchQueue=[];
  if (next.pendingClutchQueue.length > 0) {
    next.activeClutchMatch = next.pendingClutchQueue.shift();
    next.phase = 'CLUTCH_MATCH';
    next.rngState = rng.state;
    return next;
  }

  if (next.half === 1) {
    next.phase = next.activeCrisis ? 'CRISIS_EVENT' : 'WINTER_WINDOW';
    if (!next.activeCrisis) {
      next.pendingOffers = generateTransferOffers(next, rng, true);
    }
  } else {
    // Finish full season!
    return finalizeSeason(next, rng);
  }

  next.rngState = rng.state;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function resolveCrisisOption(state: CareerState, optionId: string): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);
  const crisis = next.activeCrisis!;
  const club = next.clubs[next.contract.clubId];
  let summaryMsg = '';

  if (crisis.category === 'RARE') {
    if (optionId === 'rare_mentor_join' && crisis.payload?.targetClubId) {
      const target = next.clubs[crisis.payload.targetClubId];
      if (target) {
        const tLeague = LEAGUES[target.leagueId];
        const newWage = Math.max(
          next.contract.wage,
          Number(((0.7 + Math.max(0, next.ovr - 48) * 0.16) * tLeague.wageMultiplier * 0.38).toFixed(1))
        );
        next.contract = {
          clubId: target.id,
          wage: newWage,
          yearsLeft: 3,
          buyout: Math.round(newWage * 16),
          squadRole: 'STARTER',
        };
        next.seasonsAtClub = 0;
        next.trust = 85;
        next.reputation = clamp(next.reputation + 8, 10, 100);
        summaryMsg = `은사의 부름에 응답해 ${target.name} 전격 합류! (주전 보장 · 신뢰 85)`;
      }
    } else if (optionId === 'rare_mentor_stay') {
      next.trust = clamp(next.trust + 15, 5, 100);
      next.reputation = clamp(next.reputation + 4, 10, 100);
      summaryMsg = '은사에게 감사를 전하고 현재 구단에 남기로 결정했습니다 (신뢰 +15).';
    } else if (optionId === 'rare_goat_push') {
      next.hiddenPotential = Math.min(99, next.hiddenPotential + 2);
      next.form = 2;
      next.reputation = 100;
      next.fatigue = clamp(next.fatigue + 14, 0, 100);
      summaryMsg = '"아직 배고프다!" GOAT 논쟁 속에서 스스로의 한계를 또 한 번 끌어올렸습니다.';
    } else if (optionId === 'rare_goat_legacy') {
      next.trust = 100;
      next.form = Math.max(1, next.form);
      next.reputation = clamp(next.reputation + 10, 10, 100);
      summaryMsg = '겸손한 레전드의 품격에 전 세계 팬들이 찬사를 보냅니다 (신뢰 100).';
    } else if (optionId === 'rare_pk_face') {
      if (next.nationalTeam) next.nationalTeam.pkTrauma = false;
      const arr = statsToArray(next.stats);
      arr[next.focusStats[0]] = Math.min(99, arr[next.focusStats[0]] + 3);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
      next.reputation = clamp(next.reputation + 8, 10, 100);
      next.form = 2;
      next.fatigue = clamp(next.fatigue + 10, 0, 100);
      summaryMsg = '월드컵 PK 악몽을 정면으로 깨부쉈습니다! (집중 스탯 +3 · 명성 +8)';
    } else if (optionId === 'rare_pk_pass') {
      next.trust = clamp(next.trust + 10, 5, 100);
      next.fatigue = clamp(next.fatigue - 10, 0, 100);
      summaryMsg = '동료에게 키커를 양보하며 침착하게 팀을 우선했습니다 (신뢰 +10).';
    } else if (optionId === 'rare_rebirth_switch') {
      const roles = getRolesForPosition(next.position).filter((r) => r.id !== next.roleId);
      if (roles[0]) next.roleId = roles[0].id;
      const arr = statsToArray(next.stats);
      arr[0] = Math.max(30, arr[0] - 1);
      arr[2] = Math.min(99, arr[2] + 4);
      arr[3] = Math.min(99, arr[3] + 3);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
      next.fatigue = clamp(next.fatigue - 15, 0, 100);
      summaryMsg = `부상을 딛고 [${getRoleById(next.roleId).name}] 역할로 대변신! 제2의 전성기가 열립니다.`;
    } else if (optionId === 'rare_rebirth_keep') {
      next.form = clamp(next.form + 1, -2, 2);
      next.fatigue = clamp(next.fatigue + 8, 0, 100);
      summaryMsg = '끝까지 나만의 플레이스타일을 고수하며 그라운드에 섭니다.';
    } else if (optionId === 'rare_home_return' && crisis.payload?.targetClubId) {
      const home = next.clubs[crisis.payload.targetClubId];
      if (home) {
        const hLeague = LEAGUES[home.leagueId];
        const wage = Math.max(1.5, Number((2.5 * hLeague.wageMultiplier * 0.4).toFixed(1)));
        next.contract = {
          clubId: home.id,
          wage,
          yearsLeft: 2,
          buyout: 0,
          squadRole: 'KEY',
        };
        next.seasonsAtClub = 0;
        next.trust = 95;
        next.reputation = clamp(next.reputation + 15, 10, 100);
        summaryMsg = `낭만의 귀환! 친정팀 ${home.name}로 전격 복귀해 팬들이 눈물을 흘립니다!`;
      }
    } else if (optionId === 'rare_home_donate') {
      next.wealth = Math.max(0, Number((next.wealth - 2).toFixed(2)));
      next.reputation = clamp(next.reputation + 7, 10, 100);
      summaryMsg = '친정팀 유스 발전기금 2억을 기부하며 뜨거운 박수를 받았습니다 (명성 +7).';
    } else if (optionId === 'rare_rival_fire') {
      const arr = statsToArray(next.stats);
      arr[next.focusStats[0]] = Math.min(99, arr[next.focusStats[0]] + 2);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
      next.reputation = clamp(next.reputation + 6, 10, 100);
      next.form = clamp(next.form + 1, -2, 2);
      next.fatigue = clamp(next.fatigue + 12, 0, 100);
      summaryMsg = `라이벌 ${next.rival?.name ?? ''}과의 정면 대결에서 투지를 불태웠습니다! (집중 스탯 +2)`;
    } else if (optionId === 'rare_rival_respect') {
      next.trust = clamp(next.trust + 10, 5, 100);
      summaryMsg = '라이벌을 향한 품격 있는 리스펙트에 축구계 전체가 박수를 보냈습니다.';
    } else if (optionId === 'rare_mate_captain') {
      if (crisis.payload?.newManager) club.managerName = crisis.payload.newManager;
      next.trust = 95;
      next.form = clamp(next.form + 1, -2, 2);
      next.reputation = clamp(next.reputation + 5, 10, 100);
      next.fatigue = clamp(next.fatigue + 8, 0, 100);
      summaryMsg = `고교 동창 ${club.managerName} 감독과 15년 만의 재회! 라커룸 주장으로 신뢰 95 확보.`;
    } else if (optionId === 'rare_mate_pro') {
      if (crisis.payload?.newManager) club.managerName = crisis.payload.newManager;
      const arr = statsToArray(next.stats);
      arr[next.focusStats[0]] = Math.min(99, arr[next.focusStats[0]] + 2);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
      next.trust = clamp(next.trust + 8, 5, 100);
      summaryMsg = '사적인 인연을 접고 철저한 프로로 경쟁해 집중 스탯 +2를 끌어올렸습니다.';
    } else if (optionId === 'rare_lastwc_go') {
      next.retirePostponed = true;
      const arr = statsToArray(next.stats);
      for (let i = 0; i < 6; i++) arr[i] = Math.min(99, arr[i] + 2);
      next.stats = arrayToStats(arr);
      next.ovr = calculateOvr(next.position, next.stats);
      next.reputation = clamp(next.reputation + 10, 10, 100);
      next.form = 2;
      next.fatigue = clamp(next.fatigue + 20, 0, 100);
      summaryMsg = '은퇴를 미룬 마지막 월드컵 라스트 댄스! 전 능력치 +2 회춘 투혼!';
    } else {
      next.fatigue = clamp(next.fatigue - 20, 0, 100);
      next.trust = clamp(next.trust + 15, 5, 100);
      summaryMsg = '후배들에게 대표팀 자리를 물려주고 소속팀의 마지막 불꽃에 집중합니다.';
    }
  } else if (crisis.category === 'MANAGER' && crisis.payload?.newTactic && crisis.payload?.newManager) {
    club.tactic = crisis.payload.newTactic;
    club.managerName = crisis.payload.newManager;
    const newCompat = getEffectiveCompatibility(next.roleId, club.tactic, next.traits);
    if (optionId === 'adapt_hard') {
      next.trust = clamp(next.trust + 10, 5, 100);
      next.fatigue = clamp(next.fatigue + 14, 0, 100);
      next.roleTrainingProgress += 1;
      summaryMsg = `새 감독 ${club.managerName} 체제에 빠르게 적응하려 애썼습니다 (신뢰도 +10, 피로 +14).`;
    } else if (optionId === 'stay_own_way') {
      next.form = clamp(next.form + 1, -2, 2);
      if (newCompat === 'C' || newCompat === 'D') {
        next.trust = clamp(next.trust - 12, 5, 100);
        summaryMsg = `전술 충돌로 ${club.managerName} 감독과 마찰이 생겼습니다 (신뢰도 -12).`;
      } else {
        summaryMsg = `자신의 플레이를 지켜내며 폼을 끌어올렸습니다.`;
      }
    } else {
      next.marketBoost = 2;
      next.reputation = clamp(next.reputation + 2, 10, 100);
      if (rng.chance(0.45)) {
        next.trust = clamp(next.trust - 8, 5, 100);
        summaryMsg = '이적 물밑 작업이 언론에 유출되며 구단과 냉기류가 흘렀습니다.';
      } else {
        summaryMsg = '에이전트가 조용히 겨울·여름 시장을 탐색하기 시작했습니다.';
      }
    }
  } else if (crisis.category === 'MENTOR' && crisis.payload?.traitOffer) {
    if (optionId === 'accept_trait' && next.traits.length < 3) {
      next.traits.push(crisis.payload.traitOffer);
      next.fatigue = clamp(next.fatigue + 10, 0, 100);
      summaryMsg = `특성 [${TRAITS[crisis.payload.traitOffer].name}]을(를) 영구 각인했습니다!`;
    } else {
      const arr = statsToArray(next.stats);
      arr[next.focusStats[0]] += 1;
      arr[next.focusStats[1]] += 1;
      next.stats = arrayToStats(arr.map((v,i)=>next.age<24 ? Math.min(v,Math.max(94,statsToArray(next.stats)[i])) : v));
      next.ovr = calculateOvr(next.position, next.stats);
      next.peakOvr = Math.max(next.peakOvr, next.ovr);
      summaryMsg = '기본기 집중 훈련으로 집중 육성 2개 스탯을 1씩 훈련했습니다.';
    }
  } else if (crisis.category === 'FINANCE') {
    if (optionId === 'accept_cut') {
      next.contract.wage = Math.max(0.5, Number((next.contract.wage * 0.8).toFixed(1)));
      next.trust = clamp(next.trust + 18, 5, 100);
      next.reputation = clamp(next.reputation + 6, 10, 100);
      summaryMsg = `연봉 20% 삭감을 수용해 팬과 구단의 절대적 지지를 얻었습니다 (신뢰도 +18).`;
    } else {
      next.trust = clamp(next.trust - 16, 5, 100);
      next.contract.buyout = Math.max(1, Math.round(next.contract.buyout * 0.55));
      summaryMsg = '연봉을 지켰지만 구단이 매각을 고려하며 바이아웃 문턱이 낮아졌습니다.';
    }
  } else if (crisis.category === 'INJURY') {
    if (optionId === 'painkiller') {
      next.trust = clamp(next.trust + 12, 5, 100);
      next.fatigue = clamp(next.fatigue + 18, 0, 100);
      next.reputation = clamp(next.reputation + 3, 10, 100);
      summaryMsg = '진통제 투혼으로 팬들의 박수를 받았지만 몸 상태가 한계에 다다랐습니다.';
    } else {
      next.fatigue = clamp(next.fatigue - 22, 0, 100);
      next.trust = clamp(next.trust - 6, 5, 100);
      summaryMsg = '2주 완전 휴식으로 부상 위기를 넘겼습니다 (피로 -22).';
    }
  } else {
    // MEDIA
    if (optionId === 'confident_quote') {
      next.publicPromise = true;
      next.form = clamp(next.form + 1, -2, 2);
      next.reputation = clamp(next.reputation + 5, 10, 100);
      summaryMsg = '강한 자신감을 드러내며 미디어의 중심에 섰습니다 (폼 +1, 명성 +5).';
    } else if (optionId === 'humble_team') {
      next.trust = clamp(next.trust + 9, 5, 100);
      summaryMsg = '팀을 앞세운 인터뷰에 감독이 크게 만족했습니다 (신뢰도 +9).';
    } else {
      const arr = statsToArray(next.stats);
      arr[next.focusStats[0]] += 1;
      arr[next.focusStats[1]] += 1;
      next.stats = arrayToStats(arr.map((v,i)=>next.age<24 ? Math.min(v,Math.max(94,statsToArray(next.stats)[i])) : v));
      next.ovr = calculateOvr(next.position, next.stats);
      next.form = Math.max(0, next.form);
      next.reputation = clamp(next.reputation - 2, 10, 100);
      summaryMsg = '외부 소음을 끊고 훈련에 매진해 슬럼프를 털어냈습니다.';
    }
  }

  next.peakOvr = Math.max(next.peakOvr, next.ovr);
  next.lastEventMessage = summaryMsg;
  next.news.unshift({
    id: `ev_${crisis.id}`,
    seasonYear: next.seasonYear,
    phaseLabel: crisis.category === 'RARE' ? '히든 이벤트' : next.half === 2 ? '시즌 전환점' : '전반기',
    source: crisis.category === 'RARE' ? '커리어 특보' : '라커룸 브리핑',
    headline: summaryMsg,
    tone: crisis.category === 'RARE' ? 'POSITIVE' : 'NEUTRAL',
  });

  next.activeCrisis = undefined;
  if (next.half === 2) {
    // Came from 1-button playFullSeason → go directly to Season Recap!
    return finalizeSeason(next, rng);
  }
  next.pendingOffers = generateTransferOffers(next, rng, true);
  next.phase = 'WINTER_WINDOW';
  next.rngState = rng.state;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function handleWinterDecision(
  state: CareerState,
  action: 'PROCEED' | 'MEDICAL_CAMP' | 'AGENT_LEAK' | 'STRIKE'
): CareerState {
  const next = structuredClone(state);
  const rng = new SeededRng(next.rngState);
  if (action !== 'PROCEED' && (next.winterActionUsed || (action === 'MEDICAL_CAMP' && next.wealth < .5))) return next;

  if (action === 'MEDICAL_CAMP') {
    next.fatigue = clamp(next.fatigue - 24, 0, 100);
    if (next.activeInjury) {
      next.activeInjury.weeksOut -= 4;
      if(next.activeInjury.weeksOut<=0) next.activeInjury=undefined;
    }
    next.wealth = Number((next.wealth - 0.5).toFixed(2));
    next.lastEventMessage = '겨울 집중 재활 캠프로 피로를 대폭 회복했습니다 (피로 -24, 비용 0.5억).';
  } else if (action === 'AGENT_LEAK') {
    next.trust = clamp(next.trust - 14, 5, 100);
    next.contract.buyout = Math.max(1, Math.round(next.contract.buyout * 0.72));
    next.lastEventMessage = '에이전트가 언론에 이적 의사를 흘렸습니다. 구단 신뢰는 떨어졌지만 여름 이적 문턱이 낮아졌습니다.';
    next.winterActionUsed = true;
    next.pendingOffers = generateTransferOffers(next, rng, true);
    next.rngState = rng.state;
    next.diagnostics = computeDiagnostics(next);
    return next;
  } else if (action === 'STRIKE') {
    next.winterActionUsed = true;
    if (rng.chance(0.5)) {
      next.trust = 15;
      next.contract.buyout = 1;
      next.reputation = clamp(next.reputation - 8, 10, 100);
      next.lastEventMessage = '훈련 불참(태업) 강수 성공! 구단이 즉시 매각 리스트에 올렸습니다 (명성 -8).';
    } else {
      next.trust = 10;
      next.form = -2;
      next.reputation = clamp(next.reputation - 14, 10, 100);
      next.contract.squadRole = 'BENCH';
      next.lastEventMessage = '태업 역풍! 구단이 강경 징계로 2군행·벤치 강등 조치를 내렸습니다.';
    }
    next.pendingOffers = generateTransferOffers(next, rng, true);
    next.rngState = rng.state;
    next.diagnostics = computeDiagnostics(next);
    return next;
  }

  // Advance to Second Half!
  return runSecondHalf(next, rng);
}

function runSecondHalf(state: CareerState, rng: SeededRng): CareerState {
  const next = structuredClone(state);
  next.half = 2;

  const club = next.clubs[next.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const sim = simulateHalfMetrics(next, rng);

  // Merge second-half stats into season totals
  next.currentHalfApps += sim.apps;
  next.currentHalfStarts += sim.starts;
  next.currentHalfRatingSum += sim.avgRating * sim.apps;

  const m = next.currentHalfMetrics;
  const weighted = (prev:number,cur:number) => Math.round((prev*(next.currentHalfApps-sim.apps)+cur*sim.apps)/Math.max(1,next.currentHalfApps));
  m.goals += sim.metrics.goals;
  m.assists += sim.metrics.assists;
  m.xgDelta = Number((m.xgDelta + sim.metrics.xgDelta).toFixed(1));
  m.keyPasses += sim.metrics.keyPasses;
  m.passAcc = weighted(m.passAcc,sim.metrics.passAcc);
  m.tacklesWon += sim.metrics.tacklesWon;
  m.cleanSheets += sim.metrics.cleanSheets;
  m.aerialWinPct = weighted(m.aerialWinPct,sim.metrics.aerialWinPct);
  m.saves += sim.metrics.saves;
  m.savePct = weighted(m.savePct,sim.metrics.savePct);
  m.xgaPrevented = Number((m.xgaPrevented + sim.metrics.xgaPrevented).toFixed(1));

  next.fatigue = clamp(next.fatigue + sim.fatigueGain, 0, 100);
  next.trust = clamp(next.trust + sim.trustDelta, 5, 100);
  closeHalf(next,sim,rng);

  if(next.publicPromise && sim.avgRating<6.5) {
    next.trust=clamp(next.trust-10,5,100);
    next.growthLog?.push('인터뷰 후 후반기 평점 6.5 미달로 신뢰 −10');
  }
  // Queue Second-Half Clutch Big Matches
  const queue = [];

  // 1. Continental Cup or League Decider
  const reachedFinal = club.continentalCup !== 'NONE' && rng.chance(clamp(.19+(sim.avgRating-6.7)*.17+(club.avgOvr-76)*.008,.06,.56));
  if (reachedFinal) {
    const cupName =
      club.continentalCup === 'CHAMPIONS'
        ? '유러피언 챔피언스 컵'
        : club.continentalCup === 'EUROPA'
          ? '유로파 챌린지 컵'
          : '아시안 챔피언스 컵';
    const topClubs = Object.values(next.clubs).filter(
      (c) => c.continentalCup === club.continentalCup && c.id !== club.id
    );
    const opp = topClubs.length > 0 ? rng.pick(topClubs) : club;
    queue.push(
      createClutchMatch(next, rng, {
        competition: cupName,
        stageLabel: `${cupName} 결승`,
        opponentName: opp.name,
        opponentShort: opp.shortName,
        opponentColor: opp.primaryColor,
        opponentStrength: opp.avgOvr + 2,
      })
    );
  } else {
    const sameLeague = Object.values(next.clubs).filter(
      (c) => c.leagueId === club.leagueId && c.id !== club.id
    );
    const opp = sameLeague.length > 0 ? rng.pick(sameLeague) : club;
    queue.push(
      createClutchMatch(next, rng, {
        competition: league.name,
        stageLabel: '리그 최종전',
        opponentName: opp.name,
        opponentShort: opp.shortName,
        opponentColor: opp.primaryColor,
        opponentStrength: opp.avgOvr,
      })
    );
  }

  // 2. Korean Asian Games Final (every 4 years or at age 22/24 if military pending & OVR >= 64)
  if (
    next.nationality === 'KR' &&
    next.militaryStatus === 'PENDING' &&
    (next.age === 22 || next.age === 25) &&
    next.ovr >= 62
  ) {
    queue.push(
      createClutchMatch(next, rng, {
        competition: '아시안게임 남자축구',
        stageLabel: '아시안게임 결승전 (승리 시 병역 특례!)',
        opponentName: '일본 U23 대표팀',
        opponentShort: 'JPN',
        opponentColor: '#1B3E80',
        opponentStrength: 74,
        isInternational: true,
        isAsianGamesFinal: true,
      })
    );
  }

  if (!sim.apps || sim.injuryMsg) return finalizeSeason(next,rng);
  next.activeClutchMatch = queue.shift();
  next.pendingClutchQueue = queue;
  next.phase = 'CLUTCH_MATCH';
  next.rngState = rng.state;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

function finalizeSeason(state: CareerState, rng: SeededRng): CareerState {
  const next = structuredClone(state);
  const club = next.clubs[next.contract.clubId];
  const league = LEAGUES[club.leagueId];

  const totalApps = next.currentHalfApps;
  const rawAvg = next.currentHalfRatingSum / Math.max(1,totalApps) + next.clutchBonusRating * 0.5;
  const avgRating = totalApps ? clamp(Number(rawAvg.toFixed(2)), 5.3, 9.5) : 0;

  // League finish simulation
  const leagueClubs = Object.values(next.clubs)
    .filter((c) => c.leagueId === club.leagueId)
    .sort((a, b) => b.avgOvr - a.avgOvr);
  const leagueTeams = Math.max(12, leagueClubs.length * 3);
  const expectedRank = Math.max(1, leagueClubs.findIndex((c) => c.id === club.id) * 2 + 1);
  const playerImpact = (avgRating - 6.8) * 2.2;
  const leagueFinish = clamp(Math.round(expectedRank - playerImpact - (next.leagueSwing??0) + rng.int(-2, 3)), 1, leagueTeams);

  const seasonTrophies: string[] = [];
  const seasonAwards: string[] = [];

  if (leagueFinish === 1) {
    const tName = `${next.seasonYear} ${league.name} 우승`;
    seasonTrophies.push(tName);
    next.trophies.push(tName);
  }

  if (next.cupResult) {
    const title = { CHAMPIONS:'유러피언 챔피언스 컵',EUROPA:'유로파 챌린지 컵',ASIAN:'아시안 챔피언스 컵',NONE:'' }[club.continentalCup];
    const trophy = `${next.seasonYear} ${title} 우승`;
    next.trophies.push(trophy);
    seasonTrophies.push(trophy);
  }

  // Position-fair awards!
  const m = next.currentHalfMetrics;
  if (totalApps>=12 && next.positionGroup === 'FW' && m.goals >= (league.tier === 1 ? 22 : 18)) {
    seasonAwards.push(`${league.name} 득점왕 (${m.goals}골)`);
  }
  if (totalApps>=12 && next.positionGroup === 'MF' && (m.assists >= 12 || avgRating >= 7.75)) {
    seasonAwards.push(`${league.name} 올해의 플레이메이커`);
  }
  if (totalApps>=12 && next.positionGroup === 'DF' && (m.cleanSheets >= 13 || avgRating >= 7.65)) {
    seasonAwards.push(`${league.name} 올해의 수비수`);
  }
  if (totalApps>=12 && next.positionGroup === 'GK' && (m.savePct >= 78 || m.cleanSheets >= 15)) {
    seasonAwards.push(`야신 골든글러브 (${league.name})`);
  }

  // Ballon d'Or (Normalized across ALL 4 position groups!)
  const prVoteBonus = next.staff.pr * 0.16 + (next.traits.includes('MEDIA_DARLING') ? 0.2 : 0);
  const trophyBonus =
    seasonTrophies.some((t) => t.includes('챔피언스')) ? 0.65 : seasonTrophies.length > 0 ? 0.28 : 0;
  const ballonScore =
    (league.tier === 1 ? 1.0 : 0) *
    (avgRating + (next.ovr - 85) * 0.08 + trophyBonus + prVoteBonus);
  if (league.tier === 1 && next.ovr >= 86 && ballonScore >= 8.85 && rng.chance(0.55)) {
    seasonAwards.push('🏆 발롱도르 수상');
  }

  for (const a of seasonAwards) {
    next.awards.push(`${next.seasonYear} ${a}`);
  }

  const reviewData = review(next,avgRating,leagueFinish);
  const ledger = budget(next,next.staff,true);
  next.wealth = ledger.balance;
  const report = {...reviewData, ledger};

  // Save season record
  const highlight =
    next.activeInjury ? `${next.activeInjury.name} 발생. 시즌 종료 시점에 회복까지 ${next.activeInjury.weeksOut}주 남았습니다.` : seasonAwards.length > 0
      ? seasonAwards[0]
      : seasonTrophies.length > 0
        ? seasonTrophies[0]
        : avgRating >= 7.5
          ? '팀의 에이스로 맹활약'
          : avgRating < 6.4
            ? '부진과 압박에 시달린 힘겨운 시즌'
            : '안정적인 시즌 완주';

  const startArr = statsToArray(next.seasonStatsStart ?? next.stats);
  const endArr = statsToArray(next.stats);
  const statsDelta: [number, number, number, number, number, number] = [
    endArr[0] - startArr[0],
    endArr[1] - startArr[1],
    endArr[2] - startArr[2],
    endArr[3] - startArr[3],
    endArr[4] - startArr[4],
    endArr[5] - startArr[5],
  ];

  const worldUpdate = advanceLivingWorld(next, rng, avgRating);
  const prevMarketValue = next.marketValue ?? 0;
  const newMarketValue = calculateMarketValue(next);
  next.marketValue = newMarketValue;
  const marketValueDelta = newMarketValue - prevMarketValue;

  const record: SeasonRecord = {
    report,
    seasonYear: next.seasonYear,
    age: next.age,
    clubId: club.id,
    clubName: next.firstClub && next.firstClub !== club.id ? next.clubs[next.firstClub].name+" → "+club.name : club.name,
    leagueName: league.name,
    ovrStart: next.seasonOvrStart,
    ovrEnd: next.ovr,
    rivalOvr: next.rival?.ovr,
    apps: totalApps,
    starts: next.currentHalfStarts,
    avgRating,
    leagueFinish,
    leagueTeams,
    trophies: seasonTrophies,
    awards: seasonAwards,
    metrics: structuredClone(m),
    highlight,
    statsDelta,
    marketValue: newMarketValue,
    marketValueDelta,
    rivalSummary: worldUpdate.rivalSummary,
    nationalNote: worldUpdate.nationalNote,
    discoveryBanner: next.pendingDiscoveryBanner,
    matchHighlight: next.pendingHighlight,
  };
  next.pendingDiscoveryBanner = undefined;
  next.pendingHighlight = undefined;
  const seasonReaction = generateSeasonReactions(next, record, statsDelta, rng);
  record.headline = seasonReaction.headline;
  record.fanComments = seasonReaction.comments;
  next.news.unshift({
    id: `season_hl_${next.seasonYear}`,
    seasonYear: next.seasonYear,
    phaseLabel: '시즌 결산',
    source: '스포츠 1면',
    headline: seasonReaction.headline,
    tone: avgRating >= 7.2 || seasonTrophies.length > 0 ? 'POSITIVE' : avgRating < 6.4 ? 'CRITICAL' : 'NEUTRAL',
  });
  next.history.push(record);
  const milestone=identity(next,report.goal.kind);
  if(milestone.count===3 && report.value>=report.goal.target) {
    report.standing += ` ${milestone.name} 획득! ${milestone.bonus}`;
    next.news.unshift({id:'identity_'+report.goal.kind,seasonYear:next.seasonYear,phaseLabel:'시즌 결산',
      source:'커리어 기록',headline:`${milestone.name} 획득! 앞으로 ${milestone.bonus}`,tone:'POSITIVE'});
  }

  // Off-season progression: age, contract, loan return, fatigue recovery
  next.age += 1;
  next.seasonYear += 1;
  next.seasonsAtClub += 1;
  next.contract.yearsLeft = Math.max(0, next.contract.yearsLeft - 1);
  // High school graduation: at age 18+, player MUST move into pro football!
  if (league.tier === 5 && next.age >= 18) {
    next.contract.yearsLeft = 0;
  }
  next.fatigue = clamp(next.fatigue - (32 + next.staff.medical * 6), 5, 100);
  if(next.activeInjury) {
    next.activeInjury.weeksOut -= 6;
    if(next.activeInjury.weeksOut<=0) next.activeInjury=undefined;
  }
  next.ambition = undefined;
  next.objective = undefined;
  // Return from loan
  if (next.contract.isLoan && next.contract.parentClubId) {
    const parentId = next.contract.parentClubId;
    if(next.previousContract) {
      next.contract = {...next.previousContract,yearsLeft:Math.max(0,next.previousContract.yearsLeft-1)};
      next.trust = next.previousTrust ?? 50;
      next.previousContract=undefined;
    }
    next.contract.clubId = parentId;
    next.contract.isLoan = false;
    next.contract.parentClubId = undefined;
    next.seasonsAtClub = (next.previousTenure??0)+1;
  }

  // Korean Military Enlistment Check at age 27!
  if (next.nationality === 'KR' && next.militaryStatus === 'PENDING' && next.age >= 27) {
    next.militaryStatus = 'SERVED';
    next.activeInjury=undefined;
    next.seasonsAtClub=0;
    next.age += 2;
    next.seasonYear += 2;
    const arr = statsToArray(next.stats);
    for (let i = 0; i < 6; i++) arr[i] = Math.max(35, arr[i] - 3);
    next.stats = arrayToStats(arr);
    next.ovr = calculateOvr(next.position, next.stats);
    next.contract.clubId = 'kr_incheon_h';
    next.contract.yearsLeft = 1;
    next.contract.wage = 1.8;
    next.contract.squadRole = 'STARTER';
    next.news.unshift({
      id: `mil_${next.seasonYear}`,
      seasonYear: next.seasonYear,
      phaseLabel: '병역',
      source: '스포츠 데스크',
      headline: `병역 미해결로 만 27세 입대! 2시즌 해외 커리어 공백 후 복귀 (전체 능력치 -3)`,
      tone: 'CRITICAL',
    });
  }

  // Scenario Progress Check
  if (next.scenario && next.scenario.status === 'IN_PROGRESS') {
    const scId = next.scenario.scenarioId;
    const curLeague = LEAGUES[next.clubs[next.contract.clubId].leagueId];
    const leagueTitles = next.history.filter(h=>h.leagueFinish===1).length;

    if (
      (scId === 'MIRACLE_4TH' && curLeague.tier === 1 && (next.contract.squadRole === 'KEY' || next.contract.squadRole === 'STARTER')) ||
      (scId === 'GLASS_GENIUS' && (next.ovr >= 88 || next.trophies.some((t) => t.includes('유러피언 챔피언스')))) ||
      (scId === 'TACTICAL_MISFIT' && avgRating >= 7.4 && (next.contract.squadRole === 'KEY' || next.contract.squadRole === 'STARTER')) ||
      (scId === 'ONE_CLUB_LEGEND' && next.ovr >= 84 && leagueTitles >= 2) ||
      (scId === 'MILITARY_TIMEATTACK' && next.militaryStatus === 'EXEMPT' && curLeague.tier === 1)
    ) {
      next.scenario.status = 'COMPLETED';
      next.news.unshift({
        id: `sc_win_${next.seasonYear}`,
        seasonYear: next.seasonYear,
        phaseLabel: '시나리오',
        source: '챌린지 본부',
        headline: `🎉 시나리오 [${next.scenario.title}] 목표 달성 성공!`,
        tone: 'POSITIVE',
      });
    } else if (next.seasonYear > next.scenario.deadlineSeason) {
      next.scenario.status = 'FAILED';
      next.scenario.failureReason = '제한 시즌 내에 목표를 달성하지 못했습니다.';
      next.news.unshift({
        id: `sc_fail_${next.seasonYear}`,
        seasonYear: next.seasonYear,
        phaseLabel: '시나리오',
        source: '챌린지 본부',
        headline: `시나리오 [${next.scenario.title}] 기한 만료 실패`,
        tone: 'CRITICAL',
      });
    }
  }

  // Forced retirement (age 38, or 40 if One Last World Cup triggered!)
  const retireAge = next.retirePostponed ? 40 : 38;
  if (next.age >= retireAge) {
    next.rngState = rng.state;
    return retirePlayer(next);
  }

  next.pendingOffers = generateTransferOffers(next, rng, false);
  next.phase = 'SUMMER_WINDOW';
  next.rngState = rng.state;
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function openNegotiationForOffer(
  state: CareerState,
  offer: TransferOffer,
  isRenewal: boolean
): CareerState {
  const next = structuredClone(state);
  if (offer.blockedByClub) return next;
  next.activeNegotiation = startNegotiation(next, offer, isRenewal);
  next.phase = 'NEGOTIATION';
  return next;
}

export function acceptOfferImmediately(state: CareerState, offer: TransferOffer): CareerState {
  if (offer.blockedByClub) return state;
  const opened = openNegotiationForOffer(state, offer, false);
  const agreed = advanceNegotiation(
    opened,
    offer.baseWage,
    offer.years,
    offer.buyout,
    offer.squadRole
  );
  return completeNegotiation(agreed);
}

export function openRenewalNegotiation(state: CareerState): CareerState {
  const next = structuredClone(state);
  const club = next.clubs[next.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const gap = next.ovr - club.avgOvr;
  const squadRole: SquadRole = gap >= 3 ? 'KEY' : gap >= -1 ? 'STARTER' : 'ROTATION';
  const baseWage = Number(
    Math.max(
      0.5,
      next.contract.wage * 0.9,
      (0.7 + Math.max(0, next.ovr - 48) * 0.17) * league.wageMultiplier * 0.36
    ).toFixed(1)
  );
  const offer: TransferOffer = {
    id: `renew_${next.seasonYear}`,
    clubId: club.id,
    isLoan: false,
    baseWage,
    years: 3,
    buyout: Math.round(baseWage * 16),
    squadRole,
    transferFee: 0,
    blockedByClub: false,
    compatGrade: getEffectiveCompatibility(next.roleId, club.tactic, next.traits),
  };
  return openNegotiationForOffer(next, offer, true);
}

export function advanceNegotiation(
  state: CareerState,
  askedWage: number,
  askedYears: number,
  askedBuyout: number,
  askedRole: SquadRole
): CareerState {
  const next = structuredClone(state);
  next.activeNegotiation = submitNegotiationRound(
    next,
    askedWage,
    askedYears,
    askedBuyout,
    askedRole
  );
  return next;
}

export function completeNegotiation(state: CareerState): CareerState {
  const next = structuredClone(state);
  const neg = next.activeNegotiation!;
  const prevClubId = next.contract.clubId;
  const wasWinter = next.half === 1;

  if (neg.status === 'ACCEPTED') {
    const newClub = next.clubs[neg.offer.clubId];
    const newLeague = LEAGUES[newClub.leagueId];
    if (!neg.isRenewal) {
      next.adaptation = newClub.leagueId === next.clubs[prevClubId].leagueId ? 0.08 : 0.23;
      if (!next.firstProClubId && newLeague.tier <= 4) {
        next.firstProClubId = newClub.id;
      }
    }
    if (neg.offer.isLoan) {
      next.previousContract = {...next.contract};
      next.previousTenure = next.seasonsAtClub;
      next.previousTrust = next.trust;
      next.trust=55;
      next.seasonsAtClub=0;
      next.contract = {
        clubId: neg.offer.clubId,
        wage: neg.askedWage,
        yearsLeft: 1,
        buyout: 0,
        squadRole: neg.askedRole,
        isLoan: true,
        parentClubId: prevClubId,
      };
    } else {
      next.contract = {
        clubId: neg.offer.clubId,
        wage: neg.askedWage,
        yearsLeft: neg.askedYears + (wasWinter?1:0),
        buyout: neg.askedBuyout,
        squadRole: neg.askedRole,
      };
      if (!neg.isRenewal) {
        next.seasonsAtClub = 0;
        next.trust = neg.offer.isMentorCall ? 80 : 58;
      } else {
        next.trust = clamp(next.trust + 8, 5, 100);
      }
    }
    next.marketValue = calculateMarketValue(next);

    next.news.unshift({
      id: `sign_${next.seasonYear}_${newClub.id}_${next.half}`,
      seasonYear: next.seasonYear,
      phaseLabel: wasWinter ? '겨울 이적' : '여름 이적',
      source: '트랜스퍼 와이어',
      headline: neg.isRenewal
        ? `${next.name}, ${newClub.name}와 재계약 체결 (연봉 ${neg.askedWage}억 · ${neg.askedYears}년)`
        : `${next.name}, ${newClub.name} ${neg.offer.isLoan ? '임대' : '이적'} 확정 (연봉 ${neg.askedWage}억 · 구단 지불액 ${neg.offer.transferFee}억)`,
      tone: 'POSITIVE',
    });

    next.activeNegotiation = undefined;
    next.pendingOffers = [];

    if (wasWinter) {
      const rng = new SeededRng(next.rngState);
      return runSecondHalf(next, rng);
    }
    next.phase = 'PRESEASON';
    next.diagnostics = computeDiagnostics(next);
    return next;
  }

  // Walked away or cancelled: remove failed offer from list and return to window
  next.pendingOffers = next.pendingOffers.filter((o) => o.id !== neg.offer.id);
  next.activeNegotiation = undefined;
  next.phase = wasWinter ? 'WINTER_WINDOW' : 'SUMMER_WINDOW';
  return next;
}

export function stayAtCurrentClubSummer(state: CareerState): CareerState {
  const next = structuredClone(state);
  const club = next.clubs[next.contract.clubId];
  const league = LEAGUES[club.leagueId];
  if (next.contract.yearsLeft <= 0) {
    if (league.tier === 5) {
      // High school graduates must pick a pro offer
      return next;
    }
    // Must sign renewal or accept an offer; auto-open renewal if FA
    return openRenewalNegotiation(next);
  }
  next.pendingOffers = [];
  next.phase = 'PRESEASON';
  next.diagnostics = computeDiagnostics(next);
  return next;
}

export function retirePlayer(state: CareerState): CareerState {
  const next = structuredClone(state);
  const totalApps = next.history.reduce((s, r) => s + r.apps, 0);
  const totalGoals = next.history.reduce((s, r) => s + r.metrics.goals, 0);
  const totalAssists = next.history.reduce((s, r) => s + r.metrics.assists, 0);
  const totalCleanSheets = next.history.reduce((s, r) => s + r.metrics.cleanSheets, 0);
  const ballonDors = next.awards.filter((a) => a.includes('발롱도르')).length;
  const clubsPlayed = Array.from(new Set(next.history.flatMap(h=>h.clubName.split(' → '))));

  const diffMult = next.difficulty === 'HARDCORE' ? 1.45 : next.difficulty === 'WORLD_CLASS' ? 1.15 : 1.0;
  const rawScore =
    next.peakOvr * 14 +
    ballonDors * 1200 +
    next.awards.length * 260 +
    next.trophies.length * 320 +
    totalApps * 2.2 +
    (next.positionGroup === 'FW'
      ? totalGoals * 7 + totalAssists * 5
      : next.positionGroup === 'MF'
        ? totalGoals * 8 + totalAssists * 9
        : totalCleanSheets * 16) +
    (next.scenario?.status === 'COMPLETED' ? 900 : 0);
  const careerScore = Math.round(rawScore * diffMult);

  let grade: CareerSummary['grade'] = 'D';
  if (careerScore >= 9700 || ballonDors >= 2) grade = 'S+';
  else if (careerScore >= 7400 || ballonDors >= 1) grade = 'S';
  else if (careerScore >= 5700) grade = 'A+';
  else if (careerScore >= 4250) grade = 'A';
  else if (careerScore >= 2900) grade = 'B';
  else if (careerScore >= 1550) grade = 'C';

  const nicknames: string[] = (['TEAM','SCOUT','CRAFT'] as const).map(k=>identity(next,k)).filter(m=>m.earned).map(m=>m.name);
  if (ballonDors >= 1) nicknames.push('시대의 아이콘');
  if (clubsPlayed.length === 1 && next.history.length >= 6) nicknames.push('강철의 원클럽맨');
  if (clubsPlayed.length >= 5) nicknames.push('유럽의 저니맨');
  if (next.traits.includes('GLASS_GENIUS')) nicknames.push('비운의 유리몸 천재');
  if (next.traits.includes('BIG_GAME_HUNTER')) nicknames.push('결승전의 지배자');
  if (next.positionGroup === 'DF' && totalCleanSheets >= 60) nicknames.push('통곡의 벽');
  if (next.positionGroup === 'GK' && next.awards.some((a) => a.includes('야신'))) nicknames.push('거미손 수호신');
  if (next.militaryStatus === 'EXEMPT') nicknames.push('아시안게임 영웅');
  if (nicknames.length === 0) nicknames.push(next.peakOvr >= 82 ? '유럽파 베테랑' : '그라운드의 투사');

  const headline =
    grade === 'S+' || grade === 'S'
      ? `축구사에 영원히 새겨질 전설, ${next.name} 은퇴 선언`
      : grade === 'A+' || grade === 'A'
        ? `한 시대를 풍미한 정상급 스타 ${next.name}, 정든 그라운드를 떠나다`
        : `치열했던 ${next.history.length}시즌의 여정, ${next.name} 축구화를 벗다`;

  const shareCode = `PF-${next.position}-${grade}-${careerScore}-${next.seedLabel.replace(/\s+/g, '')}`;

  next.summary = {
    grade,
    careerScore,
    nicknames: nicknames.slice(0, 3),
    headline,
    totalApps,
    totalGoals,
    totalAssists,
    totalCleanSheets,
    totalTrophies: next.trophies.length,
    ballonDors,
    majorAwards: next.awards.length,
    peakOvr: next.peakOvr,
    clubsPlayed: clubsPlayed.length > 0 ? clubsPlayed : [next.clubs[next.contract.clubId].name],
    shareCode,
  };
  next.phase = 'RETIRED';
  return next;
}
