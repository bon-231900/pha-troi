import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLEX_CARD_FORMATS,
  buildFlexCardModel,
  formatCompactDamageVi,
  renderFlexCardCanvas,
  type FlexCardFormat,
} from './flexCardGenerator.ts';
import {
  buildLocalOracleFallback,
  fetchChronicles,
  fetchOracleTaunt,
  inferOracleMood,
} from './oracleClient.ts';

interface MockCanvasCapture {
  drawnTexts: string[];
  rectCalls: number;
  arcCalls: number;
}

function createMockCanvas(): { canvas: HTMLCanvasElement; capture: MockCanvasCapture } {
  const capture: MockCanvasCapture = {
    drawnTexts: [],
    rectCalls: 0,
    arcCalls: 0,
  };

  const mockGradient = {
    addColorStop: () => undefined,
  };

  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: () => undefined,
    restore: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    stroke: () => undefined,
    fill: () => undefined,
    arc: () => {
      capture.arcCalls += 1;
    },
    fillRect: () => {
      capture.rectCalls += 1;
    },
    strokeRect: () => {
      capture.rectCalls += 1;
    },
    createRadialGradient: () => mockGradient,
    measureText: (text: string) => {
      const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(String(ctx.font));
      const fontSize = sizeMatch ? Number(sizeMatch[1]) : 16;
      return { width: Array.from(text).length * fontSize * 0.56 };
    },
    fillText: (text: string) => {
      capture.drawnTexts.push(String(text));
    },
  };

  const canvas = {
    width: 0,
    height: 0,
    getContext: (kind: string) => (kind === '2d' ? ctx : null),
    toDataURL: () => 'data:image/png;base64,MOCK',
  } as unknown as HTMLCanvasElement;

  return { canvas, capture };
}

test('FLEX_CARD_FORMATS defines exact 1080x1920 story and 1080x1080 square dimensions', () => {
  assert.deepEqual(FLEX_CARD_FORMATS.story, { width: 1080, height: 1920, aspectLabel: '9:16' });
  assert.deepEqual(FLEX_CARD_FORMATS.square, { width: 1080, height: 1080, aspectLabel: '1:1' });
});

