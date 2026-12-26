import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
} from 'react';
import {
  PANORAMA_SKY_RATIO,
  HERO_STRIKE_TOTAL_SEC,
  HERO_STANCE_PALETTES,
  CHARACTER_SKINS,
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
  type AdvancedLightningBolt,
  type ElectricZapParticle,
  createAdvancedLightningBolt,
  drawAdvancedLightningBolt,
  createElectricZapParticles,
  updateAndDrawElectricZaps,
  drawSkyLightningFlash,
} from '../game/lightningVFX';
import { hapticEngine } from '../game/haptics';

export interface RemotePeerStrikePayload {
  peerId: string;
  name: string;
  slotIndex: number;
  stance: StanceKey;
  damage: number;
  isGolden: boolean;
  isCrit?: boolean;
}

export interface RemotePeerInfo {
  peerId: string;
  name: string;
  guildId?: string;
  stance: StanceKey;
  slotIndex: number;
}

export interface CommunityPanoramicForgeCanvasHandle {
  triggerHeroStrike: (forceGolden?: boolean) => void;
  triggerThunderStorm: (count?: number, power?: number) => void;
  triggerPeerWave: () => void;
  triggerRemotePeerStrike: (payload: RemotePeerStrikePayload) => void;
  updateRemotePeers: (peers: RemotePeerInfo[]) => void;
  spawnCombatNumber: (
    damage: number,
    grade: 'NORMAL' | 'GREAT' | 'PERFECT' | 'GLANCING',
    multiplier: number,
    isCrit: boolean,
    isGolden: boolean,
    stanceKey: StanceKey
  ) => void;
  spawnCombatText: (
    text: string,
    subtext: string,
    color: string,
    glowColor: string,
    isGolden: boolean
  ) => void;
  triggerAutoForgeStrike: (damage: number) => void;
  reset: () => void;
}

export interface CommunityPanoramicForgeCanvasProps {
  bossHp: number;
  bossMaxHp: number;
  activeStance: StanceKey;
  gameState: 'title' | 'character_select' | 'playing' | 'paused' | 'gameover';
  playerName?: string;
  onHeroStrikeAction?: (forceGolden: boolean) => void;
  onPeerAutonomousDamage?: (damageAmount: number) => void;
  className?: string;
  equippedSkinId?: string;
  weaponTier?: WeaponTierKey;
  autoForgeGolemActive?: boolean;
}

// ActiveLightningBolt2D superseded by AdvancedLightningBolt in lightningVFX.ts

interface SparkParticle2D {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  age: number;
  maxAge: number;
  isAsh: boolean;
}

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

const MAX_SPARK_POOL = 360;

// Tiên Hiệp Daoist Plaque Color Palettes
const PLAQUE_PALETTES: Record<string, {
  gold: string;
  rim: string;
  glow: string;
  gem: string;
  text: string;
  bg1: string;
  bg2: string;
}> = {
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

function drawCutoutPart(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  part: CutoutPartMeta,
  x: number,
  y: number,
  rotRad = 0,
  scaleX = 1,
  scaleY = 1
): void {
  const partScale = part.scale ?? 1;
  const dw = part.w * partScale;
  const dh = part.h * partScale;
  const px = dw * part.pivotX;
  const py = dh * part.pivotY;

  ctx.save();
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, part.x, part.y, part.w, part.h, -px, -py, dw, dh);
  ctx.restore();
}

