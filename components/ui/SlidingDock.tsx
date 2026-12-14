import { ReactNode, useEffect, useRef } from 'react';
import styles from '../../styles/admin-shell.module.css';

// Pages Router shells remount on navigation. Retain only decoration, never user data.
const positions = new Map<
  string,
  { x: number; y: number; width: number; height: number; viewport: number }
>();

/** One decorative pill shared by the active links; links retain their semantics. */
export default function SlidingDock({
  children,
  className,
  route,
  label,
}: {
  children: ReactNode;
  className: string;
  route: string | null;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dock = ref.current;
    if (!dock) return undefined;
    let frame = 0;
    const cacheKey = `${className}:${label || 'admin'}`;
    const previous = positions.get(cacheKey);
    const apply = (position: { x: number; y: number; width: number; height: number }) => {
      dock.style.setProperty('--pill-x', `${position.x}px`);
      dock.style.setProperty('--pill-y', `${position.y}px`);
      dock.style.setProperty('--pill-width', `${position.width}px`);
      dock.style.setProperty('--pill-height', `${position.height}px`);
    };
    const measure = () => {
      const active = dock.querySelector<HTMLElement>('[aria-current="page"], [data-dock-active]');
      dock.toggleAttribute('data-has-active', Boolean(active));
      if (!active) return;
      const a = active.getBoundingClientRect();
      const b = dock.getBoundingClientRect();
      const position = {
        x: a.left - b.left + dock.scrollLeft - dock.clientLeft,
        y: a.top - b.top + dock.scrollTop - dock.clientTop,
        width: a.width,
        height: a.height,
        viewport: window.innerWidth,
      };
      apply(position);
      positions.set(cacheKey, position);
      // Park the hidden hover pill on the active item, so a stale spot from an older layout
      // never stretches a scrolling sidebar.
      if (!dock.hasAttribute('data-hovering')) {
        dock.style.setProperty('--hover-x', `${position.x}px`);
        dock.style.setProperty('--hover-y', `${position.y}px`);
        dock.style.setProperty('--hover-width', `${position.width}px`);
        dock.style.setProperty('--hover-height', `${position.height}px`);
      }
    };
    if (previous && previous.viewport === window.innerWidth) {
      apply(previous);
      dock.setAttribute('data-has-active', '');
      // Paint the previous position before moving to the next route's item.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(measure);
      });
    } else measure();
    const observer = new ResizeObserver(measure);
    const observe = window.setTimeout(() => {
      observer.observe(dock);
      dock.querySelectorAll('a, button').forEach((link) => observer.observe(link));
    }, 50);

    // A second, white pill follows the pointer to the item being pointed at.
    const hoverTo = (event: PointerEvent | FocusEvent) => {
      const item = (event.target as HTMLElement).closest<HTMLElement>('a, button');
      if (!item || !dock.contains(item) || item.matches('[aria-current="page"], [data-dock-active]')) return;
      const a = item.getBoundingClientRect();
      const b = dock.getBoundingClientRect();
      dock.style.setProperty('--hover-x', `${a.left - b.left + dock.scrollLeft - dock.clientLeft}px`);
      dock.style.setProperty('--hover-y', `${a.top - b.top + dock.scrollTop - dock.clientTop}px`);
      dock.style.setProperty('--hover-width', `${a.width}px`);
      dock.style.setProperty('--hover-height', `${a.height}px`);
      dock.setAttribute('data-hovering', '');
    };
    const hoverEnd = () => dock.removeAttribute('data-hovering');
    dock.addEventListener('pointerover', hoverTo);
    dock.addEventListener('focusin', hoverTo);
    dock.addEventListener('pointerleave', hoverEnd);
    dock.addEventListener('focusout', hoverEnd);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(observe);
      dock.removeEventListener('pointerover', hoverTo);
      dock.removeEventListener('focusin', hoverTo);
      dock.removeEventListener('pointerleave', hoverEnd);
      dock.removeEventListener('focusout', hoverEnd);
    };
  }, [route, className, label]);
  return (
    <div
      ref={ref}
      role={label ? 'navigation' : undefined}
      aria-label={label}
      className={`${className} ${styles.slidingDock}`}
    >
      <span className={styles.hoverPill} aria-hidden />
      <span className={styles.slidingPill} aria-hidden />
      {children}
    </div>
  );
}
