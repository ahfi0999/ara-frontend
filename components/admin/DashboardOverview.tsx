import Link from 'next/link';
import {
  IconArrowUpRight,
  IconUsers,
  IconSchool,
  IconCalendar,
  IconBooks,
} from '@tabler/icons-react';
import type { DashboardOverview as Overview } from '../../types/backend';
import styles from './DashboardOverview.module.css';

export default function DashboardOverview({ data }: { data: Overview }) {
  const sections = [
    {
      title: 'Trainee',
      icon: IconUsers,
      href: '/admin/trainee-directory',
      tone: 'blue',
      description: 'Your learning community, at a glance.',
      metrics: [
        ['Total Trainees', data.trainee.total, 'Accounts with the Trainee role'],
        ['Active Trainees', data.trainee.active, 'Unblocked, with an active unexpired enrollment'],
        [
          'Enrolled this Month',
          data.trainee.enrolled,
          'Unique trainees enrolled this calendar month',
        ],
        [
          'Expiring this Month',
          data.trainee.expiring,
          'Unique trainees with access expiring this calendar month',
        ],
      ],
    },
    {
      title: 'Trainer',
      icon: IconSchool,
      href: '/admin/trainers',
      tone: 'violet',
      description: 'Your teaching team and its assignments.',
      provisional: !data.trainer.metricsConfirmed,
      metrics: [
        ['Total Trainers', data.trainer.total, 'Accounts with the Trainer role'],
        ['Active Trainers', data.trainer.active, 'Active trainer profiles with unblocked accounts'],
        ['Assigned Trainers', data.trainer.assigned, 'Assigned to at least one course or batch'],
        ['Unassigned Trainers', data.trainer.unassigned, 'No course or batch assignment'],
      ],
    },
    {
      title: 'Batch',
      icon: IconCalendar,
      href: '/admin/training-batches',
      tone: 'teal',
      description: 'A clear view of every batch lifecycle.',
      metrics: [
        ['Total Batches', data.batch.total, 'All recorded batches'],
        ['Ongoing', data.batch.ongoing, 'Batches currently running'],
        ['Upcoming', data.batch.upcoming, 'Batches scheduled to begin'],
        ['Completed', data.batch.completed, 'Batches that have finished'],
      ],
    },
    {
      title: 'Course',
      icon: IconBooks,
      href: '/admin/training-programs',
      tone: 'amber',
      description: 'Your course catalog and enrollment coverage.',
      metrics: [
        ['Total Courses', data.course.total, 'All courses in the catalog'],
        ['Published Courses', data.course.active, 'Courses that are not archived'],
        [
          'Courses with Enrollments',
          data.course.enrolled,
          'At least one active or completed enrollment',
        ],
        ['Archived Courses', data.course.archived, 'Courses marked as archived'],
      ],
    },
  ];

  return (
    <section aria-label="Platform overview" className={styles.overview}>
      <div className={styles.caption}>
        <span>Platform overview</span>
        <span>
          {data.month} · Calendar-month metrics in {data.timezone}
        </span>
      </div>
      <div className={styles.quadrants}>
        {sections.map((section) => (
          <section
            key={section.title}
            aria-labelledby={`overview-${section.title}`}
            className={`${styles.section} ${styles[section.tone]}`}
          >
            <header className={styles.header}>
              <div className={styles.heading}>
                <span className={styles.icon}>
                  <section.icon size={23} aria-hidden="true" />
                </span>
                <div>
                  <h2 id={`overview-${section.title}`}>{section.title}</h2>
                  <p>{section.description}</p>
                </div>
              </div>
              <Link
                href={section.href}
                className={styles.manage}
                aria-label={`Manage ${section.title}`}
              >
                Manage <IconArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <div className={styles.metrics}>
              {section.metrics.map(([label, value, description]) => (
                <div key={String(label)} className={styles.card} title={String(description)}>
                  <h3>{label}</h3>
                  <p className={styles.value}>{Number(value).toLocaleString('en-US')}</p>
                  <p className={styles.detail}>{description}</p>
                </div>
              ))}
            </div>
            <p className={styles.provisional} aria-hidden={!section.provisional}>
              {section.provisional ? 'Provisional metrics · Pending client confirmation' : '\u00a0'}
            </p>
          </section>
        ))}
      </div>
    </section>
  );
}
