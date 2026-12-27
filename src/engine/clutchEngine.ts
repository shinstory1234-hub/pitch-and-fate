import { setup, judge, defending, type Attempt } from './duel';
import { competition, identity } from './strategy';
import { SeededRng } from './prng';
import {
  CareerState,
  ClutchChoice,
  ClutchMatch,
  ClutchTurn,
  ClutchTurnOutcome,
  InjuryState,
  MatchPitchDot,
} from './types';
import { getStatLabels, statsToArray } from './worldData';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function makePitchDots(
  group: CareerState['positionGroup'],
  turnNumber: number
): MatchPitchDot[] {
  if (group === 'GK') {
    const scenarios: MatchPitchDot[][] = [
      [
        { id: 'p', x: 10, y: 50, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 24, y: 44, kind: 'BALL' },
        { id: 'e1', x: 26, y: 42, kind: 'ENEMY', label: 'ST' },
        { id: 'e2', x: 34, y: 66, kind: 'ENEMY', label: 'RW' },
        { id: 'a1', x: 29, y: 52, kind: 'ALLY', label: 'CB' },
        { id: 'a2', x: 32, y: 34, kind: 'ALLY', label: 'CB' },
      ],
      [
        { id: 'p', x: 8, y: 50, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 20, y: 50, kind: 'BALL' },
        { id: 'e1', x: 22, y: 50, kind: 'ENEMY', label: 'PK' },
        { id: 'a1', x: 35, y: 42, kind: 'ALLY', label: 'CB' },
        { id: 'a2', x: 35, y: 58, kind: 'ALLY', label: 'CM' },
      ],
    ];
    return scenarios[(turnNumber - 1) % scenarios.length];
  }

  if (group === 'DF') {
    const scenarios: MatchPitchDot[][] = [
      [
        { id: 'p', x: 30, y: 52, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 38, y: 48, kind: 'BALL' },
        { id: 'e1', x: 40, y: 47, kind: 'ENEMY', label: 'ST' },
        { id: 'e2', x: 46, y: 24, kind: 'ENEMY', label: 'LW' },
        { id: 'a1', x: 26, y: 36, kind: 'ALLY', label: 'CB' },
        { id: 'a2', x: 48, y: 64, kind: 'ALLY', label: 'CM' },
      ],
      [
        { id: 'p', x: 82, y: 46, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 93, y: 12, kind: 'BALL' },
        { id: 'e1', x: 85, y: 49, kind: 'ENEMY', label: 'CB' },
        { id: 'e2', x: 92, y: 50, kind: 'ENEMY', label: 'GK' },
        { id: 'a1', x: 92, y: 14, kind: 'ALLY', label: 'CK' },
        { id: 'a2', x: 78, y: 58, kind: 'ALLY', label: 'ST' },
      ],
    ];
    return scenarios[(turnNumber - 1) % scenarios.length];
  }

  if (group === 'MF') {
    const scenarios: MatchPitchDot[][] = [
      [
        { id: 'p', x: 60, y: 48, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 63, y: 48, kind: 'BALL' },
        { id: 'e1', x: 69, y: 44, kind: 'ENEMY', label: 'CDM' },
        { id: 'e2', x: 70, y: 59, kind: 'ENEMY', label: 'CB' },
        { id: 'a1', x: 81, y: 34, kind: 'ALLY', label: 'ST' },
        { id: 'a2', x: 76, y: 72, kind: 'ALLY', label: 'RW' },
      ],
      [
        { id: 'p', x: 74, y: 54, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 76, y: 53, kind: 'BALL' },
        { id: 'e1', x: 82, y: 50, kind: 'ENEMY', label: 'CB' },
        { id: 'e2', x: 92, y: 50, kind: 'ENEMY', label: 'GK' },
        { id: 'a1', x: 84, y: 34, kind: 'ALLY', label: 'ST' },
        { id: 'a2', x: 68, y: 72, kind: 'ALLY', label: 'RB' },
      ],
    ];
    return scenarios[(turnNumber - 1) % scenarios.length];
  }

  // FW
  const scenarios: MatchPitchDot[][] = [
    [
      { id: 'p', x: 74, y: 40, kind: 'PLAYER', label: 'YOU' },
      { id: 'b', x: 76, y: 42, kind: 'BALL' },
      { id: 'e1', x: 82, y: 45, kind: 'ENEMY', label: 'CB' },
      { id: 'e2', x: 92, y: 50, kind: 'ENEMY', label: 'GK' },
      { id: 'a1', x: 77, y: 68, kind: 'ALLY', label: 'RW' },
      { id: 'a2', x: 61, y: 50, kind: 'ALLY', label: 'CAM' },
    ],
    [
      { id: 'p', x: 82, y: 46, kind: 'PLAYER', label: 'YOU' },
      { id: 'b', x: 84, y: 47, kind: 'BALL' },
      { id: 'e1', x: 86, y: 52, kind: 'ENEMY', label: 'CB' },
      { id: 'e2', x: 93, y: 50, kind: 'ENEMY', label: 'GK' },
      { id: 'a1', x: 76, y: 30, kind: 'ALLY', label: 'CAM' },
      { id: 'a2', x: 84, y: 68, kind: 'ALLY', label: 'RW' },
    ],
  ];
  return scenarios[(turnNumber - 1) % scenarios.length];
}

