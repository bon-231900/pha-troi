import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challenge, dayKey, calibration, evaluate, target, beatIndex, validTaps, BEATS } from '../../../shared/daily.ts';
import { advanceRun, judgeStrike, newRun } from './forgeRun.ts';

test('daily reset uses midnight in Vietnam and all players share a pattern', () => {
  const before = Date.parse('2026-12-26T16:59:59.999Z');
  assert.equal(dayKey(before), '2026-12-26');
  assert.equal(dayKey(before + 1), '2026-12-27');
  const p = challenge(dayKey(before));
  assert.deepEqual(p, challenge('2026-12-26'));
  assert.notDeepEqual(p.counters, challenge(dayKey(before + 1)).counters);
  assert.equal(new Set(p.choices).size, 3);
  assert.equal(p.counters.length, 6);
  assert.ok(p.counters.every((n,i) => Math.floor(n/15) === i));
});

test('scoring uses exactly one timestamp per beat and a separate window for counters', () => {
  const taps = Array(BEATS).fill(0);
  const counters = challenge('2026-12-27').counters;
  assert.deepEqual(evaluate(taps,counters,'stone'), {score:10800, perfect:90, parries:6});
  assert.equal(evaluate(taps,counters,'echo').score,11340);
  assert.equal(evaluate(taps,counters,'spark').score,11280);
  assert.equal(evaluate(taps,counters,'needle').score,11520);
  assert.equal(evaluate(taps.map(()=>98),counters,'breath').perfect,90);
  assert.equal(evaluate(taps.map(()=>180),counters,'stone').parries,6);
  assert.equal(evaluate(taps.map(()=>null),counters,'needle').score,0);
  assert.equal(beatIndex(target(3)-300),3);
  assert.equal(beatIndex(target(3)+300),4);
  assert.ok(validTaps(taps));
  assert.ok(!validTaps(taps.slice(1)));
  assert.ok(!validTaps(taps.map(()=>300)));
  taps[4]=295; taps[5]=-299;
  assert.ok(!validTaps(taps));
});

test('median calibration ignores extreme taps, caps both signs, and shifts parry and strike timing', () => {
  assert.equal(calibration([0,1]),null);
  assert.equal(calibration([-250,105,110,110,115,120,140,240]),113);
  assert.equal(calibration(Array(8).fill(250)),180);
  assert.equal(calibration(Array(8).fill(-250)),-180);
  const run = {...newRun(), started:true, phase:.25, counter:-150};
  assert.equal(judgeStrike(run,false,false).perfect,false);
  assert.deepEqual(judgeStrike(run,false,false,0,150),{perfect:true,parry:true,beat:0});
  assert.equal(advanceRun(run,100,false,false,false,0,150).missed,false);
  assert.equal(advanceRun(run,141,false,false,false,0,150).missed,true);
});
