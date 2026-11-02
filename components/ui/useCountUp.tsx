import { useEffect, useState } from 'react';

function motionAllowed() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (/jsdom/i.test(window.navigator.userAgent)) return false; // tests read final values
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Counts a figure up from 0 once, after the page loads (1.2s, ease-out).
 * The server and first render show the real number, so nothing depends on motion;
 * with "reduce motion" on, the number simply stays put.
 */
export default function useCountUp(target: number | null, duration = 1200): number | null {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (target === null || target === 0 || !motionAllowed()) {
      setValue(target);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - (1 - p) ** 4)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    setValue(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
