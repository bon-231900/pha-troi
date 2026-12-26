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
  CHARACTER_SKINS,
  CELESTIAL_VAULTS,
  SPARK_GRAVITY,
  type StanceKey,
} from '../game/rules';
import { forgeBolts, strikeInk } from './forgeBolts';
import { WARNING_MS } from '../game/forgeRun';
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
} from './stageTypes';

export interface CelestialForgeStage25DProps extends CommunityPanoramicForgeCanvasProps {
  qualityTier?: QualityTier;
  vaultId?: number;
  counterClock?: React.RefObject<{ counter: number }>;
  onWebGLUnavailable?: () => void;
}

const MAX_PEERS = 24;
const ANVIL_FLASH_DURATION_SEC = 0.15;
const AMBIENT_FORGERS = 6;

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
    gold: '#d2aa69',
    rim: '#9a663c',
    glow: '#18140f',
    gem: '#e3bc70',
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
      col += vec3(1.0, 0.84, 0.58) * dotAlpha * twinkle * 0.55;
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
  x: number;
  y: number;
  z: number;
  scale: number;
  facing: 1 | -1;
  phase: number;
  isReal: boolean;
  name: string;
  stance: StanceKey;
}

function createAmphitheaterPeerSlots(): PeerAmphitheaterSlot[] {
  // Fill paired foreground seats first, alternating sides before receding into the wings.
  return Array.from({ length: MAX_PEERS }, (_, id) => {
    const pair = Math.floor(id / 2);
    const facing = id % 2 ? -1 : 1;
    return {
      facing, x: 0, y: 0, z: -3 - Math.floor(pair / 3) * 1.1,
      scale: 1, phase: pair % 2 * 0.5, isReal: false, name: '', stance: 'Q',
    };
  });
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
    className = '',
    equippedSkinId = 'skin_default',
    autoForgeGolemActive = false,
    qualityTier,
    vaultId,
    counterClock,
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
  const clockRef = useRef(counterClock);
  const autoForgeGolemActiveRef = useRef<boolean>(autoForgeGolemActive);
  const vaultIdRef = useRef<number | undefined>(vaultId);
  const qualityTierRef = useRef<QualityTier>(resolvedQualityTier);
  const onHeroStrikeActionRef = useRef(onHeroStrikeAction);
  const onWebGLUnavailableRef = useRef(onWebGLUnavailable);

  bossHpRef.current = bossHp;
  bossMaxHpRef.current = bossMaxHp;
  activeStanceRef.current = activeStance;
  gameStateRef.current = gameState;
  playerNameRef.current = playerName;
  equippedSkinIdRef.current = equippedSkinId;
  clockRef.current = counterClock;
  autoForgeGolemActiveRef.current = autoForgeGolemActive;
  vaultIdRef.current = vaultId;
  qualityTierRef.current = resolvedQualityTier;
  onHeroStrikeActionRef.current = onHeroStrikeAction;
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
        ink.opacity = next === 0 ? 0.08 : 0.55;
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
      color: 0xe9bc93,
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
    // Preserve the legacy Vault 3 theme value for consumers, but light its forge with brass.
    const forgeLight = (theme: typeof initialTheme) => theme.vaultId === 3 ? '#e3bc70' : theme.directionalHex;
    const skyDirLight = new THREE.DirectionalLight(forgeLight(initialTheme), 1.3);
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
      color: 0xe9bf96,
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
      color: 0xe0b281,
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
      color: 0xc8a25a,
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
    const anvilGeo = new THREE.PlaneGeometry(1.14, 0.70);
    const anvilMat = new THREE.MeshStandardMaterial({
      map: anvilTextures.lightning,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.34,
      metalness: 0.62,
    });
    const anvilMesh = new THREE.Mesh(anvilGeo, anvilMat);
    anvilMesh.position.set(0.36, 0.23, 0.36);
    anvilMesh.renderOrder = 13;
    scene.add(anvilMesh);

    // =========================================================================
    // LAYER 4: 1 DRAW CALL INSTANCED MESH FOR UP TO 24 REMOTE PEERS
    // =========================================================================
    const peerSlots = createAmphitheaterPeerSlots();
    const peerStrikeTimers = new Float32Array(MAX_PEERS).fill(-1);
    const seatByPeer = new Map<string, number>();

    const forgerStrip = loadTexture('assets/art/peer_ink_forger_strip.webp');
    const peerGeo = new THREE.PlaneGeometry(1, 1);
    peerGeo.translate(0, 236 / 256 - 0.5, 0);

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

    const applyPeerAtlasShaderHook = (mat: THREE.MeshBasicMaterial) => {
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
`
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
            diffuseColor.a *= vPeerAlpha;
            diffuseColor.rgb *= mix(0.68, 1.65, step(0.95, vPeerAlpha));`
          );
      };
    };

    const peerMat = new THREE.MeshBasicMaterial({
      map: forgerStrip, transparent: true, alphaTest: 0.03, depthWrite: false,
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

    // One shared soft contact texture for the hero and the amphitheater.
    const shade = document.createElement('canvas');
    shade.width = shade.height = 128;
    const pen = shade.getContext('2d')!;
    const fade = pen.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0, '#ffffff');
    fade.addColorStop(0.50, '#ffffffd9');
    fade.addColorStop(1, '#ffffff00');
    pen.fillStyle = fade;
    pen.fillRect(0,0,128,128);
    const vignette = new THREE.CanvasTexture(shade);
    const shadowMat = new THREE.MeshBasicMaterial({map: vignette, color: 0x0d0b09, transparent: true, depthWrite: false});
    const shadowGeo = new THREE.PlaneGeometry(1, 0.16);
    const shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX_PEERS + 1);
    shadows.frustumCulled = false;
    shadows.renderOrder = 6;
    scene.add(shadows);

    // Six baked poses share a boot pivot at 92% of the frame height.
    const heroRootGroup = new THREE.Group();
    heroRootGroup.position.set(-0.48, 0.04, 0.3);
    scene.add(heroRootGroup);

    const skinTextureCache = new Map<string, THREE.Texture>();
    const heroHeight = 480 * 0.0044 * 1.225;
    const heroSheetGeo = new THREE.PlaneGeometry(heroHeight * 0.75, heroHeight);
    heroSheetGeo.translate(0, (442 / 480 - 0.5) * heroHeight, 0);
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
    heroSheetMesh.position.set(0, 0, 0.02);
    heroSheetMesh.renderOrder = 12;
    heroSheetMat.emissiveMap = defaultHeroSheetTex;
    heroRootGroup.add(heroSheetMesh);

    const resolveSkinTexture = (skinId: string): THREE.Texture => {
      const existing = skinTextureCache.get(skinId);
      if (existing) return existing;
      const relPath =
        CHARACTER_SKINS[skinId]?.spritesheetPath ??
        `assets/art/skins/${skinId}/spritesheet_strip.webp?v=20261226_v2`;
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
      color: 0xe3bc70,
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
      color: 0xffe2a6,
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
    let anvilFlashColor = '#c8a25a';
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

    const ANVIL_WORLD_POS = new THREE.Vector3(0.18, 0.56, 0.36);
    const SKY_ZENITH_WORLD_POS = new THREE.Vector3(0, 4.3, -8.5);
    const bolts = forgeBolts(projectWorldToScreen);
    let recoil = 0;
    const boss = new THREE.Group();
    scene.add(boss);
    function layer(file: string, size: number, aspect: number, order: number) {
      const mat = new THREE.MeshBasicMaterial({
        map: loadTexture('assets/art/boss/' + file + '.webp'),
        transparent: true, depthWrite: false, fog: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size / aspect), mat);
      mesh.renderOrder = order;
      mesh.position.z = (order - 6) * 0.02;
      boss.add(mesh);
      return mesh;
    }
    const beast = layer('boss_vault1_taotie', 6.8, 4/3, 4);
    const seal = layer('celestial_seal_ring', 1.86, 1, 5);
    const core = layer('boss_core_emblem', 1.04, 1, 6);
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 6), new THREE.MeshBasicMaterial({
      map: vignette, blending: THREE.AdditiveBlending, transparent:true, depthWrite:false, fog:false,
    }));
    aura.position.y = 1.45;
    aura.renderOrder = 3;
    boss.add(aura);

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

    const getActiveSectColors = (stance: StanceKey) => strikeInk[stance] || strikeInk.Q;
    function impact(from: THREE.Vector3, stance: StanceKey, strength: number, heavy = false) {
      bolts.strike(from, Object.hasOwn(strikeInk, stance) ? stance : 'Q', strength, heavy);
      recoil = Math.max(recoil, strength);
      skyFlashIntensity = Math.max(skyFlashIntensity, strength * 0.45);
    }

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
      const isCrit = forceGolden || activeStanceRef.current === 'R';
      heroStrikeTimer = 0;
      lastStrikeWasCrit = isCrit;
      screenShake = Math.max(screenShake, isCrit ? 0.38 : 0.16);
      zoomPulse = Math.max(zoomPulse, isCrit ? 0.85 : 0.25);
      anvilFlashTimer = ANVIL_FLASH_DURATION_SEC;
      anvilFlashColor = isCrit ? strikeInk.R.glow : sc.glow;
      skyFlashIntensity = isCrit ? 1.0 : 0.55;

      // GPU Ballistic Sparks
      uploadSparkBurst('SELF', isCrit ? 'PERFECT' : 'GREAT', ANVIL_WORLD_POS);

      impact(ANVIL_WORLD_POS, activeStanceRef.current, isCrit ? 1.2 : 1, isCrit);

      // 2D Overlay Shockwave at projected Anvil impact
      const impactScreen = { x: viewW * 0.5, y: viewH * 0.65 };
      projectWorldToScreen(ANVIL_WORLD_POS, impactScreen);
      if (shockwaves.length >= 10) shockwaves.shift();
      shockwaves.push({
        x: impactScreen.x,
        y: impactScreen.y,
        radius: 12,
        maxRadius: activeStanceRef.current === 'E' ? 136 : isCrit ? 98 : 74,
        alpha: 1.0,
        color: sc.glow,
      });
    };

    triggerThunderStormClosureRef.current = (count = 4, power = 1.6) => {
      heroStrikeTimer = 0;
      screenShake = Math.max(screenShake, 0.44);
      zoomPulse = 1.0;
      anvilFlashTimer = ANVIL_FLASH_DURATION_SEC;
      anvilFlashColor = '#c8a25a';
      skyFlashIntensity = 1.6;

      uploadSparkBurst('SELF', 'PERFECT', ANVIL_WORLD_POS, Math.min(220, sparkAttrs.count));

      impact(ANVIL_WORLD_POS, activeStanceRef.current, Math.min(1.5, power * 0.8), count > 1);
    };

    triggerPeerWaveClosureRef.current = () => {
      let anyReal = false;
      peerSlots.forEach((slot, idx) => {
        if (!slot.isReal) return;
        anyReal = true;
        peerStrikeTimers[idx] = 0;
        const peerPos = new THREE.Vector3(slot.x, slot.y + 0.35, slot.z);
        uploadSparkBurst('PEER', 'GREAT', peerPos, 24);
        impact(peerPos, slot.stance, 0.64);
      });
      if (anyReal) {
        screenShake = Math.max(screenShake, 0.22);
        skyFlashIntensity = Math.max(skyFlashIntensity, 0.85);
      }
    };

    updateRemotePeersClosureRef.current = (peers: RemotePeerInfo[]) => {
      seatByPeer.clear();
      peerSlots.forEach((slot, idx) => {
        const rp = peers[idx];
        if (rp) {
          seatByPeer.set(rp.peerId, idx);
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
      const slotIdx = seatByPeer.get(payload.peerId);
      if (slotIdx === undefined) return;
      peerStrikeTimers[slotIdx] = 0;
      const slot = peerSlots[slotIdx];
      const peerPos = new THREE.Vector3(slot.x + slot.facing * 0.22, slot.y + 0.35, slot.z);

      uploadSparkBurst('PEER', payload.isCrit ? 'PERFECT' : 'NORMAL', peerPos, 20);
      impact(peerPos, payload.stance, payload.isCrit ? 0.75 : 0.58);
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

      const side = damageBurstSlot % 2 === 0 ? 1 : -1;
      const laneTier = Math.floor(damageBurstSlot / 2); // 0, 1, 2
      const jitterX = (Math.random() - 0.5) * 14;
      const jitterY = (Math.random() - 0.5) * 6;

      let spawnX = viewW / 2 + side * (viewW < 600 ? 122 : 164 + laneTier * 36) + jitterX;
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

      const vx = side * (viewW < 600 ? 24 : 64 + laneTier * 38 + (Math.random() - 0.5) * 14);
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
        x: viewW < 768 ? viewW * 0.5 : viewW * 0.77,
        y: viewH * (viewW < 768 ? 0.51 : 0.43),
        vx: 0,
        vy: viewW < 768 ? -4 : -18,
        color,
        glowColor,
        ageSec: 0,
        durationSec: 1.8,
        scale: viewW < 768 ? 0.78 : isGolden ? 1.15 : 1.0,
      });
    };

    triggerAutoForgeStrikeClosureRef.current = (damage: number) => {
      golemStrikeTimer = 0;
      impact(ANVIL_WORLD_POS, 'E', 0.52);
      anvilFlashTimer = Math.max(anvilFlashTimer, ANVIL_FLASH_DURATION_SEC * 0.75);
      anvilFlashColor = '#e3bc70';
      uploadSparkBurst('PEER', 'GREAT', ANVIL_WORLD_POS, 22);

      const impactScreen = { x: viewW * 0.55, y: viewH * 0.65 };
      projectWorldToScreen(ANVIL_WORLD_POS, impactScreen);
      shockwaves.push({
        x: impactScreen.x + 14,
        y: impactScreen.y,
        radius: 8,
        maxRadius: 48,
        alpha: 0.75,
        color: '#e3bc70',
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
          color: '#e3bc70',
          glowColor: '#b84231',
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
      bolts.clear();
      recoil = 0;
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
      const shakeY = screenShake > 0.002 ? (Math.random() - 0.5) * screenShake * 0.44 : 0;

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

      const targetFov = BASE_FOV - zoomPulse * 1.2;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      // Gently drift painted ink clouds & animate moon/aurora presence
      cloudsMesh.position.x = Math.sin(simTimeSec * 0.08) * 1.4;
      moonMesh.visible = templeMesh.visible = activeTheme.vaultId !== 1;
      auroraMat.color.set('#efb777');
      auroraMat.opacity = 0.40 + Math.sin(simTimeSec * 0.6) * 0.04 + skyFlashIntensity * 0.1;
      moonMat.opacity = crackProgress >= 0.72 ? 0.35 : 0.68;

      // 3. Dynamic 3-Light Rig & Central Anvil / Rune Pool
      targetDirColor.set(forgeLight(activeTheme)).lerp(
        stanceColorTmp.set(getActiveSectColors(activeStanceKey).glow),
        0.35
      );
      skyDirLight.color.lerp(targetDirColor, 0.1);
      skyDirLight.intensity = 1.45 + skyFlashIntensity * 0.85;

      furnacePointLight.intensity =
        3.2 + Math.sin(simTimeSec * 9.3) * 0.45 + Math.sin(simTimeSec * 21.7) * 0.25;

      if (anvilFlashTimer > 0) {
        anvilFlashTimer = Math.max(0, anvilFlashTimer - dt);
        const flashRatio = anvilFlashTimer / ANVIL_FLASH_DURATION_SEC;
        // Preserve robe detail through the impact pulse.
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

      runePoolMat.color.set(getActiveSectColors(activeStanceKey).glow);
      runePoolMat.opacity = 0.28 + Math.sin(simTimeSec * 3.2) * 0.1 + skyFlashIntensity * 0.35;

      // Reserve a band between the header and the hero, even on portrait displays.
      const portrait = viewW / viewH < 0.85;
      const breath = Math.sin(simTimeSec * 1.45);
      const remaining = clockRef.current?.current?.counter ?? Infinity;
      const warning = THREE.MathUtils.clamp(1 - remaining / WARNING_MS, 0, 1);
      recoil = Math.max(0, recoil - dt * 3.2);
      const kick = recoil * recoil;
      const compactHeader = viewW < 1280;
      const scale = compactHeader ? Math.min(0.70, viewW / viewH * 1.26, Math.max(0.42, (viewH - 400) / 470)) : 0.91;
      amphiMesh.scale.set(portrait ? viewW / viewH * 0.68 : 1, portrait ? 0.54 : 1, 1);
      amphiMesh.position.y = portrait ? 1.42 : 1.15;
      SKY_ZENITH_WORLD_POS.y = (compactHeader ? 3.65 : 4.19) + breath * 0.055 + kick * 0.21;
      boss.position.copy(SKY_ZENITH_WORLD_POS);
      boss.scale.setScalar(scale * (1 - kick * 0.045));
      beast.position.y = 1.29 + breath * 0.035;
      beast.scale.set(1 + breath * 0.012, 0.78 + breath * 0.014, 1);
      beast.material.color.setRGB(1 + kick, 1 + kick * 0.54, 1 + kick * 0.25);
      seal.rotation.z = simTimeSec * 0.125 - kick * 0.12;
      core.rotation.z = -simTimeSec * 0.08;
      core.scale.setScalar(1 + breath * 0.035 + warning * 0.18 + kick * 0.12);
      aura.material.color.set(warning ? '#b84231' : activeTheme.crackHex);
      aura.material.opacity = 0.30 + 0.045 * breath + kick * 0.24 + warning * 0.5;

      // Keep feet locked, including on the hit-stop frame.
      if (heroStrikeTimer >= 0) {
        heroStrikeTimer += dt;
        if (heroStrikeTimer > HERO_STRIKE_TOTAL_SEC) heroStrikeTimer = -1;
      }
      const tex = resolveSkinTexture(equippedSkinIdRef.current || 'skin_default');
      if (heroSheetMat.map !== tex) {
        heroSheetMat.map = heroSheetMat.emissiveMap = tex;
        heroSheetMat.needsUpdate = true;
      }
      const p = heroStrikeTimer / HERO_STRIKE_TOTAL_SEC;
      const heroFrame = p < 0 ? 0 : p < 0.14 ? 1 : p < 0.28 ? 2 : p < 0.59 ? 3 : p < 0.80 ? 4 : 5;
      tex.offset.set(heroFrame / 6, 0);
      heroSheetMat.emissive.setHex(0xffba62);
      heroSheetMat.emissiveIntensity = heroFrame === 3 ? 0.36 : 0.06;
      // Allow space above the hammer for the full overhead pose.
      heroRootGroup.scale.setScalar(portrait ? 0.93 : 1.12);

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

      // One instanced draw for the ambient smiths and up to 24 live stations.
      const ambientCount = portrait ? 4 : AMBIENT_FORGERS;
      const stations = Math.max(ambientCount, seatByPeer.size);
      peerInstancedMesh.count = stations;
      shadows.count = stations + 1;
      const beat = nowMs / 600;
      for (let i = 0; i < stations; i++) {
        const slot = peerSlots[i];
        const pair = Math.floor(i / 2);
        const tier = Math.floor(pair / 3);
        const seat = pair % 3;
        slot.scale = (portrait ? 1.00 : 1.55) - seat * 0.095 - tier * 0.10;
        slot.x = -slot.facing * (portrait
          ? viewW / viewH * (3.03 + seat * 0.60 + tier * 0.08)
          : 3.18 + seat * 1.53 + tier * 0.33);
        slot.y = (portrait ? 0.65 + seat * 0.58 : 0.10 + seat * 0.28) + tier * 0.78;
        if (peerStrikeTimers[i] >= 0) {
          peerStrikeTimers[i] += dt;
          if (peerStrikeTimers[i] > 0.45) peerStrikeTimers[i] = -1;
        }
        const phase = slot.isReal ? Math.max(0, peerStrikeTimers[i]) / 0.45 : (beat + slot.phase + 0.5) % 1;
        const frame = Math.min(5, Math.floor(phase * 6));
        const j = i * 4;
        peerUvRects[j] = frame / 6;
        peerUvRects[j + 2] = (frame + 1) / 6;
        peerUvRects[j + 3] = 1;
        peerFacings[i] = slot.facing;
        peerAlphas[i] = slot.isReal ? 1 : 0.90 - seat * 0.07;
        peerDummy.position.set(slot.x, slot.y, slot.z);
        peerDummy.scale.set(slot.scale, slot.scale, 1);
        peerDummy.updateMatrix();
        peerInstancedMesh.setMatrixAt(i, peerDummy.matrix);
        shadows.setMatrixAt(i, peerDummy.matrix);
      }
      peerDummy.position.copy(heroRootGroup.position);
      peerDummy.scale.set(1.96, 2, 1);
      peerDummy.updateMatrix();
      shadows.setMatrixAt(stations, peerDummy.matrix);
      shadows.instanceMatrix.needsUpdate = peerInstancedMesh.instanceMatrix.needsUpdate = true;
      peerUvAttr.needsUpdate = peerFacingAttr.needsUpdate = peerAlphaAttr.needsUpdate = true;

      sparkUniforms.uTime.value = simTimeSec;
      sparkUniforms.uPixelRatio.value = Math.min(
        currentSettings.maxDpr,
        window.devicePixelRatio || 1
      );

      // Render WebGL Scene
      renderer.render(scene, camera);

      // 8. Layer 7: Crisp 2D Canvas Overlay (Nameplates, Combat Numbers, Shockwaves, Touch Ripples)
      if (overlayCtx) {
        const dpr = Math.min(currentSettings.maxDpr, window.devicePixelRatio || 1);
        overlayCtx.save();
        overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        overlayCtx.clearRect(0, 0, viewW, viewH);

        // Faint hot grains rise from the terrace hammers on each downbeat.
        projectWorldToScreen(SKY_ZENITH_WORLD_POS, screenProjTmp);
        const tx = screenProjTmp.x, ty = screenProjTmp.y;
        for (let i = 0; i < ambientCount; i++) {
          const slot = peerSlots[i];
          if (slot.isReal) continue;
          const t = (beat + slot.phase) % 1;
          peerPlaqueWorldTmp.set(slot.x + slot.facing * 0.24, slot.y + 0.12, slot.z);
          projectWorldToScreen(peerPlaqueWorldTmp, screenProjTmp);
          const {x, y} = screenProjTmp;
          overlayCtx.strokeStyle = 'rgba(227,188,112,' + (0.6 - t*0.4) + ')';
          overlayCtx.lineWidth = 1.3;
          overlayCtx.beginPath();
          overlayCtx.moveTo(x+(tx-x)*t,y+(ty-y)*t);
          overlayCtx.lineTo(x+(tx-x)*(t+0.026),y+(ty-y)*(t+0.026));
          overlayCtx.stroke();
        }
        bolts.draw(overlayCtx, dt, SKY_ZENITH_WORLD_POS, ANVIL_WORLD_POS, warning, viewW, viewH);

        if (!portrait) {
          drawXianxiaPlaque(overlayCtx, viewW / 2, viewH * 0.862,
            playerNameRef.current.slice(0, 25) || 'Thợ Rèn Chính', activeStanceKey, true);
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
              if (labeledSides & side) continue;
              screenProjTmp.x = Math.max(55, Math.min(viewW - 55, x));
              labeledSides |= side;
            }
            const labelScale = portrait ? 0.72 : 0.86;
            overlayCtx.save();
            overlayCtx.scale(labelScale, labelScale);
            drawXianxiaPlaque(
              overlayCtx,
              screenProjTmp.x / labelScale,
              screenProjTmp.y / labelScale,
              slot.name.length > 13 ? slot.name.slice(0, 12) + '…' : slot.name,
              slot.stance,
              false,
              true
            );
            overlayCtx.restore();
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
      shadows.dispose();
      peerInstancedMesh.dispose();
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
