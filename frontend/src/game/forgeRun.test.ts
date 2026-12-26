import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRun, advanceRun, judgeStrike, strikeRun, beatMs, whiteHot, quench, chooseRelic,
  relicChoices, nextCounter, SEAL_BEATS, getVaultCombatRule, RUST_THRESHOLD, DOUBLE_COUNTER_DELAY_MS,
  type ForgeRun } from './forgeRun.ts';
import {
  calculateStrikeOutcome,
  getGuildAuraBonuses,
  getContributionMilestoneBonuses,
  getSubClassBonuses,
  type StrikeInput,
} from './rules.ts';
import { SectRace, racePercentages, zeroScores } from './sectRace.ts';

test('counter windows, warning, consumption and unmissable pause', () => {
  assert.equal(nextCounter(() => 0), 14000);
  assert.equal(nextCounter(() => .99999), 18000);
  const start = { ...newRun(), started: true, counter: 1200 };
  assert.equal(advanceRun(start, 50, false, false, false).warn, true);
  for (const sign of [-1, 1]) {
    for (const gravity of [false, true]) {
      const end = gravity ? 195 : 140;
      assert.ok(judgeStrike({ ...start, counter: sign * end }, gravity, false).parry);
      assert.ok(!judgeStrike({ ...start, counter: sign * (end + 1) }, gravity, false).parry);
    }
  }
  const missed = advanceRun(start, 1341, false, false, false);
  assert.ok(missed.missed);
  assert.equal(missed.run.durability, 88);
  const blocked = { ...start, choices: relicChoices([]) };
  assert.deepEqual(advanceRun(blocked, 5000, false, false, false).run, blocked);
  let run = start;
  for (let i = 0; i < 4; i++) {
    run.counter = 0;
    run = strikeRun(run, judgeStrike(run, false, false), 45);
    assert.ok(!judgeStrike(run, false, false).parry);
  }
  assert.equal(run.parries, 4);
  assert.equal(run.fever, 20000);
  assert.equal(beatMs(run.fever > 0), 500);
  assert.equal(beatMs(false), 600);
});

test('white heat bounds, cooldown, natural recovery and W', () => {
  assert.deepEqual([699,700,920,921].map(whiteHot),[false,true,true,false]);
  const cold = { ...newRun(), started: true, heat: 940 };
  assert.equal(advanceRun(cold, 1000, false, false, false).run.heat, 905);
  assert.equal(advanceRun(cold, 1000, false, false, false, 50).run.heat, 922.5);
  const hot = strikeRun(cold, judgeStrike(cold, false, false), 70);
  assert.equal(hot.overheat, 3000);
  assert.equal(advanceRun(hot, 3000, false, false, false).run.heat, 600);
  assert.equal(quench(hot, 10).run.heat, 740);
  assert.equal(quench(hot, 10).run.overheat, 0);
  assert.equal(quench(newRun(), 10).damage, 0);
  assert.equal(quench({ ...hot, relics: ['vent'] }, 10).damage, 130);
});

test('one mark per beat, distinct choices, only six relics, no double selection', () => {
  let run: ForgeRun = newRun();
  for (let i = 0; i < 6; i++) {
    run = { ...run, progress: SEAL_BEATS - 1, beats: i };
    run = strikeRun(run, judgeStrike(run, false, false), 45);
    assert.equal(new Set(run.choices).size, 3);
    run = chooseRelic(run, 1);
    assert.equal(chooseRelic(run, 0), run);
    assert.equal(new Set(run.relics).size, i + 1);
    assert.equal(strikeRun(run, judgeStrike(run, false, false), 45).progress, 0);
  }
  assert.deepEqual(relicChoices(run.relics), []);
  const late = {...newRun(), phase: 0.16};
  assert.ok(!judgeStrike(late, false, false).perfect);
  assert.ok(judgeStrike(late, false, false, 15).perfect);
  assert.ok(judgeStrike({...late, relics:['breath']}, false, false).perfect);
});

test('damage multipliers, pressure and armor are applied exactly once', t => {
  t.mock.method(Math, 'random', () => 0.99);
  const hit = (overrides: Partial<StrikeInput> = {}) => calculateStrikeOutcome({
    stance: 'Q', grade: 'GREAT', basePower: 18, overdriveCharge: 0, overdriveActive: false,
    bossShieldPct: 100, sealDamageReductionPct: 0, spiritBonusMult: 1, globalBurstActive: false, combo: 0, ...overrides,
  });
  const base = hit();
  assert.equal(hit({parry:true}).damage, base.damage * 5);
  assert.equal(hit({parry:true}).nextOverdriveCharge, base.nextOverdriveCharge + 4);
  assert.equal(hit({grade:'PERFECT'}).heatGain,70);
  assert.equal(base.heatGain,45);
  assert.equal(hit({isShieldBroken:true}).damage, Math.round(base.damage * 2.5));
  assert.equal(hit({anvilHeat:700}).damage, Math.round(base.damage * 1.8));
  assert.equal(hit({anvilHeat:920}).armorBreakGain, base.armorBreakGain * 1.25);
  assert.equal(hit({overheated:true}).damage, Math.round(base.damage * 0.6));
  assert.equal(hit({anvilHeat:800, relics:['white']}).damage, Math.round(base.damage * 2.4));
});

