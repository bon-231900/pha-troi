import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
  useMemo,
} from 'react';
import * as THREE from 'three';
import {
  HERO_STRIKE_TOTAL_SEC,
  HERO_STANCE_PALETTES,
  CHARACTER_SKINS,
  CELESTIAL_VAULTS,
  SPARK_GRAVITY,
  type StanceKey,
} from '../game/rules';
import {
  type CutoutManifest,
  type CutoutPartMeta,
  type ForgeActorsAtlasManifest,
  type ModularHeroPose,
  type WeaponTierKey,
  computeModularHeroPose,
  getAtlasFrame,
  getPeerFrameKey,
} from '../game/modularCutout';
import {
  type QualityTier,
  QUALITY_TIER_SETTINGS,
  isWebGLAvailable,
  detectQualityTier,
  getVault25DTheme,
  createGpuSparkAttributes,
  spawnGpuSparkBurst,
} from '../game/stage25dConfig';
import { hapticEngine } from '../game/haptics';
import { createShatterableSkyDome } from './ShatterableSkyDome';
import type {
  CommunityPanoramicForgeCanvasHandle,
  CommunityPanoramicForgeCanvasProps,
  RemotePeerStrikePayload,
  RemotePeerInfo,
} from './CommunityPanoramicForgeCanvas';

export interface CelestialForgeStage25DProps extends CommunityPanoramicForgeCanvasProps {
  qualityTier?: QualityTier;
  vaultId?: number;
  onWebGLUnavailable?: () => void;
}

const MAX_PEERS = 24;
const LIGHTNING_PILLAR_POOL_SIZE = 8;
const LIGHTNING_PILLAR_DURATION_SEC = 0.35;
const ANVIL_FLASH_DURATION_SEC = 0.15;
const PX_TO_WORLD = 0.0030;

const STANCE_TO_SECT: Record<string, string> = {
  Q: 'thunder',
  W: 'fire',
  E: 'gravity',
  R: 'mystic',
  thunder: 'thunder',
  fire: 'fire',
  gravity: 'gravity',
  mystic: 'mystic',
};

const SECT_COLORS: Record<string, { glow: string; light: string; spark: string }> = {
  thunder: { glow: '#00F0FF', light: '#38BDF8', spark: '#E0F2FE' },
  fire: { glow: '#FF5500', light: '#FB923C', spark: '#FED7AA' },
  gravity: { glow: '#A855F7', light: '#C084FC', spark: '#F3E8FF' },
  mystic: { glow: '#10B981', light: '#34D399', spark: '#D1FAE5' },
};

const PLAQUE_PALETTES: Record<
  string,
  { gold: string; rim: string; glow: string; gem: string; text: string; bg1: string; bg2: string }
> = {
  hero: {
    gold: '#e0c184',
    rim: '#c8a25a',
    glow: '#18140f',
    gem: '#e0c184',
    text: '#f6f0e4',
    bg1: 'rgba(28, 24, 20, 0.95)',
    bg2: 'rgba(13, 11, 9, 0.97)',
  },
  thunder: {
    gold: '#a8cedb',
    rim: '#7eaec0',
    glow: '#18140f',
    gem: '#9bc4d1',
    text: '#ece5d8',
    bg1: 'rgba(26, 23, 20, 0.94)',
    bg2: 'rgba(13, 11, 9, 0.97)',
  },
  fire: {
    gold: '#e8b684',
    rim: '#c86a3a',
    glow: '#18140f',
    gem: '#de8b5b',
    text: '#f6f0e4',
    bg1: 'rgba(30, 20, 15, 0.94)',
    bg2: 'rgba(14, 10, 8, 0.97)',
  },
  mystic: {
    gold: '#a8ccb7',
    rim: '#628d76',
    glow: '#18140f',
    gem: '#7eb394',
    text: '#ece5d8',
    bg1: 'rgba(20, 24, 20, 0.94)',
    bg2: 'rgba(12, 11, 9, 0.97)',
  },
  gravity: {
    gold: '#e0c184',
    rim: '#b08b46',
    glow: '#18140f',
    gem: '#c8a25a',
    text: '#f6f0e4',
    bg1: 'rgba(26, 21, 16, 0.94)',
    bg2: 'rgba(13, 11, 9, 0.97)',
  },
};

// ============================================================================
// SHADERS (9-Tier Sky Backdrop & GPU Ballistic Sparks)
// ============================================================================

const SKY_BACKDROP_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_BACKDROP_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uCrackColor;
  uniform float uCrackProgress;
  uniform float uFlash;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.14, 0.86, elev));

    // Subtle cosmic aurora wash
    float aurora = sin(dir.x * 4.2 + uTime * 0.18) * cos(dir.z * 3.5 - uTime * 0.14);
    float auroraMask = smoothstep(0.08, 0.65, dir.y) * smoothstep(0.25, 0.92, aurora * 0.5 + 0.5);
    col += uCrackColor * auroraMask * (0.06 + uCrackProgress * 0.22 + uFlash * 0.16);

    // Crisp pinpoint stars high in night sky (never cluttering the mountains)
    vec3 grid = dir * 165.0;
    vec3 cell = floor(grid);
    vec3 local = fract(grid) - 0.5;
    float starRand = hash31(cell);
    if (starRand > 0.986 && dir.y > 0.14) {
      float d = length(local);
      float dotAlpha = smoothstep(0.11, 0.015, d);
      float twinkle = 0.5 + 0.5 * sin(uTime * 2.4 + starRand * 120.0);
      col += vec3(0.85, 0.94, 1.0) * dotAlpha * twinkle * 0.55;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const GPU_SPARK_VERTEX_SHADER = `
  attribute vec3 aVelocity;
  attribute vec2 aLifetime;
  attribute vec3 aColor;
  attribute float aSize;

  uniform float uTime;
  uniform float uGravity;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float age = uTime - aLifetime.x;
    float duration = max(0.05, aLifetime.y);

    if (age < 0.0 || age > duration || aSize <= 0.01) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = vec3(0.0);
      return;
    }

    float life = clamp(age / duration, 0.0, 1.0);
    vec3 pos = position + aVelocity * age + vec3(0.0, -0.5 * uGravity * age * age, 0.0);

    // Subtle bounce on central dais surface
    if (pos.y < 0.05) {
      pos.y = 0.05 + abs(pos.y - 0.05) * 0.28;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float fadeIn = smoothstep(0.0, 0.05, life);
    float fadeOut = 1.0 - smoothstep(0.32, 1.0, life);
    vAlpha = fadeIn * fadeOut;
    vColor = aColor;

    float dist = max(1.8, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (1.85 / dist) * (0.45 + 0.55 * fadeOut), 1.5, 10.5);
  }
`;

const GPU_SPARK_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 18.0);
    float halo = smoothstep(0.48, 0.06, d);
    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.9), core * 0.85);
    float alpha = clamp(vAlpha * (core * 1.25 + halo * 0.45), 0.0, 1.0);
    if (alpha <= 0.02) discard;

    gl_FragColor = vec4(col * (1.15 + core * 0.7), alpha);
  }
