import { CareerState, HallOfFameEntry } from './types';

const ACTIVE_CAREER_KEY = 'pitch_and_fate_active_career_v1';
const HOF_KEY = 'pitch_and_fate_hof_v1';

type Listener = () => void;
const listeners = new Set<Listener>();

let activeCache: CareerState | null | undefined;
let hofCache: HallOfFameEntry[] | undefined;
const EMPTY_HOF: HallOfFameEntry[] = [];

function notify() {
  for (const fn of listeners) fn();
}

export function subscribeStorage(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveCareerSnapshot(): CareerState | null {
  if (typeof window === 'undefined') return null;
  if (activeCache !== undefined) return activeCache;
  try {
    const raw = window.localStorage.getItem(ACTIVE_CAREER_KEY);
    activeCache = raw ? (JSON.parse(raw) as CareerState) : null;
  } catch {
    activeCache = null;
  }
  return activeCache;
}

export function getServerActiveCareerSnapshot(): CareerState | null {
  return null;
}

export function getHallOfFameSnapshot(): HallOfFameEntry[] {
  if (typeof window === 'undefined') return EMPTY_HOF;
  if (hofCache !== undefined) return hofCache;
  try {
    const raw = window.localStorage.getItem(HOF_KEY);
    hofCache = raw
      ? (JSON.parse(raw) as HallOfFameEntry[]).sort((a, b) => b.careerScore - a.careerScore)
      : EMPTY_HOF;
  } catch {
    hofCache = EMPTY_HOF;
  }
  return hofCache;
}

export function getServerHallOfFameSnapshot(): HallOfFameEntry[] {
  return EMPTY_HOF;
}

export function saveActiveCareer(state: CareerState | null): void {
  activeCache = state;
  if (typeof window !== 'undefined') {
    try {
      if (!state) {
        window.localStorage.removeItem(ACTIVE_CAREER_KEY);
      } else {
        window.localStorage.setItem(ACTIVE_CAREER_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore quota errors
    }
  }
  notify();
}

export function recordToHallOfFame(state: CareerState): HallOfFameEntry[] {
  if (!state.summary) return getHallOfFameSnapshot();
  const current = getHallOfFameSnapshot();
  if (current.some((e) => e.id === state.id)) return current;

  const entry: HallOfFameEntry = {
    id: state.id,
    date: new Date().toISOString().slice(0, 10),
    playerName: state.name,
    position: state.position,
    mode: state.mode,
    difficulty: state.difficulty,
    seedLabel: state.seedLabel,
    grade: state.summary.grade,
    careerScore: state.summary.careerScore,
    peakOvr: state.summary.peakOvr,
    ballonDors: state.summary.ballonDors,
    totalTrophies: state.summary.totalTrophies,
    nickname: state.summary.nicknames[0] ?? '프로 선수',
    scenarioStatus:
      state.scenario?.status === 'COMPLETED' || state.scenario?.status === 'FAILED'
        ? state.scenario.status
        : undefined,
  };

  const updated = [entry, ...current]
    .sort((a, b) => b.careerScore - a.careerScore)
    .slice(0, 50);

  hofCache = updated;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HOF_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  notify();
  return updated;
}
