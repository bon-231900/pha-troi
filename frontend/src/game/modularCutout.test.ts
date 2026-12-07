import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HERO_STRIKE_DOWNSTROKE_SEC,
  HERO_STRIKE_TOTAL_SEC,
} from './rules';
import {
  HERO_HITSTOP_SEC,
  computeModularHeroPose,
  getAtlasFrame,
  getPeerFrameKey,
  resolveWeaponTierKey,
  type CutoutManifest,
  type ForgeActorsAtlasManifest,
  type ModularHeroPose,
} from './modularCutout';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_PUBLIC_ART = path.resolve(__dirname, '../../public/assets/art');

const REQUIRED_CUTOUT_PARTS = [
  'shadow',
  'back_cape',
  'torso',
  'head',
  'hammer_arm',
  'weapon_tier_1',
  'weapon_tier_2',
  'weapon_tier_3',
] as const;

const REQUIRED_ATLAS_FRAMES = [
  'peer_f0',
  'peer_f1',
  'peer_f2',
  'peer_f3',
  'peer_f4',
  'peer_f5',
  'peer_shadow',
  'prop_anvil_lightning_dragon',
  'prop_anvil_fire_bagua',
  'prop_anvil_mountain_stone',
  'golem_core',
] as const;

function assertAllPoseFieldsFinite(pose: ModularHeroPose, context: string): void {
  const numericEntries: Array<[string, number]> = [
    ['torsoOffsetY', pose.torsoOffsetY],
    ['scaleX', pose.scaleX],
    ['scaleY', pose.scaleY],
    ['capeAngleRad', pose.capeAngleRad],
    ['headAngleRad', pose.headAngleRad],
    ['headOffsetY', pose.headOffsetY],
    ['armAngleRad', pose.armAngleRad],
    ['weaponAngleRad', pose.weaponAngleRad],
    ['rimIntensity', pose.rimIntensity],
  ];
  for (const [field, value] of numericEntries) {
    assert.equal(
      Number.isFinite(value),
      true,
      `${context}: expected ${field} to be finite, got ${value}`,
    );
  }
}

test('cutout_manifest.json and referenced skin_default images exist and fit atlas bounds', () => {
  const skinDir = path.join(FRONTEND_PUBLIC_ART, 'skins', 'skin_default');
  const manifestPath = path.join(skinDir, 'cutout_manifest.json');
  assert.equal(fs.existsSync(manifestPath), true, 'cutout_manifest.json must exist on disk');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as CutoutManifest;
  assert.equal(manifest.version >= 2, true);
  assert.equal(manifest.skinId, 'skin_default');
  assert.equal(manifest.width > 0, true);
  assert.equal(manifest.height > 0, true);
  assert.equal(manifest.stageReference.width > 0, true);
  assert.equal(manifest.stageReference.height > 0, true);
  assert.equal(manifest.stageReference.stageScale > 0, true);

  const atlasImgPath = path.join(skinDir, manifest.atlas);
  const normalImgPath = path.join(skinDir, manifest.normalMap);
  assert.equal(fs.existsSync(atlasImgPath), true, `${manifest.atlas} must exist`);
  assert.equal(fs.existsSync(normalImgPath), true, `${manifest.normalMap} must exist`);
  assert.equal(fs.statSync(atlasImgPath).size > 0, true);
  assert.equal(fs.statSync(normalImgPath).size > 0, true);

  for (const partKey of REQUIRED_CUTOUT_PARTS) {
    const part = manifest.regions[partKey];
    assert.ok(part, `Missing cutout region: ${partKey}`);
    assert.equal(part.w > 0 && part.h > 0, true, `${partKey} must have positive dimensions`);
    assert.equal(part.scale > 0, true, `${partKey} must have positive scale`);
    assert.equal(part.x >= 0 && part.y >= 0, true, `${partKey} origin must be >= 0`);
    assert.equal(
      part.x + part.w <= manifest.width,
      true,
      `${partKey} exceeds atlas width (${part.x + part.w} > ${manifest.width})`,
    );
    assert.equal(
      part.y + part.h <= manifest.height,
      true,
      `${partKey} exceeds atlas height (${part.y + part.h} > ${manifest.height})`,
    );
    assert.equal(
      Number.isFinite(part.pivotX) &&
        Number.isFinite(part.pivotY) &&
        Number.isFinite(part.offsetX) &&
        Number.isFinite(part.offsetY) &&
        Number.isFinite(part.zIndex),
      true,
      `${partKey} pivots, offsets, and zIndex must be finite`,
    );
    assert.equal(typeof part.parent === 'string' && part.parent.length > 0, true);
  }

  const arm = manifest.regions.hammer_arm;
  assert.ok(arm.weaponSocket, 'hammer_arm must define weaponSocket');
  assert.equal(
    Number.isFinite(arm.weaponSocket.offsetX) && Number.isFinite(arm.weaponSocket.offsetY),
    true,
  );
});

