import { useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Group, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCalendarCheck,
  IconCalendarStats,
  IconChecklist,
  IconRefresh,
  IconX,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import {
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchField,
} from '../../components/ui/Patterns';
import ZoomAttendance from '../../components/admin/ZoomAttendance';
import styles from '../../components/admin/People.module.css';

/** Below this, a trainee is flagged. */
const LOW_RATE = 75;

type BatchRow = {
  id: number;
  name: string;
  status: string;
  courseTitle: string;
  held: number;
  marked: number;
  lastClass: string;
  attended: number;
  absent: number;
  rate: number | null;
};

type TraineeRow = {
  id: string;
  name: string | null;
  email: string;
  traineeId: string | null;
  enrollment: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
  rate: number | null;
};

type Overview = { ready: boolean; batches: BatchRow[] };
type BatchDetail = {
  ready: boolean;
  batch: { id: number; name: string; courseTitle: string };
  held: number;
  marked: number;
  trainees: TraineeRow[];
};

const day = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 'es'}`;
const markLink = (batchId: number) => `/admin/batches?batchId=${batchId}&tab=attendance`;

function Rate({ value, label }: { value: number | null; label: string }) {
  if (value === null) return <span className={styles.stateNote}>Not marked yet</span>;
  const low = value < LOW_RATE;
  return (
    <div className={styles.rate}>
      <span className={styles.rateValue} style={low ? { color: 'var(--ui-danger)' } : undefined}>
        {value}%{low ? ' · below 75%' : ''}
      </span>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <span
          style={{
            width: `${Math.min(100, Math.max(0, value))}%`,
            ...(low ? { background: 'var(--ui-danger)' } : {}),
          }}
        />
      </div>
    </div>
  );
}

function BatchTrainees({ batchId, onClose }: { batchId: number; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['attendance', batchId],
    queryFn: async () => (await http.get<BatchDetail>(`/api/batches/attendance/${batchId}`)).data,
  });
  const { data } = query;
  const low = (data?.trainees ?? []).filter((t) => t.rate !== null && t.rate < LOW_RATE).length;

  return (
    <section
      className={styles.card}
      aria-labelledby="batch-trainees-title"
      style={{ marginTop: 24 }}
    >
      <div className={styles.cardHead} style={{ alignItems: 'center' }}>
        <div>
          <h2 id="batch-trainees-title" className={styles.cardTitle}>
            {data ? `Trainees in ${data.batch.name}` : 'Trainees'}
          </h2>
          <p className={styles.cardSub}>
            {data
              ? `${data.batch.courseTitle} · ${plural(data.held, 'class')} held, ${
                  data.marked
                } marked${low ? ` · ${low} below ${LOW_RATE}%` : ''}`
              : 'Loading the batch'}
          </p>
        </div>
        <Group spacing={10}>
          <Button component={Link} href={markLink(batchId)} variant="default" size="sm">
            Mark attendance
          </Button>
          <Button
            variant="subtle"
            color="gray"
            size="sm"
            leftIcon={<IconX size={14} />}
            onClick={onClose}
          >
            Close
          </Button>
        </Group>
      </div>
      {query.isLoading ? (
        <LoadingState label="Loading trainees" rows={4} />
      ) : query.isError ? (
        <ErrorState
          message="Trainee attendance could not be loaded."
          onRetry={() => query.refetch()}
        />
      ) : !data?.trainees.length ? (
        <EmptyState
          title="No trainees in this batch"
          description="Enroll trainees from the batch page."
        />
      ) : (
        <DataTable label="Trainee attendance" verticalSpacing="sm">
          <thead>
            <tr>
              <th>Trainee</th>
              <th>Present</th>
              <th>Late</th>
              <th>Absent</th>
              <th>Excused</th>
              <th style={{ minWidth: 200 }}>Attendance</th>
            </tr>
          </thead>
          <tbody>
            {data.trainees.map((t) => (
              <tr key={t.id}>
                <td>
                  <Text className={styles.cellTitle} lineClamp={1}>
                    {t.name || t.email}
                  </Text>
                  <span className={styles.cellSub}>
                    {[t.traineeId, t.email].filter(Boolean).join(' · ')}
                  </span>
                </td>
                <td>{t.present}</td>
                <td>{t.late}</td>
                <td>{t.absent}</td>
                <td>{t.excused}</td>
                <td>
                  <Rate value={t.rate} label={`${t.name || t.email} attendance`} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </section>
  );
}

/** Attendance trainers and admins marked by hand on each batch. */
function LmsAttendance() {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ['attendance'],
    queryFn: async () => (await http.get<Overview>('/api/batches/attendance')).data,
  });
  const batches = query.data?.batches ?? [];
  const visible = batches.filter((b) =>
    `${b.name} ${b.courseTitle}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const held = batches.reduce((sum, b) => sum + b.held, 0);
  const unmarked = batches.reduce((sum, b) => sum + Math.max(0, b.held - b.marked), 0);
  const attended = batches.reduce((sum, b) => sum + b.attended, 0);
  const absent = batches.reduce((sum, b) => sum + b.absent, 0);
  const overall = attended + absent ? Math.round((100 * attended) / (attended + absent)) : null;

  const stats = [
    {
      label: 'Overall attendance',
      value: overall === null ? '—' : `${overall}%`,
      note: 'Late counts as attended; excused is left out',
      icon: <IconCalendarCheck size={22} stroke={1.8} />,
      tone: styles.iconNavy,
    },
    {
      label: 'Classes held',
      value: held.toLocaleString(),
      note: `Across ${batches.length} ${batches.length === 1 ? 'batch' : 'batches'}`,
      icon: <IconCalendarStats size={22} stroke={1.8} />,
      tone: '',
    },
    {
      label: 'Not marked yet',
      value: unmarked.toLocaleString(),
      note: unmarked
        ? 'Classes held without attendance'
        : held
        ? 'Every class is marked'
        : 'Nothing to mark yet',
      icon: unmarked ? (
        <IconAlertTriangle size={22} stroke={1.8} />
      ) : (
        <IconChecklist size={22} stroke={1.8} />
      ),
      tone: unmarked ? styles.iconRed : '',
    },
  ];

  return query.isLoading ? (
    <LoadingState label="Loading attendance" rows={4} />
  ) : query.isError ? (
    <ErrorState message="Attendance could not be loaded." onRetry={() => query.refetch()} />
  ) : !query.data?.ready ? (
    <EmptyState
      title="Attendance is not set up here yet"
      description="The attendance table has not been added to this environment's database."
    />
  ) : (
    <>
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

      <section className={styles.card} aria-labelledby="attendance-batches-title">
        <div className={styles.cardHead} style={{ alignItems: 'center' }}>
          <div>
            <h2 id="attendance-batches-title" className={styles.cardTitle}>
              Batches
            </h2>
            <p className={styles.cardSub}>
              Batches that have held classes, latest first. Open one to see each trainee.
            </p>
          </div>
          <div className={`${styles.toolbarSearch} ${styles.toolbarSearchNarrow}`}>
            <SearchField
              aria-label="Search batches"
              placeholder="Search batches or courses"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </div>
        </div>
        {visible.length === 0 ? (
          <EmptyState
            icon={<IconCalendarCheck size={24} stroke={1.6} />}
            title={search ? 'No batches match' : 'No classes held yet'}
            description={
              search
                ? 'Try another batch or course name.'
                : "Attendance appears here after a batch's first scheduled class."
            }
          />
        ) : (
          <DataTable label="Attendance by batch" verticalSpacing="sm">
            <thead>
              <tr>
                <th>Batch</th>
                <th>Last class</th>
                <th>Classes</th>
                <th style={{ minWidth: 200 }}>Attendance</th>
                <th className={styles.actionsCell}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => {
                const open = Math.max(0, b.held - b.marked);
                return (
                  <tr key={b.id} aria-selected={selected === b.id}>
                    <td>
                      <Text className={styles.cellTitle} lineClamp={1}>
                        {b.name}
                      </Text>
                      <span className={styles.cellSub}>{b.courseTitle}</span>
                    </td>
                    <td>{day(b.lastClass)}</td>
                    <td>
                      {plural(b.held, 'class')} held
                      <span className={styles.cellSub}>
                        {open ? `${open} not marked` : 'All marked'}
                      </span>
                    </td>
                    <td>
                      <Rate value={b.rate} label={`${b.name} attendance`} />
                    </td>
                    <td className={styles.actionsCell}>
                      <Group spacing={8} position="right" noWrap>
                        {open > 0 && (
                          <Button component={Link} href={markLink(b.id)} variant="subtle" size="sm">
                            Mark attendance
                          </Button>
                        )}
                        <Button
                          variant="default"
                          size="sm"
                          className={styles.btnSm}
                          aria-pressed={selected === b.id}
                          onClick={() => setSelected(selected === b.id ? null : b.id)}
                        >
                          {selected === b.id ? 'Hide trainees' : 'View trainees'}
                        </Button>
                      </Group>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        )}
      </section>

      {selected !== null && <BatchTrainees batchId={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

const VIEWS = [
  { value: 'zoom', label: 'From Zoom' },
  { value: 'lms', label: 'Marked in LMS' },
] as const;

export default function AttendancePage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'zoom' | 'lms'>('zoom');
  const busy = useIsFetching({ queryKey: [view === 'zoom' ? 'zoom-attendance' : 'attendance'] });
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: [view === 'zoom' ? 'zoom-attendance' : 'attendance'],
    });

  return (
    <AdminLayout
      title="Attendance"
      eyebrow="Training"
      subtitle="See who attended each class, read from Zoom or as marked on each batch."
      actionButton={
        <Button
          variant="default"
          leftIcon={<IconRefresh size={16} />}
          loading={busy > 0}
          onClick={refresh}
        >
          Refresh
        </Button>
      }
    >
      <div
        role="tablist"
        aria-label="Attendance source"
        className={styles.tabs}
        style={{ marginBottom: 24 }}
      >
        {VIEWS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={view === item.value}
            className={`${styles.tab} ${view === item.value ? styles.tabActive : ''}`}
            onClick={() => setView(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {view === 'zoom' ? <ZoomAttendance /> : <LmsAttendance />}
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: {} };
  },
});
