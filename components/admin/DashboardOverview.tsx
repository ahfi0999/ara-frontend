import Link from 'next/link';
import {
  ArrowUpRight,
  Users,
  GraduationCap,
  CalendarDays,
  BookOpen,
  UserCheck,
  UserPlus,
  Clock3,
  BadgeCheck,
  UserRoundCheck,
  UserRoundX,
  Layers,
  Play,
  CalendarClock,
  CircleCheck,
  Library,
  Radio,
  CalendarPlus,
} from 'lucide-react';
import type { DashboardOverview as Overview } from '../../types/backend';
import styles from './DashboardOverview.module.css';
import MetricCard from '../ui/MetricCard';

export default function DashboardOverview({ data }: { data: Overview }) {
  const icons = [
    Users,
    UserCheck,
    UserPlus,
    Clock3,
    GraduationCap,
    BadgeCheck,
    UserRoundCheck,
    UserRoundX,
    Layers,
    Play,
    CalendarClock,
    CircleCheck,
    Library,
    Radio,
    BookOpen,
    CalendarPlus,
  ];
  const sections = [
    {
      title: 'Trainee',
      icon: Users,
      href: '/admin/trainee-directory',
      tone: 'blue',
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
      icon: GraduationCap,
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
      icon: CalendarDays,
      href: '/admin/batches',
      tone: 'teal',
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
      icon: BookOpen,
      href: '/admin/training-programs',
      tone: 'amber',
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

  return (
    <section aria-label="Platform overview" className={styles.overview}>
      <header className={styles.pageHeader}>
        <h1>Dashboard</h1>
        <p className={styles.period}>
          <CalendarDays size={15} aria-hidden="true" />
          {data.month || 'Period unavailable'} / {data.timezone || 'Timezone unavailable'}
        </p>
      </header>
      <div className={styles.caption}>
        <span>People & learning operations</span>
        <span>Calendar-month metrics · {data.timezone || 'Timezone unavailable'}</span>
      </div>
      <div className={styles.quadrants}>
        {sections.map((section, sectionIndex) => (
          <section
            key={section.title}
            aria-labelledby={`overview-${section.title}`}
            className={styles.section}
            data-tone={section.tone}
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
                Manage <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <div className={styles.metrics}>
              {section.metrics.map(([label, value, description], metricIndex) => {
                const Icon = icons[sectionIndex * 4 + metricIndex];
                return (
                  <MetricCard
                    key={String(label)}
                    label={String(label)}
                    value={value}
                    description={String(description)}
                    icon={<Icon size={18} strokeWidth={1.7} />}
                    distinguishUnavailable
                  />
                );
              })}
            </div>
            {section.provisional && (
              <p className={styles.provisional}>
                Provisional metrics · Pending client confirmation
              </p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
