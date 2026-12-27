import {
  Club,
  CompatibilityGrade,
  League,
  Position,
  PositionGroup,
  RoleDef,
  ScenarioId,
  Stats,
  TacticalStyle,
  TraitDef,
  TraitId,
} from './types';

export const POSITIONS: Position[] = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LB', 'CB', 'RB', 'GK'];

export function getPositionGroup(pos: Position): PositionGroup {
  if (pos === 'ST' || pos === 'LW' || pos === 'RW') return 'FW';
  if (pos === 'CAM' || pos === 'CM' || pos === 'CDM') return 'MF';
  if (pos === 'LB' || pos === 'CB' || pos === 'RB') return 'DF';
  return 'GK';
}

export const POSITION_LABELS: Record<Position, string> = {
  ST: '스트라이커',
  LW: '좌측 윙어',
  RW: '우측 윙어',
  CAM: '공격형 미드필더',
  CM: '중앙 미드필더',
  CDM: '수비형 미드필더',
  LB: '좌측 풀백',
  CB: '센터백',
  RB: '우측 풀백',
  GK: '골키퍼',
};

export const OUTFIELD_STAT_LABELS = ['스피드', '슈팅', '패스', '드리블', '수비', '피지컬'] as const;
export const GK_STAT_LABELS = ['반사신경', '핸들링', '위치선정', '배급', '공중볼', '피지컬'] as const;

export function getStatLabels(pos: Position): readonly string[] {
  return pos === 'GK' ? GK_STAT_LABELS : OUTFIELD_STAT_LABELS;
}

export function statsToArray(s: Stats): [number, number, number, number, number, number] {
  return [s.s1, s.s2, s.s3, s.s4, s.s5, s.s6];
}

export function arrayToStats(arr: number[]): Stats {
  const clamp = (v: number) => Math.max(20, Math.min(99, Math.round(v)));
  return {
    s1: clamp(arr[0]),
    s2: clamp(arr[1]),
    s3: clamp(arr[2]),
    s4: clamp(arr[3]),
    s5: clamp(arr[4]),
    s6: clamp(arr[5]),
  };
}

// Position-weighted OVR formula so every role/position scales fairly to 95+
const POSITION_WEIGHTS: Record<Position, [number, number, number, number, number, number]> = {
  ST: [0.20, 0.32, 0.10, 0.18, 0.03, 0.17],
  LW: [0.27, 0.20, 0.15, 0.27, 0.04, 0.07],
  RW: [0.27, 0.20, 0.15, 0.27, 0.04, 0.07],
  CAM: [0.12, 0.18, 0.32, 0.28, 0.04, 0.06],
  CM: [0.11, 0.12, 0.28, 0.20, 0.16, 0.13],
  CDM: [0.10, 0.06, 0.23, 0.13, 0.28, 0.20],
  LB: [0.24, 0.05, 0.18, 0.14, 0.25, 0.14],
  CB: [0.13, 0.03, 0.11, 0.06, 0.39, 0.28],
  RB: [0.24, 0.05, 0.18, 0.14, 0.25, 0.14],
  GK: [0.28, 0.22, 0.24, 0.08, 0.10, 0.08],
};

export function calculateOvr(pos: Position, stats: Stats): number {
  const arr = statsToArray(stats);
  const w = POSITION_WEIGHTS[pos];
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += arr[i] * w[i];
  return Math.max(35, Math.min(99, Math.round(sum)));
}

export const TACTIC_INFO: Record<
  TacticalStyle,
  { name: string; short: string; desc: string }
> = {
  POSSESSION: {
    name: '점유율 컨트롤',
    short: '점유율',
    desc: '짧은 패스와 하프스페이스 점유로 상대를 질식시키는 전술',
  },
  GEGENPRESS: {
    name: '게겐프레싱',
    short: '전방압박',
    desc: '높은 라인에서 볼을 탈취해 즉시 공격으로 전환 (체력 소모 큼)',
  },
  COUNTER: {
    name: '선수비 후역습',
    short: '역습',
    desc: '단단한 두 줄 수비 후 뒷공간을 빠르게 공략하는 실리 전술',
  },
  WING_CROSS: {
    name: '측면 크로스',
    short: '측면공격',
    desc: '풀백과 윙어의 오버래핑 및 박스 안 공중볼 집중 공략',
  },
  DIRECT_LONG: {
    name: '다이렉트 롱볼',
    short: '롱볼',
    desc: '피지컬 경합과 세컨드볼 회수를 중심으로 직선적 공격 전개',
  },
  FLUID_TRANSITION: {
    name: '유연한 전환',
    short: '전환',
    desc: '선수 개인의 창의성과 위치 스위칭에 자유를 주는 현대적 전술',
  },
};

export const TACTIC_LIST: TacticalStyle[] = [
  'POSSESSION',
  'GEGENPRESS',
  'COUNTER',
  'WING_CROSS',
  'DIRECT_LONG',
  'FLUID_TRANSITION',
];

export const COMPAT_META: Record<
  CompatibilityGrade,
  { label: string; ratingBonus: number; growthMult: number; trustDelta: number }
> = {
  S: { label: 'S (완벽)', ratingBonus: 0.45, growthMult: 1.22, trustDelta: 8 },
  A: { label: 'A (적합)', ratingBonus: 0.22, growthMult: 1.1, trustDelta: 4 },
  B: { label: 'B (무난)', ratingBonus: 0.0, growthMult: 1.0, trustDelta: 0 },
  C: { label: 'C (부조화)', ratingBonus: -0.32, growthMult: 0.8, trustDelta: -7 },
  D: { label: 'D (불협화음)', ratingBonus: -0.65, growthMult: 0.62, trustDelta: -14 },
};

