import { useRef } from 'react';
import styles from './WelcomeCard.module.css';

type WelcomeCardProps = {
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

// How far each decoration layer shifts with the pointer, in pixels.
const DEPTH: [string, number][] = [
  [styles.glow, 10],
  [styles.dots, 6],
  [styles.ringOuter, 18],
  [styles.ringInner, 29],
  [styles.orbitOuter, 18],
  [styles.orbitInner, 29],
  [styles.bar, 22],
];

/** Navy card with a decorative, slowly moving brand pattern on its right side. */
export default function WelcomeCard({ children, className, ...aria }: WelcomeCardProps) {
  const art = useRef<HTMLDivElement>(null);
  const reduced = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The layers shift at different depths as the pointer moves across the card.
  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!art.current || reduced() || event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    DEPTH.forEach(([name, depth]) => {
      const layer = art.current?.querySelector<HTMLElement>(`.${name}`);
      if (layer) layer.style.translate = `${(-x * depth).toFixed(1)}px ${(-y * depth).toFixed(1)}px`;
    });
  };
  const onPointerLeave = () => {
    art.current?.querySelectorAll<HTMLElement>('span').forEach((layer) => {
      layer.style.translate = '0 0';
    });
  };

  return (
    <section
      {...aria}
      className={`${styles.card} ${className ?? ''}`}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div ref={art} className={styles.art} aria-hidden="true">
        <span className={styles.glow} />
        <span className={styles.dots} />
        <span className={styles.ringOuter} />
        <span className={styles.ringInner} />
        <span className={styles.orbitOuter}>
          <i />
        </span>
        <span className={styles.orbitInner}>
          <i />
        </span>
        <span className={styles.bar} />
      </div>
      <div className={styles.content}>{children}</div>
    </section>
  );
}
