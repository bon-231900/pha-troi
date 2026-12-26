import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIVE_ROOM_MAX_VIEWERS,
  LiveRoomProgression,
  getLiveAutoStrikeDamage,
  getLiveRoomDamageMultiplier,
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
