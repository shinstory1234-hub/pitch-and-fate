/**
 * Deterministic PRNG (Mulberry32) so Weekly Seed Challenges and Scenarios
 * reproduce identical trajectories when given the same choices.
 */

export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function nextRand(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) >>> 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export class SeededRng {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    const res = nextRand(this.state);
    this.state = res.nextState;
    return res.value;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  float(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  chance(prob01: number): boolean {
    return this.next() < prob01;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export function getWeeklySeedInfo(now = new Date()): { seed: number; label: string } {
  const year = now.getUTCFullYear();
  const startOfYear = new Date(Date.UTC(year, 0, 1));
  const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
  const weekNum = Math.ceil((diffDays + startOfYear.getUTCDay() + 1) / 7);
  const label = `W${String(weekNum).padStart(2, '0')}-${year}`;
  return {
    seed: hashStringToSeed(`PITCH_AND_FATE_WEEKLY_${label}`),
    label,
  };
}