`;

// ============================================================================
// 24 AMPHITHEATER PEER COORDINATES (SEMI-CIRCULAR 3-TIER ARC)
// ============================================================================

interface PeerAmphitheaterSlot {
  id: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  facing: 1 | -1;
  speed: number;
  phase: number;
  isReal: boolean;
  name: string;
  stance: StanceKey;
}

function createAmphitheaterPeerSlots(): PeerAmphitheaterSlot[] {
  const slots: PeerAmphitheaterSlot[] = [];
  // Tier 1: 8 foreground promenade stations flanking the central altar
  const tier1Angles = [-1.22, -0.96, -0.70, -0.44, 0.44, 0.70, 0.96, 1.22];
  for (let i = 0; i < 8; i++) {
    const ang = tier1Angles[i];
    const radiusX = 4.6;
    const radiusZ = 2.4;
    const x = Math.sin(ang) * radiusX;
    const z = -1.6 - Math.cos(ang) * radiusZ;
    slots.push({
      id: i,
      x,
      y: 0.08,
      z,
      scale: 0.95,
      facing: x < 0 ? 1 : -1,
      speed: 0.95 + (i % 4) * 0.08,
      phase: (i * 0.17) % 1,
      isReal: false,
      name: '',
      stance: (['Q', 'W', 'E', 'R'] as StanceKey[])[i % 4],
    });
  }

  // Tier 2: 12 midground colosseum wing stations
  const tier2Angles = [
    -1.42, -1.24, -1.06, -0.88, -0.68, -0.48,
    0.48, 0.68, 0.88, 1.06, 1.24, 1.42,
  ];
  for (let i = 0; i < 12; i++) {
    const ang = tier2Angles[i];
    const radiusX = 6.6;
    const radiusZ = 3.2;
    const x = Math.sin(ang) * radiusX;
    const z = -4.2 - Math.cos(ang) * radiusZ;
    slots.push({
      id: 8 + i,
      x,
      y: 0.75 + (i % 2) * 0.25,
      z,
      scale: 0.82,
      facing: x < 0 ? 1 : -1,
      speed: 0.92 + (i % 5) * 0.07,
      phase: (i * 0.23) % 1,
      isReal: false,
      name: '',
      stance: (['Q', 'W', 'E', 'R'] as StanceKey[])[i % 4],
    });
  }

  // Tier 3: 4 high mountain spire stations
  const tier3Angles = [-1.30, -0.95, 0.95, 1.30];
  for (let i = 0; i < 4; i++) {
    const ang = tier3Angles[i];
    const radiusX = 7.4;
    const radiusZ = 2.6;
    const x = Math.sin(ang) * radiusX;
    const z = -6.6 - Math.cos(ang) * radiusZ;
    slots.push({
      id: 20 + i,
      x,
      y: 1.95 + (i === 1 || i === 2 ? 0.2 : 0),
      z,
      scale: 0.72,
      facing: x < 0 ? 1 : -1,
      speed: 1.0 + (i % 3) * 0.06,
      phase: (i * 0.31) % 1,
      isReal: false,
      name: '',
      stance: (['Q', 'W', 'E', 'R'] as StanceKey[])[i % 4],
    });
  }

  return slots;
}

// ============================================================================
// 2D OVERLAY TYPES & HELPERS
// ============================================================================

interface FloatingCombatText2D {
  id: number;
  kind: 'damage' | 'skill';
  valueText: string;
  badgeText?: string;
  isGolden?: boolean;
  isCrit?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  glowColor: string;
  ageSec: number;
  durationSec: number;
  scale: number;
}

interface Shockwave2D {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface TouchRipple2D {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

function drawXianxiaPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  stanceKey = 'thunder',
  isHero = false,
  isReal = true
): void {
  if (!text || !text.trim()) return;

  ctx.save();
  ctx.translate(x, y);

  const sect = STANCE_TO_SECT[stanceKey] || 'thunder';
  const pal = isHero ? PLAQUE_PALETTES.hero : (PLAQUE_PALETTES[sect] || PLAQUE_PALETTES.thunder);

  ctx.font = isHero ? '700 14.5px "Lora", serif' : '700 12.5px "Lora", serif';
  const tw = ctx.measureText(text).width;

  const padX = isHero ? 18 : 14;
  const bw = Math.max(isHero ? 144 : 114, tw + padX * 2);
  const bh = isHero ? 24 : 21;
  const halfW = bw * 0.5;
  const halfH = bh * 0.5;

  if (!isReal) {
    ctx.globalAlpha = 0.55;
  }

  const chamfer = isHero ? 8 : 6;
  const wingNotch = isHero ? 7 : 5;

  ctx.save();
  const bodyGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  bodyGrad.addColorStop(0, pal.bg1);
  bodyGrad.addColorStop(1, pal.bg2);
  ctx.fillStyle = bodyGrad;

  ctx.beginPath();
  ctx.moveTo(-halfW + chamfer, -halfH);
  ctx.lineTo(halfW - chamfer, -halfH);
  ctx.lineTo(halfW, -halfH + chamfer);
  ctx.lineTo(halfW + wingNotch, 0);
  ctx.lineTo(halfW, halfH - chamfer);
  ctx.lineTo(halfW - chamfer, halfH);
  ctx.lineTo(-halfW + chamfer, halfH);
  ctx.lineTo(-halfW, halfH - chamfer);
  ctx.lineTo(-halfW - wingNotch, 0);
  ctx.lineTo(-halfW, -halfH + chamfer);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isReal ? pal.rim : 'rgba(166, 156, 142, 0.42)';
  ctx.lineWidth = isHero ? 1.6 : 1.1;
  ctx.stroke();
  ctx.restore();

  if (isReal) {
    ctx.save();
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.moveTo(0, -halfH - (isHero ? 4.5 : 3.5));
    ctx.lineTo(isHero ? 4 : 3, -halfH);
    ctx.lineTo(0, -halfH + (isHero ? 4 : 3));
    ctx.lineTo(-(isHero ? 4 : 3), -halfH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.gem;
    ctx.beginPath();
    ctx.arc(-halfW - 1.5, 0, isHero ? 2.2 : 1.8, 0, Math.PI * 2);
    ctx.arc(halfW + 1.5, 0, isHero ? 2.2 : 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.font = isHero ? '700 14.5px "Lora", serif' : '700 12.5px "Lora", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isReal ? pal.text : 'rgba(166, 156, 142, 0.78)';
  ctx.fillText(text, 0, 1);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// THREE.JS GEOMETRY & TEXTURE HELPERS
// ============================================================================

function buildCutoutPartGeometry(
  part: CutoutPartMeta,
  atlasW: number,
  atlasH: number,
  pxToWorld: number
): THREE.PlaneGeometry {
  const partScale = part.scale ?? 1;
  const pw = part.w * partScale * pxToWorld;
  const ph = part.h * partScale * pxToWorld;
  const geo = new THREE.PlaneGeometry(pw, ph);

  // Align local (0, 0) to the manifest pivot (Y-down pivotY converted to Y-up)
  geo.translate((0.5 - part.pivotX) * pw, (part.pivotY - 0.5) * ph, 0);

  const u0 = part.x / atlasW;
  const u1 = (part.x + part.w) / atlasW;
  const vTop = 1.0 - part.y / atlasH;
  const vBot = 1.0 - (part.y + part.h) / atlasH;

  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    uvAttr.setXY(i, u0 + u * (u1 - u0), vBot + v * (vTop - vBot));
  }
  uvAttr.needsUpdate = true;
  return geo;
}

function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const matOrList = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(matOrList)) {
      matOrList.forEach((m) => materials.add(m));
    } else if (matOrList) {
      materials.add(matOrList);
    }
  });

  materials.forEach((mat) => {
    const stdMat = mat as THREE.MeshStandardMaterial & {
      uniforms?: Record<string, { value: unknown }>;
    };
    const possibleTextures: Array<THREE.Texture | null | undefined> = [
      stdMat.map,
      stdMat.normalMap,
      stdMat.roughnessMap,
      stdMat.metalnessMap,
      stdMat.emissiveMap,
      stdMat.alphaMap,
    ];
    possibleTextures.forEach((tex) => {
      if (tex) textures.add(tex);
    });
    if (stdMat.uniforms) {
      Object.values(stdMat.uniforms).forEach((u) => {
        if (u?.value instanceof THREE.Texture) {
          textures.add(u.value);
        }
      });
    }
    mat.dispose();
  });

  textures.forEach((tex) => tex.dispose());
  geometries.forEach((geo) => geo.dispose());
}

function syncBufferUpdateRange(
  attr: THREE.BufferAttribute,
  startVertex: number,
  vertexCount: number,
  capacity: number
): void {
  if (vertexCount <= 0 || capacity <= 0) {
    attr.needsUpdate = true;
    return;
  }
  const itemSize = attr.itemSize;
  attr.clearUpdateRanges();
  const firstBatch = Math.min(vertexCount, capacity - startVertex);
  if (firstBatch > 0) {
    attr.addUpdateRange(startVertex * itemSize, firstBatch * itemSize);
  }
  const wrappedBatch = vertexCount - firstBatch;
  if (wrappedBatch > 0) {
    attr.addUpdateRange(0, wrappedBatch * itemSize);
  }
  attr.needsUpdate = true;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const CelestialForgeStage25D = forwardRef<
  CommunityPanoramicForgeCanvasHandle,
  CelestialForgeStage25DProps
>(function CelestialForgeStage25D(
  {
    bossHp,
    bossMaxHp,
    activeStance,
    gameState,
    playerName = '',
    onHeroStrikeAction,
    onPeerAutonomousDamage,
    className = '',
    equippedSkinId = 'skin_default',
    weaponTier = 'weapon_tier_1',
    autoForgeGolemActive = false,
    qualityTier,
    vaultId,
    onWebGLUnavailable,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolvedQualityTier = useMemo<QualityTier>(
    () => qualityTier ?? detectQualityTier(),
    [qualityTier]
  );

  // Live prop refs for 60 FPS loop (avoid effect recreation on gameplay ticks)
  const bossHpRef = useRef<number>(bossHp);
  const bossMaxHpRef = useRef<number>(bossMaxHp);
  const activeStanceRef = useRef<StanceKey>(activeStance);
  const gameStateRef = useRef<string>(gameState);
  const playerNameRef = useRef<string>(playerName);
  const equippedSkinIdRef = useRef<string>(equippedSkinId);
  const weaponTierRef = useRef<WeaponTierKey>(weaponTier);
  const autoForgeGolemActiveRef = useRef<boolean>(autoForgeGolemActive);
  const vaultIdRef = useRef<number | undefined>(vaultId);
  const qualityTierRef = useRef<QualityTier>(resolvedQualityTier);
  const onHeroStrikeActionRef = useRef(onHeroStrikeAction);
  const onPeerAutonomousDamageRef = useRef(onPeerAutonomousDamage);
  const onWebGLUnavailableRef = useRef(onWebGLUnavailable);

  bossHpRef.current = bossHp;
  bossMaxHpRef.current = bossMaxHp;
  activeStanceRef.current = activeStance;
  gameStateRef.current = gameState;
  playerNameRef.current = playerName;
  equippedSkinIdRef.current = equippedSkinId;
  weaponTierRef.current = weaponTier;
  autoForgeGolemActiveRef.current = autoForgeGolemActive;
  vaultIdRef.current = vaultId;
  qualityTierRef.current = resolvedQualityTier;
  onHeroStrikeActionRef.current = onHeroStrikeAction;
  onPeerAutonomousDamageRef.current = onPeerAutonomousDamage;
  onWebGLUnavailableRef.current = onWebGLUnavailable;

  // Imperative closures
  const executeHeroStrikeClosureRef = useRef<((forceGolden?: boolean) => void) | null>(null);
  const triggerThunderStormClosureRef = useRef<((count?: number, power?: number) => void) | null>(null);
  const triggerPeerWaveClosureRef = useRef<(() => void) | null>(null);
  const triggerRemotePeerStrikeClosureRef = useRef<((payload: RemotePeerStrikePayload) => void) | null>(null);
  const updateRemotePeersClosureRef = useRef<((peers: RemotePeerInfo[]) => void) | null>(null);
  const spawnCombatNumberClosureRef = useRef<
    ((
      damage: number,
      grade: 'NORMAL' | 'GREAT' | 'PERFECT' | 'GLANCING',
      multiplier: number,
      isCrit: boolean,
      isGolden: boolean,
      stanceKey: StanceKey
    ) => void) | null
  >(null);
  const spawnCombatTextClosureRef = useRef<
    ((text: string, subtext: string, color: string, glowColor: string, isGolden: boolean) => void) | null
  >(null);
  const triggerAutoForgeStrikeClosureRef = useRef<((damage: number) => void) | null>(null);
  const resetClosureRef = useRef<(() => void) | null>(null);
  const spawnTouchRippleClosureRef = useRef<((x: number, y: number) => void) | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  useImperativeHandle(
    ref,
    () => ({
      triggerHeroStrike: (forceGolden = false) => {
        executeHeroStrikeClosureRef.current?.(forceGolden);
      },
      triggerThunderStorm: (count = 6, power = 2.0) => {
        triggerThunderStormClosureRef.current?.(count, power);
      },
      triggerPeerWave: () => {
        triggerPeerWaveClosureRef.current?.();
      },
      triggerRemotePeerStrike: (payload: RemotePeerStrikePayload) => {
        triggerRemotePeerStrikeClosureRef.current?.(payload);
      },
      updateRemotePeers: (peers: RemotePeerInfo[]) => {
        updateRemotePeersClosureRef.current?.(peers);
      },
      spawnCombatNumber: (damage, grade, multiplier, isCrit, isGolden, stanceKey) => {
        spawnCombatNumberClosureRef.current?.(damage, grade, multiplier, isCrit, isGolden, stanceKey);
      },
      spawnCombatText: (text, subtext, color, glowColor, isGolden) => {
        spawnCombatTextClosureRef.current?.(text, subtext, color, glowColor, isGolden);
      },
      triggerAutoForgeStrike: (damage: number) => {
        triggerAutoForgeStrikeClosureRef.current?.(damage);
      },
      reset: () => {
        resetClosureRef.current?.();
      },
    }),
    []
  );

  const handleInteraction = useCallback((clientX?: number, clientY?: number) => {
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    if (typeof clientX === 'number' && typeof clientY === 'number' && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      spawnTouchRippleClosureRef.current?.(clientX - rect.left, clientY - rect.top);
    }
    if (gameStateRef.current === 'playing' || gameStateRef.current === 'title') {
      onHeroStrikeActionRef.current?.(false);
    }
  }, []);

  const handleTouch = useCallback(
    (e: React.TouchEvent) => {
      lastTouchTimeRef.current = performance.now();
      const touch = e.touches[0] || e.changedTouches[0];
      handleInteraction(touch?.clientX, touch?.clientY);
    },
    [handleInteraction]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (performance.now() - lastTouchTimeRef.current < 450) return;
      handleInteraction(e.clientX, e.clientY);
    },
    [handleInteraction]
  );

  useEffect(() => {
    const container = containerRef.current;
    const webglCanvas = webglCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !webglCanvas || !overlayCanvas) return;

    if (!isWebGLAvailable()) {
      onWebGLUnavailableRef.current?.();
      return;
    }

    const tierSettings = QUALITY_TIER_SETTINGS[qualityTierRef.current];
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: webglCanvas,
        antialias: qualityTierRef.current === 'high',
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLUnavailableRef.current?.();
      return;
    }

    const overlayCtx = overlayCanvas.getContext('2d');
    let cancelled = false;
    let contextLost = false;
    let contextRestoreTimeout: number | null = null;
    let animFrameId = 0;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (contextRestoreTimeout !== null) {
        window.clearTimeout(contextRestoreTimeout);
      }
      // Give the browser/GPU driver 4 seconds to restore WebGL context before ever falling back to 2D
      contextRestoreTimeout = window.setTimeout(() => {
        if (contextLost && !cancelled) {
          onWebGLUnavailableRef.current?.();
        }
      }, 4000);
    };

    const handleContextRestored = () => {
      if (contextRestoreTimeout !== null) {
        window.clearTimeout(contextRestoreTimeout);
        contextRestoreTimeout = null;
      }
      contextLost = false;
      syncRendererSize();
      lastTimeMs = performance.now();
      animFrameId = requestAnimationFrame(renderFrame);
    };

    webglCanvas.addEventListener('webglcontextlost', handleContextLost);
    webglCanvas.addEventListener('webglcontextrestored', handleContextRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    const base = import.meta.env.BASE_URL || './';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    const skinBaseRaw = import.meta.env.BASE_URL || '/';
    const cleanSkinBase = skinBaseRaw.endsWith('/') ? skinBaseRaw : `${skinBaseRaw}/`;

    // =========================================================================
    // SCENE, CAMERA & DYNAMIC ATMOSPHERIC FOG
    // =========================================================================
    const resolveVaultTheme = () => {
      const explicitId = vaultIdRef.current;
      const inferredId =
        explicitId ??
        CELESTIAL_VAULTS.find((v) => v.maxHp === bossMaxHpRef.current)?.id ??
        1;
      return getVault25DTheme(inferredId);
    };

    const initialTheme = resolveVaultTheme();
    const scene = new THREE.Scene();
    const sceneFog = new THREE.FogExp2(initialTheme.fogHex, 0.017);
    scene.fog = sceneFog;

    let viewW = Math.max(320, container.clientWidth || window.innerWidth);
    let viewH = Math.max(320, container.clientHeight || window.innerHeight);

    const BASE_FOV = 36;
    const BASE_CAM_POS = new THREE.Vector3(0, 1.35, 11.2);
    const BASE_LOOK_AT = new THREE.Vector3(0, 2.35, -2.0);
    const camera = new THREE.PerspectiveCamera(BASE_FOV, viewW / viewH, 0.1, 200);
    camera.position.copy(BASE_CAM_POS);
    camera.lookAt(BASE_LOOK_AT);

    const syncRendererSize = () => {
      if (!container || contextLost) return;
      viewW = Math.max(320, container.clientWidth || window.innerWidth);
      viewH = Math.max(320, container.clientHeight || window.innerHeight);

      const activeMaxDpr = QUALITY_TIER_SETTINGS[qualityTierRef.current].maxDpr;
      const dpr = Math.min(activeMaxDpr, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(viewW, viewH, false);

      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();

      if (overlayCanvas.width !== Math.floor(viewW * dpr) || overlayCanvas.height !== Math.floor(viewH * dpr)) {
        overlayCanvas.width = Math.floor(viewW * dpr);
        overlayCanvas.height = Math.floor(viewH * dpr);
      }
    };
    syncRendererSize();

    const resizeObserver = new ResizeObserver(syncRendererSize);
    resizeObserver.observe(container);

    // =========================================================================
    // TEXTURE LOADER & TRACKING FOR CLEAN DISPOSAL
    // =========================================================================
    const textureLoader = new THREE.TextureLoader();
    const loadedTextures: THREE.Texture[] = [];

    const loadTexture = (
      relPath: string,
      isColorSpace = true,
      onReady?: (tex: THREE.Texture) => void
    ): THREE.Texture => {
      const normalized = relPath.startsWith('/') ? relPath.slice(1) : relPath;
      const tex = textureLoader.load(`${cleanBase}${normalized}`, (loaded) => {
        if (!cancelled) onReady?.(loaded);
      });
      tex.colorSpace = isColorSpace ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = qualityTierRef.current === 'high' ? 4 : 1;
      loadedTextures.push(tex);
      return tex;
    };

    // =========================================================================
    // LAYER 1: 9-TIER SKY BACKDROP & SHATTERABLE SKY DOME 3D
    // =========================================================================
    const skyBackdropUniforms = {
      uTime: { value: 0 },
      uPrimaryColor: { value: new THREE.Color(initialTheme.skyPrimaryHex) },
      uSecondaryColor: { value: new THREE.Color(initialTheme.skySecondaryHex) },
      uCrackColor: { value: new THREE.Color(initialTheme.crackHex) },
      uCrackProgress: { value: 0 },
      uFlash: { value: 0 },
    };

    const skyBackdropGeo = new THREE.SphereGeometry(58, 48, 32);
    const skyBackdropMat = new THREE.ShaderMaterial({
      uniforms: skyBackdropUniforms,
      vertexShader: SKY_BACKDROP_VERTEX_SHADER,
      fragmentShader: SKY_BACKDROP_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyBackdropMesh = new THREE.Mesh(skyBackdropGeo, skyBackdropMat);
    skyBackdropMesh.renderOrder = -4;
    scene.add(skyBackdropMesh);

    const skyDome = createShatterableSkyDome();
    skyDome.group.position.set(0, 1.2, -9.5);
    skyDome.group.scale.setScalar(1.55);
    skyDome.domeMesh.renderOrder = 3;
    scene.add(skyDome.group);

    // Painted Tiên Hiệp Celestial Sky Art Layers (Aurora, Jade Moon, Floating Temple & Ink Clouds)
    const auroraGeo = new THREE.PlaneGeometry(42, 18);
    const auroraTex = loadTexture('assets/art/sky_aurora_nebula.webp', true);
    const auroraMat = new THREE.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
    auroraMesh.position.set(0, 7.6, -29);
    auroraMesh.renderOrder = -3;
    scene.add(auroraMesh);

    // Keep only the current painted sky in GPU memory. The procedural dome still handles impacts.
    const skyNames = ['pristine', 'incipient', 'spreading', 'severe', 'cataclysm', 'shattered'];
    const ink = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.4, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    });
    const painting = new THREE.Mesh(new THREE.PlaneGeometry(26, 26 * 9 / 16), ink);
    painting.position.set(0, 5.2, -25);
    painting.renderOrder = -2;
    painting.visible = false;
    scene.add(painting);
    let state = -1;
    const inkThresholds = [0.15, 0.35, 0.55, 0.75, 0.95];
    function setInkStage(progress: number) {
      let next = 0;
      while (next < inkThresholds.length && progress >= inkThresholds[next]) next++;
      if (next === state) return;
      state = next;
      const file = 'sky_state_' + (next + 1) + '_' + skyNames[next] + '.webp';
      textureLoader.load(cleanBase + 'assets/art/sky_states/' + file, texture => {
        if (cancelled || state !== next) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        // The brushwork sits on a 1280 × 720 field inside a transparent 1920 × 1080 plate.
        texture.repeat.set(2 / 3, 2 / 3);
        texture.offset.set(1 / 6, 1 / 6);
        ink.map?.dispose();
        ink.map = texture;
        ink.opacity = next === 0 ? 0.26 : 0.72;
        ink.needsUpdate = true;
        painting.visible = true;
      });
    }

    const moonGeo = new THREE.PlaneGeometry(4.15 * 16 / 9, 4.15);
    const moonTex = loadTexture('assets/art/sky_celestial_moon.webp', true);
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(8.5, 7.6, -27);
    moonMesh.renderOrder = -2;
    scene.add(moonMesh);

    const templeGeo = new THREE.PlaneGeometry(15.5, 15.5 * 9 / 16);
    const templeTex = loadTexture('assets/art/bg_floating_temple.webp', true);
    const templeMat = new THREE.MeshBasicMaterial({
      map: templeTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const templeMesh = new THREE.Mesh(templeGeo, templeMat);
    templeMesh.position.set(-7.2, 5.2, -23);
    templeMesh.renderOrder = -1;
    scene.add(templeMesh);

    const cloudsGeo = new THREE.PlaneGeometry(40, 14);
    const cloudsTex = loadTexture('assets/art/sky_drifting_clouds.webp', true);
    const cloudsMat = new THREE.MeshBasicMaterial({
      map: cloudsTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
    cloudsMesh.position.set(0, 3.6, -15);
    cloudsMesh.renderOrder = 0;
    scene.add(cloudsMesh);

    // =========================================================================
    // LAYER 2 & 3: 2.5D PARALLAX PLANES, ALTAR PLINTH, CENTRAL ANVIL & 3 LIGHTS
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight(0xf2e8d5, 0x221b15, 1.55);
    scene.add(hemiLight);

    // Light 1: Sky DirectionalLight + Front Hero Fill Light so Hero face/robes are bright & crisp
    const skyDirLight = new THREE.DirectionalLight(initialTheme.directionalHex, 1.3);
    skyDirLight.position.set(1.5, 9.5, 4.5);
    scene.add(skyDirLight);

    const heroFrontLight = new THREE.DirectionalLight(0xfff3dc, 1.38);
    heroFrontLight.position.set(0.35, 2.2, 6.5);
    scene.add(heroFrontLight);

    // Light 2: Warm flickering Furnace PointLight
    const furnacePointLight = new THREE.PointLight(0xe57c3a, 2.8, 14, 1.4);
    furnacePointLight.position.set(-2.05, 1.15, 0.95);
    scene.add(furnacePointLight);

    // Light 3: Anvil Impact PointLight (restrained warm antique-gold highlight so hero detail stays crisp)
    const anvilImpactLight = new THREE.PointLight(0xe0b56a, 0.55, 10, 1.5);
    anvilImpactLight.position.set(0.46, 1.1, 1.2);
    scene.add(anvilImpactLight);

    // Distant Mountains (z = -18) - crisp MeshBasicMaterial preserving painted ink tones
    const mountainsGeo = new THREE.PlaneGeometry(36, 18);
    const mountainsTex = loadTexture('assets/art/bg_distant_mountains_clean.webp', true, (t) => {
      const img = t.image as HTMLImageElement | undefined;
      if (img && img.width > 0 && img.height > 0) {
        mountainsMesh.scale.set(1, (36 * (img.height / img.width)) / 18, 1);
      }
    });
    const mountainsMat = new THREE.MeshBasicMaterial({
      map: mountainsTex,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
    });
    const mountainsMesh = new THREE.Mesh(mountainsGeo, mountainsMat);
    mountainsMesh.position.set(0, 2.25, -18);
    mountainsMesh.renderOrder = 1;
    scene.add(mountainsMesh);

    // Grand Amphitheater Terraces (z = -8)
    const amphiGeo = new THREE.PlaneGeometry(22, 12.28);
    const amphiTex = loadTexture('assets/art/grand_amphitheater_terraces.webp', true);
    const amphiMat = new THREE.MeshBasicMaterial({
      map: amphiTex,
      transparent: true,
      alphaTest: 0.05,
    });
    const amphiMesh = new THREE.Mesh(amphiGeo, amphiMat);
    amphiMesh.position.set(0, 1.15, -8);
    amphiMesh.renderOrder = 2;
    scene.add(amphiMesh);

    // Central Altar Plinth (z = 0)
    const altarGroup = new THREE.Group();
    altarGroup.position.set(0, 0, 0);
    scene.add(altarGroup);

    const altarGeo = new THREE.PlaneGeometry(4.8, 2.4);
    const altarTex = loadTexture('assets/art/altar_platform.webp', true, (t) => {
      const img = t.image as HTMLImageElement | undefined;
      if (img && img.width > 0 && img.height > 0) {
        altarMesh.scale.set(1, (4.8 * (img.height / img.width)) / 2.4, 1);
      }
    });
    const altarMat = new THREE.MeshBasicMaterial({
      map: altarTex,
      transparent: true,
      alphaTest: 0.05,
    });
    const altarMesh = new THREE.Mesh(altarGeo, altarMat);
    altarMesh.position.set(0, -0.58, -0.06);
    altarMesh.rotation.x = -0.14;
    altarMesh.renderOrder = 3;
    altarGroup.add(altarMesh);

    // Central Rune Ring on Dais
    const runePoolGeo = new THREE.RingGeometry(0.45, 0.92, 48);
    const runePoolMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const runePoolMesh = new THREE.Mesh(runePoolGeo, runePoolMat);
    runePoolMesh.position.set(0.08, 0.02, 0.25);
    runePoolMesh.rotation.x = -Math.PI * 0.44;
    runePoolMesh.renderOrder = 4;
    altarGroup.add(runePoolMesh);

    // Twin Bronze Furnace Braziers flanking stairs
    const brazierGeo = new THREE.PlaneGeometry(1.15, 1.35);
    const brazierTex = loadTexture('assets/art/celestial_furnace.webp', true, (t) => {
      const img = t.image as HTMLImageElement | undefined;
      if (img && img.width > 0 && img.height > 0) {
        const sy = (1.15 * (img.height / img.width)) / 1.35;
        // Keep the feet on the altar as the artwork aspect ratio changes.
        for (const mesh of [brazierMesh, brazierRightMesh]) {
          mesh.scale.set(1, sy, 1);
          mesh.position.y = -0.28 + (1.35 * sy) / 2;
        }
      }
    });
    const brazierMat = new THREE.MeshBasicMaterial({
      map: brazierTex,
      transparent: true,
      alphaTest: 0.05,
    });
    const brazierMesh = new THREE.Mesh(brazierGeo, brazierMat);
    brazierMesh.position.set(-2.05, 0.48, 0.12);
    brazierMesh.renderOrder = 5;
    scene.add(brazierMesh);

    const brazierRightMesh = new THREE.Mesh(brazierGeo, brazierMat);
    brazierRightMesh.position.set(2.05, 0.48, 0.12);
    brazierRightMesh.renderOrder = 5;
    scene.add(brazierRightMesh);

    // Central Anvil (MeshStandardMaterial lit by dynamic PointLights)
    const anvilTextures = {
      lightning: loadTexture('assets/art/props/prop_anvil_lightning_dragon.webp', true),
      fire: loadTexture('assets/art/props/prop_anvil_fire_bagua.webp', true),
      mountain: loadTexture('assets/art/props/prop_anvil_mountain_stone.webp', true),
    };
    const anvilGeo = new THREE.PlaneGeometry(1.18, 1.18);
    const anvilMat = new THREE.MeshStandardMaterial({
      map: anvilTextures.lightning,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.34,
      metalness: 0.62,
    });
    const anvilMesh = new THREE.Mesh(anvilGeo, anvilMat);
    anvilMesh.position.set(0.46, 0.48, 0.26);
    anvilMesh.renderOrder = 8;
    scene.add(anvilMesh);

    // =========================================================================
    // LAYER 4: 1 DRAW CALL INSTANCED MESH FOR UP TO 24 REMOTE PEERS
    // =========================================================================
    const peerSlots = createAmphitheaterPeerSlots();
    const peerStrikeTimers = new Float32Array(MAX_PEERS).fill(-1);
    const remotePeersMap = new Map<number, RemotePeerInfo>();

    let forgeAtlasManifest: ForgeActorsAtlasManifest | null = null;
    const forgeAtlasTex = loadTexture('assets/art/atlases/forge_actors_atlas.webp', true);
    const forgeAtlasNormalTex = tierSettings.enableNormalMaps
      ? loadTexture('assets/art/atlases/forge_actors_atlas_n.webp', false)
      : null;

    const peerGeo = new THREE.PlaneGeometry(1.15, 0.96);
    // Align bottom pivot of peer geometry to feet (y = 0)
    peerGeo.translate(0, 0.46, 0);

    const peerUvRects = new Float32Array(MAX_PEERS * 4);
    const peerFacings = new Float32Array(MAX_PEERS).fill(1);
    const peerAlphas = new Float32Array(MAX_PEERS).fill(0);

    const peerUvAttr = new THREE.InstancedBufferAttribute(peerUvRects, 4);
    peerUvAttr.setUsage(THREE.DynamicDrawUsage);
    const peerFacingAttr = new THREE.InstancedBufferAttribute(peerFacings, 1);
    peerFacingAttr.setUsage(THREE.DynamicDrawUsage);
    const peerAlphaAttr = new THREE.InstancedBufferAttribute(peerAlphas, 1);
    peerAlphaAttr.setUsage(THREE.DynamicDrawUsage);

    peerGeo.setAttribute('aUvRect', peerUvAttr);
    peerGeo.setAttribute('aFacing', peerFacingAttr);
    peerGeo.setAttribute('aAlpha', peerAlphaAttr);

    const applyPeerAtlasShaderHook = (mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial) => {
      mat.customProgramCacheKey = () => 'celestial-forge-peer-instanced-v1';
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute vec4 aUvRect;
            attribute float aFacing;
            attribute float aAlpha;
            varying float vPeerAlpha;`
          )
          .replace(
            '#include <uv_vertex>',
            `#include <uv_vertex>
            vPeerAlpha = aAlpha;
            vec2 peerAtlasUv = vec2(
              mix(aUvRect.x, aUvRect.z, aFacing < 0.0 ? 1.0 - uv.x : uv.x),
              mix(1.0 - aUvRect.w, 1.0 - aUvRect.y, uv.y)
            );
            #ifdef USE_MAP
              vMapUv = peerAtlasUv;
            #endif
            #ifdef USE_NORMALMAP
              vNormalMapUv = peerAtlasUv;
            #endif`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying float vPeerAlpha;`
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            diffuseColor.a *= vPeerAlpha;`
          );
      };
    };

    const peerMat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial = tierSettings.enableNormalMaps
      ? new THREE.MeshStandardMaterial({
          map: forgeAtlasTex,
          normalMap: forgeAtlasNormalTex,
          normalScale: new THREE.Vector2(1.0, 1.0),
          transparent: true,
          alphaTest: 0.05,
          roughness: 0.62,
          metalness: 0.22,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshBasicMaterial({
          map: forgeAtlasTex,
          transparent: true,
          alphaTest: 0.05,
          side: THREE.DoubleSide,
        });
    applyPeerAtlasShaderHook(peerMat);

    const peerInstancedMesh = new THREE.InstancedMesh(peerGeo, peerMat, MAX_PEERS);
    peerInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    peerInstancedMesh.frustumCulled = false;
    peerInstancedMesh.renderOrder = 7;

    const peerDummy = new THREE.Object3D();
    peerDummy.scale.set(0, 0, 0);
    peerDummy.updateMatrix();
    for (let i = 0; i < MAX_PEERS; i++) {
      peerInstancedMesh.setMatrixAt(i, peerDummy.matrix);
    }
    peerInstancedMesh.instanceMatrix.needsUpdate = true;
    scene.add(peerInstancedMesh);

    const loadForgeActorsManifest = async () => {
      try {
        const res = await fetch(`${cleanBase}assets/art/atlases/forge_actors_atlas.json`);
        if (!res.ok || cancelled) return;
        const manifest = (await res.json()) as ForgeActorsAtlasManifest;
        if (!cancelled && manifest?.frames) {
          forgeAtlasManifest = manifest;
        }
      } catch {
        // Non-fatal: peers simply remain hidden until manifest loads
      }
    };
    void loadForgeActorsManifest();

    // =========================================================================
    // LAYER 5: HERO MODULAR CUTOUT (WITH NORMAL MAP) + CUSTOM SKIN + GOLEM
    // =========================================================================
    const heroRootGroup = new THREE.Group();
    heroRootGroup.position.set(-0.34, 0.04, 0.3);
    scene.add(heroRootGroup);

    const cutoutJoints: {
      manifest: CutoutManifest | null;
      material: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | null;
      torsoGroup: THREE.Group | null;
      backCapeGroup: THREE.Group | null;
      headGroup: THREE.Group | null;
      hammerArmGroup: THREE.Group | null;
      weaponSocketGroup: THREE.Group | null;
      weapons: Partial<Record<WeaponTierKey, THREE.Mesh>>;
      ready: boolean;
    } = {
      manifest: null,
      material: null,
      torsoGroup: null,
      backCapeGroup: null,
      headGroup: null,
      hammerArmGroup: null,
      weaponSocketGroup: null,
      weapons: {},
      ready: false,
    };

    const loadHeroCutoutBundle = async () => {
      try {
        const res = await fetch(`${cleanBase}assets/art/skins/skin_default/cutout_manifest.json`);
        if (!res.ok || cancelled) return;
        const manifest = (await res.json()) as CutoutManifest;
        if (cancelled || !manifest?.regions) return;

        const atlasFile = manifest.atlas || 'cutout_atlas.webp';
        const normalFile = manifest.normalMap || 'cutout_normal.webp';
        const colorTex = loadTexture(`assets/art/skins/skin_default/${atlasFile}`, true);
        const normalTex = tierSettings.enableNormalMaps
          ? loadTexture(`assets/art/skins/skin_default/${normalFile}`, false)
          : null;

        const mat = tierSettings.enableNormalMaps
          ? new THREE.MeshStandardMaterial({
              map: colorTex,
              normalMap: normalTex,
              normalScale: new THREE.Vector2(0.32, 0.32),
              transparent: true,
              alphaTest: 0.05,
              roughness: 0.74,
              metalness: 0.06,
              emissive: new THREE.Color(0x16110c),
              emissiveIntensity: 0.10,
              side: THREE.DoubleSide,
            })
          : new THREE.MeshBasicMaterial({
              map: colorTex,
              transparent: true,
              alphaTest: 0.05,
              side: THREE.DoubleSide,
            });

        const atlasW = manifest.width || 1024;
        const atlasH = manifest.height || 1024;
        const regions = manifest.regions;

        const cutoutContainer = new THREE.Group();
        heroRootGroup.add(cutoutContainer);

        const makePartMesh = (part: CutoutPartMeta, zOrder: number): THREE.Mesh => {
          const geo = buildCutoutPartGeometry(part, atlasW, atlasH, PX_TO_WORLD);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.renderOrder = 10 + zOrder;
          return mesh;
        };

        if (regions.shadow) {
          const shadowMesh = makePartMesh(regions.shadow, 0);
          shadowMesh.position.set(
            regions.shadow.offsetX * PX_TO_WORLD,
            -regions.shadow.offsetY * PX_TO_WORLD,
            -0.01
          );
          cutoutContainer.add(shadowMesh);
        }

        const torsoGroup = new THREE.Group();
        cutoutContainer.add(torsoGroup);

        const backCapeGroup = new THREE.Group();
        if (regions.back_cape) {
          backCapeGroup.position.set(
            regions.back_cape.offsetX * PX_TO_WORLD,
            -regions.back_cape.offsetY * PX_TO_WORLD,
            0.008
          );
          backCapeGroup.add(makePartMesh(regions.back_cape, 1));
          torsoGroup.add(backCapeGroup);
        }

        if (regions.torso) {
          const torsoMesh = makePartMesh(regions.torso, 2);
          torsoMesh.position.set(
            regions.torso.offsetX * PX_TO_WORLD,
            -regions.torso.offsetY * PX_TO_WORLD,
            0.016
          );
          torsoGroup.add(torsoMesh);
        }

        const headGroup = new THREE.Group();
        if (regions.head) {
          headGroup.position.set(
            regions.head.offsetX * PX_TO_WORLD,
            -regions.head.offsetY * PX_TO_WORLD,
            0.024
          );
          headGroup.add(makePartMesh(regions.head, 3));
          torsoGroup.add(headGroup);
        }

        const hammerArmGroup = new THREE.Group();
        const weaponSocketGroup = new THREE.Group();
        if (regions.hammer_arm) {
          hammerArmGroup.position.set(
            regions.hammer_arm.offsetX * PX_TO_WORLD,
            -regions.hammer_arm.offsetY * PX_TO_WORLD,
            0.032
          );
          hammerArmGroup.add(makePartMesh(regions.hammer_arm, 4));

          const sockX = (regions.hammer_arm.weaponSocket?.offsetX ?? 145.2) * PX_TO_WORLD;
          const sockY = -(regions.hammer_arm.weaponSocket?.offsetY ?? 137.4) * PX_TO_WORLD;
          weaponSocketGroup.position.set(sockX, sockY, 0.008);
          hammerArmGroup.add(weaponSocketGroup);

          const tierKeys: WeaponTierKey[] = ['weapon_tier_1', 'weapon_tier_2', 'weapon_tier_3'];
          tierKeys.forEach((tierKey) => {
            const wPart = regions[tierKey];
            if (wPart) {
              const wMesh = makePartMesh(wPart, 5);
              wMesh.visible = tierKey === weaponTierRef.current;
              weaponSocketGroup.add(wMesh);
              cutoutJoints.weapons[tierKey] = wMesh;
            }
          });

          torsoGroup.add(hammerArmGroup);
        }

        cutoutJoints.manifest = manifest;
        cutoutJoints.material = mat;
        cutoutJoints.torsoGroup = torsoGroup;
        cutoutJoints.backCapeGroup = backCapeGroup;
        cutoutJoints.headGroup = headGroup;
        cutoutJoints.hammerArmGroup = hammerArmGroup;
        cutoutJoints.weaponSocketGroup = weaponSocketGroup;
        cutoutJoints.ready = true;
      } catch {
        // Fallback to spritesheet hero mesh below
      }
    };
    void loadHeroCutoutBundle();

    // Custom Skin / Fallback Spritesheet Hero Quad (6-frame horizontal strip)
    const skinTextureCache = new Map<string, THREE.Texture>();
    const heroSheetGeo = new THREE.PlaneGeometry(360 * 0.0044, 480 * 0.0044);
    heroSheetGeo.translate(0, (440 / 480 - 0.5) * 480 * 0.0044, 0);
    const defaultHeroSheetTex = loadTexture(
      CHARACTER_SKINS.skin_default.spritesheetPath,
      true
    );
    defaultHeroSheetTex.repeat.set(1 / 6, 1);
    skinTextureCache.set('skin_default', defaultHeroSheetTex);
    const heroSheetMat = new THREE.MeshStandardMaterial({
      map: defaultHeroSheetTex,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.6,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const heroSheetMesh = new THREE.Mesh(heroSheetGeo, heroSheetMat);
    heroSheetMesh.position.set(0, 0.04, 0.02);
    heroSheetMesh.renderOrder = 12;
    heroSheetMesh.visible = false;
    heroRootGroup.add(heroSheetMesh);

    const resolveSkinTexture = (skinId: string): THREE.Texture => {
      const existing = skinTextureCache.get(skinId);
      if (existing) return existing;
      const relPath =
        CHARACTER_SKINS[skinId]?.spritesheetPath ??
        `assets/art/skins/${skinId}/spritesheet_strip.webp?v=20261105_v3`;
      const normalized = relPath.startsWith('/') ? relPath.slice(1) : relPath;
      const tex = textureLoader.load(`${cleanSkinBase}${normalized}`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.repeat.set(1 / 6, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      skinTextureCache.set(skinId, tex);
      loadedTextures.push(tex);
      return tex;
    };

    // Auto-Forge Golem Rune Seal Sprite (Khôi Lỗi Thợ Rèn - Painted Seal, Zero Primitive Polyhedrons)
    const golemGroup = new THREE.Group();
    golemGroup.position.set(1.28, 0.92, 0.42);
    golemGroup.visible = autoForgeGolemActiveRef.current;
    scene.add(golemGroup);

    const golemCoreGeo = new THREE.PlaneGeometry(0.46, 0.46);
    const golemCoreTex = loadTexture('assets/art/props/prop_altar_daoist_marker.webp', true);
    const golemCoreMat = new THREE.MeshBasicMaterial({
      map: golemCoreTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const golemCoreMesh = new THREE.Mesh(golemCoreGeo, golemCoreMat);
    golemGroup.add(golemCoreMesh);

    const golemRingGeo = new THREE.RingGeometry(0.24, 0.29, 32);
    const golemRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const golemRingMesh = new THREE.Mesh(golemRingGeo, golemRingMat);
    golemGroup.add(golemRingMesh);

    const golemHammerGroup = new THREE.Group();
    const golemHammerGeo = new THREE.PlaneGeometry(0.32, 0.32);
    const golemHammerTex = loadTexture('assets/art/items/item_hammer.webp', true);
    const golemHammerMat = new THREE.MeshBasicMaterial({
      map: golemHammerTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const golemHammerMesh = new THREE.Mesh(golemHammerGeo, golemHammerMat);
    golemHammerMesh.position.set(-0.08, 0.14, 0.02);
    golemHammerGroup.add(golemHammerMesh);
    golemHammerGroup.position.set(-0.14, 0.02, 0.05);
    golemGroup.add(golemHammerGroup);

    // =========================================================================
    // LAYER 6: GPU VERTEX SHADER SPARKS & 3D LIGHTNING PILLARS
    // =========================================================================
    const sparkAttrs = createGpuSparkAttributes(tierSettings.sparkCount);
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPosAttr = new THREE.BufferAttribute(sparkAttrs.positions, 3);
    const sparkVelAttr = new THREE.BufferAttribute(sparkAttrs.velocities, 3);
    const sparkLifeAttr = new THREE.BufferAttribute(sparkAttrs.lifetimes, 2);
    const sparkColorAttr = new THREE.BufferAttribute(sparkAttrs.colors, 3);
    const sparkSizeAttr = new THREE.BufferAttribute(sparkAttrs.sizes, 1);

    sparkPosAttr.setUsage(THREE.DynamicDrawUsage);
    sparkVelAttr.setUsage(THREE.DynamicDrawUsage);
    sparkLifeAttr.setUsage(THREE.DynamicDrawUsage);
    sparkColorAttr.setUsage(THREE.DynamicDrawUsage);
    sparkSizeAttr.setUsage(THREE.DynamicDrawUsage);

    sparkGeo.setAttribute('position', sparkPosAttr);
    sparkGeo.setAttribute('aVelocity', sparkVelAttr);
    sparkGeo.setAttribute('aLifetime', sparkLifeAttr);
    sparkGeo.setAttribute('aColor', sparkColorAttr);
    sparkGeo.setAttribute('aSize', sparkSizeAttr);

    const sparkUniforms = {
      uTime: { value: 0 },
      uGravity: { value: SPARK_GRAVITY },
      uPixelRatio: { value: Math.min(tierSettings.maxDpr, window.devicePixelRatio || 1) },
    };
    const sparkMat = new THREE.ShaderMaterial({
      uniforms: sparkUniforms,
      vertexShader: GPU_SPARK_VERTEX_SHADER,
      fragmentShader: GPU_SPARK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    sparkPoints.renderOrder = 16;
    scene.add(sparkPoints);

    // Pool of 3D Lightning Pillars shooting from Anvil / Peers toward Sky Dome
    interface LightningPillarSlot {
      group: THREE.Group;
      coreMat: THREE.MeshBasicMaterial;
      outerMat: THREE.MeshBasicMaterial;
      active: boolean;
      ageSec: number;
      durationSec: number;
    }

    const pillarCoreGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.0, 10, 1, true);
    const pillarOuterGeo = new THREE.CylinderGeometry(0.24, 0.42, 1.0, 8, 6, true);
    const pillarUpAxis = new THREE.Vector3(0, 1, 0);
    const lightningPillars: LightningPillarSlot[] = [];

    for (let i = 0; i < LIGHTNING_PILLAR_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xe6feff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMesh = new THREE.Mesh(pillarCoreGeo, coreMat);
      const outerMesh = new THREE.Mesh(pillarOuterGeo, outerMat);
      group.add(coreMesh, outerMesh);
      group.renderOrder = 15;
      scene.add(group);
      lightningPillars.push({
        group,
        coreMat,
        outerMat,
        active: false,
        ageSec: 0,
        durationSec: LIGHTNING_PILLAR_DURATION_SEC,
      });
    }
    let pillarCursor = 0;

    const spawnLightningPillar = (
      fromPos: THREE.Vector3,
      toPos: THREE.Vector3,
      colorHex: string,
      power = 1.0
    ) => {
      const slot = lightningPillars[pillarCursor];
      pillarCursor = (pillarCursor + 1) % LIGHTNING_PILLAR_POOL_SIZE;

      const delta = new THREE.Vector3().subVectors(toPos, fromPos);
      const length = Math.max(0.5, delta.length());
      const mid = new THREE.Vector3().addVectors(fromPos, toPos).multiplyScalar(0.5);

      slot.group.position.copy(mid);
      slot.group.quaternion.setFromUnitVectors(pillarUpAxis, delta.normalize());
      slot.group.scale.set(power, length, power);
      slot.coreMat.color.set('#FFFFFF');
      slot.outerMat.color.set(colorHex);
      slot.active = true;
      slot.ageSec = 0;
      slot.durationSec = LIGHTNING_PILLAR_DURATION_SEC;
      slot.group.visible = true;
    };

    // =========================================================================
    // LAYER 7: 2D OVERLAY STATE (FLOATING NUMBERS, SHOCKWAVES, BADGES, PLAQUES)
    // =========================================================================
    const badgeHoangKim = new Image();
    let badgeHoangKimLoaded = false;
    badgeHoangKim.onload = () => {
      badgeHoangKimLoaded = true;
    };
    badgeHoangKim.src = `${cleanBase}assets/art/ui/badge_hoang_kim.webp`;

    const badgeBaoKich = new Image();
    let badgeBaoKichLoaded = false;
    badgeBaoKich.onload = () => {
      badgeBaoKichLoaded = true;
    };
    badgeBaoKich.src = `${cleanBase}assets/art/ui/badge_bao_kich.webp`;

    const floatingTexts: FloatingCombatText2D[] = [];
    const shockwaves: Shockwave2D[] = [];
    const touchRipples: TouchRipple2D[] = [];
    let textIdCounter = 1;
    let damageBurstSlot = 0;
    let lastDamageSpawnMs = 0;

    const projVecTmp = new THREE.Vector3();
    const projectWorldToScreen = (worldPos: THREE.Vector3, out: { x: number; y: number }): boolean => {
      projVecTmp.copy(worldPos).project(camera);
      if (projVecTmp.z > 1) return false;
      out.x = (projVecTmp.x * 0.5 + 0.5) * viewW;
      out.y = (-projVecTmp.y * 0.5 + 0.5) * viewH;
      return true;
    };

    // =========================================================================
    // SIMULATION STATE & IMPERATIVE ACTION TRIGGERS
    // =========================================================================
    let simTimeSec = 0;
    let heroStrikeTimer = -1;
    let lastStrikeWasCrit = false;
    let golemStrikeTimer = -1;
    let screenShake = 0;
    let zoomPulse = 0;
    let anvilFlashTimer = 0;
    let anvilFlashColor = '#00F0FF';
    let skyFlashIntensity = 0;

    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, viewW) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, viewH) - 0.5) * 2;
      targetMouseX = Math.max(-1, Math.min(1, nx));
      targetMouseY = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('mousemove', handleMouseMove);

    const ANVIL_WORLD_POS = new THREE.Vector3(0.46, 0.52, 0.28);
    const SKY_ZENITH_WORLD_POS = new THREE.Vector3(0, 7.6, -8.5);
    const HERO_PLAQUE_WORLD_POS = new THREE.Vector3(-0.34, 2.78, 0.3);

    const uploadSparkBurst = (
      origin: 'SELF' | 'PEER',
      quality: 'NORMAL' | 'GREAT' | 'PERFECT',
      centerOffset?: THREE.Vector3,
      customCount?: number
    ) => {
      if (sparkAttrs.count <= 0) return;
      const res = spawnGpuSparkBurst(sparkAttrs, {
        origin,
        quality,
        currentTime: simTimeSec,
        customCount,
      });
      if (res.count <= 0) return;

      // Offset spawned burst around the target world position (e.g. anvil or peer)
      const basePos = centerOffset ?? ANVIL_WORLD_POS;
      for (let i = 0; i < res.count; i++) {
        const idx = (res.startIndex + i) % sparkAttrs.count;
        const i3 = idx * 3;
        sparkAttrs.positions[i3] += basePos.x;
        sparkAttrs.positions[i3 + 1] += basePos.y - 0.37;
        sparkAttrs.positions[i3 + 2] += basePos.z;
      }

      syncBufferUpdateRange(sparkPosAttr, res.startIndex, res.count, sparkAttrs.count);
      syncBufferUpdateRange(sparkVelAttr, res.startIndex, res.count, sparkAttrs.count);
      syncBufferUpdateRange(sparkLifeAttr, res.startIndex, res.count, sparkAttrs.count);
      syncBufferUpdateRange(sparkColorAttr, res.startIndex, res.count, sparkAttrs.count);
      syncBufferUpdateRange(sparkSizeAttr, res.startIndex, res.count, sparkAttrs.count);
    };

    const getActiveSectColors = (stanceKey: StanceKey) => {
      const sect = STANCE_TO_SECT[stanceKey] || 'thunder';
      return SECT_COLORS[sect] || SECT_COLORS.thunder;
    };

    spawnTouchRippleClosureRef.current = (x: number, y: number) => {
      const sc = getActiveSectColors(activeStanceRef.current);
      if (touchRipples.length >= 8) touchRipples.shift();
      touchRipples.push({
        x,
        y,
        radius: 10,
        maxRadius: 65,
        alpha: 0.85,
        color: sc.glow,
      });
      hapticEngine.playStrike();
    };

    executeHeroStrikeClosureRef.current = (forceGolden = false) => {
      const sc = getActiveSectColors(activeStanceRef.current);
      const isCrit = Boolean(forceGolden);
      heroStrikeTimer = 0;
      lastStrikeWasCrit = isCrit;
      screenShake = Math.max(screenShake, isCrit ? 0.38 : 0.16);
      zoomPulse = Math.max(zoomPulse, isCrit ? 0.85 : 0.25);
      anvilFlashTimer = ANVIL_FLASH_DURATION_SEC;
      anvilFlashColor = isCrit ? '#e8bd76' : '#d4a24c';
      skyFlashIntensity = isCrit ? 1.0 : 0.55;

      // GPU Ballistic Sparks
      uploadSparkBurst('SELF', isCrit ? 'PERFECT' : 'GREAT', ANVIL_WORLD_POS);

      // 3D Lightning Pillar shooting toward Sky Dome
      const targetSky = SKY_ZENITH_WORLD_POS.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 0.8, 0)
      );
      spawnLightningPillar(ANVIL_WORLD_POS, targetSky, sc.glow, isCrit ? 1.35 : 0.85);
      if (isCrit) {
        const targetSky2 = SKY_ZENITH_WORLD_POS.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 3.4, 0.4, 0)
        );
        spawnLightningPillar(ANVIL_WORLD_POS, targetSky2, sc.light, 1.05);
      }

      // 2D Overlay Shockwave at projected Anvil impact
      const impactScreen = { x: viewW * 0.5, y: viewH * 0.65 };
      projectWorldToScreen(ANVIL_WORLD_POS, impactScreen);
      if (shockwaves.length >= 10) shockwaves.shift();
      shockwaves.push({
        x: impactScreen.x,
        y: impactScreen.y,
        radius: 12,
        maxRadius: isCrit ? 98 : 74,
        alpha: 1.0,
        color: sc.light,
      });
    };

    triggerThunderStormClosureRef.current = (count = 4, power = 1.6) => {
      const sc = getActiveSectColors(activeStanceRef.current);
      screenShake = Math.max(screenShake, 0.44);
      zoomPulse = 1.0;
      anvilFlashTimer = ANVIL_FLASH_DURATION_SEC;
      anvilFlashColor = '#00F0FF';
      skyFlashIntensity = 1.6;

      uploadSparkBurst('SELF', 'PERFECT', ANVIL_WORLD_POS, Math.min(220, sparkAttrs.count));

      const actualCount = Math.min(5, Math.max(1, count));
      for (let i = 0; i < actualCount; i++) {
        const from = ANVIL_WORLD_POS.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 1.4, 0, (Math.random() - 0.5) * 0.5)
        );
        const to = SKY_ZENITH_WORLD_POS.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 5.0, (Math.random() - 0.5) * 1.5, 0)
        );
        spawnLightningPillar(from, to, i % 2 === 0 ? '#00F0FF' : sc.glow, Math.min(1.6, power * 0.75));
      }
    };

    triggerPeerWaveClosureRef.current = () => {
      let anyReal = false;
      peerSlots.forEach((slot, idx) => {
        if (!slot.isReal) return;
        anyReal = true;
        peerStrikeTimers[idx] = 0;
        const sc = getActiveSectColors(slot.stance);
        const peerPos = new THREE.Vector3(slot.x, slot.y + 0.35, slot.z);
        uploadSparkBurst('PEER', 'GREAT', peerPos, 24);
        spawnLightningPillar(
          peerPos,
          SKY_ZENITH_WORLD_POS.clone().add(new THREE.Vector3(slot.x * 0.45, 0, 0)),
          sc.glow,
          0.7
        );
      });
      if (anyReal) {
        screenShake = Math.max(screenShake, 0.22);
        skyFlashIntensity = Math.max(skyFlashIntensity, 0.85);
      }
    };

    updateRemotePeersClosureRef.current = (peers: RemotePeerInfo[]) => {
      remotePeersMap.clear();
      for (const p of peers) {
        const normalizedSlot =
          ((Math.floor(p.slotIndex) % MAX_PEERS) + MAX_PEERS) % MAX_PEERS;
        remotePeersMap.set(normalizedSlot, p);
      }

      peerSlots.forEach((slot, idx) => {
        const rp = remotePeersMap.get(idx);
        if (rp) {
          slot.isReal = true;
          slot.name = `★ ${rp.name}`;
          slot.stance = rp.stance;
        } else {
          slot.isReal = false;
          slot.name = '';
        }
      });
    };

    triggerRemotePeerStrikeClosureRef.current = (payload: RemotePeerStrikePayload) => {
      const slotIdx = ((Math.floor(payload.slotIndex) % MAX_PEERS) + MAX_PEERS) % MAX_PEERS;
      peerStrikeTimers[slotIdx] = 0;
      const slot = peerSlots[slotIdx];
      const sc = getActiveSectColors(payload.stance);
      const peerPos = new THREE.Vector3(slot.x + slot.facing * 0.22, slot.y + 0.35, slot.z);

      uploadSparkBurst('PEER', payload.isCrit ? 'PERFECT' : 'NORMAL', peerPos, 20);
      spawnLightningPillar(
        peerPos,
        SKY_ZENITH_WORLD_POS.clone().add(new THREE.Vector3(slot.x * 0.4, 0, 0)),
        sc.glow,
        0.65
      );
    };

    spawnCombatNumberClosureRef.current = (
      damage,
      grade,
      multiplier,
      isCrit,
      isGolden,
      _stanceKey
    ) => {
      const impactScreen = { x: viewW * 0.5, y: viewH * 0.65 };
      projectWorldToScreen(ANVIL_WORLD_POS, impactScreen);

      const isGlance = grade === 'GLANCING';
      const color = isGlance ? '#da5f4b' : isCrit ? '#e8bd76' : '#f6f0e4';
      const glowColor = isGlance ? '#b84231' : isCrit ? '#c8a25a' : 'rgba(236, 229, 216, 0.35)';
      const scale = isCrit ? 1.24 : isGlance ? 0.92 : 1.02;

      let badgeText: string | undefined;
      if (isCrit) {
        badgeText = `BẠO KÍCH x${multiplier}`;
      } else if (isGlance) {
        badgeText = 'DỘI BÚA';
      }

      // Deterministic alternating radial arc fan + vertical slot stagger (prevents -1-1-1 clumping on rapid strikes)
      const nowMs = performance.now();
      if (nowMs - lastDamageSpawnMs < 650) {
        damageBurstSlot = (damageBurstSlot + 1) % 6;
      } else {
        damageBurstSlot = 0;
      }
      lastDamageSpawnMs = nowMs;

      const side = damageBurstSlot % 2 === 0 ? -1 : 1;
      const laneTier = Math.floor(damageBurstSlot / 2); // 0, 1, 2
      const jitterX = (Math.random() - 0.5) * 14;
      const jitterY = (Math.random() - 0.5) * 6;

      let spawnX = impactScreen.x + side * (46 + laneTier * 36) + jitterX;
      let spawnY = impactScreen.y - (32 + damageBurstSlot * 24) + jitterY;

      // Active anti-overlap repulsion against recently spawned damage numbers
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const other = floatingTexts[i];
        if (other.kind !== 'damage' || other.ageSec > 0.42) continue;
        if (Math.abs(spawnX - other.x) < 56 && Math.abs(spawnY - other.y) < 28) {
          spawnY -= 30;
          spawnX += side * 24;
        }
      }

      const vx = side * (64 + laneTier * 38 + (Math.random() - 0.5) * 14);
      const vy = -136 - (damageBurstSlot % 3) * 26 - Math.random() * 14;

      if (floatingTexts.length >= 24) floatingTexts.shift();
      floatingTexts.push({
        id: textIdCounter++,
        kind: 'damage',
        valueText: `-${damage}`,
        badgeText,
        isGolden,
        isCrit,
        x: spawnX,
        y: spawnY,
        vx,
        vy,
        color,
        glowColor,
        ageSec: 0,
        durationSec: 1.15,
        scale,
      });
    };

    spawnCombatTextClosureRef.current = (text, subtext, color, glowColor, isGolden) => {
      floatingTexts.push({
        id: textIdCounter++,
        kind: 'skill',
        valueText: text,
        badgeText: subtext,
        x: viewW * 0.5,
        y: Math.max(80, viewH * 0.28),
        vx: 0,
        vy: -18,
        color,
        glowColor,
        ageSec: 0,
        durationSec: 1.8,
        scale: isGolden ? 1.15 : 1.0,
      });
    };

    triggerAutoForgeStrikeClosureRef.current = (damage: number) => {
      golemStrikeTimer = 0;
      anvilFlashTimer = Math.max(anvilFlashTimer, ANVIL_FLASH_DURATION_SEC * 0.75);
      anvilFlashColor = '#38BDF8';
      uploadSparkBurst('PEER', 'GREAT', ANVIL_WORLD_POS, 22);

      const impactScreen = { x: viewW * 0.55, y: viewH * 0.65 };
      projectWorldToScreen(ANVIL_WORLD_POS, impactScreen);
      shockwaves.push({
        x: impactScreen.x + 14,
        y: impactScreen.y,
        radius: 8,
        maxRadius: 48,
        alpha: 0.75,
        color: '#38BDF8',
      });

      if (damage > 0 && floatingTexts.length < 22) {
        floatingTexts.push({
          id: textIdCounter++,
          kind: 'damage',
          valueText: `-${Math.round(damage)}`,
          badgeText: 'KHÔI LỖI',
          isGolden: false,
          isCrit: false,
          x: impactScreen.x + (Math.random() - 0.5) * 18,
          y: impactScreen.y - 18,
          vx: 25 + Math.random() * 25,
          vy: -85 - Math.random() * 20,
          color: '#38BDF8',
          glowColor: '#0284C7',
          ageSec: 0,
          durationSec: 0.85,
          scale: 0.78,
        });
      }
    };

    resetClosureRef.current = () => {
      heroStrikeTimer = -1;
      lastStrikeWasCrit = false;
      golemStrikeTimer = -1;
      screenShake = 0;
      zoomPulse = 0;
      anvilFlashTimer = 0;
      skyFlashIntensity = 0;
      floatingTexts.length = 0;
      shockwaves.length = 0;
      touchRipples.length = 0;
      skyDome.resetSkyDome();
      for (const p of lightningPillars) {
        p.active = false;
        p.group.visible = false;
      }
      for (let i = 0; i < sparkAttrs.count; i++) {
        sparkAttrs.lifetimes[i * 2] = -100;
      }
      sparkLifeAttr.needsUpdate = true;
    };

    // =========================================================================
    // 60 FPS RENDER LOOP
    // =========================================================================
    let lastTimeMs = performance.now();
    let lastAppliedTier: QualityTier = qualityTierRef.current;
    const targetDirColor = new THREE.Color();
    const targetFogColor = new THREE.Color();
    const stanceColorTmp = new THREE.Color();
    const screenProjTmp = { x: 0, y: 0 };
    const peerPlaqueWorldTmp = new THREE.Vector3();

    const renderFrame = (nowMs: number) => {
      if (cancelled || contextLost) return;

      // Skip GPU/2D draw completely while backgrounded to prevent WebGL context eviction
      if (typeof document !== 'undefined' && document.hidden) {
        lastTimeMs = nowMs;
        animFrameId = requestAnimationFrame(renderFrame);
        return;
      }

      if (qualityTierRef.current !== lastAppliedTier) {
        lastAppliedTier = qualityTierRef.current;
        syncRendererSize();
      }

      const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      // Pause WebGL & 2D rendering cleanly while gameState === 'paused'
      if (gameStateRef.current === 'paused') {
        animFrameId = requestAnimationFrame(renderFrame);
        return;
      }

      const dt = rawDt;
      simTimeSec += dt;

      const currentSettings = QUALITY_TIER_SETTINGS[qualityTierRef.current];
      const activeStanceKey = activeStanceRef.current;
      const stancePalette = HERO_STANCE_PALETTES[activeStanceKey] || HERO_STANCE_PALETTES.Q;
      const activeTheme = resolveVaultTheme();

      // 1. Update Atmospheric Fog & 9-Tier Sky Backdrop + ShatterableSkyDome
      const safeMaxHp = Math.max(1, bossMaxHpRef.current);
      const crackProgress = Math.max(0, Math.min(1, 1 - bossHpRef.current / safeMaxHp));

      setInkStage(crackProgress);
      targetFogColor.set(activeTheme.fogHex);
      sceneFog.color.lerp(targetFogColor, 0.08);

      skyBackdropUniforms.uTime.value = simTimeSec;
      skyBackdropUniforms.uPrimaryColor.value.lerp(
        stanceColorTmp.set(activeTheme.skyPrimaryHex),
        0.08
      );
      skyBackdropUniforms.uSecondaryColor.value.lerp(
        stanceColorTmp.set(activeTheme.skySecondaryHex),
        0.08
      );
      skyBackdropUniforms.uCrackColor.value.lerp(
        stanceColorTmp.set(activeTheme.crackHex),
        0.08
      );
      skyBackdropUniforms.uCrackProgress.value = crackProgress;
      skyBackdropUniforms.uFlash.value = skyFlashIntensity;

      if (crackProgress < 0.95 && skyDome.isShattered()) {
        skyDome.resetSkyDome();
      }
      skyDome.update(simTimeSec, dt, crackProgress);

      // 2. Camera Parallax, Shake & Zoom Pulse
      currentMouseX += (targetMouseX - currentMouseX) * 0.06;
      currentMouseY += (targetMouseY - currentMouseY) * 0.06;
      screenShake = Math.max(0, screenShake - dt * 1.9);
      zoomPulse = Math.max(0, zoomPulse - dt * 3.8);
      skyFlashIntensity = Math.max(0, skyFlashIntensity - dt * 4.5);

      const shakeX = screenShake > 0.002 ? (Math.random() - 0.5) * screenShake : 0;
      const shakeY = screenShake > 0.002 ? (Math.random() - 0.5) * screenShake : 0;

      camera.position.set(
        BASE_CAM_POS.x + currentMouseX * 0.45 + shakeX,
        BASE_CAM_POS.y - currentMouseY * 0.22 + shakeY,
        BASE_CAM_POS.z - zoomPulse * 0.55
      );
      camera.lookAt(
        BASE_LOOK_AT.x + currentMouseX * 0.14,
        BASE_LOOK_AT.y - currentMouseY * 0.08,
        BASE_LOOK_AT.z
      );

      const targetFov = BASE_FOV - zoomPulse * 2.4;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      // Gently drift painted ink clouds & animate moon/aurora presence
      cloudsMesh.position.x = Math.sin(simTimeSec * 0.08) * 1.4;
      auroraMat.opacity = 0.56 + Math.sin(simTimeSec * 0.6) * 0.08 + skyFlashIntensity * 0.16;
      moonMat.opacity = crackProgress >= 0.72 ? 0.35 : 0.68;

      // 3. Dynamic 3-Light Rig & Central Anvil / Rune Pool
      targetDirColor.set(activeTheme.directionalHex).lerp(
        stanceColorTmp.set(stancePalette.rimHex),
        0.35
      );
      skyDirLight.color.lerp(targetDirColor, 0.1);
      skyDirLight.intensity = 1.45 + skyFlashIntensity * 0.85;

      furnacePointLight.intensity =
        3.2 + Math.sin(simTimeSec * 9.3) * 0.45 + Math.sin(simTimeSec * 21.7) * 0.25;

      if (anvilFlashTimer > 0) {
        anvilFlashTimer = Math.max(0, anvilFlashTimer - dt);
        const flashRatio = anvilFlashTimer / ANVIL_FLASH_DURATION_SEC;
        // Restrained warm antique-gold specular pulse so the hero sprite never washes out into a pale-cyan silhouette
        anvilImpactLight.color.set(anvilFlashColor);
        anvilImpactLight.intensity = 0.45 + (lastStrikeWasCrit ? 3.2 : 2.1) * flashRatio;
      } else {
        anvilImpactLight.color.lerp(stanceColorTmp.set('#c8a25a'), 0.12);
        anvilImpactLight.intensity = 0.42 + Math.sin(simTimeSec * 3.5) * 0.08;
      }

      const desiredAnvilTex =
        activeStanceKey === 'W'
          ? anvilTextures.fire
          : activeStanceKey === 'E'
          ? anvilTextures.mountain
          : anvilTextures.lightning;
      if (anvilMat.map !== desiredAnvilTex) {
        anvilMat.map = desiredAnvilTex;
        anvilMat.needsUpdate = true;
      }

      runePoolMat.color.set(stancePalette.rimHex);
      runePoolMat.opacity = 0.28 + Math.sin(simTimeSec * 3.2) * 0.1 + skyFlashIntensity * 0.35;

      // 4. Hero Modular Cutout / Skin Animation (with 40ms Hitstop & Cape Sin Wave)
      if (heroStrikeTimer >= 0) {
        heroStrikeTimer += dt;
        if (heroStrikeTimer > HERO_STRIKE_TOTAL_SEC) {
          heroStrikeTimer = -1;
        }
      }

      const currentSkinId = equippedSkinIdRef.current || 'skin_default';
      const useModularCutout = currentSkinId === 'skin_default' && cutoutJoints.ready;

      if (cutoutJoints.torsoGroup) {
        cutoutJoints.torsoGroup.parent!.visible = useModularCutout;
      }
      heroSheetMesh.visible = !useModularCutout;

      if (useModularCutout && cutoutJoints.manifest) {
        const pose: ModularHeroPose = computeModularHeroPose({
          timeSec: simTimeSec,
          strikeTimerSec: heroStrikeTimer,
          strikeDurationSec: HERO_STRIKE_TOTAL_SEC,
          isCrit: lastStrikeWasCrit,
          stance: activeStanceKey,
        });

        const regions = cutoutJoints.manifest.regions;
        if (cutoutJoints.torsoGroup) {
          cutoutJoints.torsoGroup.position.y = -pose.torsoOffsetY * PX_TO_WORLD;
          cutoutJoints.torsoGroup.scale.set(pose.scaleX, pose.scaleY, 1);
        }
        if (cutoutJoints.backCapeGroup && regions.back_cape) {
          cutoutJoints.backCapeGroup.rotation.z = -pose.capeAngleRad;
        }
        if (cutoutJoints.headGroup && regions.head) {
          cutoutJoints.headGroup.position.y =
            -(regions.head.offsetY + (pose.headOffsetY - pose.torsoOffsetY)) * PX_TO_WORLD;
          cutoutJoints.headGroup.rotation.z = -pose.headAngleRad;
        }
        if (cutoutJoints.hammerArmGroup) {
          cutoutJoints.hammerArmGroup.rotation.z = -pose.armAngleRad;
        }
        if (cutoutJoints.weaponSocketGroup) {
          cutoutJoints.weaponSocketGroup.rotation.z = -pose.weaponAngleRad;
        }

        // Progressive weapon tier visibility
        const activeTier = weaponTierRef.current;
        (['weapon_tier_1', 'weapon_tier_2', 'weapon_tier_3'] as WeaponTierKey[]).forEach((tk) => {
          const wMesh = cutoutJoints.weapons[tk];
          if (wMesh) {
            wMesh.visible = tk === activeTier;
          }
        });

        // Restrained warm antique-gold rim highlight pulse (<= 0.24) preserving full sprite brushwork detail
        if (cutoutJoints.material instanceof THREE.MeshStandardMaterial) {
          if (currentSettings.enableRimGlow && (pose.phase === 'IMPACT' || pose.isHitstop)) {
            cutoutJoints.material.emissive.setHex(0xd8a855);
            cutoutJoints.material.emissiveIntensity = Math.min(0.24, 0.08 + pose.rimIntensity * 0.12);
          } else {
            cutoutJoints.material.emissive.setHex(0x16110c);
            cutoutJoints.material.emissiveIntensity = 0.10;
          }
        }
      } else {
        const tex = resolveSkinTexture(currentSkinId);
        if (heroSheetMat.map !== tex) {
          heroSheetMat.map = tex;
          heroSheetMat.needsUpdate = true;
        }
        let heroFrameIdx = 0;
        if (heroStrikeTimer >= 0) {
          const p = Math.min(1, heroStrikeTimer / HERO_STRIKE_TOTAL_SEC);
          if (p < 0.18) heroFrameIdx = 1;
          else if (p < 0.38) heroFrameIdx = 2;
          else if (p < 0.62) heroFrameIdx = 3;
          else if (p < 0.82) heroFrameIdx = 4;
          else heroFrameIdx = 5;
        }
        tex.offset.set(heroFrameIdx / 6, 0);
        if (heroFrameIdx === 3) {
          heroSheetMat.emissive.setHex(0xd8a855);
          heroSheetMat.emissiveIntensity = 0.20;
        } else {
          heroSheetMat.emissive.setHex(0x16110c);
          heroSheetMat.emissiveIntensity = 0.06;
        }
      }

      // 5. Auto-Forge Golem 3D Construct
      const golemVisible = autoForgeGolemActiveRef.current;
      golemGroup.visible = golemVisible;
      if (golemStrikeTimer >= 0) {
        golemStrikeTimer += dt;
        if (golemStrikeTimer > 0.35) golemStrikeTimer = -1;
      }
      if (golemVisible) {
        golemGroup.position.y = 0.92 + Math.sin(simTimeSec * 3.8) * 0.06;
        golemCoreMesh.rotation.z = simTimeSec * 0.9;
        golemRingMesh.rotation.z = -simTimeSec * 1.3;

        const gProg = golemStrikeTimer >= 0 ? Math.min(1, golemStrikeTimer / 0.35) : -1;
        const gSwing =
          gProg >= 0
            ? gProg < 0.35
              ? -0.45 + (gProg / 0.35) * 1.25
              : 0.8 * (1 - (gProg - 0.35) / 0.65)
            : -0.25 + Math.sin(simTimeSec * 3.0) * 0.08;
        golemHammerGroup.rotation.z = gSwing;
        golemCoreMat.opacity = gProg >= 0 ? 1.0 : 0.82;
      }

      // 6. Single-Draw-Call InstancedMesh Update for up to 24 Remote Peers
      if (forgeAtlasManifest) {
        let matrixDirty = false;
        let attrDirty = false;

        for (let i = 0; i < MAX_PEERS; i++) {
          const slot = peerSlots[i];
          if (peerStrikeTimers[i] >= 0) {
            peerStrikeTimers[i] += dt;
            if (peerStrikeTimers[i] > 0.45) peerStrikeTimers[i] = -1;
          }

          if (!slot.isReal) {
            if (peerAlphas[i] !== 0) {
              peerAlphas[i] = 0;
              peerDummy.position.set(0, -100, 0);
              peerDummy.scale.set(0, 0, 0);
              peerDummy.updateMatrix();
              peerInstancedMesh.setMatrixAt(i, peerDummy.matrix);
              matrixDirty = true;
              attrDirty = true;
            }
            continue;
          }

          // Animate 6-frame strike cadence
          let frameIdx = 0;
          if (peerStrikeTimers[i] >= 0) {
            const sp = Math.min(1, peerStrikeTimers[i] / 0.45);
            frameIdx = Math.min(5, Math.floor(sp * 6));
          } else {
            const cycleTime = 1.15 / slot.speed;
            const prog = ((simTimeSec + slot.phase * 10) % cycleTime) / cycleTime;
            if (prog < 0.25) frameIdx = 0;
            else if (prog < 0.45) frameIdx = 1;
            else if (prog < 0.62) frameIdx = 2;
            else if (prog < 0.78) frameIdx = 3;
            else if (prog < 0.90) frameIdx = 4;
            else frameIdx = 5;
          }

          const frame = getAtlasFrame(forgeAtlasManifest, getPeerFrameKey(frameIdx));
          if (frame) {
            const i4 = i * 4;
            peerUvRects[i4] = frame.u0;
            peerUvRects[i4 + 1] = frame.v0;
            peerUvRects[i4 + 2] = frame.u1;
            peerUvRects[i4 + 3] = frame.v1;
            peerFacings[i] = slot.facing;
            peerAlphas[i] = 1.0;

            const aspectScale = frame.w / Math.max(1, frame.h);
            peerDummy.position.set(slot.x, slot.y, slot.z);
            peerDummy.scale.set(slot.scale * aspectScale, slot.scale, 1);
            peerDummy.updateMatrix();
            peerInstancedMesh.setMatrixAt(i, peerDummy.matrix);
            matrixDirty = true;
            attrDirty = true;
          }
        }

        if (matrixDirty) peerInstancedMesh.instanceMatrix.needsUpdate = true;
        if (attrDirty) {
          peerUvAttr.needsUpdate = true;
          peerFacingAttr.needsUpdate = true;
          peerAlphaAttr.needsUpdate = true;
        }
      }

      // 7. Update GPU Sparks Uniforms & 3D Lightning Pillars
      sparkUniforms.uTime.value = simTimeSec;
      sparkUniforms.uPixelRatio.value = Math.min(
        currentSettings.maxDpr,
        window.devicePixelRatio || 1
      );

      for (let i = 0; i < LIGHTNING_PILLAR_POOL_SIZE; i++) {
        const p = lightningPillars[i];
        if (!p.active) continue;
        p.ageSec += dt;
        if (p.ageSec >= p.durationSec) {
          p.active = false;
          p.group.visible = false;
          continue;
        }
        const fade = Math.pow(1 - p.ageSec / p.durationSec, 1.5);
        p.coreMat.opacity = 0.95 * fade;
        p.outerMat.opacity = 0.28 * fade;
        p.group.rotation.y += dt * 14.0;
      }

      // Render WebGL Scene
      renderer.render(scene, camera);

      // 8. Layer 7: Crisp 2D Canvas Overlay (Nameplates, Combat Numbers, Shockwaves, Touch Ripples)
      if (overlayCtx) {
        const dpr = Math.min(currentSettings.maxDpr, window.devicePixelRatio || 1);
        overlayCtx.save();
        overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        overlayCtx.clearRect(0, 0, viewW, viewH);

        // Hero Nameplate
        if (projectWorldToScreen(HERO_PLAQUE_WORLD_POS, screenProjTmp)) {
          const heroName = playerNameRef.current.trim() || 'Thợ Rèn Chính';
          drawXianxiaPlaque(
            overlayCtx,
            screenProjTmp.x,
            screenProjTmp.y,
            `${heroName} · [${stancePalette.nameVn}]`,
            activeStanceKey,
            true,
            true
          );
        }

        // Keep remote labels clear of the hero and each other in the narrow live view.
        let labeledSides = 0;
        for (let i = 0; i < MAX_PEERS; i++) {
          const slot = peerSlots[i];
          if (!slot.isReal || !slot.name) continue;
          peerPlaqueWorldTmp.set(slot.x, slot.y + 1.15 * slot.scale, slot.z);
          if (projectWorldToScreen(peerPlaqueWorldTmp, screenProjTmp)) {
            if (viewW < 600) {
              const x = screenProjTmp.x;
              const side = x < viewW / 2 ? 1 : 2;
              if (x < 76 || x > viewW - 76 || Math.abs(x - viewW / 2) < 116 || (labeledSides & side)) continue;
              labeledSides |= side;
            }
            drawXianxiaPlaque(
              overlayCtx,
              screenProjTmp.x,
              screenProjTmp.y,
              viewW < 600 && slot.name.length > 14 ? slot.name.slice(0, 13) + '…' : slot.name,
              slot.stance,
              false,
              true
            );
          }
        }

        // Shockwaves
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 12);
          sw.alpha -= dt * 3.1;
          if (sw.alpha <= 0.02) {
            shockwaves.splice(i, 1);
            continue;
          }
          overlayCtx.save();
          overlayCtx.globalCompositeOperation = 'lighter';
          overlayCtx.globalAlpha = Math.max(0, sw.alpha);
          overlayCtx.strokeStyle = sw.color;
          overlayCtx.lineWidth = 3.2 * sw.alpha;
          overlayCtx.beginPath();
          overlayCtx.ellipse(sw.x, sw.y, sw.radius, sw.radius * 0.45, 0, 0, Math.PI * 2);
          overlayCtx.stroke();
          overlayCtx.restore();
        }

        // Touch Ripples
        for (let i = touchRipples.length - 1; i >= 0; i--) {
          const tr = touchRipples[i];
          tr.radius += (tr.maxRadius - tr.radius) * Math.min(1, dt * 14);
          tr.alpha -= dt * 3.4;
          if (tr.alpha <= 0.02) {
            touchRipples.splice(i, 1);
            continue;
          }
          overlayCtx.save();
          overlayCtx.globalCompositeOperation = 'lighter';
          overlayCtx.globalAlpha = Math.max(0, tr.alpha);
          overlayCtx.strokeStyle = tr.color;
          overlayCtx.lineWidth = 2.4;
          overlayCtx.beginPath();
          overlayCtx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
          overlayCtx.stroke();
          overlayCtx.restore();
        }

        // Floating Combat Numbers & Skill Banners
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
          const ft = floatingTexts[i];
          ft.ageSec += dt;
          if (ft.ageSec >= ft.durationSec) {
            floatingTexts.splice(i, 1);
            continue;
          }
          ft.x += ft.vx * dt;
          ft.y += ft.vy * dt;
          if (ft.kind === 'damage') {
            ft.vy += 290 * dt;
          }

          const prog = ft.ageSec / ft.durationSec;
          const alpha = prog < 0.65 ? 1 : Math.max(0, 1 - (prog - 0.65) / 0.35);

          let popScale = ft.scale;
          if (prog < 0.12) {
            popScale = ft.scale * (0.6 + (prog / 0.12) * 0.75);
          } else if (prog < 0.24) {
            const t = (prog - 0.12) / 0.12;
            popScale = ft.scale * (1.35 - t * 0.35);
          }

          overlayCtx.save();
          overlayCtx.translate(ft.x, ft.y);
          overlayCtx.scale(popScale, popScale);
          overlayCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
          overlayCtx.textAlign = 'center';
          overlayCtx.textBaseline = 'middle';

          if (ft.kind === 'damage') {
            if (ft.isGolden && badgeHoangKimLoaded) {
              const bW = 76;
              const bH = bW * (badgeHoangKim.height / Math.max(1, badgeHoangKim.width));
              overlayCtx.drawImage(badgeHoangKim, -bW * 0.5, -bH - 6, bW, bH);
            } else if (ft.isCrit && badgeBaoKichLoaded) {
              const bW = 70;
              const bH = bW * (badgeBaoKich.height / Math.max(1, badgeBaoKich.width));
              overlayCtx.drawImage(badgeBaoKich, -bW * 0.5, -bH - 6, bW, bH);
            } else if (ft.badgeText) {
              overlayCtx.font = '700 11px "Saira", sans-serif';
              const bw = overlayCtx.measureText(ft.badgeText).width + 14;
              const bh = 17;
              overlayCtx.fillStyle = 'rgba(13, 11, 9, 0.90)';
              overlayCtx.strokeStyle = ft.color;
              overlayCtx.lineWidth = 1.0;
              overlayCtx.beginPath();
              overlayCtx.roundRect(-bw * 0.5, -bh - 12, bw, bh, 5);
              overlayCtx.fill();
              overlayCtx.stroke();
              overlayCtx.fillStyle = ft.color;
              overlayCtx.fillText(ft.badgeText, 0, -bh - 3);
            }

            overlayCtx.font = '900 29px "Saira", sans-serif';
            overlayCtx.lineWidth = 4.5;
            overlayCtx.strokeStyle = '#0d0b09';
            overlayCtx.strokeText(ft.valueText, 0, 4);
            overlayCtx.fillStyle = ft.color;
            overlayCtx.fillText(ft.valueText, 0, 4);
          } else {
            overlayCtx.font = '900 20px "Playfair Display", serif';
            overlayCtx.lineWidth = 4.0;
            overlayCtx.strokeStyle = '#0d0b09';
            overlayCtx.strokeText(ft.valueText, 0, 0);
            overlayCtx.fillStyle = ft.color;
            overlayCtx.fillText(ft.valueText, 0, 0);

            if (ft.badgeText) {
              overlayCtx.font = '700 12px "Saira", sans-serif';
              overlayCtx.lineWidth = 3;
              overlayCtx.strokeStyle = '#0d0b09';
              overlayCtx.strokeText(ft.badgeText, 0, 18);
              overlayCtx.fillStyle = '#ece5d8';
              overlayCtx.fillText(ft.badgeText, 0, 18);
            }
          }
          overlayCtx.restore();
        }

        overlayCtx.restore();
      }

      animFrameId = requestAnimationFrame(renderFrame);
    };

    animFrameId = requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      if (contextRestoreTimeout !== null) {
        window.clearTimeout(contextRestoreTimeout);
        contextRestoreTimeout = null;
      }
      webglCanvas.removeEventListener('webglcontextlost', handleContextLost);
      webglCanvas.removeEventListener('webglcontextrestored', handleContextRestored);
      badgeHoangKim.onload = null;
      badgeBaoKich.onload = null;

      skyDome.dispose();
      disposeObject3D(scene);
      loadedTextures.forEach((tex) => tex.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onTouchStart={handleTouch}
      onClick={handleClick}
      onKeyDown={(e) => {
        const isSpace =
          e.code === 'Space' ||
          e.key === ' ' ||
          e.key === 'Spacebar' ||
          e.keyCode === 32 ||
          e.which === 32;
        const isQ = e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q';
        if (isSpace || isQ) {
          e.preventDefault();
          e.stopPropagation();
          onHeroStrikeActionRef.current?.(false);
        }
      }}
      className={`relative w-full h-full overflow-hidden select-none outline-none ${className}`}
    >
      <canvas
        ref={webglCanvasRef}
        data-testid="celestial-stage-25d-canvas"
        tabIndex={0}
        onTouchStart={handleTouch}
        onClick={handleClick}
        className="block w-full h-full cursor-pointer outline-none"
      />
      <canvas
        ref={overlayCanvasRef}
        data-testid="celestial-stage-25d-overlay"
        className="pointer-events-none absolute inset-0 w-full h-full"
      />
    </div>
  );
});