test('forge_actors_atlas.json and atlas textures exist and validate all peer & prop frames', () => {
  const atlasDir = path.join(FRONTEND_PUBLIC_ART, 'atlases');
  const atlasJsonPath = path.join(atlasDir, 'forge_actors_atlas.json');
  const atlasWebpPath = path.join(atlasDir, 'forge_actors_atlas.webp');
  const atlasNormalPath = path.join(atlasDir, 'forge_actors_atlas_n.webp');

  assert.equal(fs.existsSync(atlasJsonPath), true, 'forge_actors_atlas.json must exist');
  assert.equal(fs.existsSync(atlasWebpPath), true, 'forge_actors_atlas.webp must exist');
  assert.equal(fs.existsSync(atlasNormalPath), true, 'forge_actors_atlas_n.webp must exist');
  assert.equal(fs.statSync(atlasWebpPath).size > 0, true);
  assert.equal(fs.statSync(atlasNormalPath).size > 0, true);

  const atlas = JSON.parse(fs.readFileSync(atlasJsonPath, 'utf8')) as ForgeActorsAtlasManifest;
  assert.equal(atlas.width > 0, true);
  assert.equal(atlas.height > 0, true);

  for (const key of REQUIRED_ATLAS_FRAMES) {
    const frame = getAtlasFrame(atlas, key);
    assert.ok(frame, `Missing atlas frame: ${key}`);
    assert.equal(frame.w > 0 && frame.h > 0, true, `${key} must have positive dimensions`);
    assert.equal(frame.x >= 0 && frame.y >= 0, true, `${key} must start at >= 0`);
    assert.equal(
      frame.x + frame.w <= atlas.width,
      true,
      `${key} exceeds atlas width (${frame.x + frame.w} > ${atlas.width})`,
    );
    assert.equal(
      frame.y + frame.h <= atlas.height,
      true,
      `${key} exceeds atlas height (${frame.y + frame.h} > ${atlas.height})`,
    );
    assert.equal(
      frame.u0 >= 0 && frame.u1 <= 1 && frame.u0 < frame.u1,
      true,
      `${key} horizontal UVs must lie in [0, 1]`,
    );
    assert.equal(
      frame.v0 >= 0 && frame.v1 <= 1 && frame.v0 < frame.v1,
      true,
      `${key} vertical UVs must lie in [0, 1]`,
    );
  }

  for (let i = 0; i < 6; i++) {
    const peerKey = getPeerFrameKey(i);
    assert.equal(peerKey, `peer_f${i}`);
    assert.ok(getAtlasFrame(atlas, peerKey), `Expected frame for ${peerKey}`);
  }

  assert.equal(getPeerFrameKey(-3), 'peer_f0');
  assert.equal(getPeerFrameKey(99), 'peer_f5');
  assert.equal(getPeerFrameKey(Number.NaN), 'peer_f0');
  assert.equal(getAtlasFrame(atlas, 'nonexistent_frame'), null);
  assert.equal(getAtlasFrame(atlas, 'toString'), null);
});

test('resolveWeaponTierKey maps upgrade levels, rarities, and celestial ids cleanly', () => {
  // Starter tier 1
  assert.equal(resolveWeaponTierKey({ hammerUpgradeLevel: 0 }), 'weapon_tier_1');
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 7, equippedHammerRarity: 'common' }),
    'weapon_tier_1',
  );

  // Mid-tier 2 via level or rarity
  assert.equal(resolveWeaponTierKey({ hammerUpgradeLevel: 8 }), 'weapon_tier_2');
  assert.equal(resolveWeaponTierKey({ hammerUpgradeLevel: 24 }), 'weapon_tier_2');
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 1, equippedHammerRarity: 'uncommon' }),
    'weapon_tier_2',
  );
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 1, equippedHammerRarity: 'rare' }),
    'weapon_tier_2',
  );
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 1, equippedHammerRarity: 'tier_d' }),
    'weapon_tier_2',
  );
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 1, equippedHammerRarity: 'tier_c' }),
    'weapon_tier_2',
  );

  // High-tier 3 via rarity, celestial id, or Lv.25+
  for (const rarity of ['epic', 'legendary', 'mythic', 'tier_b', 'tier_a', 'tier_s']) {
    assert.equal(
      resolveWeaponTierKey({ hammerUpgradeLevel: 1, equippedHammerRarity: rarity }),
      'weapon_tier_3',
    );
  }
  assert.equal(
    resolveWeaponTierKey({
      hammerUpgradeLevel: 1,
      equippedHammerRarity: 'common',
      equippedHammerId: 'hammer_celestial_jade',
    }),
    'weapon_tier_3',
  );
  assert.equal(
    resolveWeaponTierKey({ hammerUpgradeLevel: 25, equippedHammerRarity: 'common' }),
    'weapon_tier_3',
  );
});

