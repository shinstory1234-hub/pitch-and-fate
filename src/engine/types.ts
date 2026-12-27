export type Position =
  | 'ST'
  | 'LW'
  | 'RW'
  | 'CAM'
  | 'CM'
  | 'CDM'
  | 'LB'
  | 'CB'
  | 'RB'
  | 'GK';

export type PositionGroup = 'FW' | 'MF' | 'DF' | 'GK';

export type OutfieldStatKey = 'pac' | 'sho' | 'pas' | 'dri' | 'def' | 'phy';
export type GkStatKey = 'ref' | 'han' | 'pos' | 'kic' | 'aer' | 'phy';
export type StatKey = OutfieldStatKey | GkStatKey;

export interface Stats {
  // Primary 6 slots mapped dynamically by isGK:
  // Outfield: pac, sho, pas, dri, def, phy
  // GK:       ref, han, pos, kic, aer, phy
  s1: number; // pac / ref
  s2: number; // sho / han
  s3: number; // pas / pos
  s4: number; // dri / kic
  s5: number; // def / aer
  s6: number; // phy / phy
}

export type TacticalStyle =
  | 'POSSESSION'
  | 'GEGENPRESS'
  | 'COUNTER'
  | 'WING_CROSS'
  | 'DIRECT_LONG'
  | 'FLUID_TRANSITION';

export type CompatibilityGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export type Difficulty = 'PRO' | 'WORLD_CLASS' | 'HARDCORE';

export type GameMode = 'CAREER' | 'WEEKLY_SEED' | 'SCENARIO';

export type ScenarioId =
  | 'MIRACLE_4TH'
  | 'GLASS_GENIUS'
  | 'TACTICAL_MISFIT'
  | 'ONE_CLUB_LEGEND'
  | 'MILITARY_TIMEATTACK';

export type SquadRole = 'KEY' | 'STARTER' | 'ROTATION' | 'BENCH';

export type TrainingPreset = 'INTENSE' | 'BALANCED' | 'RECOVERY';

export type TraitId =
  | 'BIG_GAME_HUNTER'
  | 'GLASS_GENIUS'
  | 'PRESS_RESISTANT'
  | 'ONE_CLUB_LOYAL'
  | 'SET_PIECE_MASTER'
  | 'IRON_LUNGS'
  | 'ICE_FINISHER'
  | 'LOCKER_LEADER'
  | 'DEFENSIVE_GENERAL'
  | 'COUNTER_SPEAR'
  | 'AERIAL_DOMINATOR'
  | 'SUPER_STOPPER'
  | 'TACTICAL_CHAMELEON'
  | 'MEDIA_DARLING'
  | 'TRAINING_MANIAC'
  | 'LATE_CLUTCH';

export interface TraitDef {
  id: TraitId;
  name: string;
  shortDesc: string;
  upside: string;
  downside?: string;
  category: 'POSITIVE' | 'DOUBLE_EDGED';
  groups: PositionGroup[];
}

export interface RoleDef {
  id: string;
  name: string;
  position: Position;
  description: string;
  preferredStats: [number, number]; // indices 0..5 into Stats
  compat: Record<TacticalStyle, CompatibilityGrade>;
}

export interface League {
  id: string;
  name: string;
  country: string;
  tier: 1 | 2 | 3 | 4 | 5; // 1 = top 5 European, 2 = strong Euro, 3 = K1/Eng 2nd, 4 = K2, 5 = High School Youth
  reputation: number; // 20..98
  styleLabel: string;
  requiredStatIndices: [number, number];
  cutlineThreshold: number; // stat floor below which penalty triggers
  cutlinePenaltyDesc: string;
  wageMultiplier: number;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  leagueId: string;
  primaryColor: string;
  secondaryColor: string;
  reputation: number; // 20..98
  tactic: TacticalStyle;
  managerName: string;
  avgOvr: number; // expected starter OVR
  financeTier: 1 | 2 | 3 | 4 | 5;
  continentalCup: 'NONE' | 'ASIAN' | 'EUROPA' | 'CHAMPIONS';
  youthFocus?: boolean;
}

export interface Contract {
  clubId: string;
  wage: number; // in 억 KRW per season (e.g. 1.5 = 1.5억)
  yearsLeft: number;
  buyout: number; // in 억 KRW (0 = no buyout clause)
  squadRole: SquadRole;
  isLoan?: boolean;
  parentClubId?: string;
}