test('sect race counts declared members and only their own like contributions', () => {
  const race = new SectRace();
  race.select('a','fire');
  race.select('b','gravity');
  const score = race.likes([{uniqueId:'a',count:2},{uniqueId:'b',count:3}],10,1800);
  assert.deepEqual(score,{fire:360,gravity:540,thunder:0,mystic:0});
  race.select('a','mystic');
  assert.equal(race.credit('a',100).mystic,100);
  assert.equal(race.credit('a',0).fire,360);
});

test('idle time suspends counter countdown after eight seconds and a hot quench repairs wear', () => {
  const active = { ...newRun(), started: true, counter: 16000, heat: 600, durability: 88 };
  assert.equal(quench(active, 10).run.durability, 92);
  assert.equal(quench({ ...active, heat: 299 }, 10).run.durability, 88);
  const idle = advanceRun(active, 30000, false, false, false).run;
  assert.equal(idle.counter, 8000);
  assert.equal(idle.durability, 88);
  const resumed = strikeRun(idle, judgeStrike(idle, false, false), 45);
  assert.equal(advanceRun(resumed, 500, false, false, false).run.counter, 7500);
});

test('race percentages stay empty before the first strike and then total exactly 100', () => {
  assert.deepEqual(racePercentages(zeroScores()), zeroScores());
  assert.deepEqual(racePercentages({ thunder: 198, fire: 198, gravity: 198, mystic: 406 }),
    { thunder: 20, fire: 20, gravity: 20, mystic: 40 });
  assert.deepEqual(racePercentages({ thunder: 1, fire: 1, gravity: 1, mystic: 0 }),
    { thunder: 34, fire: 33, gravity: 33, mystic: 0 });
});

test('real vault combat mechanics: Vault 2 rust + W clear, Vault 3 double-parry, Vault 4 1.6x cooling', () => {
  // Vault 2: 12 strikes accumulate rust; W clears rust with 1.35x bonus damage
  assert.equal(getVaultCombatRule(2).rustEnabled, true);
  let v2Run = { ...newRun(), heat: 700 };
  for (let i = 0; i < RUST_THRESHOLD; i++) {
    v2Run = strikeRun(v2Run, { parry: false, perfect: false, beat: i }, 45, 2);
  }
  assert.equal(v2Run.rustStacks, RUST_THRESHOLD);
  const normalQuench = quench({ ...v2Run, rustStacks: 0 }, 20);
  const rustClearQuench = quench(v2Run, 20);
  assert.equal(rustClearQuench.clearedRust, true);
  assert.equal(rustClearQuench.run.rustStacks, 0);
  assert.ok(rustClearQuench.damage > normalQuench.damage);

  // Vault 3: First parry spawns follow-up counter in 950ms; second parry breaks 50% guard
  assert.equal(getVaultCombatRule(3).doubleCounter, true);
  const v3Start = { ...newRun(), started: true, counter: 0 };
  const afterFirst = strikeRun(v3Start, { parry: true, perfect: true, beat: 1 }, 45, 3);
  assert.equal(afterFirst.counterFollowUp, true);
  assert.equal(afterFirst.counter, DOUBLE_COUNTER_DELAY_MS);
  assert.equal(afterFirst.guard, 75);
  const afterSecond = strikeRun({ ...afterFirst, counter: 0 }, { parry: true, perfect: true, beat: 2 }, 45, 3);
  assert.equal(afterSecond.counterFollowUp, false);
  assert.equal(afterSecond.guard, 25);

  // Vault 4: Heat decays 1.6x faster than Vault 1
  const v1Cool = advanceRun({ ...newRun(), started: true, heat: 800 }, 1000, false, false, false, 0, 0, 1).run.heat;
  const v4Cool = advanceRun({ ...newRun(), started: true, heat: 800 }, 1000, false, false, false, 0, 0, 4).run.heat;
  assert.equal(v1Cool, 765);
  assert.equal(v4Cool, 744);
});

test('guild aura, contribution milestones, subclass bonuses, double-parry and rust apply to strikes', t => {
  t.mock.method(Math, 'random', () => 0.99);
  const baseHit = (overrides: Partial<StrikeInput> = {}) => calculateStrikeOutcome({
    stance: 'Q', grade: 'PERFECT', basePower: 40, overdriveCharge: 0, overdriveActive: false,
    bossShieldPct: 100, sealDamageReductionPct: 0, spiritBonusMult: 1, globalBurstActive: false, combo: 0, ...overrides,
  });

  const plain = baseHit();
  const rusted = baseHit({ isRusted: true });
  assert.equal(rusted.damage, Math.round(plain.damage * 0.8));

  const guildBonus = getGuildAuraBonuses('guild_thien_thai', 5);
  const milestoneBonus = getContributionMilestoneBonuses(['tier_2', 'tier_4']);
  const subBonus = getSubClassBonuses('thunder', 'a');
  const boosted = baseHit({ guildAura: guildBonus, milestoneBonuses: milestoneBonus, subClassBonuses: subBonus });
  assert.ok(boosted.damage > plain.damage * 1.5);
  assert.ok(boosted.nextOverdriveCharge > plain.nextOverdriveCharge);

  const doubleParry = baseHit({ parry: true, isDoubleParry: true });
  const singleParry = baseHit({ parry: true, isDoubleParry: false });
  assert.equal(doubleParry.damage, Math.round(singleParry.damage * (8 / 5)));
});
