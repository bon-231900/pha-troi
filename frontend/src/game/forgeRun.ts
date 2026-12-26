// Session-only combat. No per-player guard, heat or relic state enters the shared world snapshot.
export const RELICS = {
  echo: ['Song Kích Đồng Tâm', 'Chính nhịp gây thêm 60% sát thương.'],
  storm: ['Phản Chấn Lôi Mạch', 'Phản chấn phá thêm 25% giáp cá nhân.'],
  white: ['Lửa Trắng Cực Hạn', 'Bạch nhiệt tăng từ ×1,8 lên ×2,4.'],
  breath: ['Nhịp Thở Vạn Dân', 'Nới cửa sổ chính nhịp thêm 22 ms mỗi bên.'],
  temper: ['Huyết Đe', 'Hồi 20% độ bền. Trên 800°C tăng 35% sát thương.'],
  vent: ['Mạch Nước Ngầm', 'Xả nhiệt bằng W gây sát thương gấp đôi.'],
  sustain: ['Dư Âm', 'Chính nhịp nạp thêm 1 điểm áp lực.'],
  mend: ['Đe Bất Hoại', 'Mỗi lần phản chấn hồi 12% độ bền.'],
} as const;
export type Relic = keyof typeof RELICS;
export const MAX_RELICS = 6;
export const SEAL_BEATS = 90;
export const HEAT_DECAY_PER_SEC = 35;
export const WARNING_MS = 1150;

export function relicChoices(taken: Relic[], random = Math.random) {
  if (taken.length >= MAX_RELICS) return [];
  const pool = (Object.keys(RELICS) as Relic[]).filter(key => !taken.includes(key));
  return Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

export const parryWindow = (gravity: boolean) => gravity ? 195 : 140;
export const nextCounter = (random = Math.random) => 14000 + Math.floor(random() * 4001);
export const beatMs = (broken: boolean) => broken ? 500 : 600;
export const whiteHot = (heat: number) => heat >= 700 && heat <= 920;

export function newRun() {
  return {
    heat: 100, overheat: 0, durability: 100, guard: 100, fever: 0,
    counter: nextCounter(), parries: 0, phase: 0, beats: 0, lastBeat: -1, progress: 0,
    relics: [] as Relic[], choices: [] as Relic[], started: false, idleMs: 0,
  };
}

export type ForgeRun = ReturnType<typeof newRun>;

export function advanceRun(run: ForgeRun, dt: number, broken: boolean, keepHeat: boolean, gravity: boolean, decayReductionPct = 0, latency = 0) {
  if (!run.started || run.choices.length) return { run, missed: false, warn: false };
  const phase = run.phase + dt / beatMs(broken || run.fever > 0);
  // A telegraphed attack always resolves. Suspend future attacks when the player steps away.
  const idleMs = Math.min(8000, run.idleMs + dt);
  const counter = run.counter - (run.counter <= WARNING_MS ? dt : Math.min(dt, 8000 - run.idleMs));
  const missed = counter < -parryWindow(gravity) - latency;
  const overheat = Math.max(0, run.overheat - dt);
  const cooled = run.overheat > 0 && !overheat ? 600 : run.heat - HEAT_DECAY_PER_SEC * (1 - decayReductionPct / 100) * dt / 1000;
  const floor = keepHeat ? Math.min(420, run.heat + 36 * dt / 1000) : 100;
  return {
    missed,
    warn: run.counter > WARNING_MS && counter <= WARNING_MS,
    run: {
      ...run, idleMs, phase: phase % 1, beats: run.beats + Math.floor(phase),
      heat: overheat ? 1000 : Math.max(floor, cooled), overheat,
      counter: missed ? nextCounter() : counter,
      durability: missed ? Math.max(0, run.durability - 12) : run.durability,
      fever: Math.max(0, run.fever - dt),
    },
  };
}

export const perfectWindow = (run: ForgeRun, bonusMs: number) =>
  85 + bonusMs + (run.relics.includes('breath') ? 22 : 0);

export function judgeStrike(run: ForgeRun, gravity: boolean, broken: boolean, bonusMs = 0, latency = 0) {
  const parry = Math.abs(run.counter + latency) <= parryWindow(gravity);
  const period = beatMs(broken || run.fever > 0);
  const phase = run.phase - (run.started ? latency / period : 0);
  const beat = run.beats + Math.round(phase);
  const offset = Math.abs(phase - Math.round(phase)) * period;
  const perfect = run.lastBeat !== beat && offset <= perfectWindow(run, bonusMs);
  return { parry, perfect, beat };
}

export function strikeRun(run: ForgeRun, hit: ReturnType<typeof judgeStrike>, heatGain: number) {
  const heat = Math.min(1000, run.heat + heatGain);
  const guard = run.guard - (hit.parry ? (run.relics.includes('storm') ? 50 : 25) : 0);
  // One mark per beat, even for rapid taps. Persistent shards keep their own economy.
  const progress = run.progress + Number(hit.beat !== run.lastBeat);
  const offer = progress >= SEAL_BEATS && run.relics.length < MAX_RELICS;
  return {
    ...run, started: true, idleMs: 0, heat, overheat: heat === 1000 && !run.overheat ? 3000 : run.overheat,
    lastBeat: hit.beat, progress: offer ? 0 : Math.min(SEAL_BEATS, progress),
    choices: offer ? relicChoices(run.relics) : run.choices,
    guard: guard <= 0 ? 100 : guard, fever: guard <= 0 ? 20000 : run.fever,
    counter: hit.parry ? nextCounter() : run.counter, parries: run.parries + Number(hit.parry),
    durability: Math.min(100, run.durability + (hit.parry && run.relics.includes('mend') ? 12 : 0)),
  };
}

export function quench(run: ForgeRun, power: number) {
  const vented = Math.min(260, run.heat - 100);
  return {
    run: { ...run, heat: run.heat - vented, overheat: 0,
      durability: Math.min(100, run.durability + (vented >= 200 ? 4 : 0)) },
    damage: Math.round(power * vented / 40 * (run.relics.includes('vent') ? 2 : 1)),
  };
}

export function chooseRelic(run: ForgeRun, index: number) {
  const id = run.choices[index];
  if (!id || run.relics.length >= MAX_RELICS) return run;
  return { ...run, choices: [], relics: [...run.relics, id],
    durability: Math.min(100, run.durability + (id === 'temper' ? 20 : 0)) };
}
