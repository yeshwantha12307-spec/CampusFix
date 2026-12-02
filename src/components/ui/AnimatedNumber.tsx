// ==============================================================================
// CAMPUSFIX AI — INSTITUTIONAL KPI COUNT-UP NUMBER DISPLAY
// Respects prefers-reduced-motion and cleans up animation frames cleanly
// ==============================================================================

'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 650,
  className = '',
}) => {
  const target = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [displayValue, setDisplayValue] = useState<number>(target);
  const previousValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplayValue(target);
      return;
    }

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion || durationMs <= 0) {
      previousValueRef.current = target;
      setDisplayValue(target);
      return;
    }

    const startValue = previousValueRef.current === null ? 0 : previousValueRef.current;
    previousValueRef.current = target;

    if (startValue === target) {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (target - startValue) * eased);
      setDisplayValue(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  return <span className={`tabular-nums ${className}`}>{displayValue}</span>;
};
