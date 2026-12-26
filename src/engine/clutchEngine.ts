import { identity } from './strategy';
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

function makePitchDots(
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
        { id: 'p', x: 12, y: 48, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 18, y: 20, kind: 'BALL' },
        { id: 'e1', x: 20, y: 18, kind: 'ENEMY', label: 'LW' },
        { id: 'e2', x: 22, y: 54, kind: 'ENEMY', label: 'ST' },
        { id: 'a1', x: 24, y: 49, kind: 'ALLY', label: 'CB' },
        { id: 'a2', x: 27, y: 61, kind: 'ALLY', label: 'RB' },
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
        { id: 'p', x: 24, y: 40, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 32, y: 22, kind: 'BALL' },
        { id: 'e1', x: 33, y: 20, kind: 'ENEMY', label: 'RW' },
        { id: 'e2', x: 24, y: 56, kind: 'ENEMY', label: 'ST' },
        { id: 'a1', x: 10, y: 50, kind: 'ALLY', label: 'GK' },
        { id: 'a2', x: 38, y: 48, kind: 'ALLY', label: 'CDM' },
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
        { id: 'p', x: 54, y: 50, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 56, y: 49, kind: 'BALL' },
        { id: 'e1', x: 60, y: 44, kind: 'ENEMY', label: 'CDM' },
        { id: 'e2', x: 62, y: 58, kind: 'ENEMY', label: 'CM' },
        { id: 'a1', x: 78, y: 34, kind: 'ALLY', label: 'ST' },
        { id: 'a2', x: 72, y: 74, kind: 'ALLY', label: 'RW' },
      ],
      [
        { id: 'p', x: 68, y: 46, kind: 'PLAYER', label: 'YOU' },
        { id: 'b', x: 70, y: 46, kind: 'BALL' },
        { id: 'e1', x: 76, y: 48, kind: 'ENEMY', label: 'CB' },
        { id: 'e2', x: 74, y: 34, kind: 'ENEMY', label: 'LB' },
        { id: 'a1', x: 82, y: 58, kind: 'ALLY', label: 'ST' },
        { id: 'a2', x: 62, y: 26, kind: 'ALLY', label: 'LW' },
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
      { id: 'p', x: 72, y: 38, kind: 'PLAYER', label: 'YOU' },
      { id: 'b', x: 74, y: 39, kind: 'BALL' },
      { id: 'e1', x: 80, y: 44, kind: 'ENEMY', label: 'CB' },
      { id: 'e2', x: 92, y: 50, kind: 'ENEMY', label: 'GK' },
      { id: 'a1', x: 76, y: 66, kind: 'ALLY', label: 'RW' },
      { id: 'a2', x: 60, y: 50, kind: 'ALLY', label: 'CAM' },
    ],
    [
      { id: 'p', x: 78, y: 56, kind: 'PLAYER', label: 'YOU' },
      { id: 'b', x: 79, y: 55, kind: 'BALL' },
      { id: 'e1', x: 84, y: 52, kind: 'ENEMY', label: 'CB' },
      { id: 'e2', x: 81, y: 68, kind: 'ENEMY', label: 'RB' },
      { id: 'a1', x: 80, y: 34, kind: 'ALLY', label: 'LW' },
      { id: 'a2', x: 92, y: 50, kind: 'ENEMY', label: 'GK' },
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

function buildChoicesForTurn(...args:Parameters<typeof rawChoices>) {
  return rawChoices(...args).map(c=>({...c,secondaryProb:Math.min(c.secondaryProb,100-c.successProb)}));
}

function rawChoices(
  state: CareerState,
  opponentStrength: number,
  stamina: number,
  turnNumber: number,
  hasYellow: boolean
): ClutchChoice[] {
  const s = statsToArray(state.stats);
  const labels = getStatLabels(state.position);
  const previous=state.history.at(-1)?.report;
  const clutchBonus=previous?.goal.kind==='CRAFT' && previous.value>=previous.goal.target ? 5 : 0;
  const formMod = state.form * 3 + clutchBonus - (state.difficulty==='HARDCORE'?6:state.difficulty==='WORLD_CLASS'?2:0);
  const staminaMod = stamina < 40 ? -12 : stamina < 60 ? -5 : 3;
  const bigGameBonus = state.traits.includes('BIG_GAME_HUNTER') ? 12 : 0;
  const lateBonus = turnNumber===3 ? (state.traits.includes('LATE_CLUTCH')?15:0) + (identity(state,'CRAFT').earned?6:0) : 0;
  const baseDiff = (statVal: number) =>
    (statVal - opponentStrength) * 0.72 + formMod + staminaMod + bigGameBonus + lateBonus;

  const injuryRiskBase =
    (stamina < 45 ? 12 : 4) +
    (state.fatigue > 70 ? 8 : 0) +
    (state.traits.includes('GLASS_GENIUS') ? 8 : 0) -
    (state.traits.includes('IRON_LUNGS') ? 4 : 0) -
    state.staff.medical * 2;

  if (state.positionGroup === 'GK') {
    const stopperBonus = state.traits.includes('SUPER_STOPPER') ? 12 : 0;
    const p1 = clamp(Math.round(52 + baseDiff(s[0]) + stopperBonus), 18, 86);
    const p2 = clamp(Math.round(56 + baseDiff(s[2]) + (turnNumber === 2 ? 6 : 0)), 22, 88);
    const p3 = clamp(Math.round(48 + baseDiff(s[3]) + stopperBonus * 0.5), 16, 84);
    return [
      {
        id: 'gk_dive',
        label: '각도 좁히며 반사 다이빙',
        subLabel: '결정적 선방으로 팀 사기 급상승',
        statLabel: `${labels[0]} ${s[0]}`,
        successProb: p1,
        secondaryProb: 18,
        riskLabel: '실점 또는 충돌 부상',
        riskProb: clamp(Math.round(injuryRiskBase + 4), 4, 28),
        riskType: 'INJURY',
        actionType: 'PRIMARY_PLAY',
      },
      {
        id: 'gk_command',
        label: '박스 밖 전진 커트·공중볼 장악',
        subLabel: '크로스·스루패스 원천 차단',
        statLabel: `${labels[2]} ${s[2]}`,
        successProb: p2,
        secondaryProb: 22,
        riskLabel: '판단 미스 시 역습 실점',
        riskProb: clamp(Math.round(18 - (s[4] - opponentStrength) * 0.3), 6, 30),
        riskType: 'COUNTER',
        actionType: 'LINK_PLAY',
      },
      {
        id: 'gk_launch',
        label: '선방 직후 장거리 역습 킥',
        subLabel: '단번에 아군 공격수 1:1 찬스 연결',
        statLabel: `${labels[3]} ${s[3]}`,
        successProb: p3,
        secondaryProb: 20,
        riskLabel: '배급 미스 시 재차 슈팅 허용',
        riskProb: 14,
        riskType: 'COUNTER',
        actionType: 'RISKY_GAMBLE',
      },
    ];
  }

  if (state.positionGroup === 'DF') {
    const genBonus = state.traits.includes('DEFENSIVE_GENERAL') ? 9 : 0;
    const airBonus = state.traits.includes('AERIAL_DOMINATOR') ? 10 : 0;
    const p1 = clamp(Math.round(50 + baseDiff(s[4]) + genBonus), 18, 86);
    const p2 = clamp(Math.round(54 + baseDiff(s[2]) + (state.traits.includes('PRESS_RESISTANT') ? 8 : 0)), 22, 88);
    const p3 = clamp(
      Math.round(42 + baseDiff(turnNumber === 3 ? s[5] : s[0]) + airBonus),
      15,
      82
    );
    return [
      {
        id: 'df_tackle',
        label: turnNumber === 3 ? '코너킥 공격 가담 헤더 경합' : '과감한 슬라이딩 태클 차단',
        subLabel: turnNumber === 3 ? '극장 세트피스 결승골 노림' : '상대 에이스의 결정적 찬스 봉쇄',
        statLabel: turnNumber === 3 ? `${labels[5]} ${s[5]}` : `${labels[4]} ${s[4]}`,
        successProb: turnNumber === 3 ? p3 : p1,
        secondaryProb: 20,
        riskLabel: hasYellow ? '경고 누적 퇴장 위험' : '파울·경고 및 프리킥 헌납',
        riskProb: clamp(Math.round(hasYellow ? 19 : 14), 6, 26),
        riskType: 'CARD',
        actionType: 'PRIMARY_PLAY',
      },
      {
        id: 'df_line',
        label: '지연 수비 + 수비 라인 조율',
        subLabel: '무리하지 않고 각도 차단 후 빌드업 전개',
        statLabel: `${labels[2]} ${s[2]}`,
        successProb: p2,
        secondaryProb: 28,
        riskLabel: '위험 낮음 (체력 소모 적음)',
        riskProb: 6,
        riskType: 'NONE',
        actionType: 'CONSERVATIVE',
      },
      {
        id: 'df_sprint',
        label: '몸을 던진 육탄 방어 · 전력 스프린트',
        subLabel: '높은 성공 보정, 대신 체력·부상 리스크',
        statLabel: `${labels[5]} ${s[5]}`,
        successProb: clamp(p1 + 11, 25, 91),
        secondaryProb: 12,
        riskLabel: '근육 과부하 부상 위험',
        riskProb: clamp(Math.round(injuryRiskBase + 10), 8, 34),
        riskType: 'INJURY',
        actionType: 'RISKY_GAMBLE',
      },
    ];
  }

  if (state.positionGroup === 'MF') {
    const pressBonus = state.traits.includes('PRESS_RESISTANT') ? 8 : 0;
    const spBonus = state.traits.includes('SET_PIECE_MASTER') ? 8 : 0;
    const p1 = clamp(Math.round(50 + baseDiff(s[2]) + spBonus), 18, 86);
    const p2 = clamp(Math.round(47 + baseDiff(s[3]) + pressBonus), 16, 85);
    const p3 = clamp(Math.round(41 + baseDiff(s[1]) + (state.traits.includes('ICE_FINISHER') ? 10 : 0)), 14, 82);
    return [
      {
        id: 'mf_through',
        label: '수비 사이 가르는 킬러 스루패스',
        subLabel: '공격수에게 1대1 어시스트 찬스 공급',
        statLabel: `${labels[2]} ${s[2]}`,
        successProb: p1,
        secondaryProb: 24,
        riskLabel: '패스 차단 시 역습 허용',
        riskProb: clamp(Math.round(16 - (s[2] - opponentStrength) * 0.25), 6, 26),
        riskType: 'COUNTER',
        actionType: 'LINK_PLAY',
      },
      {
        id: 'mf_dribble',
        label: '탈압박 턴 후 전진 드리블',
        subLabel: '상대 중원 균열 및 프리킥/찬스 창출',
        statLabel: `${labels[3]} ${s[3]}`,
        successProb: p2,
        secondaryProb: 22,
        riskLabel: '거친 태클 부상 위험',
        riskProb: clamp(Math.round(injuryRiskBase + 6), 6, 28),
        riskType: 'INJURY',
        actionType: 'RISKY_GAMBLE',
      },
      {
        id: 'mf_longshot',
        label: '아크 정면 중거리 슛 직접 마무리',
        subLabel: '직접 득점 시 평점 대폭 상승',
        statLabel: `${labels[1]} ${s[1]}`,
        successProb: p3,
        secondaryProb: 25,
        riskLabel: '빗나가면 흐름 끊김',
        riskProb: 8,
        riskType: 'NONE',
        actionType: 'PRIMARY_PLAY',
      },
    ];
  }

  // FW
  const finBonus = state.traits.includes('ICE_FINISHER') ? 10 : 0;
  const spearBonus = state.traits.includes('COUNTER_SPEAR') ? 9 : 0;
  const spBonus = state.traits.includes('SET_PIECE_MASTER') ? 7 : 0;
  const p1 = clamp(Math.round(46 + baseDiff(s[1]) + finBonus + spBonus * 0.4), 16, 86);
  const p2 = clamp(Math.round(52 + baseDiff(s[2])), 20, 88);
  const p3 = clamp(Math.round(48 + baseDiff(Math.round((s[0] + s[3]) / 2)) + spearBonus), 16, 86);
  return [
    {
      id: 'fw_finish',
      label: turnNumber === 3 ? '파포스트 노리는 결승 감아차기' : '원터치 인사이드 마무리 슈팅',
      subLabel: '성공 시 즉시 득점, 평점 +0.9',
      statLabel: `${labels[1]} ${s[1]}`,
      successProb: p1,
      secondaryProb: 24,
      riskLabel: '무리한 슈팅 시 근육 부담',
      riskProb: clamp(Math.round(injuryRiskBase + 4), 4, 24),
      riskType: 'INJURY',
      actionType: 'PRIMARY_PLAY',
    },
    {
      id: 'fw_link',
      label: '쇄도하는 동료에게 노룩 컷백 패스',
      subLabel: '안정적인 어시스트 및 팀 득점 노림',
      statLabel: `${labels[2]} ${s[2]}`,
      successProb: p2,
      secondaryProb: 26,
      riskLabel: '차단 시 역습 허용',
      riskProb: 12,
      riskType: 'COUNTER',
      actionType: 'LINK_PLAY',
    },
    {
      id: 'fw_dribble',
      label: '수비수 제치며 박스 침투 · PK 유도',
      subLabel: '돌파 성공 시 득점 또는 페널티킥 획득',
      statLabel: `${labels[0]}/${labels[3]} ${Math.round((s[0] + s[3]) / 2)}`,
      successProb: p3,
      secondaryProb: 18,
      riskLabel: hasYellow ? '시뮬레이션 경고 퇴장 위험' : '거친 태클 부상·경고 위험',
      riskProb: clamp(Math.round(injuryRiskBase + (hasYellow ? 11 : 7)), 8, 32),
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
  const initialStamina = clamp(100 - Math.round(state.fatigue * 0.48), 38, 96);
  const startFor = rng.int(0, 1);
  const startAgainst = rng.int(0, 1);

  const minutes = [28, 63, 84];
  const titlesByGroup: Record<CareerState['positionGroup'], string[]> = {
    FW: ['전반 역습, 수비 라인이 열렸다', '후반 박스 앞, 동료를 쓸까 직접 찰까', '경기 막판, 승부를 가를 마지막 찬스'],
    MF: ['중원 압박이 거세지는 전반', '하프스페이스에서 열린 결정적 시야', '후반 막판, 경기의 마침표를 찍을 순간'],
    DF: ['상대 에이스의 단독 역습 위기', '측면 크로스와 박스 침투 방어', '막판 코너킥 · 승부를 뒤집을 제공권'],
    GK: ['상대 스트라이커와 일대일 위기', '연속 크로스와 혼전 상황', '경기 막판, 승패를 가르는 페널티 상황'],
  };

  const descsByGroup: Record<CareerState['positionGroup'], string[]> = {
    FW: [
      `${options.opponentName}의 수비 라인이 높게 올라왔습니다. 공이 당신 발밑으로 투입됐습니다.`,
      `상대 센터백 둘이 거리를 좁히고 있습니다. 측면에서는 동료가 빈 공간으로 쇄도합니다.`,
      `시계는 84분을 가리킵니다. 경기장 전체가 숨을 죽인 결정적 장면입니다.`,
    ],
    MF: [
      `상대 미드필더 두 명이 강한 압박으로 에워싸고 있습니다. 한 번만 벗겨내면 전방이 열립니다.`,
      `페널티 아크 부근에서 여유가 생겼습니다. 최전방과 측면 모두 움직임이 좋습니다.`,
      `체력이 떨어지며 양 팀 간격이 벌어졌습니다. 당신의 발끝에서 승부가 결정됩니다.`,
    ],
    DF: [
      `${options.opponentName}의 주포가 빠른 속도로 돌파해 들어옵니다. 타이밍을 놓치면 실점입니다.`,
      `측면이 뚫리며 낮고 빠른 크로스가 문전으로 날아옵니다. 위치 선정과 결단이 필요합니다.`,
      `막판 세트피스 상황. 감독이 벤치에서 공격 가담 사인을 보냈습니다.`,
    ],
    GK: [
      `수비 뒷공간이 뚫렸습니다! ${options.opponentName} 공격수가 골문을 향해 쇄도합니다.`,
      `박스 안으로 날카로운 크로스가 올라옵니다. 나올 것인가, 골라인을 지킬 것인가.`,
      `막판 치명적인 실점 위기. 당신의 손끝에 오늘 경기의 운명이 걸려 있습니다.`,
    ],
  };

  const turns: ClutchTurn[] = [1, 2, 3].map((tNum, idx) => ({
    turnNumber: tNum,
    minute: minutes[idx],
    situationTitle: titlesByGroup[state.positionGroup][idx],
    description: descsByGroup[state.positionGroup][idx],
    pitchDots: makePitchDots(state.positionGroup, tNum),
    choices: buildChoicesForTurn(
      state,
      options.opponentStrength,
      clamp(initialStamina - idx * 14, 24, 96),
      tNum,
      false
    ),
  }));

  return {
    id: `clutch_${state.seasonYear}_${state.half}_${rng.int(1000, 9999)}`,
    competition: options.competition,
    stageLabel: options.stageLabel,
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
    matchRating: 6.5,
    goals: 0,
    assists: 0,
    keyActions: 0,
    currentTurnIndex: 0,
    turns,
    outcomes: [],
    completed: false,
  };
}

export function resolveClutchChoice(
  state: CareerState,
  choiceId: string,
  rng: SeededRng
): { match: ClutchMatch; injury?: InjuryState } {
  const match = structuredClone(state.activeClutchMatch!);
  const turn = match.turns[match.currentTurnIndex];
  const choice = turn.choices.find((c) => c.id === choiceId) ?? turn.choices[0];

  const roll = rng.float(0, 100);
  const riskRoll = rng.float(0, 100);

  let resultType: ClutchTurnOutcome['resultType'] = 'FAIL';
  let headline = '';
  let detail = '';
  let scoreDeltaFor = 0;
  let scoreDeltaAgainst = 0;
  let ratingDelta = 0;
  let fatigueDelta = choice.actionType === 'CONSERVATIVE' ? 6 : choice.actionType === 'RISKY_GAMBLE' ? 16 : 11;
  let injuryTriggered: InjuryState | undefined;

  if (state.traits.includes('IRON_LUNGS')) {
    fatigueDelta = Math.max(4, Math.round(fatigueDelta * 0.7));
  }

  if (roll < choice.successProb) {
    resultType = 'SUCCESS';
    ratingDelta = 0.85;
    const calls: Record<CareerState['positionGroup'], string[]> = {
      FW:['수비 뒷공간을 꿰뚫은 선제 공격','골문 앞에서 침착한 마무리','막판 골망을 흔드는 한 방'],
      MF:['첫 압박을 벗겨낸 전진 패스','수비 라인을 가르는 완벽한 연결','마지막 틈으로 찔러 넣은 결승 기회'],
      GK:['일대일 위기를 넘긴 선방','혼전 속에서도 지켜낸 골문','막판 실점 위기를 막아냈습니다'],
      DF:['상대 주포의 돌파를 차단했습니다','문전에서 걷어낸 위험한 크로스','세트피스 이후 역습 길목 차단']
    };
    const call=calls[state.positionGroup][turn.turnNumber-1];
    if (state.positionGroup === 'FW') {
      if (choice.actionType === 'LINK_PLAY') {
        scoreDeltaFor = 1;
        match.assists += 1;
        headline = '완벽한 어시스트! 팀 득점 성공';
        detail = '동료의 쇄도 타이밍에 정확히 맞춘 패스가 그대로 골망을 흔들었습니다.';
      } else {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = call+'! 득점';
        detail = '침착하고 날카로운 마무리에 원정·홈 관중석이 일제히 폭발했습니다.';
      }
    } else if (state.positionGroup === 'MF') {
      if (choice.actionType === 'PRIMARY_PLAY') {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = '환상적인 중거리 포! 골인!';
        detail = '골키퍼가 손도 쓰지 못할 궤적으로 상단 구석에 꽂혔습니다.';
      } else {
        scoreDeltaFor = 1;
        match.assists += 1;
        match.keyActions += 2;
        headline = call+'! 도움';
        detail = '상대 수비 라인을 완전히 무너뜨리는 패스로 결정적인 골을 만들어냈습니다.';
      }
    } else if (state.positionGroup === 'DF') {
      match.keyActions += 2;
      if (turn.turnNumber === 3 && choice.actionType === 'PRIMARY_PLAY') {
        scoreDeltaFor = 1;
        match.goals += 1;
        headline = '극장 세트피스 헤더 골!';
        detail = '압도적인 타점으로 수비수를 찍어 누르며 승부를 가르는 골을 터뜨렸습니다.';
      } else {
        headline = call;
        detail = '실점과 다름없던 위기를 완벽한 타이밍으로 끊어내며 역습 기점을 열었습니다.';
      }
    } else {
      // GK
      match.keyActions += 2;
      if (choice.actionType === 'RISKY_GAMBLE') {
        scoreDeltaFor = 1;
        match.assists += 1;
        headline = '슈퍼 세이브에 이은 역습 어시스트!';
        detail = '결정적 슈팅을 쳐낸 뒤 곧바로 연결한 롱킥이 팀 득점으로 이어졌습니다.';
      } else {
        headline = call;
        detail = '골라인 직전에서 손끝으로 쳐내며 팀을 절체절명의 위기에서 구해냈습니다.';
      }
    }
  } else if (roll < choice.successProb + choice.secondaryProb) {
    resultType = 'SECONDARY';
    ratingDelta = 0.25;
    match.keyActions += 1;
    headline = '아쉬운 근소한 차이, 하지만 주도권 유지';
    detail =
      state.positionGroup === 'GK' || state.positionGroup === 'DF'
        ? '공을 터치라인 밖으로 걷어내며 급한 불을 껐습니다.'
        : '상대 골키퍼의 선방과 수비 블록에 걸렸지만 코너킥과 흐름을 이어갑니다.';
  } else {
    resultType = 'FAIL';
    ratingDelta = -0.45;
    if (choice.riskType !== 'COUNTER' && (state.positionGroup === 'GK' || state.positionGroup === 'DF')) {
      if (rng.chance(0.52)) {
        scoreDeltaAgainst = 1;
        ratingDelta = -0.8;
        headline = '치명적인 실수, 실점으로 직결!';
        detail = `${match.opponentName}이 빈틈을 놓치지 않고 날카로운 마무리로 골망을 흔들었습니다.`;
      } else {
        headline = '시도가 막히며 위기를 자초';
        detail = '볼 소유권을 잃었지만 동료들의 커버로 가까스로 실점은 면했습니다.';
      }
    } else {
      headline = '아쉬운 선택 실패, 기회 무산';
      detail = '수비수에게 읽히며 결정적인 찬스가 허무하게 날아갔습니다.';
    }
  }

  // Counter exposure is independent from the success roll, just like cards and injuries.
  if (choice.riskType==='COUNTER' && riskRoll<choice.riskProb && !scoreDeltaAgainst) {
    scoreDeltaAgainst=1;
    ratingDelta-=.55;
    headline+=' / 역습 실점';
    detail+=' 곧바로 이어진 상대 역습에서 한 골을 내줬습니다.';
  }
  // Risk roll check
  if (riskRoll < choice.riskProb && choice.riskType !== 'NONE') {
    if (choice.riskType === 'INJURY') {
      resultType = 'RISK_TRIGGERED';
      const severe = rng.chance(state.fatigue > 75 || state.traits.includes('GLASS_GENIUS') ? 0.28 : 0.12);
      injuryTriggered = severe
        ? {
            name: '무릎 인대 부분 파열',
            weeksOut: 18,
            severity: 'SEVERE',
            permanentDrop: '스피드 -2 영구 감소',
          }
        : {
            name: '햄스트링 근육 염좌',
            weeksOut: 5,
            severity: 'MINOR',
          };
      headline = `${headline} — 그러나 부상 발생!`;
      detail = `무리한 동작 직후 통증을 호소하며 그라운드에 쓰러졌습니다 (${injuryTriggered.name}, ${injuryTriggered.weeksOut}주 결장).`;
    } else if (choice.riskType === 'CARD') {
      if (match.hasYellowCard) {
        match.sentOff = true;
        ratingDelta -= 1.2;
        scoreDeltaAgainst += rng.chance(0.45) ? 1 : 0;
        resultType = 'RISK_TRIGGERED';
        headline = '경고 누적 퇴장! 팀을 수적 열세로 몰아넣다';
        detail = '주심이 두 번째 옐로카드와 함께 레드카드를 꺼내 들었습니다.';
      } else {
        match.hasYellowCard = true;
        detail += ' (주심에게 옐로카드를 받았습니다.)';
      }
    }
  }

  match.scoreFor += scoreDeltaFor;
  match.scoreAgainst += scoreDeltaAgainst;
  match.matchRating = clamp(Number((match.matchRating + ratingDelta).toFixed(1)), 4.0, 10.0);
  match.playerStamina = clamp(match.playerStamina - fatigueDelta, 12, 100);

  match.outcomes.push({
    turnNumber: turn.turnNumber,
    minute: turn.minute,
    chosenLabel: choice.label,
    resultType,
    headline,
    detail,
    scoreDeltaFor,
    scoreDeltaAgainst,
    ratingDelta,
    fatigueDelta,
    injuryTriggered,
  });

  if (match.sentOff || injuryTriggered || match.currentTurnIndex >= match.turns.length - 1) {
    // If tied in a knockout / Asian Games final, settle with dramatic extra-time / penalty coin weighted by rating
    if ((match.isAsianGamesFinal || match.stageLabel.includes('컵 결승')) && match.scoreFor === match.scoreAgainst) {
      if (rng.chance(match.matchRating >= 7.2 ? 0.68 : 0.42)) {
        match.scoreFor += 1;
      } else {
        match.scoreAgainst += 1;
      }
    }
    match.completed = true;
  } else {
    match.currentTurnIndex += 1;
    // Recompute next turn probabilities using updated stamina & yellow card!
    const nextTurn = match.turns[match.currentTurnIndex];
    nextTurn.choices = buildChoicesForTurn(
      state,
      match.opponentStrength,
      match.playerStamina,
      nextTurn.turnNumber,
      match.hasYellowCard
    );
    const prior = choice.actionType;
    const repeat = nextTurn.choices.find(c=>c.actionType===prior);
    if(repeat) {
      const penalty = Math.min(13,repeat.successProb-5);
      repeat.successProb-=penalty;
      const opening = rng.pick(nextTurn.choices.filter(c=>c!==repeat));
      const bonus=Math.min(8,96-opening.successProb);
      opening.successProb+=bonus;
      opening.secondaryProb=Math.min(opening.secondaryProb,100-opening.successProb);
      repeat.statLabel += `  −${penalty}%p`;
      opening.statLabel += `  +${bonus}%p`;
      nextTurn.description=`상대가 직전 플레이에 대비합니다. ${opening.label} 기회가 열렸습니다.`;
    }
  }

  return { match, injury: injuryTriggered };
}