export interface StaffState {
  agent: 0 | 1 | 2 | 3;
  coach: 0 | 1 | 2 | 3;
  medical: 0 | 1 | 2 | 3;
  pr: 0 | 1 | 2 | 3;
}

export interface InjuryState {
  name: string;
  weeksOut: number;
  severity: 'MINOR' | 'MODERATE' | 'SEVERE';
  permanentDrop?: string;
}

export interface DraftCandidate {
  id: string;
  archetypeName: string;
  roleId: string;
  stats: Stats;
  ovr: number;
  scoutSummary: string;
  potentialHint: string;
  hiddenPotential: number; // 76..98
  startingTrait?: TraitId;
}

export interface MatchPitchDot {
  id: string;
  x: number; // 0..100
  y: number; // 0..100
  kind: 'PLAYER' | 'ALLY' | 'ENEMY' | 'BALL';
  label?: string;
}

export interface FanComment {
  author: string;
  text: string;
  likes: number;
  tone: 'HYPE' | 'FUNNY' | 'CRITICAL';
}

export interface ClutchChoice {
  id: string;
  label: string;
  subLabel: string;
  statLabel: string;
  styleTag?: 'SAFE' | 'CLUTCH' | 'GAMBLE';
  rewardSummary?: string;
  failSummary?: string;
  successProb: number; // 0..100
  secondaryProb: number; // 0..100
  riskLabel: string;
  riskProb: number; // 0..100
  riskType: 'INJURY' | 'CARD' | 'COUNTER' | 'NONE';
  actionType: 'PRIMARY_PLAY' | 'LINK_PLAY' | 'RISKY_GAMBLE' | 'CONSERVATIVE';
}

export interface ClutchTurn {
  turnNumber: number;
  minute: number;
  situationTitle: string;
  description: string;
  pitchDots: MatchPitchDot[];
  choices: ClutchChoice[];
}

export interface ClutchTurnOutcome {
  turnNumber: number;
  minute: number;
  chosenLabel: string;
  resultType: 'SUCCESS' | 'SECONDARY' | 'FAIL' | 'RISK_TRIGGERED';
  headline: string;
  detail: string;
  scoreDeltaFor: number;
  scoreDeltaAgainst: number;
  ratingDelta: number;
  fatigueDelta: number;
  trustDelta?: number;
  reputationDelta?: number;
  injuryTriggered?: InjuryState;
}

export interface ClutchMatch {
  id: string;
  competition: string;
  stageLabel: string;
  stakesText?: string;
  opponentName: string;
  opponentShort: string;
  opponentColor: string;
  opponentStrength: number;
  isInternational?: boolean;
  isAsianGamesFinal?: boolean;
  scoreFor: number;
  scoreAgainst: number;
  playerStamina: number; // 0..100
  hasYellowCard: boolean;
  sentOff: boolean;
  matchRating: number;
  goals: number;
  assists: number;
  keyActions: number; // tackles/saves/key passes
  trustDeltaTotal?: number;
  repDeltaTotal?: number;
  currentTurnIndex: number;
  turns: ClutchTurn[];
  outcomes: ClutchTurnOutcome[];
  completed: boolean;
}

export type GrowthArchetype =
  | 'EARLY_PRODIGY'
  | 'LATE_BLOOMER'
  | 'BIG_GAME_MONSTER'
  | 'TRAINING_GRINDER'
  | 'GLASS_WUNDERKIND'
  | 'MENTOR_SYNERGY';

export type RareEventId =
  | 'MENTOR_BIG_CLUB_CALL'
  | 'RIVAL_FINAL_SHOWDOWN'
  | 'INJURY_REBIRTH_ROLE'
  | 'HOMECLUB_RESCUE'
  | 'GOAT_DEBATE'
  | 'WC_PK_REDEMPTION'
  | 'HIGH_SCHOOL_CLASSMATE_COACH'
  | 'ONE_LAST_WORLD_CUP';

export interface LivingRival {
  name: string;
  clubId: string;
  ovr: number;
  peakOvr: number;
  statusNote: string;
  injured?: boolean;
  ballonDors: number;
  goals: number;
}

export interface MentorManager {
  name: string;
  originClubId: string;
  currentClubId: string;
  movedToBigClub?: boolean;
}

