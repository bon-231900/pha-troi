import { useCallback, useEffect, useRef, useState } from 'react';
import { advanceRun, chooseRelic, newRun, parryWindow, WARNING_MS, type ForgeRun } from './forgeRun';
import { soundEngine } from './audio';

function hasVisibleRunDelta(prev: ForgeRun, next: ForgeRun): boolean {
  return (
    Math.round(prev.heat) !== Math.round(next.heat) ||
    (prev.overheat > 0) !== (next.overheat > 0) ||
    Math.round(prev.durability) !== Math.round(next.durability) ||
    prev.guard !== next.guard ||
    (prev.fever > 0) !== (next.fever > 0) ||
    prev.progress !== next.progress ||
    prev.parries !== next.parries ||
    prev.relics.length !== next.relics.length ||
    prev.choices.length !== next.choices.length ||
    prev.started !== next.started ||
    prev.rustStacks !== next.rustStacks ||
    prev.counterFollowUp !== next.counterFollowUp
  );
}

export function useForgeRun(
  session: string,
  enabled: boolean,
  broken: boolean,
  gravity: boolean,
  keepHeat: boolean,
  decayReductionPct: number,
  latency: number,
  onMiss: () => void,
  vaultId = 1,
  extraParryMs = 0,
  heatFloorBonus = 0
) {
  const [run, setRun] = useState(newRun);
  const needle = useRef<HTMLSpanElement>(null);
  const counterWrapRef = useRef<HTMLDivElement>(null);
  const counterRingRef = useRef<HTMLDivElement>(null);
  const counterTextRef = useRef<HTMLDivElement>(null);
  const live = useRef(run);
  const lastCommittedRef = useRef(run);
  const miss = useRef(onMiss);
  miss.current = onMiss;
  const commit = useCallback((next: ForgeRun) => {
    live.current = next;
    lastCommittedRef.current = next;
    setRun(next);
  }, []);
  useEffect(() => { commit(newRun()); }, [session, commit]);

  const picking = run.choices.length > 0;
  const active = enabled && !picking;
  const pick = useCallback((i: number) => commit(chooseRelic(live.current, i)), [commit]);

  useEffect(() => {
    if (!active || !run.started) {
      if (counterWrapRef.current) {
        counterWrapRef.current.style.display = 'none';
      }
      return;
    }
    let last = performance.now();
    let paint = last;
    let frame: number;
    const windowMs = parryWindow(gravity, extraParryMs);
    function tick(now: number) {
      const dt = Math.max(0, Math.min(100, now - last));
      last = now;
      if (!document.hidden) {
        const next = advanceRun(
          live.current,
          dt,
          broken,
          keepHeat,
          gravity,
          decayReductionPct,
          latency,
          vaultId,
          extraParryMs,
          heatFloorBonus
        );
        live.current = next.run;
        if (needle.current) {
          needle.current.style.left = ((next.run.phase + .5) % 1) * 100 + '%';
        }
        // Drive Sky Counter warning directly via DOM refs at 60 FPS (zero App.tsx React re-renders)
        const wrap = counterWrapRef.current;
        if (wrap) {
          if (next.run.counter <= WARNING_MS) {
            wrap.style.display = 'block';
            if (counterRingRef.current) {
              counterRingRef.current.style.transform =
                'scale(' + (1 + Math.max(0, next.run.counter) / 560).toFixed(3) + ')';
            }
            if (counterTextRef.current) {
              const prefix = next.run.counterFollowUp ? 'SONG KÍCH' : 'THIÊN PHẠT';
              counterTextRef.current.textContent =
                next.run.counter <= windowMs
                  ? 'GÕ NGAY · Q'
                  : prefix + ' · ' + (Math.max(0, next.run.counter) / 1000).toFixed(1) + ' s';
            }
          } else if (wrap.style.display !== 'none') {
            wrap.style.display = 'none';
          }
        }
        if (next.warn) soundEngine.warnCounter();
        if (next.missed) miss.current();
        if (next.missed || (now - paint >= 350 && hasVisibleRunDelta(lastCommittedRef.current, next.run))) {
          paint = now;
          lastCommittedRef.current = next.run;
          setRun(next.run);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, run.started, broken, gravity, keepHeat, decayReductionPct, latency, vaultId, extraParryMs, heatFloorBonus]);
  return { run, needle, counterWrapRef, counterRingRef, counterTextRef, live, commit, pick, active, picking };
}
