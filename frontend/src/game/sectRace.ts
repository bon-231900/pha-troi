import type { TikTokSectId } from './tiktokBridgeClient';

export const SECTS = ['thunder', 'fire', 'gravity', 'mystic'] as const;
export type Scores = Record<TikTokSectId, number>;
export const zeroScores = (): Scores => ({ thunder: 0, fire: 0, gravity: 0, mystic: 0 });

// Allocate leftover percentage points by largest remainder, keeping exact scores untouched.
export function racePercentages(scores: Scores) {
  const total = SECTS.reduce((sum, key) => sum + scores[key], 0);
  const result = zeroScores();
  if (total === 0) return result;
  let left = 100;
  const fractions = SECTS.map(key => {
    const share = 100 * scores[key] / total;
    result[key] = Math.floor(share);
    left -= result[key];
    return { key, remainder: share - result[key] };
  });
  fractions.sort((a, b) => b.remainder - a.remainder);
  for (const { key } of fractions.slice(0, left)) result[key]++;
  return result;
}

// Count only identifiable contributions. Unattributed likes still damage the vault.
export class SectRace {
  private members = new Map<string, TikTokSectId>();
  private scores = zeroScores();

  select(id: string, sect: TikTokSectId) {
    if (!id || !SECTS.includes(sect)) return;
    this.members.delete(id);
    this.members.set(id, sect);
    if (this.members.size > 4096) this.members.delete(this.members.keys().next().value!);
  }

  credit(id: string, damage: number) {
    const sect = this.members.get(id);
    if (sect && Number.isFinite(damage) && damage > 0) this.scores[sect] += damage;
    return { ...this.scores };
  }

  likes(users: {uniqueId: string; count: number}[], count: number, damage: number) {
    let remaining = count;
    for (const user of users) {
      if (remaining <= 0) break;
      const n = Math.min(remaining, Math.max(0, user.count));
      this.credit(user.uniqueId, damage * n / count);
      remaining -= n;
    }
    return { ...this.scores };
  }
}
