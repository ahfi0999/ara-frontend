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
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconPlus } from '@tabler/icons-react';
import { ChevronDown, RotateCw } from 'lucide-react';
import AdminLayout from '../../layouts/admin-layout';
import { DataTable, EmptyState, SearchField, StatusBadge } from '../ui/Patterns';
import ListPager, { pageSlice } from '../ui/ListPager';
import usePersistentState from '../../lib/use-persistent-state';
import http from '../../lib/http-client';
import css from './BatchWorkspace.module.css';
import BatchPicker from './BatchPicker';
import { DIALOG_WIDTH, dialogClassNames } from './admin-dialog';
import BatchCourseCreate from './BatchCourseCreate';
import ScheduleClassesDialog from './ScheduleClassesDialog';
import LoadingSkeleton from '../ui/LoadingSkeleton';

const RING = 2 * Math.PI * 14;
const DIAL = 2 * Math.PI * 47;
const PAGE_SIZE = 10;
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

/** The batch ID people see and say, e.g. ARA-B12. Zoom topics carry the same code. */
export const batchCode = (id: number) => `ARA-B${id}`;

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
/** "Active" groups the batches still being delivered: running and upcoming. */
const ACTIVE = 'ACTIVE';
const statusTabs = [ACTIVE, '', ...statuses];
const matchesTab = (tab: string, status: string) =>
  tab === ACTIVE ? status === 'RUNNING' || status === 'UPCOMING' : !tab || status === tab;
