import type { ReactNode } from 'react';
import Link from 'next/link';
import { Progress } from '@mantine/core';
import { Book, Clock3, UserRound } from 'lucide-react';
import CourseCover from '../../ui/CourseCover';
import { StatusBadge } from '../../ui/Patterns';
import styles from './Courses.module.css';

export function plural(count: number, one: string, many: string) {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

/**
 * One course in the admin catalog grid: cover, status, counts, title and
 * average completion. `menu` sits on the cover; `href` makes the title a link.
 */
export default function CourseCard({
  title,
  picture,
  archived,
  moduleCount,
  enrolled,
  avgProgress,
  href,
  updated,
  menu,
}: {
  title: string;
  picture?: string | null;
  archived?: boolean;
  moduleCount: number;
  enrolled: number;
  avgProgress?: number;
  href?: string;
  updated?: ReactNode;
  menu?: ReactNode;
}) {
  return (
    <article className={styles.card}>
      <div className={styles.media}>
        <CourseCover title={title} picture={picture} />
        {archived !== undefined && (
          <span className={styles.pill}>
            <StatusBadge status={archived ? 'Archived' : 'Published'} />
          </span>
        )}
        {menu}
      </div>
      <div className={styles.body}>
        <div className={styles.meta}>
          <span>
            <Book size={16} strokeWidth={1.8} aria-hidden="true" />
            {plural(moduleCount, 'Module', 'Modules')}
          </span>
          <span>
            <UserRound size={16} strokeWidth={1.8} aria-hidden="true" />
            {plural(enrolled, 'Trainee', 'Trainees')}
          </span>
        </div>
        <h2 className={styles.title}>{href ? <Link href={href}>{title}</Link> : title}</h2>
        {avgProgress !== undefined && (
          <div className={styles.foot}>
            {enrolled === 0 ? (
              <span className={styles.note}>
                <UserRound size={15} strokeWidth={2} aria-hidden="true" />
                No trainees yet
              </span>
            ) : avgProgress === 0 ? (
              <span className={styles.note}>
                <Clock3 size={15} strokeWidth={2} aria-hidden="true" />
                Not started yet
              </span>
            ) : (
              <span className={styles.progress} title="Average completion">
                <Progress
                  aria-label={`${title} average completion`}
                  value={avgProgress}
                  size={8}
                  radius="xl"
                />
                {avgProgress}%
              </span>
            )}
            {updated && <span className={styles.updated}>{updated}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
