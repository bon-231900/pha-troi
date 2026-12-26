import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CELESTIAL_VAULTS,
  FORGE_SPARK_BUFFER_SIZE,
  SPARK_GRAVITY,
  computeSparkBallisticPosition,
} from './rules';
import {
  QUALITY_TIER_SETTINGS,
  VAULT_25D_THEMES,
  createGpuSparkAttributes,
  detectQualityTier,
  evaluateGpuSparkPosition,
  getVault25DTheme,
  isWebGLAvailable,
  resolveEffectiveRenderMode,
  spawnGpuSparkBurst,
  type QualityTier,
  type RenderModePreference,
} from './stage25dConfig';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

test('QUALITY_TIER_SETTINGS defines expected DPR, spark budgets, and feature flags', () => {
  assert.deepEqual(QUALITY_TIER_SETTINGS.high, {
    maxDpr: 1.5,
    sparkCount: 2000,
    enableNormalMaps: true,
    enableRimGlow: true,
    labelVi: 'Cao (HD-2D + Ánh sáng Normal)',
  });

  assert.deepEqual(QUALITY_TIER_SETTINGS.medium, {
    maxDpr: 1.25,
    sparkCount: 900,
    enableNormalMaps: true,
    enableRimGlow: false,
    labelVi: 'Trung Bình (Tối ưu Mobile)',
  });

  assert.deepEqual(QUALITY_TIER_SETTINGS.lite, {
    maxDpr: 1,
    sparkCount: 350,
    enableNormalMaps: false,
    enableRimGlow: false,
    labelVi: 'Nhẹ (Tiết Kiệm Pin)',
  });
});

test('isWebGLAvailable safely returns false in Node and probes canvas contexts when document exists', () => {
  assert.equal(isWebGLAvailable(), false);

  const originalDocument = (globalThis as { document?: unknown }).document;
  try {
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        getContext: (kind: string) => (kind === 'webgl2' ? {} : null),
      }),
    };
    assert.equal(isWebGLAvailable(), true);

    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        getContext: () => {
          throw new Error('Context creation blocked');
        },
      }),
    };
    assert.equal(isWebGLAvailable(), false);
  } finally {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = originalDocument;
    }
  }
});

test('detectQualityTier selects high, medium, or lite from hardware and WebGL capabilities', () => {
  // Default Node environment (no WebGL) must safely fall back to lite
  assert.equal(detectQualityTier(), 'lite');

  // WebGL disabled always yields lite even on strong hardware
  assert.equal(
    detectQualityTier({
      webglSupported: false,
      hardwareConcurrency: 16,
      deviceMemoryGb: 32,
      viewportWidth: 1920,
    }),
    'lite'
  );

  // Weak CPU or low RAM yields lite
  assert.equal(
    detectQualityTier({
      webglSupported: true,
      hardwareConcurrency: 2,
      deviceMemoryGb: 8,
      viewportWidth: 1440,
    }),
    'lite'
  );
  assert.equal(
    detectQualityTier({
      webglSupported: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 2,
      viewportWidth: 1440,
    }),
    'lite'
  );

  // Mid-range laptop or mobile viewport yields medium
  assert.equal(
    detectQualityTier({
      webglSupported: true,
      hardwareConcurrency: 4,
      deviceMemoryGb: 4,
      viewportWidth: 1280,
    }),
    'medium'
  );
  assert.equal(
    detectQualityTier({
      webglSupported: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      viewportWidth: 390,
    }),
    'medium'
  );

  // Strong desktop yields high
  assert.equal(
    detectQualityTier({
      webglSupported: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      viewportWidth: 1440,
    }),
    'high'
  );
});

test('resolveEffectiveRenderMode handles auto, 25d, 2d preferences and WebGL fallback', () => {
  const tiers: QualityTier[] = ['high', 'medium', 'lite'];
  const prefs: RenderModePreference[] = ['auto', '25d', '2d'];

  // Without WebGL, every combination resolves to 2d
  for (const tier of tiers) {
    for (const pref of prefs) {
      assert.equal(resolveEffectiveRenderMode(pref, tier, false), '2d');
    }
  }

  // With WebGL: explicit 2d forces 2d; explicit 25d forces 25d
  for (const tier of tiers) {
    assert.equal(resolveEffectiveRenderMode('2d', tier, true), '2d');
    assert.equal(resolveEffectiveRenderMode('25d', tier, true), '25d');
  }

  // Auto mode uses unified 25d across all tiers whenever WebGL is available
  assert.equal(resolveEffectiveRenderMode('auto', 'high', true), '25d');
  assert.equal(resolveEffectiveRenderMode('auto', 'medium', true), '25d');
  assert.equal(resolveEffectiveRenderMode('auto', 'lite', true), '25d');
});

