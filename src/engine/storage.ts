import Dexie, { type Table } from 'dexie';
import { CareerState, HallOfFameEntry } from './types';

const ACTIVE_CAREER_KEY = 'pitch_and_fate_active_career_v1';
const HOF_KEY = 'pitch_and_fate_hof_v1';

interface ActiveSlotRow {
  key: string;
  state: CareerState;
  updatedAt: number;
}

interface ArchiveCareerRow {
  id: string;
  playerName: string;
  seasonYear: number;
  peakOvr: number;
  grade: string;
  state: CareerState;
  archivedAt: number;
}

class PitchAndFateDB extends Dexie {
  activeSlots!: Table<ActiveSlotRow, string>;
  hallOfFame!: Table<HallOfFameEntry, string>;
  archives!: Table<ArchiveCareerRow, string>;

  constructor() {
    super('PitchAndFateDB');
    this.version(1).stores({
      activeSlots: 'key, updatedAt',
      hallOfFame: 'id, careerScore, date',
      archives: 'id, archivedAt, peakOvr',
    });
  }
}

let dbInstance: PitchAndFateDB | null = null;
function getDb(): PitchAndFateDB | null {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return null;
  if (!dbInstance) {
    dbInstance = new PitchAndFateDB();
  }
  return dbInstance;
}

type Listener = () => void;
const listeners = new Set<Listener>();

let activeCache: CareerState | null | undefined;
let hofCache: HallOfFameEntry[] | undefined;
let hydratedFromIdb = false;
const EMPTY_HOF: HallOfFameEntry[] = [];

function notify() {
  for (const fn of listeners) fn();
}

function hydrateFromDexieOnce() {
  if (hydratedFromIdb || typeof window === 'undefined') return;
  hydratedFromIdb = true;
  const db = getDb();
  if (!db) return;

  void (async () => {
    try {
      const slot = await db.activeSlots.get('active');
      if (slot && (!activeCache || slot.updatedAt > 0)) {
        activeCache = slot.state;
        notify();
      }
      const hofRows = await db.hallOfFame.orderBy('careerScore').reverse().limit(50).toArray();
      if (hofRows.length > 0) {
        hofCache = hofRows;
        notify();
      }
    } catch {
      // Fallback safely to localStorage cache
    }
  })();
}

export function subscribeStorage(listener: Listener): () => void {
  listeners.add(listener);
  hydrateFromDexieOnce();
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveCareerSnapshot(): CareerState | null {
  if (typeof window === 'undefined') return null;
  hydrateFromDexieOnce();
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
  hydrateFromDexieOnce();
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
      // Ignore quota errors (Dexie IndexedDB handles large careers!)
    }

    const db = getDb();
    if (db) {
      if (!state) {
        void db.activeSlots.delete('active').catch(() => {});
      } else {
        void db.activeSlots
          .put({ key: 'active', state, updatedAt: Date.now() })
          .catch(() => {});
      }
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
    const db = getDb();
    if (db) {
      void db.hallOfFame.put(entry).catch(() => {});
      void db.archives
        .put({
          id: state.id,
          playerName: state.name,
          seasonYear: state.seasonYear,
          peakOvr: state.peakOvr,
          grade: state.summary.grade,
          state,
          archivedAt: Date.now(),
        })
        .catch(() => {});
    }
  }
  notify();
  return updated;
}
