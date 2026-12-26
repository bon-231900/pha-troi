// ==============================================================================
// DỰ ÁN WEBGAME "PHÁ TRỜI" (PHATROI.COM)
// THIÊN ĐẠO AI ORACLE & CHRONICLES CLIENT
// ==============================================================================

import { getCelestialVault } from './rules.ts';

export type OracleMood = 'mocking' | 'furious' | 'cracking' | 'awestruck';
export type OracleSource = 'ai' | 'cache' | 'fallback';

export interface OracleTauntResponse {
  success: boolean;
  vaultId: number;
  vaultName: string;
  taunt: string;
  mood: OracleMood;
  targetName: string;
  source: OracleSource;
  generatedAt: number;
}

export interface ChronicleEntry {
  id: number;
  vaultId: number;
  vaultName: string;
  lastHitPlayer: string;
  topGuild: string;
  totalContributors: number;
  chronicleText: string;
  shatteredAt: number;
}

export interface ChroniclesResponse {
  success: boolean;
  chronicles: ChronicleEntry[];
}

export interface FetchOracleTauntOptions {
  apiBase?: string;
  timeoutMs?: number;
  bossHpRatio?: number;
  isShieldBroken?: boolean;
  now?: number;
}

export interface FetchChroniclesOptions {
  apiBase?: string;
  timeoutMs?: number;
}

export interface OracleMoodMeta {
  mood: OracleMood;
  label: string;
  accentHex: string;
  borderHex: string;
}

export const ORACLE_MOOD_META: Record<OracleMood, OracleMoodMeta> = {
  mocking: {
    mood: 'mocking',
    label: 'THIÊN ĐẠO CHẾ NHẠO',
    accentHex: '#d4a24c',
    borderHex: 'rgba(212, 162, 76, 0.38)',
  },
  furious: {
    mood: 'furious',
    label: 'THIÊN ĐẠO NỔI NỘ',
    accentHex: '#d9534f',
    borderHex: 'rgba(217, 83, 79, 0.48)',
  },
  cracking: {
    mood: 'cracking',
    label: 'VÒM TRỜI RẠN NỨT',
    accentHex: '#e08a2e',
    borderHex: 'rgba(224, 138, 46, 0.48)',
  },
  awestruck: {
    mood: 'awestruck',
    label: 'THIÊN ĐẠO KINH ĐỘNG',
    accentHex: '#e6c27a',
    borderHex: 'rgba(230, 194, 122, 0.45)',
  },
};

const VALID_MOODS: ReadonlySet<OracleMood> = new Set([
  'mocking',
  'furious',
  'cracking',
  'awestruck',
]);

const VALID_SOURCES: ReadonlySet<OracleSource> = new Set(['ai', 'cache', 'fallback']);

const LOCAL_FALLBACK_TAUNTS: Record<OracleMood, readonly string[]> = {
  mocking: [
    'Phàm nhân vung búa như kiến lay đại thụ — {vaultName} nghìn năm há dễ lung lay?',
    'Ngần ấy lửa lò mà đòi chạm tới {vaultName}? Trời cao vẫn lạnh tanh không một vết xước.',
    'Tiếng đe vọng khắp nhân gian, nhưng trước phong ấn {vaultName} chỉ như hạt bụi rơi.',
  ],
  furious: [
    'To gan! Giáp hộ vòm {vaultName} vừa rạn, các ngươi tưởng có thể thoát cơn lôi kiếp sao?',
    'Hào khí nhân gian dám xé rách lá chắn {vaultName} — Thiên Đạo sẽ nghiền nát từng chiếc búa!',
    'Lớp phong ấn ngoài cùng đã vỡ! Hãy nếm thử uy áp thực sự của {vaultName}.',
  ],
  cracking: [
    'Không thể nào… {vaultName} đang rung chuyển từng mạch đồng cổ trước sức rèn vạn dân!',
    'Vết nứt đã lan tới lõi trời — dừng tay ngay trước khi {vaultName} sụp đổ hoàn toàn!',
    'Tiếng búa hợp nhất sắp xé toang {vaultName}. Thiên Đạo ghi khắc tên từng kẻ nghịch thiên!',
  ],
  awestruck: [
    'Vạn năm phong ấn chưa từng thấy ngọn lửa rèn nào bền bỉ như thế dưới chân {vaultName}.',
    'Nhịp búa đồng thanh đang cộng hưởng khắp bầu trời — {vaultName} buộc phải dè chừng nhân loại.',
    'Lửa lò từ cõi phàm đã chiếu thấu tầng mây {vaultName}. Một kỷ nguyên mới đang thức giấc.',
  ],
};

