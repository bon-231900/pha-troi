// ==============================================================================
// DỰ ÁN WEBGAME "PHÁ TRỜI" (PHATROI.COM)
// PURE CLIENT-SIDE HTML5 CANVAS 2D SHAREABLE FLEX CARD GENERATOR
// Story (1080x1920) & Square (1080x1080) — Zero External Dependencies
// ==============================================================================

import {
  BLACKSMITH_GUILDS,
  PLAYER_CLASSES,
  formatInteger,
  getForgerRank,
  type PlayerClassId,
} from './rules.ts';

export type FlexCardFormat = 'story' | 'square';

export interface FlexCardDimensions {
  width: number;
  height: number;
  aspectLabel: string;
}

export const FLEX_CARD_FORMATS: Record<FlexCardFormat, FlexCardDimensions> = {
  story: { width: 1080, height: 1920, aspectLabel: '9:16' },
  square: { width: 1080, height: 1080, aspectLabel: '1:1' },
};

export interface FlexCardInput {
  playerName: string;
  guildName: string;
  sectId: string;
  totalDamage: number;
  forgeLevel: number;
  rankLabel: string;
  serverRank?: number;
  parries?: number;
  relicCount?: number;
  vaultName: string;
  generatedAt?: number;
}

export interface FlexCardSealSpec {
  seed: number;
  sides: 6 | 8 | 12;
  ringCount: 2 | 3;
  spokeAnglesRad: number[];
  monogram: string;
  primaryHex: string;
  accentHex: string;
}

export interface FlexCardModel {
  title: string;
  masthead: string;
  playerName: string;
  guildName: string;
  sectId: string;
  sectLabel: string;
  sectMotto: string;
  totalDamage: number;
  totalDamageFormatted: string;
  totalDamageCompact: string;
  forgeLevel: number;
  forgeLevelLabel: string;
  rankLabel: string;
  serverRank?: number;
  parries?: number;
  relicCount?: number;
  serverRankLabel: string;
  vaultName: string;
  issuedDateLabel: string;
  sealCode: string;
  seal: FlexCardSealSpec;
  footerText: string;
  footerUrl: string;
  shareCaption: string;
}

// Editorial restrained accents per sect (no cyber-neon purple gradients)
const SECT_EDITORIAL_PALETTE: Record<
  PlayerClassId | 'neutral',
  { accentHex: string; label: string; motto: string }
> = {
  thunder: {
    accentHex: '#7eb8c9',
    label: PLAYER_CLASSES.thunder.name,
    motto: PLAYER_CLASSES.thunder.motto,
  },
  fire: {
    accentHex: '#cf6838',
    label: PLAYER_CLASSES.fire.name,
    motto: PLAYER_CLASSES.fire.motto,
  },
  gravity: {
    accentHex: '#b89456',
    label: PLAYER_CLASSES.gravity.name,
    motto: PLAYER_CLASSES.gravity.motto,
  },
  mystic: {
    accentHex: '#5ca384',
    label: PLAYER_CLASSES.mystic.name,
    motto: PLAYER_CLASSES.mystic.motto,
  },
  neutral: {
    accentHex: '#d4a24c',
    label: 'Thợ Rèn Tự Do',
    motto: 'Nhất Chùy Phá Vòm · Vạn Dân Đồng Tâm',
  },
};

