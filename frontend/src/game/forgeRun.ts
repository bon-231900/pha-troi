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
export const RUST_THRESHOLD = 12;
export const DOUBLE_COUNTER_DELAY_MS = 950;

export interface VaultCombatRule {
  vaultId: number;
  tag: string;
  summary: string;
  rustEnabled: boolean;
  doubleCounter: boolean;
  heatDecayMult: number;
  heatGainMult: number;
  windowPenaltyMs: number;
}

/**
 * Real gameplay rules for each of the 9 Celestial Vaults.
 * Every vault mechanic described in UI is actually enforced by the combat loop.
 */
export function getVaultCombatRule(vaultId: number): VaultCombatRule {
  switch (vaultId) {
    case 2:
      return {
        vaultId: 2,
        tag: 'Rỉ đồng',
        summary: 'Sau 12 nhát liên tiếp không xả W, búa bám rỉ giảm 20% sát thương; xả W phá rỉ thưởng +35% sát thương.',
        rustEnabled: true,
        doubleCounter: false,
        heatDecayMult: 1.0,
        heatGainMult: 1.0,
        windowPenaltyMs: 0,
      };
    case 3:
      return {
        vaultId: 3,
        tag: 'Lôi vũ song kích',
        summary: 'Mỗi đợt Thiên Phạt giáng 2 nhịp liên tiếp; phản chấn trọn nhịp thứ 2 gây ×8 sát thương và phá 50% giáp.',
        rustEnabled: false,
        doubleCounter: true,
        heatDecayMult: 1.0,
        heatGainMult: 1.0,
        windowPenaltyMs: 0,
      };
    case 4:
      return {
        vaultId: 4,
        tag: 'Hàn sương hút nhiệt',
        summary: 'Nhiệt lò nguội nhanh gấp 1,6 lần; cần giữ nhịp đều để giữ vùng Bạch Nhiệt 700–920°C.',
        rustEnabled: false,
        doubleCounter: false,
        heatDecayMult: 1.6,
        heatGainMult: 1.0,
        windowPenaltyMs: 0,
      };
    case 5:
      return {
        vaultId: 5,
        tag: 'Lửa dội mặt đe',
        summary: 'Mỗi nhát nện sinh nhiệt nhanh 1,35 lần; dễ quá nhiệt 1.000°C nếu không xả W đúng lúc.',
        rustEnabled: false,
        doubleCounter: false,
        heatDecayMult: 0.9,
        heatGainMult: 1.35,
        windowPenaltyMs: 0,
      };
    case 6:
      return {
        vaultId: 6,
        tag: 'Áp suất nghịch triều',
        summary: 'Cửa sổ chính nhịp thu hẹp 8 ms và nhiệt nguội nhanh 1,35 lần.',
        rustEnabled: false,
        doubleCounter: false,
        heatDecayMult: 1.35,
        heatGainMult: 1.0,
        windowPenaltyMs: 8,
      };
    case 7:
      return {
        vaultId: 7,
        tag: 'Bát quái song chấn',
        summary: 'Kết hợp Rỉ đồng và Thiên Phạt song kích; đòi hỏi xả W đều và phản chấn 2 nhịp.',
        rustEnabled: true,
        doubleCounter: true,
        heatDecayMult: 1.1,
        heatGainMult: 1.0,
        windowPenaltyMs: 8,
      };
    case 8:
      return {
        vaultId: 8,
        tag: 'Hư không nén nhịp',
        summary: 'Cửa sổ chính nhịp thu hẹp 12 ms và lò nguội nhanh 1,5 lần.',
        rustEnabled: false,
        doubleCounter: true,
        heatDecayMult: 1.5,
        heatGainMult: 1.15,
        windowPenaltyMs: 12,
      };
    case 9:
      return {
        vaultId: 9,
        tag: 'Thiên đạo toàn cấm',
        summary: 'Hội tụ Rỉ đồng, Song kích Thiên Phạt, lò nguội nhanh 1,4 lần và cửa sổ thu hẹp 14 ms.',
        rustEnabled: true,
        doubleCounter: true,
        heatDecayMult: 1.4,
        heatGainMult: 1.2,
        windowPenaltyMs: 14,
      };
    case 1:
    default:
      return {
        vaultId: 1,
        tag: 'Nhịp rèn chuẩn',
        summary: 'Nhịp 100 BPM chuẩn mực và Thiên Phạt đơn; giữ Bạch Nhiệt 700–920°C để tối ưu sát thương.',
        rustEnabled: false,
        doubleCounter: false,
        heatDecayMult: 1.0,
        heatGainMult: 1.0,
        windowPenaltyMs: 0,
      };
  }
}