const titleCase = (s: string) => s[0] + s.slice(1).toLowerCase();
/** Status pills read "Running", not "RUNNING", as in the design. */
const pillText = (s?: string | null) => (s ? titleCase(s) : '');
const DETAIL_TABS = ['overview', 'trainees', 'schedule', 'attendance', 'progress'];
const parsed = (value: string | null) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};
/** "26 Oct 2026". Built by hand so every browser shows the same month names. */
const date = (value: string | null) => {
  const d = parsed(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : 'Not scheduled';
};
/** "26 Oct", for the timeline bars. */
const shortDate = (value: string | null) => {
  const d = parsed(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : '';
};
/** "3 Nov 2026, 10:00" in the browser's timezone. */
const dateTime = (value: string) => {
  const d = parsed(value);
  if (!d) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date(value)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const initials = (name: string) =>
  name
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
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
  const [scheduleOpen, setScheduleOpen] = useState(false);
  // List view state survives leaving the page and coming back.
  const [search, setSearch] = usePersistentState('admin-batches:search', '');
  const [status, setStatus] = usePersistentState('admin-batches:status', ACTIVE);
  const [page, setPage] = usePersistentState('admin-batches:page', 1);
  // Each batch remembers which of its tabs was open.
  const [openTabs, setOpenTabs] = usePersistentState<Record<string, string>>(
    'admin-batches:detail-tabs',
    {}
  );
  const tab = (batchId && openTabs[batchId]) || 'overview';
  const setTab = (value: string | null) => {
    if (!batchId || !value) return;
    setOpenTabs((current) => ({ ...current, [batchId]: value }));
  };
  const [rosterSearch, setRosterSearch] = useState('');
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
    setRosterSearch('');
    // A link can open one of the batch's tabs, e.g. ?tab=attendance from the Attendance page.
    const linkedTab = typeof router.query.tab === 'string' ? router.query.tab : '';
    if (batchId && DETAIL_TABS.includes(linkedTab)) {
      setOpenTabs((current) => ({ ...current, [batchId]: linkedTab }));
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      if (!form.trainingProgramId)
        throw { response: { data: { message: 'Select a course before saving the batch.' } } };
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
      matchesTab(status, b.status) &&
      `${batchCode(b.id)} ${b.name} ${b.courseTitle}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const visible = pageSlice(filtered, page, PAGE_SIZE);
  const roster = (detail?.trainees || []).filter((t) =>
    `${t.name} ${t.email} ${t.traineeId || ''}`.toLowerCase().includes(rosterSearch.toLowerCase())
  );
  const active =
    detail?.trainees.filter((t) => ['ACTIVE', 'COMPLETED'].includes(t.accessStatus)).length || 0;
  // "Today" is only known in the browser; reading it after mount keeps
  // server-rendered markup identical to the first client render.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const axis = buildAxis(visible);
  const todayFrac = now === null ? null : axis.frac(now);
  const batchProgress = (() => {
    const a = batch?.startDate ? Date.parse(batch.startDate) : NaN;
    const b = batch?.endDate ? Date.parse(batch.endDate) : NaN;
    if (now === null || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
    return Math.min(1, Math.max(0, (now - a) / (b - a)));
  })();
  const openBatch = (id: number) => {
    void router.push(`/admin/batches?batchId=${id}`);
  };
  const trainerNames = detail
    ? detail.trainers.map((t) => t.name).join(', ') || batch?.trainer || 'Not assigned'
    : '';
  const monthColumns = { gridTemplateColumns: `repeat(${Math.max(axis.months.length, 1)}, 1fr)` };
  return (
    <AdminLayout
      title={batch?.name || 'Batches'}
      eyebrow={batchId ? undefined : 'Delivery'}
      subtitle={
        batch
          ? `${batchCode(batch.id)} · ${batch.courseTitle}`
          : batchId
          ? undefined
          : 'Create a batch, add trainees, then manage delivery in one place.'
      }
      back={batchId ? { href: '/admin/batches', label: 'Batches' } : undefined}
      breadcrumbs={
        batchId
          ? [
              { title: 'Batches', href: '/admin/batches' },
              { title: batch?.name || 'Batch', href: `/admin/batches?batchId=${batchId}` },
            ]
          : undefined
      }
      actionButton={
        <Group spacing="sm">
          <Button
            variant="default"
            loading={busy}
            leftIcon={<RotateCw size={16} aria-hidden />}
            onClick={() => void run(refresh)}
          >
            Refresh
          </Button>
          {(!batchId || batch) && (
            <Button
              onClick={openEditor}
              rightIcon={batch ? undefined : <IconPlus size={15} stroke={2.4} aria-hidden />}
            >
              {batch ? 'Edit batch' : 'Create batch'}
            </Button>
          )}
        </Group>
      }
    >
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
              {statusTabs.map((s) => (
                <button
                  key={s || 'ALL'}
                  type="button"
                  aria-pressed={status === s}
                  className={css.statusChip}
                  onClick={() => {
                    setStatus(s);
                    setPage(1);
                  }}
                >
                  {s ? titleCase(s) : 'All'}
                  <span className={css.count}>
                    {data.batches.filter((b) => matchesTab(s, b.status)).length}
                  </span>
                </button>
              ))}
            </div>
            <div className={css.search}>
              <SearchField
                aria-label="Search batches"
                placeholder="Search batch ID, name or course"
                radius="xl"
                size="md"
                value={search}
                onChange={(e) => {
                  setSearch(e.currentTarget.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <section aria-label="Batches" className={css.board}>
            <div className={css.scroller}>
              <div className={css.grid} role="table" aria-label="Batches with their dates">
                <div className={css.head} role="row">
                  <span role="columnheader">Batch and course</span>
                  <span role="columnheader">Trainer</span>
                  <span role="columnheader">Seats</span>
                  <span role="columnheader" className={css.months} style={monthColumns}>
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
                  {visible.map((b, index) => {
                    const span = axis.place(b.startDate, b.endDate);
                    const seatPct = b.capacity > 0 ? Math.min(1, b.enrolled / b.capacity) : 0;
                    const label = titleCase(b.status);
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
                          <span className={css.course}>
                            <span className={css.code}>{batchCode(b.id)}</span> · {b.courseTitle}
                          </span>
                          <span className={css.textDates}>
                            <span className={css.textStatus}>{label}, </span>
                            {date(b.startDate)} – {date(b.endDate)}
                          </span>
                        </span>
                        <span role="cell" className={css.trainer}>
                          {b.trainer ? (
                            <span className={css.person}>
                              <span className={css.avatar} aria-hidden>
                                {initials(b.trainer)}
                              </span>
                              <span className={css.personName}>{b.trainer}</span>
                            </span>
                          ) : (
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
                              strokeWidth="5"
                            />
                            <circle
                              className={css.seatRing}
                              style={{ '--ring-length': RING } as React.CSSProperties}
                              cx="18"
                              cy="18"
                              r="14"
                              fill="none"
                              stroke="var(--ui-primary)"
                              strokeWidth="5"
                              strokeDasharray={`${(RING * seatPct).toFixed(1)} ${RING.toFixed(1)}`}
                              transform="rotate(-90 18 18)"
                            />
                          </svg>
                          <span>
                            {b.enrolled}/{b.capacity}
                          </span>
                        </span>
                        <span role="cell" className={css.track}>
                          <span aria-hidden className={css.trackGrid} style={monthColumns}>
                            {axis.months.map((m) => (
                              <span key={m.key} />
                            ))}
                          </span>
                          {todayFrac !== null && (
                            <span
                              aria-hidden
                              className={css.today}
                              title="Today"
                              style={{ left: `${todayFrac * 100}%` }}
                            />
                          )}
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
                                  <div>{batchCode(b.id)}</div>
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
                                aria-label={`${b.name} (${batchCode(b.id)}): ${label}, ${date(b.startDate)} – ${date(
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
                                {label} · {shortDate(b.startDate)} – {shortDate(b.endDate)}
                              </span>
                            </Tooltip>
                          ) : (
                            <span className={css.unscheduled}>{label}, dates not scheduled</span>
                          )}
                        </span>
                        <span role="cell" className={css.open}>
                          <Button
                            variant="default"
                            size="xs"
                            className={css.btnSm}
                            onClick={() => openBatch(b.id)}
                          >
                            Open batch
                          </Button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            {!filtered.length && (
              <EmptyState
                title="No batches match"
                description="Create a batch for an existing course, or clear your filters."
              />
            )}
            {!!filtered.length && (
              <p className={css.legend}>
                {todayFrac !== null && (
                  <span className={css.legendToday}>
                    <span className={css.swatchToday} aria-hidden />
                    Today
                  </span>
                )}
                <span>
                  <span className={css.swatch} data-status="RUNNING" aria-hidden />
                  Running
                </span>
                <span>
                  <span className={css.swatch} data-status="UPCOMING" aria-hidden />
                  Upcoming
                </span>
                <span>
                  <span className={css.swatch} data-status="COMPLETED" aria-hidden />
                  Completed
                </span>
                <span>
                  <span className={css.swatch} data-status="CANCELLED" aria-hidden />
                  Cancelled
                </span>
              </p>
            )}
            <div className={css.pager}>
              <ListPager
                page={page}
                pageSize={PAGE_SIZE}
                total={filtered.length}
                onChange={setPage}
                label="batches"
                labelOne="batch"
              />
            </div>
          </section>
        </>
      )}
      {batch && detail && (
        <div className={css.detail}>
          <aside aria-label="Batch summary" className={css.summary}>
            <StatusBadge status={pillText(batch.status)} />
            <div className={css.dial}>
              <svg
                width="110"
                height="110"
                viewBox="0 0 110 110"
                role="img"
                aria-label={`${active} of ${batch.capacity} seats in use`}
              >
                <circle
                  cx="55"
                  cy="55"
                  r="47"
                  fill="none"
                  stroke="var(--ui-subtle)"
                  strokeWidth="14"
                />
                <circle
                  key={batch.id}
                  className={css.seatRing}
                  style={{ '--ring-length': DIAL } as React.CSSProperties}
                  cx="55"
                  cy="55"
                  r="47"
                  fill="none"
                  stroke="var(--ui-primary)"
                  strokeWidth="14"
                  strokeDasharray={`${(
                    DIAL * (batch.capacity > 0 ? Math.min(1, active / batch.capacity) : 0)
                  ).toFixed(1)} ${DIAL.toFixed(1)}`}
                  transform="rotate(-90 55 55)"
                />
                <text
                  x="55"
                  y="56"
                  textAnchor="middle"
                  fontFamily="var(--ui-display)"
                  fontWeight="600"
                  fontSize="24"
                  fill="var(--ui-text)"
                >
                  {active}
                </text>
                <text
                  x="55"
                  y="74"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="600"
                  fill="var(--ui-muted)"
                >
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
                </div>
              )}
            </div>
            <dl className={css.facts}>
              <div>
                <dt>Trainers</dt>
                <dd>{trainerNames}</dd>
              </div>
              <div>
                <dt>Scheduled sessions</dt>
                <dd>{detail.sessions.length}</dd>
              </div>
            </dl>
          </aside>
          <section aria-label="Batch workspace" className={css.sheet}>
            <Tabs
              value={tab}
              onTabChange={(value) => {
                setTab(value);
                setRosterSearch('');
              }}
              keepMounted={false}
            >
              <Tabs.List mb={20}>
                {DETAIL_TABS.map((t) => (
                  <Tabs.Tab key={t} value={t}>
                    {t[0].toUpperCase() + t.slice(1)}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              <Tabs.Panel value="overview">
                <div className={css.stack}>
                  <div className={css.card}>
                    <h2 className={css.cardTitle}>Batch details</h2>
                    <div className={css.detailGrid}>
                      <div>
                        <span className={css.label}>Batch ID</span>
                        <strong className={css.code}>{batchCode(batch.id)}</strong>
                      </div>
                      <div>
                        <span className={css.label}>Course</span>
                        <Link
                          href={`/admin/training-programs/${batch.trainingProgramId}`}
                          className={css.courseLink}
                        >
                          {batch.courseTitle}
                        </Link>
                      </div>
                      <div>
                        <span className={css.label}>Trainers</span>
                        <strong>{trainerNames}</strong>
                      </div>
                      <div>
                        <span className={css.label}>Available seats</span>
                        <strong>
                          {Math.max(0, batch.capacity - active)} of {batch.capacity}
                        </strong>
                      </div>
                      <div>
                        <span className={css.label}>Scheduled sessions</span>
                        <strong>{detail.sessions.length}</strong>
                      </div>
                    </div>
                  </div>
                  <div className={css.card}>
                    <h2 className={css.cardTitle}>Next steps</h2>
                    <div className={css.steps}>
                      <div className={css.stepDone}>
                        <span className={css.stepCheck} aria-hidden>
                          <IconCheck size={16} stroke={3} />
                        </span>
                        1. Confirm the course, trainers and dates.
                      </div>
                      <Button
                        variant="default"
                        className={css.stepButton}
                        onClick={() => setTab('trainees')}
                      >
                        2. Add trainees to this batch
                      </Button>
                      <Button
                        variant="default"
                        className={css.stepButton}
                        onClick={() => setTab('schedule')}
                      >
                        3. Schedule classes
                      </Button>
                      <Button
                        variant="default"
                        className={css.stepButton}
                        onClick={() => setTab('progress')}
                      >
                        Review trainee progress
                      </Button>
                    </div>
                    <p className={css.note}>
                      Batch dates and status do not change trainee access expiry. Renewals stay in
                      the trainee profile.
                    </p>
                  </div>
                </div>
              </Tabs.Panel>
              <Tabs.Panel value="trainees">
                <div className={css.card}>
                  <div className={css.cardHead}>
                    <h2 className={css.cardTitle}>Trainees ({detail.trainees.length})</h2>
                    <Group spacing="xs">
                      <Button
                        variant="default"
                        size="sm"
                        className={css.btnSm}
                        onClick={() => exportRoster(detail.trainees, batch.id)}
                        disabled={!detail.trainees.length}
                      >
                        Export CSV
                      </Button>
                      <Button
                        size="sm"
                        className={css.btnSm}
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
                  </div>
                  <div className={css.panelSearch}>
                    <SearchField
                      aria-label="Search trainees"
                      placeholder="Search name, email or trainee ID"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.currentTarget.value)}
                    />
                  </div>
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
                            <div className={css.cellTitle}>{t.name}</div>
                            <div className={css.cellSub}>{t.traineeId}</div>
                          </td>
                          <td>{t.email}</td>
                          <td>
                            <StatusBadge status={pillText(t.accessStatus)} />
                          </td>
                          <td>{t.expiresAt ? date(t.expiresAt) : 'No expiry'}</td>
                          <td className={css.actionCell}>
                            <Button
                              component={Link}
                              href={profileLink(t.email)}
                              size="xs"
                              variant="default"
                              className={css.btnSm}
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
                </div>
              </Tabs.Panel>
              <Tabs.Panel value="schedule">
                <div className={css.card}>
                  <div className={css.cardHead}>
                    <h2 className={css.cardTitle}>Class schedule</h2>
                    <Group spacing="sm">
                      <Button
                        component={Link}
                        size="sm"
                        variant="default"
                        className={css.btnSm}
                        href={`/admin/zoom?batchId=${batch.id}`}
                        disabled={!['UPCOMING', 'RUNNING'].includes(batch.status)}
                      >
                        Link existing meeting
                      </Button>
                      <Button
                        size="sm"
                        className={css.btnSm}
                        onClick={() => setScheduleOpen(true)}
                        disabled={!['UPCOMING', 'RUNNING'].includes(batch.status)}
                      >
                        Schedule live classes
                      </Button>
                    </Group>
                  </div>
                  <p className={css.cardIntro}>
                    Schedule live classes to create this batch’s Zoom meeting with cloud recording
                    on. Batch code <strong>[{batchCode(batch.id)}]</strong> is added to the Zoom topic, so
                    every recording reaches this batch automatically. Times use your browser’s
                    timezone.
                  </p>
                  {scheduleOpen && (
                  <ScheduleClassesDialog
                    opened={scheduleOpen}
                    onClose={() => setScheduleOpen(false)}
                    onScheduled={() => {
                      setScheduleOpen(false);
                      void refresh();
                    }}
                    batch={batch}
                    trainers={detail.trainers}
                  />
                  )}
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
                          <td className={css.cellTitle}>{s.title}</td>
                          <td>{dateTime(s.scheduledStart)}</td>
                          <td>{s.durationMinutes} min</td>
                          <td>{s.trainer}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                  {!detail.sessions.length && <EmptyState title="No classes scheduled" />}
                </div>
              </Tabs.Panel>
              <Tabs.Panel value="attendance">
                <div className={css.card}>
                  <div className={css.cardHead}>
                    <h2 className={css.cardTitle}>Session attendance</h2>
                    {detail.attendanceReady && (
                      <NativeSelect
                        aria-label="Session"
                        className={css.sessionSelect}
                        value={sessionId}
                        onChange={(e) => setSessionId(e.currentTarget.value)}
                        data={[
                          { value: '', label: 'Choose a session' },
                          ...detail.sessions
                            .filter((s) => new Date(s.scheduledStart).getTime() <= Date.now())
                            .map((s) => ({
                              value: s.id,
                              label: `${s.title} · ${date(s.scheduledStart)}`,
                            })),
                        ]}
                      />
                    )}
                  </div>
                  {!detail.attendanceReady ? (
                    <Alert>
                      Attendance recording needs a database update before it can be used. Existing
                      batch and trainee data are unchanged.
                    </Alert>
                  ) : (
                    <>
                      {sessionId && (
                        <>
                          <DataTable label="Attendance">
                            <thead>
                              <tr>
                                <th>Trainee</th>
                                <th style={{ width: 240 }}>Attendance</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.trainees.map((t) => (
                                <tr key={t.id}>
                                  <td>
                                    <div className={css.cellTitle}>{t.name}</div>
                                    <div className={css.cellSub}>{t.email}</div>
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
                                          label: titleCase(s),
                                        })),
                                      ]}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </DataTable>
                          <div className={css.formActions}>
                            <Button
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
                          </div>
                        </>
                      )}
                      {!detail.sessions.length && (
                        <EmptyState title="Schedule a class before recording attendance" />
                      )}
                    </>
                  )}
                </div>
              </Tabs.Panel>
              <Tabs.Panel value="progress">
                <div className={css.card}>
                  <h2 className={css.cardTitle}>Learning progress</h2>
                  <p className={css.cardSub}>
                    Course progress and completion come from each trainee’s existing enrollment.
                  </p>
                  <DataTable label="Trainee progress">
                    <thead>
                      <tr>
                        <th>Trainee</th>
                        <th style={{ minWidth: 220 }}>Course progress</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {detail.trainees.map((t) => (
                        <tr key={t.id}>
                          <td className={css.cellTitle}>{t.name}</td>
                          <td>
                            {t.progressPct > 0 ? (
                              <div className={css.progress}>
                                <span
                                  className={css.progressTrack}
                                  role="progressbar"
                                  aria-label={`${t.name} course progress`}
                                  aria-valuenow={t.progressPct}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                >
                                  <span style={{ width: `${Math.min(100, t.progressPct)}%` }} />
                                </span>
                                {t.progressPct}%
                              </div>
                            ) : (
                              <span className={css.notStarted}>Not started yet</span>
                            )}
                          </td>
                          <td>
                            <StatusBadge status={pillText(t.accessStatus)} />
                          </td>
                          <td className={css.actionCell}>
                            <Button
                              size="xs"
                              variant="default"
                              className={css.btnSm}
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
                </div>
              </Tabs.Panel>
            </Tabs>
          </section>
        </div>
      )}
      <Modal
        opened={editor}
        onClose={() => !busy && setEditor(false)}
        title={creatingCourse ? 'Create course' : editing ? 'Edit batch' : 'Create batch'}
        size={DIALOG_WIDTH}
        classNames={dialogClassNames}
        closeOnClickOutside={!busy}
      >
        {creatingCourse ? (
          <BatchCourseCreate
            onBusyChange={setBusy}
            onCancel={() => setCreatingCourse(false)}
            onCreated={(course) => {
              setData((current) => ({
                ...current,
                courses: [...current.courses.filter((c) => c.id !== course.id), course],
              }));
              setForm((current) => ({ ...current, trainingProgramId: String(course.id) }));
              setCreatingCourse(false);
            }}
          />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Stack spacing="md">
              {error && <Alert color="red">{error}</Alert>}
              <TextInput
                required
                label="Batch name"
                placeholder="Python · November morning batch"
                value={form.name}
                maxLength={120}
                onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
              />
              <BatchPicker
                label="Course"
                disabled={Boolean(editing)}
                options={data.courses.map((c) => ({ value: String(c.id), label: c.title }))}
                selected={form.trainingProgramId ? [form.trainingProgramId] : []}
                onChange={(values) => setForm({ ...form, trainingProgramId: values[0] || '' })}
                labelAction={
                  !editing && (
                    <Button
                      variant="subtle"
                      size="xs"
                      radius="xl"
                      onClick={() => setCreatingCourse(true)}
                    >
                      + Create course
                    </Button>
                  )
                }
              />
              <BatchPicker
                label="Assigned trainers"
                multiple
                options={data.trainers.map((t) => ({ value: t.id, label: t.name }))}
                selected={form.trainerIds}
                onChange={(trainerIds) => setForm({ ...form, trainerIds })}
              />
              <SimpleGrid cols={2} spacing={18} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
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
                  hideControls
                  min={1}
                  max={10000}
                  value={form.capacity}
                  onChange={(v) => setForm({ ...form, capacity: Number(v) })}
                />
                <NativeSelect
                  label="Status"
                  rightSection={<ChevronDown size={16} aria-hidden />}
                  styles={{ rightSection: { pointerEvents: 'none', color: 'var(--ui-muted)' } }}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.currentTarget.value })}
                  data={statuses.map((s) => ({ value: s, label: titleCase(s) }))}
                />
              </SimpleGrid>
              <Group position="right" spacing="sm" className={css.modalFoot}>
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
        size={DIALOG_WIDTH}
        classNames={dialogClassNames}
        closeOnClickOutside={!busy}
      >
        <Stack spacing="md">
          {error && <Alert color="red">{error}</Alert>}
          <Text size="sm" color="dimmed">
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
          <Group spacing="xs">
            <Button variant="default" size="sm" component="label" className={css.btnSm}>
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
              variant="default"
              size="sm"
              className={css.btnSm}
              href={`/admin/trainees/create-user?returnBatch=${batchId}`}
            >
              Create new trainee
            </Button>
          </Group>
          <Text fz={13} color="dimmed">
            Import accepts a single email column with an optional header. It adds existing accounts;
            it does not create users.
          </Text>
          {results.map((r) => (
            <Alert key={r.email} color={r.success ? 'green' : 'red'} title={r.email}>
              {r.message}
            </Alert>
          ))}
          <Group position="right" spacing="sm" className={css.modalFoot}>
            <Button variant="default" disabled={busy} onClick={() => setAdding(false)}>
              Cancel
            </Button>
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
          </Group>
        </Stack>
      </Modal>
    </AdminLayout>
  );
}