/**
 * Matches the Cloudflare Worker API base URL convention in serverSync.ts.
 */
export function getOracleApiBase(): string {
  if (typeof window !== 'undefined') {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal) {
      return 'https://phatroi-api.beanbinh2000.workers.dev/api';
    }
    return 'https://phatroi-api.beanbinh2000.workers.dev/api';
  }
  return 'https://phatroi.com/api';
}

function normalizeVaultId(vaultId: number): number {
  if (!Number.isFinite(vaultId) || vaultId < 1) return 1;
  return Math.floor(vaultId);
}

export function inferOracleMood(bossHpRatio?: number, isShieldBroken?: boolean): OracleMood {
  const ratio = typeof bossHpRatio === 'number' && Number.isFinite(bossHpRatio) ? bossHpRatio : 1;
  if (ratio <= 0.25) return 'cracking';
  if (isShieldBroken) return 'furious';
  if (ratio <= 0.6) return 'awestruck';
  return 'mocking';
}

/**
 * Deterministic local Vietnamese Thiên Đạo fallback taunt so the UI never breaks offline.
 */
export function buildLocalOracleFallback(
  vaultId: number = 1,
  options: { bossHpRatio?: number; isShieldBroken?: boolean; now?: number } = {}
): OracleTauntResponse {
  const safeVaultId = normalizeVaultId(vaultId);
  const vault = getCelestialVault(safeVaultId);
  const now = options.now ?? Date.now();
  const mood = inferOracleMood(options.bossHpRatio, options.isShieldBroken);
  const pool = LOCAL_FALLBACK_TAUNTS[mood];
  const slot = Math.abs(Math.floor(now / 45_000) + safeVaultId) % pool.length;
  const taunt = pool[slot].replace(/\{vaultName\}/g, vault.name);

  return {
    success: false,
    vaultId: safeVaultId,
    vaultName: vault.name,
    taunt,
    mood,
    targetName: 'Vạn Dân Thợ Rèn',
    source: 'fallback',
    generatedAt: now,
  };
}

function isValidMood(value: unknown): value is OracleMood {
  return typeof value === 'string' && VALID_MOODS.has(value as OracleMood);
}

function isValidSource(value: unknown): value is OracleSource {
  return typeof value === 'string' && VALID_SOURCES.has(value as OracleSource);
}

/**
 * Fetch GET ${apiBase}/oracle/taunt?vaultId=${vaultId}.
 * Falls back gracefully to local Vietnamese Thiên Đạo taunts on any error.
 */