test('VAULT_25D_THEMES and getVault25DTheme cover all 9 Celestial Vaults with valid palettes', () => {
  assert.equal(VAULT_25D_THEMES.length, 9);
  assert.equal(VAULT_25D_THEMES.length, CELESTIAL_VAULTS.length);

  const seenIds = new Set<number>();
  for (let i = 0; i < CELESTIAL_VAULTS.length; i++) {
    const vault = CELESTIAL_VAULTS[i];
    const theme = getVault25DTheme(vault.id);
    assert.equal(theme.vaultId, vault.id);
    assert.equal(theme.name, vault.name);
    seenIds.add(theme.vaultId);

    assert.match(theme.fogHex, HEX_COLOR_RE);
    assert.match(theme.skyPrimaryHex, HEX_COLOR_RE);
    assert.match(theme.skySecondaryHex, HEX_COLOR_RE);
    assert.match(theme.crackHex, HEX_COLOR_RE);
    assert.match(theme.directionalHex, HEX_COLOR_RE);
  }
  assert.equal(seenIds.size, 9);

  // Spot-check signature floor palettes
  assert.equal(getVault25DTheme(1).name, 'Thiết Vân Vòm');
  assert.equal(getVault25DTheme(1).crackHex.toUpperCase(), '#FF9E00');

  assert.equal(getVault25DTheme(3).name, 'Lôi Tiêu Điện');
  assert.equal(getVault25DTheme(3).directionalHex.toUpperCase(), '#00F0FF');

  assert.equal(getVault25DTheme(5).name, 'Xích Diễm Giới');
  assert.equal(getVault25DTheme(5).crackHex.toUpperCase(), '#EF4444');

  assert.equal(getVault25DTheme(9).name, 'Hỗn Độn Thiên');
  assert.equal(getVault25DTheme(9).crackHex.toUpperCase(), '#FACC15');

  // Unknown IDs safely fall back to Floor 1
  assert.equal(getVault25DTheme(0).vaultId, 1);
  assert.equal(getVault25DTheme(-5).vaultId, 1);
  assert.equal(getVault25DTheme(99).vaultId, 1);
  assert.equal(getVault25DTheme(Number.NaN).vaultId, 1);
});

test('createGpuSparkAttributes allocates aligned typed arrays and supports ballistic bursts', () => {
  const highSparks = createGpuSparkAttributes(QUALITY_TIER_SETTINGS.high.sparkCount);
  assert.equal(highSparks.count, 2000);
  assert.ok(highSparks.count <= FORGE_SPARK_BUFFER_SIZE);
  assert.equal(highSparks.gravity, SPARK_GRAVITY);
  assert.ok(highSparks.positions instanceof Float32Array);
  assert.ok(highSparks.velocities instanceof Float32Array);
  assert.ok(highSparks.lifetimes instanceof Float32Array);
  assert.ok(highSparks.colors instanceof Float32Array);
  assert.ok(highSparks.sizes instanceof Float32Array);
  assert.equal(highSparks.positions.length, 2000 * 3);
  assert.equal(highSparks.velocities.length, 2000 * 3);
  assert.equal(highSparks.lifetimes.length, 2000 * 2);
  assert.equal(highSparks.colors.length, 2000 * 3);
  assert.equal(highSparks.sizes.length, 2000);

  // Idle sparks are expired and invisible
  assert.equal(highSparks.lifetimes[0], -100);
  assert.equal(highSparks.sizes[0], 0);
  assert.equal(evaluateGpuSparkPosition(highSparks, 0, 0), null);

  // Clamps out-of-range counts safely
  const clampedHigh = createGpuSparkAttributes(9999);
  assert.equal(clampedHigh.count, FORGE_SPARK_BUFFER_SIZE);
  const clampedLow = createGpuSparkAttributes(-20);
  assert.equal(clampedLow.count, 0);

  // Spawn SELF vs PEER bursts on a lite pool and verify ring wrap + ballistic arc
  const liteSparks = createGpuSparkAttributes(QUALITY_TIER_SETTINGS.lite.sparkCount);
  assert.equal(liteSparks.count, 350);

  const selfBurst = spawnGpuSparkBurst(liteSparks, {
    origin: 'SELF',
    quality: 'PERFECT',
    currentTime: 10.0,
  });
  const peerBurst = spawnGpuSparkBurst(liteSparks, {
    origin: 'PEER',
    quality: 'NORMAL',
    currentTime: 10.0,
  });

  assert.equal(selfBurst.startIndex, 0);
  assert.equal(selfBurst.count, 140);
  assert.equal(peerBurst.startIndex, 140);
  assert.equal(peerBurst.count, 18);
  assert.ok(selfBurst.avgPointSize > peerBurst.avgPointSize);
  assert.ok(selfBurst.avgAlpha > peerBurst.avgAlpha);

  // Verify ballistic trajectory matches y = y0 + vy*t - 0.5*g*t^2 in rules.ts
  const idx = 0;
  const spawnTime = liteSparks.lifetimes[idx * 2];
  const duration = liteSparks.lifetimes[idx * 2 + 1];
  const sampleTime = spawnTime + 0.35;
  const pos = evaluateGpuSparkPosition(liteSparks, idx, sampleTime);
  assert.ok(pos !== null);

  const expected = computeSparkBallisticPosition(
    liteSparks.positions[0],
    liteSparks.positions[1],
    liteSparks.positions[2],
    liteSparks.velocities[0],
    liteSparks.velocities[1],
    liteSparks.velocities[2],
    0.35,
    SPARK_GRAVITY
  );
  assert.ok(Math.abs(pos[0] - expected[0]) < 1e-6);
  assert.ok(Math.abs(pos[1] - expected[1]) < 1e-6);
  assert.ok(Math.abs(pos[2] - expected[2]) < 1e-6);

  // Expired spark returns null
  assert.equal(evaluateGpuSparkPosition(liteSparks, idx, spawnTime + duration + 0.05), null);
});
