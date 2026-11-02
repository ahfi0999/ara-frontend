import { useEffect, useRef } from 'react';

/** Observe only this shell's scroller; no React renders on scroll. */
export default function useGlassHeader() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = ref.current;
    const shell = header?.parentElement;
    const scroller = shell?.querySelector<HTMLElement>('[data-shell-scroll]');
    if (!header || !shell || !scroller) return undefined;
    const measure = () =>
      shell.style.setProperty('--shell-header-height', `${header.offsetHeight}px`);
    const scroll = () => header.toggleAttribute('data-scrolled', scroller.scrollTop > 8);
    measure();
    scroll();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    scroller.addEventListener('scroll', scroll, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', scroll);
      shell.style.removeProperty('--shell-header-height');
    };
  }, []);
  return ref;
}