export async function fetchOracleTaunt(
  vaultId: number = 1,
  options: FetchOracleTauntOptions = {}
): Promise<OracleTauntResponse> {
  const safeVaultId = normalizeVaultId(vaultId);
  const apiBase = (options.apiBase ?? getOracleApiBase()).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 4000;
  const now = options.now ?? Date.now();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    if (controller) {
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    }

    const res = await fetch(`${apiBase}/oracle/taunt?vaultId=${safeVaultId}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });

    if (timeoutId !== undefined) clearTimeout(timeoutId);

    if (!res.ok) {
      return buildLocalOracleFallback(safeVaultId, {
        bossHpRatio: options.bossHpRatio,
        isShieldBroken: options.isShieldBroken,
        now,
      });
    }

    const raw = (await res.json()) as Partial<OracleTauntResponse> | null;
    if (!raw || typeof raw.taunt !== 'string' || raw.taunt.trim().length === 0) {
      return buildLocalOracleFallback(safeVaultId, {
        bossHpRatio: options.bossHpRatio,
        isShieldBroken: options.isShieldBroken,
        now,
      });
    }

    const vault = getCelestialVault(
      typeof raw.vaultId === 'number' && Number.isFinite(raw.vaultId) ? raw.vaultId : safeVaultId
    );

    return {
      success: Boolean(raw.success ?? true),
      vaultId: typeof raw.vaultId === 'number' && Number.isFinite(raw.vaultId) ? raw.vaultId : safeVaultId,
      vaultName:
        typeof raw.vaultName === 'string' && raw.vaultName.trim().length > 0
          ? raw.vaultName.trim()
          : vault.name,
      taunt: raw.taunt.trim(),
      mood: isValidMood(raw.mood)
        ? raw.mood
        : inferOracleMood(options.bossHpRatio, options.isShieldBroken),
      targetName:
        typeof raw.targetName === 'string' && raw.targetName.trim().length > 0
          ? raw.targetName.trim()
          : 'Vạn Dân Thợ Rèn',
      source: isValidSource(raw.source) ? raw.source : 'cache',
      generatedAt:
        typeof raw.generatedAt === 'number' && Number.isFinite(raw.generatedAt)
          ? raw.generatedAt
          : now,
    };
  } catch {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    return buildLocalOracleFallback(safeVaultId, {
      bossHpRatio: options.bossHpRatio,
      isShieldBroken: options.isShieldBroken,
      now,
    });
  }
}

interface RawChronicleRecord {
  id?: unknown;
  vaultId?: unknown;
  vault_id?: unknown;
  vaultName?: unknown;
  vault_name?: unknown;
  lastHitPlayer?: unknown;
  last_hit_player?: unknown;
  topGuild?: unknown;
  top_guild?: unknown;
  totalContributors?: unknown;
  total_contributors?: unknown;
  chronicleText?: unknown;
  chronicle_text?: unknown;
  shatteredAt?: unknown;
  shattered_at?: unknown;
}

function normalizeChronicleEntry(raw: RawChronicleRecord, index: number): ChronicleEntry | null {
  if (!raw || typeof raw !== 'object') return null;

  const vaultIdRaw = Number(raw.vaultId ?? raw.vault_id ?? 1);
  const vaultId = Number.isFinite(vaultIdRaw) && vaultIdRaw >= 1 ? Math.floor(vaultIdRaw) : 1;
  const fallbackVault = getCelestialVault(vaultId);

  const chronicleText = String(raw.chronicleText ?? raw.chronicle_text ?? '').trim();
  const lastHitPlayer = String(raw.lastHitPlayer ?? raw.last_hit_player ?? 'Thợ Rèn Vô Danh').trim();
  const topGuild = String(raw.topGuild ?? raw.top_guild ?? 'Thiên Thai Phường').trim();
  const vaultName = String(raw.vaultName ?? raw.vault_name ?? fallbackVault.name).trim();

  const idNum = Number(raw.id ?? index + 1);
  const contributorsNum = Number(raw.totalContributors ?? raw.total_contributors ?? 0);
  const shatteredAtNum = Number(raw.shatteredAt ?? raw.shattered_at ?? 0);

  return {
    id: Number.isFinite(idNum) ? Math.floor(idNum) : index + 1,
    vaultId,
    vaultName: vaultName || fallbackVault.name,
    lastHitPlayer: lastHitPlayer || 'Thợ Rèn Vô Danh',
    topGuild: topGuild || 'Thiên Thai Phường',
    totalContributors: Number.isFinite(contributorsNum) ? Math.max(0, Math.floor(contributorsNum)) : 0,
    chronicleText:
      chronicleText ||
      `${lastHitPlayer} giáng đòn quyết định làm sụp đổ ${vaultName || fallbackVault.name}.`,
    shatteredAt: Number.isFinite(shatteredAtNum) ? Math.max(0, Math.floor(shatteredAtNum)) : 0,
  };
}

/**
 * Fetch GET ${apiBase}/chronicles?limit=${limit}.
 * Handles network/offline errors gracefully and never throws.
 */
export async function fetchChronicles(
  limit: number = 20,
  options: FetchChroniclesOptions = {}
): Promise<ChroniclesResponse> {
  const safeLimit = Math.max(1, Math.min(100, Number.isFinite(limit) ? Math.floor(limit) : 20));
  const apiBase = (options.apiBase ?? getOracleApiBase()).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 4000;

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    if (controller) {
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    }

    const res = await fetch(`${apiBase}/chronicles?limit=${safeLimit}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });

    if (timeoutId !== undefined) clearTimeout(timeoutId);

    if (!res.ok) {
      return { success: false, chronicles: [] };
    }

    const json = (await res.json()) as {
      success?: boolean;
      chronicles?: RawChronicleRecord[];
    } | null;

    if (!json || !Array.isArray(json.chronicles)) {
      return { success: false, chronicles: [] };
    }

    const chronicles: ChronicleEntry[] = [];
    json.chronicles.forEach((entry, index) => {
      const normalized = normalizeChronicleEntry(entry, index);
      if (normalized) chronicles.push(normalized);
    });

    return {
      success: Boolean(json.success ?? true),
      chronicles,
    };
  } catch {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    return { success: false, chronicles: [] };
  }
}
