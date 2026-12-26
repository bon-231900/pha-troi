import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIVE_ROOM_MAX_VIEWERS,
  LIVE_SHARD_BASE_HP,
  LIVE_SHARD_BREAK_SERVER_BONUS_DMG,
  LIVE_SHARD_BREAK_XP,
  LIVE_SHARD_HP_STEP,
  LIVE_SHARD_MAX_HP,
  LiveRoomProgression,
  getLiveAutoStrikeDamage,
  getLiveRoomDamageMultiplier,
  getLiveShardMaxHp,
  resolveLiveRoomMilestone,
  xpRequiredForLiveLevel,
} from './liveRoomProgression';

test('liveRoomProgression scales XP curve, damage multiplier, and weapon tier milestones', () => {
  const room = new LiveRoomProgression();
  const initial = room.getSnapshot();

  assert.equal(initial.level, 1);
  assert.equal(initial.xpForNextLevel, 300);
  assert.equal(initial.damageMultiplier, 1);
  assert.equal(initial.weaponTier, 'weapon_tier_1');
  assert.equal(initial.milestoneTitle, 'Thiết Chùy Sơ Khai');

  // Reach Lv.2 cleanly
  const lv2 = room.addXp(300);
  assert.equal(lv2.leveledUp, true);
  assert.equal(lv2.snapshot.level, 2);
  assert.equal(lv2.snapshot.damageMultiplier, getLiveRoomDamageMultiplier(2));
  assert.equal(lv2.milestoneUnlocked, null);

  // Reach Lv.3 and unlock Đồng Cổ Thần Chùy (weapon_tier_2)
  const lv3 = room.addXp(xpRequiredForLiveLevel(2));
  assert.equal(lv3.leveledUp, true);
  assert.equal(lv3.snapshot.level, 3);
  assert.equal(lv3.snapshot.weaponTier, 'weapon_tier_2');
  assert.equal(lv3.milestoneUnlocked?.title, 'Đồng Cổ Thần Chùy');
  assert.ok(getLiveAutoStrikeDamage(3) > getLiveAutoStrikeDamage(1));

  // Lv.10 unlocks weapon_tier_3
  assert.equal(resolveLiveRoomMilestone(10).weaponTier, 'weapon_tier_3');
});

test('liveRoomProgression ranks Top 3 viewers, detects #1 overtake, and bounds memory', () => {
  const room = new LiveRoomProgression();

  const first = room.recordViewerContribution({
    uniqueId: 'u_a',
    nickname: 'Kỹ Sư Lỏ',
    damage: 2_000,
    xpGain: 65,
    sect: 'thunder',
    now: 1000,
  });
  assert.equal(first.newLeader, null);
  assert.equal(first.snapshot.topViewers.length, 1);
  assert.equal(first.snapshot.topViewers[0].nickname, 'Kỹ Sư Lỏ');

  const overtake = room.recordViewerContribution({
    uniqueId: 'u_b',
    nickname: 'Nam Phong',
    damage: 3_500,
    xpGain: 120,
    sect: 'fire',
    now: 2000,
  });
  assert.equal(overtake.newLeader?.uniqueId, 'u_b');
  assert.equal(overtake.snapshot.topViewers[0].uniqueId, 'u_b');
  assert.equal(overtake.snapshot.topViewers[1].uniqueId, 'u_a');

  // Add > LIVE_ROOM_MAX_VIEWERS low-damage viewers and verify eviction keeps Top 3 intact
  for (let i = 0; i < LIVE_ROOM_MAX_VIEWERS + 20; i++) {
    room.recordViewerContribution({
      uniqueId: `crowd_${i}`,
      nickname: `Viewer ${i}`,
      damage: 50 + i,
      xpGain: 5,
      now: 3000 + i,
    });
  }

  const finalSnap = room.getSnapshot();
  assert.equal(finalSnap.uniqueContributors, LIVE_ROOM_MAX_VIEWERS);
  assert.equal(finalSnap.topViewers.length, 3);
  assert.equal(finalSnap.topViewers[0].uniqueId, 'u_b');
  assert.equal(finalSnap.topViewers[1].uniqueId, 'u_a');
});