// 30 distinct Player Roles across 10 positions
export const ROLES: RoleDef[] = [
  // ST
  {
    id: 'st_poacher',
    name: '라인브레이커',
    position: 'ST',
    description: '수비 뒷공간 침투와 간결한 마무리에 특화된 공격수',
    preferredStats: [0, 1],
    compat: { POSSESSION: 'B', GEGENPRESS: 'A', COUNTER: 'S', WING_CROSS: 'B', DIRECT_LONG: 'A', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'st_target',
    name: '타깃 포워드',
    position: 'ST',
    description: '압도적 피지컬과 공중전으로 박스 안을 지배하는 스트라이커',
    preferredStats: [1, 5],
    compat: { POSSESSION: 'D', GEGENPRESS: 'C', COUNTER: 'B', WING_CROSS: 'S', DIRECT_LONG: 'S', FLUID_TRANSITION: 'B' },
  },
  {
    id: 'st_false9',
    name: '펄스 나인',
    position: 'ST',
    description: '중원까지 내려와 연계하고 2선 침투 공간을 여는 지능형 9번',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'A', COUNTER: 'C', WING_CROSS: 'D', DIRECT_LONG: 'D', FLUID_TRANSITION: 'S' },
  },
  // LW
  {
    id: 'lw_inside',
    name: '인사이드 포워드',
    position: 'LW',
    description: '측면에서 중앙으로 접고 들어와 직접 득점을 노리는 윙어',
    preferredStats: [1, 3],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'S', WING_CROSS: 'C', DIRECT_LONG: 'C', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'lw_classic',
    name: '클래식 윙어',
    position: 'LW',
    description: '터치라인을 타며 빠른 돌파와 정교한 크로스를 공급',
    preferredStats: [0, 2],
    compat: { POSSESSION: 'B', GEGENPRESS: 'B', COUNTER: 'A', WING_CROSS: 'S', DIRECT_LONG: 'A', FLUID_TRANSITION: 'B' },
  },
  {
    id: 'lw_playmaker',
    name: '와이드 플레이메이커',
    position: 'LW',
    description: '측면에서 템포를 조절하고 킬패스로 경기를 조립',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'B', COUNTER: 'D', WING_CROSS: 'A', DIRECT_LONG: 'D', FLUID_TRANSITION: 'A' },
  },
  // RW
  {
    id: 'rw_inverted',
    name: '인버티드 윙어',
    position: 'RW',
    description: '안쪽으로 파고들며 슈팅과 컷백을 동시에 노리는 현대형 윙어',
    preferredStats: [0, 3],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'A', WING_CROSS: 'B', DIRECT_LONG: 'C', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'rw_raider',
    name: '스페이스 레이더',
    position: 'RW',
    description: '역습 시 폭발적 스피드로 빈 공간을 파고드는 직선형 윙어',
    preferredStats: [0, 1],
    compat: { POSSESSION: 'C', GEGENPRESS: 'A', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'S', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'rw_creator',
    name: '측면 크리에이터',
    position: 'RW',
    description: '하프스페이스에서 정교한 패스와 크로스를 배급',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'B', COUNTER: 'C', WING_CROSS: 'S', DIRECT_LONG: 'D', FLUID_TRANSITION: 'A' },
  },
  // CAM
  {
    id: 'cam_10',
    name: '클래식 10번',
    position: 'CAM',
    description: '최전방 바로 아래에서 결정적 스루패스로 수비를 해체',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'C', COUNTER: 'B', WING_CROSS: 'B', DIRECT_LONG: 'D', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'cam_shadow',
    name: '섀도 스트라이커',
    position: 'CAM',
    description: '2선에서 박스 안으로 늦게 침투해 직접 마무리하는 공격형 MF',
    preferredStats: [1, 0],
    compat: { POSSESSION: 'B', GEGENPRESS: 'S', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'A', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'cam_presser',
    name: '전방 압박 메짤라',
    position: 'CAM',
    description: '왕성한 활동량으로 상대 빌드업을 최전선에서 끊어내는 역할',
    preferredStats: [5, 2],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'A', WING_CROSS: 'B', DIRECT_LONG: 'B', FLUID_TRANSITION: 'A' },
  },
  // CM
  {
    id: 'cm_b2b',
    name: '박스 투 박스',
    position: 'CM',
    description: '공수를 90분 내내 오가며 팀의 엔진 역할을 수행',
    preferredStats: [5, 2],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'A', WING_CROSS: 'A', DIRECT_LONG: 'A', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'cm_dlp',
    name: '딥라잉 플레이메이커',
    position: 'CM',
    description: '후방에서 정확한 롱·숏패스로 경기의 리듬을 지휘',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'C', COUNTER: 'A', WING_CROSS: 'A', DIRECT_LONG: 'B', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'cm_ballwin',
    name: '볼위닝 미드필더',
    position: 'CM',
    description: '거친 태클과 피지컬로 중원 주도권을 빼앗아 오는 파이터',
    preferredStats: [4, 5],
    compat: { POSSESSION: 'D', GEGENPRESS: 'S', COUNTER: 'S', WING_CROSS: 'B', DIRECT_LONG: 'S', FLUID_TRANSITION: 'C' },
  },
  // CDM
  {
    id: 'cdm_anchor',
    name: '앵커맨',
    position: 'CDM',
    description: '포백 바로 앞에서 자리를 지키며 상대 공격의 맥을 차단',
    preferredStats: [4, 5],
    compat: { POSSESSION: 'B', GEGENPRESS: 'A', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'S', FLUID_TRANSITION: 'B' },
  },
  {
    id: 'cdm_regista',
    name: '레지스타',
    position: 'CDM',
    description: '수비진 앞에서 압박을 벗겨내고 전방으로 패스를 뿌리는 사령관',
    preferredStats: [2, 4],
    compat: { POSSESSION: 'S', GEGENPRESS: 'B', COUNTER: 'C', WING_CROSS: 'B', DIRECT_LONG: 'D', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'cdm_destroyer',
    name: '디스트로이어',
    position: 'CDM',
    description: '넓은 범위를 커버하며 강한 몸싸움으로 역습을 원천 봉쇄',
    preferredStats: [5, 4],
    compat: { POSSESSION: 'C', GEGENPRESS: 'S', COUNTER: 'S', WING_CROSS: 'B', DIRECT_LONG: 'S', FLUID_TRANSITION: 'B' },
  },
  // LB
  {
    id: 'lb_wingback',
    name: '공격형 윙백',
    position: 'LB',
    description: '측면을 폭넓게 오르내리며 크로스와 오버래핑으로 공격 가담',
    preferredStats: [0, 2],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'B', WING_CROSS: 'S', DIRECT_LONG: 'C', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'lb_inverted',
    name: '인버티드 풀백',
    position: 'LB',
    description: '공격 시 중원으로 좁혀 들어와 수적 우위를 만드는 전술형 풀백',
    preferredStats: [2, 4],
    compat: { POSSESSION: 'S', GEGENPRESS: 'A', COUNTER: 'D', WING_CROSS: 'D', DIRECT_LONG: 'D', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'lb_lockdown',
    name: '수비형 풀백',
    position: 'LB',
    description: '상대 에이스 윙어를 1대1로 지워버리는 철벽 수비수',
    preferredStats: [4, 5],
    compat: { POSSESSION: 'C', GEGENPRESS: 'B', COUNTER: 'S', WING_CROSS: 'B', DIRECT_LONG: 'S', FLUID_TRANSITION: 'C' },
  },
  // CB
  {
    id: 'cb_bpd',
    name: '볼 플레잉 디펜더',
    position: 'CB',
    description: '침착한 빌드업과 전진 패스로 후방 기점이 되는 센터백',
    preferredStats: [4, 2],
    compat: { POSSESSION: 'S', GEGENPRESS: 'A', COUNTER: 'B', WING_CROSS: 'B', DIRECT_LONG: 'C', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'cb_stopper',
    name: '파이터 스토퍼',
    position: 'CB',
    description: '압도적 피지컬과 공중전으로 페널티박스를 요새화',
    preferredStats: [4, 5],
    compat: { POSSESSION: 'D', GEGENPRESS: 'B', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'S', FLUID_TRANSITION: 'C' },
  },
  {
    id: 'cb_cover',
    name: '커버형 스위퍼',
    position: 'CB',
    description: '빠른 발과 예측력으로 하이 라인의 뒷공간을 완벽하게 커버',
    preferredStats: [0, 4],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'A', WING_CROSS: 'B', DIRECT_LONG: 'B', FLUID_TRANSITION: 'A' },
  },
  // RB
  {
    id: 'rb_wingback',
    name: '오버래핑 윙백',
    position: 'RB',
    description: '지치지 않는 체력으로 우측 측면을 지배하는 공격적 풀백',
    preferredStats: [0, 5],
    compat: { POSSESSION: 'A', GEGENPRESS: 'S', COUNTER: 'B', WING_CROSS: 'S', DIRECT_LONG: 'B', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'rb_inverted',
    name: '인버티드 풀백',
    position: 'RB',
    description: '중원 빌드업에 가담해 패스 줄기를 열어주는 지능형 풀백',
    preferredStats: [2, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'A', COUNTER: 'D', WING_CROSS: 'D', DIRECT_LONG: 'D', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'rb_lockdown',
    name: '스토퍼 풀백',
    position: 'RB',
    description: '강력한 대인 방어로 우측 측면을 원천 봉쇄',
    preferredStats: [4, 5],
    compat: { POSSESSION: 'C', GEGENPRESS: 'B', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'S', FLUID_TRANSITION: 'C' },
  },
  // GK
  {
    id: 'gk_sweeper',
    name: '스위퍼 키퍼',
    position: 'GK',
    description: '박스 밖까지 커버하고 정확한 발밑 배급으로 빌드업을 시작',
    preferredStats: [0, 3],
    compat: { POSSESSION: 'S', GEGENPRESS: 'S', COUNTER: 'B', WING_CROSS: 'B', DIRECT_LONG: 'C', FLUID_TRANSITION: 'S' },
  },
  {
    id: 'gk_shotstopper',
    name: '슈퍼 샷스토퍼',
    position: 'GK',
    description: '동물적인 반사신경으로 불가능해 보이는 유효슈팅을 걷어냄',
    preferredStats: [0, 1],
    compat: { POSSESSION: 'B', GEGENPRESS: 'A', COUNTER: 'S', WING_CROSS: 'A', DIRECT_LONG: 'A', FLUID_TRANSITION: 'A' },
  },
  {
    id: 'gk_commander',
    name: '박스 지배자',
    position: 'GK',
    description: '탁월한 위치선정과 공중볼 장악으로 크로스·세트피스를 무력화',
    preferredStats: [2, 4],
    compat: { POSSESSION: 'C', GEGENPRESS: 'B', COUNTER: 'A', WING_CROSS: 'S', DIRECT_LONG: 'S', FLUID_TRANSITION: 'B' },
  },
];

export function getRolesForPosition(pos: Position): RoleDef[] {
  return ROLES.filter((r) => r.position === pos);
}

export function getRoleById(roleId: string): RoleDef {
  return ROLES.find((r) => r.id === roleId) ?? ROLES[0];
}

export const TRAITS: Record<TraitId, TraitDef> = {
  BIG_GAME_HUNTER: {
    id: 'BIG_GAME_HUNTER',
    name: '빅게임 헌터',
    shortDesc: '큰 무대에서 강심장',
    upside: '빅매치 클러치 성공률 +12%',
    downside: '일반 리그 경기 평균 평점 -0.15',
    category: 'DOUBLE_EDGED',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  GLASS_GENIUS: {
    id: 'GLASS_GENIUS',
    name: '유리몸 천재',
    shortDesc: '눈부신 재능과 연약한 신체',
    upside: '모든 스탯 성장 속도 +28%',
    downside: '피로·부상 위험 누적 1.55배',
    category: 'DOUBLE_EDGED',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  PRESS_RESISTANT: {
    id: 'PRESS_RESISTANT',
    name: '탈압박 장인',
    shortDesc: '좁은 공간에서도 공을 지킴',
    upside: '전방압박 팀 상대 평점 +0.5, 패스·드리블 성공 +8%',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF'],
  },
  ONE_CLUB_LOYAL: {
    id: 'ONE_CLUB_LOYAL',
    name: '원클럽 충성파',
    shortDesc: '구단 팬들의 절대적 지지',
    upside: '같은 팀 3시즌+ 시 신뢰도 하한 55 보장, 명성 보너스',
    downside: '이적 시 첫 반기 적응 패널티 강화',
    category: 'DOUBLE_EDGED',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  SET_PIECE_MASTER: {
    id: 'SET_PIECE_MASTER',
    name: '데드볼 스페셜리스트',
    shortDesc: '프리킥·코너킥 전담 키커',
    upside: '시즌 골/도움 +3~5 보너스, 빅매치 세트피스 선택지 강화',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF'],
  },
  IRON_LUNGS: {
    id: 'IRON_LUNGS',
    name: '강철 심폐',
    shortDesc: '90분 내내 지치지 않는 체력',
    upside: '피로 누적 -30%, 고강도 훈련 부상 위험 대폭 감소',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  ICE_FINISHER: {
    id: 'ICE_FINISHER',
    name: '얼음장 같은 마무리',
    shortDesc: '일대일 찬스에서 흔들리지 않음',
    upside: '슈팅 관련 클러치 성공률 +10%, xG 초과득점 증가',
    category: 'POSITIVE',
    groups: ['FW', 'MF'],
  },
  LOCKER_LEADER: {
    id: 'LOCKER_LEADER',
    name: '라커룸 리더',
    shortDesc: '팀 분위기를 끌어올리는 주장감',
    upside: '감독 신뢰도 하락 -40%, 슬럼프 회복 속도 2배',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  DEFENSIVE_GENERAL: {
    id: 'DEFENSIVE_GENERAL',
    name: '수비 라인 지휘관',
    shortDesc: '팀 전체의 수비 조직력 상승',
    upside: '클린시트·태클 지표 +18%, 올해의 수비수 가산점',
    category: 'POSITIVE',
    groups: ['DF', 'MF'],
  },
  COUNTER_SPEAR: {
    id: 'COUNTER_SPEAR',
    name: '역습의 창',
    shortDesc: '전환 순간 폭발적인 가속력',
    upside: '역습/전환 전술 시 평점 +0.35, 돌파 클러치 +9%',
    category: 'POSITIVE',
    groups: ['FW', 'MF'],
  },
  AERIAL_DOMINATOR: {
    id: 'AERIAL_DOMINATOR',
    name: '공중전 괴물',
    shortDesc: '세트피스와 크로스의 지배자',
    upside: '공중 경합 +15%, 피지컬 컷라인 패널티 완화',
    category: 'POSITIVE',
    groups: ['FW', 'DF', 'GK'],
  },
  SUPER_STOPPER: {
    id: 'SUPER_STOPPER',
    name: '승부차기 수호신',
    shortDesc: '위기일수록 빛나는 선방 본능',
    upside: 'GK 선방률·xGA 방어 +15%, 빅매치 선방 +12%',
    category: 'POSITIVE',
    groups: ['GK'],
  },
  TACTICAL_CHAMELEON: {
    id: 'TACTICAL_CHAMELEON',
    name: '전술 카멜레온',
    shortDesc: '어떤 감독 밑에서도 살아남음',
    upside: '전술 궁합 1단계 상향 적용, 역할 변경 훈련 2배 빠름',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  MEDIA_DARLING: {
    id: 'MEDIA_DARLING',
    name: '스포트라이트',
    shortDesc: '화제성과 스타성을 겸비',
    upside: '발롱도르·개인상 투표 가산 +12%, 스폰서 수입 증가',
    downside: '평점 6.5 미만 시 신뢰도·폼 추가 하락',
    category: 'DOUBLE_EDGED',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  TRAINING_MANIAC: {
    id: 'TRAINING_MANIAC',
    name: '훈련장 지박령',
    shortDesc: '남들 쉴 때도 남아서 연습',
    upside: '집중 육성 스탯 성장 +20%',
    downside: '시즌당 기본 피로도 +8 추가',
    category: 'DOUBLE_EDGED',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
  LATE_CLUTCH: {
    id: 'LATE_CLUTCH',
    name: '후반 80분의 사나이',
    shortDesc: '막판 집중력이 극대화됨',
    upside: '빅매치 3턴(막판) 모든 선택지 성공률 +15%',
    category: 'POSITIVE',
    groups: ['FW', 'MF', 'DF', 'GK'],
  },
};

// City-Based Semi-Real Leagues (Copyright-Safe & Instantly Recognizable)
export const LEAGUES: Record<string, League> = {
  kr_youth: {
    id: 'kr_youth',
    name: '전국 고교 리그',
    country: '대한민국',
    tier: 5,
    reputation: 22,
    styleLabel: '유망주 등용문',
    requiredStatIndices: [0, 5],
    cutlineThreshold: 32,
    cutlinePenaltyDesc: '기본 체력·스피드 부족으로 고교 무대에서도 고전',
    wageMultiplier: 0,
  },
  kr_d2: {
    id: 'kr_d2',
    name: 'K리그 2부',
    country: '대한민국',
    tier: 4,
    reputation: 44,
    styleLabel: '활동량·투지',
    requiredStatIndices: [5, 0],
    cutlineThreshold: 40,
    cutlinePenaltyDesc: '거친 하부리그 몸싸움에 밀려 평점 저하',
    wageMultiplier: 1.0,
  },
  kr_d1: {
    id: 'kr_d1',
    name: 'K리그 1부',
    country: '대한민국',
    tier: 3,
    reputation: 62,
    styleLabel: '조직·전환',
    requiredStatIndices: [0, 2],
    cutlineThreshold: 54,
    cutlinePenaltyDesc: '빠른 공수 전환 템포에 적응 지연',
    wageMultiplier: 1.8,
  },
  eu_championship: {
    id: 'eu_championship',
    name: '잉글랜드 2부',
    country: '잉글랜드',
    tier: 3,
    reputation: 67,
    styleLabel: '고강도 피지컬',
    requiredStatIndices: [5, 0],
    cutlineThreshold: 60,
    cutlinePenaltyDesc: '주 2회 빡빡한 일정과 거친 태클에 부상 위험 급증',
    wageMultiplier: 3.5,
  },
  eu_ere: {
    id: 'eu_ere',
    name: '네덜란드·포르투갈 1부',
    country: '유럽 중견',
    tier: 2,
    reputation: 76,
    styleLabel: '기술·유망주 육성',
    requiredStatIndices: [3, 2],
    cutlineThreshold: 64,
    cutlinePenaltyDesc: '기술적 압박 속에서 볼 키핑 미숙 노출',
    wageMultiplier: 5.0,
  },
  fr_gallia: {
    id: 'fr_gallia',
    name: '프랑스 1부',
    country: '프랑스',
    tier: 1,
    reputation: 84,
    styleLabel: '스피드·일대일',
    requiredStatIndices: [0, 3],
    cutlineThreshold: 70,
    cutlinePenaltyDesc: '폭발적인 개인기·스피드 싸움에서 열세',
    wageMultiplier: 8.5,
  },
  de_liga: {
    id: 'de_liga',
    name: '독일 1부',
    country: '독일',
    tier: 1,
    reputation: 88,
    styleLabel: '압박·활동량',
    requiredStatIndices: [0, 5],
    cutlineThreshold: 72,
    cutlinePenaltyDesc: '고속 압박 템포에 후반전 피로 급증',
    wageMultiplier: 10.5,
  },
  it_calcio: {
    id: 'it_calcio',
    name: '이탈리아 1부',
    country: '이탈리아',
    tier: 1,
    reputation: 89,
    styleLabel: '전술·수비 조직',
    requiredStatIndices: [4, 2],
    cutlineThreshold: 66,
    cutlinePenaltyDesc: '촘촘한 수비 블록과 전술 요구치에 막혀 신뢰도 하락',
    wageMultiplier: 10.0,
  },
  es_primera: {
    id: 'es_primera',
    name: '스페인 1부',
    country: '스페인',
    tier: 1,
    reputation: 94,
    styleLabel: '기술·점유율',
    requiredStatIndices: [2, 3],
    cutlineThreshold: 74,
    cutlinePenaltyDesc: '정교한 패스 템포 미달로 턴오버 증가',
    wageMultiplier: 13.5,
  },
  en_prime: {
    id: 'en_prime',
    name: '잉글랜드 1부',
    country: '잉글랜드',
    tier: 1,
    reputation: 97,
    styleLabel: '최고 강도 피지컬·속도',
    requiredStatIndices: [5, 0],
    cutlineThreshold: 75,
    cutlinePenaltyDesc: '세계 최고 강도의 몸싸움과 압박에 부상·평점 이중 타격',
    wageMultiplier: 16.5,
  },
};

// City-Based Semi-Real Clubs (Copyright-Safe & Instantly Evocative)
export const INITIAL_CLUBS: Club[] = [
  // High School Youth (Tier 5)
  { id: 'kr_hs_seoul', name: '서울 중앙고', shortName: 'JAG', leagueId: 'kr_youth', primaryColor: '#1E40AF', secondaryColor: '#EFF6FF', reputation: 24, tactic: 'FLUID_TRANSITION', managerName: '한상호', avgOvr: 44, financeTier: 1, continentalCup: 'NONE', youthFocus: true },
  { id: 'kr_hs_suwon', name: '수원 매탄유스', shortName: 'MTU', leagueId: 'kr_youth', primaryColor: '#1D4ED8', secondaryColor: '#DBEAFE', reputation: 26, tactic: 'POSSESSION', managerName: '최진철', avgOvr: 45, financeTier: 1, continentalCup: 'NONE', youthFocus: true },
  { id: 'kr_hs_pohang', name: '포항 스틸유스', shortName: 'PSU', leagueId: 'kr_youth', primaryColor: '#881337', secondaryColor: '#FFF1F2', reputation: 25, tactic: 'GEGENPRESS', managerName: '박태하', avgOvr: 45, financeTier: 1, continentalCup: 'NONE', youthFocus: true },

  // K League 2 (Tier 4)
  { id: 'kr_busan_m', name: '부산 아이파크스', shortName: 'BSN', leagueId: 'kr_d2', primaryColor: '#1B4D7E', secondaryColor: '#E5EEF6', reputation: 42, tactic: 'COUNTER', managerName: '강태훈', avgOvr: 53, financeTier: 1, continentalCup: 'NONE' },
  { id: 'kr_chungnam', name: '아산 블루스', shortName: 'ASN', leagueId: 'kr_d2', primaryColor: '#226655', secondaryColor: '#E7F4F0', reputation: 40, tactic: 'DIRECT_LONG', managerName: '박철수', avgOvr: 52, financeTier: 1, continentalCup: 'NONE' },
  { id: 'kr_seongnam_c', name: '성남 블랙스', shortName: 'SNM', leagueId: 'kr_d2', primaryColor: '#2B2F3A', secondaryColor: '#E8E9EC', reputation: 44, tactic: 'WING_CROSS', managerName: '이진우', avgOvr: 55, financeTier: 1, continentalCup: 'NONE', youthFocus: true },
  { id: 'kr_bucheon_f', name: '부천 레드', shortName: 'BCN', leagueId: 'kr_d2', primaryColor: '#9E2A2B', secondaryColor: '#F8E7E7', reputation: 42, tactic: 'GEGENPRESS', managerName: '최성민', avgOvr: 54, financeTier: 1, continentalCup: 'NONE' },

  // K League 1 (Tier 3)
  { id: 'kr_seoul_m', name: '서울 캐피탈 FC', shortName: 'SEO', leagueId: 'kr_d1', primaryColor: '#9B1D26', secondaryColor: '#1E1E1E', reputation: 64, tactic: 'POSSESSION', managerName: '김도현', avgOvr: 64, financeTier: 2, continentalCup: 'ASIAN' },
  { id: 'kr_ulsan_t', name: '울산 호랑이', shortName: 'ULS', leagueId: 'kr_d1', primaryColor: '#154384', secondaryColor: '#E6B422', reputation: 68, tactic: 'FLUID_TRANSITION', managerName: '정우성', avgOvr: 66, financeTier: 2, continentalCup: 'ASIAN' },
  { id: 'kr_pohang_f', name: '포항 스틸러스', shortName: 'POH', leagueId: 'kr_d1', primaryColor: '#7A1623', secondaryColor: '#242424', reputation: 63, tactic: 'GEGENPRESS', managerName: '서민재', avgOvr: 63, financeTier: 2, continentalCup: 'ASIAN', youthFocus: true },
  { id: 'kr_gwangju_p', name: '광주 골드', shortName: 'GWJ', leagueId: 'kr_d1', primaryColor: '#C47D12', secondaryColor: '#3B2108', reputation: 59, tactic: 'POSSESSION', managerName: '윤정환', avgOvr: 61, financeTier: 1, continentalCup: 'NONE', youthFocus: true },
  { id: 'kr_incheon_h', name: '인천 유나이티드 FC', shortName: 'INC', leagueId: 'kr_d1', primaryColor: '#1D4E89', secondaryColor: '#161B22', reputation: 58, tactic: 'COUNTER', managerName: '조영광', avgOvr: 60, financeTier: 1, continentalCup: 'NONE' },

  // England 2nd (Tier 3)
  { id: 'uk_leeds_w', name: '리즈 화이트', shortName: 'LDS', leagueId: 'eu_championship', primaryColor: '#2C4270', secondaryColor: '#F3D04B', reputation: 69, tactic: 'GEGENPRESS', managerName: '마커스 베넷', avgOvr: 68, financeTier: 2, continentalCup: 'NONE' },
  { id: 'uk_bristol_r', name: '브리스톨 시티즌', shortName: 'BRS', leagueId: 'eu_championship', primaryColor: '#A62639', secondaryColor: '#F4F1EA', reputation: 64, tactic: 'DIRECT_LONG', managerName: '폴 헨더슨', avgOvr: 65, financeTier: 2, continentalCup: 'NONE' },
  { id: 'uk_norwich_c', name: '노리치 옐로', shortName: 'NOR', leagueId: 'eu_championship', primaryColor: '#1E6B45', secondaryColor: '#E5B82A', reputation: 66, tactic: 'POSSESSION', managerName: '올리버 그랜트', avgOvr: 66, financeTier: 2, continentalCup: 'NONE', youthFocus: true },
  { id: 'uk_coventry_s', name: '코번트리 스카이', shortName: 'COV', leagueId: 'eu_championship', primaryColor: '#2E77A8', secondaryColor: '#EAF3F8', reputation: 63, tactic: 'WING_CROSS', managerName: '개러스 도일', avgOvr: 64, financeTier: 2, continentalCup: 'NONE' },

  // Netherlands / Portugal 1st (Tier 2 — Talent Factories)
  { id: 'nl_amsterdam', name: '암스테르담 유스', shortName: 'AMS', leagueId: 'eu_ere', primaryColor: '#B52028', secondaryColor: '#FAF9F6', reputation: 80, tactic: 'POSSESSION', managerName: '헨드릭 반더벤', avgOvr: 75, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },
  { id: 'nl_eindhoven', name: '에인트호번 레드', shortName: 'EIN', leagueId: 'eu_ere', primaryColor: '#A91D22', secondaryColor: '#222222', reputation: 78, tactic: 'FLUID_TRANSITION', managerName: '피터 드용', avgOvr: 74, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },
  { id: 'pt_lisbon_e', name: '리스본 이글스', shortName: 'LIS', leagueId: 'eu_ere', primaryColor: '#B81D24', secondaryColor: '#F8F5EE', reputation: 81, tactic: 'GEGENPRESS', managerName: '루이스 알메이다', avgOvr: 76, financeTier: 3, continentalCup: 'CHAMPIONS', youthFocus: true },
  { id: 'pt_porto_d', name: '포르투 블루', shortName: 'POR', leagueId: 'eu_ere', primaryColor: '#16468C', secondaryColor: '#F4F7FC', reputation: 80, tactic: 'COUNTER', managerName: '디오구 멘데스', avgOvr: 76, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },
  { id: 'be_bruges', name: '브뤼헤 블루블랙', shortName: 'BRU', leagueId: 'eu_ere', primaryColor: '#1E3A6D', secondaryColor: '#111111', reputation: 74, tactic: 'WING_CROSS', managerName: '얀 베르통', avgOvr: 72, financeTier: 2, continentalCup: 'EUROPA', youthFocus: true },

  // France 1st (Tier 1)
  { id: 'fr_paris', name: '파리 생클루', shortName: 'PAR', leagueId: 'fr_gallia', primaryColor: '#13294B', secondaryColor: '#C82333', reputation: 93, tactic: 'POSSESSION', managerName: '로랑 뒤퐁', avgOvr: 86, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'fr_monaco', name: '모나코 로열', shortName: 'MON', leagueId: 'fr_gallia', primaryColor: '#B91C2E', secondaryColor: '#F8F7F2', reputation: 82, tactic: 'FLUID_TRANSITION', managerName: '앙투안 모로', avgOvr: 79, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },
  { id: 'fr_lille', name: '릴 도그스', shortName: 'LIL', leagueId: 'fr_gallia', primaryColor: '#A61C2B', secondaryColor: '#1D3354', reputation: 80, tactic: 'COUNTER', managerName: '세바스티앙 르루', avgOvr: 77, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },
  { id: 'fr_lyon', name: '리옹 올랭피크', shortName: 'LYO', leagueId: 'fr_gallia', primaryColor: '#1D428A', secondaryColor: '#C8102E', reputation: 81, tactic: 'WING_CROSS', managerName: '마티외 베르나르', avgOvr: 78, financeTier: 3, continentalCup: 'NONE' },

  // Germany 1st (Tier 1)
  { id: 'de_munich', name: '뮌헨 레드', shortName: 'MUN', leagueId: 'de_liga', primaryColor: '#B5172C', secondaryColor: '#F6F4EE', reputation: 95, tactic: 'GEGENPRESS', managerName: '율리안 크라우스', avgOvr: 88, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'de_dortmund', name: '도르트문트 옐로', shortName: 'DOR', leagueId: 'de_liga', primaryColor: '#B88900', secondaryColor: '#1A1A1A', reputation: 89, tactic: 'FLUID_TRANSITION', managerName: '니클라스 슈미트', avgOvr: 83, financeTier: 4, continentalCup: 'CHAMPIONS', youthFocus: true },
  { id: 'de_leverkusen', name: '레버쿠젠 블랙레드', shortName: 'LEV', leagueId: 'de_liga', primaryColor: '#991B1B', secondaryColor: '#141414', reputation: 87, tactic: 'POSSESSION', managerName: '하비에르 솔라', avgOvr: 83, financeTier: 4, continentalCup: 'CHAMPIONS' },
  { id: 'de_frankfurt', name: '프랑크푸르트 이글스', shortName: 'FRA', leagueId: 'de_liga', primaryColor: '#232323', secondaryColor: '#B8292F', reputation: 82, tactic: 'COUNTER', managerName: '토비아스 바그너', avgOvr: 79, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },

  // Italy 1st (Tier 1)
  { id: 'it_milan_blue', name: '밀라노 블루', shortName: 'MIB', leagueId: 'it_calcio', primaryColor: '#134074', secondaryColor: '#111111', reputation: 92, tactic: 'WING_CROSS', managerName: '시모네 발렌티', avgOvr: 86, financeTier: 4, continentalCup: 'CHAMPIONS' },
  { id: 'it_milan_red', name: '밀라노 레드', shortName: 'MIR', leagueId: 'it_calcio', primaryColor: '#A61C28', secondaryColor: '#171717', reputation: 89, tactic: 'FLUID_TRANSITION', managerName: '마르코 로시', avgOvr: 84, financeTier: 4, continentalCup: 'CHAMPIONS' },
  { id: 'it_turin', name: '토리노 화이트', shortName: 'TUR', leagueId: 'it_calcio', primaryColor: '#1F2421', secondaryColor: '#F5F3EC', reputation: 88, tactic: 'COUNTER', managerName: '안드레아 콘티', avgOvr: 83, financeTier: 4, continentalCup: 'EUROPA' },
  { id: 'it_naples', name: '나폴리 스카이', shortName: 'NAP', leagueId: 'it_calcio', primaryColor: '#1C6EA4', secondaryColor: '#F2F8FC', reputation: 86, tactic: 'POSSESSION', managerName: '로렌초 모레티', avgOvr: 82, financeTier: 3, continentalCup: 'EUROPA' },
  { id: 'it_bergamo', name: '베르가모 블루', shortName: 'BER', leagueId: 'it_calcio', primaryColor: '#1A3A6E', secondaryColor: '#1C1C1C', reputation: 84, tactic: 'GEGENPRESS', managerName: '잔루카 페리', avgOvr: 80, financeTier: 3, continentalCup: 'EUROPA', youthFocus: true },

  // Spain 1st (Tier 1)
  { id: 'es_madrid_r', name: '마드리드 로열', shortName: 'RMD', leagueId: 'es_primera', primaryColor: '#2B3A67', secondaryColor: '#C59B27', reputation: 98, tactic: 'FLUID_TRANSITION', managerName: '카를로스 안첼', avgOvr: 90, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'es_catalonia', name: '바르셀로나 블라우', shortName: 'BAR', leagueId: 'es_primera', primaryColor: '#173F7A', secondaryColor: '#A51C30', reputation: 96, tactic: 'POSSESSION', managerName: '미겔 에르난데스', avgOvr: 88, financeTier: 5, continentalCup: 'CHAMPIONS', youthFocus: true },
  { id: 'es_atleti', name: '마드리드 아틀레티', shortName: 'ATM', leagueId: 'es_primera', primaryColor: '#B5202A', secondaryColor: '#1C355E', reputation: 90, tactic: 'COUNTER', managerName: '디에고 로메로', avgOvr: 85, financeTier: 4, continentalCup: 'CHAMPIONS' },
  { id: 'es_basque', name: '빌바오 레드', shortName: 'BIL', leagueId: 'es_primera', primaryColor: '#AE1F24', secondaryColor: '#1E1E1E', reputation: 83, tactic: 'DIRECT_LONG', managerName: '이냐키 살라자르', avgOvr: 80, financeTier: 3, continentalCup: 'EUROPA' },
  { id: 'es_sevilla', name: '세비야 화이트', shortName: 'SEV', leagueId: 'es_primera', primaryColor: '#A31B24', secondaryColor: '#F7F5EF', reputation: 81, tactic: 'WING_CROSS', managerName: '알바로 나바로', avgOvr: 78, financeTier: 3, continentalCup: 'NONE' },

  // England 1st (Tier 1)
  { id: 'en_man_sky', name: '맨체스터 블루', shortName: 'MCB', leagueId: 'en_prime', primaryColor: '#2E7DAF', secondaryColor: '#EBF4FA', reputation: 97, tactic: 'POSSESSION', managerName: '페드로 과르디', avgOvr: 90, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'en_london_c', name: '런던 캐논스', shortName: 'LDC', leagueId: 'en_prime', primaryColor: '#B71C24', secondaryColor: '#F5F2EA', reputation: 95, tactic: 'GEGENPRESS', managerName: '미카엘 아테라', avgOvr: 88, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'en_mersey', name: '리버풀 레드', shortName: 'LVR', leagueId: 'en_prime', primaryColor: '#A81722', secondaryColor: '#124634', reputation: 95, tactic: 'GEGENPRESS', managerName: '아르네 슬로터', avgOvr: 88, financeTier: 5, continentalCup: 'CHAMPIONS' },
  { id: 'en_man_red', name: '맨체스터 레드', shortName: 'MCR', leagueId: 'en_prime', primaryColor: '#AD1C24', secondaryColor: '#1E1E1E', reputation: 91, tactic: 'COUNTER', managerName: '루벤 아모르', avgOvr: 84, financeTier: 5, continentalCup: 'EUROPA' },
  { id: 'en_north_l', name: '북런던 화이트', shortName: 'NLW', leagueId: 'en_prime', primaryColor: '#1A2D4F', secondaryColor: '#F5F5F0', reputation: 89, tactic: 'FLUID_TRANSITION', managerName: '안젤로 포스', avgOvr: 83, financeTier: 4, continentalCup: 'EUROPA' },
  { id: 'en_brighton', name: '브라이턴 시걸스', shortName: 'BHA', leagueId: 'en_prime', primaryColor: '#195AA6', secondaryColor: '#F5F7FA', reputation: 83, tactic: 'POSSESSION', managerName: '파비안 휠러', avgOvr: 79, financeTier: 3, continentalCup: 'NONE', youthFocus: true },
  { id: 'en_newcastle', name: '뉴캐슬 블랙화이트', shortName: 'NEW', leagueId: 'en_prime', primaryColor: '#1D1F21', secondaryColor: '#F4F4F0', reputation: 86, tactic: 'DIRECT_LONG', managerName: '에드워드 하우', avgOvr: 82, financeTier: 4, continentalCup: 'EUROPA' },
];

export function cloneInitialClubs(): Record<string, Club> {
  const map: Record<string, Club> = {};
  for (const c of INITIAL_CLUBS) {
    map[c.id] = { ...c };
  }
  return map;
}

export const MANAGER_NAME_POOL = [
  '안토니오 베르디',
  '마르셀로 비엘사노',
  '루카스 바우어',
  '세르히오 델가도',
  '데클런 모리슨',
  '장-뤽 페로',
  '김태영',
  '이승준',
  '파올로 디마르코',
  '라파엘 산토스',
];

export interface StaffTierInfo {
  tier: 0 | 1 | 2 | 3;
  name: string;
  annualCost: number; // 억 KRW (for agent: % of wage instead!)
  agentFeePct?: number;
  summary: string;
}

export const STAFF_CATALOG: Record<'agent' | 'coach' | 'medical' | 'pr', StaffTierInfo[]> = {
  agent: [
    { tier: 0, name: '무소속 (직접 협상)', annualCost: 0, agentFeePct: 0, summary: '수수료 없음 · 협상 인내심 3턴' },
    { tier: 1, name: '국내 로컬 에이전트', annualCost: 0, agentFeePct: 5, summary: '연봉 5% 수수료 · 오퍼 질 소폭 상승' },
    { tier: 2, name: '유럽 전문 에이전시', annualCost: 0, agentFeePct: 9, summary: '연봉 9% · 협상 +1턴 · 해외 상위리그 오퍼↑' },
    { tier: 3, name: '슈퍼 에이전트', annualCost: 0, agentFeePct: 14, summary: '연봉 14% · 협상 +2턴 · 빅클럽·바이아웃 설득력 극대화' },
  ],
  coach: [
    { tier: 0, name: '구단 기본 훈련', annualCost: 0, summary: '추가 비용 없음 · 기본 성장률' },
    { tier: 1, name: '개인 전담 트레이너', annualCost: 0.6, summary: '연 0.6억 · 성장 +8%' },
    { tier: 2, name: '전술·기술 분석 코치', annualCost: 2.2, summary: '연 2.2억 · 성장 +16% · 역할 변경 2배 빠름' },
    { tier: 3, name: '월드클래스 전담 사단', annualCost: 6.5, summary: '연 6.5억 · 성장 +24% · 약점 컷라인 패널티 완화' },
  ],
  medical: [
    { tier: 0, name: '구단 의무실 의존', annualCost: 0, summary: '추가 비용 없음 · 기본 회복' },
    { tier: 1, name: '개인 물리치료사', annualCost: 0.5, summary: '연 0.5억 · 반시즌 피로 -7 · 부상률 -18%' },
    { tier: 2, name: '스포츠 메디컬 팀', annualCost: 2.0, summary: '연 2.0억 · 반시즌 피로 -14 · 부상률 -36%' },
    { tier: 3, name: '최첨단 바이오 리커버리', annualCost: 5.5, summary: '연 5.5억 · 부상률 -54% · 30대 노쇠 속도 절반' },
  ],
  pr: [
    { tier: 0, name: 'PR 미운용', annualCost: 0, summary: '추가 비용 없음' },
    { tier: 1, name: 'SNS·미디어 매니저', annualCost: 0.5, summary: '연 0.5억 · 후원 최대 0.9억' },
    { tier: 2, name: '글로벌 브랜딩 팀', annualCost: 2.5, summary: '연 2.5억 · 후원 최대 4.2억' },
    { tier: 3, name: '월드와이드 아이콘 에이전시', annualCost: 7.0, summary: '연 7.0억 · 후원 최대 13억' },
  ],
};

export interface ScenarioDef {
  id: ScenarioId;
  title: string;
  subtitle: string;
  difficultyTag: string;
  objectiveText: string;
  deadlineSeasons: number;
  startAge: number;
  startClubId: string;
  startSquadRole: 'KEY' | 'STARTER' | 'ROTATION' | 'BENCH';
  startOvrBonus: number;
  startWealth: number;
  forcedNationality?: 'KR';
  forcedTrait?: TraitId;
  lockTransfers?: boolean;
  startTrust?: number;
  startRoleId?: string;
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'MIRACLE_4TH',
    title: '4부리그의 기적',
    subtitle: '22세 무명, 자산 0원. 늦깎이의 반란',
    difficultyTag: '어려움',
    objectiveText: '7시즌 안에 유럽 5대 리그(Tier 1) 구단 주전 계약 체결',
    deadlineSeasons: 7,
    startAge: 22,
    startClubId: 'kr_chungnam',
    startSquadRole: 'ROTATION',
    startOvrBonus: 2,
    startWealth: 0,
  },
  {
    id: 'GLASS_GENIUS',
    title: '유리몸 천재',
    subtitle: '폭발적 재능, 하지만 무릎은 시한폭탄',
    difficultyTag: '매우 어려움',
    objectiveText: '유리몸 특성으로 28세 전 유러피언 챔피언스 컵 우승 또는 OVR 88 달성',
    deadlineSeasons: 10,
    startAge: 18,
    startClubId: 'nl_amsterdam',
    startSquadRole: 'ROTATION',
    startOvrBonus: 14,
    startWealth: 1.5,
    forcedTrait: 'GLASS_GENIUS',
  },
  {
    id: 'TACTICAL_MISFIT',
    title: '전술 부적응자',
    subtitle: '빅클럽 벤치에서 버려진 유망주',
    difficultyTag: '어려움',
    objectiveText: 'D궁합 빅클럽에서 시작해 3시즌 내 시즌 평점 7.4+ 및 주전 입지 확보',
    deadlineSeasons: 3,
    startAge: 20,
    startClubId: 'en_man_sky',
    startSquadRole: 'BENCH',
    startOvrBonus: 18,
    startWealth: 4.0,
    startTrust: 26,
    startRoleId: 'st_target',
  },
  {
    id: 'ONE_CLUB_LEGEND',
    title: '원클럽 레전드',
    subtitle: '이적 금지. 구단을 정상으로 끌어올려라',
    difficultyTag: '어려움',
    objectiveText: '단 한 번도 이적하지 않고 8시즌 내 OVR 84+ 및 리그 우승 2회 달성',
    deadlineSeasons: 8,
    startAge: 18,
    startClubId: 'kr_seoul_m',
    startSquadRole: 'ROTATION',
    startOvrBonus: 8,
    startWealth: 0.5,
    forcedTrait: 'ONE_CLUB_LOYAL',
    lockTransfers: true,
  },
  {
    id: 'MILITARY_TIMEATTACK',
    title: '병역 타임어택',
    subtitle: '26세 마감. 아시안게임 금메달이 유일한 해법',
    difficultyTag: '보통~어려움',
    objectiveText: '한국 국적으로 26세 전 병역 면제 획득 + 유럽 5대 리그 진출',
    deadlineSeasons: 8,
    startAge: 19,
    startClubId: 'kr_gwangju_p',
    startSquadRole: 'STARTER',
    startOvrBonus: 7,
    startWealth: 0.3,
    forcedNationality: 'KR',
  },
];

export const NATIONALITY_OPTIONS: { code: 'KR' | 'EN' | 'ES' | 'BR' | 'DE' | 'JP'; label: string; note: string }[] = [
  { code: 'KR', label: '대한민국', note: '국내 리그 시작 · 27세 전 병역 면제(아시안게임 금메달) 필요' },
  { code: 'EN', label: '잉글랜드', note: '브리튼 2부 시작 · 병역 없음 · 높은 피지컬 강도' },
  { code: 'ES', label: '스페인', note: '유럽 중견 리그 시작 · 병역 없음 · 기술 중심' },
  { code: 'DE', label: '독일', note: '유럽 중견 리그 시작 · 병역 없음 · 압박/전환 중심' },
  { code: 'BR', label: '브라질', note: '유럽 중견 리그 시작 · 병역 없음 · 국가대표 경쟁 치열' },
  { code: 'JP', label: '일본', note: '코리아 D1/유럽 챌린지 시작 · 병역 없음' },
];
