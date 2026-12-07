import {
  evaluateHero2DStrikePose,
  HERO_STRIKE_DOWNSTROKE_SEC,
  HERO_STRIKE_TOTAL_SEC,
  type Hero2DStrikePose,
} from './rules';

/** Optional socket coordinates where a weapon attaches to `hammer_arm`. */
export interface CutoutWeaponSocket {
  offsetX: number;
  offsetY: number;
}

/** Metadata for a single cutout region inside `cutout_manifest.json`. */
export interface CutoutPartMeta {
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  parent: string;
  zIndex: number;
  weaponSocket?: CutoutWeaponSocket;
  tier?: number;
  label?: string;
  accentHex?: string;
}

/** Reference stage proportions used to calibrate the cutout hero scale. */
export interface CutoutStageReference {
  width: number;
  height: number;
  footAnchorX: number;
  footAnchorY: number;
  stageScale: number;
}

/** Manifest describing the hero modular cutout texture atlas and joint hierarchy. */
export interface CutoutManifest {
  version: number;
  skinId: string;
  atlas: string;
  normalMap: string;
  width: number;
  height: number;
  stageReference: CutoutStageReference;
  regions: Record<string, CutoutPartMeta>;
}

/** Visual weapon tier keys defined in `cutout_manifest.json`. */
export type WeaponTierKey = 'weapon_tier_1' | 'weapon_tier_2' | 'weapon_tier_3';

/** Evaluated 60 FPS modular cutout pose for all hero joints. */
export interface ModularHeroPose {
  phase: Hero2DStrikePose['phase'];
  /** True during the 40ms impact hitstop window at `HERO_STRIKE_DOWNSTROKE_SEC`. */
  isHitstop: boolean;
  /** Vertical torso breathing / slam offset in reference hero pixels. */
  torsoOffsetY: number;
  /** Horizontal squash & stretch factor. */
  scaleX: number;
  /** Vertical squash & stretch factor. */
  scaleY: number;
  /** Flowing cape rotation in radians around shoulder pin. */
  capeAngleRad: number;
  /** Subtle head nod/lean rotation in radians around neck pivot. */
  headAngleRad: number;
  /** Vertical head bob offset in reference hero pixels. */
  headOffsetY: number;
  /** Shoulder-arm swing rotation in radians around `hammer_arm` pivot. */
  armAngleRad: number;
  /** Local wrist/weapon follow-through rotation in radians relative to `hammer_arm` socket. */
  weaponAngleRad: number;
  /** Rim-light intensity multiplier. */
  rimIntensity: number;
}

/** UV & pixel rectangle metadata for a frame in `forge_actors_atlas.json`. */
export interface ForgeAtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  pivotX: number;
  pivotY: number;
}

/** Packed sprite atlas manifest for peers, anvils, and golem props. */
export interface ForgeActorsAtlasManifest {
  width: number;
  height: number;
  frames: Record<string, ForgeAtlasFrame>;
}

/** 40ms freeze frame right at `HERO_STRIKE_DOWNSTROKE_SEC` impact peak for weighty anvil contact. */
export const HERO_HITSTOP_SEC = 0.04;

const PEER_FRAME_COUNT = 6;
const TIER_3_RARITIES = new Set(['epic', 'legendary', 'mythic', 'tier_b', 'tier_a', 'tier_s']);
const TIER_2_RARITIES = new Set(['uncommon', 'rare', 'tier_d', 'tier_c']);

interface StanceKinematicsBias {
  capeSpeedMult: number;
  capeAmpMult: number;
  rimAdd: number;
  stanceOffsetY: number;
}

const DEFAULT_STANCE_BIAS: StanceKinematicsBias = {
  capeSpeedMult: 1.0,
  capeAmpMult: 1.0,
  rimAdd: 0.0,
  stanceOffsetY: 0.0,
};

const STANCE_BIASES: Record<string, StanceKinematicsBias> = {
  q: { capeSpeedMult: 1.15, capeAmpMult: 1.05, rimAdd: 0.08, stanceOffsetY: 0.0 },
  thunder: { capeSpeedMult: 1.15, capeAmpMult: 1.05, rimAdd: 0.08, stanceOffsetY: 0.0 },
  w: { capeSpeedMult: 1.05, capeAmpMult: 1.08, rimAdd: 0.14, stanceOffsetY: 0.0 },
  fire: { capeSpeedMult: 1.05, capeAmpMult: 1.08, rimAdd: 0.14, stanceOffsetY: 0.0 },
  e: { capeSpeedMult: 0.9, capeAmpMult: 0.92, rimAdd: 0.04, stanceOffsetY: 0.8 },
  gravity: { capeSpeedMult: 0.9, capeAmpMult: 0.92, rimAdd: 0.04, stanceOffsetY: 0.8 },
  r: { capeSpeedMult: 1.08, capeAmpMult: 1.14, rimAdd: 0.1, stanceOffsetY: -0.4 },
  mystic: { capeSpeedMult: 1.08, capeAmpMult: 1.14, rimAdd: 0.1, stanceOffsetY: -0.4 },
};