test('buildFlexCardModel formats player stats, sect metadata, deterministic seal, and share caption', () => {
  const fixedTs = Date.UTC(2026, 11, 26, 10, 0, 0);
  const input = {
    playerName: 'Lôi Đỉnh Chân Nhân',
    guildName: 'Thiên Thai Phường',
    sectId: 'thunder',
    totalDamage: 12_345_678,
    forgeLevel: 48,
    rankLabel: 'Đại Tông Sư Luyện Khí (Grand Artificer)',
    serverRank: 3,
    vaultName: 'Cổ Đồng Thiên',
    generatedAt: fixedTs,
  };

  const model = buildFlexCardModel(input);
  const modelRepeat = buildFlexCardModel(input);

  assert.equal(model.title, 'PHÁ TRỜI · SỬ KÝ THỢ RÈN');
  assert.equal(model.playerName, 'Lôi Đỉnh Chân Nhân');
  assert.equal(model.guildName, 'Thiên Thai Phường');
  assert.equal(model.sectId, 'thunder');
  assert.equal(model.sectLabel, 'Hệ Lôi Đỉnh');
  assert.equal(model.totalDamage, 12_345_678);
  assert.equal(model.totalDamageFormatted, '12,345,678');
  assert.equal(model.totalDamageCompact, '12.35 Triệu');
  assert.equal(model.forgeLevelLabel, 'CẤP 48');
  assert.equal(model.serverRank, 3);
  assert.equal(model.serverRankLabel, 'HẠNG #3');
  assert.equal(model.vaultName, 'Cổ Đồng Thiên');
  assert.equal(model.footerText, 'phatroi.com — QUÉT / TRUY CẬP ĐỂ CÙNG PHÁ TRỜI');

  // Deterministic seal verification
  assert.deepEqual(model.seal, modelRepeat.seal);
  assert.equal(model.sealCode, modelRepeat.sealCode);
  assert.match(model.sealCode, /^PT-[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.equal(model.seal.monogram, 'LN');
  assert.equal(model.seal.spokeAnglesRad.length, model.seal.sides);

  // Distinct players yield distinct seal codes
  const otherModel = buildFlexCardModel({ ...input, playerName: 'Viêm Đế Vô Song', sectId: 'fire' });
  assert.notEqual(otherModel.sealCode, model.sealCode);
  assert.equal(otherModel.sectId, 'fire');
  assert.equal(otherModel.sectLabel, 'Hệ Viêm Dương');

  // Share caption contains link & core identity
  assert.ok(model.shareCaption.includes('https://phatroi.com'));
  assert.ok(model.shareCaption.includes('12,345,678'));
  assert.ok(model.shareCaption.includes('Lôi Đỉnh Chân Nhân'));
  assert.ok(model.shareCaption.includes('Hạng #3'));
});

test('buildFlexCardModel sanitizes empty/malformed values and supports guildId sect resolution', () => {
  const model = buildFlexCardModel({
    playerName: '   ',
    guildName: '',
    sectId: 'guild_phan_thien',
    totalDamage: -500,
    forgeLevel: 0,
    rankLabel: '',
    serverRank: undefined,
    vaultName: '',
  });

  assert.equal(model.playerName, 'Thợ Rèn Vô Danh');
  assert.equal(model.sectId, 'fire');
  assert.equal(model.guildName, 'Phần Thiên Các');
  assert.equal(model.totalDamage, 0);
  assert.equal(model.totalDamageFormatted, '0');
  assert.equal(model.forgeLevel, 1);
  assert.equal(model.serverRank, undefined);
  assert.equal(model.serverRankLabel, 'ĐỘC HÀNH THỢ RÈN');
  assert.equal(model.vaultName, 'Thiết Vân Vòm');
  assert.ok(model.rankLabel.length > 0);
  assert.equal(formatCompactDamageVi(1_500_000_000), '1.50 Tỷ');
});

test('renderFlexCardCanvas renders both story (1080x1920) and square (1080x1080) posters cleanly', () => {
  const model = buildFlexCardModel({
    playerName: 'Thái Cổ Thần Tượng Siêu Dài Tên Việt Nam',
    guildName: 'Vạn Kiếm Sơn',
    sectId: 'gravity',
    totalDamage: 987_654_321,
    forgeLevel: 99,
    rankLabel: 'Chí Tôn Đúc Thần (Divine Forge Paragon)',
    serverRank: 1,
    vaultName: 'Lôi Tiêu Điện',
  });

  const formats: FlexCardFormat[] = ['story', 'square'];
  for (const format of formats) {
    const { canvas, capture } = createMockCanvas();
    const out = renderFlexCardCanvas(model, format, canvas);

    assert.equal(out, canvas);
    assert.equal(out.width, FLEX_CARD_FORMATS[format].width);
    assert.equal(out.height, FLEX_CARD_FORMATS[format].height);
    assert.ok(capture.arcCalls >= 6, `expected seal & astrolabe arcs in ${format}`);
    assert.ok(capture.rectCalls >= 10, `expected frame & matrix stamp rects in ${format}`);
    assert.ok(
      capture.drawnTexts.includes('PHÁ TRỜI · SỬ KÝ THỢ RÈN'),
      `missing poster title in ${format}`
    );
    assert.ok(
      capture.drawnTexts.includes('987,654,321'),
      `missing formatted damage in ${format}`
    );
    assert.ok(
      capture.drawnTexts.includes('phatroi.com — QUÉT / TRUY CẬP ĐỂ CÙNG PHÁ TRỜI'),
      `missing footer CTA in ${format}`
    );
  }
});

test('oracleClient parses live /oracle/taunt responses and gracefully falls back offline', async () => {
  const originalFetch = globalThis.fetch;

  try {
    // 1. Live success response
    globalThis.fetch = (async () =>
      ({
        ok: true,
        json: async () => ({
          success: true,
          vaultId: 2,
          vaultName: 'Cổ Đồng Thiên',
          taunt: 'Lôi Đỉnh kia, một nhát búa sao lay nổi Cổ Đồng Thiên?',
          mood: 'furious',
          targetName: 'Lôi Đỉnh',
          source: 'ai',
          generatedAt: 1735200000000,
        }),
      }) as Response) as typeof fetch;

    const live = await fetchOracleTaunt(2, { apiBase: 'https://example.test/api' });
    assert.equal(live.success, true);
    assert.equal(live.vaultId, 2);
    assert.equal(live.vaultName, 'Cổ Đồng Thiên');
    assert.equal(live.mood, 'furious');
    assert.equal(live.targetName, 'Lôi Đỉnh');
    assert.equal(live.source, 'ai');

    // 2. Network offline rejection -> graceful Vietnamese fallback
    globalThis.fetch = (async () => {
      throw new Error('Network unreachable');
    }) as typeof fetch;

    const offline = await fetchOracleTaunt(1, {
      apiBase: 'https://example.test/api',
      bossHpRatio: 0.18,
      isShieldBroken: true,
      now: 1735200000000,
    });
    assert.equal(offline.success, false);
    assert.equal(offline.source, 'fallback');
    assert.equal(offline.mood, 'cracking');
    assert.equal(offline.vaultName, 'Thiết Vân Vòm');
    assert.ok(offline.taunt.length > 20);

    // 3. Mood inference helper
    assert.equal(inferOracleMood(0.15, false), 'cracking');
    assert.equal(inferOracleMood(0.8, true), 'furious');
    assert.equal(inferOracleMood(0.5, false), 'awestruck');
    assert.equal(inferOracleMood(0.95, false), 'mocking');

    const local = buildLocalOracleFallback(3, { isShieldBroken: true, bossHpRatio: 0.7 });
    assert.equal(local.mood, 'furious');
    assert.equal(local.vaultName, 'Lôi Tiêu Điện');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('oracleClient fetchChronicles normalizes camelCase/snake_case entries and survives errors', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        json: async () => ({
          success: true,
          chronicles: [
            {
              id: 7,
              vault_id: 1,
              vault_name: 'Thiết Vân Vòm',
              last_hit_player: 'Minh Vương',
              top_guild: 'Thiên Thai Phường',
              total_contributors: 312,
              chronicle_text: 'Minh Vương giáng nhát búa cuối cùng làm vỡ Thiết Vân Vòm.',
              shattered_at: 1735200123000,
            },
            {
              id: 8,
              vaultId: 2,
              vaultName: 'Cổ Đồng Thiên',
              lastHitPlayer: 'Hỏa Đế',
              topGuild: 'Phần Thiên Các',
              totalContributors: 480,
              chronicleText: 'Cổ Đồng Thiên sụp đổ dưới biển lửa Phần Thiên Các.',
              shatteredAt: 1735200999000,
            },
          ],
        }),
      }) as Response) as typeof fetch;

    const okRes = await fetchChronicles(10, { apiBase: 'https://example.test/api' });
    assert.equal(okRes.success, true);
    assert.equal(okRes.chronicles.length, 2);
    assert.equal(okRes.chronicles[0].lastHitPlayer, 'Minh Vương');
    assert.equal(okRes.chronicles[0].totalContributors, 312);
    assert.equal(okRes.chronicles[1].vaultName, 'Cổ Đồng Thiên');
    assert.equal(okRes.chronicles[1].topGuild, 'Phần Thiên Các');

    // Offline failure never throws
    globalThis.fetch = (async () => {
      throw new Error('Offline');
    }) as typeof fetch;

    const failRes = await fetchChronicles(10, { apiBase: 'https://example.test/api' });
    assert.deepEqual(failRes, { success: false, chronicles: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