const BRASS_GOLD = '#d4a24c';
const BRASS_LIGHT = '#ead19c';
const BRASS_DIM = 'rgba(212, 162, 76, 0.34)';
const OBSIDIAN_DEEP = '#060914';
const OBSIDIAN_PANEL = '#0b1020';
const IVORY_INK = '#f2ecdc';
const ASH_MUTED = '#9ba3b4';

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function resolveSectKey(sectId: string, guildName: string): PlayerClassId | 'neutral' {
  const normalized = (sectId || '').trim().toLowerCase();
  if (
    normalized === 'thunder' ||
    normalized === 'fire' ||
    normalized === 'gravity' ||
    normalized === 'mystic'
  ) {
    return normalized;
  }

  // Allow guildId mapping (e.g. guild_thien_thai -> thunder)
  const matchedClass = Object.values(PLAYER_CLASSES).find(
    (cls) => cls.guildId.toLowerCase() === normalized
  );
  if (matchedClass) return matchedClass.id;

  const guildLower = (guildName || '').trim().toLowerCase();
  if (guildLower) {
    const matchedGuild = BLACKSMITH_GUILDS.find(
      (g) => g.name.toLowerCase() === guildLower || g.id.toLowerCase() === guildLower
    );
    if (matchedGuild) {
      const byGuild = Object.values(PLAYER_CLASSES).find((c) => c.guildId === matchedGuild.id);
      if (byGuild) return byGuild.id;
    }
  }

  return 'neutral';
}

export function formatCompactDamageVi(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  if (safe >= 1_000_000_000) {
    return `${(safe / 1_000_000_000).toFixed(2)} Tỷ`;
  }
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(2)} Triệu`;
  }
  if (safe >= 10_000) {
    return `${(safe / 1_000).toFixed(1)}K`;
  }
  return formatInteger(safe);
}

function buildMonogram(playerName: string): string {
  const words = playerName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return 'PT';
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(words[0])[0] ?? 'P';
  const last = Array.from(words[words.length - 1])[0] ?? 'T';
  return `${first}${last}`.toUpperCase();
}

function formatDateStamp(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return '2026';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function buildFlexShareCaption(model: Omit<FlexCardModel, 'shareCaption'>): string {
  const rankPart =
    typeof model.serverRank === 'number' && model.serverRank > 0
      ? ` · Hạng #${model.serverRank} toàn server`
      : '';
  return [
    `[PHÁ TRỜI · SỬ KÝ THỢ RÈN] ${model.playerName} (${model.guildName} · ${model.sectLabel})`,
    `Tổng sát thương: ${model.totalDamageFormatted} DMG | Lò Rèn Cấp ${model.forgeLevel}${rankPart}`,
    `Mặt trận: ${model.vaultName} — Danh hiệu: ${model.rankLabel}`,
    `Cùng vạn dân giáng búa phá vỡ Vòm Trời tại https://phatroi.com`,
  ].join('\n');
}

/**
 * Pure, deterministic model builder (unit-testable in Node without DOM).
 */
