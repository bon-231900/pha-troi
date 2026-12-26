import React, { useEffect, useRef, useState } from 'react';

// ==============================================================================
// PHÁ TRỜI · BENTO TILT (ANTI-AI EDITORIAL EDITION)
// Subtle ±3deg perspective tilt inspired by award-winning-website/Features.jsx.
// Strictly honors prefers-reduced-motion and disables on coarse touch pointers.
// ==============================================================================

export interface BentoTiltProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  disabled?: boolean;
  onClick?: () => void;
  role?: string;
  tabIndex?: number;
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  ariaLabel?: string;
}

export const BentoTilt: React.FC<BentoTiltProps> = ({
  children,
  className = '',
  maxTiltDeg = 3,
  disabled = false,
  onClick,
  role,
  tabIndex,
  onKeyDown,
  ariaLabel,
}) => {
  const itemRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState<string>('');
  const [allowMotion, setAllowMotion] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(pointer: fine)');

    const sync = () => {
      setAllowMotion(!reducedQuery.matches && finePointerQuery.matches);
    };
    sync();

    reducedQuery.addEventListener?.('change', sync);
    finePointerQuery.addEventListener?.('change', sync);
    return () => {
      reducedQuery.removeEventListener?.('change', sync);
      finePointerQuery.removeEventListener?.('change', sync);
    };
  }, []);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !allowMotion || !itemRef.current) return;

    const { left, top, width, height } = itemRef.current.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;

    const relativeX = Math.max(0, Math.min(1, (event.clientX - left) / width));
    const relativeY = Math.max(0, Math.min(1, (event.clientY - top) / height));

    const clampedMax = Math.min(3, Math.max(0, maxTiltDeg));
    const tiltX = (relativeY - 0.5) * (clampedMax * 2);
    const tiltY = (relativeX - 0.5) * -(clampedMax * 2);

    setTransformStyle(
      `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale3d(0.992, 0.992, 1)`
    );
  };

  const handleMouseLeave = () => {
    if (transformStyle) {
      setTransformStyle('');
    }
  };

  return (
    <div
      ref={itemRef}
      className={className}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      style={{
        transform: disabled || !allowMotion ? undefined : transformStyle || undefined,
        transition: allowMotion ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
        willChange: allowMotion && transformStyle ? 'transform' : undefined,
      }}
    >
      {children}
    </div>
  );
};

export default BentoTilt;