function getStanceBias(stance?: string): StanceKinematicsBias {
  if (!stance) return DEFAULT_STANCE_BIAS;
  const key = stance.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(STANCE_BIASES, key)
    ? STANCE_BIASES[key]
    : DEFAULT_STANCE_BIAS;
}

/**
 * Resolve which visual hammer tier (`weapon_tier_1..3`) should be mounted onto the hero cutout rig.
 */
export function resolveWeaponTierKey(params: {
  hammerUpgradeLevel: number;
  equippedHammerRarity?: string;
  equippedHammerId?: string;
}): WeaponTierKey {
  const level = Number.isFinite(params.hammerUpgradeLevel) ? params.hammerUpgradeLevel : 0;
  const rarity = (params.equippedHammerRarity ?? '').trim().toLowerCase();
  const id = (params.equippedHammerId ?? '').trim().toLowerCase();

  if (TIER_3_RARITIES.has(rarity) || id.includes('celestial') || level >= 25) {
    return 'weapon_tier_3';
  }
  if (TIER_2_RARITIES.has(rarity) || level >= 8) {
    return 'weapon_tier_2';
  }
  return 'weapon_tier_1';
}

/**
 * Evaluate smooth 60 FPS modular cutout joint kinematics using `evaluateHero2DStrikePose`,
 * with a 40ms hitstop clamp at the impact peak (`HERO_STRIKE_DOWNSTROKE_SEC`).
 */
