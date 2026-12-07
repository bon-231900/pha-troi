import {
  CELESTIAL_VAULTS,
  FORGE_SPARK_BUFFER_SIZE,
  SPARK_GRAVITY,
  computeSparkBallisticPosition,
  type SpawnSparkBurstParams,
  type SpawnSparkBurstResult,
} from './rules';

/** User-selectable render mode preference for the Celestial Forge stage. */
export type RenderModePreference = 'auto' | '25d' | '2d';

/** Resolved active renderer pipeline after hardware and preference checks. */
export type EffectiveRenderMode = '25d' | '2d';

/** Graphics quality tiers scaling DPR, GPU spark budget, and shader passes. */
export type QualityTier = 'high' | 'medium' | 'lite';

/** Per-tier rendering configuration applied to the 2.5D Three.js stage. */
export interface QualityTierSettings {
  maxDpr: number;
  sparkCount: number;
  enableNormalMaps: boolean;
  enableRimGlow: boolean;
  labelVi: string;
}

/** Preset quality budgets keyed by {@link QualityTier}. */
export const QUALITY_TIER_SETTINGS: Record<QualityTier, QualityTierSettings> = {
  high: {
    maxDpr: 2,
    sparkCount: FORGE_SPARK_BUFFER_SIZE,
    enableNormalMaps: true,
    enableRimGlow: true,
    labelVi: 'Cao (HD-2D + Ánh sáng Normal)',
  },
  medium: {
    maxDpr: 1.5,
    sparkCount: 1200,
    enableNormalMaps: true,
    enableRimGlow: false,
    labelVi: 'Trung Bình (Tối ưu Mobile)',
  },
  lite: {
    maxDpr: 1,
    sparkCount: 400,
    enableNormalMaps: false,
    enableRimGlow: false,
    labelVi: 'Nhẹ (Tiết Kiệm Pin)',
  },
};

/** Optional environment overrides for deterministic quality tier detection. */
export interface QualityDetectionEnv {
  webglSupported?: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  viewportWidth?: number;
}

/**
 * Safely probes whether a WebGL (WebGL2 or WebGL1) context can be created.
 * Always returns `false` in headless/Node environments without a `document`.
 */
export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      return false;
    }
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Automatically selects an appropriate {@link QualityTier} from WebGL support,
 * CPU core count, device RAM, and viewport width.
 */
export function detectQualityTier(env?: QualityDetectionEnv): QualityTier {
  const webglSupported = env?.webglSupported ?? isWebGLAvailable();
  if (!webglSupported) {
    return 'lite';
  }

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;

  const cores =
    env?.hardwareConcurrency ??
    (nav && typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined);

  const rawDeviceMemory =
    nav && typeof (nav as Navigator & { deviceMemory?: unknown }).deviceMemory === 'number'
      ? (nav as Navigator & { deviceMemory: number }).deviceMemory
      : undefined;
  const memoryGb = env?.deviceMemoryGb ?? rawDeviceMemory;

  const viewportWidth =
    env?.viewportWidth ?? (win && typeof win.innerWidth === 'number' ? win.innerWidth : undefined);

  if ((cores !== undefined && cores <= 2) || (memoryGb !== undefined && memoryGb <= 2)) {
    return 'lite';
  }

  if (
    (viewportWidth !== undefined && viewportWidth < 768) ||
    (cores !== undefined && cores < 6) ||
    (memoryGb !== undefined && memoryGb < 6)
  ) {
    return 'medium';
  }

  return 'high';
}

/**
 * Resolves the active stage renderer (`'25d'` vs `'2d'`) from user preference,
 * detected quality tier, and WebGL capability.
 * In `'auto'` mode, `'high'` and `'medium'` use `'25d'`, while `'lite'` stays on `'2d'`.
 */
export function resolveEffectiveRenderMode(
  pref: RenderModePreference,
  qualityTier: QualityTier,
  webglSupported: boolean
): EffectiveRenderMode {
  if (!webglSupported || pref === '2d') {
    return '2d';
  }
  if (pref === '25d') {
    return '25d';
  }
  return qualityTier === 'lite' ? '2d' : '25d';
}

/** Atmosphere, sky shader, fracture emission, and key-light palette for one Celestial Vault. */
export interface Vault25DTheme {
  vaultId: number;
  name: string;
  fogHex: string;
  skyPrimaryHex: string;
  skySecondaryHex: string;
  crackHex: string;
  directionalHex: string;
}

