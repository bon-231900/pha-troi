import { useCallback, useEffect, useRef, useState } from 'react';
import { advanceRun, chooseRelic, newRun, type ForgeRun } from './forgeRun';
import { soundEngine } from './audio';

export function useForgeRun(session: string, enabled: boolean, broken: boolean, gravity: boolean,
  keepHeat: boolean, decayReductionPct: number, latency: number, onMiss: () => void) {
  const [run, setRun] = useState(newRun);
  const needle = useRef<HTMLSpanElement>(null);
  const live = useRef(run);
  const miss = useRef(onMiss);
  miss.current = onMiss;
  const commit = useCallback((next: ForgeRun) => {
    live.current = next;
    setRun(next);
  }, []);
  useEffect(() => { commit(newRun()); }, [session, commit]);

  const picking = run.choices.length > 0;
  const active = enabled && !picking;
  const pick = useCallback((i: number) => commit(chooseRelic(live.current, i)), [commit]);
  useEffect(() => {
    if (!active || !run.started) return;
    let last = performance.now();
    let paint = last;
    let frame: number;
    function tick(now: number) {
      const dt = Math.max(0, Math.min(100, now - last));
      last = now;
      if (!document.hidden) {
        const next = advanceRun(live.current, dt, broken, keepHeat, gravity, decayReductionPct, latency);
        live.current = next.run;
        if (needle.current) {
          needle.current.style.left = ((next.run.phase + .5) % 1) * 100 + '%';
        }
        if (next.warn) soundEngine.warnCounter();
        if (next.missed) miss.current();
        if (now - paint >= 100 || next.run.counter < 1250 || next.missed) {
          paint = now;
          setRun(next.run);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, run.started, broken, gravity, keepHeat, decayReductionPct, latency]);
  return { run, needle, live, commit, pick, active, picking };
}