export function buildFlexCardModel(input: FlexCardInput): FlexCardModel {
  const playerName = (input.playerName || '').trim() || 'Thợ Rèn Vô Danh';
  const totalDamage =
    typeof input.totalDamage === 'number' && Number.isFinite(input.totalDamage)
      ? Math.max(0, Math.round(input.totalDamage))
      : 0;
  const forgeLevel =
    typeof input.forgeLevel === 'number' && Number.isFinite(input.forgeLevel)
      ? Math.max(1, Math.floor(input.forgeLevel))
      : 1;

  const sectKey = resolveSectKey(input.sectId, input.guildName);
  const sectMeta = SECT_EDITORIAL_PALETTE[sectKey];

  const defaultGuildName =
    sectKey !== 'neutral'
      ? BLACKSMITH_GUILDS.find((g) => g.id === PLAYER_CLASSES[sectKey].guildId)?.name ??
        'Thiên Thai Phường'
      : 'Phường Rèn Tự Do';
  const guildName = (input.guildName || '').trim() || defaultGuildName;

  const derivedRank = getForgerRank(totalDamage).title;
  const rankLabel = (input.rankLabel || '').trim() || derivedRank;
  const vaultName = (input.vaultName || '').trim() || 'Thiết Vân Vòm';

  const hasValidRank =
    typeof input.serverRank === 'number' &&
    Number.isFinite(input.serverRank) &&
    input.serverRank >= 1;
  const serverRank = hasValidRank ? Math.floor(input.serverRank as number) : undefined;
  const serverRankLabel = serverRank !== undefined ? `HẠNG #${formatInteger(serverRank)}` : 'CHƯA CÓ DỮ LIỆU HẠNG';

  const seed = fnv1aHash(`${playerName}|${sectKey}|${guildName}|${vaultName}`);
  const sideChoices: readonly (6 | 8 | 12)[] = [6, 8, 12];
  const sides = sideChoices[seed % sideChoices.length];
  const ringCount: 2 | 3 = (seed >> 3) % 2 === 0 ? 2 : 3;
  const baseRotation = ((seed >> 5) % 360) * (Math.PI / 180);
  const spokeAnglesRad: number[] = [];
  for (let i = 0; i < sides; i++) {
    spokeAnglesRad.push(baseRotation + (i * Math.PI * 2) / sides);
  }

  const hexA = ((seed >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const hexB = (seed & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const sealCode = `PT-${hexA}-${hexB}`;

  const generatedAt =
    typeof input.generatedAt === 'number' && Number.isFinite(input.generatedAt)
      ? input.generatedAt
      : Date.now();

  const partialModel: Omit<FlexCardModel, 'shareCaption'> = {
    title: 'PHÁ TRỜI · SỬ KÝ THỢ RÈN',
    masthead: 'BIÊN NIÊN SỬ ĐÚC THẦN ĐÀI · PHATROI.COM',
    playerName,
    guildName,
    sectId: sectKey,
    sectLabel: sectMeta.label,
    sectMotto: sectMeta.motto,
    totalDamage,
    totalDamageFormatted: formatInteger(totalDamage),
    totalDamageCompact: formatCompactDamageVi(totalDamage),
    forgeLevel,
    forgeLevelLabel: `CẤP ${formatInteger(forgeLevel)}`,
    rankLabel,
    serverRank,
    serverRankLabel,
    parries: input.parries ?? 0,
    relicCount: input.relicCount ?? 0,
    vaultName,
    issuedDateLabel: formatDateStamp(generatedAt),
    sealCode,
    seal: {
      seed,
      sides,
      ringCount,
      spokeAnglesRad,
      monogram: buildMonogram(playerName),
      primaryHex: BRASS_GOLD,
      accentHex: sectMeta.accentHex,
    },
    footerText: 'phatroi.com · VÀO LÒ CÙNG PHÁ TRỜI',
    footerUrl: 'https://phatroi.com',
  };

  return {
    ...partialModel,
    shareCaption: buildFlexShareCaption(partialModel),
  };
}

// ==============================================================================
// CANVAS 2D DRAWING PRIMITIVES
// ==============================================================================

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontWeight: string,
  fontFamily: string,
  maxSize: number,
  minSize: number,
  maxWidth: number
): number {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minSize;
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  let out = '';
  for (const ch of chars) {
    if (ctx.measureText(`${out}${ch}…`).width > maxWidth) break;
    out += ch;
  }
  return `${out.trimEnd()}…`;
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  arm: number,
  color: string,
  lineWidth: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();

  // Top-left
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);

  // Top-right
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);

  // Bottom-right
  ctx.moveTo(x + w, y + h - arm);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - arm, y + h);

  // Bottom-left
  ctx.moveTo(x + arm, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - arm);

  ctx.stroke();
  ctx.restore();
}

