import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ORACLE_MOOD_META,
  buildLocalOracleFallback,
  fetchOracleTaunt,
  type OracleTauntResponse,
} from '../game/oracleClient.ts';

export interface SkyOracleBannerProps {
  vaultId: number;
  bossHpRatio: number;
  isShieldBroken: boolean;
  compact?: boolean;
}

const POLL_INTERVAL_MS = 45_000;
const DECRYPT_GLYPHS = '◈◇△▽≡═║╬┼─·';
const DECRYPT_STEP_MS = 22;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface DecryptedOracleLineProps {
  text: string;
  accentHex: string;
  compact?: boolean;
}

const DecryptedOracleLine: React.FC<DecryptedOracleLineProps> = ({
  text,
  accentHex,
  compact = false,
}) => {
  const chars = useMemo(() => Array.from(text), [text]);
  const [revealedCount, setRevealedCount] = useState<number>(() =>
    prefersReducedMotion() ? chars.length : 0
  );
  const [tick, setTick] = useState<number>(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setRevealedCount(chars.length);
      return;
    }

    setRevealedCount(0);
    setTick(0);

    // Advance fast enough so a 100-char Vietnamese sentence settles cleanly in ~550ms
    const stride = Math.max(1, Math.ceil(chars.length / 26));
    let current = 0;

    const timer = window.setInterval(() => {
      current = Math.min(chars.length, current + stride);
      setRevealedCount(current);
      setTick((prev) => prev + 1);
      if (current >= chars.length) {
        window.clearInterval(timer);
      }
    }, DECRYPT_STEP_MS);

    return () => window.clearInterval(timer);
  }, [chars]);

  const renderedChars = useMemo(() => {
    const settled = chars.slice(0, revealedCount).join('');
    if (revealedCount >= chars.length) {
      return { settled, scrambled: '' };
    }
    const leadWindow = Math.min(chars.length - revealedCount, 8);
    let scrambled = '';
    for (let i = 0; i < leadWindow; i++) {
      const ch = chars[revealedCount + i];
      if (/\s/.test(ch)) {
        scrambled += ch;
      } else {
        const idx = (tick * 3 + i * 7 + (ch.codePointAt(0) ?? 0)) % DECRYPT_GLYPHS.length;
        scrambled += DECRYPT_GLYPHS[idx];
      }
    }
    return { settled, scrambled };
  }, [chars, revealedCount, tick]);

  return (
    <p
      className={
        compact
          ? 'font-serif-vn text-[12px] leading-[1.35] text-[#ede6d6] line-clamp-2'
          : 'font-serif-vn text-[13px] sm:text-[14px] leading-[1.45] text-[#ede6d6]'
      }
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        “{renderedChars.settled}
        {renderedChars.scrambled ? (
          <span style={{ color: accentHex, opacity: 0.72 }}>{renderedChars.scrambled}</span>
        ) : null}
        {revealedCount >= chars.length ? '”' : ''}
      </span>
    </p>
  );
};

export const SkyOracleBanner: React.FC<SkyOracleBannerProps> = ({
  vaultId,
  bossHpRatio,
  isShieldBroken,
  compact = false,
}) => {
  const [oracle, setOracle] = useState<OracleTauntResponse>(() =>
    buildLocalOracleFallback(vaultId, { bossHpRatio, isShieldBroken })
  );

  // Keep latest combat context accessible to the 45s poll without resetting the interval on HP ticks
  const combatRef = useRef({ bossHpRatio, isShieldBroken });
  combatRef.current = { bossHpRatio, isShieldBroken };

  const prevShieldBrokenRef = useRef<boolean>(isShieldBroken);

  useEffect(() => {
    let active = true;

    const pullTaunt = async () => {
      const next = await fetchOracleTaunt(vaultId, {
        bossHpRatio: combatRef.current.bossHpRatio,
        isShieldBroken: combatRef.current.isShieldBroken,
      });
      if (active) {
        setOracle(next);
      }
    };

    void pullTaunt();
    const intervalId = window.setInterval(() => {
      void pullTaunt();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [vaultId]);

  // Trigger an immediate refresh when the boss shield breaks
  useEffect(() => {
    const wasBroken = prevShieldBrokenRef.current;
    prevShieldBrokenRef.current = isShieldBroken;

    if (!wasBroken && isShieldBroken) {
      let active = true;
      void fetchOracleTaunt(vaultId, {
        bossHpRatio: combatRef.current.bossHpRatio,
        isShieldBroken: true,
      }).then((next) => {
        if (active) {
          setOracle(next);
        }
      });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [isShieldBroken, vaultId]);

  const moodMeta = ORACLE_MOOD_META[oracle.mood] ?? ORACLE_MOOD_META.mocking;
  const clampedHpPct = Math.max(0, Math.min(100, Math.round(bossHpRatio * 100)));

  return (
    <aside
      aria-label="Lời phán của Thiên Đạo"
      aria-live="polite"
      className={
        compact
          ? 'w-full rounded-[4px] bg-[#060914] px-3 py-2 text-left'
          : 'w-full rounded-[4px] bg-[#060914] px-4 py-2.5 text-left'
      }
      style={{
        border: `1px solid ${moodMeta.borderHex}`,
        borderLeft: `3px solid ${moodMeta.accentHex}`,
      }}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[6px] w-[6px] shrink-0 rounded-[1px]"
            style={{ backgroundColor: moodMeta.accentHex }}
          />
          <span
            className={
              compact
                ? 'truncate font-sans-vn text-[9px] font-semibold uppercase tracking-[0.14em]'
                : 'truncate font-sans-vn text-[10px] font-semibold uppercase tracking-[0.16em]'
            }
            style={{ color: moodMeta.accentHex }}
          >
            {moodMeta.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-tech text-[10px] tracking-[0.06em] text-[#9ba3b4]">
          {!compact && oracle.targetName ? (
            <span className="max-w-[160px] truncate text-[#c9bfa9]">
              Đích danh: {oracle.targetName}
            </span>
          ) : null}
          <span className="text-[#858e9f]">
            {oracle.vaultName} · {clampedHpPct}%
          </span>
        </div>
      </div>

      <DecryptedOracleLine
        text={oracle.taunt}
        accentHex={moodMeta.accentHex}
        compact={compact}
      />
    </aside>
  );
};

export default SkyOracleBanner;
