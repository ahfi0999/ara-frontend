import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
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
} from '@mantine/core';
import AdminLayout from '../../layouts/admin-layout';
import MetricCard from '../ui/MetricCard';
import { DataTable, EmptyState, FilterToolbar, SearchField, StatusBadge } from '../ui/Patterns';
import http from '../../lib/http-client';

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
        <Button
          variant="subtle"
          mb="md"
          component={Link}
          href="/admin/batches"
          onClick={() => setSearch('')}
        >
          ← All batches
        </Button>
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
      {loading && <Text role="status">Loading batch…</Text>}
      {!batchId && (
        <>
          <SimpleGrid cols={3} mb="lg" breakpoints={[{ maxWidth: 'sm', cols: 1 }]}>
            {['UPCOMING', 'RUNNING', 'COMPLETED'].map((s) => (
              <MetricCard
                key={s}
                label={s[0] + s.slice(1).toLowerCase()}
                value={data.batches.filter((b) => b.status === s).length}
              />
            ))}
          </SimpleGrid>
          <Paper withBorder p="lg" radius="md">
            <FilterToolbar>
              <SearchField
                aria-label="Search batches"
                placeholder="Search batch or course"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
              <NativeSelect
                aria-label="Batch status"
                value={status}
                onChange={(e) => setStatus(e.currentTarget.value)}
                data={[
                  { value: '', label: 'All statuses' },
                  ...statuses.map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })),
                ]}
              />
            </FilterToolbar>
            <DataTable label="Batches" highlightOnHover>
              <thead>
                <tr>
                  <th>Batch / course</th>
                  <th>Trainer</th>
                  <th>Dates</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <Button variant="subtle" px={0} onClick={() => openBatch(b.id)}>
                        {b.name}
                      </Button>
                      <Text size="sm" color="dimmed">
                        {b.courseTitle}
                      </Text>
                    </td>
                    <td>{b.trainer || 'Unassigned'}</td>
                    <td>
                      {date(b.startDate)} – {date(b.endDate)}
                    </td>
                    <td>
                      {b.enrolled} / {b.capacity}
                    </td>
                    <td>
                      <StatusBadge status={b.status} />
                    </td>
                    <td>
                      <Button variant="light" size="xs" onClick={() => openBatch(b.id)}>
                        Open batch
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            {!filtered.length && (
              <EmptyState
                title="No batches match"
                description="Create a batch for an existing course, or clear your filters."
              />
            )}
          </Paper>
        </>
      )}
      {batch && detail && (
        <>
          <Group mb="lg">
            <StatusBadge status={batch.status} />
            <Text size="sm">
              {date(batch.startDate)} – {date(batch.endDate)}
            </Text>
            <Badge variant="light">
              {active} / {batch.capacity} seats
            </Badge>
          </Group>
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
                  Use the existing Zoom setup to link a meeting to this batch. Times below use your
                  browser’s timezone.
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
        </>
      )}
      <Modal
        opened={editor}
        onClose={() => !busy && setEditor(false)}
        title={editing ? 'Edit batch' : 'Create batch'}
        size="lg"
        closeOnClickOutside={!busy}
      >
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
            <NativeSelect
              required
              disabled={Boolean(editing)}
              label="Course"
              value={form.trainingProgramId}
              onChange={(e) => setForm({ ...form, trainingProgramId: e.currentTarget.value })}
              data={[
                { value: '', label: 'Select a course' },
                ...data.courses.map((c) => ({ value: String(c.id), label: c.title })),
              ]}
            />
            <Text size="sm" weight={500}>
              Assigned trainers
            </Text>
            {!data.trainers.length && (
              <Text size="sm">
                No active trainers. <Link href="/admin/trainers">Manage trainers</Link>
              </Text>
            )}
            {data.trainers.map((t) => (
              <Checkbox
                key={t.id}
                label={t.name}
                checked={form.trainerIds.includes(t.id)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    trainerIds: e.currentTarget.checked
                      ? [...form.trainerIds, t.id]
                      : form.trainerIds.filter((id) => id !== t.id),
                  })
                }
              />
            ))}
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
