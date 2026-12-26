import type {
  RawTikTokChatPayload,
  RawTikTokGiftPayload,
  RawTikTokLikePayload,
  RawTikTokSocialPayload,
  RawTikTokUser,
  SectId,
  TikTokBridgeEvent,
} from './types.js';

export const LIKE_BATCH_WINDOW_MS = 250;
export const GIFT_STREAK_TTL_MS = 60_000;
const MAX_COMMENT_LENGTH = 140;
const MAX_NAME_LENGTH = 36;

// Profanity rules: carefully chosen so legitimate Vietnamese words
// ("lớn", "cách", "đủ", "dù", "lôi", "hỏa", "trọng", "huyền") are never false-positived.
const PROFANITY_PATTERNS: RegExp[] = [
  // English profanity / slurs
  /\b(fuck(?:ing|er|ed|s)?|motherfucker|shit(?:ty|ting|s)?|bitch(?:es|ing)?|asshole|bullshit|cunt|slut|whore|dickhead|nigg(?:er|a)s?|faggot|porn|hentai)\b/giu,
  // Vietnamese accented profanity
  /(?<![\p{L}\p{N}])(địt|đụ|lồn|cặc|buồi|đéo|đĩ|chó\s+đẻ|súc\s+vật|mẹ\s+mày|con\s+mẹ|đồ\s+chó|óc\s+chó|vãi\s+lồn|vãi\s+cặc)(?![\p{L}\p{N}])/giu,
  // Unambiguous Vietnamese ASCII slang / abbreviations
  /(?<![\p{L}\p{N}])(ditme|dit\s+me|duma|du\s+ma|dume|du\s+me|dm|dmm|dcm|dcmm|đm|đmm|đcm|đcmm|vcl|vkl|vl|clm|clmm|cak|cmm|cmnr|occho|sucvat|chode)(?![\p{L}\p{N}])/giu,
];

/**
 * Removes Vietnamese diacritics for keyword matching while preserving ASCII text.
 */
export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Strips HTML tags, dangerous XSS characters, control characters,
 * collapses whitespace, and masks Vietnamese/English profanity.
 */
export function sanitizeText(raw: string, maxLength: number = MAX_COMMENT_LENGTH): string {
  if (!raw || typeof raw !== 'string') return '';

  // Remove script/style blocks completely first
  let cleaned = raw
    .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Strip all remaining HTML tags
    .replace(/<[^>]*>/g, ' ')
    // Remove leftover angle brackets & javascript: URIs
    .replace(/[<>]/g, '')
    .replace(/javascript\s*:/gi, '')
    // Strip ASCII control characters & zero-width obfuscators
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const pattern of PROFANITY_PATTERNS) {
    cleaned = cleaned.replace(pattern, '***');
  }

  if (cleaned.length > maxLength) {
    cleaned = `${cleaned.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
  }

  return cleaned;
}

export interface ParsedChatCommand {
  sect?: SectId;
  isStrikeCommand: boolean;
}

/**
 * Parses TikTok viewer chat for sect picks (1/2/3/4 or loi/hoa/trong/huyen)
 * and strike commands (!pha, pha, dap, bua, 1, 2, 3, 4).
 */
export function parseChatCommand(comment: string): ParsedChatCommand {
  const normalized = stripVietnameseDiacritics(comment)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return { isStrikeCommand: false };
  }

  // Extract token list (keeping leading ! for !pha / !1 style commands)
  const tokens = normalized
    .replace(/[.,;:?()[\]{}"'~`]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let sect: SectId | undefined;
  let isStrikeCommand = false;

  for (const [i, rawTok] of tokens.entries()) {
    const tok = rawTok.startsWith('!') || rawTok.startsWith('/') ? rawTok.slice(1) : rawTok;

    if (!sect) {
      if (tok === '1' || tok === 'loi' || tok === 'thunder') {
        sect = 'thunder';
        isStrikeCommand = true;
      } else if (tok === '2' || tok === 'hoa' || tok === 'viem' || (tok === 'xich' && tokens[i + 1] === 'lo') || tok === 'fire') {
        sect = 'fire';
        isStrikeCommand = true;
      } else if (tok === '3' || tok === 'trong' || (tok === 'tran' && tokens[i + 1] === 'nhac') || tok === 'gravity') {
        sect = 'gravity';
        isStrikeCommand = true;
      } else if (tok === '4' || tok === 'huyen' || tok === 'mystic') {
        sect = 'mystic';
        isStrikeCommand = true;
      }
    }

    if (
      rawTok === '!pha' ||
      tok === 'pha' ||
      tok === 'dap' ||
      tok === 'bua' ||
      tok === '1' ||
      tok === '2' ||
      tok === '3' ||
      tok === '4'
    ) {
      isStrikeCommand = true;
    }
  }

  return { sect, isStrikeCommand };
}