export interface NationalTeamState {
  caps: number;
  goals: number;
  calledUp: boolean;
  worldCups: number;
  worldCupWon: boolean;
  pkTrauma?: boolean;
  lastNote?: string;
}

export interface CrisisOption {
  id: string;
  label: string;
  effectHint: string;
  riskHint: string;
}

export interface CrisisEvent {
  id: string;
  category: 'MANAGER' | 'FINANCE' | 'MENTAL' | 'MENTOR' | 'MEDIA' | 'INJURY' | 'NATIONAL' | 'RARE';
  rareEventId?: RareEventId;
  title: string;
  description: string;
  options: CrisisOption[];
  payload?: {
    newTactic?: TacticalStyle;
    newManager?: string;
    traitOffer?: TraitId;
    wageCutRatio?: number;
    targetClubId?: string;
  };
}

export interface TransferOffer {
  id: string;
  clubId: string;
  isLoan: boolean;
  baseWage: number;
  years: number;
  buyout: number;
  squadRole: SquadRole;
  transferFee: number;
  blockedByClub: boolean;
  blockReason?: string;
  compatGrade: CompatibilityGrade;
  dilemmaTitle?: string;
  dilemmaDetail?: string;
  isMentorCall?: boolean;
  hasRivalInClub?: boolean;
}

export interface NegotiationState {
  offer: TransferOffer;
  isRenewal: boolean;
  patience: number;
  maxPatience: number;
  askedWage: number;
  askedYears: number;
  askedBuyout: number;
  askedRole: SquadRole;
  lastFeedback: string;
  status: 'ACTIVE' | 'ACCEPTED' | 'WALKED_AWAY';
}

export interface PositionMetrics {
  // FW
  goals: number;
  assists: number;
  xgDelta: number;
  // MF
  keyPasses: number;
  passAcc: number;
  // DF
  tacklesWon: number;
  cleanSheets: number;
  aerialWinPct: number;
  // GK
  saves: number;
  savePct: number;
  xgaPrevented: number;
}

export type Ambition = 'TEAM' | 'SCOUT' | 'CRAFT';
export interface Objective {
  kind: Ambition;
  title: string;
  unit: string;
  target: number;
  reward: string;
  cost: string;
}
export interface MatchHighlight {
  competition: string;
  minute: number;
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  scoreFor: number;
  scoreAgainst: number;
  kind: 'GOAL' | 'ASSIST' | 'SAVE' | 'TACKLE';
  title: string;
  commentary: [string, string, string];
  won: boolean;
}

export interface InkStorySession {
  storyId: string;
  title: string;
  badge: string;
  inkSourceKey: string;
  inkStateJson: string;
  paragraphs: string[];
  choices: { index: number; text: string }[];
  appliedEffects: string[];
  completed: boolean;
  targetClubId?: string;
  newManagerName?: string;
}

export interface SeasonRecord {
  report?: {
    goal: Objective;
    value: number;
    result: string;
    standing: string;
    reputationDelta: number;
    growth: string[];
    ledger: { wage: number; sponsor: number; tax: number; agent: number; upkeep: number; net: number; balance: number };
  };
  seasonYear: number;
  age: number;
  clubId: string;
  clubName: string;
  leagueName: string;
  ovrStart: number;
  ovrEnd: number;
  rivalOvr?: number;
  apps: number;
  starts: number;
  avgRating: number;
  leagueFinish: number;
  leagueTeams: number;
  trophies: string[];
  awards: string[];
  metrics: PositionMetrics;
  highlight: string;
  headline?: string;
  statsDelta?: [number, number, number, number, number, number];
  fanComments?: FanComment[];
  marketValue?: number;
  marketValueDelta?: number;
  rivalSummary?: string;
  nationalNote?: string;
  discoveryBanner?: string;
  matchHighlight?: MatchHighlight;
}

export interface CoachDiagnostic {
  severity: 'GOOD' | 'WARN' | 'DANGER';
  title: string;
  detail: string;
}

export interface NewsItem {
  id: string;
  seasonYear: number;
  phaseLabel: string;
  source: string;
  headline: string;
  tone: 'POSITIVE' | 'NEUTRAL' | 'CRITICAL';
}

export type CareerPhase =
  | 'PRESEASON'
  | 'CLUTCH_MATCH'
  | 'CRISIS_EVENT'
  | 'WINTER_WINDOW'
  | 'SUMMER_WINDOW'
  | 'NEGOTIATION'
  | 'RETIRED';

