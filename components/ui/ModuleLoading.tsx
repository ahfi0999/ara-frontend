'use client';

import { useEffect, useState } from 'react';
import styles from '../../styles/module-loading.module.css';

export function moduleName(url: string) {
  const path = url.split(/[?#]/)[0];
  if (path === '/admin') return 'dashboard';
  const names: Record<string, string> = {
    batches: 'batches', 'training-batches': 'batches', 'training-programs': 'courses',
    analytics: 'reports', trainers: 'trainers', trainees: 'trainees',
    'trainee-directory': 'trainees', crm: 'fee management', 'lead-management': 'leads',
    'email-center': 'email center', 'email-logs': 'email logs', templates: 'templates',
    slack: 'Slack', zoom: 'Zoom accounts', 'users-roles': 'users and roles', settings: 'settings',
  };
  return names[path.split('/')[2]] || 'page';
}

export default function ModuleLoading({ name = 'page', updating = false }: { name?: string; updating?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [name, updating]);
  const cards = ['dashboard', 'courses', 'reports'].includes(name);
  return (
    <section className={styles.wrapper} aria-label={`${updating ? 'Updating' : 'Loading'} ${name}`}>
      <div className={styles.status} role="status" aria-live="polite">
        <span className={styles.spinner} aria-hidden="true" />
        {updating ? 'Updating' : 'Loading'} {name}…
      </div>
      {slow && <p className={styles.hint}>This is taking longer than usual. You can still use the navigation above.</p>}
      {!updating && <div aria-hidden="true" className={styles.skeleton}>
        <div className={`${styles.block} ${styles.title}`} />
        <div className={`${styles.block} ${styles.subtitle}`} />
        {cards ? <div className={styles.cards}>
          {Array.from({ length: 6 }, (_, i) => <div className={styles.card} key={i}>
            <div className={`${styles.block} ${styles.label}`} />
            <div className={`${styles.block} ${styles.value}`} />
            <div className={styles.block} />
          </div>)}
        </div> : <>
          <div className={`${styles.block} ${styles.toolbar}`} />
          <div className={styles.table}>
            {Array.from({ length: 7 }, (_, i) => <div className={styles.row} key={i}>
              <div className={styles.block} /><div className={styles.block} /><div className={styles.block} />
            </div>)}
          </div>
        </>}
      </div>}
    </section>
  );
}
