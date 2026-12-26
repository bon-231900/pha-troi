import type { WeaponTierKey } from './modularCutout';
import type { TikTokSectId } from './tiktokBridgeClient';

export const LIVE_ROOM_MAX_VIEWERS = 250;
export const LIVE_ROOM_BASE_XP = 300;
export const LIVE_ROOM_XP_GROWTH = 1.42;
export const LIVE_ROOM_DMG_BONUS_PER_LEVEL = 0.18;

export const LIVE_SHARD_BASE_HP = 15_000;
export const LIVE_SHARD_HP_STEP = 5_000;
export const LIVE_SHARD_MAX_HP = 60_000;
export const LIVE_SHARD_BREAK_XP = 220;
export const LIVE_SHARD_BREAK_SERVER_BONUS_DMG = 15_000;

export interface LiveRoomMilestone {
  minLevel: number;
  title: string;
  weaponTier: WeaponTierKey;
}

export const LIVE_ROOM_MILESTONES: readonly LiveRoomMilestone[] = [
  { minLevel: 1, title: 'Thiết Chùy Sơ Khai', weaponTier: 'weapon_tier_1' },
  { minLevel: 3, title: 'Đồng Cổ Thần Chùy', weaponTier: 'weapon_tier_2' },
  { minLevel: 6, title: 'Xích Diễm Trọng Chùy', weaponTier: 'weapon_tier_2' },
  { minLevel: 10, title: 'Lôi Đình Thiên Chùy', weaponTier: 'weapon_tier_3' },
  { minLevel: 15, title: 'Phá Thiên Thần Khí', weaponTier: 'weapon_tier_3' },
] as const;

export interface LiveViewerContribution {
  uniqueId: string;
  nickname: string;
  sect?: TikTokSectId;
  damage: number;
  strikes: number;
  lastActiveAt: number;
}

export interface LiveRoomSnapshot {
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  xpProgressPct: number;
  totalXp: number;
  damageMultiplier: number;
  autoStrikeDamage: number;
  milestoneTitle: string;
  weaponTier: WeaponTierKey;
  topViewers: LiveViewerContribution[];
  uniqueContributors: number;
  shardIndex: number;
  shardHp: number;
  shardMaxHp: number;
  shardHpPct: number;
  shardsBroken: number;
}

export interface LiveRoomUpdateResult {
  snapshot: LiveRoomSnapshot;
  leveledUp: boolean;
  previousLevel: number;
  milestoneUnlocked: LiveRoomMilestone | null;
  newLeader: LiveViewerContribution | null;
  shardsBrokenNow: number;
  shardBonusServerDamage: number;
}

export function getLiveShardMaxHp(shardIndex: number): number {
  const safeIndex = Math.max(1, Math.floor(Number.isFinite(shardIndex) ? shardIndex : 1));
  return Math.min(LIVE_SHARD_MAX_HP, LIVE_SHARD_BASE_HP + (safeIndex - 1) * LIVE_SHARD_HP_STEP);
}

export function xpRequiredForLiveLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.round(LIVE_ROOM_BASE_XP * Math.pow(LIVE_ROOM_XP_GROWTH, safeLevel - 1));
}

export function resolveLiveRoomMilestone(level: number): LiveRoomMilestone {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  let matched = LIVE_ROOM_MILESTONES[0];
  for (const milestone of LIVE_ROOM_MILESTONES) {
    if (safeLevel >= milestone.minLevel) {
      matched = milestone;
    }
  }
  return matched;
}

export function getLiveRoomDamageMultiplier(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Number((1 + (safeLevel - 1) * LIVE_ROOM_DMG_BONUS_PER_LEVEL).toFixed(2));
}

export function getLiveAutoStrikeDamage(level: number): number {
  return Math.round(140 * getLiveRoomDamageMultiplier(level));
}

export class LiveRoomProgression {
  private level = 1;
  private xpInLevel = 0;
  private totalXp = 0;
  private currentLeaderId: string | null = null;
  private readonly viewers = new Map<string, LiveViewerContribution>();
  private shardIndex = 1;
  private shardHp = LIVE_SHARD_BASE_HP;
  private shardsBroken = 0;

  public reset(): LiveRoomSnapshot {
    this.level = 1;
    this.xpInLevel = 0;
    this.totalXp = 0;
    this.currentLeaderId = null;
    this.viewers.clear();
    this.shardIndex = 1;
    this.shardHp = LIVE_SHARD_BASE_HP;
    this.shardsBroken = 0;
    return this.getSnapshot();
  }

  public getLevel(): number {
    return this.level;
  }

  public getDamageMultiplier(): number {
    return getLiveRoomDamageMultiplier(this.level);
  }

  public addXp(xpGain: number): LiveRoomUpdateResult {
    const safeXp = Number.isFinite(xpGain) && xpGain > 0 ? Math.round(xpGain) : 0;
    const previousLevel = this.level;
    const prevMilestone = resolveLiveRoomMilestone(previousLevel);

    if (safeXp > 0) {
      this.totalXp += safeXp;
      this.xpInLevel += safeXp;

      let needed = xpRequiredForLiveLevel(this.level);
      while (this.xpInLevel >= needed) {
        this.xpInLevel -= needed;
        this.level += 1;
        needed = xpRequiredForLiveLevel(this.level);
      }
    }

    const nextMilestone = resolveLiveRoomMilestone(this.level);
    const milestoneUnlocked =
      nextMilestone.minLevel > prevMilestone.minLevel ? nextMilestone : null;

    return {
      snapshot: this.getSnapshot(),
      leveledUp: this.level > previousLevel,
      previousLevel,
      milestoneUnlocked,
      newLeader: null,
      shardsBrokenNow: 0,
      shardBonusServerDamage: 0,
    };
  }