export interface ScenarioProgress {
  scenarioId: ScenarioId;
  title: string;
  objectiveText: string;
  deadlineSeason: number;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  failureReason?: string;
}

export interface CareerSummary {
  grade: 'S+' | 'S' | 'A+' | 'A' | 'B' | 'C' | 'D';
  careerScore: number;
  nicknames: string[];
  headline: string;
  totalApps: number;
  totalGoals: number;
  totalAssists: number;
  totalCleanSheets: number;
  totalTrophies: number;
  ballonDors: number;
  majorAwards: number;
  peakOvr: number;
  clubsPlayed: string[];
  shareCode: string;
}

export interface CareerState {
  ambition?: Ambition;
  objective?: Objective;
  streak?: number;
  publicPromise?: boolean;
  focusRun?: number[];
  growthLog?: string[];
  firstWage?: number;
  firstClub?: string;
  adaptation?: number;
  previousContract?: Contract;
  previousTenure?: number;
  previousTrust?: number;
  openingReputation?: number;
  marketBoost?: number;
  leagueSwing?: number;
  cupResult?: boolean;
  seasonStatsStart?: Stats;
  midseasonHeadline?: string;
  midseasonComments?: FanComment[];
  // Living World & Hidden Talent Systems
  growthArchetype?: GrowthArchetype;
  archetypeDiscovered?: boolean;
  archetypeBurstUsed?: boolean;
  marketValue?: number;
  rival?: LivingRival;
  mentor?: MentorManager;
  firstProClubId?: string;
  nationalTeam?: NationalTeamState;
  triggeredRareEvents?: RareEventId[];
  injuryHistoryCount?: number;
  retirePostponed?: boolean;
  pendingDiscoveryBanner?: string;
  activeInkStory?: InkStorySession;
  pendingHighlight?: MatchHighlight;
  id: string;
  seed: number;
  seedLabel: string;
  rngState: number;
  mode: GameMode;
  difficulty: Difficulty;
  scenario?: ScenarioProgress;

  // Player identity
  name: string;
  nationality: 'KR' | 'EN' | 'ES' | 'BR' | 'DE' | 'JP';
  position: Position;
  positionGroup: PositionGroup;
  roleId: string;
  roleTrainingTargetId?: string;
  roleTrainingProgress: number; // 0..2 half-seasons
  age: number;
  seasonYear: number;

  // Stats & growth
  stats: Stats;
  ovr: number;
  peakOvr: number;
  hiddenPotential: number;
  focusStats: [number, number]; // indices 0..5
  trainingPreset: TrainingPreset;
  traits: TraitId[];

  // Resources
  fatigue: number; // 0..100
  trust: number; // 0..100
  form: number; // -2..+2
  reputation: number; // 10..100
  wealth: number; // in 억 KRW
  militaryStatus: 'EXEMPT' | 'PENDING' | 'SERVED' | 'NOT_APPLICABLE';
  activeInjury?: InjuryState;

  // Club & Contract
  clubs: Record<string, Club>; // mutable copy because managers/tactics can change!
  contract: Contract;
  seasonsAtClub: number;
  staff: StaffState;

  // Season transient tracking
  phase: CareerPhase;
  half: 1 | 2;
  seasonOvrStart: number;
  currentHalfApps: number;
  currentHalfStarts: number;
  currentHalfRatingSum: number;
  currentHalfMetrics: PositionMetrics;
  clutchBonusRating: number;
  winterActionUsed: boolean;
  activeClutchMatch?: ClutchMatch;
  pendingClutchQueue: ClutchMatch[];
  activeCrisis?: CrisisEvent;
  pendingOffers: TransferOffer[];
  activeNegotiation?: NegotiationState;
  lastEventMessage?: string;

  // History & logs
  diagnostics: CoachDiagnostic[];
  history: SeasonRecord[];
  news: NewsItem[];
  trophies: string[];
  awards: string[];
  summary?: CareerSummary;
}

export interface HallOfFameEntry {
  id: string;
  date: string;
  playerName: string;
  position: Position;
  mode: GameMode;
  difficulty: Difficulty;
  seedLabel: string;
  grade: CareerSummary['grade'];
  careerScore: number;
  peakOvr: number;
  ballonDors: number;
  totalTrophies: number;
  nickname: string;
  scenarioStatus?: 'COMPLETED' | 'FAILED';
}