function drawBrassDivider(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  withDiamond: boolean = true
): void {
  ctx.save();
  ctx.strokeStyle = BRASS_DIM;
  ctx.lineWidth = 1.5;

  if (!withDiamond) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const cx = x + width / 2;
  const gap = 16;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(cx - gap, y);
  ctx.moveTo(cx + gap, y);
  ctx.lineTo(x + width, y);
  ctx.stroke();

  // Center antique brass diamond ornament
  ctx.fillStyle = BRASS_GOLD;
  ctx.beginPath();
  ctx.moveTo(cx, y - 6);
  ctx.lineTo(cx + 6, y);
  ctx.lineTo(cx, y + 6);
  ctx.lineTo(cx - 6, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGeometricSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  seal: FlexCardSealSpec
): void {
  ctx.save();

  // Subtle dark medallion backing
  ctx.fillStyle = OBSIDIAN_PANEL;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Concentric brass & sect-accent rings
  ctx.strokeStyle = seal.primaryHex;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 162, 76, 0.35)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  if (seal.ringCount === 3) {
    ctx.strokeStyle = seal.accentHex;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Precision dial tick marks on outer bezel
  const tickCount = seal.sides * 4;
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.42)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i * Math.PI * 2) / tickCount;
    const isMajor = i % 4 === 0;
    const r0 = radius * (isMajor ? 0.88 : 0.92);
    const r1 = radius * 0.98;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }

  // Deterministic geometric polygon
  const polyRadius = radius * 0.78;
  ctx.strokeStyle = seal.primaryHex;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  seal.spokeAnglesRad.forEach((angle, idx) => {
    const px = cx + Math.cos(angle) * polyRadius;
    const py = cy + Math.sin(angle) * polyRadius;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();

  // Secondary rotated inner star polygon (accent tint)
  const innerRadius = radius * 0.54;
  ctx.strokeStyle = seal.accentHex;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  seal.spokeAnglesRad.forEach((angle, idx) => {
    const shifted = angle + Math.PI / seal.sides;
    const px = cx + Math.cos(shifted) * innerRadius;
    const py = cy + Math.sin(shifted) * innerRadius;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Radial spokes from inner rim to polygon vertices
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.28)';
  ctx.lineWidth = 1;
  seal.spokeAnglesRad.forEach((angle) => {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * (radius * 0.36), cy + Math.sin(angle) * (radius * 0.36));
    ctx.lineTo(cx + Math.cos(angle) * polyRadius, cy + Math.sin(angle) * polyRadius);
    ctx.stroke();
  });

  // Inner seal stamp circle
  ctx.fillStyle = OBSIDIAN_DEEP;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BRASS_GOLD;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Monogram glyph inside seal
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = `700 ${Math.round(radius * 0.34)}px "Playfair Display", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(seal.monogram, cx, cy + 2);

  ctx.restore();
}

/**
 * Draws a crisp deterministic QR-inspired geometric matrix emblem (visual anchor for footer).
 */
function drawFooterMatrixStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seed: number
): void {
  const cells = 9;
  const pad = 6;
  const inner = size - pad * 2;
  const step = inner / cells;

  ctx.save();
  ctx.fillStyle = OBSIDIAN_PANEL;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = BRASS_GOLD;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, size, size);

  let state = seed ^ 0x5f3759df;
  const nextBit = (): boolean => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state & 0x10000) !== 0;
  };

  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      // Three finder corners (3x3) for authentic architectural stamp geometry
      const inTL = row < 3 && col < 3;
      const inTR = row < 3 && col >= cells - 3;
      const inBL = row >= cells - 3 && col < 3;

      let filled = false;
      if (inTL || inTR || inBL) {
        const lr = inBL ? row - (cells - 3) : row;
        const lc = inTR ? col - (cells - 3) : col;
        filled = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
      } else {
        filled = nextBit();
      }

      if (filled) {
        ctx.fillStyle = inTL || inTR || inBL ? BRASS_GOLD : 'rgba(234, 209, 156, 0.78)';
        ctx.fillRect(
          x + pad + col * step + 0.5,
          y + pad + row * step + 0.5,
          step - 1,
          step - 1
        );
      }
    }
  }
  ctx.restore();
}

function drawBackgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
): void {
  // Base deep obsidian
  ctx.fillStyle = OBSIDIAN_DEEP;
  ctx.fillRect(0, 0, width, height);

  // Subtle monochrome warm-charcoal radial gradient (Anti-AI compliant: no neon purple)
  const radGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    width * 0.05,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.78
  );
  radGrad.addColorStop(0, '#13192b');
  radGrad.addColorStop(0.55, '#090d1a');
  radGrad.addColorStop(1, '#050710');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle celestial astrolabe arcs in low-opacity antique brass
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.07)';
  ctx.lineWidth = 1.5;
  const arcCx = width * 0.5;
  const arcCy = height * 0.34;
  [width * 0.34, width * 0.52, width * 0.72].forEach((r) => {
    ctx.beginPath();
    ctx.arc(arcCx, arcCy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Fine deterministic architectural dust specks (very restrained)
  let s = seed ^ 0x9e3779b9;
  ctx.fillStyle = 'rgba(234, 209, 156, 0.14)';
  for (let i = 0; i < 42; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const px = ((s >>> 8) % 1000) / 1000 * width;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const py = ((s >>> 8) % 1000) / 1000 * height;
    const r = (i % 3 === 0 ? 1.8 : 1.0);
    ctx.fillRect(px, py, r, r);
  }
  ctx.restore();
}

function drawFrameAndHeader(
  ctx: CanvasRenderingContext2D,
  model: FlexCardModel,
  width: number,
  height: number,
  isStory: boolean
): number {
  const outerPad = 42;
  const innerPad = 56;

  // Crisp double antique brass frame
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2);

  ctx.strokeStyle = 'rgba(212, 162, 76, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);
  ctx.restore();

  drawCornerBrackets(
    ctx,
    outerPad - 6,
    outerPad - 6,
    width - (outerPad - 6) * 2,
    height - (outerPad - 6) * 2,
    36,
    BRASS_GOLD,
    3.5
  );

  const contentX = 92;
  const contentW = width - contentX * 2;
  let cursorY = isStory ? 128 : 112;

  // Top editorial kicker (left) + issued date stamp (right)
  ctx.save();
  ctx.fillStyle = ASH_MUTED;
  ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(model.masthead, contentX, cursorY);

  ctx.fillStyle = BRASS_GOLD;
  ctx.textAlign = 'right';
  ctx.fillText(`ẤN KÝ ${model.issuedDateLabel}`, width - contentX, cursorY);
  ctx.restore();

  cursorY += isStory ? 74 : 60;

  // Giant calligraphy-style editorial title
  ctx.save();
  const titleFontFamily = '"Playfair Display", Georgia, serif';
  const titleSize = fitFontSize(
    ctx,
    model.title,
    '700',
    titleFontFamily,
    isStory ? 62 : 56,
    36,
    contentW
  );
  ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Crisp etched depth shadow (not neon glow)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(model.title, width / 2, cursorY + 3);
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText(model.title, width / 2, cursorY);
  ctx.restore();

  cursorY += isStory ? 34 : 26;
  drawBrassDivider(ctx, contentX, cursorY, contentW, true);

  return cursorY;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  model: FlexCardModel,
  width: number,
  height: number,
  isStory: boolean
): void {
  const contentX = 92;
  const contentW = width - contentX * 2;
  const footerTop = height - (isStory ? 228 : 182);

  drawBrassDivider(ctx, contentX, footerTop, contentW, false);

  const stampSize = isStory ? 104 : 84;
  const stampY = footerTop + (isStory ? 28 : 22);
  drawFooterMatrixStamp(ctx, contentX, stampY, stampSize, model.seal.seed);

  const textX = contentX + stampSize + 28;
  const maxTextW = width - contentX - textX;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const footerFontSize = fitFontSize(
    ctx,
    model.footerText,
    '700',
    '"Be Vietnam Pro", system-ui, sans-serif',
    isStory ? 25 : 22,
    16,
    maxTextW
  );
  ctx.font = `700 ${footerFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText(model.footerText, textX, stampY + (isStory ? 44 : 36));

  ctx.font = `500 ${isStory ? 18 : 16}px "Saira", "Be Vietnam Pro", monospace`;
  ctx.fillStyle = ASH_MUTED;
  const subLine = truncateTextToWidth(
    ctx,
    `MÃ ẤN KÝ: ${model.sealCode}  ·  ${model.sectMotto.toUpperCase()}`,
    maxTextW
  );
  ctx.fillText(subLine, textX, stampY + (isStory ? 82 : 68));
  ctx.restore();
}

function drawPortrait(ctx: CanvasRenderingContext2D, portrait: HTMLImageElement, cx: number, cy: number, size: number) {
  ctx.save();
  const x = cx - size / 2;
  const y = cy - size / 2;
  const side = Math.min(portrait.naturalWidth, portrait.naturalHeight);
  ctx.drawImage(portrait, (portrait.naturalWidth - side) / 2, 0, side, side, x, y, size, size);
  const shade = ctx.createRadialGradient(cx, cy, size * 0.25, cx, cy, size * 0.7);
  shade.addColorStop(0, 'rgba(6,9,20,0)');
  shade.addColorStop(1, 'rgba(6,9,20,0.95)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = BRASS_GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);
  ctx.restore();
}

function drawStoryBody(
  ctx: CanvasRenderingContext2D,
  model: FlexCardModel,
  width: number,
  startY: number,
  portrait?: HTMLImageElement
): void {
  const contentX = 92;
  const contentW = width - contentX * 2;
  let y = startY + 72;

  // Tông Môn editorial tag (sharp 4px rectangular brass border — no pill)
  const badgeText = `${model.guildName.toUpperCase()}  ·  ${model.sectLabel.toUpperCase()}`;
  ctx.save();
  ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
  const measuredW = Math.min(contentW, ctx.measureText(badgeText).width + 52);
  const bx = (width - measuredW) / 2;
  const bh = 48;

  ctx.fillStyle = OBSIDIAN_PANEL;
  ctx.fillRect(bx, y - 34, measuredW, bh);
  ctx.strokeStyle = model.seal.accentHex;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bx, y - 34, measuredW, bh);

  ctx.fillStyle = BRASS_LIGHT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateTextToWidth(ctx, badgeText, measuredW - 28), width / 2, y - 10);
  ctx.restore();

  y += 96;

  // Giant Player Name
  ctx.save();
  const nameFontFamily = '"Playfair Display", Georgia, serif';
  const nameSize = fitFontSize(ctx, model.playerName, '700', nameFontFamily, 82, 42, contentW);
  ctx.font = `700 ${nameSize}px ${nameFontFamily}`;
  ctx.fillStyle = IVORY_INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(truncateTextToWidth(ctx, model.playerName, contentW), width / 2, y);
  ctx.restore();

  y += 48;

  // Rank Label subtitle
  ctx.save();
  ctx.font = '600 26px "Lora", Georgia, serif';
  ctx.fillStyle = BRASS_GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(truncateTextToWidth(ctx, model.rankLabel, contentW), width / 2, y);
  ctx.restore();

  // Central Deterministic Geometric Seal
  const sealRadius = 158;
  const sealCy = y + 216;
  if (portrait) drawPortrait(ctx, portrait, width / 2, sealCy, 340);
  else drawGeometricSeal(ctx, width / 2, sealCy, sealRadius, model.seal);

  // Editorial Ledger of Feats
  let ledgerY = sealCy + sealRadius + 78;
  drawBrassDivider(ctx, contentX, ledgerY, contentW, false);

  ledgerY += 56;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = ASH_MUTED;
  ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('TỔNG SÁT THƯƠNG KHẮC LÊN VÒM TRỜI', width / 2, ledgerY);

  ledgerY += 96;
  const dmgFontFamily = '"Saira", "Be Vietnam Pro", sans-serif';
  const dmgSize = fitFontSize(
    ctx,
    model.totalDamageFormatted,
    '700',
    dmgFontFamily,
    92,
    46,
    contentW
  );
  ctx.font = `700 ${dmgSize}px ${dmgFontFamily}`;
  ctx.fillStyle = '#f0c975';
  ctx.fillText(model.totalDamageFormatted, width / 2, ledgerY);

  if (model.totalDamage >= 1_000_000) {
    ledgerY += 38;
    ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillStyle = BRASS_GOLD;
    ctx.fillText(`≈ ${model.totalDamageCompact} SÁT THƯƠNG`, width / 2, ledgerY);
  }
  ctx.restore();

  // Three-column editorial metadata ledger (Forge Level · Server Rank · Vault Name)
  ledgerY += 56;
  drawBrassDivider(ctx, contentX, ledgerY, contentW, false);

  const rowTop = ledgerY + 46;
  const colW = contentW / 3;
  const columns = [
    { label: 'CẤP ĐỘ LÒ RÈN', value: model.forgeLevelLabel },
    { label: 'HẠNG MÁY CHỦ', value: model.serverRankLabel },
    { label: 'MẶT TRẬN VÒM TRỜI', value: model.vaultName },
  ];

  columns.forEach((col, idx) => {
    const cx = contentX + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 162, 76, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentX + colW * idx, ledgerY + 20);
      ctx.lineTo(contentX + colW * idx, ledgerY + 132);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = ASH_MUTED;
    ctx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(col.label, cx, rowTop);

    const valSize = fitFontSize(
      ctx,
      col.value,
      '700',
      '"Be Vietnam Pro", system-ui, sans-serif',
      28,
      18,
      colW - 24
    );
    ctx.font = `700 ${valSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = idx === 1 ? BRASS_LIGHT : IVORY_INK;
    ctx.fillText(truncateTextToWidth(ctx, col.value, colW - 20), cx, rowTop + 50);
    ctx.restore();
  });
}

function drawSquareBody(
  ctx: CanvasRenderingContext2D,
  model: FlexCardModel,
  width: number,
  startY: number,
  portrait?: HTMLImageElement
): void {
  const contentX = 92;
  const contentW = width - contentX * 2;
  const leftW = Math.round(contentW * 0.63);
  const sealRadius = 128;
  const sealCx = width - contentX - sealRadius - 6;
  const sealCy = startY + 186;

  // Left editorial identity column
  let y = startY + 62;

  // Sharp Tông Môn tag
  const badgeText = `${model.guildName.toUpperCase()} · ${model.sectLabel.toUpperCase()}`;
  ctx.save();
  ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif';
  const badgeW = Math.min(leftW, ctx.measureText(badgeText).width + 36);
  ctx.fillStyle = OBSIDIAN_PANEL;
  ctx.fillRect(contentX, y - 28, badgeW, 38);
  ctx.strokeStyle = model.seal.accentHex;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(contentX, y - 28, badgeW, 38);

  ctx.fillStyle = BRASS_LIGHT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateTextToWidth(ctx, badgeText, badgeW - 24), contentX + 14, y - 9);
  ctx.restore();

  y += 78;

  // Player Name (left-aligned editorial hierarchy)
  ctx.save();
  const nameFontFamily = '"Playfair Display", Georgia, serif';
  const nameSize = fitFontSize(ctx, model.playerName, '700', nameFontFamily, 68, 36, leftW);
  ctx.font = `700 ${nameSize}px ${nameFontFamily}`;
  ctx.fillStyle = IVORY_INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(truncateTextToWidth(ctx, model.playerName, leftW), contentX, y);
  ctx.restore();

  y += 40;

  // Rank Label
  ctx.save();
  ctx.font = '600 22px "Lora", Georgia, serif';
  ctx.fillStyle = BRASS_GOLD;
  ctx.textAlign = 'left';
  ctx.fillText(truncateTextToWidth(ctx, model.rankLabel, leftW), contentX, y);
  ctx.restore();

  // Right geometric seal
  if (portrait) drawPortrait(ctx, portrait, sealCx, sealCy, 270);
  else drawGeometricSeal(ctx, sealCx, sealCy, sealRadius, model.seal);

  // Damage & Stats Ledger below hero row
  let ledgerY = sealCy + sealRadius + 46;
  drawBrassDivider(ctx, contentX, ledgerY, contentW, false);

  ledgerY += 46;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = ASH_MUTED;
  ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('TỔNG SÁT THƯƠNG KHẮC LÊN VÒM TRỜI', contentX, ledgerY);

  ledgerY += 74;
  const dmgFontFamily = '"Saira", "Be Vietnam Pro", sans-serif';
  const dmgSize = fitFontSize(
    ctx,
    model.totalDamageFormatted,
    '700',
    dmgFontFamily,
    72,
    40,
    contentW * 0.65
  );
  ctx.font = `700 ${dmgSize}px ${dmgFontFamily}`;
  ctx.fillStyle = '#f0c975';
  ctx.fillText(model.totalDamageFormatted, contentX, ledgerY);

  // Right-aligned Server Rank badge on same baseline
  ctx.textAlign = 'right';
  ctx.font = '700 28px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText(model.serverRankLabel, width - contentX, ledgerY - 26);

  ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = ASH_MUTED;
  ctx.fillText(
    truncateTextToWidth(ctx, `${model.forgeLevelLabel}  ·  ${model.vaultName}`, contentW * 0.48),
    width - contentX,
    ledgerY + 6
  );
  ctx.restore();
}

/**
 * Renders the Phá Trời editorial Flex Card onto a Canvas 2D surface.
 */
export function renderFlexCardCanvas(
  model: FlexCardModel,
  format: FlexCardFormat = 'story',
  targetCanvas?: HTMLCanvasElement,
  portrait?: HTMLImageElement
): HTMLCanvasElement {
  const dims = FLEX_CARD_FORMATS[format] ?? FLEX_CARD_FORMATS.story;
  const canvas =
    targetCanvas ??
    (typeof document !== 'undefined' ? document.createElement('canvas') : undefined);

  if (!canvas) {
    throw new Error('renderFlexCardCanvas requires a targetCanvas or browser document.');
  }

  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D rendering context for Flex Card canvas.');
  }

  const isStory = format === 'story';
  drawBackgroundAtmosphere(ctx, dims.width, dims.height, model.seal.seed);
  const headerBottomY = drawFrameAndHeader(ctx, model, dims.width, dims.height, isStory);

  if (isStory) {
    drawStoryBody(ctx, model, dims.width, headerBottomY, portrait);
  } else {
    drawSquareBody(ctx, model, dims.width, headerBottomY, portrait);
  }

  ctx.save();
  ctx.fillStyle = BRASS_LIGHT;
  ctx.textAlign = isStory ? 'center' : 'left';
  ctx.font = '600 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText('PHẢN CHẤN  ' + (model.parries ?? 0) + '     ·     KHẮC ẤN  ' + (model.relicCount ?? 0),
    isStory ? 540 : 92, isStory ? 1530 : headerBottomY + 265);
  ctx.restore();
  drawFooter(ctx, model, dims.width, dims.height, isStory);
  return canvas;
}

function slugifyFilenamePart(value: string): string {
  const ascii = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii.slice(0, 32) || 'tho-ren';
}

/**
 * Renders the Flex Card PNG client-side and triggers a browser file download.
 */
export function downloadFlexCardPng(
  model: FlexCardModel,
  format: FlexCardFormat = 'story',
  preview?: HTMLCanvasElement
): string {
  const canvas = preview ?? renderFlexCardCanvas(model, format);
  const filename = `phatroi-suky-${slugifyFilenamePart(model.playerName)}-${format}.png`;

  if (typeof document !== 'undefined') {
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return filename;
}