function buildChoicesForTurn(...args: Parameters<typeof rawChoices>) {
  return rawChoices(...args).map((c) => ({
    ...c,
    secondaryProb: Math.min(c.secondaryProb, 100 - c.successProb),
  }));
}

/**
 * 3 genuinely diverging philosophies per turn:
 * 1) SAFE   — High probability (~68-86%), builds Manager Trust (+7), steady rating, zero injury/card risk.
 * 2) CLUTCH — Medium probability (~46-66%), hero goal/assist/save (+1.15 rating, +3 rep), but fail angers Manager (-6 trust).
 * 3) GAMBLE — Low/Medium probability (~32-50%), viral wonderplay (+1.55 rating, +6 rep, +1 form), real injury/card/counter stake.
 */
function rawChoices(
  state: CareerState,
  opponentStrength: number,
  stamina: number,
  turnNumber: number,
  hasYellow: boolean
): ClutchChoice[] {
  const s = statsToArray(state.stats);
  const labels = getStatLabels(state.position);
  const previous = state.history.at(-1)?.report;
  const clutchBonus = previous?.goal.kind === 'CRAFT' && previous.value >= previous.goal.target ? 5 : 0;
  const formMod =
    state.form * 3 + clutchBonus - (state.difficulty === 'HARDCORE' ? 5 : state.difficulty === 'WORLD_CLASS' ? 1 : 0);
  const staminaMod = stamina < 40 ? -10 : stamina < 60 ? -4 : 3;
  const bigGameBonus = state.traits.includes('BIG_GAME_HUNTER') ? 10 : 0;
  const lateBonus =
    turnNumber === 2
      ? (state.traits.includes('LATE_CLUTCH') ? 12 : 0) + (identity(state, 'CRAFT').earned ? 6 : 0)
      : 0;
  const baseDiff = (statVal: number) =>
    (statVal - opponentStrength) * 0.65 + formMod + staminaMod + bigGameBonus + lateBonus;

  const injuryRisk = clamp(
    Math.round(
      (stamina < 45 ? 14 : 6) +
        (state.fatigue > 70 ? 8 : 0) +
        (state.traits.includes('GLASS_GENIUS') ? 8 : 0) -
        (state.traits.includes('IRON_LUNGS') ? 4 : 0) -
        state.staff.medical * 2
    ),
    5,
    28
  );

  if (state.positionGroup === 'GK') {
    const stopperBonus = state.traits.includes('SUPER_STOPPER') ? 10 : 0;
    const pSafe = clamp(Math.round(74 + baseDiff(s[2]) * 0.7), 56, 90);
    const pClutch = clamp(Math.round(54 + baseDiff(s[0]) + stopperBonus), 34, 82);
    const pGamble = clamp(Math.round(38 + baseDiff(s[3]) + stopperBonus * 0.5), 22, 68);
    return [
      {
        id: 'gk_safe',
        label: '각도 좁히며 안전하게 펀칭 처리',
        subLabel: '무리한 캐칭 대신 확실히 골라인을 지킵니다',
        statLabel: `${labels[2]} ${s[2]}`,
        styleTag: 'SAFE',
        rewardSummary: '감독 신뢰 +7 · 실점 방어 · 평점 안정',
        failSummary: '코너킥 허용 · 평점 소폭 하락',
        successProb: pSafe,
        secondaryProb: 14,
        riskLabel: '부상·경고 위험 없음',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'CONSERVATIVE',
      },
      {
        id: 'gk_clutch',
        label: turnNumber === 2 ? '방향 읽고 몸 날리는 슈퍼 세이브' : '일대일 각도 봉쇄 반사 다이빙',
        subLabel: '막아내면 오늘 경기의 주인공이 됩니다',
        statLabel: `${labels[0]} ${s[0]}`,
        styleTag: 'CLUTCH',
        rewardSummary: '슈퍼 세이브 · 평점 +1.1 · 명성 +3',
        failSummary: '실점 위기 · 감독 신뢰 -6',
        successProb: pClutch,
        secondaryProb: 16,
        riskLabel: '실점 시 감독 질책',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'PRIMARY_PLAY',
      },
      {
        id: 'gk_gamble',
        label: '볼 캐칭 직후 60m 기습 롱킥 역습',
        subLabel: '단번에 상대 뒷공간으로 어시스트를 노립니다',
        statLabel: `${labels[3]} ${s[3]}`,
        styleTag: 'GAMBLE',
        rewardSummary: '역습 어시스트 골 · 명성 +6 · 평점 +1.5',
        failSummary: `배급 미스 시 역습 실점(${clamp(16, 10, 24)}%)`,
        successProb: pGamble,
        secondaryProb: 14,
        riskLabel: '배급 미스 시 역습 실점',
        riskProb: 16,
        riskType: 'COUNTER',
        actionType: 'RISKY_GAMBLE',
      },
    ];
  }

  if (state.positionGroup === 'DF') {
    const genBonus = state.traits.includes('DEFENSIVE_GENERAL') ? 9 : 0;
    const airBonus = state.traits.includes('AERIAL_DOMINATOR') ? 10 : 0;
    const pSafe = clamp(Math.round(75 + baseDiff(s[2]) * 0.7), 56, 90);
    const pClutch = clamp(Math.round(54 + baseDiff(s[4]) + genBonus), 34, 82);
    const pGamble = clamp(
      Math.round(37 + baseDiff(turnNumber === 2 ? s[5] : s[0]) + airBonus),
      22,
      68
    );
    return [
      {
        id: 'df_safe',
        label: '지연 수비 & 수비 라인 컨트롤',
        subLabel: '동료 복귀 시간을 벌며 안정적으로 각도를 차단합니다',
        statLabel: `${labels[2]} ${s[2]}`,
        styleTag: 'SAFE',
        rewardSummary: '감독 신뢰 +7 · 안정적 클리어 · 체력 절약',
        failSummary: '위험 지역 슈팅 허용 · 평점 소폭 하락',
        successProb: pSafe,
        secondaryProb: 14,
        riskLabel: '카드·부상 위험 없음',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'CONSERVATIVE',
      },
      {
        id: 'df_clutch',
        label: '타이밍 뺏는 정면 인터셉트 & 역습 전개',
        subLabel: '상대 에이스의 공을 끊어내고 곧장 전진합니다',
        statLabel: `${labels[4]} ${s[4]}`,
        styleTag: 'CLUTCH',
        rewardSummary: '결정적 차단 · 평점 +1.1 · 명성 +3',
        failSummary: '돌파 허용 · 감독 신뢰 -6',
        successProb: pClutch,
        secondaryProb: 16,
        riskLabel: '실패 시 감독 신뢰 하락',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'PRIMARY_PLAY',
      },
      {
        id: 'df_gamble',
        label: turnNumber === 2 ? '막판 코너킥 오버래핑 극장 헤더' : '몸을 던지는 올인 슬라이딩 태클',
        subLabel: turnNumber === 2 ? '수비 자리를 비우고 결승골을 노립니다' : '완벽히 끊거나, 파울·경고를 감수합니다',
        statLabel: turnNumber === 2 ? `${labels[5]} ${s[5]}` : `${labels[4]} ${s[4]}`,
        styleTag: 'GAMBLE',
        rewardSummary: turnNumber === 2 ? '극장 헤더골 · 명성 +6 · 평점 +1.5' : '인생 태클 · 명성 +6 · 팬 열광',
        failSummary: hasYellow ? '경고 누적 퇴장 위험' : '경고 또는 역습 실점 위험',
        successProb: pGamble,
        secondaryProb: 12,
        riskLabel: hasYellow ? '경고 누적 퇴장 위험' : '파울·경고 위험',
        riskProb: hasYellow ? 20 : 16,
        riskType: turnNumber === 2 ? 'COUNTER' : 'CARD',
        actionType: 'RISKY_GAMBLE',
      },
    ];
  }

  if (state.positionGroup === 'MF') {
    const pressBonus = state.traits.includes('PRESS_RESISTANT') ? 8 : 0;
    const spBonus = state.traits.includes('SET_PIECE_MASTER') ? 8 : 0;
    const pSafe = clamp(Math.round(74 + baseDiff(s[2]) * 0.7), 56, 90);
    const pClutch = clamp(Math.round(52 + baseDiff(s[2]) + spBonus), 34, 82);
    const pGamble = clamp(Math.round(37 + baseDiff(s[1]) + pressBonus), 22, 68);
    return [
      {
        id: 'mf_safe',
        label: '템포 조절 & 측면 안정 전환 패스',
        subLabel: '무리하지 않고 팀 점유율과 전술 구조를 지킵니다',
        statLabel: `${labels[2]} ${s[2]}`,
        styleTag: 'SAFE',
        rewardSummary: '감독 신뢰 +7 · 안정 평점 · 체력 절약',
        failSummary: '템포 지연 · 큰 손실 없음',
        successProb: pSafe,
        secondaryProb: 16,
        riskLabel: '부상·역습 위험 없음',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'CONSERVATIVE',
      },
      {
        id: 'mf_clutch',
        label: '수비 사이 가르는 결정적 킬러 스루패스',
        subLabel: '최전방 공격수에게 완벽한 1:1 어시스트를 찔러줍니다',
        statLabel: `${labels[2]} ${s[2]}`,
        styleTag: 'CLUTCH',
        rewardSummary: '팀 득점 어시스트 · 평점 +1.1 · 명성 +3',
        failSummary: '패스 차단 · 감독 신뢰 -6',
        successProb: pClutch,
        secondaryProb: 16,
        riskLabel: '실패 시 감독 신뢰 하락',
        riskProb: 0,
        riskType: 'NONE',
        actionType: 'LINK_PLAY',
      },
      {
        id: 'mf_gamble',
        label: '탈압박 턴 후 아크 정면 원더 중거리 슛',
        subLabel: '동료 대신 본인이 직접 경기의 마침표를 찍습니다',
        statLabel: `${labels[1]}/${labels[3]} ${Math.round((s[1] + s[3]) / 2)}`,
        styleTag: 'GAMBLE',
        rewardSummary: '원더골 득점 · 명성 +6 · 평점 +1.5 · 폼↑',
        failSummary: `태클 부상(${injuryRisk}%) 또는 무산`,
        successProb: pGamble,
        secondaryProb: 12,
        riskLabel: '거친 태클 부상 위험',
        riskProb: injuryRisk,
        riskType: 'INJURY',
        actionType: 'RISKY_GAMBLE',
      },
    ];
  }

  // FW
  const finBonus = state.traits.includes('ICE_FINISHER') ? 10 : 0;
  const spearBonus = state.traits.includes('COUNTER_SPEAR') ? 9 : 0;
  const pSafe = clamp(Math.round(73 + baseDiff(s[2]) * 0.7), 55, 90);
  const pClutch = clamp(Math.round(52 + baseDiff(s[1]) + finBonus), 34, 82);
  const pGamble = clamp(Math.round(37 + baseDiff(Math.round((s[0] + s[3]) / 2)) + spearBonus), 22, 68);
  return [
    {
      id: 'fw_safe',
      label: '쇄도하는 동료에게 이타적 컷백 패스',
      subLabel: '욕심내지 않고 가장 확률 높은 팀 득점을 선택합니다',
      statLabel: `${labels[2]} ${s[2]}`,
      styleTag: 'SAFE',
      rewardSummary: '감독 신뢰 +7 · 어시스트 · 평점 안정',
      failSummary: '수비 걷어냄 · 신뢰 유지',
      successProb: pSafe,
      secondaryProb: 16,
      riskLabel: '부상·경고 위험 없음',
      riskProb: 0,
      riskType: 'NONE',
      actionType: 'LINK_PLAY',
    },
    {
      id: 'fw_clutch',
      label: turnNumber === 2 ? '파포스트 노리는 결승 감아차기' : '수비 앞두고 과감한 직접 슈팅',
      subLabel: '동료를 지나쳐 에이스답게 직접 골문을 겨냥합니다',
      statLabel: `${labels[1]} ${s[1]}`,
      styleTag: 'CLUTCH',
      rewardSummary: '직접 득점 · 평점 +1.1 · 명성 +3',
      failSummary: '이기적 선택 질책 · 감독 신뢰 -6',
      successProb: pClutch,
      secondaryProb: 16,
      riskLabel: '실패 시 감독 신뢰 하락',
      riskProb: 0,
      riskType: 'NONE',
      actionType: 'PRIMARY_PLAY',
    },
    {
      id: 'fw_gamble',
      label: '수비수 둘 제치며 박스 침투 · PK 유도',
      subLabel: '화려한 개인기로 수비진을 부수고 경기장을 뒤집습니다',
      statLabel: `${labels[0]}/${labels[3]} ${Math.round((s[0] + s[3]) / 2)}`,
      styleTag: 'GAMBLE',
      rewardSummary: '원더골/PK 득점 · 명성 +6 · 평점 +1.5 · 폼↑',
      failSummary: hasYellow ? '경고 누적 퇴장 위험' : `거친 태클 부상(${injuryRisk}%) 위험`,
      successProb: pGamble,
      secondaryProb: 12,
      riskLabel: hasYellow ? '시뮬레이션 경고 퇴장 위험' : '거친 태클 부상 위험',
      riskProb: hasYellow ? 18 : injuryRisk,
      riskType: hasYellow ? 'CARD' : 'INJURY',
      actionType: 'RISKY_GAMBLE',
    },
  ];
}