export function relicChoices(taken: Relic[], random = Math.random) {
  if (taken.length >= MAX_RELICS) return [];
  const pool = (Object.keys(RELICS) as Relic[]).filter(key => !taken.includes(key));
  return Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

export const parryWindow = (gravity: boolean, extraMs = 0) => (gravity ? 195 : 140) + extraMs;
export const nextCounter = (random = Math.random) => 14000 + Math.floor(random() * 4001);
export const beatMs = (broken: boolean) => broken ? 500 : 600;
export const whiteHot = (heat: number) => heat >= 700 && heat <= 920;

export function newRun() {
  return {
    heat: 100, overheat: 0, durability: 100, guard: 100, fever: 0,
    counter: nextCounter(), parries: 0, phase: 0, beats: 0, lastBeat: -1, progress: 0,
    relics: [] as Relic[], choices: [] as Relic[], started: false, idleMs: 0,
    rustStacks: 0,
    counterFollowUp: false,
  };
}

export type ForgeRun = ReturnType<typeof newRun>;

export function advanceRun(
  run: ForgeRun,
  dt: number,
  broken: boolean,
  keepHeat: boolean,
  gravity: boolean,
  decayReductionPct = 0,
  latency = 0,
  vaultId = 1,
  extraParryMs = 0,
  heatFloorBonus = 0
) {
  if (!run.started || run.choices.length) return { run, missed: false, warn: false };
  const rule = getVaultCombatRule(vaultId);
  const phase = run.phase + dt / beatMs(broken || run.fever > 0);
  // A telegraphed attack always resolves. Suspend future attacks when the player steps away.
  const idleMs = Math.min(8000, run.idleMs + dt);
  const counter = run.counter - (run.counter <= WARNING_MS ? dt : Math.min(dt, 8000 - run.idleMs));
  const missed = counter < -parryWindow(gravity, extraParryMs) - latency;
  const overheat = Math.max(0, run.overheat - dt);
  const cooled =
    run.overheat > 0 && !overheat
      ? 600
      : run.heat -
        HEAT_DECAY_PER_SEC * rule.heatDecayMult * (1 - decayReductionPct / 100) * dt / 1000;
  const baseFloor = 100 + Math.max(0, heatFloorBonus);
  const floor = keepHeat ? Math.min(420 + heatFloorBonus, run.heat + 36 * dt / 1000) : baseFloor;
  return {
    missed,
    warn: run.counter > WARNING_MS && counter <= WARNING_MS,
    run: {
      ...run, idleMs, phase: phase % 1, beats: run.beats + Math.floor(phase),
      heat: overheat ? 1000 : Math.max(floor, cooled), overheat,
      counter: missed ? nextCounter() : counter,
      counterFollowUp: missed ? false : run.counterFollowUp,
      durability: missed ? Math.max(0, run.durability - 12) : run.durability,
      fever: Math.max(0, run.fever - dt),
    },
  };
}

export const perfectWindow = (run: ForgeRun, bonusMs: number, vaultId = 1) => {
  const rule = getVaultCombatRule(vaultId);
  return Math.max(45, 85 + bonusMs + (run.relics.includes('breath') ? 22 : 0) - rule.windowPenaltyMs);
};

export function judgeStrike(
  run: ForgeRun,
  gravity: boolean,
  broken: boolean,
  bonusMs = 0,
  latency = 0,
  vaultId = 1,
  extraParryMs = 0
) {
  const parry = Math.abs(run.counter + latency) <= parryWindow(gravity, extraParryMs);
  const period = beatMs(broken || run.fever > 0);
  const phase = run.phase - (run.started ? latency / period : 0);
  const beat = run.beats + Math.round(phase);
  const offset = Math.abs(phase - Math.round(phase)) * period;
  const perfect = run.lastBeat !== beat && offset <= perfectWindow(run, bonusMs, vaultId);
  return { parry, perfect, beat };
}

export function strikeRun(
  run: ForgeRun,
  hit: ReturnType<typeof judgeStrike>,
  heatGain: number,
  vaultId = 1,
  options?: { extraParryDurability?: number; feverBonusPct?: number }
) {
  const rule = getVaultCombatRule(vaultId);
  const scaledHeatGain = heatGain * rule.heatGainMult;
  const heat = Math.min(1000, run.heat + scaledHeatGain);
  const isDoubleFinish = hit.parry && run.counterFollowUp;
  const parryGuardBreak = isDoubleFinish ? 50 : run.relics.includes('storm') ? 50 : 25;
  const guard = run.guard - (hit.parry ? parryGuardBreak : 0);
  // One mark per beat, even for rapid taps. Persistent shards keep their own economy.
  const progress = run.progress + Number(hit.beat !== run.lastBeat);
  const offer = progress >= SEAL_BEATS && run.relics.length < MAX_RELICS;
  const spawnFollowUp = hit.parry && rule.doubleCounter && !run.counterFollowUp;
  const feverDuration = Math.round(20000 * (1 + (options?.feverBonusPct ?? 0) / 100));
  const parryDurabilityGain =
    (run.relics.includes('mend') ? 12 : 0) + (options?.extraParryDurability ?? 0);
  return {
    ...run, started: true, idleMs: 0, heat, overheat: heat === 1000 && !run.overheat ? 3000 : run.overheat,
    lastBeat: hit.beat, progress: offer ? 0 : Math.min(SEAL_BEATS, progress),
    choices: offer ? relicChoices(run.relics) : run.choices,
    guard: guard <= 0 ? 100 : guard, fever: guard <= 0 ? feverDuration : run.fever,
    counter: spawnFollowUp ? DOUBLE_COUNTER_DELAY_MS : hit.parry ? nextCounter() : run.counter,
    counterFollowUp: spawnFollowUp ? true : hit.parry ? false : run.counterFollowUp,
    parries: run.parries + Number(hit.parry),
    durability: Math.min(100, run.durability + (hit.parry ? parryDurabilityGain : 0)),
    rustStacks: rule.rustEnabled ? Math.min(20, run.rustStacks + 1) : 0,
  };
}

export function quench(run: ForgeRun, power: number, bonusMult = 1.0, extraDurability = 0) {
  const vented = Math.min(260, run.heat - 100);
  const hadRust = run.rustStacks >= RUST_THRESHOLD;
  const rustClearMult = hadRust ? 1.35 : 1.0;
  return {
    run: {
      ...run,
      heat: run.heat - vented,
      overheat: 0,
      rustStacks: 0,
      durability: Math.min(100, run.durability + (vented >= 200 ? 4 : 0) + extraDurability),
    },
    damage: Math.round(
      (power * vented / 40) * (run.relics.includes('vent') ? 2 : 1) * bonusMult * rustClearMult
    ),
    clearedRust: hadRust,
    ventedHeat: vented,
  };
}

export function chooseRelic(run: ForgeRun, index: number) {
  const id = run.choices[index];
  if (!id || run.relics.length >= MAX_RELICS) return run;
  return { ...run, choices: [], relics: [...run.relics, id],
    durability: Math.min(100, run.durability + (id === 'temper' ? 20 : 0)) };
}
