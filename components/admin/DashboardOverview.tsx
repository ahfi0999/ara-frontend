import Link from 'next/link';
import { ArrowUpRight, CalendarDays } from 'lucide-react';
import type { DashboardOverview as Overview } from '../../types/backend';
import styles from './DashboardOverview.module.css';
import MetricCard, { metricCount } from '../ui/MetricCard';

/**
 * Admin dashboard, Timeline design. Same four groups, same 16 metrics, same
 * descriptions and "Manage" destinations as before; the counts are only
 * presented differently (a lead sentence plus open figure groups, no card grid).
 */
export default function DashboardOverview({ data }: { data: Overview }) {
  const sections = [
    {
      title: 'Trainee',
      href: '/admin/trainee-directory',
      tone: 'ink',
      description: 'Your learning community, at a glance.',
      metrics: [
        ['Total Trainees', data.trainee?.total, 'Accounts with the Trainee role'],
        ['Active Trainees', data.trainee?.active, 'Unblocked, with an active unexpired enrollment'],
        [
          'Enrolled This Month',
          data.trainee?.enrolled,
          'Unique trainees enrolled this calendar month',
        ],
        [
          'Expiring This Month',
          data.trainee?.expiring,
          'Unique trainees with access expiring this calendar month',
        ],
      ],
    },
    {
      title: 'Trainer',
      href: '/admin/trainers',
      tone: 'violet',
      description: 'Your teaching team and its assignments.',
      provisional: !data.trainer?.metricsConfirmed,
      metrics: [
        ['Total Trainers', data.trainer?.total, 'Accounts with the Trainer role'],
        [
          'Active Trainers',
          data.trainer?.active,
          'Active trainer profiles with unblocked accounts',
        ],
        ['Assigned Trainers', data.trainer?.assigned, 'Assigned to at least one batch'],
        ['Unassigned Trainers', data.trainer?.unassigned, 'No batch assignment'],
      ],
    },
    {
      title: 'Batch',
      href: '/admin/batches',
      tone: 'running',
      description: 'A clear view of every batch lifecycle.',
      metrics: [
        ['Total Batches', data.batch?.total, 'All recorded batches'],
        ['Ongoing Batches', data.batch?.ongoing, 'Batches currently running'],
        ['Upcoming Batches', data.batch?.upcoming, 'Batches scheduled to begin'],
        ['Completed Batches', data.batch?.completed, 'Batches that have finished'],
      ],
    },
    {
      title: 'Course',
      href: '/admin/training-programs',
      tone: 'upcoming',
      description: 'Your live catalog and scheduled delivery.',
      metrics: [
        ['Total Courses', data.course?.total, 'All courses in the catalog'],
        ['Live Courses', data.course?.live, 'Published courses that are not archived'],
        [
          'Currently Running Courses',
          data.course?.running,
          'Live courses with at least one running batch',
        ],
        [
          'Upcoming Courses',
          data.course?.upcoming,
          'Live courses with at least one upcoming batch',
        ],
      ],
    },
  ];

  // The lead sentence only states counts the API actually returned.
  const ongoing = metricCount(data.batch?.ongoing);
  const upcoming = metricCount(data.batch?.upcoming);
  const expiring = metricCount(data.trainee?.expiring);
  const n = (v: number) => v.toLocaleString('en-US');
  const plural = (v: number, one: string, many: string) => (v === 1 ? one : many);
  const lede =
    ongoing !== null && upcoming !== null && expiring !== null
      ? `${n(ongoing)} ${plural(ongoing, 'batch is', 'batches are')} running, ${n(upcoming)} ${plural(
          upcoming,
          'is',
          'are'
        )} scheduled to begin, and ${n(expiring)} ${plural(
          expiring,
          'trainee loses',
          'trainees lose'
        )} access this month.`
      : null;

  return (
    <section aria-label="Platform overview" className={styles.overview}>
      <header className={styles.pageHeader}>
        <p className={styles.period}>
          <CalendarDays size={16} aria-hidden="true" />
          {data.month || 'Period unavailable'} / {data.timezone || 'Timezone unavailable'}
        </p>
        <h1>Dashboard</h1>
        {lede && <p className={styles.lede}>{lede}</p>}
      </header>
      <div className={styles.caption}>
        <span>People & learning operations</span>
        <span>Calendar-month metrics in {data.timezone || 'an unavailable timezone'}</span>
      </div>
      <div className={styles.quadrants}>
        {sections.map((section) => (
          <section
            key={section.title}
            aria-labelledby={`overview-${section.title}`}
            className={styles.section}
            data-tone={section.tone}
          >
            <header className={styles.header}>
              <div className={styles.heading}>
                <h2 id={`overview-${section.title}`}>{section.title}</h2>
                <p>{section.description}</p>
                {section.provisional && (
                  <span className={styles.provisionalBadge}>Provisional</span>
                )}
              </div>
              <Link
                href={section.href}
                className={styles.manage}
                aria-label={`Manage ${section.title}`}
              >
                Manage <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <div className={styles.metrics}>
              {section.metrics.map(([label, value, description]) => (
                <MetricCard
                  key={String(label)}
                  label={String(label)}
                  value={value}
                  description={String(description)}
                  distinguishUnavailable
                />
              ))}
            </div>
            {section.provisional && (
              <p className={styles.provisional}>
                Provisional metrics, pending client confirmation.
              </p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
