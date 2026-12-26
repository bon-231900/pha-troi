// ==============================================================================
// THIÊN ĐẠO AI (SKY ORACLE) & THIÊN ĐẠO SỬ KÝ (CHRONICLES)
// - Cache TTL 90 giây / tầng (D1 + MemoryStore fallback)
// - Tự chọn sắc thái (mood): cracking | furious | awestruck | mocking
// - Gọi Gemini Flash (timeout 2500ms) nếu có GEMINI_API_KEY, tự fallback nội bộ $0
// - Tự động khắc Sử Ký khi một tầng Vòm Trời sụp đổ từ HP > 0 về 0
// ==============================================================================

import type { FetchLike } from './auth.ts';
import { isBossShieldBroken } from './vaults.ts';
import type { BossStateRecord } from './vaults.ts';

export const ORACLE_CACHE_TTL_MS = 90_000;
export const ORACLE_GEMINI_TIMEOUT_MS = 2_500;
export const ORACLE_MAX_TAUNT_CHARS = 110;
export const ORACLE_AWESTRUCK_DAMAGE_THRESHOLD = 2_000_000;

export const GEMINI_FLASH_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export type OracleMood = 'mocking' | 'furious' | 'cracking' | 'awestruck';
export type OracleSource = 'ai' | 'cache' | 'fallback';

export interface OracleTauntRecord {
  vault_id: number;
  taunt: string;
  mood: OracleMood;
  target_name: string;
  source: string;
  generated_at: number;
}

export interface OracleTauntResult {
  vaultId: number;
  vaultName: string;
  taunt: string;
  mood: OracleMood;
  targetName: string;
  source: OracleSource;
  generatedAt: number;
}

export interface ChronicleRecord {
  id: number;
  vault_id: number;
  vault_name: string;
  last_hit_player: string;
  top_guild: string;
  total_contributors: number;
  chronicle_text: string;
  shattered_at: number;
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

export interface RecordVaultChronicleParams {
  vaultId: number;
  vaultName: string;
  lastHitPlayer: string;
  topGuild: string;
  totalContributors: number;
  chronicleText?: string;
  shatteredAt?: number;
}

export interface OracleLeaderboardEntry {
  player_id: string;
  player_name: string;
  guild_id: string;
  total_damage: number;
  raid_score?: number;
  last_hit_at?: number;
}

export interface OracleEnv {
  DB?: D1Database;
  GEMINI_API_KEY?: string;
}

export interface OracleMemoryStore {
  oracleTaunts: Record<number, OracleTauntRecord>;
  chronicles: ChronicleRecord[];
}

export interface OracleDeps {
  fetch?: FetchLike;
  now?: () => number;
  memoryStore?: OracleMemoryStore;
  timeoutMs?: number;
}

const fallbackOracleMemory: OracleMemoryStore = {
  oracleTaunts: {},
  chronicles: [],
};

const VALID_MOODS: ReadonlySet<string> = new Set(['mocking', 'furious', 'cracking', 'awestruck']);

function normalizeMood(raw: unknown): OracleMood {
  if (typeof raw === 'string' && VALID_MOODS.has(raw)) {
    return raw as OracleMood;
  }
  return 'mocking';
}

function sanitizeInlineText(raw: string, fallback: string, maxChars: number): string {
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= maxChars) return cleaned;
  return cleaned.slice(0, maxChars).trim();
}

const GUILD_DISPLAY_NAMES: Record<string, string> = {
  guild_thien_thai: 'Thiên Thai Phường',
  guild_phan_thien: 'Phần Thiên Các',
  guild_van_kiem: 'Vạn Kiếm Sơn',
  guild_doan_hon: 'Đoạn Hồn Cốc',
};

