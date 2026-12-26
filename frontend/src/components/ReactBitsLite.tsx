import React, { useEffect, useMemo, useRef, useState } from 'react';

// ==============================================================================
// PHÁ TRỜI · REACT-BITS LITE (ZERO EXTRA DEPENDENCIES)
// Lightweight, prefers-reduced-motion compliant adaptations of:
// - CountUp (tabular-nums RAF easing counter)
// - DecryptedText (antique glyph scramble-to-reveal)
// - ClickSpark (bounded brass-spark micro canvas)
// ==============================================================================

const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

// ------------------------------------------------------------------------------
// 1. CountUp
// ------------------------------------------------------------------------------
export interface CountUpProps {
  to: number;
  from?: number;
  duration?: number; // seconds
  separator?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  startWhen?: boolean;
  className?: string;
}

const COMPACT_UNITS: Array<[number, string]> = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

function formatNumber(
  value: number,
  options: { separator: string; decimals: number; compact: boolean; prefix: string; suffix: string }
): string {
  const { separator, decimals, compact, prefix, suffix } = options;
  let scaled = value;
  let unit = '';
  let digits = decimals;

  if (compact) {
    const match = COMPACT_UNITS.find(([size]) => Math.abs(value) >= size);
    if (match) {
      scaled = value / match[0];
      unit = match[1];
      digits = decimals > 0 ? decimals : Math.abs(scaled) < 100 ? 1 : 0;
    }
  }

  const fixed = Math.abs(scaled).toFixed(digits);
  const [intPart, fracPart] = fixed.split('.');
  const grouped = separator ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator) : intPart;
  const sign = scaled < 0 && Number(fixed) !== 0 ? '-' : '';
  return `${prefix}${sign}${grouped}${fracPart ? `.${fracPart}` : ''}${unit}${suffix}`;
}

