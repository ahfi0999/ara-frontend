import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Layers,
  User,
  Users,
} from 'lucide-react';
import type { DashboardOverview as Overview } from '../../types/backend';
import styles from './DashboardOverview.module.css';
import MetricCard, { metricCount } from '../ui/MetricCard';
import WelcomeCard from '../ui/WelcomeCard';

/**
 * Admin dashboard. Same four groups, same 16 metrics, same descriptions and
 * "Manage" destinations as before, presented as a navy welcome card followed
 * by four white group cards of metric tiles.
 */
export default function DashboardOverview({ data }: { data: Overview }) {
  const sections = [
    {
      title: 'Trainee',
      href: '/admin/trainee-directory',
      icon: User,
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
      icon: Users,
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
      icon: Layers,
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
      icon: BookOpen,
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
  // Same sentence as before; the counts are emphasised.
  const lede =
    ongoing !== null && upcoming !== null && expiring !== null ? (
      <>
        <strong>
          {n(ongoing)} {plural(ongoing, 'batch', 'batches')}
        </strong>{' '}
        {plural(ongoing, 'is', 'are')} running, <strong>{n(upcoming)}</strong>{' '}
        {plural(upcoming, 'is', 'are')} scheduled to begin, and{' '}
        <strong>
          {n(expiring)} {plural(expiring, 'trainee', 'trainees')}
        </strong>{' '}
        {plural(expiring, 'loses', 'lose')} access this month.
      </>
    ) : null;

  return (
    <section aria-label="Platform overview" className={styles.overview}>
      <WelcomeCard className={styles.welcome} aria-labelledby="dashboard-title">
        <p className={styles.period}>
          <Calendar size={16} aria-hidden="true" />
          {data.month || 'Period unavailable'} / {data.timezone || 'Timezone unavailable'}
        </p>
        <h1 id="dashboard-title">Dashboard</h1>
        {lede && <p className={styles.lede}>{lede}</p>}
      </WelcomeCard>
      <div className={styles.caption}>
        <span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 3 1 9l11 6 9-4.9V17h2V9z" />
          </svg>
          People & learning operations
        </span>
        <span>Calendar-month metrics in {data.timezone || 'an unavailable timezone'}</span>
      </div>
      <div className={styles.quadrants}>
        {sections.map((section) => (
          <section
            key={section.title}
            aria-labelledby={`overview-${section.title}`}
            className={styles.section}
            data-pointer-light
            data-tone={section.tone}
          >
            <header className={styles.header}>
              <div className={styles.heading}>
                <span className={styles.icon} aria-hidden="true">
                  <section.icon size={22} strokeWidth={1.8} />
                </span>
                <div>
                  <h2 id={`overview-${section.title}`}>{section.title}</h2>
                  <p>{section.description}</p>
                  {section.provisional && (
                    <span className={styles.provisionalBadge}>Provisional</span>
                  )}
                </div>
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