export function createClutchMatch(
  state: CareerState,
  rng: SeededRng,
  options: {
    competition: string;
    stageLabel: string;
    opponentName: string;
    opponentShort: string;
    opponentColor: string;
    opponentStrength: number;
    isInternational?: boolean;
    isAsianGamesFinal?: boolean;
  }
): ClutchMatch {
  const club = state.clubs[state.contract.clubId];
  const duel = competition(state, club.id, state.contract.squadRole, 'B', state.trust);
  const initialStamina = clamp(100 - Math.round(state.fatigue * 0.45), 42, 96);
  const startFor = rng.int(0, 1);
  const startAgainst = startFor; // Tight tied game = maximum drama!

  const stakesText = options.isAsianGamesFinal
    ? '승리 시 아시안게임 금메달 & 병역 특례 확정!'
    : options.stageLabel.includes('컵 결승')
      ? `승리 시 ${options.competition} 우승 트로피 획득 · 발롱도르/명성 대폭 상승`
      : `${club.managerName} 감독이 지켜보는 시즌 최종 분수령 (주전 경쟁자 ${duel.rival} 벤치 대기 중)`;

  const minutes = [68, 88];
  const titlesByGroup: Record<CareerState['positionGroup'], string[]> = {
    FW: [
      `${options.opponentName} 수비 라인이 흔들린다`,
      '88분, 경기장을 뒤집을 마지막 찬스',
    ],
    MF: [
      `${options.opponentName} 중원에 결정적 틈이 열렸다`,
      '88분, 당신의 발끝에 승부가 달렸다',
    ],
    DF: [
      `${options.opponentName} 에이스의 단독 역습 위기`,
      '88분 코너킥, 승부를 가를 마지막 공중전',
    ],
    GK: [
      `${options.opponentName} 주포와 일대일 위기`,
      '88분, 팀을 구해낼 결정적 선방의 순간',
    ],
  };

  const descsByGroup: Record<CareerState['positionGroup'], string[]> = {
    FW: [
      `${club.managerName} 감독이 터치라인에서 소리칩니다. ${options.opponentName} 수비 뒤로 공이 떨어졌습니다.`,
      `동점 상황의 막판 추가시간 직전. ${duel.rival}이 몸을 푸는 가운데 마지막 기회가 당신 발앞에 왔습니다.`,
    ],
    MF: [
      `${options.opponentName} 미드필더가 달려듭니다. 안전하게 돌릴지, 킬러패스나 중거리로 끝낼지 결단해야 합니다.`,
      `양 팀 체력이 바닥난 88분. 관중석이 숨을 죽인 채 당신의 다음 선택을 지켜봅니다.`,
    ],
    DF: [
      `${options.opponentName} 공격수가 빠른 속도로 파고듭니다. ${club.managerName} 감독의 시선이 집중됩니다.`,
      `경기 종료 직전 세트피스. 자리를 지킬지, 직접 올라가 승부를 끝낼지 선택하세요.`,
    ],
    GK: [
      `수비 라인이 무너지며 ${options.opponentName} 공격수가 골문을 노립니다. 한 번의 판단이 승패를 가릅니다.`,
      `88분 치명적인 슈팅 순간! 오늘 경기 영웅이 될지 패배의 원흉이 될지 갈림길입니다.`,
    ],
  };

  const turns: ClutchTurn[] = [1, 2].map((tNum, idx) => ({
    turnNumber: tNum,
    minute: minutes[idx],
    situationTitle: titlesByGroup[state.positionGroup][idx],
    description: descsByGroup[state.positionGroup][idx],
    pitchDots: makePitchDots(state.positionGroup, tNum),
    choices: buildChoicesForTurn(
      state,
      options.opponentStrength,
      clamp(initialStamina - idx * 14, 28, 96),
      tNum,
      false
    ),
  }));

  return {
    id: `clutch_${state.seasonYear}_${state.half}_${rng.int(1000, 9999)}`,
    competition: options.competition,
    stageLabel: options.stageLabel,
    stakesText,
    opponentName: options.opponentName,
    opponentShort: options.opponentShort,
    opponentColor: options.opponentColor,
    opponentStrength: options.opponentStrength,
    isInternational: options.isInternational,
    isAsianGamesFinal: options.isAsianGamesFinal,
    scoreFor: startFor,
    scoreAgainst: startAgainst,
    playerStamina: initialStamina,
    hasYellowCard: false,
    sentOff: false,
    matchRating: 6.6,
    goals: 0,
    assists: 0,
    keyActions: 0,
    trustDeltaTotal: 0,
    repDeltaTotal: 0,
    currentTurnIndex: 0,
    turns,
    outcomes: [],
    completed: false,
  };
}

