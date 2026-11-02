'use client';

import { useEffect, useState } from 'react';
import styles from '../../styles/module-loading.module.css';

export function moduleName(url: string) {
  const path = url.split(/[?#]/)[0];
  if (path === '/admin' || path === '/dashboard') return 'dashboard';
  if (path === '/my-training') return 'my training';
  if (path.startsWith('/training-program/progress/')) return 'training progress';
  if (path.startsWith('/training-program/')) return 'lesson';
  if (path.startsWith('/trainer')) return 'assigned training';
  if (path.startsWith('/reports')) return 'reports';
  if (path === '/profile') return 'settings';
  if (path.startsWith('/training-certificate')) return 'training certificates';
  const names: Record<string, string> = {
    batches: 'batches', 'training-batches': 'batches', 'training-programs': 'courses',
    analytics: 'reports', trainers: 'trainers', trainees: 'trainees',
    'trainee-directory': 'trainees', crm: 'fee management', 'lead-management': 'leads',
    'email-center': 'email center', 'email-logs': 'email logs', templates: 'templates',
    slack: 'Slack', zoom: 'Zoom accounts', 'users-roles': 'users and roles', settings: 'settings',
  };
  return names[path.split('/')[2]] || 'page';
}

type Shape = 'dashboard' | 'cards' | 'lesson' | 'split' | 'list';

/** Which page shape to sketch while a module loads. */
function shapeFor(name: string): Shape {
  if (name === 'dashboard') return 'dashboard';
  if (['courses', 'my training', 'assigned training', 'training progress', 'reports'].includes(name)) return 'cards';
  if (name === 'lesson') return 'lesson';
  if (['settings', 'email center', 'templates'].includes(name)) return 'split';
  return 'list';
}

const B = ({ className = '' }: { className?: string }) => <div className={`${styles.block} ${className}`} />;

function Header() {
  return (
    <div className={styles.header}>
      <B className={styles.eyebrow} />
      <B className={styles.title} />
      <B className={styles.subtitle} />
    </div>
  );
}

function Toolbar() {
  return (
    <div className={styles.toolbar}>
      <B className={styles.tabs} />
      <B className={styles.search} />
    </div>
  );
}

function DashboardShape() {
  return (
    <>
      <div className={`${styles.block} ${styles.welcome}`} />
      <div className={styles.groups}>
        {[0, 1, 2, 3].map((g) => (
          <div className={styles.card} key={g}>
            <div className={styles.cardHead}>
              <B className={styles.circle} />
              <div className={styles.lines}>
                <B className={styles.line60} />
                <B className={styles.line40} />
              </div>
            </div>
            <div className={styles.tiles}>
              {[0, 1, 2, 3].map((t) => (
                <B className={styles.tile} key={t} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function CardsShape() {
  return (
    <>
      <Header />
      <Toolbar />
      <div className={styles.grid}>
        {Array.from({ length: 8 }, (_, i) => (
          <div className={styles.card} key={i}>
            <B className={styles.media} />
            <div className={styles.lines}>
              <B className={styles.line40} />
              <B className={styles.line80} />
              <B className={styles.line60} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ListShape() {
  return (
    <>
      <Header />
      <Toolbar />
      <div className={`${styles.card} ${styles.rows}`}>
        {Array.from({ length: 6 }, (_, i) => (
          <div className={styles.row} key={i}>
            <B className={styles.circle} />
            <div className={styles.lines}>
              <B className={styles.line40} />
              <B className={styles.line25} />
            </div>
            <B className={styles.pill} />
            <B className={styles.button} />
          </div>
        ))}
      </div>
    </>
  );
}

function LessonShape() {
  return (
    <div className={styles.lesson}>
      <div className={`${styles.card} ${styles.syllabus}`}>
        <B className={styles.line60} />
        {Array.from({ length: 6 }, (_, i) => (
          <div className={styles.row} key={i}>
            <B className={styles.dot} />
            <div className={styles.lines}>
              <B className={styles.line80} />
              <B className={styles.line25} />
            </div>
          </div>
        ))}
      </div>
      <div className={styles.lessonMain}>
        <B className={styles.line40} />
        <B className={styles.video} />
      </div>
    </div>
  );
}

function SplitShape() {
  return (
    <>
      <Header />
      <div className={styles.split}>
        <div className={`${styles.card} ${styles.sideMenu}`}>
          {Array.from({ length: 6 }, (_, i) => (
            <B className={styles.menuItem} key={i} />
          ))}
        </div>
        <div className={`${styles.card} ${styles.form}`}>
          <B className={styles.line40} />
          <div className={styles.fields}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={styles.lines}>
                <B className={styles.line25} />
                <B className={styles.input} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/** Page-shaped placeholder shown while a module opens. */
export default function ModuleLoading({ name = 'page', updating = false }: { name?: string; updating?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [name, updating]);
  const shape = shapeFor(name);
  return (
    <section className={styles.wrapper} aria-label={`${updating ? 'Updating' : 'Loading'} ${name}`}>
      <div className={styles.status} role="status" aria-live="polite">
        <span className={styles.pulse} aria-hidden="true" />
        {updating ? 'Updating' : 'Loading'} {name}…
      </div>
      {slow && <p className={styles.hint}>This is taking longer than usual. You can still use the navigation above.</p>}
      {!updating && (
        <div aria-hidden="true" className={styles.skeleton}>
          {shape === 'dashboard' && <DashboardShape />}
          {shape === 'cards' && <CardsShape />}
          {shape === 'list' && <ListShape />}
          {shape === 'lesson' && <LessonShape />}
          {shape === 'split' && <SplitShape />}
        </div>
      )}
    </section>
  );
}