test('liveRoomProgression Hot Seal Shard HP curve, deduction, exact break, multi-shard overflow, and reset', () => {
  // Verify HP scaling and cap
  assert.equal(getLiveShardMaxHp(0), LIVE_SHARD_BASE_HP);
  assert.equal(getLiveShardMaxHp(1), 15_000);
  assert.equal(getLiveShardMaxHp(2), 15_000 + LIVE_SHARD_HP_STEP);
  assert.equal(getLiveShardMaxHp(10), LIVE_SHARD_MAX_HP);
  assert.equal(getLiveShardMaxHp(25), LIVE_SHARD_MAX_HP);

  const room = new LiveRoomProgression();
  const initial = room.getSnapshot();
  assert.equal(initial.shardIndex, 1);
  assert.equal(initial.shardHp, LIVE_SHARD_BASE_HP);
  assert.equal(initial.shardMaxHp, LIVE_SHARD_BASE_HP);
  assert.equal(initial.shardHpPct, 100);
  assert.equal(initial.shardsBroken, 0);

  // addXp returns zero shard break metadata and does not alter shard HP
  const xpOnly = room.addXp(50);
  assert.equal(xpOnly.shardsBrokenNow, 0);
  assert.equal(xpOnly.shardBonusServerDamage, 0);
  assert.equal(xpOnly.snapshot.shardHp, LIVE_SHARD_BASE_HP);

  // Partial shard deduction via applyShardDamage
  const chip = room.applyShardDamage(3_000, 10);
  assert.equal(chip.shardsBrokenNow, 0);
  assert.equal(chip.shardBonusServerDamage, 0);
  assert.equal(chip.snapshot.shardIndex, 1);
  assert.equal(chip.snapshot.shardHp, 12_000);
  assert.equal(chip.snapshot.shardMaxHp, 15_000);
  assert.equal(chip.snapshot.shardHpPct, 80);
  assert.equal(chip.snapshot.shardsBroken, 0);
  assert.equal(chip.snapshot.totalXp, 60);

  // Non-positive / non-finite damage is ignored safely
  const noop = room.applyShardDamage(-500);
  assert.equal(noop.shardsBrokenNow, 0);
  assert.equal(noop.snapshot.shardHp, 12_000);
  const nanNoop = room.applyShardDamage(Number.NaN);
  assert.equal(nanNoop.shardsBrokenNow, 0);
  assert.equal(nanNoop.snapshot.shardHp, 12_000);

  // Exact break on Shard #1 (12,000 remaining -> transitions to full Shard #2 = 20,000)
  const exactBreak = room.applyShardDamage(12_000, 20);
  assert.equal(exactBreak.shardsBrokenNow, 1);
  assert.equal(exactBreak.shardBonusServerDamage, LIVE_SHARD_BREAK_SERVER_BONUS_DMG);
  assert.equal(exactBreak.snapshot.shardIndex, 2);
  assert.equal(exactBreak.snapshot.shardHp, 20_000);
  assert.equal(exactBreak.snapshot.shardMaxHp, 20_000);
  assert.equal(exactBreak.snapshot.shardHpPct, 100);
  assert.equal(exactBreak.snapshot.shardsBroken, 1);
  // 60 + 20 + 220 = 300 -> levels up to Lv.2
  assert.equal(exactBreak.snapshot.totalXp, 60 + 20 + LIVE_SHARD_BREAK_XP);
  assert.equal(exactBreak.leveledUp, true);
  assert.equal(exactBreak.snapshot.level, 2);

  // Multi-shard overflow via recordViewerContribution:
  // Shard #2 has 20,000 HP, Shard #3 has 25,000 HP, Shard #4 has 30,000 HP.
  // Dealing 51,000 breaks Shard #2 (20k) + Shard #3 (25k) and leaves Shard #4 at 24,000 / 30,000 (80%).
  const prevTotalXp = exactBreak.snapshot.totalXp;
  const multiBreak = room.recordViewerContribution({
    uniqueId: 'boss_killer',
    nickname: 'Thiên Lôi',
    damage: 51_000,
    xpGain: 100,
    sect: 'thunder',
    now: 5_000,
  });
  assert.equal(multiBreak.shardsBrokenNow, 2);
  assert.equal(multiBreak.shardBonusServerDamage, 2 * LIVE_SHARD_BREAK_SERVER_BONUS_DMG);
  assert.equal(multiBreak.snapshot.shardIndex, 4);
  assert.equal(multiBreak.snapshot.shardHp, 24_000);
  assert.equal(multiBreak.snapshot.shardMaxHp, 30_000);
  assert.equal(multiBreak.snapshot.shardHpPct, 80);
  assert.equal(multiBreak.snapshot.shardsBroken, 3);
  assert.equal(multiBreak.snapshot.totalXp, prevTotalXp + 100 + 2 * LIVE_SHARD_BREAK_XP);
  assert.equal(multiBreak.snapshot.topViewers[0].uniqueId, 'boss_killer');

  // reset() restores initial Seal Shard state
  const afterReset = room.reset();
  assert.equal(afterReset.level, 1);
  assert.equal(afterReset.totalXp, 0);
  assert.equal(afterReset.shardIndex, 1);
  assert.equal(afterReset.shardHp, LIVE_SHARD_BASE_HP);
  assert.equal(afterReset.shardMaxHp, LIVE_SHARD_BASE_HP);
  assert.equal(afterReset.shardHpPct, 100);
  assert.equal(afterReset.shardsBroken, 0);
  assert.equal(afterReset.uniqueContributors, 0);
});
