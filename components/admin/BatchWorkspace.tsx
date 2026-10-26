import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Button,
  Group,
  Modal,
  NativeSelect,
  NumberInput,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconAlertTriangle, IconChevronLeft } from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { DataTable, EmptyState, SearchField, StatusBadge } from '../ui/Patterns';
import http from '../../lib/http-client';
import css from './BatchWorkspace.module.css';
import BatchPicker from './BatchPicker';
import BatchCourseCreate from './BatchCourseCreate';
import LoadingSkeleton from '../ui/LoadingSkeleton';

const RING = 2 * Math.PI * 14;
const DIAL = 2 * Math.PI * 62;
const srOnly: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * One shared date axis for the visible batches: whole months from the earliest
 * start to the latest end. Labels are built in UTC so server and browser agree.
 */
export function buildAxis(batches: { startDate: string | null; endDate: string | null }[]) {
  const times = batches
    .flatMap((b) => [b.startDate, b.endDate])
    .map((v) => (v ? Date.parse(v) : NaN))
    .filter((v) => Number.isFinite(v));
  if (!times.length) {
    return { months: [] as { key: string; label: string }[], place: () => null, frac: () => null };
  }
  const min = new Date(Math.min(...times));
  const max = new Date(Math.max(...times));
  const start = Date.UTC(min.getUTCFullYear(), min.getUTCMonth(), 1);
  const end = Date.UTC(max.getUTCFullYear(), max.getUTCMonth() + 1, 1);
  const months: { key: string; label: string }[] = [];
  for (let d = new Date(start); d.getTime() < end; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const m = d.getUTCMonth();
    const showYear = m === 0 || months.length === 0;
    months.push({
      key: `${d.getUTCFullYear()}-${m}`,
      label: showYear ? `${MONTHS[m]} ${d.getUTCFullYear()}` : MONTHS[m],
    });
  }
  const span = end - start;
  const frac = (t: number) => (t < start || t > end ? null : (t - start) / span);
  const place = (from: string | null, to: string | null) => {
    const a = from ? Date.parse(from) : NaN;
    const b = to ? Date.parse(to) : NaN;
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
    const left = ((a - start) / span) * 100;
    return { left, width: Math.max(((b - a) / span) * 100, 1.5) };
  };
  return { months, place, frac };
}

type Batch = {
  id: number;
  name: string;
  trainingProgramId: number;
  courseTitle: string;
  trainer: string | null;
  startDate: string | null;
  endDate: string | null;
  capacity: number;
  status: string;
  enrolled: number;
};
export type BatchIndex = {
  batches: Batch[];
  courses: { id: number; title: string }[];
  trainers: { id: string; name: string }[];
};
type Trainee = {
  id: number;
  name: string;
  email: string;
  traineeId: string;
  accessStatus: string;
  progressPct: number;
  expiresAt: string | null;
};
type Detail = {
  batch: Batch;
  trainers: { id: string; name: string }[];
  trainees: Trainee[];
  sessions: {
    id: string;
    title: string;
    scheduledStart: string;
    durationMinutes: number;
    trainer: string;
  }[];
  attendanceReady: boolean;
  attendance: { sessionId: string; email: string; status: string }[];
};
type Form = {
  name: string;
  trainingProgramId: string;
  trainerIds: string[];
  startDate: string;
  endDate: string;
  capacity: number;
  status: string;
};
const statuses = ['UPCOMING', 'RUNNING', 'COMPLETED', 'CANCELLED'];
const date = (value: string | null) =>
  value ? new Date(value).toLocaleDateString('en-IN') : 'Not scheduled';
const errorMessage = (error: any) =>
  error?.response?.data?.message || 'Unable to complete the request. Please retry.';
const profileLink = (email: string) =>
  `/admin/trainees/manage-user?email=${encodeURIComponent(email)}`;
const blank: Form = {
  name: '',
  trainingProgramId: '',
  trainerIds: [],
  startDate: '',
  endDate: '',
  capacity: 30,
  status: 'UPCOMING',
};

