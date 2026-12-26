import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EventNormalizer,
  giftTier,
  parseChatCommand,
  sanitizeText,
} from './eventNormalizer.js';
import type { TikTokBridgeEvent } from './types.js';

test('Gift streak deduplication computes exact delta without double counting', () => {
  let fakeNow = 1_000;
  const emitted: TikTokBridgeEvent[] = [];
  const normalizer = new EventNormalizer({
    now: () => fakeNow,
    onEmit: (e) => emitted.push(e),
  });

  // Streak 1 -> 3 -> 5 -> repeatEnd(5)
  const g1 = normalizer.normalizeGift({
    userId: 'u1',
    uniqueId: 'minh_anh',
    nickname: 'Minh Anh',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 1,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(g1 && g1.type === 'gift');
  assert.equal(g1.deltaCount, 1);
  assert.equal(g1.totalRepeatCount, 1);
  assert.equal(g1.isStreakEnd, false);

  fakeNow += 500;
  const g2 = normalizer.normalizeGift({
    userId: 'u1',
    uniqueId: 'minh_anh',
    nickname: 'Minh Anh',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 3,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(g2 && g2.type === 'gift');
  assert.equal(g2.deltaCount, 2);
  assert.equal(g2.totalRepeatCount, 3);
  assert.equal(g2.isStreakEnd, false);

  // Duplicate packet with same repeatCount should be suppressed
  const gDup = normalizer.normalizeGift({
    userId: 'u1',
    uniqueId: 'minh_anh',
    nickname: 'Minh Anh',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 3,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.equal(gDup, null);

  fakeNow += 500;
  const g3 = normalizer.normalizeGift({
    userId: 'u1',
    uniqueId: 'minh_anh',
    nickname: 'Minh Anh',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 5,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(g3 && g3.type === 'gift');
  assert.equal(g3.deltaCount, 2);

  // Final repeatEnd summary packet (repeatCount=5) has deltaCount=0 and clears streakMap
  fakeNow += 1_000;
  const gEnd = normalizer.normalizeGift({
    userId: 'u1',
    uniqueId: 'minh_anh',
    nickname: 'Minh Anh',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 5,
    repeatEnd: true,
    diamondCount: 1,
  });
  assert.ok(gEnd && gEnd.type === 'gift');
  assert.equal(gEnd.deltaCount, 0);
  assert.equal(gEnd.totalRepeatCount, 5);
  assert.equal(gEnd.isStreakEnd, true);
  assert.equal(normalizer.getActiveStreakCount(), 0);

  // Total deltas across entire streak MUST equal 5 (never 1+3+5+5=14)
  const totalDelta = emitted
    .filter((e): e is Extract<TikTokBridgeEvent, { type: 'gift' }> => e.type === 'gift')
    .reduce((sum, e) => sum + e.deltaCount, 0);
  assert.equal(totalDelta, 5);

  normalizer.dispose();
});

test('Gift streak expires cleanly after 60s TTL', () => {
  let fakeNow = 10_000;
  const normalizer = new EventNormalizer({ now: () => fakeNow });

  const first = normalizer.normalizeGift({
    userId: 'u2',
    uniqueId: 'khoa_vip',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 4,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(first && first.type === 'gift');
  assert.equal(first.deltaCount, 4);
  assert.equal(normalizer.getActiveStreakCount(), 1);

  // Advance 61 seconds past TTL
  fakeNow += 61_000;
  assert.equal(normalizer.getActiveStreakCount(), 0);

  const afterTtl = normalizer.normalizeGift({
    userId: 'u2',
    uniqueId: 'khoa_vip',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 2,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(afterTtl && afterTtl.type === 'gift');
  assert.equal(afterTtl.deltaCount, 2);

  normalizer.dispose();
});

test('Gift streak suppresses out-of-order delayed packets without double-counting', () => {
  let fakeNow = 20_000;
  const emitted: TikTokBridgeEvent[] = [];
  const normalizer = new EventNormalizer({
    now: () => fakeNow,
    onEmit: (e) => emitted.push(e),
  });

  // Packet arrives with repeatCount = 5
  const g5 = normalizer.normalizeGift({
    userId: 'u3',
    uniqueId: 'quoc_bao',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 5,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(g5 && g5.type === 'gift');
  assert.equal(g5.deltaCount, 5);

  // Delayed out-of-order packet arrives 100ms later with repeatCount = 4 -> MUST be suppressed
  fakeNow += 100;
  const g4Stale = normalizer.normalizeGift({
    userId: 'u3',
    uniqueId: 'quoc_bao',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 4,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.equal(g4Stale, null);

  // Next in-order packet repeatCount = 6 -> delta must be 1 (6 - 5), not 2 (6 - 4)
  fakeNow += 200;
  const g6 = normalizer.normalizeGift({
    userId: 'u3',
    uniqueId: 'quoc_bao',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 6,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(g6 && g6.type === 'gift');
  assert.equal(g6.deltaCount, 1);

  // If repeatEnd was missed and a brand-new streak starts with repeatCount=1 after >2s gap, count it as 1
  fakeNow += 3_000;
  const freshStreak = normalizer.normalizeGift({
    userId: 'u3',
    uniqueId: 'quoc_bao',
    giftId: 5655,
    giftName: 'Rose',
    giftType: 1,
    repeatCount: 1,
    repeatEnd: false,
    diamondCount: 1,
  });
  assert.ok(freshStreak && freshStreak.type === 'gift');
  assert.equal(freshStreak.deltaCount, 1);

  const totalDelta = emitted
    .filter((e): e is Extract<TikTokBridgeEvent, { type: 'gift' }> => e.type === 'gift')
    .reduce((sum, e) => sum + e.deltaCount, 0);
  assert.equal(totalDelta, 7);

  normalizer.dispose();
});

test('250ms Like Batcher aggregates rapid likes and returns top 3 contributors', async () => {
  const emitted: TikTokBridgeEvent[] = [];
  const normalizer = new EventNormalizer({
    likeBatchWindowMs: 40,
    onEmit: (e) => emitted.push(e),
  });

  normalizer.ingestLike({ uniqueId: 'user_a', nickname: 'Anh A', likeCount: 10, totalLikeCount: 100 });
  normalizer.ingestLike({ uniqueId: 'user_b', nickname: 'Chị B', likeCount: 25, totalLikeCount: 125 });
  normalizer.ingestLike({ uniqueId: 'user_c', nickname: 'Cường C', likeCount: 5, totalLikeCount: 130 });
  normalizer.ingestLike({ uniqueId: 'user_d', nickname: 'Dũng D', likeCount: 15, totalLikeCount: 145 });
  normalizer.ingestLike({ uniqueId: 'user_a', nickname: 'Anh A', likeCount: 20, totalLikeCount: 165 });

  // Not yet emitted before batch window elapses
  assert.equal(emitted.length, 0);

  await new Promise((resolve) => setTimeout(resolve, 75));

  assert.equal(emitted.length, 1);
  const batch = emitted[0];
  assert.equal(batch.type, 'like_batch');
  assert.equal(batch.count, 75);
  assert.equal(batch.totalLikes, 165);
  assert.equal(batch.topUsers.length, 3);
  assert.deepEqual(batch.topUsers, [
    { uniqueId: 'user_a', nickname: 'Anh A', count: 30 },
    { uniqueId: 'user_b', nickname: 'Chị B', count: 25 },
    { uniqueId: 'user_d', nickname: 'Dũng D', count: 15 },
  ]);

  normalizer.dispose();
});

test('Chat command parser maps 1-4, Vietnamese sect names, and strike keywords', () => {
  assert.deepEqual(parseChatCommand('1'), { sect: 'thunder', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('Hệ Lôi mạnh quá'), { sect: 'thunder', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('2'), { sect: 'fire', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('chọn hỏa'), { sect: 'fire', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('3'), { sect: 'gravity', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('trọng lực phá giáp'), { sect: 'gravity', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('4'), { sect: 'mystic', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('huyền âm hồi đe'), { sect: 'mystic', isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('!pha'), { sect: undefined, isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('đập búa mạnh lên anh em'), { sect: undefined, isStrikeCommand: true });
  assert.deepEqual(parseChatCommand('game đẹp quá mọi người ơi'), { sect: undefined, isStrikeCommand: false });
});

test('Sanitizer strips XSS/HTML/control chars and masks toxic profanity without hurting clean Vietnamese', () => {
  const xss = sanitizeText('<script>alert(1)</script><b>Phá Trời</b>\u0000\u0007!');
  assert.equal(xss, 'Phá Trời !');
  assert.ok(!xss.includes('<') && !xss.includes('>'));

  const toxicVn = sanitizeText('Đập đi dm thằng kia vcl');
  assert.ok(!/\bdm\b/i.test(toxicVn));
  assert.ok(!/\bvcl\b/i.test(toxicVn));
  assert.ok(toxicVn.includes('***'));

  const toxicEn = sanitizeText('What the fuck is this shit');
  assert.equal(toxicEn, 'What the *** is this ***');

  // Ensure legitimate Vietnamese words are NEVER falsely masked
  const cleanVn = sanitizeText('Búa lớn lắm dù cách đánh đủ mạnh để phá vòm trời!');
  assert.equal(cleanVn, 'Búa lớn lắm dù cách đánh đủ mạnh để phá vòm trời!');
});

test('Gift tiers use unit price and new sect names keep the command aliases', () => {
  assert.deepEqual([1, 9, 10, 99, 100, 1000].map(giftTier),
    ['break', 'break', 'surge', 'surge', 'counter', 'counter']);
  assert.equal(parseChatCommand('!1').sect, 'thunder');
  assert.equal(parseChatCommand('Xích Lô').sect, 'fire');
  assert.equal(parseChatCommand('Trấn Nhạc').sect, 'gravity');
  assert.equal(parseChatCommand('trận này hay quá').sect, undefined);
  assert.equal(parseChatCommand('Huyền Chung').sect, 'mystic');
});