export function resolveGuildDisplayName(rawGuild: string | null | undefined): string {
  const cleaned = sanitizeInlineText(rawGuild ?? '', '', 48);
  if (!cleaned) return 'Vạn Dân';
  const mapped = GUILD_DISPLAY_NAMES[cleaned.toLowerCase()];
  if (mapped) return mapped;
  if (/^guild_[a-z0-9_]+$/i.test(cleaned)) return 'Vạn Dân';
  return cleaned;
}

export function clampTauntText(raw: string, maxChars: number = ORACLE_MAX_TAUNT_CHARS): string {
  const cleaned = raw
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/!+/g, '.')
    .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxChars) {
    return cleaned;
  }

  const sliced = cleaned.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace >= Math.floor(maxChars * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.trimEnd()}…`;
}

function formatHpPercent(bossState: Pick<BossStateRecord, 'current_hp' | 'max_hp'>): string {
  if (bossState.max_hp <= 0) return '0%';
  const ratio = Math.max(0, Math.min(1, bossState.current_hp / bossState.max_hp));
  const pct = ratio * 100;
  if (pct === 0) return '0%';
  if (pct < 1) return `${pct.toFixed(1)}%`;
  if (pct >= 99.95) return '100%';
  return `${Math.round(pct)}%`;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Selects the Sky Oracle's emotional state based on live boss HP, shield state, and server damage.
 * Priority: cracking (<25% HP) -> furious (shield broken) -> awestruck (huge damage) -> mocking.
 */
export function selectOracleMood(
  bossState: Pick<BossStateRecord, 'current_hp' | 'max_hp' | 'current_armor' | 'shatter_until'>,
  topLeaderboard: ReadonlyArray<Pick<OracleLeaderboardEntry, 'total_damage'>>,
  now: number
): OracleMood {
  const hpRatio = bossState.max_hp > 0 ? bossState.current_hp / bossState.max_hp : 1;
  if (hpRatio < 0.25) {
    return 'cracking';
  }

  if (isBossShieldBroken(bossState, now)) {
    return 'furious';
  }

  const totalTopDamage = topLeaderboard.reduce(
    (sum, entry) => sum + (Number.isFinite(entry.total_damage) && entry.total_damage > 0 ? entry.total_damage : 0),
    0
  );
  if (totalTopDamage >= ORACLE_AWESTRUCK_DAMAGE_THRESHOLD) {
    return 'awestruck';
  }

  return 'mocking';
}

/**
 * Deterministic $0 Vietnamese Thiên Đạo taunt generator referencing live top player, guild, vault, and HP%.
 */
export function generateDeterministicOracleTaunt(params: {
  vaultId: number;
  vaultName: string;
  hpPercentText: string;
  mood: OracleMood;
  targetName: string;
  topGuild: string;
  now: number;
}): string {
  const name = sanitizeInlineText(params.targetName, 'Vạn Dân Thợ Rèn', 22);
  const guild = sanitizeInlineText(params.topGuild, 'Vạn Dân', 16);
  const vault = sanitizeInlineText(params.vaultName, `Tầng ${params.vaultId}`, 18);
  const hp = params.hpPercentText;

  const index = hashSeed([name, guild, hp, Math.floor(params.now / ORACLE_CACHE_TTL_MS)].join('|')) % 3;
  const voice = VAULT_VOICES[params.vaultId - 1] ?? VAULT_VOICES[0];
  const line = voice[index] + ' ' + MOOD_LINES[params.mood];
  return clampTauntText(vault + ' · ' + hp + '. ' + name + ' (' + guild + '). ' + line);
}

const VAULT_VOICES = [
  ['Sắt vẫn lạnh.', 'Không một vết lõm.', 'Mây sắt không dời.'],
  ['Đồng xanh ngủ nghìn năm.', 'Rỉ đồng rơi thành lớp.', 'Đồng cổ giữ dấu búa.'],
  ['Sét chạy dọc cán búa.', 'Giữ chặt chuôi.', 'Tiếng sấm đến trước.'],
  ['Băng ngậm tiếng đe.', 'Hơi thở hóa sương.', 'Tuyết phủ miệng lò.'],
  ['Thép chảy dưới chân.', 'Tro đỏ bám vào phổi.', 'Lửa liếm tới chuôi.'],
  ['Đáy biển nuốt tiếng búa.', 'Nước đen tràn vào lò.', 'Triều dâng trên đe.'],
  ['Gió đổi hướng.', 'Quẻ vừa đảo chiều.', 'Gió giấu một nhịp.'],
  ['Không còn tiếng vọng.', 'Bóng búa biến mất.', 'Khoảng không khép lại.'],
  ['Tám tầng đã đổ.', 'Vạn lò chờ một tiếng.', 'Đây là tầng cuối.'],
];

const MOOD_LINES: Record<OracleMood, string> = {
  mocking: 'Vẫn thiếu lực.',
  furious: 'Đến lượt trời đánh.',
  cracking: 'Vết nứt đã chạm lõi.',
  awestruck: 'Ta nhớ nhát búa này.',
};

function buildGeminiOraclePrompt(params: {
  vaultId: number;
  vaultName: string;
  hpPercentText: string;
  mood: OracleMood;
  targetName: string;
  topGuild: string;
}): string {
  const moodDirective: Record<OracleMood, string> = {
    mocking: 'lạnh và kiệm lời',
    furious: 'thịnh nộ vì hộ giáp vừa bị phá vỡ',
    cracking: 'bàng hoàng, lo sợ vì vòm trời sắp sụp đổ',
    awestruck: 'kinh ngạc và dè chừng trước sát thương khổng lồ của phàm nhân',
  };

  return [
    'Lời Thiên Đạo trong Phá Trời. Dùng hình ảnh vật chất, không sáo ngữ, không xưng hô cổ trang, không dấu cảm thán.',
    'Giọng tầng này gợi theo ' + (VAULT_VOICES[params.vaultId - 1] ?? VAULT_VOICES[0]).join(' '),
    `Hãy viết ĐÚNG 1 câu thoại tiếng Việt (tối đa 110 ký tự, không dấu ngoặc kép, không emoji, không markdown).`,
    `Sắc thái: ${moodDirective[params.mood]}.`,
    `Bắt buộc nhắc đến tên tầng "${params.vaultName}" (còn ${params.hpPercentText} máu), cao thủ đứng đầu "${params.targetName}" và tông môn "${params.topGuild}".`,
  ].join(' ');
}

async function generateTauntWithGemini(
  apiKey: string,
  fetchFn: FetchLike,
  prompt: string,
  timeoutMs: number
): Promise<string | null> {
  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      controller.abort();
      reject(new Error('Gemini Oracle timeout'));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetchFn(GEMINI_FLASH_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 80,
            temperature: 0.9,
          },
        }),
        signal: controller.signal,
      }),
      timeoutPromise,
    ]);

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      return null;
    }

    const rawText = parts
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join(' ')
      .trim();

    if (!rawText) {
      return null;
    }

    const clamped = clampTauntText(rawText, ORACLE_MAX_TAUNT_CHARS);
    return clamped.length > 0 ? clamped : null;
  } catch {
    return null;
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

async function readCachedOracleTaunt(
  env: OracleEnv,
  vaultId: number,
  memoryStore: OracleMemoryStore
): Promise<OracleTauntRecord | null> {
  if (env.DB) {
    const row = await env.DB.prepare(
      'SELECT vault_id, taunt, mood, target_name, source, generated_at FROM oracle_taunts WHERE vault_id = ?'
    )
      .bind(vaultId)
      .first<OracleTauntRecord>();
    return row ?? null;
  }

  const cached = memoryStore.oracleTaunts[vaultId];
  return cached ? { ...cached } : null;
}

async function writeCachedOracleTaunt(
  env: OracleEnv,
  record: OracleTauntRecord,
  memoryStore: OracleMemoryStore
): Promise<void> {
  if (env.DB) {
    await env.DB.prepare(
      `
      INSERT INTO oracle_taunts (vault_id, taunt, mood, target_name, source, generated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(vault_id) DO UPDATE SET
        taunt = excluded.taunt,
        mood = excluded.mood,
        target_name = excluded.target_name,
        source = excluded.source,
        generated_at = excluded.generated_at
    `
    )
      .bind(
        record.vault_id,
        record.taunt,
        record.mood,
        record.target_name,
        record.source,
        record.generated_at
      )
      .run();
    return;
  }

  memoryStore.oracleTaunts[record.vault_id] = { ...record };
}

export async function getOrGenerateOracleTaunt(
  env: OracleEnv,
  deps: OracleDeps,
  bossState: BossStateRecord,
  topLeaderboard: ReadonlyArray<OracleLeaderboardEntry>
): Promise<OracleTauntResult> {
  const now = deps.now ? deps.now() : Date.now();
  const fetchFn = deps.fetch ?? fetch;
  const memoryStore = deps.memoryStore ?? fallbackOracleMemory;
  const timeoutMs = deps.timeoutMs ?? ORACLE_GEMINI_TIMEOUT_MS;

  const cached = await readCachedOracleTaunt(env, bossState.vault_id, memoryStore);
  const hasRawGuildSlug = cached ? /\bguild_[a-z0-9_]+\b/i.test(cached.taunt) : false;
  if (
    cached &&
    !hasRawGuildSlug &&
    now >= cached.generated_at &&
    now - cached.generated_at < ORACLE_CACHE_TTL_MS
  ) {
    return {
      vaultId: bossState.vault_id,
      vaultName: bossState.name,
      taunt: cached.taunt,
      mood: normalizeMood(cached.mood),
      targetName: cached.target_name,
      source: 'cache',
      generatedAt: cached.generated_at,
    };
  }

  const mood = selectOracleMood(bossState, topLeaderboard, now);
  const topPlayer = topLeaderboard[0];
  const targetName = sanitizeInlineText(topPlayer?.player_name ?? '', 'Vạn Dân Thợ Rèn', 64);
  const topGuild = resolveGuildDisplayName(topPlayer?.guild_id);
  const hpPercentText = formatHpPercent(bossState);

  let taunt: string | null = null;
  let source: 'ai' | 'fallback' = 'fallback';

  const geminiKey = env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const prompt = buildGeminiOraclePrompt({
      vaultId: bossState.vault_id,
      vaultName: bossState.name,
      hpPercentText,
      mood,
      targetName,
      topGuild,
    });
    const aiText = await generateTauntWithGemini(geminiKey, fetchFn, prompt, timeoutMs);
    if (aiText) {
      taunt = aiText;
      source = 'ai';
    }
  }

  if (!taunt) {
    taunt = generateDeterministicOracleTaunt({
      vaultId: bossState.vault_id,
      vaultName: bossState.name,
      hpPercentText,
      mood,
      targetName,
      topGuild,
      now,
    });
    source = 'fallback';
  }

  const record: OracleTauntRecord = {
    vault_id: bossState.vault_id,
    taunt,
    mood,
    target_name: targetName,
    source,
    generated_at: now,
  };

  await writeCachedOracleTaunt(env, record, memoryStore);

  return {
    vaultId: bossState.vault_id,
    vaultName: bossState.name,
    taunt,
    mood,
    targetName,
    source,
    generatedAt: now,
  };
}

function mapChronicleRecordToEntry(row: ChronicleRecord): ChronicleEntry {
  return {
    id: row.id,
    vaultId: row.vault_id,
    vaultName: row.vault_name,
    lastHitPlayer: row.last_hit_player,
    topGuild: row.top_guild,
    totalContributors: row.total_contributors,
    chronicleText: row.chronicle_text,
    shatteredAt: row.shattered_at,
  };
}

export function buildDefaultChronicleText(params: {
  vaultId: number;
  vaultName: string;
  lastHitPlayer: string;
  topGuild: string;
  totalContributors: number;
}): string {
  const player = sanitizeInlineText(params.lastHitPlayer, 'Thợ Rèn Ẩn Danh', 64);
  const guild = sanitizeInlineText(params.topGuild, 'Vạn Dân', 48);
  const contributors = Math.max(1, Math.floor(params.totalContributors));
  return `Tầng ${params.vaultId} · ${params.vaultName} đã sụp đổ! ${player} tung đòn kết liễu cùng ${contributors} Thợ Rèn, đưa Tông Môn ${guild} khắc tên vào Thiên Đạo Sử Ký.`;
}

export async function recordVaultChronicle(
  env: OracleEnv,
  deps: OracleDeps,
  params: RecordVaultChronicleParams
): Promise<ChronicleEntry> {
  const now = params.shatteredAt ?? (deps.now ? deps.now() : Date.now());
  const memoryStore = deps.memoryStore ?? fallbackOracleMemory;

  const vaultName = sanitizeInlineText(params.vaultName, `Tầng ${params.vaultId}`, 64);
  const lastHitPlayer = sanitizeInlineText(params.lastHitPlayer, 'Thợ Rèn Ẩn Danh', 64);
  const topGuild = resolveGuildDisplayName(params.topGuild);
  const totalContributors = Math.max(1, Math.floor(params.totalContributors));
  const chronicleText =
    params.chronicleText && params.chronicleText.trim().length > 0
      ? sanitizeInlineText(params.chronicleText, '', 280)
      : buildDefaultChronicleText({
          vaultId: params.vaultId,
          vaultName,
          lastHitPlayer,
          topGuild,
          totalContributors,
        });

  if (env.DB) {
    const res = await env.DB.prepare(
      `
      INSERT INTO chronicles (
        vault_id, vault_name, last_hit_player, top_guild, total_contributors, chronicle_text, shattered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    )
      .bind(
        params.vaultId,
        vaultName,
        lastHitPlayer,
        topGuild,
        totalContributors,
        chronicleText,
        now
      )
      .run();

    const insertedId = Number(res.meta?.last_row_id ?? 0);
    return {
      id: insertedId,
      vaultId: params.vaultId,
      vaultName,
      lastHitPlayer,
      topGuild,
      totalContributors,
      chronicleText,
      shatteredAt: now,
    };
  }

  const nextId =
    memoryStore.chronicles.reduce((maxId, item) => Math.max(maxId, item.id), 0) + 1;
  const record: ChronicleRecord = {
    id: nextId,
    vault_id: params.vaultId,
    vault_name: vaultName,
    last_hit_player: lastHitPlayer,
    top_guild: topGuild,
    total_contributors: totalContributors,
    chronicle_text: chronicleText,
    shattered_at: now,
  };
  memoryStore.chronicles.push(record);
  return mapChronicleRecordToEntry(record);
}

export async function listChronicles(
  env: OracleEnv,
  deps: OracleDeps,
  limit: number = 20
): Promise<ChronicleEntry[]> {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 20;
  const memoryStore = deps.memoryStore ?? fallbackOracleMemory;

  if (env.DB) {
    const { results } = await env.DB.prepare(
      `
      SELECT id, vault_id, vault_name, last_hit_player, top_guild, total_contributors, chronicle_text, shattered_at
      FROM chronicles
      ORDER BY shattered_at DESC, id DESC
      LIMIT ?
    `
    )
      .bind(safeLimit)
      .all<ChronicleRecord>();
    return (results || []).map(mapChronicleRecordToEntry);
  }

  return [...memoryStore.chronicles]
    .sort((a, b) => b.shattered_at - a.shattered_at || b.id - a.id)
    .slice(0, safeLimit)
    .map(mapChronicleRecordToEntry);
}