/** 2.5D atmosphere and lighting palettes aligned with all 9 {@link CELESTIAL_VAULTS}. */
export const VAULT_25D_THEMES: readonly Vault25DTheme[] = [
  {
    vaultId: 1,
    name: CELESTIAL_VAULTS[0].name, // Thiết Vân Vòm (iron-orange)
    fogHex: '#0c1220',
    skyPrimaryHex: '#0a0f1d',
    skySecondaryHex: '#182236',
    crackHex: '#FF9E00',
    directionalHex: '#FF6B1A',
  },
  {
    vaultId: 2,
    name: CELESTIAL_VAULTS[1].name, // Cổ Đồng Thiên (oxidized bronze)
    fogHex: '#1d140c',
    skyPrimaryHex: '#1a120b',
    skySecondaryHex: '#3a2310',
    crackHex: '#F59E0B',
    directionalHex: '#FBBF24',
  },
  {
    vaultId: 3,
    name: CELESTIAL_VAULTS[2].name, // Lôi Tiêu Điện (electric-cyan storm)
    fogHex: '#130c26',
    skyPrimaryHex: '#140b24',
    skySecondaryHex: '#2c134d',
    crackHex: '#22D3EE',
    directionalHex: '#00F0FF',
  },
  {
    vaultId: 4,
    name: CELESTIAL_VAULTS[3].name, // Hàn Băng Thần (glacial frost)
    fogHex: '#0a1c2e',
    skyPrimaryHex: '#081826',
    skySecondaryHex: '#123654',
    crackHex: '#38BDF8',
    directionalHex: '#7DD3FC',
  },
  {
    vaultId: 5,
    name: CELESTIAL_VAULTS[4].name, // Xích Diễm Giới (magma-crimson)
    fogHex: '#240a08',
    skyPrimaryHex: '#260b08',
    skySecondaryHex: '#541812',
    crackHex: '#EF4444',
    directionalHex: '#FF4D2E',
  },
  {
    vaultId: 6,
    name: CELESTIAL_VAULTS[5].name, // Huyền Thủy Hải (abyssal teal)
    fogHex: '#071b24',
    skyPrimaryHex: '#06181f',
    skySecondaryHex: '#103b4d',
    crackHex: '#06B6D4',
    directionalHex: '#22D3EE',
  },
  {
    vaultId: 7,
    name: CELESTIAL_VAULTS[6].name, // Bát Quái Phong (formation jade)
    fogHex: '#171b0c',
    skyPrimaryHex: '#181a0b',
    skySecondaryHex: '#363a18',
    crackHex: '#84CC16',
    directionalHex: '#A3E635',
  },
  {
    vaultId: 8,
    name: CELESTIAL_VAULTS[7].name, // Hư Không Đoạn (cosmic indigo void)
    fogHex: '#0a0718',
    skyPrimaryHex: '#090614',
    skySecondaryHex: '#1c133b',
    crackHex: '#818CF8',
    directionalHex: '#A5B4FC',
  },
  {
    vaultId: 9,
    name: CELESTIAL_VAULTS[8].name, // Hỗn Độn Thiên (void-purple / gold)
    fogHex: '#190826',
    skyPrimaryHex: '#160524',
    skySecondaryHex: '#3b0d54',
    crackHex: '#FACC15',
    directionalHex: '#F59E0B',
  },
];

/**
 * Returns the 2.5D lighting/sky theme for a Celestial Vault floor (`1..9`),
 * falling back to Floor 1 (`Thiết Vân Vòm`) for unknown IDs.
 */
export function getVault25DTheme(vaultId: number): Vault25DTheme {
  return VAULT_25D_THEMES.find((theme) => theme.vaultId === vaultId) ?? VAULT_25D_THEMES[0];
}

/** GPU-ready typed-array buffers for ballistic forge sparks (`y = y0 + vy*t - 0.5*g*t^2`). */
export interface GpuSparkAttributes {
  count: number;
  cursor: number;
  gravity: number;
  /** Initial spawn origin `(x0, y0, z0)` per particle (`count * 3`). */
  positions: Float32Array;
  /** Initial velocity `(vx, vy, vz)` per particle (`count * 3`). */
  velocities: Float32Array;
  /** Pair `(spawnTime, duration)` per particle (`count * 2`). */
  lifetimes: Float32Array;
  /** RGB color `(r, g, b)` in `[0, 1]` per particle (`count * 3`). */
  colors: Float32Array;
  /** Point size per particle (`count`). */
  sizes: Float32Array;
}

/**
 * Allocates zero-GC typed arrays for GPU spark rendering, clamped to `FORGE_SPARK_BUFFER_SIZE`
 * and initialized with expired lifetimes (`spawnTime = -100`) so idle slots stay invisible.
 */
export function createGpuSparkAttributes(
  count: number = FORGE_SPARK_BUFFER_SIZE
): GpuSparkAttributes {
  const safeCount = Number.isFinite(count)
    ? Math.max(0, Math.min(FORGE_SPARK_BUFFER_SIZE, Math.floor(count)))
    : FORGE_SPARK_BUFFER_SIZE;

  const positions = new Float32Array(safeCount * 3);
  const velocities = new Float32Array(safeCount * 3);
  const lifetimes = new Float32Array(safeCount * 2);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const i2 = i * 2;
    lifetimes[i2] = -100;
    lifetimes[i2 + 1] = 1.0;
  }

  return {
    count: safeCount,
    cursor: 0,
    gravity: SPARK_GRAVITY,
    positions,
    velocities,
    lifetimes,
    colors,
    sizes,
  };
}

