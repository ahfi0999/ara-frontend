import React from 'react';
import { GetServerSidePropsContext } from 'next';
import { IconAward, IconClock, IconFlag, IconUsers } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import FionaLayout from '../../components/FionaLayout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { Analytics, TopTrainingProgram } from '../../types/backend';
import { backendForPage } from '../../lib/backend';
import { DataTable, EmptyState, SearchField } from '../../components/ui/Patterns';
import ListPager, { pageSlice } from '../../components/ui/ListPager';
import usePersistentState from '../../lib/use-persistent-state';
import styles from '../../components/admin/People.module.css';

type Props = {
  reporterView?: boolean;
  analytics: Analytics;
  topTrainingPrograms: TopTrainingProgram[];
};

const PAGE_SIZE = 10;

export default function AnalyticsPage({
  analytics,
  topTrainingPrograms,
  reporterView = false,
}: Props) {
  const Layout = reporterView ? FionaLayout : AdminLayout;
  const [search, setSearch] = usePersistentState('reports:search', '');
  const [page, setPage] = usePersistentState('reports:page', 1);
  const rankedPrograms = topTrainingPrograms.map((program, index) => ({
    ...program,
    rank: index + 1,
  }));
  const visiblePrograms = rankedPrograms.filter((program) =>
    program.title.toLowerCase().includes(search.trim().toLowerCase())
  );
  const pagePrograms = pageSlice(visiblePrograms, page, PAGE_SIZE);
  const stats = [
    {
      label: 'Total watch time',
      value: `${analytics.totalWatchHours.toLocaleString()} Hours`,
      note: 'Recorded across all lesson progress',
      icon: <IconClock size={22} stroke={1.8} />,
      tone: styles.iconNavy,
    },
    {
      label: 'Training certificates issued',
      value: `${analytics.trainingCertificatesIssued.toLocaleString()} Issued`,
      note: 'Excludes revoked training certificates',
      icon: <IconAward size={22} stroke={1.8} />,
      tone: styles.iconRed,
    },
    {
      label: 'Active trainees (30 days)',
      value: analytics.activeLast30.toLocaleString(),
      note: 'Opened at least one training program',
      icon: <IconUsers size={22} stroke={1.8} />,
      tone: '',
    },
  ];
  return (
    <Layout
      title="Reports"
      eyebrow="Insights"
      subtitle="Learning engagement and completion, based on recorded platform activity."
    >
      <div className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <span className={`${styles.iconCircle} ${stat.tone}`} aria-hidden="true">
              {stat.icon}
            </span>
            <div>
              <span className={styles.statLabel}>{stat.label}</span>
              <strong className={styles.statValue}>{stat.value}</strong>
              <span className={styles.statNote}>{stat.note}</span>
            </div>
          </div>
        ))}
      </div>

      <section className={styles.card} aria-labelledby="top-programs-title">
        <div className={styles.cardHead}>
          <div>
            <h2 id="top-programs-title" className={styles.cardTitle}>
              Top Performing Training Programs
            </h2>
            <p className={styles.cardSub}>
              Ranked by completed enrollments. Watch time and certificates are cumulative; active
              trainees covers the last 30 days.
            </p>
          </div>
          <div
            className={`${styles.toolbarSearch} ${styles.toolbarSearchNarrow}`}
            role="group"
            aria-label="Report filters"
          >
            <SearchField
              aria-label="Search report courses"
              placeholder="Search training programs"
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        {visiblePrograms.length === 0 ? (
          <EmptyState
            title="No training programs to display"
            description={
              search
                ? 'Try another training program title.'
                : 'Performance will appear as enrollments are recorded.'
            }
          />
        ) : (
          <>
            <DataTable label="Training program performance" verticalSpacing="md">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Training Program Name</th>
                  <th>Enrolled</th>
                  <th>Completions</th>
                  <th style={{ minWidth: 200 }}>Completion Rate</th>
                </tr>
              </thead>
              <tbody>
                {pagePrograms.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className={`${styles.rank} ${c.rank === 1 ? styles.rankTop : ''}`}>
                        #{c.rank}
                      </span>
                    </td>
                    <td className={styles.cellTitle}>{c.title}</td>
                    <td>{c.enrolled.toLocaleString()}</td>
                    <td>{c.completions.toLocaleString()}</td>
                    <td>
                      {c.completions > 0 ? (
                        <div className={styles.rate}>
                          <span className={styles.rateValue}>{c.completionPct}%</span>
                          <div
                            className={styles.track}
                            role="progressbar"
                            aria-label={`${c.title} completion rate`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={c.completionPct}
                          >
                            <span
                              style={{ width: `${Math.min(100, Math.max(0, c.completionPct))}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className={styles.stateNote}>
                          <IconFlag size={15} stroke={2} aria-hidden="true" />
                          No completions yet
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <ListPager
              page={page}
              pageSize={PAGE_SIZE}
              total={visiblePrograms.length}
              onChange={setPage}
              label="ranked programs"
              labelOne="ranked program"
            />
          </>
        )}
      </section>
    </Layout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const { analytics, trainingPrograms: topTrainingPrograms } = await backendForPage<{
      analytics: Analytics;
      trainingPrograms: TopTrainingProgram[];
    }>(context, '/api/lms/reports');

    return { props: { analytics, topTrainingPrograms } };
  },
});
