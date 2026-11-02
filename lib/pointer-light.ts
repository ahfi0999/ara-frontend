/**
 * A soft light that follows the pointer across white cards and metric tiles.
 * One delegated listener for the whole app; the light itself is CSS
 * (see .mantine-Paper-root / .ui-metric in styles/fiona-system.css).
 */
const CARDS = '.mantine-Paper-root, .mantine-Card-root, .ui-panel, .ui-metric, [data-pointer-light]';

export function trackPointerLight() {
  if (typeof window === 'undefined') return () => undefined;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current: HTMLElement | null = null;
  let frame = 0;
  let last: PointerEvent | null = null;

  const clear = () => {
    current?.style.removeProperty('--mx');
    current?.style.removeProperty('--my');
    current = null;
  };

  const paint = () => {
    frame = 0;
    if (!last) return;
    const card = (last.target as Element | null)?.closest?.<HTMLElement>(CARDS) ?? null;
    if (card !== current) clear();
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${last.clientX - rect.left}px`);
    card.style.setProperty('--my', `${last.clientY - rect.top}px`);
    current = card;
  };

  const onMove = (event: PointerEvent) => {
    if (reduced.matches || event.pointerType === 'touch') return;
    last = event;
    if (!frame) frame = requestAnimationFrame(paint);
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', clear);
  return () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', clear);
    cancelAnimationFrame(frame);
    clear();
  };
}