/**
 * Writes a burst of ballistic sparks into the {@link GpuSparkAttributes} ring buffer.
 * Matches `spawnForgeSparkBurst` semantics for SELF golden sparks vs PEER ghost sparks.
 */
export function spawnGpuSparkBurst(
  attrs: GpuSparkAttributes,
  params: SpawnSparkBurstParams
): SpawnSparkBurstResult {
  const isSelf = params.origin === 'SELF';
  if (attrs.count <= 0) {
    return { startIndex: 0, count: 0, isSelf, avgPointSize: 0, avgAlpha: 0 };
  }

  const defaultCount = isSelf
    ? params.quality === 'PERFECT'
      ? 140
      : params.quality === 'GREAT'
      ? 85
      : 32
    : params.quality === 'PERFECT'
    ? 44
    : params.quality === 'GREAT'
    ? 28
    : 18;

  const count = Math.min(attrs.count, Math.max(0, params.customCount ?? defaultCount));
  const startIndex = attrs.cursor;
  let sizeSum = 0;
  let alphaSum = 0;

  for (let i = 0; i < count; i++) {
    const idx = (startIndex + i) % attrs.count;
    const i2 = idx * 2;
    const i3 = idx * 3;

    const spreadX = isSelf ? 0.85 : 1.55;
    const spreadZ = isSelf ? 0.52 : 0.92;
    attrs.positions[i3] = (Math.random() - 0.5) * spreadX;
    attrs.positions[i3 + 1] = 0.37 + Math.random() * 0.05;
    attrs.positions[i3 + 2] = (Math.random() - 0.5) * spreadZ;

    const theta = Math.random() * Math.PI * 2;
    const radialSpeed = isSelf
      ? (params.quality === 'PERFECT' ? 2.6 : 1.8) + Math.random() * 3.8
      : 1.4 + Math.random() * 2.8;
    const upwardSpeed = isSelf
      ? (params.quality === 'PERFECT' ? 5.2 : 4.0) + Math.random() * 4.2
      : (params.quality === 'PERFECT' ? 3.8 : 2.8) + Math.random() * 3.0;

    attrs.velocities[i3] = Math.cos(theta) * radialSpeed;
    attrs.velocities[i3 + 1] = upwardSpeed;
    attrs.velocities[i3 + 2] = Math.sin(theta) * radialSpeed;

    if (isSelf) {
      const goldMix = Math.random();
      attrs.colors[i3] = 1.0;
      attrs.colors[i3 + 1] = 0.84 + goldMix * 0.14;
      attrs.colors[i3 + 2] = 0.22 + goldMix * 0.45;
    } else {
      const cyanMix = Math.random();
      attrs.colors[i3] = 0.56 + cyanMix * 0.42;
      attrs.colors[i3 + 1] = 0.88 + cyanMix * 0.11;
      attrs.colors[i3 + 2] = 1.0;
    }

    const duration = isSelf ? 0.85 + Math.random() * 0.65 : 0.75 + Math.random() * 0.55;
    const pointSize = isSelf
      ? (params.quality === 'PERFECT' ? 22.0 : 18.0) + Math.random() * 8.0
      : (params.quality === 'PERFECT' ? 9.0 : 7.0) + Math.random() * 3.5;
    const baseAlpha = isSelf ? 0.95 + Math.random() * 0.05 : 0.35 + Math.random() * 0.16;

    const initialLeadSec = (i / Math.max(1, count)) * (isSelf ? 0.18 : 0.22);
    attrs.lifetimes[i2] = params.currentTime - initialLeadSec;
    attrs.lifetimes[i2 + 1] = duration;
    attrs.sizes[idx] = pointSize;

    sizeSum += pointSize;
    alphaSum += baseAlpha;
  }

  attrs.cursor = (startIndex + count) % attrs.count;

  return {
    startIndex,
    count,
    isSelf,
    avgPointSize: count > 0 ? sizeSum / count : 0,
    avgAlpha: count > 0 ? alphaSum / count : 0,
  };
}

/**
 * Evaluates a spark's world position `[x, y, z]` at `currentTime` using `rules.ts`'s
 * ballistic gravity equation (`y = y0 + vy*t - 0.5*g*t^2`), or `null` if inactive/expired.
 */
export function evaluateGpuSparkPosition(
  attrs: GpuSparkAttributes,
  index: number,
  currentTime: number
): [number, number, number] | null {
  if (index < 0 || index >= attrs.count || attrs.sizes[index] <= 0) {
    return null;
  }

  const i2 = index * 2;
  const spawnTime = attrs.lifetimes[i2];
  const duration = attrs.lifetimes[i2 + 1];
  const dt = currentTime - spawnTime;
  if (dt < 0 || dt > duration) {
    return null;
  }

  const i3 = index * 3;
  return computeSparkBallisticPosition(
    attrs.positions[i3],
    attrs.positions[i3 + 1],
    attrs.positions[i3 + 2],
    attrs.velocities[i3],
    attrs.velocities[i3 + 1],
    attrs.velocities[i3 + 2],
    dt,
    attrs.gravity
  );
}
