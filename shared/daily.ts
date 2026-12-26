export const BEATS = 90;
export const PERIOD = 600;
export const INTRO = 1800;
export const END = INTRO + BEATS * PERIOD;
export const MAX_OFFSET = 180;
export const dayKey = (ms: number) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
export const boundedOffset = (n: number) => Number.isFinite(n) ? Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, Math.round(n))) : 0;

export function calibration(samples: number[]) {
  if (samples.length !== 8 || !samples.every(n => Number.isFinite(n) && Math.abs(n) <= 275)) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  return boundedOffset((sorted[3] + sorted[4]) / 2);
}

export const seals = {
  breath: ['Nhịp thở', 'Chính nhịp rộng thêm 18 ms mỗi bên.'],
  stone: ['Trấn nhạc', 'Phản chấn rộng thêm 50 ms mỗi bên.'],
  echo: ['Dư âm', 'Mỗi 5 nhịp chuẩn liên tiếp thêm 30 điểm.'],
  spark: ['Lôi mạch', 'Mỗi phản chấn chính nhịp thêm 80 điểm.'],
  needle: ['Kim chỉ', 'Gõ lệch tối đa 30 ms thêm 8 điểm.'],
} as const;
export type Seal = keyof typeof seals;
export type Tap = number | null;
export interface Row { name: string; score: number; perfect: number; parries: number }
export interface Board { day: string; top: Row[]; token?: string; rank?: number }

// This generator only arranges the daily pattern. The server replays the same rules.
export function challenge(day: string) {
  let state = Number(day.replaceAll('-', ''));
  function pick(n: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  }
  const pool = Object.keys(seals) as Seal[];
  const choices = Array.from({length: 3}, () => pool.splice(pick(pool.length), 1)[0]);
  const counters = Array.from({length: 6}, (_, i) => i * 15 + 6 + pick(8));
  return {day, choices, counters};
}

export const target = (i: number) => INTRO + i * PERIOD;
export const beatIndex = (elapsed: number) => Math.floor((elapsed - INTRO + PERIOD / 2) / PERIOD);
export const dailyWindow = (seal: Seal) => seal === 'breath' ? 103 : 85;

export function evaluate(taps: Tap[], counters: number[], seal: Seal, count = BEATS) {
  let perfect = 0, parries = 0, streak = 0, score = 0;
  for (let i = 0; i < count; i++) {
    const error = Math.abs(taps[i] ?? Infinity);
    const good = error <= dailyWindow(seal);
    const parry = counters.includes(i) && error <= (seal === 'stone' ? 190 : 140);
    streak = good ? streak + 1 : 0;
    if (good) { perfect++; score += 100; }
    if (parry) { parries++; score += 300; }
    if (seal === 'echo' && streak && streak % 5 === 0) score += 30;
    if (seal === 'spark' && parry && good) score += 80;
    if (seal === 'needle' && error <= 30) score += 8;
  }
  return {perfect, parries, score};
}

export function validTaps(taps: unknown): taps is Tap[] {
  if (!Array.isArray(taps) || taps.length !== BEATS) return false;
  let last = -Infinity;
  for (let i = 0; i < BEATS; i++) {
    const n = taps[i];
    if (n === null) continue;
    if (!Number.isInteger(n) || n < -300 || n >= 300 || target(i) + n - last < 100) return false;
    last = target(i) + n;
  }
  return true;
}