export function rosterCsv(trainees: Trainee[]) {
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const rows = [
    ['Trainee ID', 'Name', 'Email', 'Access', 'Progress'],
    ...trainees.map((t) => [t.traineeId, t.name, t.email, t.accessStatus, t.progressPct]),
  ];
  return rows.map((r) => r.map(cell).join(',')).join('\r\n');
}
function exportRoster(trainees: Trainee[], batchId: number) {
  const url = URL.createObjectURL(
    new Blob([rosterCsv(trainees)], { type: 'text/csv;charset=utf-8;' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `batch-${batchId}-trainees.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BatchWorkspace({ initial }: { initial: BatchIndex }) {
  const router = useRouter();
  const batchId =
    typeof router.query.batchId === 'string' && /^\d+$/.test(router.query.batchId)
      ? Number(router.query.batchId)
      : null;
  const [data, setData] = useState(initial);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [tab, setTab] = useState<string | null>('overview');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [editor, setEditor] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [adding, setAdding] = useState(false);
  const [emails, setEmails] = useState('');
  const [results, setResults] = useState<{ email: string; success: boolean; message: string }[]>(
    []
  );
  const [sessionId, setSessionId] = useState('');
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    setDetail(null);
    setError('');
    setSessionId('');
    setMarks({});
    setNotice('');
    setTab(router.query.tab === 'trainees' ? 'trainees' : 'overview');
    if (!batchId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    http
      .get<Detail>(`/api/batches/${batchId}`)
      .then(({ data: next }) => {
        if (active) setDetail(next);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [batchId, router.query.tab]);
  useEffect(() => {
    if (typeof router.query.enrollEmail === 'string') {
      setEmails(router.query.enrollEmail);
      setAdding(true);
      setResults([]);
    }
  }, [router.query.enrollEmail]);
  useEffect(() => {
    setMarks(
      Object.fromEntries(
        (detail?.attendance || [])
          .filter((a) => a.sessionId === sessionId)
          .map((a) => [a.email, a.status])
      )
    );
  }, [sessionId, detail]);
  async function refresh() {
    const next = await http.get<BatchIndex>('/api/batches');
    setData(next.data);
    if (batchId) setDetail((await http.get<Detail>(`/api/batches/${batchId}`)).data);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function openEditor() {
    setCreatingCourse(false);
    const b = detail?.batch;
    setEditing(b?.id || null);
    setForm(
      b
        ? {
            name: b.name,
            trainingProgramId: String(b.trainingProgramId),
            trainerIds: detail!.trainers.map((t) => t.id),
            startDate: b.startDate?.slice(0, 10) || '',
            endDate: b.endDate?.slice(0, 10) || '',
            capacity: b.capacity,
            status: b.status,
          }
        : { ...blank, trainerIds: [] }
    );
    setError('');
    setEditor(true);
  }
  async function save() {
    await run(async () => {
      if (!form.trainingProgramId) throw { response: { data: { message: 'Select a course before saving the batch.' } } };
      const body = { ...form, trainingProgramId: Number(form.trainingProgramId) };
      const response = editing
        ? await http.put(`/api/batches/${editing}`, body)
        : await http.post('/api/batches', body);
      setEditor(false);
      await refresh();
      await router.push(`/admin/batches?batchId=${response.data.id}`);
    });
  }
  const batch = detail?.batch;
  const filtered = data.batches.filter(
    (b) =>
      (!status || b.status === status) &&
      `${b.name} ${b.courseTitle}`.toLowerCase().includes(search.toLowerCase())
  );
  const roster = (detail?.trainees || []).filter((t) =>
    `${t.name} ${t.email} ${t.traineeId || ''}`.toLowerCase().includes(search.toLowerCase())
  );
  const active =
    detail?.trainees.filter((t) => ['ACTIVE', 'COMPLETED'].includes(t.accessStatus)).length || 0;
  // "Today" is only known in the browser; reading it after mount keeps
  // server-rendered markup identical to the first client render.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const axis = buildAxis(filtered);
  const todayFrac = now === null ? null : axis.frac(now);
  const batchProgress = (() => {
    const a = batch?.startDate ? Date.parse(batch.startDate) : NaN;
    const b = batch?.endDate ? Date.parse(batch.endDate) : NaN;
    if (now === null || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
    return Math.min(1, Math.max(0, (now - a) / (b - a)));
  })();
  const openBatch = (id: number) => {
    setSearch('');
    void router.push(`/admin/batches?batchId=${id}`);
  };
  return (
    <AdminLayout
      title={batch?.name || 'Batches'}
      subtitle={
        batch
          ? batch.courseTitle
          : 'Create a batch, add trainees, then manage delivery in one place.'
      }
      actionButton={
        <Group>
          <Button variant="default" loading={busy} onClick={() => void run(refresh)}>
            Refresh
          </Button>
          {(!batchId || batch) && (
            <Button onClick={openEditor}>{batch ? 'Edit batch' : 'Create batch'}</Button>
          )}
        </Group>
      }
    >
      {batchId && (
        <Link href="/admin/batches" className={css.back} onClick={() => setSearch('')}>
          <IconChevronLeft size={16} aria-hidden />
          All batches
        </Link>
      )}
      {error && (
        <Alert color="red" role="alert" mb="md">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert color="green" role="status" mb="md">
          {notice}
        </Alert>
      )}
      {loading && <LoadingSkeleton label="Loading batch…" detail />}
      {!batchId && (
        <>
          <div className={css.toolbar}>
            <div role="group" aria-label="Batch status" className={css.statusGroup}>
              {['', ...statuses].map((s) => (
                <button
                  key={s || 'ALL'}
                  type="button"
                  aria-pressed={status === s}
                  className={css.statusChip}
                  onClick={() => setStatus(s)}
                >
                  {s ? s[0] + s.slice(1).toLowerCase() : 'All'}
                  <span className={css.count}>
                    {s ? data.batches.filter((b) => b.status === s).length : data.batches.length}
                  </span>
                </button>
              ))}
            </div>
            <div className={css.search}>
              <SearchField
                aria-label="Search batches"
                placeholder="Search batch or course"
                radius="xl"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            </div>
          </div>
          <section aria-label="Batches" className={css.board}>
            <div className={css.grid} role="table" aria-label="Batches with their dates">
              <div className={css.head} role="row">
                <span role="columnheader">Batch and course</span>
                <span role="columnheader">Trainer</span>
                <span role="columnheader">Seats</span>
                <span role="columnheader" className={css.months}>
                  {axis.months.map((m) => (
                    <span key={m.key}>{m.label}</span>
                  ))}
                </span>
                <span role="columnheader">
                  <span className="sr-only" style={srOnly}>
                    Actions
                  </span>
                </span>
              </div>
              <div className={css.rows}>
                {filtered.map((b, index) => {
                  const span = axis.place(b.startDate, b.endDate);
                  const seatPct = b.capacity > 0 ? Math.min(1, b.enrolled / b.capacity) : 0;
                  const label = b.status[0] + b.status.slice(1).toLowerCase();
                  return (
                    <div
                      key={b.id}
                      role="row"
                      className={css.row}
                      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
                    >
                      <span role="cell" className={css.name}>
                        <button
                          type="button"
                          className={css.nameButton}
                          onClick={() => openBatch(b.id)}
                        >
                          {b.name}
                        </button>
                        <span className={css.course}>{b.courseTitle}</span>
                        <span className={css.textDates}>
                          {label}, {date(b.startDate)} – {date(b.endDate)}
                        </span>
                      </span>
                      <span role="cell" className={css.trainer}>
                        {b.trainer || (
                          <span className={css.unassigned}>
                            <IconAlertTriangle size={15} aria-hidden />
                            Unassigned
                          </span>
                        )}
                      </span>
                      <span role="cell" className={css.seats}>
                        <svg
                          width="34"
                          height="34"
                          viewBox="0 0 36 36"
                          role="img"
                          aria-label={`${b.enrolled} of ${b.capacity} seats filled`}
                        >
                          <circle
                            cx="18"
                            cy="18"
                            r="14"
                            fill="none"
                            stroke="var(--ui-subtle)"
                            strokeWidth="4"
                          />
                          <circle
                            className={css.seatRing}
                            style={{ '--ring-length': RING } as React.CSSProperties}
                            cx="18"
                            cy="18"
                            r="14"
                            fill="none"
                            stroke="var(--ui-primary)"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={`${(RING * seatPct).toFixed(1)} ${RING.toFixed(1)}`}
                            transform="rotate(-90 18 18)"
                          />
                        </svg>
                        <span>
                          <strong>{b.enrolled}</strong>
                          <small>/{b.capacity}</small>
                        </span>
                      </span>
                      <span role="cell" className={css.track}>
                        <span aria-hidden className={css.trackGrid}>
                          {axis.months.map((m) => (
                            <span key={m.key} />
                          ))}
                        </span>
                        {span ? (
                          <Tooltip
                            withinPortal
                            multiline
                            width={260}
                            openDelay={150}
                            events={{ hover: true, focus: true, touch: true }}
                            label={
                              <div>
                                <strong>{b.name}</strong>
                                <div>{b.trainer || 'Unassigned trainer'}</div>
                                <div>
                                  {date(b.startDate)} – {date(b.endDate)}
                                </div>
                                <div>
                                  {b.enrolled} / {b.capacity} seats · {label}
                                </div>
                              </div>
                            }
                          >
                            <span
                              tabIndex={0}
                              aria-label={`${b.name}: ${label}, ${date(b.startDate)} – ${date(
                                b.endDate
                              )}, ${b.trainer || 'Unassigned trainer'}, ${b.enrolled} of ${
                                b.capacity
                              } seats`}
                              className={css.bar}
                              data-status={b.status}
                              style={{
                                left: `${span.left}%`,
                                width: `${span.width}%`,
                                animationDelay: `${80 + Math.min(index, 12) * 60}ms`,
                              }}
                            >
                              {label}
                              <span className={css.barDates}>
                                {date(b.startDate)} – {date(b.endDate)}
                              </span>
                            </span>
                          </Tooltip>
                        ) : (
                          <span className={css.unscheduled}>{label}, dates not scheduled</span>
                        )}
                      </span>
                      <span role="cell" className={css.open}>
                        <Button variant="default" size="xs" onClick={() => openBatch(b.id)}>
                          Open batch
                        </Button>
                      </span>
                    </div>
                  );
                })}
                {todayFrac !== null && filtered.length > 0 && (
                  <span
                    aria-hidden
                    className={css.today}
                    style={{ left: `calc(550px + (100% - 682px) * ${todayFrac})` }}
                  />
                )}
              </div>
            </div>
          </section>
          {!filtered.length && (
            <EmptyState
              title="No batches match"
              description="Create a batch for an existing course, or clear your filters."
            />
          )}
          {!!filtered.length && (
            <p className={css.legend}>
              {todayFrac !== null && <span className={css.legendToday}>Red line: today</span>}
              <span>
                <span
                  className={css.swatch}
                  style={{ background: 'var(--tl-running)' }}
                  aria-hidden
                />
                Running
              </span>
              <span>
                <span
                  className={css.swatch}
                  style={{ border: '1.5px dashed var(--tl-upcoming)' }}
                  aria-hidden
                />
                Upcoming
              </span>
              <span>
                <span
                  className={css.swatch}
                  style={{ background: 'var(--tl-completed)' }}
                  aria-hidden
                />
                Completed
              </span>
              <span>
                <span
                  className={css.swatch}
                  style={{
                    background:
                      'repeating-linear-gradient(135deg, rgb(110 120 168 / 45%) 0 3px, transparent 3px 6px)',
                  }}
                  aria-hidden
                />
                Cancelled
              </span>
            </p>
          )}
        </>
      )}
      {batch && detail && (
        <div className={css.detail}>
          <aside aria-label="Batch summary" className={css.summary}>
            <StatusBadge status={batch.status} />
            <div className={css.dial}>
              <svg
                width="132"
                height="132"
                viewBox="0 0 148 148"
                role="img"
                aria-label={`${active} of ${batch.capacity} seats in use`}
              >
                <circle
                  cx="74"
                  cy="74"
                  r="62"
                  fill="none"
                  stroke="var(--ui-subtle)"
                  strokeWidth="12"
                />
                <circle
                  key={batch.id}
                  className={css.seatRing}
                  style={{ '--ring-length': DIAL } as React.CSSProperties}
                  cx="74"
                  cy="74"
                  r="62"
                  fill="none"
                  stroke="var(--ui-primary)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${(
                    DIAL * (batch.capacity > 0 ? Math.min(1, active / batch.capacity) : 0)
                  ).toFixed(1)} ${DIAL.toFixed(1)}`}
                  transform="rotate(-90 74 74)"
                />
                <text
                  x="74"
                  y="80"
                  textAnchor="middle"
                  fontFamily="var(--ui-display)"
                  fontWeight="300"
                  fontSize="38"
                  fill="var(--ui-text)"
                >
                  {active}
                </text>
                <text x="74" y="104" textAnchor="middle" fontSize="14" fill="var(--ui-muted)">
                  of {batch.capacity} seats
                </text>
              </svg>
              <div>
                <div className={css.dialFigure}>{Math.max(0, batch.capacity - active)}</div>
                <div className={css.dialLabel}>available seats</div>
              </div>
            </div>
            <div className={css.span}>
              <div className={css.spanDates}>
                <span>{date(batch.startDate)}</span>
                <span>{date(batch.endDate)}</span>
              </div>
              {batchProgress !== null && (
                <div
                  className={css.spanTrack}
                  role="img"
                  aria-label={`${Math.round(batchProgress * 100)}% of the batch dates have passed`}
                >
                  <span className={css.spanFill} style={{ width: `${batchProgress * 100}%` }} />
                  {batchProgress > 0 && batchProgress < 1 && (
                    <span className={css.spanToday} style={{ left: `${batchProgress * 100}%` }} />
                  )}
                </div>
              )}
            </div>
            <dl className={css.facts}>
              <dt>Trainers</dt>
              <dd>
                {detail.trainers.map((t) => t.name).join(', ') || batch.trainer || 'Not assigned'}
              </dd>
              <dt>Scheduled sessions</dt>
              <dd>{detail.sessions.length}</dd>
            </dl>
          </aside>
          <section aria-label="Batch workspace" className={css.sheet}>
            <Tabs
              value={tab}
              onTabChange={(value) => {
                setTab(value);
                setSearch('');
              }}
              keepMounted={false}
            >
              <Tabs.List mb="lg">
                {['overview', 'trainees', 'schedule', 'attendance', 'progress'].map((t) => (
                  <Tabs.Tab key={t} value={t}>
                    {t[0].toUpperCase() + t.slice(1)}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              <Tabs.Panel value="overview">
                <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'sm', cols: 1 }]}>
                  <Paper withBorder p="xl" radius="md">
                    <Title order={3} mb="md">
                      Batch details
                    </Title>
                    <Stack spacing="sm">
                      <Text>
                        Course:{' '}
                        <Link href={`/admin/training-programs/${batch.trainingProgramId}`}>
                          {batch.courseTitle}
                        </Link>
                      </Text>
                      <Text>
                        Trainers:{' '}
                        {detail.trainers.map((t) => t.name).join(', ') ||
                          batch.trainer ||
                          'Not assigned'}
                      </Text>
                      <Text>Available seats: {Math.max(0, batch.capacity - active)}</Text>
                      <Text>Scheduled sessions: {detail.sessions.length}</Text>
                    </Stack>
                  </Paper>
                  <Paper withBorder p="xl" radius="md">
                    <Title order={3} mb="md">
                      Next steps
                    </Title>
                    <Stack>
                      <Text size="sm">1. Confirm the course, trainers and dates.</Text>
                      <Button variant="light" onClick={() => setTab('trainees')}>
                        2. Add trainees to this batch
                      </Button>
                      <Button variant="light" onClick={() => setTab('schedule')}>
                        3. Schedule classes
                      </Button>
                      <Button variant="subtle" onClick={() => setTab('progress')}>
                        Review trainee progress
                      </Button>
                      <Text size="sm" color="dimmed">
                        Batch dates and status do not change trainee access expiry. Renewals stay in
                        the trainee profile.
                      </Text>
                    </Stack>
                  </Paper>
                </SimpleGrid>
              </Tabs.Panel>
              <Tabs.Panel value="trainees">
                <Paper withBorder p="lg" radius="md">
                  <Group position="apart" mb="md">
                    <Title order={3}>Trainees ({detail.trainees.length})</Title>
                    <Group>
                      <Button
                        variant="default"
                        onClick={() => exportRoster(detail.trainees, batch.id)}
                        disabled={!detail.trainees.length}
                      >
                        Export CSV
                      </Button>
                      <Button
                        onClick={() => {
                          setAdding(true);
                          setEmails('');
                          setResults([]);
                          setError('');
                        }}
                        disabled={!['UPCOMING', 'RUNNING'].includes(batch.status)}
                      >
                        Add trainees
                      </Button>
                    </Group>
                  </Group>
                  <SearchField
                    aria-label="Search trainees"
                    placeholder="Search name, email or trainee ID"
                    value={search}
                    onChange={(e) => setSearch(e.currentTarget.value)}
                    mb="md"
                  />
                  <DataTable label="Batch trainees">
                    <thead>
                      <tr>
                        <th>Trainee</th>
                        <th>Email</th>
                        <th>Access</th>
                        <th>Expires</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {roster.map((t) => (
                        <tr key={t.id}>
                          <td>
                            {t.name}
                            <Text size="xs" color="dimmed">
                              {t.traineeId}
                            </Text>
                          </td>
                          <td>{t.email}</td>
                          <td>
                            <StatusBadge status={t.accessStatus} />
                          </td>
                          <td>{t.expiresAt ? date(t.expiresAt) : 'No expiry'}</td>
                          <td>
                            <Button
                              component={Link}
                              href={profileLink(t.email)}
                              size="xs"
                              variant="light"
                            >
                              Manage trainee
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                  {!roster.length && (
                    <EmptyState
                      title="No trainees to display"
                      description="Add existing trainee accounts by email, or create a trainee first."
                    />
                  )}
                </Paper>
              </Tabs.Panel>
              <Tabs.Panel value="schedule">
                <Paper withBorder p="lg" radius="md">
                  <Group position="apart" mb="md">
                    <Title order={3}>Class schedule</Title>
                    <Button
                      component={Link}
                      href={`/admin/zoom?batchId=${batch.id}`}
                      disabled={!['UPCOMING', 'RUNNING'].includes(batch.status)}
                    >
                      Schedule / link Zoom class
                    </Button>
                  </Group>
                  <Text color="dimmed" size="sm" mb="md">
                    Use the existing Zoom setup to link a meeting to this batch. Times below use
                    your browser’s timezone.
                  </Text>
                  <DataTable label="Batch sessions">
                    <thead>
                      <tr>
                        <th>Session</th>
                        <th>When</th>
                        <th>Duration</th>
                        <th>Trainer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.sessions.map((s) => (
                        <tr key={s.id}>
                          <td>{s.title}</td>
                          <td>{new Date(s.scheduledStart).toLocaleString('en-IN')}</td>
                          <td>{s.durationMinutes} min</td>
                          <td>{s.trainer}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                  {!detail.sessions.length && <EmptyState title="No classes scheduled" />}
                </Paper>
              </Tabs.Panel>
              <Tabs.Panel value="attendance">
                <Paper withBorder p="lg" radius="md">
                  <Title order={3} mb="md">
                    Session attendance
                  </Title>
                  {!detail.attendanceReady ? (
                    <Alert>
                      Attendance recording needs a database update before it can be used. Existing
                      batch and trainee data are unchanged.
                    </Alert>
                  ) : (
                    <>
                      <NativeSelect
                        label="Session"
                        value={sessionId}
                        onChange={(e) => setSessionId(e.currentTarget.value)}
                        data={[
                          { value: '', label: 'Choose a session' },
                          ...detail.sessions
                            .filter((s) => new Date(s.scheduledStart).getTime() <= Date.now())
                            .map((s) => ({
                              value: s.id,
                              label: `${s.title} — ${date(s.scheduledStart)}`,
                            })),
                        ]}
                        mb="lg"
                      />
                      {sessionId && (
                        <>
                          <DataTable label="Attendance">
                            <thead>
                              <tr>
                                <th>Trainee</th>
                                <th>Attendance</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.trainees.map((t) => (
                                <tr key={t.id}>
                                  <td>
                                    {t.name}
                                    <Text size="xs">{t.email}</Text>
                                  </td>
                                  <td>
                                    <NativeSelect
                                      aria-label={`Attendance for ${t.email}`}
                                      value={marks[t.email] || ''}
                                      onChange={(e) =>
                                        setMarks({ ...marks, [t.email]: e.currentTarget.value })
                                      }
                                      data={[
                                        { value: '', label: 'Not recorded' },
                                        ...['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'].map((s) => ({
                                          value: s,
                                          label: s,
                                        })),
                                      ]}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </DataTable>
                          <Button
                            mt="md"
                            loading={busy}
                            disabled={!Object.values(marks).some(Boolean)}
                            onClick={() =>
                              void run(async () => {
                                await http.put(`/api/batches/${batch.id}/attendance`, {
                                  sessionId,
                                  marks: Object.entries(marks)
                                    .filter(([, s]) => s)
                                    .map(([email, status]) => ({ email, status })),
                                });
                                await refresh();
                                setNotice('Attendance saved');
                              })
                            }
                          >
                            Save attendance
                          </Button>
                        </>
                      )}
                      {!detail.sessions.length && (
                        <EmptyState title="Schedule a class before recording attendance" />
                      )}
                    </>
                  )}
                </Paper>
              </Tabs.Panel>
              <Tabs.Panel value="progress">
                <Paper withBorder p="lg" radius="md">
                  <Title order={3} mb="xs">
                    Learning progress
                  </Title>
                  <Text size="sm" color="dimmed" mb="lg">
                    Course progress and completion come from each trainee’s existing enrollment.
                  </Text>
                  <DataTable label="Trainee progress">
                    <thead>
                      <tr>
                        <th>Trainee</th>
                        <th>Course progress</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {detail.trainees.map((t) => (
                        <tr key={t.id}>
                          <td>{t.name}</td>
                          <td style={{ minWidth: 180 }}>
                            <Text size="sm">{t.progressPct}%</Text>
                            <Progress value={t.progressPct} />
                          </td>
                          <td>
                            <StatusBadge status={t.accessStatus} />
                          </td>
                          <td>
                            <Button
                              size="xs"
                              variant="light"
                              component={Link}
                              href={profileLink(t.email)}
                            >
                              Profile / certificates
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                  {!detail.trainees.length && (
                    <EmptyState title="Add trainees to see their progress" />
                  )}
                </Paper>
              </Tabs.Panel>
            </Tabs>
          </section>
        </div>
      )}
      <Modal
        opened={editor}
        onClose={() => !busy && setEditor(false)}
        title={creatingCourse ? 'Create course' : editing ? 'Edit batch' : 'Create batch'}
        size="lg"
        closeOnClickOutside={!busy}
      >
        {creatingCourse ? <BatchCourseCreate onBusyChange={setBusy} onCancel={() => setCreatingCourse(false)} onCreated={course => {
          setData(current => ({ ...current, courses: [...current.courses.filter(c => c.id !== course.id), course] }));
          setForm(current => ({ ...current, trainingProgramId: String(course.id) }));
          setCreatingCourse(false);
        }} /> : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Stack>
            {error && <Alert color="red">{error}</Alert>}
            <TextInput
              required
              label="Batch name"
              placeholder="Python · November morning batch"
              value={form.name}
              maxLength={120}
              onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
            />
            <BatchPicker label="Course" disabled={Boolean(editing)} options={data.courses.map(c => ({ value: String(c.id), label: c.title }))}
              selected={form.trainingProgramId ? [form.trainingProgramId] : []} onChange={values => setForm({ ...form, trainingProgramId: values[0] || '' })} />
            {!editing && <Button variant="subtle" style={{ alignSelf: 'flex-start' }} onClick={() => setCreatingCourse(true)}>+ Create course</Button>}
            <BatchPicker label="Assigned trainers" multiple options={data.trainers.map(t => ({ value: t.id, label: t.name }))}
              selected={form.trainerIds} onChange={trainerIds => setForm({ ...form, trainerIds })} />
            <SimpleGrid cols={2}>
              <TextInput
                required
                type="date"
                label="Start date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.currentTarget.value })}
              />
              <TextInput
                required
                type="date"
                label="End date"
                min={form.startDate}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.currentTarget.value })}
              />
              <NumberInput
                required
                label="Capacity"
                min={1}
                max={10000}
                value={form.capacity}
                onChange={(v) => setForm({ ...form, capacity: Number(v) })}
              />
              <NativeSelect
                label="Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.currentTarget.value })}
                data={statuses}
              />
            </SimpleGrid>
            <Group position="right">
              <Button variant="default" disabled={busy} onClick={() => setEditor(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                Save batch
              </Button>
            </Group>
          </Stack>
        </form>
        )}
      </Modal>
      <Modal
        opened={adding && Boolean(batch)}
        onClose={() => !busy && setAdding(false)}
        title="Add trainees to this batch"
        size="lg"
        closeOnClickOutside={!busy}
      >
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Text size="sm">
            Enter existing trainee emails, one per line (up to 50). New course enrollments receive
            six months of access from today. Existing course access dates stay unchanged.
          </Text>
          <Textarea
            label="Trainee emails"
            minRows={5}
            value={emails}
            onChange={(e) => setEmails(e.currentTarget.value)}
            placeholder="trainee@example.com"
          />
          <Group>
            <Button variant="default" component="label">
              Import email list
              <input
                aria-label="Import email list"
                hidden
                type="file"
                accept=".txt,.csv"
                onChange={async (e) => {
                  const f = e.currentTarget.files?.[0];
                  if (!f) return;
                  if (f.size > 100000) {
                    setError('Use a file smaller than 100 KB');
                    return;
                  }
                  const text = await f.text();
                  setEmails(
                    text
                      .split(/[\s,;]+/)
                      .map((s) => s.replace(/^"|"$/g, ''))
                      .filter((s) => s.includes('@'))
                      .join('\n')
                  );
                }}
              />
            </Button>
            <Button
              component={Link}
              variant="subtle"
              href={`/admin/trainees/create-user?returnBatch=${batchId}`}
            >
              Create new trainee
            </Button>
          </Group>
          <Text size="xs" color="dimmed">
            Import accepts a single email column with an optional header. It adds existing accounts;
            it does not create users.
          </Text>
          <Button
            loading={busy}
            disabled={!emails.trim()}
            onClick={() =>
              void run(async () => {
                const list = Array.from(new Set(emails.split(/[\s,;]+/).filter(Boolean)));
                if (list.length > 50) {
                  setError('Add up to 50 emails at a time');
                  return;
                }
                const response = await http.post(`/api/batches/${batchId}/trainees`, {
                  emails: list,
                });
                setResults(response.data.results);
                await refresh();
              })
            }
          >
            Add to batch
          </Button>
          {results.map((r) => (
            <Alert key={r.email} color={r.success ? 'green' : 'red'} title={r.email}>
              {r.message}
            </Alert>
          ))}
        </Stack>
      </Modal>
    </AdminLayout>
  );
}