export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  duration = 1.1,
  separator = ',',
  prefix = '',
  suffix = '',
  decimals = 0,
  compact = false,
  startWhen = true,
  className = '',
}) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const currentValRef = useRef<number>(from);
  const initializedRef = useRef<boolean>(false);
  const [inView, setInView] = useState<boolean>(false);

  const formattedInitial = useMemo(
    () => formatNumber(startWhen && prefersReducedMotion() ? to : from, { separator, decimals, compact, prefix, suffix }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const node = spanRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = spanRef.current;
    if (!node || !startWhen || !inView) return;

    const opts = { separator, decimals, compact, prefix, suffix };

    if (prefersReducedMotion() || duration <= 0) {
      currentValRef.current = to;
      initializedRef.current = true;
      node.textContent = formatNumber(to, opts);
      return;
    }

    const startVal = initializedRef.current ? currentValRef.current : from;
    initializedRef.current = true;

    if (startVal === to) {
      node.textContent = formatNumber(to, opts);
      return;
    }

    let rafId = 0;
    const durationMs = Math.max(120, duration * 1000);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const val = startVal + (to - startVal) * eased;
      currentValRef.current = val;
      node.textContent = formatNumber(val, opts);

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentValRef.current = to;
        node.textContent = formatNumber(to, opts);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [to, from, duration, separator, prefix, suffix, decimals, compact, startWhen, inView]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`.trim()}>
      {formattedInitial}
    </span>
  );
};

// ------------------------------------------------------------------------------
// 2. DecryptedText
// ------------------------------------------------------------------------------
export interface DecryptedTextProps {
  text: string;
  speed?: number; // ms per frame
  maxIterations?: number;
  sequential?: boolean;
  characters?: string;
  animateOn?: 'mount' | 'view' | 'hover';
  className?: string;
  encryptedClassName?: string;
}

const DEFAULT_SCRAMBLE_CHARS = '破天道玄雷火鍛ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·';

export const DecryptedText: React.FC<DecryptedTextProps> = ({
  text,
  speed = 28,
  maxIterations = 8,
  sequential = true,
  characters = DEFAULT_SCRAMBLE_CHARS,
  animateOn = 'view',
  className = '',
  encryptedClassName = 'text-[#d4a24c]/75',
}) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const chars = useMemo(() => Array.from(text), [text]);
  const pool = useMemo(() => Array.from(characters), [characters]);

  const [revealedCount, setRevealedCount] = useState<number>(() =>
    animateOn === 'hover' || prefersReducedMotion() ? chars.length : 0
  );
  const [scrambled, setScrambled] = useState<string[]>(() => chars);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  const stopAnimation = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsAnimating(false);
  };

  const runReveal = () => {
    stopAnimation();
    if (prefersReducedMotion() || chars.length === 0) {
      setRevealedCount(chars.length);
      setScrambled(chars);
      return;
    }

    setIsAnimating(true);
    let stepIndex = 0;
    const totalNonSpace = chars.length;

    timerRef.current = window.setInterval(() => {
      stepIndex += 1;

      if (sequential) {
        const nextRevealed = Math.min(totalNonSpace, Math.ceil((stepIndex / Math.max(1, totalNonSpace)) * totalNonSpace * 1.35));
        setRevealedCount(nextRevealed);
        setScrambled(
          chars.map((ch, idx) => {
            if (idx < nextRevealed || /\s/.test(ch)) return ch;
            return pool[Math.floor(Math.random() * pool.length)] ?? ch;
          })
        );
        if (nextRevealed >= totalNonSpace) {
          stopAnimation();
        }
      } else {
        if (stepIndex >= maxIterations) {
          setRevealedCount(chars.length);
          setScrambled(chars);
          stopAnimation();
        } else {
          setRevealedCount(0);
          setScrambled(
            chars.map((ch) => (/\s/.test(ch) ? ch : (pool[Math.floor(Math.random() * pool.length)] ?? ch)))
          );
        }
      }
    }, Math.max(16, speed));
  };

  // Trigger on mount or text change
  useEffect(() => {
    if (animateOn === 'mount') {
      runReveal();
    } else if (animateOn === 'hover') {
      stopAnimation();
      setRevealedCount(chars.length);
      setScrambled(chars);
    }
    return () => stopAnimation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, animateOn]);

  // Trigger on intersection when animateOn === 'view'
  useEffect(() => {
    if (animateOn !== 'view') return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      runReveal();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          runReveal();
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      stopAnimation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, animateOn]);

  return (
    <span
      ref={containerRef}
      className={`inline ${className}`.trim()}
      onMouseEnter={animateOn === 'hover' ? runReveal : undefined}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {chars.map((ch, idx) => {
          const isRevealed = !isAnimating || idx < revealedCount || /\s/.test(ch);
          return (
            <span key={idx} className={isRevealed ? undefined : encryptedClassName}>
              {isRevealed ? ch : (scrambled[idx] ?? ch)}
            </span>
          );
        })}
      </span>
    </span>
  );
};

// ------------------------------------------------------------------------------
// 3. ClickSpark (Subtle Brass Spark Canvas Wrapper)
// ------------------------------------------------------------------------------
export interface ClickSparkProps {
  sparkColor?: string | string[];
  sparkSize?: number;
  sparkRadius?: number;
  sparkCount?: number;
  sparkWidth?: number;
  duration?: number;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

interface SparkParticle {
  angle: number;
  reach: number;
  scale: number;
  color: string;
}

interface SparkBurst {
  x: number;
  y: number;
  start: number;
  duration: number;
  size: number;
  radius: number;
  width: number;
  sparks: SparkParticle[];
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  ratio: number;
  left: number;
  top: number;
}

const MAX_ACTIVE_BURSTS = 12;

export const ClickSpark: React.FC<ClickSparkProps> = ({
  sparkColor = ['#d4a24c', '#e6be72', '#c85a2b'],
  sparkSize = 9,
  sparkRadius = 24,
  sparkCount = 7,
  sparkWidth = 1.5,
  duration = 340,
  disabled = false,
  className = '',
  children,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLSpanElement | null>(null);
  const configRef = useRef({ sparkColor, sparkSize, sparkRadius, sparkCount, sparkWidth, duration, disabled });
  configRef.current = { sparkColor, sparkSize, sparkRadius, sparkCount, sparkWidth, duration, disabled };

  useEffect(() => {
    const root = rootRef.current;
    const layer = layerRef.current;
    if (!root || !layer) return;

    const bursts: SparkBurst[] = [];
    let rafId = 0;

    const removeBurst = (burst: SparkBurst) => {
      burst.canvas.remove();
      const idx = bursts.indexOf(burst);
      if (idx >= 0) bursts.splice(idx, 1);
    };

    const tick = (now: number) => {
      rafId = 0;
      for (const burst of [...bursts]) {
        const elapsed = now - burst.start;
        const p = elapsed / burst.duration;
        if (p >= 1) {
          removeBurst(burst);
          continue;
        }

        const ctx = burst.ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, burst.canvas.width, burst.canvas.height);
        ctx.setTransform(burst.ratio, 0, 0, burst.ratio, -burst.left * burst.ratio, -burst.top * burst.ratio);

        const eased = 1 - Math.pow(1 - p, 3);
        const alpha = p < 0.5 ? 0.85 : 0.85 * (1 - (p - 0.5) / 0.5);
        ctx.lineCap = 'round';

        for (const s of burst.sparks) {
          const dist = burst.radius * s.reach * eased;
          const len = burst.size * s.scale * Math.pow(1 - p, 1.5);
          const x1 = burst.x + Math.cos(s.angle) * dist;
          const y1 = burst.y + Math.sin(s.angle) * dist;
          const x2 = burst.x + Math.cos(s.angle) * (dist + Math.max(0.5, len));
          const y2 = burst.y + Math.sin(s.angle) * (dist + Math.max(0.5, len));

          ctx.globalAlpha = Math.max(0, alpha);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = burst.width;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      if (bursts.length > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const spawn = (clientX: number, clientY: number) => {
      const cfg = configRef.current;
      if (cfg.disabled || prefersReducedMotion()) return;

      const colors = Array.isArray(cfg.sparkColor) ? cfg.sparkColor : [cfg.sparkColor];
      const count = Math.max(3, Math.min(16, Math.round(cfg.sparkCount)));
      const step = (Math.PI * 2) / count;
      const offset = Math.random() * Math.PI * 2;

      const sparks: SparkParticle[] = Array.from({ length: count }, (_, i) => ({
        angle: offset + step * i + (Math.random() - 0.5) * 0.25,
        reach: 0.85 + Math.random() * 0.3,
        scale: 0.8 + Math.random() * 0.35,
        color: colors[i % colors.length] || '#d4a24c',
      }));

      const pad = cfg.sparkRadius * 1.3 + cfg.sparkSize * 1.4 + 6;
      const rect = root.getBoundingClientRect();
      const left = Math.max(clientX - pad, 0);
      const top = Math.max(clientY - pad, 0);
      const right = Math.min(clientX + pad, window.innerWidth);
      const bottom = Math.min(clientY + pad, window.innerHeight);
      if (right - left < 2 || bottom - top < 2) return;

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((right - left) * ratio);
      canvas.height = Math.ceil((bottom - top) * ratio);
      Object.assign(canvas.style, {
        position: 'absolute',
        left: `${left - rect.left}px`,
        top: `${top - rect.top}px`,
        width: `${right - left}px`,
        height: `${bottom - top}px`,
        display: 'block',
        pointerEvents: 'none',
      });
      canvas.setAttribute('aria-hidden', 'true');
      layer.appendChild(canvas);

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.remove();
        return;
      }

      bursts.push({
        x: clientX,
        y: clientY,
        start: performance.now(),
        duration: Math.max(120, cfg.duration),
        size: cfg.sparkSize,
        radius: cfg.sparkRadius,
        width: cfg.sparkWidth,
        sparks,
        canvas,
        ctx,
        ratio,
        left,
        top,
      });

      while (bursts.length > MAX_ACTIVE_BURSTS) {
        removeBurst(bursts[0]);
      }

      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      spawn(event.clientX, event.clientY);
    };

    root.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      root.removeEventListener('pointerdown', handlePointerDown);
      for (const b of [...bursts]) removeBurst(b);
    };
  }, []);

  return (
    <div ref={rootRef} className={`relative isolate ${className}`.trim()}>
      {children}
      <span
        ref={layerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 overflow-visible"
      />
    </div>
  );
};