test('computeModularHeroPose produces smooth idle breathing and cape sway', () => {
  const poseA = computeModularHeroPose({ timeSec: 0.0, strikeTimerSec: -1 });
  const poseB = computeModularHeroPose({ timeSec: 0.55, strikeTimerSec: -1 });
  const poseC = computeModularHeroPose({ timeSec: 1.15, strikeTimerSec: -1 });

  for (const p of [poseA, poseB, poseC]) {
    assert.equal(p.phase, 'IDLE');
    assert.equal(p.isHitstop, false);
    assertAllPoseFieldsFinite(p, 'idle');
  }

  assert.notEqual(poseA.torsoOffsetY, poseB.torsoOffsetY);
  assert.notEqual(poseA.capeAngleRad, poseB.capeAngleRad);
  assert.notEqual(poseB.headAngleRad, poseC.headAngleRad);
  assert.equal(Math.abs(poseA.capeAngleRad) < 0.2, true);
});

test('computeModularHeroPose applies 40ms hitstop freeze at impact peak and stays finite across [0..0.42s]', () => {
  assert.equal(HERO_HITSTOP_SEC, 0.04);

  const hitStart = HERO_STRIKE_DOWNSTROKE_SEC;
  const hitMid = HERO_STRIKE_DOWNSTROKE_SEC + HERO_HITSTOP_SEC * 0.5;
  const hitEnd = HERO_STRIKE_DOWNSTROKE_SEC + HERO_HITSTOP_SEC;

  const baseTime = 2.0;
  const pStart = computeModularHeroPose({ timeSec: baseTime + hitStart, strikeTimerSec: hitStart });
  const pMid = computeModularHeroPose({ timeSec: baseTime + hitMid, strikeTimerSec: hitMid });
  const pEnd = computeModularHeroPose({ timeSec: baseTime + hitEnd, strikeTimerSec: hitEnd });

  assert.equal(pStart.isHitstop, true);
  assert.equal(pMid.isHitstop, true);
  assert.equal(pEnd.isHitstop, true);
  assert.equal(pStart.phase, 'IMPACT');
  assert.deepEqual(pMid, pStart);
  assert.deepEqual(pEnd, pStart);

  // Immediately after hitstop window ends, recovery resumes cleanly
  const pAfter = computeModularHeroPose({
    timeSec: baseTime + hitEnd + 0.03,
    strikeTimerSec: hitEnd + 0.03,
  });
  assert.equal(pAfter.isHitstop, false);
  assert.notEqual(pAfter.armAngleRad, pEnd.armAngleRad);

  // Crit amplifies impact rimIntensity
  const pNormalImpact = computeModularHeroPose({
    timeSec: 1.0,
    strikeTimerSec: hitStart,
    isCrit: false,
  });
  const pCritImpact = computeModularHeroPose({
    timeSec: 1.0,
    strikeTimerSec: hitStart,
    isCrit: true,
  });
  assert.equal(pCritImpact.rimIntensity > pNormalImpact.rimIntensity, true);

  // Sweep 60 FPS frames across [0..HERO_STRIKE_TOTAL_SEC]
  const dt = 1 / 60;
  for (let t = 0; t <= HERO_STRIKE_TOTAL_SEC + 1e-6; t += dt) {
    const pose = computeModularHeroPose({
      timeSec: 4.0 + t,
      strikeTimerSec: t,
      isCrit: t > 0.05,
      stance: 'Q',
    });
    assertAllPoseFieldsFinite(pose, `strike t=${t.toFixed(4)}`);
  }
});