  public applyShardDamage(damage: number, extraXp?: number): LiveRoomUpdateResult {
    const safeDamage = Number.isFinite(damage) && damage > 0 ? Math.round(damage) : 0;
    const safeExtraXp =
      extraXp !== undefined && Number.isFinite(extraXp) && extraXp > 0 ? Math.round(extraXp) : 0;

    let remaining = safeDamage;
    let shardsBrokenNow = 0;

    while (remaining > 0) {
      if (remaining >= this.shardHp) {
        remaining -= this.shardHp;
        shardsBrokenNow += 1;
        this.shardsBroken += 1;
        this.shardIndex += 1;
        this.shardHp = getLiveShardMaxHp(this.shardIndex);
      } else {
        this.shardHp -= remaining;
        remaining = 0;
      }
    }

    const shardBonusServerDamage = shardsBrokenNow * LIVE_SHARD_BREAK_SERVER_BONUS_DMG;
    const xpResult = this.addXp(safeExtraXp + shardsBrokenNow * LIVE_SHARD_BREAK_XP);

    return {
      ...xpResult,
      shardsBrokenNow,
      shardBonusServerDamage,
    };
  }

  public recordViewerContribution(params: {
    uniqueId: string;
    nickname: string;
    damage: number;
    xpGain: number;
    sect?: TikTokSectId;
    strikes?: number;
    now?: number;
  }): LiveRoomUpdateResult {
    const safeId = (params.uniqueId || '').trim();
    const safeName = (params.nickname || safeId || 'Thợ Rèn').trim();
    const safeDamage = Number.isFinite(params.damage) && params.damage > 0 ? Math.round(params.damage) : 0;
    const safeStrikes = Number.isFinite(params.strikes) && (params.strikes ?? 0) > 0
      ? Math.floor(params.strikes!)
      : 1;
    const now = params.now ?? Date.now();

    const prevLeaderId = this.currentLeaderId;

    if (safeId && safeDamage > 0) {
      const existing = this.viewers.get(safeId);
      if (existing) {
        existing.nickname = safeName || existing.nickname;
        if (params.sect) existing.sect = params.sect;
        existing.damage += safeDamage;
        existing.strikes += safeStrikes;
        existing.lastActiveAt = now;
      } else {
        this.evictLowestIfFull();
        this.viewers.set(safeId, {
          uniqueId: safeId,
          nickname: safeName,
          ...(params.sect ? { sect: params.sect } : {}),
          damage: safeDamage,
          strikes: safeStrikes,
          lastActiveAt: now,
        });
      }
    }

    const shardResult = this.applyShardDamage(safeDamage, params.xpGain);
    const top1 = shardResult.snapshot.topViewers[0] ?? null;
    let newLeader: LiveViewerContribution | null = null;

    if (top1) {
      if (prevLeaderId && top1.uniqueId !== prevLeaderId && top1.damage >= 1_500) {
        newLeader = top1;
      }
      this.currentLeaderId = top1.uniqueId;
    }

    return {
      ...shardResult,
      newLeader,
    };
  }

  public getSnapshot(): LiveRoomSnapshot {
    const xpForNextLevel = xpRequiredForLiveLevel(this.level);
    const milestone = resolveLiveRoomMilestone(this.level);
    const shardMaxHp = getLiveShardMaxHp(this.shardIndex);
    const topViewers = Array.from(this.viewers.values())
      .sort((a, b) => b.damage - a.damage || b.lastActiveAt - a.lastActiveAt)
      .slice(0, 3)
      .map((entry) => ({ ...entry }));

    return {
      level: this.level,
      xpInLevel: this.xpInLevel,
      xpForNextLevel,
      xpProgressPct: Math.max(0, Math.min(100, (this.xpInLevel / Math.max(1, xpForNextLevel)) * 100)),
      totalXp: this.totalXp,
      damageMultiplier: getLiveRoomDamageMultiplier(this.level),
      autoStrikeDamage: getLiveAutoStrikeDamage(this.level),
      milestoneTitle: milestone.title,
      weaponTier: milestone.weaponTier,
      topViewers,
      uniqueContributors: this.viewers.size,
      shardIndex: this.shardIndex,
      shardHp: this.shardHp,
      shardMaxHp,
      shardHpPct: Math.max(0, Math.min(100, (this.shardHp / Math.max(1, shardMaxHp)) * 100)),
      shardsBroken: this.shardsBroken,
    };
  }

  private evictLowestIfFull(): void {
    if (this.viewers.size < LIVE_ROOM_MAX_VIEWERS) return;
    let victimKey: string | null = null;
    let lowestDamage = Infinity;
    let oldestTime = Infinity;

    for (const [key, entry] of this.viewers.entries()) {
      if (
        entry.damage < lowestDamage ||
        (entry.damage === lowestDamage && entry.lastActiveAt < oldestTime)
      ) {
        lowestDamage = entry.damage;
        oldestTime = entry.lastActiveAt;
        victimKey = key;
      }
    }

    if (victimKey) {
      this.viewers.delete(victimKey);
    }
  }
}