export function computeModularHeroPose(params: {
  timeSec: number;
  strikeTimerSec: number;
  strikeDurationSec?: number;
  isCrit?: boolean;
  stance?: string;
}): ModularHeroPose {
  const safeTime = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const duration =
    typeof params.strikeDurationSec === 'number' &&
    Number.isFinite(params.strikeDurationSec) &&
    params.strikeDurationSec > 0
      ? params.strikeDurationSec
      : HERO_STRIKE_TOTAL_SEC;
  const rawStrikeTimer = params.strikeTimerSec;
  const isStriking =
    Number.isFinite(rawStrikeTimer) && rawStrikeTimer >= 0 && rawStrikeTimer <= duration;
  const stanceBias = getStanceBias(params.stance);

  let poseElapsed = -1;
  let isHitstop = false;
  let effectiveTimeSec = safeTime;

  if (isStriking) {
    const timeScale = HERO_STRIKE_TOTAL_SEC / duration;
    const scaledElapsed = rawStrikeTimer * timeScale;
    const hitstopEnd = Math.min(
      HERO_STRIKE_TOTAL_SEC,
      HERO_STRIKE_DOWNSTROKE_SEC + HERO_HITSTOP_SEC,
    );

    if (scaledElapsed < HERO_STRIKE_DOWNSTROKE_SEC) {
      poseElapsed = scaledElapsed;
    } else if (scaledElapsed <= hitstopEnd) {
      poseElapsed = HERO_STRIKE_DOWNSTROKE_SEC;
      isHitstop = true;
      // Hold ambient oscillators steady during the 40ms impact freeze frame.
      const hitstopDelta = (scaledElapsed - HERO_STRIKE_DOWNSTROKE_SEC) / timeScale;
      effectiveTimeSec = safeTime - hitstopDelta;
    } else {
      const remainingSpan = Math.max(1e-4, HERO_STRIKE_TOTAL_SEC - hitstopEnd);
      const recoverySpan = HERO_STRIKE_TOTAL_SEC - HERO_STRIKE_DOWNSTROKE_SEC;
      const recoveryRatio = (scaledElapsed - hitstopEnd) / remainingSpan;
      poseElapsed = HERO_STRIKE_DOWNSTROKE_SEC + recoveryRatio * recoverySpan;
    }
  }

  const basePose = evaluateHero2DStrikePose(poseElapsed, effectiveTimeSec);
  const critActive = Boolean(params.isCrit) && isStriking;
  const critSwingMult = critActive ? 1.12 : 1.0;

  // Cape sway: gentle continuous sin-wave in idle, whipped back/forward by strike momentum.
  const idleCapeWave =
    (Math.sin(effectiveTimeSec * 2.2 * stanceBias.capeSpeedMult) * 0.065 +
      Math.cos(effectiveTimeSec * 1.15 * stanceBias.capeSpeedMult) * 0.02) *
    stanceBias.capeAmpMult;

  let strikeCapeImpulse = 0;
  let headAngleRad = Math.sin(effectiveTimeSec * 2.8 + 0.4) * 0.032;
  let headOffsetY = basePose.torsoOffsetY * 1.05 + Math.sin(effectiveTimeSec * 2.8 - 0.5) * 0.8;
  let wristFollowThrough = Math.sin(effectiveTimeSec * 2.8 - 0.6) * 0.04;

  if (poseElapsed >= 0) {
    if (poseElapsed <= HERO_STRIKE_DOWNSTROKE_SEC) {
      const p = Math.max(0, Math.min(1, poseElapsed / HERO_STRIKE_DOWNSTROKE_SEC));
      const downP = Math.min(1, Math.max(0, (p - 0.2) / 0.72));
      if (p < 0.2) {
        const w = p / 0.2;
        strikeCapeImpulse = 0.1 * w;
        headAngleRad = -0.075 * w;
        wristFollowThrough = 0.14 * w;
      } else {
        const snap = Math.sin(downP * Math.PI * 0.5);
        strikeCapeImpulse = 0.1 - 0.32 * snap;
        headAngleRad = -0.075 + 0.175 * snap;
        wristFollowThrough = (0.14 - 0.32 * Math.sin(downP * Math.PI) + 0.14 * downP) * critSwingMult;
      }
      headOffsetY = basePose.torsoOffsetY * 1.08;
    } else {
      const recProg = Math.max(
        0,
        Math.min(
          1,
          (poseElapsed - HERO_STRIKE_DOWNSTROKE_SEC) /
            (HERO_STRIKE_TOTAL_SEC - HERO_STRIKE_DOWNSTROKE_SEC),
        ),
      );
      const decay = Math.pow(1 - recProg, 1.8);
      strikeCapeImpulse = -0.22 * decay + Math.sin(recProg * Math.PI) * 0.08;
      headAngleRad = 0.1 * decay + Math.sin(effectiveTimeSec * 2.8 + 0.4) * 0.032 * (1 - decay);
      headOffsetY = basePose.torsoOffsetY * 1.06;
      wristFollowThrough = (0.14 * decay - Math.sin(recProg * Math.PI) * 0.09) * critSwingMult;
    }
  }

  // Calibrate relative to cutout arm's resting orientation (+0.78 rad baseline cancels -0.78 idle offset)
  // so at idle the arm rests cleanly in front without covering the hero's face, then swings onto the anvil.
  const rawArmDelta = basePose.hammerAngleRad + 0.78;
  const armAngleRad = Number((rawArmDelta * 0.45).toFixed(4));
  const critScaleDelta = critActive && basePose.phase === 'IMPACT' ? 0.04 : 0;
  const rimCritBoost = critActive ? (basePose.phase === 'IMPACT' ? 1.4 : 1.2) : 1.0;

  return {
    phase: basePose.phase,
    isHitstop,
    torsoOffsetY: basePose.torsoOffsetY + stanceBias.stanceOffsetY,
    scaleX: basePose.scaleX + critScaleDelta,
    scaleY: basePose.scaleY - critScaleDelta * 0.75,
    capeAngleRad: idleCapeWave + strikeCapeImpulse * stanceBias.capeAmpMult,
    headAngleRad,
    headOffsetY,
    armAngleRad,
    weaponAngleRad: wristFollowThrough,
    rimIntensity: (basePose.rimIntensity + stanceBias.rimAdd) * rimCritBoost,
  };
}

/**
 * Look up a frame safely from `ForgeActorsAtlasManifest`. Returns `null` if absent.
 */
export function getAtlasFrame(
  manifest: ForgeActorsAtlasManifest,
  key: string,
): ForgeAtlasFrame | null {
  if (!manifest || !manifest.frames) return null;
  if (!Object.prototype.hasOwnProperty.call(manifest.frames, key)) return null;
  return manifest.frames[key];
}

/**
 * Map a peer animation frame index to its atlas key (`peer_f0`..`peer_f5`).
 */
export function getPeerFrameKey(frameIdx: number): string {
  const safeIdx = Number.isFinite(frameIdx) ? Math.floor(frameIdx) : 0;
  const clamped = Math.max(0, Math.min(PEER_FRAME_COUNT - 1, safeIdx));
  return `peer_f${clamped}`;
}