function extractUserFields(
  payload: {
    userId?: string | number | bigint;
    uniqueId?: string;
    nickname?: string;
    profilePictureUrl?: string;
    user?: RawTikTokUser;
  }
): { userId: string; uniqueId: string; nickname: string; avatarUrl?: string } {
  const u = payload.user;
  const rawUserId = payload.userId ?? u?.userId ?? payload.uniqueId ?? u?.uniqueId ?? 'anon';
  const rawUniqueId = payload.uniqueId ?? u?.uniqueId ?? String(rawUserId);
  const rawNickname = payload.nickname ?? u?.nickname ?? rawUniqueId;
  const rawAvatar =
    payload.profilePictureUrl ??
    u?.profilePictureUrl ??
    u?.profilePicture?.url?.[0];

  const uniqueId = sanitizeText(String(rawUniqueId), MAX_NAME_LENGTH) || 'viewer';
  const nickname = sanitizeText(String(rawNickname), MAX_NAME_LENGTH) || uniqueId;
  const avatarUrl =
    typeof rawAvatar === 'string' && /^https?:\/\//i.test(rawAvatar) ? rawAvatar : undefined;

  return {
    userId: String(rawUserId),
    uniqueId,
    nickname,
    avatarUrl,
  };
}

interface StreakRecord {
  lastCount: number;
  updatedAt: number;
}

interface LikeBucketUser {
  uniqueId: string;
  nickname: string;
  count: number;
}

export interface EventNormalizerOptions {
  likeBatchWindowMs?: number;
  giftStreakTtlMs?: number;
  now?: () => number;
  onEmit?: (event: TikTokBridgeEvent) => void;
}

export class EventNormalizer {
  private readonly likeBatchWindowMs: number;
  private readonly giftStreakTtlMs: number;
  private readonly now: () => number;
  private readonly onEmit?: (event: TikTokBridgeEvent) => void;

  private readonly streakMap = new Map<string, StreakRecord>();
  private likeTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingLikeCount = 0;
  private latestTotalLikes = 0;
  private readonly likeContributors = new Map<string, LikeBucketUser>();

  constructor(options: EventNormalizerOptions = {}) {
    this.likeBatchWindowMs = options.likeBatchWindowMs ?? LIKE_BATCH_WINDOW_MS;
    this.giftStreakTtlMs = options.giftStreakTtlMs ?? GIFT_STREAK_TTL_MS;
    this.now = options.now ?? (() => Date.now());
    this.onEmit = options.onEmit;
  }

  public normalizeChat(raw: RawTikTokChatPayload): TikTokBridgeEvent | null {
    const user = extractUserFields(raw);
    const comment = sanitizeText(raw.comment ?? '', MAX_COMMENT_LENGTH);
    if (!comment) return null;

    const parsed = parseChatCommand(comment);
    const event: TikTokBridgeEvent = {
      type: 'chat',
      userId: user.userId,
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      comment,
      ...(parsed.sect ? { sect: parsed.sect } : {}),
      isStrikeCommand: parsed.isStrikeCommand,
      timestamp: this.now(),
    };

    this.onEmit?.(event);
    return event;
  }