function drawModularHeroCutout(
  ctx: CanvasRenderingContext2D,
  manifest: CutoutManifest,
  atlasImg: HTMLImageElement,
  heroFootX: number,
  stageFootY: number,
  renderScale: number,
  weaponTierKey: WeaponTierKey,
  pose: ModularHeroPose,
  sectLightColor: string
): void {
  const regions = manifest.regions;
  const stageScale = manifest.stageReference?.stageScale || 0.43;
  const cutoutScale = renderScale * stageScale;

  ctx.save();
  ctx.translate(heroFootX, stageFootY);
  ctx.scale(cutoutScale, cutoutScale);

  // zIndex 0: Ground contact shadow (parent: root)
  if (regions.shadow) {
    drawCutoutPart(ctx, atlasImg, regions.shadow, regions.shadow.offsetX, regions.shadow.offsetY);
  }

  // Torso hierarchy (parent: root -> torso)
  ctx.save();
  ctx.translate(0, pose.torsoOffsetY);
  const strikeScaleBoost = pose.phase === 'IMPACT' || pose.isHitstop ? 1.015 : 1.0;
  ctx.scale(pose.scaleX * strikeScaleBoost, pose.scaleY * strikeScaleBoost);

  if (pose.phase === 'IMPACT' || pose.isHitstop) {
    // Restrained warm antique-gold rim pulse (<= 0.26 opacity, preserves full sprite detail)
    ctx.shadowColor = 'rgba(224, 193, 132, 0.26)';
    ctx.shadowBlur = Math.min(12, 6 + pose.rimIntensity * 4);
  }
  void sectLightColor;

  // zIndex 1: Back cape
  if (regions.back_cape) {
    drawCutoutPart(
      ctx,
      atlasImg,
      regions.back_cape,
      regions.back_cape.offsetX,
      regions.back_cape.offsetY,
      pose.capeAngleRad
    );
  }

  // zIndex 2: Torso & stance legs
  if (regions.torso) {
    drawCutoutPart(ctx, atlasImg, regions.torso, regions.torso.offsetX, regions.torso.offsetY);
  }

  // zIndex 3: Head & hair
  if (regions.head) {
    drawCutoutPart(
      ctx,
      atlasImg,
      regions.head,
      regions.head.offsetX,
      regions.head.offsetY + (pose.headOffsetY - pose.torsoOffsetY),
      pose.headAngleRad
    );
  }

  // zIndex 4 & 5: Hammer arm + progressive weapon tier attached at weaponSocket
  const armPart = regions.hammer_arm;
  if (armPart) {
    ctx.save();
    ctx.translate(armPart.offsetX, armPart.offsetY);
    ctx.rotate(pose.armAngleRad);
    drawCutoutPart(ctx, atlasImg, armPart, 0, 0);

    const weaponPart = regions[weaponTierKey] || regions.weapon_tier_1;
    if (weaponPart) {
      const socketX = armPart.weaponSocket?.offsetX ?? weaponPart.offsetX;
      const socketY = armPart.weaponSocket?.offsetY ?? weaponPart.offsetY;
      drawCutoutPart(ctx, atlasImg, weaponPart, socketX, socketY, pose.weaponAngleRad);
    }
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

// Procedural Tiên Hiệp Daoist Plaque Renderer
function drawXianxiaPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  stanceKey = 'thunder',
  isHero = false,
  isReal = true
) {
  if (!text || !text.trim()) return;

  ctx.save();
  ctx.translate(x, y);

  const sect = STANCE_TO_SECT[stanceKey] || 'thunder';
  const pal = isHero ? PLAQUE_PALETTES.hero : (PLAQUE_PALETTES[sect] || PLAQUE_PALETTES.thunder);

  ctx.font = isHero
    ? '700 15px "Lora", serif'
    : '700 13.5px "Lora", serif';
  const tw = ctx.measureText(text).width;

  // Harmonious compact width
  const padX = isHero ? 20 : 16;
  const bw = Math.max(isHero ? 150 : 124, tw + padX * 2);
  const bh = isHero ? 25 : 23;
  const halfW = bw * 0.5;
  const halfH = bh * 0.5;

  if (!isReal) {
    ctx.globalAlpha = 0.55;
  }

  // 1. Soft Shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.filter = 'blur(6px)';
  ctx.beginPath();
  ctx.roundRect(-halfW - 5, -halfH - 2, bw + 10, bh + 7, 6);
  ctx.fill();
  ctx.restore();

  // 2. Swallowtail Daoist Plaque Body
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
  ctx.lineTo(halfW + wingNotch, 0); // Right swallowtail wing
  ctx.lineTo(halfW, halfH - chamfer);
  ctx.lineTo(halfW - chamfer, halfH);
  ctx.lineTo(-halfW + chamfer, halfH);
  ctx.lineTo(-halfW, halfH - chamfer);
  ctx.lineTo(-halfW - wingNotch, 0); // Left swallowtail wing
  ctx.lineTo(-halfW, -halfH + chamfer);
  ctx.closePath();
  ctx.fill();

  // Plaque Rim
  ctx.strokeStyle = isReal ? pal.rim : 'rgba(166, 156, 142, 0.42)';
  ctx.lineWidth = isHero ? 1.7 : 1.2;
  if (isReal) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = isHero ? 9 : 5;
  }
  ctx.stroke();
  ctx.restore();

  // 3. Inner Engraved Filigree Line
  if (isReal) {
    ctx.save();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 0.85;
    ctx.globalAlpha = 0.42;
    const inPad = 3.0;
    ctx.beginPath();
    ctx.moveTo(-halfW + chamfer + inPad, -halfH + inPad);
    ctx.lineTo(halfW - chamfer - inPad, -halfH + inPad);
    ctx.lineTo(halfW - inPad, -halfH + chamfer + inPad);
    ctx.lineTo(halfW + wingNotch - inPad, 0);
    ctx.lineTo(halfW - inPad, halfH - chamfer - inPad);
    ctx.lineTo(halfW - chamfer - inPad, halfH - inPad);
    ctx.lineTo(-halfW + chamfer + inPad, halfH - inPad);
    ctx.lineTo(-halfW + inPad, halfH - chamfer - inPad);
    ctx.lineTo(-halfW - wingNotch + inPad, 0);
    ctx.lineTo(-halfW + inPad, -halfH + chamfer + inPad);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 4. Cloud Curls on Wingtips with Gem Insets
    ctx.save();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 4;

    // Left cloud curl
    ctx.beginPath();
    ctx.moveTo(-halfW + 3, -halfH + 3);
    ctx.quadraticCurveTo(-halfW - 6, -halfH - 2, -halfW - wingNotch - 3, 0);
    ctx.quadraticCurveTo(-halfW - 6, halfH + 2, -halfW + 3, halfH - 3);
    ctx.stroke();
    ctx.fillStyle = pal.gem;
    ctx.beginPath();
    ctx.arc(-halfW - 2, 0, isHero ? 2.5 : 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Right cloud curl
    ctx.beginPath();
    ctx.moveTo(halfW - 3, -halfH + 3);
    ctx.quadraticCurveTo(halfW + 6, -halfH - 2, halfW + wingNotch + 3, 0);
    ctx.quadraticCurveTo(halfW + 6, halfH + 2, halfW - 3, halfH - 3);
    ctx.stroke();
    ctx.fillStyle = pal.gem;
    ctx.beginPath();
    ctx.arc(halfW + 2, 0, isHero ? 2.5 : 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Top Crest Diamond & Bottom Knot Notch
    ctx.save();
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.moveTo(0, -halfH - (isHero ? 5 : 4));
    ctx.lineTo(isHero ? 4.5 : 3.5, -halfH);
    ctx.lineTo(0, -halfH + (isHero ? 4.5 : 3.5));
    ctx.lineTo(-(isHero ? 4.5 : 3.5), -halfH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.gem;
    ctx.beginPath();
    ctx.arc(0, -halfH, isHero ? 2.0 : 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.moveTo(-3, halfH);
    ctx.lineTo(0, halfH + (isHero ? 3.5 : 2.5));
    ctx.lineTo(3, halfH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 6. True Tiên Hiệp Handwritten Calligraphy Text
  ctx.save();
  ctx.font = isHero
    ? '700 15px "Lora", serif'
    : '700 13.5px "Lora", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isReal ? pal.text : 'rgba(166, 156, 142, 0.78)';
  if (isReal) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = isHero ? 7 : 4;
  }
  ctx.fillText(text, 0, 1);
  ctx.restore();

  ctx.restore();
}

// 24 Multi-Tier Co-Op Forge Stations (Vạn Cổ Đúc Thần Đài)
interface PeerSlotConfig {
  id: number;
  xNorm: number; // Normalized to amphitheater width
  yNorm: number; // Normalized to amphitheater height
  scale: number;
  facing: 1 | -1;
  speed: number;
  phase: number;
  isReal: boolean;
  name: string;
  stance: StanceKey;
  tier: 1 | 2 | 3;
}

const DEFAULT_PEER_SLOTS: PeerSlotConfig[] = [
  // Tier 1: Foreground Stone Promenade (8 stations, closest to camera)
  { id: 0, xNorm: 255 / 1376, yNorm: 535 / 768, scale: 0.35, facing: 1, speed: 1.15, phase: 0.10, isReal: false, name: '', stance: 'Q', tier: 1 },
  { id: 1, xNorm: 350 / 1376, yNorm: 550 / 768, scale: 0.36, facing: 1, speed: 0.95, phase: 0.35, isReal: false, name: '', stance: 'W', tier: 1 },
  { id: 2, xNorm: 455 / 1376, yNorm: 560 / 768, scale: 0.38, facing: 1, speed: 1.05, phase: 0.70, isReal: false, name: '', stance: 'E', tier: 1 },
  { id: 3, xNorm: 565 / 1376, yNorm: 545 / 768, scale: 0.38, facing: 1, speed: 1.20, phase: 0.45, isReal: false, name: '', stance: 'R', tier: 1 },
  { id: 4, xNorm: 810 / 1376, yNorm: 545 / 768, scale: 0.38, facing: -1, speed: 1.00, phase: 0.55, isReal: false, name: '', stance: 'R', tier: 1 },
  { id: 5, xNorm: 920 / 1376, yNorm: 560 / 768, scale: 0.38, facing: -1, speed: 1.10, phase: 0.85, isReal: false, name: '', stance: 'E', tier: 1 },
  { id: 6, xNorm: 1025 / 1376, yNorm: 550 / 768, scale: 0.36, facing: -1, speed: 1.15, phase: 0.25, isReal: false, name: '', stance: 'W', tier: 1 },
  { id: 7, xNorm: 1120 / 1376, yNorm: 535 / 768, scale: 0.35, facing: -1, speed: 1.05, phase: 0.65, isReal: false, name: '', stance: 'Q', tier: 1 },

  // Tier 2: Midground Stepped Terraces & Colosseum Wings (12 stations)
  // Left Wing (6)
  { id: 8,  xNorm: 140 / 1376, yNorm: 475 / 768, scale: 0.26, facing: 1, speed: 1.00, phase: 0.15, isReal: false, name: '', stance: 'Q', tier: 2 },
  { id: 9,  xNorm: 225 / 1376, yNorm: 450 / 768, scale: 0.25, facing: 1, speed: 1.10, phase: 0.40, isReal: false, name: '', stance: 'W', tier: 2 },
  { id: 10, xNorm: 305 / 1376, yNorm: 425 / 768, scale: 0.24, facing: 1, speed: 0.90, phase: 0.60, isReal: false, name: '', stance: 'E', tier: 2 },
  { id: 11, xNorm: 245 / 1376, yNorm: 505 / 768, scale: 0.27, facing: 1, speed: 1.15, phase: 0.80, isReal: false, name: '', stance: 'R', tier: 2 },
  { id: 12, xNorm: 345 / 1376, yNorm: 490 / 768, scale: 0.26, facing: 1, speed: 1.05, phase: 0.30, isReal: false, name: '', stance: 'Q', tier: 2 },
  { id: 13, xNorm: 425 / 1376, yNorm: 465 / 768, scale: 0.25, facing: 1, speed: 1.25, phase: 0.50, isReal: false, name: '', stance: 'W', tier: 2 },
  // Right Wing (6)
  { id: 14, xNorm: 950 / 1376, yNorm: 465 / 768, scale: 0.25, facing: -1, speed: 1.20, phase: 0.20, isReal: false, name: '', stance: 'W', tier: 2 },
  { id: 15, xNorm: 1030 / 1376, yNorm: 490 / 768, scale: 0.26, facing: -1, speed: 1.00, phase: 0.75, isReal: false, name: '', stance: 'Q', tier: 2 },
  { id: 16, xNorm: 1130 / 1376, yNorm: 505 / 768, scale: 0.27, facing: -1, speed: 1.10, phase: 0.35, isReal: false, name: '', stance: 'R', tier: 2 },
  { id: 17, xNorm: 1070 / 1376, yNorm: 425 / 768, scale: 0.24, facing: -1, speed: 0.95, phase: 0.55, isReal: false, name: '', stance: 'E', tier: 2 },
  { id: 18, xNorm: 1150 / 1376, yNorm: 450 / 768, scale: 0.25, facing: -1, speed: 1.15, phase: 0.90, isReal: false, name: '', stance: 'W', tier: 2 },
  { id: 19, xNorm: 1235 / 1376, yNorm: 475 / 768, scale: 0.26, facing: -1, speed: 1.05, phase: 0.10, isReal: false, name: '', stance: 'Q', tier: 2 },

  // Tier 3: High Mountain Spire Platforms (4 stations in misty heights)
  { id: 20, xNorm: 110 / 1376, yNorm: 365 / 768, scale: 0.18, facing: 1, speed: 1.05, phase: 0.25, isReal: false, name: '', stance: 'Q', tier: 3 },
  { id: 21, xNorm: 205 / 1376, yNorm: 350 / 768, scale: 0.17, facing: 1, speed: 1.10, phase: 0.65, isReal: false, name: '', stance: 'W', tier: 3 },
  { id: 22, xNorm: 1170 / 1376, yNorm: 350 / 768, scale: 0.17, facing: -1, speed: 1.00, phase: 0.45, isReal: false, name: '', stance: 'W', tier: 3 },
  { id: 23, xNorm: 1265 / 1376, yNorm: 365 / 768, scale: 0.18, facing: -1, speed: 1.15, phase: 0.85, isReal: false, name: '', stance: 'Q', tier: 3 },
];

export const CommunityPanoramicForgeCanvas = forwardRef<
  CommunityPanoramicForgeCanvasHandle,
  CommunityPanoramicForgeCanvasProps
>(function CommunityPanoramicForgeCanvas(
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
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Up-to-date refs for 60 FPS animation loop (no effect recreation)
  const bossHpRef = useRef<number>(bossHp);
  const bossMaxHpRef = useRef<number>(bossMaxHp);
  const activeStanceRef = useRef<StanceKey>(activeStance);
  const gameStateRef = useRef<string>(gameState);
  const playerNameRef = useRef<string>(playerName);
  const skinSpritesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const equippedSkinIdRef = useRef<string>(equippedSkinId);
  equippedSkinIdRef.current = equippedSkinId;
  const weaponTierRef = useRef<WeaponTierKey>(weaponTier);
  weaponTierRef.current = weaponTier;

  // Preload equipped skin
  useEffect(() => {
    if (!equippedSkinId) return;
    const base = import.meta.env.BASE_URL || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    if (!skinSpritesRef.current.has(equippedSkinId)) {
      const relPath =
        CHARACTER_SKINS[equippedSkinId]?.spritesheetPath ??
        `assets/art/skins/${equippedSkinId}/spritesheet_strip.webp?v=20261105_v3`;
      const normalizedRel = relPath.startsWith('/') ? relPath.slice(1) : relPath;
      const img = new Image();
      img.src = `${cleanBase}${normalizedRel}`;
      skinSpritesRef.current.set(equippedSkinId, img);
    }
  }, [equippedSkinId]);
  const onHeroStrikeActionRef = useRef(onHeroStrikeAction);
  const onPeerAutonomousDamageRef = useRef(onPeerAutonomousDamage);

  const autoForgeGolemActiveRef = useRef<boolean>(autoForgeGolemActive);
  autoForgeGolemActiveRef.current = autoForgeGolemActive;
  const triggerAutoForgeStrikeClosureRef = useRef<((damage: number) => void) | null>(null);

  bossHpRef.current = bossHp;
  bossMaxHpRef.current = bossMaxHp;
  activeStanceRef.current = activeStance;
  gameStateRef.current = gameState;
  playerNameRef.current = playerName;
  onHeroStrikeActionRef.current = onHeroStrikeAction;
  onPeerAutonomousDamageRef.current = onPeerAutonomousDamage;

  // Imperative hooks into canvas closure
  const executeHeroStrikeClosureRef = useRef<((forceGolden?: boolean) => void) | null>(null);
  const triggerPeerWaveClosureRef = useRef<(() => void) | null>(null);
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
  const resetClosureRef = useRef<(() => void) | null>(null);
  const triggerRemotePeerStrikeClosureRef = useRef<((payload: RemotePeerStrikePayload) => void) | null>(null);
  const updateRemotePeersClosureRef = useRef<((peers: RemotePeerInfo[]) => void) | null>(null);
  const spawnTouchRippleClosureRef = useRef<((x: number, y: number) => void) | null>(null);
  const triggerThunderStormClosureRef = useRef<((count?: number, power?: number) => void) | null>(null);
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
      triggerAutoForgeStrike: (damage: number) => {
        triggerAutoForgeStrikeClosureRef.current?.(damage);
      },
      spawnCombatText: (text, subtext, color, glowColor, isGolden) => {
        spawnCombatTextClosureRef.current?.(text, subtext, color, glowColor, isGolden);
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
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      spawnTouchRippleClosureRef.current?.(x, y);
    }
    if (gameStateRef.current === 'playing' || gameStateRef.current === 'title') {
      onHeroStrikeActionRef.current?.(false);
    }
  }, []);

  const handleTouch = useCallback((e: React.TouchEvent) => {
    lastTouchTimeRef.current = performance.now();
    const touch = e.touches[0] || e.changedTouches[0];
    handleInteraction(touch?.clientX, touch?.clientY);
  }, [handleInteraction]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (performance.now() - lastTouchTimeRef.current < 450) return;
    handleInteraction(e.clientX, e.clientY);
  }, [handleInteraction]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Load fonts
    if (document.fonts) {
      document.fonts.load('700 15px "Lora"');
      document.fonts.load('700 13.5px "Lora"');
      document.fonts.load('900 29px "Saira"');
    }

    const base = import.meta.env.BASE_URL || './';
    const cleanBase = base.endsWith('/') ? base : base + '/';

    // -------------------------------------------------------------------------
    // ASSET LOADING
    // -------------------------------------------------------------------------
    interface AssetItem {
      src: string;
      img: HTMLImageElement;
      loaded: boolean;
    }

    const assets: Record<string, AssetItem> = {
      sky1: { src: `${cleanBase}assets/art/sky_states/sky_state_1_pristine.webp`, img: new Image(), loaded: false },
      sky2: { src: `${cleanBase}assets/art/sky_states/sky_state_2_incipient.webp`, img: new Image(), loaded: false },
      sky3: { src: `${cleanBase}assets/art/sky_states/sky_state_3_spreading.webp`, img: new Image(), loaded: false },
      sky4: { src: `${cleanBase}assets/art/sky_states/sky_state_4_severe.webp`, img: new Image(), loaded: false },
      sky5: { src: `${cleanBase}assets/art/sky_states/sky_state_5_cataclysm.webp`, img: new Image(), loaded: false },
      sky6: { src: `${cleanBase}assets/art/sky_states/sky_state_6_shattered.webp`, img: new Image(), loaded: false },
      moon: { src: `${cleanBase}assets/art/sky_celestial_moon.webp`, img: new Image(), loaded: false },
      aurora: { src: `${cleanBase}assets/art/sky_aurora_nebula.webp`, img: new Image(), loaded: false },
      clouds: { src: `${cleanBase}assets/art/sky_drifting_clouds.webp`, img: new Image(), loaded: false },
      mountains: { src: `${cleanBase}assets/art/bg_distant_mountains_clean.webp`, img: new Image(), loaded: false },
      pedestal: { src: `${cleanBase}assets/art/single_forger_pedestal.webp`, img: new Image(), loaded: false },
      mainAltar: { src: `${cleanBase}assets/art/altar_platform.webp`, img: new Image(), loaded: false },
      peerSheet: { src: `${cleanBase}assets/art/peer_blacksmith_strip.webp`, img: new Image(), loaded: false },
      peerShadowSheet: { src: `${cleanBase}assets/art/peer_blacksmith_shadow_strip.webp`, img: new Image(), loaded: false },
      heroSheet: { src: `${cleanBase}assets/art/hero_spritesheet_strip.webp?v=20261106_whitehair`, img: new Image(), loaded: false },
      badgeHoangKim: { src: `${cleanBase}assets/art/ui/badge_hoang_kim.webp`, img: new Image(), loaded: false },
      badgeBaoKich: { src: `${cleanBase}assets/art/ui/badge_bao_kich.webp`, img: new Image(), loaded: false },
      amphitheater: { src: `${cleanBase}assets/art/grand_amphitheater_terraces.webp`, img: new Image(), loaded: false },
      anvilFire: { src: `${cleanBase}assets/art/props/prop_anvil_fire_bagua.webp`, img: new Image(), loaded: false },
      anvilLightning: { src: `${cleanBase}assets/art/props/prop_anvil_lightning_dragon.webp`, img: new Image(), loaded: false },
      anvilMountain: { src: `${cleanBase}assets/art/props/prop_anvil_mountain_stone.webp`, img: new Image(), loaded: false },
      brazier: { src: `${cleanBase}assets/art/props/prop_furnace_bronze_brazier.webp`, img: new Image(), loaded: false },
      daoistMarker: { src: `${cleanBase}assets/art/props/prop_altar_daoist_marker.webp`, img: new Image(), loaded: false },
    };

    Object.values(assets).forEach((asset) => {
      asset.img.onload = () => {
        asset.loaded = true;
      };
      asset.img.src = asset.src;
      if (asset.img.complete) {
        asset.loaded = true;
      }
    });

    let cancelled = false;

    const cutoutBundle: {
      manifest: CutoutManifest | null;
      atlasImg: HTMLImageElement;
      atlasLoaded: boolean;
    } = {
      manifest: null,
      atlasImg: new Image(),
      atlasLoaded: false,
    };

    const forgeAtlasBundle: {
      manifest: ForgeActorsAtlasManifest | null;
      atlasImg: HTMLImageElement;
      atlasLoaded: boolean;
    } = {
      manifest: null,
      atlasImg: new Image(),
      atlasLoaded: false,
    };

    const loadCutoutBundle = async () => {
      try {
        const res = await fetch(`${cleanBase}assets/art/skins/skin_default/cutout_manifest.json`);
        if (!res.ok || cancelled) return;
        const manifest = (await res.json()) as CutoutManifest;
        if (cancelled || !manifest || !manifest.regions) return;
        cutoutBundle.manifest = manifest;
        const atlasFile = manifest.atlas || 'cutout_atlas.webp';
        cutoutBundle.atlasImg.onload = () => {
          if (!cancelled) {
            cutoutBundle.atlasLoaded = true;
          }
        };
        cutoutBundle.atlasImg.src = `${cleanBase}assets/art/skins/skin_default/${atlasFile}`;
        if (cutoutBundle.atlasImg.complete && cutoutBundle.atlasImg.naturalWidth > 0) {
          cutoutBundle.atlasLoaded = true;
        }
      } catch {
        // Fall back to spritesheet if cutout manifest fails to load
      }
    };

    const loadForgeActorsAtlas = async () => {
      try {
        const res = await fetch(`${cleanBase}assets/art/atlases/forge_actors_atlas.json`);
        if (!res.ok || cancelled) return;
        const manifest = (await res.json()) as ForgeActorsAtlasManifest;
        if (cancelled || !manifest || !manifest.frames) return;
        forgeAtlasBundle.manifest = manifest;
        forgeAtlasBundle.atlasImg.onload = () => {
          if (!cancelled) {
            forgeAtlasBundle.atlasLoaded = true;
          }
        };
        forgeAtlasBundle.atlasImg.src = `${cleanBase}assets/art/atlases/forge_actors_atlas.webp`;
        if (forgeAtlasBundle.atlasImg.complete && forgeAtlasBundle.atlasImg.naturalWidth > 0) {
          forgeAtlasBundle.atlasLoaded = true;
        }
      } catch {
        // Fall back to legacy peerSheet if atlas fails to load
      }
    };

    void loadCutoutBundle();
    void loadForgeActorsAtlas();

    let viewW = Math.max(320, container.clientWidth || window.innerWidth);
    let viewH = Math.max(320, container.clientHeight || window.innerHeight);

    const resizeCanvas = () => {
      if (!container || !canvas) return;
      viewW = Math.max(320, container.clientWidth || window.innerWidth);
      viewH = Math.max(320, container.clientHeight || window.innerHeight);
      if (canvas.width !== Math.floor(viewW) || canvas.height !== Math.floor(viewH)) {
        canvas.width = Math.floor(viewW);
        canvas.height = Math.floor(viewH);
      }
    };
    resizeCanvas();

    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(container);

    // Mouse Parallax Tracking
    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / viewW - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / viewH - 0.5) * 2;
      targetMouseX = Math.max(-1, Math.min(1, nx));
      targetMouseY = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('mousemove', handleMouseMove);

    // Stars field
    const stars: Array<{ x: number; y: number; size: number; baseAlpha: number; twinkleSpeed: number; phase: number }> = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.65,
        size: 0.8 + Math.random() * 1.8,
        baseAlpha: 0.25 + Math.random() * 0.7,
        twinkleSpeed: 0.002 + Math.random() * 0.005,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Dynamic Peer Slots (6 frontline pedestals)
    const peerSlots: PeerSlotConfig[] = DEFAULT_PEER_SLOTS.map((s) => ({ ...s }));
    const peerStrikeTimers = new Float32Array(peerSlots.length).fill(-1);

    // Remote Players Map
    const remotePeersMap = new Map<number, RemotePeerInfo>();

    // Timers & VFX
    let heroStrikeTimer = -1;
    let lastStrikeWasCrit = false;
    let simTimeSec = 0;
    let golemStrikeTimer = -1;
    let screenShake = 0;
    let flashIntensity = 0;
    let rhythmPhase = 0.72;
    let textIdCounter = 1;
    let damageBurstSlot = 0;
    let lastDamageSpawnMs = 0;

    const lightningBolts: AdvancedLightningBolt[] = [];
    const electricZaps: ElectricZapParticle[] = [];
    const shockwaves: Shockwave2D[] = [];
    const floatingTexts: FloatingCombatText2D[] = [];

    interface TouchRipple2D {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      alpha: number;
      color: string;
    }
    const touchRipples: TouchRipple2D[] = [];

    spawnTouchRippleClosureRef.current = (x: number, y: number) => {
      const currentStanceKey = activeStanceRef.current;
      const sect = STANCE_TO_SECT[currentStanceKey] || 'thunder';
      const sc = SECT_COLORS[sect] || SECT_COLORS.thunder;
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

    const sparkPool: SparkParticle2D[] = Array.from({ length: MAX_SPARK_POOL }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#FFD166',
      alpha: 1,
      age: 0,
      maxAge: 1,
      isAsh: false,
    }));
    let sparkCursor = 0;

    const spawnParticle = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      color: string,
      maxAge: number,
      isAsh: boolean
    ) => {
      const p = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARK_POOL;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.color = color;
      p.alpha = 1;
      p.age = 0;
      p.maxAge = maxAge;
      p.isAsh = isAsh;
    };

    const spawnLightningBolt = (
      targetX: number,
      targetY: number,
      color = '#00F0FF',
      power = 1.0,
      lightColor = '#38BDF8',
      hasGroundTendrils = true
    ) => {
      // Keep at most 3 concurrent bolts for buttery smooth 60 FPS
      if (lightningBolts.length >= 3) {
        lightningBolts.shift();
      }
      const bolt = createAdvancedLightningBolt(targetX, targetY, {
        viewH,
        color,
        lightColor,
        power,
        hasGroundTendrils,
      });
      lightningBolts.push(bolt);

      const newZaps = createElectricZapParticles(targetX, targetY, 10, lightColor, power);
      electricZaps.push(...newZaps);
    };

    const executeHeroStrikeVisuals = (isCrit = false) => {
      const currentStanceKey = activeStanceRef.current;
      const sect = STANCE_TO_SECT[currentStanceKey] || 'thunder';
      const sc = SECT_COLORS[sect] || SECT_COLORS.thunder;

      heroStrikeTimer = 0;
      lastStrikeWasCrit = Boolean(isCrit);
      screenShake = isCrit ? 16 : 8;
      flashIntensity = isCrit ? 1.6 : 0.95;

      const isPortrait = viewW < viewH;
      let groundY = isPortrait ? viewH * 0.65 : (viewH < 500 ? viewH * 0.81 : viewH * 0.825);
      const renderScale = isPortrait ? Math.min(0.48, Math.max(0.36, viewW / 760)) : 0.38;
      const centerX = viewW * 0.5;
      const heroFootX = centerX - 14;
      const impactX = heroFootX + 108 * renderScale;
      const impactY = groundY - 118 * renderScale;

      // 1. Primary High-Definition Multi-Pass Lightning Bolt
      spawnLightningBolt(impactX, impactY, sc.glow, isCrit ? 1.4 : 1.15, sc.light, true);

      // 2. Converging Secondary Bolt ONLY on Crit (keeps active bolts <= 2)
      if (isCrit) {
        const startX = impactX + (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 50);
        const bolt = createAdvancedLightningBolt(impactX, impactY, {
          viewH,
          color: sc.glow,
          lightColor: sc.light,
          power: 1.1,
          startX,
          branchCount: 2,
          hasGroundTendrils: false,
        });
        lightningBolts.push(bolt);
      }

      // 3. Multi-tier shockwave
      shockwaves.push({
        x: impactX,
        y: impactY,
        radius: 12,
        maxRadius: isCrit ? 95 : 75,
        alpha: 1.0,
        color: sc.light,
      });

      // 4. Electric Zap Streak Particles (capped to 10 max)
      const zapCount = isCrit ? 10 : 6;
      const newZaps = createElectricZapParticles(impactX, impactY, zapCount, sc.spark, isCrit ? 1.3 : 1.0);
      electricZaps.push(...newZaps);

      // 5. Molten Sparks
      const sparkCount = isCrit ? 44 : 24;
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.PI * 1.5 + (Math.random() - 0.5) * 1.8;
        const spd = 120 + Math.random() * 260;
        spawnParticle(
          impactX,
          impactY,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          2.2 + Math.random() * 2.6,
          Math.random() < 0.35 ? '#FFFFFF' : sc.light,
          0.45 + Math.random() * 0.45,
          false
        );
      }
    };

    const spawnCombatNumberInternal = (
      damage: number,
      grade: 'NORMAL' | 'GREAT' | 'PERFECT' | 'GLANCING',
      multiplier: number,
      isCrit: boolean,
      isGolden: boolean,
      _stanceKey: StanceKey
    ) => {
      const heroX = viewW * 0.5;
      const isPortrait = viewW < viewH;
      const groundY = isPortrait ? viewH * 0.65 : (viewH < 500 ? viewH * 0.81 : viewH * 0.825);

      const isGlance = grade === 'GLANCING';
      const color = isGlance ? '#da5f4b' : isCrit ? '#e8bd76' : '#f6f0e4';
      const glowColor = isGlance ? '#b84231' : isCrit ? '#c8a25a' : 'rgba(236, 229, 216, 0.35)';
      const scale = isCrit ? 1.24 : isGlance ? 0.92 : 1.02;

      let badgeText: string | undefined = undefined;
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

      let spawnX = heroX + side * (46 + laneTier * 36) + jitterX;
      let spawnY = groundY - (34 + damageBurstSlot * 24) + jitterY;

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

    const spawnCombatTextInternal = (
      text: string,
      subtext: string,
      color: string,
      glowColor: string,
      isGolden: boolean
    ) => {
      const heroX = viewW * 0.5;

      // Skill & Milestone Banners float in the sky/boss area (upper 28%), well above hero avatar
      const bannerY = Math.max(80, viewH * 0.28);
      floatingTexts.push({
        id: textIdCounter++,
        kind: 'skill',
        valueText: text,
        badgeText: subtext,
        x: heroX,
        y: bannerY,
        vx: 0,
        vy: -18,
        color,
        glowColor,
        ageSec: 0,
        durationSec: 1.8,
        scale: isGolden ? 1.15 : 1.0,
      });
    };

    const resetSimulation = () => {
      heroStrikeTimer = -1;
      lastStrikeWasCrit = false;
      golemStrikeTimer = -1;
      screenShake = 0;
      flashIntensity = 0;
      lightningBolts.length = 0;
      electricZaps.length = 0;
      shockwaves.length = 0;
      floatingTexts.length = 0;
      for (const p of sparkPool) p.active = false;
    };

    triggerAutoForgeStrikeClosureRef.current = (damage: number) => {
      golemStrikeTimer = 0;
      const isPortrait = viewW < viewH;
      const groundY = isPortrait ? viewH * 0.65 : (viewH < 500 ? viewH * 0.81 : viewH * 0.825);
      const centerX = viewW * 0.5;
      const impactX = centerX + 38 - currentMouseX * 24;
      const impactY = groundY - 4 - currentMouseY * 18;

      shockwaves.push({
        x: impactX,
        y: impactY,
        radius: 8,
        maxRadius: 48,
        alpha: 0.75,
        color: '#38BDF8',
      });

      for (let i = 0; i < 12; i++) {
        const ang = Math.PI * 1.5 + (Math.random() - 0.5) * 1.7;
        const spd = 75 + Math.random() * 145;
        spawnParticle(
          impactX,
          impactY,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          1.6 + Math.random() * 1.8,
          Math.random() < 0.45 ? '#38BDF8' : '#FBBF24',
          0.32 + Math.random() * 0.25,
          false
        );
      }

      if (damage > 0 && floatingTexts.length < 22) {
        floatingTexts.push({
          id: textIdCounter++,
          kind: 'damage',
          valueText: `-${Math.round(damage)}`,
          badgeText: 'KHÔI LỖI',
          isGolden: false,
          isCrit: false,
          x: impactX + (Math.random() - 0.5) * 18,
          y: impactY - 18,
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

    triggerThunderStormClosureRef.current = (count = 4, power = 1.6) => {
      const isPortrait = viewW < viewH;
      const groundY = isPortrait ? viewH * 0.65 : (viewH < 500 ? viewH * 0.81 : viewH * 0.825);
      const renderScale = isPortrait ? Math.min(0.48, Math.max(0.36, viewW / 760)) : 0.38;
      const centerX = viewW * 0.5;
      const heroFootX = centerX - 14;
      const impactX = heroFootX + 108 * renderScale;
      const impactY = groundY - 118 * renderScale;

      screenShake = 16;
      flashIntensity = 1.8;

      const actualCount = Math.min(4, count);
      for (let i = 0; i < actualCount; i++) {
        setTimeout(() => {
          if (lightningBolts.length >= 3) lightningBolts.shift();
          const offsetX = (Math.random() - 0.5) * 40;
          const startX = impactX + (Math.random() - 0.5) * 160;
          const bolt = createAdvancedLightningBolt(impactX + offsetX, impactY, {
            viewH,
            color: '#00F0FF',
            lightColor: '#38BDF8',
            power: power * 0.9,
            startX,
            branchCount: 2,
          });
          lightningBolts.push(bolt);

          const zaps = createElectricZapParticles(impactX + offsetX, impactY, 8, '#E0FFFF', 1.0);
          electricZaps.push(...zaps);
        }, i * 75);
      }
    };

    executeHeroStrikeClosureRef.current = (forceGolden?: boolean) => {
      executeHeroStrikeVisuals(forceGolden);
    };

    triggerPeerWaveClosureRef.current = () => {
      const isPortrait = viewW < viewH;
      const amphiW = Math.max(viewW * 1.05, viewH * (1376 / 768) * (isPortrait ? 1.3 : 1.05));
      const amphiH = amphiW * (768 / 1376);
      const amphiX = (viewW - amphiW) * 0.5 - currentMouseX * 24;
      const amphiY = isPortrait ? viewH * 0.65 - amphiH * (375 / 768) - currentMouseY * 8 : viewH * 0.28 - currentMouseY * 10;

      peerSlots.forEach((slot, idx) => {
        if (!slot.isReal) return; // Only real connected peers
        peerStrikeTimers[idx] = 0;
        const px = amphiX + slot.xNorm * amphiW;
        const py = amphiY + slot.yNorm * amphiH;
        const sect = STANCE_TO_SECT[slot.stance] || 'thunder';
        spawnLightningBolt(px, py - 8, SECT_COLORS[sect].glow, 0.9);
      });
      screenShake = 10;
      flashIntensity = 0.9;
    };

    spawnCombatNumberClosureRef.current = (damage, grade, multiplier, isCrit, isGolden, stanceKey) => {
      spawnCombatNumberInternal(damage, grade, multiplier, isCrit, isGolden, stanceKey);
    };
    spawnCombatTextClosureRef.current = (text, subtext, color, glowColor, isGolden) => {
      spawnCombatTextInternal(text, subtext, color, glowColor, isGolden);
    };

    resetClosureRef.current = () => {
      resetSimulation();
    };

    updateRemotePeersClosureRef.current = (peers: RemotePeerInfo[]) => {
      remotePeersMap.clear();
      for (const p of peers) {
        remotePeersMap.set(p.slotIndex, p);
      }

      // Sync slot configs with real remote peers
      peerSlots.forEach((slot, idx) => {
        const rp = remotePeersMap.get(idx);
        if (rp) {
          slot.isReal = true;
          slot.name = `★ ${rp.name}`;
          slot.stance = rp.stance;
        } else {
          // Keep default empty bot slot
          slot.isReal = false;
          slot.name = '';
          slot.stance = DEFAULT_PEER_SLOTS[idx].stance;
        }
      });
    };

    triggerRemotePeerStrikeClosureRef.current = (payload: RemotePeerStrikePayload) => {
      const slotIdx = payload.slotIndex;
      if (slotIdx >= 0 && slotIdx < peerSlots.length) {
        peerStrikeTimers[slotIdx] = 0;
        const slot = peerSlots[slotIdx];
        const isPortrait = viewW < viewH;
        const amphiW = Math.max(viewW * 1.05, viewH * (1376 / 768) * (isPortrait ? 1.3 : 1.05));
        const amphiH = amphiW * (768 / 1376);
        const amphiX = (viewW - amphiW) * 0.5 - currentMouseX * 24;
        const amphiY = isPortrait ? viewH * 0.65 - amphiH * (375 / 768) - currentMouseY * 8 : viewH * 0.28 - currentMouseY * 10;
        const px = amphiX + slot.xNorm * amphiW;
        const py = amphiY + slot.yNorm * amphiH;
        const sect = STANCE_TO_SECT[payload.stance] || 'thunder';
        const sc = SECT_COLORS[sect] || SECT_COLORS.thunder;

        spawnLightningBolt(px + (slot.facing === 1 ? 14 : -14), py - 8, sc.glow, 0.95);

        for (let i = 0; i < 8; i++) {
          const ang = Math.PI * 1.5 + (Math.random() - 0.5) * 1.6;
          const spd = 80 + Math.random() * 160;
          spawnParticle(
            px + (slot.facing === 1 ? 14 : -14),
            py - 8,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            1.8,
            sc.spark,
            0.4,
            false
          );
        }
      }
    };

    // Debug API
    const debugApi = {
      strike: (forceGolden = true) => executeHeroStrikeVisuals(forceGolden),
      triggerPeerWave: () => triggerPeerWaveClosureRef.current?.(),
      reset: () => resetSimulation(),
      getStats: () => ({
        rendererType: 'HTML5_CANVAS_2D_PANORAMA',
        skyRatio: PANORAMA_SKY_RATIO,
        gameState: gameStateRef.current,
        activeStance: activeStanceRef.current,
        peerCount: peerSlots.length,
        floatingTextsCount: floatingTexts.length,
      }),
    };
    (window as unknown as Record<string, unknown>).__celestialForge = debugApi;

    // -------------------------------------------------------------------------
    // MAIN RENDER LOOP (60 FPS)
    // -------------------------------------------------------------------------
    let animFrameId = 0;
    let lastPerfTime = performance.now();

    const render = (now: number) => {
      try {
        const dt = Math.min((now - lastPerfTime) / 1000, 0.05);
        lastPerfTime = now;

        const isPaused = gameStateRef.current === 'paused';
        if (!isPaused) {
          simTimeSec += dt;
          // Smooth mouse parallax lerp
          currentMouseX += (targetMouseX - currentMouseX) * 0.05;
          currentMouseY += (targetMouseY - currentMouseY) * 0.05;

          // Screen shake decay
          if (screenShake > 0) {
            screenShake = Math.max(0, screenShake - 26 * dt);
          }
          if (flashIntensity > 0) {
            flashIntensity = Math.max(0, flashIntensity - 3.4 * dt);
          }

          // Rhythm phase (100 BPM)
          rhythmPhase = (rhythmPhase + dt * (100 / 60)) % 1.0;

          // Hero strike timer
          if (heroStrikeTimer >= 0) {
            heroStrikeTimer += dt;
            if (heroStrikeTimer > HERO_STRIKE_TOTAL_SEC) {
              heroStrikeTimer = -1;
              lastStrikeWasCrit = false;
            }
          }

          // Auto-Forge Golem strike timer
          if (golemStrikeTimer >= 0) {
            golemStrikeTimer += dt;
            if (golemStrikeTimer > 0.35) {
              golemStrikeTimer = -1;
            }
          }

          // Peer strike timers
          for (let i = 0; i < peerStrikeTimers.length; i++) {
            if (peerStrikeTimers[i] >= 0) {
              peerStrikeTimers[i] += dt;
              if (peerStrikeTimers[i] > HERO_STRIKE_TOTAL_SEC) {
                peerStrikeTimers[i] = -1;
              }
            }
          }

          // Autonomous peer strikes for bots [REMOVED: Zero bot computation, no lag]

          // Lightning bolts decay
          for (let i = lightningBolts.length - 1; i >= 0; i--) {
            const bolt = lightningBolts[i];
            bolt.age += dt;
            bolt.alpha -= bolt.decay * dt;
            if (bolt.alpha <= 0) {
              lightningBolts.splice(i, 1);
            }
          }

          // Shockwaves decay
          for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.radius += 140 * dt;
            sw.alpha -= 1.9 * dt;
            if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
              shockwaves.splice(i, 1);
            }
          }

          // Sparks physics
          const groundBounceY = viewH * 0.835;
          for (let i = 0; i < MAX_SPARK_POOL; i++) {
            const p = sparkPool[i];
            if (!p.active) continue;
            p.age += dt;
            if (p.age >= p.maxAge) {
              p.active = false;
              continue;
            }
            p.vy += 620 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y >= groundBounceY && p.vy > 0) {
              p.y = groundBounceY;
              p.vy = -p.vy * 0.38;
              p.vx *= 0.75;
            }
            p.alpha = 1 - p.age / p.maxAge;
          }

          // Floating combat texts with dynamic fountain physics
          for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const ft = floatingTexts[i];
            ft.ageSec += dt;
            ft.x += ft.vx * dt;
            ft.y += ft.vy * dt;
            if (ft.kind === 'damage') {
              ft.vy += 320 * dt; // gravity arc
              ft.vx *= 0.96;     // air friction
            } else {
              ft.vy *= 0.94;
            }
            if (ft.ageSec >= ft.durationSec) {
              floatingTexts.splice(i, 1);
            }
          }
        }

        // =====================================================================
        // CANVAS DRAWING PIPELINE
        // =====================================================================
        ctx.clearRect(0, 0, viewW, viewH);
        ctx.save();

        // Screen Shake
        if (screenShake > 0) {
          const sx = (Math.random() - 0.5) * screenShake;
          const sy = (Math.random() - 0.5) * screenShake;
          ctx.translate(sx, sy);
        }

        const isPortrait = viewW < viewH;
        let groundY = isPortrait ? viewH * 0.65 : (viewH < 500 ? viewH * 0.81 : viewH * 0.825);
        const renderScale = isPortrait ? Math.min(0.48, Math.max(0.36, viewW / 760)) : 0.38;
        const centerX = viewW * 0.5;

        // Determine current Sky State (1 to 6) from bossHp
        const hpFrac = Math.max(0, Math.min(1, bossHpRef.current / (bossMaxHpRef.current || 1)));
        const crackPct = 1 - hpFrac;
        let skyState = 1;
        if (crackPct >= 0.95 || bossHpRef.current <= 0) skyState = 6;
        else if (crackPct >= 0.75) skyState = 5;
        else if (crackPct >= 0.55) skyState = 4;
        else if (crackPct >= 0.35) skyState = 3;
        else if (crackPct >= 0.15) skyState = 2;
        else skyState = 1;

        // ---------------------------------------------------------------------
        // LAYER 0: CELESTIAL BACKGROUND GRADIENT
        // ---------------------------------------------------------------------
        const gradSky = ctx.createLinearGradient(0, 0, 0, viewH);
        if (skyState === 1 || skyState === 2) {
          gradSky.addColorStop(0, '#020409');
          gradSky.addColorStop(0.42, '#060B18');
          gradSky.addColorStop(0.75, '#0A1224');
          gradSky.addColorStop(1, '#020408');
        } else if (skyState === 3) {
          gradSky.addColorStop(0, '#07030F');
          gradSky.addColorStop(0.42, '#150B28');
          gradSky.addColorStop(0.75, '#1E1236');
          gradSky.addColorStop(1, '#07040C');
        } else if (skyState === 4) {
          gradSky.addColorStop(0, '#120404');
          gradSky.addColorStop(0.40, '#220808');
          gradSky.addColorStop(0.75, '#2F0E0E');
          gradSky.addColorStop(1, '#080202');
        } else if (skyState === 5) {
          gradSky.addColorStop(0, '#1C0404');
          gradSky.addColorStop(0.38, '#3A0808');
          gradSky.addColorStop(0.75, '#481010');
          gradSky.addColorStop(1, '#100303');
        } else {
          gradSky.addColorStop(0, '#260804');
          gradSky.addColorStop(0.35, '#4D1204');
          gradSky.addColorStop(0.70, '#5C1808');
          gradSky.addColorStop(1, '#150502');
        }
        ctx.fillStyle = gradSky;
        ctx.fillRect(0, 0, viewW, viewH);

        // Twinkling Celestial Stars
        stars.forEach((s) => {
          const a = s.baseAlpha + Math.sin(now * s.twinkleSpeed + s.phase) * 0.25;
          ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0, Math.min(1, a))})`;
          ctx.beginPath();
          ctx.arc(s.x * viewW, s.y * viewH, s.size, 0, Math.PI * 2);
          ctx.fill();
        });

        // ---------------------------------------------------------------------
        // LAYER 1: CELESTIAL JADE MOON
        // ---------------------------------------------------------------------
        if (assets.moon.loaded) {
          const mImg = assets.moon.img;
          const moonSize = Math.min(220, viewW * 0.20);
          const moonX = viewW * 0.74 - currentMouseX * 10;
          const moonY = viewH * 0.07 - currentMouseY * 5;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = skyState >= 5 ? 0.35 : 0.95;
          ctx.drawImage(mImg, moonX - moonSize * 7 / 18, moonY, moonSize * 16 / 9, moonSize);
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 2: AURORA NEBULA
        // ---------------------------------------------------------------------
        if (assets.aurora.loaded) {
          const aImg = assets.aurora.img;
          const aW = viewW * 1.05;
          const aH = aW * (aImg.height / aImg.width);
          const aX = (viewW - aW) * 0.5 - currentMouseX * 14;
          const aY = viewH * 0.04 - currentMouseY * 6;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.55 + Math.sin(now * 0.002) * 0.15 + flashIntensity * 0.3;
          ctx.drawImage(aImg, aX, aY, aW, aH);
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 3: 6 SKY STATES (MÁI VÒM THIÊN GIỚI NỨT VỠ -> TAN BIẾN)
        // ---------------------------------------------------------------------
        const skyKey = `sky${skyState}`;
        const activeSkyAsset = assets[skyKey];
        if (activeSkyAsset && activeSkyAsset.loaded) {
          const sImg = activeSkyAsset.img;
          const pX = currentMouseX * 18;
          const pY = currentMouseY * 7;
          const sW = Math.max(viewW * 0.95, viewH * 1.05);
          const sH = sW * (sImg.height / sImg.width);
          const sX = (viewW - sW) * 0.5 - pX;
          const sY = viewH * (isPortrait ? 0.13 : 0.02) - pY;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const pulse = 0.85 + Math.sin(now * 0.005) * 0.15;
          ctx.globalAlpha = Math.min(1, pulse + flashIntensity * 0.4) * (skyState === 1 ? 0.30 : 0.78);
          ctx.drawImage(sImg, 320, 180, 1280, 720, sX, sY, sW, sH);
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 4: DRIFTING INKY CLOUDS
        // ---------------------------------------------------------------------
        if (assets.clouds.loaded) {
          const clImg = assets.clouds.img;
          const clW = viewW * 1.15;
          const clH = clW * (clImg.height / clImg.width);
          const clX = (viewW - clW) * 0.5 - currentMouseX * 20;
          const clY = viewH * 0.28 - currentMouseY * 6;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.22;
          ctx.drawImage(clImg, clX, clY, clW, clH);
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 5: 2.5D GRAND BASALT AMPHITHEATER (VẠN CỔ ĐÚC THẦN ĐÀI)
        // ---------------------------------------------------------------------
        const amphiW = Math.max(viewW * 1.05, viewH * (1376 / 768) * (isPortrait ? 1.3 : 1.05));
        const amphiH = amphiW * (768 / 1376);
        const amphiX = (viewW - amphiW) * 0.5 - currentMouseX * 24;
        const amphiY = isPortrait ? viewH * 0.65 - amphiH * (375 / 768) - currentMouseY * 8 : viewH * 0.28 - currentMouseY * 10;

        if (assets.amphitheater.loaded) {
          const amImg = assets.amphitheater.img;
          ctx.save();
          // The painted landing sits below the logical foot anchor of the sprite rig.
          ctx.drawImage(amImg, amphiX, amphiY - 0.145 * amphiH, amphiW, amphiH);

          // Ethereal Qi mist & Magma fissure atmospheric pulse
          const fissurePulse = 0.65 + Math.sin(now * 0.003) * 0.35 + flashIntensity * 0.4;
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = Math.min(0.38, fissurePulse * 0.30);
          const magmaGrad = ctx.createRadialGradient(
            viewW * 0.5 - currentMouseX * 24, amphiY + amphiH * 0.72, 40,
            viewW * 0.5 - currentMouseX * 24, amphiY + amphiH * 0.72, viewW * 0.55
          );
          magmaGrad.addColorStop(0, 'rgba(255, 120, 20, 0.40)');
          magmaGrad.addColorStop(0.5, 'rgba(0, 240, 255, 0.18)');
          magmaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = magmaGrad;
          ctx.fillRect(0, amphiY + amphiH * 0.40, viewW, amphiH * 0.60);
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 6: DECORATIVE BRONZE BRAZIERS (CENTRAL STAIR FLANKS)
        // ---------------------------------------------------------------------
        if (assets.brazier.loaded) {
          const bImg = assets.brazier.img;
          const brazierStations = [
            { xNorm: 525 / 1376, yNorm: 515 / 768, scale: 0.32 },
            { xNorm: 850 / 1376, yNorm: 515 / 768, scale: 0.32 },
          ];
          brazierStations.forEach((bz) => {
            const bx = amphiX + bz.xNorm * amphiW;
            const by = amphiY + bz.yNorm * amphiH;
            const bw = 138 * bz.scale;
            const bh = bw * (bImg.height / bImg.width);

            // Brazier shadow
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.filter = 'blur(6px)';
            ctx.beginPath();
            ctx.ellipse(bx, by + 2, bw * 0.45, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Brazier sprite
            ctx.save();
            ctx.drawImage(bImg, bx - bw * 0.5, by - bh, bw, bh);

            // Flickering eternal forge flame glow
            const flamePulse = 0.5 + Math.sin(now * 0.007 + bx) * 0.3;
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = flamePulse * 0.55;
            ctx.fillStyle = '#FF7700';
            ctx.filter = 'blur(8px)';
            ctx.beginPath();
            ctx.arc(bx, by - bh * 0.72, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
        }

        // ---------------------------------------------------------------------
        // HELPER: DRAW PEER FORGE STATION (PEDESTAL + ANVIL + BLACKSMITH + PLAQUE)
        // ---------------------------------------------------------------------
        const activeSect = STANCE_TO_SECT[activeStanceRef.current] || 'thunder';
        const activeSectColor = SECT_COLORS[activeSect] || SECT_COLORS.thunder;

        const drawPeerStation = (slot: PeerSlotConfig) => {
          if (!slot.isReal) return; // Only render when real human peer is present (no bots)
          const px = amphiX + slot.xNorm * amphiW;
          const py = amphiY + slot.yNorm * amphiH;

          // 1. Pedestal
          if (assets.pedestal.loaded) {
            const pedImg = assets.pedestal.img;
            const pedW = 145 * (slot.scale / 0.35);
            const pedH = pedW * (pedImg.height / pedImg.width);

            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.filter = 'blur(8px)';
            ctx.beginPath();
            ctx.ellipse(px, py + pedH * 0.32, pedW * 0.45, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.drawImage(pedImg, px - pedW * 0.5, py - pedH * 0.28, pedW, pedH);

            // Sect Rune Glow
            const sect = STANCE_TO_SECT[slot.stance] || 'thunder';
            const sc = SECT_COLORS[sect] || SECT_COLORS.thunder;
            ctx.globalAlpha = 0.45 + Math.sin(now * 0.004 + slot.id) * 0.15;
            ctx.filter = 'blur(10px)';
            ctx.fillStyle = sc.glow;
            ctx.beginPath();
            ctx.ellipse(px, py - 3, pedW * 0.3, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 2. Peer Blacksmith Sprite (Animated 6-frame, Atlas first with legacy fallback)
          const cycleTime = 1.05 / slot.speed;
          const cycleSec = (now * 0.001 + slot.phase * 10) % cycleTime;
          const progress = cycleSec / cycleTime;

          let pFrame = 0;
          if (progress < 0.20) pFrame = 0;
          else if (progress < 0.42) pFrame = 1;
          else if (progress < 0.60) pFrame = 2;
          else if (progress < 0.78) pFrame = 3;
          else if (progress < 0.90) pFrame = 4;
          else pFrame = 5;

          const peerAtlasFrame =
            forgeAtlasBundle.manifest &&
            forgeAtlasBundle.atlasLoaded &&
            forgeAtlasBundle.atlasImg.naturalWidth > 0
              ? getAtlasFrame(forgeAtlasBundle.manifest, getPeerFrameKey(pFrame))
              : null;

          if (peerAtlasFrame) {
            const pw = peerAtlasFrame.w * slot.scale;
            const ph = peerAtlasFrame.h * slot.scale;

            ctx.save();
            ctx.translate(px, py);
            if (slot.facing === -1) {
              ctx.scale(-1, 1);
            }
            ctx.drawImage(
              forgeAtlasBundle.atlasImg,
              peerAtlasFrame.x,
              peerAtlasFrame.y,
              peerAtlasFrame.w,
              peerAtlasFrame.h,
              -pw * peerAtlasFrame.pivotX,
              -ph * peerAtlasFrame.pivotY + 12,
              pw,
              ph
            );
            ctx.restore();
          } else if (assets.peerSheet.loaded) {
            const sheetColor = assets.peerSheet.img;
            const PEER_FW = 458;
            const PEER_FH = 384;
            const pw = PEER_FW * slot.scale;
            const ph = PEER_FH * slot.scale;

            ctx.save();
            ctx.translate(px, py);
            if (slot.facing === -1) {
              ctx.scale(-1, 1);
            }
            const sx = pFrame * PEER_FW;
            ctx.drawImage(sheetColor, sx, 0, PEER_FW, PEER_FH, -pw * 0.42, -ph + 12, pw, ph);
            ctx.restore();
          }

          // 3. Custom Sect Anvil Prop
          const anvilAsset =
            slot.stance === 'W'
              ? assets.anvilFire
              : slot.stance === 'E'
              ? assets.anvilMountain
              : assets.anvilLightning;

          if (anvilAsset && anvilAsset.loaded) {
            const aImg = anvilAsset.img;
            const anW = 42 * (slot.scale / 0.35);
            const anH = anW * (aImg.height / aImg.width);
            const anX = px + (slot.facing === 1 ? 8 : -8) - anW * 0.5;
            const anY = py - anH + 4;

            ctx.save();
            ctx.drawImage(aImg, anX, anY, anW, anH);
            ctx.restore();
          }

          // 4. Tiên Hiệp Plaque Nameplate (Charm / Caveat Calligraphy)
          if (slot.name && slot.name.trim()) {
            const ph = 384 * slot.scale;
            const nameY = py - ph + 4;
            drawXianxiaPlaque(ctx, px, nameY, slot.name, slot.stance, false, true);
          }
        };

        // ---------------------------------------------------------------------
        // LAYER 7: TIER 3 HIGH MOUNTAIN SPIRE STATIONS (BACKGROUND PEERS)
        // ---------------------------------------------------------------------
        peerSlots.filter((s) => s.tier === 3).forEach(drawPeerStation);

        // ---------------------------------------------------------------------
        // LAYER 8: TIER 2 MIDGROUND TERRACE STATIONS (COLOSSEUM WINGS)
        // ---------------------------------------------------------------------
        peerSlots.filter((s) => s.tier === 2).forEach(drawPeerStation);

        // ---------------------------------------------------------------------
        // LAYER 9: CENTRAL ALTAR PLATFORM (MAIN HERO DAIS)
        // ---------------------------------------------------------------------
        const daisTopY = amphiY + amphiH * (375 / 768);
        const aW = isPortrait ? Math.min(270, viewW * 0.58) : Math.min(300, viewW * 0.22);
        const altarAspect =
          assets.mainAltar.loaded && assets.mainAltar.img.naturalWidth > 0
            ? assets.mainAltar.img.naturalHeight / assets.mainAltar.img.naturalWidth
            : 0.5;
        const aH = aW * altarAspect;
        const aX = centerX - aW * 0.5 - currentMouseX * 24;
        const aY = daisTopY - aH * 0.65;
        groundY = aY + aH * 0.58;

        if (assets.mainAltar.loaded && Number.isFinite(groundY)) {
          const aImg = assets.mainAltar.img;

          // Shadow
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
          ctx.filter = 'blur(16px)';
          ctx.beginPath();
          ctx.ellipse(centerX - currentMouseX * 24, groundY + aH * 0.15, aW * 0.45, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Altar Image
          ctx.save();
          ctx.drawImage(aImg, aX, aY, aW, aH);

          // Central Rune Pool
          const runeColor = activeSectColor.glow;
          const runePulse = 0.35 + Math.sin(now * 0.003) * 0.15 + flashIntensity * 0.45;
          ctx.globalAlpha = runePulse;
          ctx.filter = 'blur(12px)';
          ctx.fillStyle = runeColor;
          ctx.beginPath();
          ctx.ellipse(centerX - currentMouseX * 24, groundY - 2, aW * 0.26, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 10: TIER 1 FOREGROUND PROMENADE STATIONS (FLANKING HERO)
        // ---------------------------------------------------------------------
        peerSlots.filter((s) => s.tier === 1).forEach(drawPeerStation);

        // ---------------------------------------------------------------------
        // LAYER 11: MAIN HERO (BALANCED 0.38 SCALE, EQUAL PROMINENCE)
        // ---------------------------------------------------------------------
        const currentSkinId = equippedSkinIdRef.current || 'skin_default';
        const canUseCutout =
          currentSkinId === 'skin_default' &&
          cutoutBundle.manifest !== null &&
          cutoutBundle.atlasLoaded &&
          cutoutBundle.atlasImg.naturalWidth > 0;

        if ((canUseCutout || assets.heroSheet.loaded) && Number.isFinite(groundY)) {
          const stageFootY = groundY - currentMouseY * 18;
          const heroFootX = centerX - 14 - currentMouseX * 24;

          if (!canUseCutout) {
            // Hero Shadow (legacy spritesheet path)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.filter = 'blur(6px)';
            ctx.beginPath();
            ctx.ellipse(heroFootX - 16, stageFootY + 2, 26, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(heroFootX + 32, stageFootY + 3, 30, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Forge Aura Glow (Restrained warm antique-gold ground glow)
          ctx.save();
          const auraGrad = ctx.createRadialGradient(
            heroFootX + 8, stageFootY, 8,
            heroFootX + 8, stageFootY, 70
          );
          auraGrad.addColorStop(0, 'rgba(200, 162, 90, 0.24)');
          auraGrad.addColorStop(0.5, 'rgba(200, 162, 90, 0.08)');
          auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.ellipse(heroFootX + 8, stageFootY, 72, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (canUseCutout && cutoutBundle.manifest) {
            const pose = computeModularHeroPose({
              timeSec: simTimeSec,
              strikeTimerSec: heroStrikeTimer,
              strikeDurationSec: HERO_STRIKE_TOTAL_SEC,
              isCrit: lastStrikeWasCrit,
              stance: activeStanceRef.current,
            });
            drawModularHeroCutout(
              ctx,
              cutoutBundle.manifest,
              cutoutBundle.atlasImg,
              heroFootX,
              stageFootY,
              renderScale,
              weaponTierRef.current,
              pose,
              activeSectColor.light
            );
          } else {
            const customSkinImg = skinSpritesRef.current.get(currentSkinId);
            const sheet = (customSkinImg && customSkinImg.complete && customSkinImg.naturalWidth > 0)
              ? customSkinImg
              : assets.heroSheet.img;

            const FRAME_W = 360;
            const FRAME_H = 480;
            const dw = FRAME_W * renderScale;
            const dh = FRAME_H * renderScale;
            const baseLineY = 440 * renderScale;

            // Action frame mapping
            let heroFrameIdx = 0;
            if (heroStrikeTimer >= 0) {
              const p = Math.min(1, heroStrikeTimer / HERO_STRIKE_TOTAL_SEC);
              if (p < 0.18) heroFrameIdx = 1;
              else if (p < 0.38) heroFrameIdx = 2;
              else if (p < 0.62) heroFrameIdx = 3;
              else if (p < 0.82) heroFrameIdx = 4;
              else heroFrameIdx = 5;
            }

            const sx = heroFrameIdx * FRAME_W;
            const sy = 0;
            const spriteLeft = heroFootX - dw * 0.46;
            const spriteTop = stageFootY - baseLineY;

            // Hero Sprite (restrained warm antique-gold highlight pulse on impact frame, preserving detail)
            ctx.save();
            if (heroFrameIdx === 3) {
              ctx.shadowColor = 'rgba(224, 193, 132, 0.26)';
              ctx.shadowBlur = 10;
            }
            ctx.drawImage(sheet, sx, sy, FRAME_W, FRAME_H, spriteLeft, spriteTop, dw, dh);
            ctx.restore();
          }

          const anvil = activeStanceRef.current === 'W' ? assets.anvilFire :
            activeStanceRef.current === 'E' ? assets.anvilMountain : assets.anvilLightning;
          if (anvil.loaded && anvil.img.naturalWidth) {
            const width = renderScale * 146;
            const height = width * anvil.img.naturalHeight / anvil.img.naturalWidth;
            ctx.drawImage(anvil.img, heroFootX + 108 * renderScale - width / 2, stageFootY + 6 - height, width, height);
          }

          // Balanced Overhead Plaque (Charm / Caveat Calligraphy)
          const stanceMeta = HERO_STANCE_PALETTES[activeStanceRef.current] || HERO_STANCE_PALETTES.Q;
          const heroName = playerNameRef.current.trim() || 'Thợ Rèn Chính';
          const labelText = `${heroName} · [${stanceMeta.nameVn}]`;
          const tagY = stageFootY - 168;
          drawXianxiaPlaque(ctx, centerX - currentMouseX * 24, tagY, labelText, activeStanceRef.current, true, true);
        }

        // ---------------------------------------------------------------------
        // LAYER 11B: ETHEREAL KHÔI LỖI THỢ RÈN (LV.15 AUTO-FORGE CONSTRUCT)
        // ---------------------------------------------------------------------
        if (autoForgeGolemActiveRef.current) {
          const golemX = centerX + 58 - currentMouseX * 24;
          const hoverY = Math.sin(now * 0.005) * 4;
          const golemY = groundY - 46 - currentMouseY * 18 + hoverY;
          const strikeProgress = golemStrikeTimer >= 0 ? Math.min(1, golemStrikeTimer / 0.35) : -1;
          const swingAngle = strikeProgress >= 0
            ? (strikeProgress < 0.35 ? -0.55 + (strikeProgress / 0.35) * 1.1 : 0.55 * (1 - (strikeProgress - 0.35) / 0.65))
            : -0.22 + Math.sin(now * 0.003) * 0.08;

          ctx.save();
          ctx.translate(golemX, golemY);

          // Arcane Cyan Rune Halo
          const haloGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
          haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
          haloGrad.addColorStop(0.6, 'rgba(245, 158, 11, 0.25)');
          haloGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();

          // Orbiting Rune Ring
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 15, (now * 0.002) % (Math.PI * 2), ((now * 0.002) % (Math.PI * 2)) + Math.PI * 1.4);
          ctx.stroke();

          // Floating Rune Core
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(7, 0);
          ctx.lineTo(0, 10);
          ctx.lineTo(-7, 0);
          ctx.closePath();
          ctx.fill();

          // Spectral Hammer Arm swinging left toward anvil
          ctx.rotate(swingAngle);
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.lineTo(-15, -14);
          ctx.stroke();

          ctx.fillStyle = '#E0F2FE';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.rect(-23, -21, 14, 9);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 12: DYNAMIC ADVANCED LIGHTNING BOLTS & ELECTRIC ZAPS
        // ---------------------------------------------------------------------
        // Atmospheric Sky Lightning Flash (Illuminates sky, moon & clouds)
        if (lightningBolts.length > 0 && flashIntensity > 0.05) {
          const mainBolt = lightningBolts[lightningBolts.length - 1];
          drawSkyLightningFlash(ctx, viewW, viewH, mainBolt.color, flashIntensity);
        }

        // Multi-Pass Shader Lightning Rendering (Additive Blending, Zero shadowBlur)
        for (let i = 0; i < lightningBolts.length; i++) {
          drawAdvancedLightningBolt(ctx, lightningBolts[i]);
        }

        // Electric Zap Streak Particles (High Voltage Ionization)
        updateAndDrawElectricZaps(ctx, electricZaps, dt);

        // ---------------------------------------------------------------------
        // LAYER 13: SHOCKWAVES & SPARKS
        // ---------------------------------------------------------------------
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(0, sw.alpha);

          // Outer colored electric ring (NO shadowBlur - uses GPU additive blending)
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = 3.5 * sw.alpha;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.radius, sw.radius * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Inner white-hot shock core
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5 * sw.alpha;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.radius * 0.90, sw.radius * 0.45 * 0.90, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.restore();
        }

        ctx.save();
        for (let i = 0; i < MAX_SPARK_POOL; i++) {
          const p = sparkPool[i];
          if (!p.active || p.alpha <= 0.02) continue;

          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // ---------------------------------------------------------------------
        // LAYER 14: FLOATING COMBAT TEXT & DAMAGE FOUNTAIN
        // ---------------------------------------------------------------------
        for (let i = 0; i < floatingTexts.length; i++) {
          const ft = floatingTexts[i];
          const prog = ft.ageSec / ft.durationSec;
          const alpha = prog < 0.65 ? 1 : Math.max(0, 1 - (prog - 0.65) / 0.35);

          // Juicy Spring Pop-in
          let popScale = ft.scale;
          if (prog < 0.12) {
            popScale = ft.scale * (0.6 + (prog / 0.12) * 0.75); // Pop to 1.35x
          } else if (prog < 0.24) {
            const t = (prog - 0.12) / 0.12;
            popScale = ft.scale * (1.35 - t * 0.35); // Rebound to 1.0x
          }

          ctx.save();
          ctx.translate(ft.x, ft.y);
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (ft.kind === 'damage') {
            // 1. Ornate Game Art Badges (HOÀNG KIM / BẠO KÍCH)
            if (ft.isGolden && assets.badgeHoangKim.loaded) {
              const bImg = assets.badgeHoangKim.img;
              const bW = 76;
              const bH = bW * (bImg.height / bImg.width);
              ctx.save();
              ctx.shadowColor = '#F59E0B';
              ctx.shadowBlur = 6;
              ctx.drawImage(bImg, -bW * 0.5, -bH - 6, bW, bH);
              ctx.restore();
            } else if (ft.isCrit && assets.badgeBaoKich.loaded) {
              const bImg = assets.badgeBaoKich.img;
              const bW = 70;
              const bH = bW * (bImg.height / bImg.width);
              ctx.save();
              ctx.shadowColor = '#00F0FF';
              ctx.shadowBlur = 6;
              ctx.drawImage(bImg, -bW * 0.5, -bH - 6, bW, bH);
              ctx.restore();
            } else if (ft.badgeText) {
              ctx.save();
              ctx.font = '700 11px "Saira", sans-serif';
              const bw = ctx.measureText(ft.badgeText).width + 14;
              const bh = 17;
              ctx.fillStyle = 'rgba(13, 11, 9, 0.90)';
              ctx.strokeStyle = ft.color;
              ctx.lineWidth = 1.0;
              ctx.beginPath();
              ctx.roundRect(-bw * 0.5, -bh - 12, bw, bh, 5);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = ft.color;
              ctx.shadowColor = ft.glowColor;
              ctx.shadowBlur = 4;
              ctx.fillText(ft.badgeText, 0, -bh - 3);
              ctx.restore();
            }

            // 2. Bold Modern Damage Number
            ctx.save();
            ctx.font = '900 29px "Saira", sans-serif';
            ctx.shadowColor = ft.glowColor;
            ctx.shadowBlur = ft.scale > 1.1 ? 10 : 4;
            ctx.lineWidth = 4.5;
            ctx.strokeStyle = '#0d0b09';
            ctx.strokeText(ft.valueText, 0, 4);

            ctx.fillStyle = ft.color;
            ctx.fillText(ft.valueText, 0, 4);
            ctx.restore();
          } else {
            // Majestic Skill Banner
            ctx.save();
            ctx.font = '900 20px "Playfair Display", serif';
            ctx.lineWidth = 4.0;
            ctx.strokeStyle = '#0d0b09';
            ctx.shadowColor = ft.glowColor;
            ctx.shadowBlur = 8;
            ctx.strokeText(ft.valueText, 0, 0);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.valueText, 0, 0);

            if (ft.badgeText) {
              ctx.font = '700 12px "Saira", sans-serif';
              ctx.lineWidth = 3;
              ctx.strokeStyle = '#0d0b09';
              ctx.strokeText(ft.badgeText, 0, 18);
              ctx.fillStyle = '#ece5d8';
              ctx.fillText(ft.badgeText, 0, 18);
            }
            ctx.restore();
          }

          ctx.restore();
        }

        ctx.restore();
      } catch (err) {
        console.error('Community panoramic render error:', err);
      } finally {
        animFrameId = requestAnimationFrame(render);
      }
    };

    render(performance.now());

    return () => {
      cancelled = true;
      cutoutBundle.atlasImg.onload = null;
      forgeAtlasBundle.atlasImg.onload = null;
      cancelAnimationFrame(animFrameId);
      ro.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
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
        ref={canvasRef}
        data-testid="panoramic-2d-canvas"
        tabIndex={0}
        onTouchStart={handleTouch}
        onClick={handleClick}
        className="block w-full h-full cursor-pointer outline-none"
      />
    </div>
  );
});