export function resolveClutchChoice(
  state: CareerState,
  choiceId: string,
  rng: SeededRng,
  manual?: Attempt
): { match: ClutchMatch; injury?: InjuryState } {
  const match = structuredClone(state.activeClutchMatch!);
  const club = state.clubs[state.contract.clubId];
  const turn = match.turns[match.currentTurnIndex];
  const live = manual && setup(state,match,0,manual.move,manual.special);
  const verdict = live && manual && judge(live,manual);
  const choice = turn.choices.find((c) => c.id === choiceId) ?? turn.choices[0];
  const style = choice.styleTag ?? 'CLUTCH';

  const roll = rng.float(0, 100);
  const riskRoll = rng.float(0, 100);

  let resultType: ClutchTurnOutcome['resultType'] = 'FAIL';
  let headline = '';
  let detail = '';
  let scoreDeltaFor = 0;
  let scoreDeltaAgainst = 0;
  let ratingDelta = 0;
  let trustDelta = 0;
  let reputationDelta = 0;
  let fatigueDelta = style === 'SAFE' ? 6 : style === 'GAMBLE' ? 16 : 11;
  let injuryTriggered: InjuryState | undefined;

  if (state.traits.includes('IRON_LUNGS')) {
    fatigueDelta = Math.max(4, Math.round(fatigueDelta * 0.7));
  }

  if (verdict && live) {
    const pass = live.kind === 'PASS';
    const defence = defending(live.kind);
    headline=verdict.title;
    detail=verdict.reason;
    fatigueDelta=11;
    if(verdict.hit){
      resultType='SUCCESS';
      scoreDeltaFor=defence?0:1;
      if(pass) match.assists++;
      if(live.kind==='SHOT') match.goals++;
      if(defence||pass) match.keyActions+=2;
      ratingDelta=1.1;
      trustDelta=pass?7:5;
      reputationDelta=3;
    } else {
      scoreDeltaAgainst=defence?1:0;
      ratingDelta=defence?-.6:-.3;
      trustDelta=defence?-4:-2;
    }
  } else if (roll < choice.successProb) {
    resultType = 'SUCCESS';
    if (style === 'SAFE') {
      ratingDelta = 0.55;
      trustDelta = 7;
      reputationDelta = 1;
      if (state.positionGroup === 'FW') {
        scoreDeltaFor = 1;
        match.assists += 1;
        headline = '완벽한 이타적 어시스트!';
        detail = `${club.managerName} 감독이 벤치에서 두 주먹을 불끈 쥡니다. 팀 플레이의 정석 (신뢰 +7).`;
      } else if (state.positionGroup === 'MF') {
        match.keyActions += 2;
        headline = '완벽한 경기 조율과 빌드업';
        detail = `압박을 침착하게 풀어내며 ${club.managerName} 감독의 전술 주문을 100% 수행했습니다 (신뢰 +7).`;
      } else {
        match.keyActions += 2;
        headline = '흔들림 없는 교과서적 수비';
        detail = `${match.opponentName}의 공격 템포를 완전히 끊어냈습니다. ${club.managerName} 감독이 박수를 보냅니다 (신뢰 +7).`;
      }
    } else if (style === 'GAMBLE') {
      ratingDelta = 1.5;
      trustDelta = 4;
      reputationDelta = 6;
      if (state.positionGroup === 'FW') {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = '원더골! 경기장이 통째로 폭발했다!';
        detail = `수비수 둘을 벗겨낸 미친 돌파에 중계진과 팬들이 열광합니다 (평점 +1.5, 명성 +6).`;
      } else if (state.positionGroup === 'MF') {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = '인생 원더 중거리 포! 구석 상단 직격!';
        detail = `골키퍼가 손끝도 대지 못한 궤적! SNS 하이라이트가 실시간으로 터집니다 (평점 +1.5, 명성 +6).`;
      } else if (state.positionGroup === 'DF') {
        match.keyActions += 3;
        if (turn.turnNumber === 2) {
          scoreDeltaFor = 1;
          match.goals += 1;
          headline = '극장 세트피스 헤더 결승골!';
          detail = `수비수가 직접 끝냈다! ${club.name} 원정석이 완전히 뒤집어졌습니다 (평점 +1.5, 명성 +6).`;
        } else {
          headline = '전설로 남을 올인 태클 블록!';
          detail = `실점 직전의 슈팅을 몸으로 지워냈습니다. 팬들이 이름을 연호합니다 (평점 +1.5, 명성 +6).`;
        }
      } else {
        scoreDeltaFor = 1;
        match.assists += 1;
        match.keyActions += 3;
        headline = '슈퍼 세이브 → 60m 원터치 어시스트!';
        detail = `골키퍼가 경기를 지배했다! 믿기 힘든 롱킥이 그대로 결승골로 연결됐습니다 (평점 +1.5, 명성 +6).`;
      }
    } else {
      // CLUTCH
      ratingDelta = 1.15;
      trustDelta = 5;
      reputationDelta = 3;
      if (state.positionGroup === 'FW') {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = '에이스의 결정적 마무리! 골인!';
        detail = `망설임 없는 한 방으로 ${match.opponentName}의 골망을 갈랐습니다 (평점 +1.15, 명성 +3).`;
      } else if (state.positionGroup === 'MF') {
        scoreDeltaFor = 1;
        match.assists += 1;
        match.keyActions += 2;
        headline = '수비 라인을 찢은 킬러 스루패스!';
        detail = `완벽한 시야와 패스로 팀 득점을 만들어냈습니다 (평점 +1.15, 명성 +3).`;
      } else {
        match.keyActions += 3;
        headline = '결정적 슈퍼 플레이! 팀을 구했다!';
        detail = `${match.opponentName}의 결정적 찬스를 완벽히 지워냈습니다 (평점 +1.15, 명성 +3).`;
      }
    }
  } else if (roll < choice.successProb + choice.secondaryProb) {
    resultType = 'SECONDARY';
    ratingDelta = 0.2;
    trustDelta = style === 'SAFE' ? 2 : 0;
    match.keyActions += 1;
    headline = '간발의 차! 주도권은 지켰다';
    detail =
      state.positionGroup === 'GK' || state.positionGroup === 'DF'
        ? '공을 밖으로 걷어내며 급한 불을 껐습니다.'
        : '상대 골키퍼 선방에 걸렸지만 코너킥으로 흐름을 이어갑니다.';
  } else {
    resultType = 'FAIL';
    if (style === 'SAFE') {
      ratingDelta = -0.2;
      trustDelta = 0;
      headline = '아쉽게 막혔지만 실점은 막았다';
      detail = '무리하지 않은 선택 덕분에 역습이나 감독 질책 없이 넘어갔습니다.';
    } else if (style === 'CLUTCH') {
      ratingDelta = -0.6;
      trustDelta = -6;
      reputationDelta = -1;
      if (state.positionGroup === 'GK' || state.positionGroup === 'DF') {
        if (rng.chance(0.45)) {
          scoreDeltaAgainst = 1;
          headline = '판단 미스, 뼈아픈 실점 허용';
          detail = `${match.opponentName}에 골을 내주며 ${club.managerName} 감독이 고개를 저었습니다 (신뢰 -6).`;
        } else {
          headline = '차단 실패, 감독의 거센 질책';
          detail = `동료 커버로 실점은 면했지만 ${club.managerName} 감독이 벤치에서 강하게 불만을 표했습니다 (신뢰 -6).`;
        }
      } else {
        headline = '욕심 부린 선택 무산… 감독 격노!';
        detail = `동료가 비어 있었는데 무리했다며 ${club.managerName} 감독이 터치라인에서 분노했습니다 (신뢰 -6).`;
      }
    } else {
      // GAMBLE fail
      ratingDelta = -0.75;
      trustDelta = -4;
      reputationDelta = -2;
      headline = '과감한 도박 실패! 흐름이 끊겼다';
      detail = `무리한 돌파가 읽히며 관중석에서 탄식이 터져 나왔습니다 (평점 -0.75).`;
    }
  }

  // Risk roll check (only applies to choices with riskProb > 0)
  if (!manual && choice.riskProb > 0 && riskRoll < choice.riskProb && choice.riskType !== 'NONE') {
    if (choice.riskType === 'COUNTER' && !scoreDeltaAgainst) {
      scoreDeltaAgainst = 1;
      ratingDelta -= 0.5;
      headline += ' / 역습 실점!';
      detail += ` 빈 공간을 내주며 ${match.opponentName}에게 역습 골을 허용했습니다.`;
    } else if (choice.riskType === 'INJURY') {
      resultType = 'RISK_TRIGGERED';
      const severe = rng.chance(state.fatigue > 75 || state.traits.includes('GLASS_GENIUS') ? 0.25 : 0.1);
      injuryTriggered = severe
        ? {
            name: '무릎 인대 부분 파열',
            weeksOut: 16,
            severity: 'SEVERE',
            permanentDrop: '스피드 -2 영구 감소',
          }
        : {
            name: '햄스트링 근육 염좌',
            weeksOut: 5,
            severity: 'MINOR',
          };
      headline = `${headline} — 부상 발생!`;
      detail = `무리한 돌파 직후 통증을 호소하며 쓰러졌습니다 (${injuryTriggered.name}, ${injuryTriggered.weeksOut}주 결장).`;
    } else if (choice.riskType === 'CARD') {
      if (match.hasYellowCard) {
        match.sentOff = true;
        ratingDelta -= 1.2;
        trustDelta -= 8;
        scoreDeltaAgainst += rng.chance(0.45) ? 1 : 0;
        resultType = 'RISK_TRIGGERED';
        headline = '경고 누적 퇴장! 팀을 위기에 빠뜨리다';
        detail = '주심이 두 번째 옐로카드와 함께 레드카드를 꺼내 들었습니다.';
      } else {
        match.hasYellowCard = true;
        detail += ' (거친 플레이로 옐로카드를 받았습니다.)';
      }
    }
  }

  if(turn.penalty){
    const won=verdict?.hit??resultType==='SUCCESS';
    scoreDeltaFor=won?1:0;
    scoreDeltaAgainst=won?0:1;
    match.goals=state.activeClutchMatch!.goals;
    match.assists=state.activeClutchMatch!.assists;
    headline=won?'승부차기 승리':'승부차기 패배';
    if(!verdict)detail=won?'마지막 킥으로 우승을 확정했어요.':'마지막 킥에서 승부가 갈렸어요.';
  }
  match.scoreFor += scoreDeltaFor;
  match.scoreAgainst += scoreDeltaAgainst;
  match.matchRating = clamp(Number((match.matchRating + ratingDelta).toFixed(1)), 4.0, 10.0);
  match.playerStamina = clamp(match.playerStamina - fatigueDelta, 15, 100);
  match.trustDeltaTotal = (match.trustDeltaTotal ?? 0) + trustDelta;
  match.repDeltaTotal = (match.repDeltaTotal ?? 0) + reputationDelta;

  match.outcomes.push({
    turnNumber: turn.turnNumber,
    minute: turn.minute,
    chosenLabel: live?.title ?? choice.label,
    action: live?.kind,
    special: live?.special,
    resultType,
    headline,
    detail,
    scoreDeltaFor,
    scoreDeltaAgainst,
    ratingDelta,
    fatigueDelta,
    trustDelta,
    reputationDelta,
    injuryTriggered,
  });

  if (match.sentOff || injuryTriggered || match.currentTurnIndex >= match.turns.length - 1) {
    if ((match.isAsianGamesFinal || match.stageLabel.includes('컵 결승')) && match.scoreFor === match.scoreAgainst) {
      if(manual&&!turn.penalty&&!match.sentOff&&!injuryTriggered){
        match.currentTurnIndex=match.turns.length;
        match.turns.push({...turn,turnNumber:turn.turnNumber+1,minute:120,penalty:true,
          situationTitle:'승부차기',description:'마지막 한 킥',choices:turn.choices.filter(c=>c.styleTag==='CLUTCH')});
        return {match};
      }
      if (rng.chance(match.matchRating >= 7.2 ? 0.68 : 0.42)) {
        match.scoreFor += 1;
      } else {
        match.scoreAgainst += 1;
      }
    }
    match.completed = true;
  } else {
    match.currentTurnIndex += 1;
    const nextTurn = match.turns[match.currentTurnIndex];
    nextTurn.choices = buildChoicesForTurn(
      state,
      match.opponentStrength,
      match.playerStamina,
      nextTurn.turnNumber,
      match.hasYellowCard
    );
  }

  return { match, injury: injuryTriggered };
}