  /**
   * Deduplicates TikTok gift streaks (`giftType === 1`) by `${userId}_${giftId}`.
   * Computes `deltaCount = Math.max(0, repeatCount - prevCount)` so combos are never double-counted.
   * Clears streak key on `repeatEnd` or after 60s TTL.
   */
  public normalizeGift(raw: RawTikTokGiftPayload): TikTokBridgeEvent | null {
    const nowMs = this.now();
    this.pruneExpiredStreaks(nowMs);

    const user = extractUserFields(raw);
    const giftId = Number(raw.giftId ?? 0);
    if (!Number.isFinite(giftId) || giftId <= 0) return null;

    const rawGiftName =
      raw.giftName ??
      raw.giftDetails?.giftName ??
      raw.extendedGiftInfo?.name ??
      `Gift #${giftId}`;
    const giftName = sanitizeText(rawGiftName, 48) || `Gift #${giftId}`;

    const rawGiftPic =
      raw.giftPictureUrl ??
      raw.giftDetails?.giftImage?.url?.[0] ??
      raw.extendedGiftInfo?.icon?.url_list?.[0] ??
      raw.extendedGiftInfo?.image?.url_list?.[0];
    const giftPictureUrl =
      typeof rawGiftPic === 'string' && /^https?:\/\//i.test(rawGiftPic) ? rawGiftPic : undefined;

    const giftType = Number(raw.giftType ?? raw.giftDetails?.giftType ?? 0);
    const isStreakable = giftType === 1;
    const totalRepeatCount = Math.max(1, Math.floor(Number(raw.repeatCount ?? 1)));
    const diamondCost = Math.max(
      0,
      Number(raw.diamondCount ?? raw.giftDetails?.diamondCount ?? raw.extendedGiftInfo?.diamond_count ?? 0)
    );
    const isStreakEnd = isStreakable ? Boolean(raw.repeatEnd) : true;

    const streakKey = `${user.userId}_${giftId}`;
    let deltaCount = totalRepeatCount;

    if (isStreakable) {
      const existing = this.streakMap.get(streakKey);
      const isFresh = existing && nowMs - existing.updatedAt <= this.giftStreakTtlMs;
      let prevCount = 0;

      if (isFresh) {
        const isNewStreakAfterMissedEnd =
          totalRepeatCount === 1 && nowMs - existing.updatedAt > 2_000;
        if (isNewStreakAfterMissedEnd) {
          prevCount = 0;
        } else {
          // Includes stale/out-of-order packets (totalRepeatCount < existing.lastCount) -> deltaCount becomes 0
          prevCount = existing.lastCount;
        }
      }

      deltaCount = Math.max(0, totalRepeatCount - prevCount);

      if (isStreakEnd) {
        this.streakMap.delete(streakKey);
      } else {
        // Suppress duplicate or stale/out-of-order intermediate packets without lowering lastCount
        if (deltaCount === 0) {
          return null;
        }
        this.streakMap.set(streakKey, {
          lastCount: Math.max(prevCount, totalRepeatCount),
          updatedAt: nowMs,
        });
      }
    } else {
      this.streakMap.delete(streakKey);
    }

    const event: TikTokBridgeEvent = {
      type: 'gift',
      userId: user.userId,
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      giftId,
      giftName,
      ...(giftPictureUrl ? { giftPictureUrl } : {}),
      deltaCount,
      totalRepeatCount,
      diamondCost,
      giftTier: giftTier(diamondCost),
      isStreakEnd,
      timestamp: nowMs,
    };

    this.onEmit?.(event);
    return event;
  }

  /**
   * Aggregates rapid `like` bursts into one `like_batch` every 250ms with top 3 contributors.
   */
  public ingestLike(raw: RawTikTokLikePayload): void {
    const user = extractUserFields(raw);
    const deltaLikes = Math.max(1, Math.floor(Number(raw.likeCount ?? 1)));
    const reportedTotal = Number(raw.totalLikeCount ?? 0);

    this.pendingLikeCount += deltaLikes;
    this.latestTotalLikes = Math.max(
      this.latestTotalLikes + deltaLikes,
      Number.isFinite(reportedTotal) ? reportedTotal : 0
    );

    const existing = this.likeContributors.get(user.uniqueId);
    if (existing) {
      existing.count += deltaLikes;
      existing.nickname = user.nickname;
    } else {
      this.likeContributors.set(user.uniqueId, {
        uniqueId: user.uniqueId,
        nickname: user.nickname,
        count: deltaLikes,
      });
    }

    if (!this.likeTimer) {
      this.likeTimer = setTimeout(() => {
        this.flushLikes();
      }, this.likeBatchWindowMs);
    }
  }

  public flushLikes(): TikTokBridgeEvent | null {
    if (this.likeTimer) {
      clearTimeout(this.likeTimer);
      this.likeTimer = null;
    }

    if (this.pendingLikeCount <= 0) {
      return null;
    }

    const topUsers = Array.from(this.likeContributors.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((u) => ({
        uniqueId: u.uniqueId,
        nickname: u.nickname,
        count: u.count,
      }));

    const event: TikTokBridgeEvent = {
      type: 'like_batch',
      count: this.pendingLikeCount,
      totalLikes: this.latestTotalLikes,
      topUsers,
      timestamp: this.now(),
    };

    this.pendingLikeCount = 0;
    this.likeContributors.clear();

    this.onEmit?.(event);
    return event;
  }

  public normalizeSocial(kind: 'follow' | 'share', raw: RawTikTokSocialPayload): TikTokBridgeEvent {
    const user = extractUserFields(raw);
    const event: TikTokBridgeEvent = {
      type: kind,
      userId: user.userId,
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      timestamp: this.now(),
    };

    this.onEmit?.(event);
    return event;
  }

  public getActiveStreakCount(): number {
    this.pruneExpiredStreaks(this.now());
    return this.streakMap.size;
  }

  public dispose(): void {
    if (this.likeTimer) {
      clearTimeout(this.likeTimer);
      this.likeTimer = null;
    }
    this.pendingLikeCount = 0;
    this.likeContributors.clear();
    this.streakMap.clear();
  }

  private pruneExpiredStreaks(nowMs: number): void {
    for (const [key, rec] of this.streakMap.entries()) {
      if (nowMs - rec.updatedAt > this.giftStreakTtlMs) {
        this.streakMap.delete(key);
      }
    }
  }
}

export function giftTier(cost: number) {
  return cost >= 100 ? 'counter' : cost >= 10 ? 'surge' : 'break';
}
