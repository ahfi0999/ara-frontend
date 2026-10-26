'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Pagination,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { LeadModal, LeadSelect } from './LeadControls';
import { LeadIntegrations } from './LeadIntegrations';
import LoadingSkeleton from '../../../../components/ui/LoadingSkeleton';
import LeadPipeline, { FollowUpBadge, followUpState, pipelineStages } from './LeadPipeline';
import { getLeads, getLeadTasks } from '../../lib/api';
import type { Lead as PipelineLead, LeadTask } from '../../lib/types';

const sources = ['Website', 'Email', 'Phone', 'WhatsApp', 'Facebook', 'Other'];
// One colour per source, told apart by lightness too (navy → periwinkle, then mint, amber, slate).
const SOURCE_COLORS = ['#011a6e', '#2f46ab', '#7b8cff', '#44e3b5', '#ffb547', '#9aa0b4'];
const statuses = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'interested', label: 'Interested' },
  { value: 'lost_lead', label: 'Lost' },
];
type Conversion = {
  userId: string;
  traineeId?: string;
  enrollmentId: number;
  trainingProgramId: number;
  trainingBatchId: number;
};
type Lead = {
  id: string;
  number: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  sourceGroup: string;
  status: string;
  program: string | null;
  description: string | null;
  advisorId: string | null;
  advisorName: string | null;
  conversion: Conversion | null;
};
type Workspace = {
  leads: Lead[];
  metrics: { total: number; sources: Record<string, number> };
  courses: { id: number; title: string }[];
  batches: { id: number; name: string; trainingProgramId: number }[];
  advisors: { id: string; name: string }[];
};
type Form = {
  name: string;
  email: string;
  phone: string;
  source: string;
  status: string;
  program: string;
  advisorId: string | null;
  description: string;
};
const empty: Form = {
  name: '',
  email: '',
  phone: '',
  source: 'Other',
  status: 'new',
  program: '',
  advisorId: null,
  description: '',
};
type History = { verb: string; detail: string; ts: string };

async function request<T>(path = '', method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/leads' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.detail || data.message || 'Unable to load leads. Please try again.');
  return data as T;
}

export function SimpleLeads() {
  const [data, setData] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [interest, setInterest] = useState<string | null>(null);
  const [followFilter, setFollowFilter] = useState<string | null>(null);
  const [pipeline, setPipeline] = useState<PipelineLead[]>([]);
  const [tasks, setTasks] = useState<LeadTask[]>([]);
  const [pipelineError, setPipelineError] = useState('');
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [, tick] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [opened, setOpened] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [history, setHistory] = useState<History[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [converting, setConverting] = useState<Lead | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const [batch, setBatch] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [conversionError, setConversionError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await request<Workspace>());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  const refreshPipeline = useCallback(async () => {
    try {
      const [leads, followUps] = await Promise.all([
        getLeads(),
        getLeadTasks({ kind: 'follow_up' }),
      ]);
      setPipeline(leads);
      setTasks(followUps);
      setPipelineError('');
    } catch {
      setPipelineError('Pipeline and follow-ups could not load. Retry before making changes.');
    }
  }, []);
  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), refreshPipeline()]);
  }, [refresh, refreshPipeline]);
  useEffect(() => {
    void refreshAll();
    const timer = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(timer);
  }, [refreshAll]);
  useEffect(() => {
    setPage(1);
  }, [search, source, status, interest, followFilter]);
  useEffect(() => {
    if (!opened || !selected) return;
    let cancelled = false;
    setHistory([]);
    setHistoryError('');
    request<History[]>('/' + selected.id + '/history')
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        if (!cancelled) setHistoryError('History could not be loaded. Reopen the lead to retry.');
      });
    return () => {
      cancelled = true;
    };
  }, [opened, selected]);

  function openLead(lead: Lead | null) {
    setSelected(lead);
    setFormError('');
    setHistory([]);
    setHistoryError('');
    setForm(
      lead
        ? {
            name: lead.name,
            email: lead.email || '',
            phone: lead.phone || '',
            source: lead.sourceGroup,
            status: lead.status,
            program: lead.program || '',
            advisorId: lead.advisorId,
            description: lead.description || '',
          }
        : { ...empty }
    );
    setOpened(true);
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await request(selected ? '/' + selected.id : '', selected ? 'PUT' : 'POST', form);
      setOpened(false);
      setNotice(selected ? 'Lead updated.' : 'Lead created.');
      await refreshAll();
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  function beginConversion(lead: Lead) {
    setConverting(lead);
    setCourse(null);
    setBatch(null);
    setConfirmed(false);
    setConversionError('');
  }
  async function convert(event: React.FormEvent) {
    event.preventDefault();
    if (!converting || !course || !batch || !confirmed) return;
    setSaving(true);
    setConversionError('');
    try {
      const result = await request<{ message: string }>('/' + converting.id + '/convert', 'POST', {
        trainingProgramId: Number(course),
        trainingBatchId: Number(batch),
        confirmed: true,
      });
      setConverting(null);
      setOpened(false);
      setNotice(result.message);
      await refreshAll();
    } catch (e) {
      setConversionError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const nextTask = (id: string) =>
    tasks
      .filter((t) => t.leadId === id && t.status === 'open')
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))[0];
  const interestFor = (id: string) => pipeline.find((l) => l.id === id)?.heat;
  const filtered = (data?.leads || []).filter(
    (l) =>
      (!source || l.sourceGroup === source) &&
      (!status || l.status === status) &&
      (!interest || (!pipelineError && interestFor(l.id) === interest)) &&
      (!followFilter ||
        (!pipelineError &&
          !!nextTask(l.id) &&
          followUpState(nextTask(l.id).dueAt) === followFilter)) &&
      [l.name, l.email, l.phone, l.number, l.program]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pageCount);
  const statusLabel = (value: string) =>
    value === 'enrolled'
      ? 'Enrolled'
      : pipelineStages.find((s) => s.value === value)?.label || value.replace(/_/g, ' ');

  return (
    <Stack spacing={28}>
      <div className="flex flex-wrap items-end gap-6">
        <div className="min-w-0 flex-[1_1_420px]">
          <h1 className="m-0 font-display text-[clamp(28px,3vw,32px)] font-light leading-[1.2] tracking-[-0.05em]">
            Leads
          </h1>
          <p className="mt-3 text-[16px] text-mute">
            Manage enquiries and enroll leads into training.
          </p>
        </div>
        <Group spacing="sm">
          <LeadIntegrations />
          <Button variant="default" onClick={() => void refreshAll()} loading={loading}>
            Refresh
          </Button>
          <Button onClick={() => openLead(null)} disabled={!data}>
            Add lead
          </Button>
        </Group>
      </div>
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert color="green" withCloseButton onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {!data && loading ? (
        <LoadingSkeleton label="Loading leads…" />
      ) : (
        data && (
          <>
            {/* Same counts as before: the total, then every source, drawn as one
                proportional strip so the mix reads at a glance. */}
            <section
              aria-label="Leads by source"
              className="flex flex-wrap items-end gap-x-12 gap-y-6"
            >
              <div className="flex flex-col">
                <span className="font-display text-[40px] font-light leading-none tracking-[-0.05em] tabular-nums">
                  {data.metrics.total}
                </span>
                <Text size="md" color="dimmed" mt={8}>
                  Total leads
                </Text>
              </div>
              <div className="min-w-0 flex-[1_1_520px]">
                {data.metrics.total > 0 && (
                  <div
                    aria-hidden
                    className="mb-3 flex h-[14px] gap-[3px] overflow-hidden rounded-full"
                  >
                    {sources.map((label, i) => {
                      const n = data.metrics.sources[label] ?? 0;
                      return n > 0 ? (
                        <span
                          key={label}
                          style={{ flex: `${n} 1 0`, background: SOURCE_COLORS[i] }}
                        />
                      ) : null;
                    })}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-x-6 gap-y-3 sm:grid-cols-6">
                  {sources.map((label, i) => (
                    <div key={label} className="flex min-w-0 flex-col">
                      <span className="flex items-center gap-2 text-[14px] text-ink2">
                        <span
                          aria-hidden
                          className="h-[10px] w-[10px] flex-none rounded-[3px]"
                          style={{ background: SOURCE_COLORS[i] }}
                        />
                        <Text component="div" size="sm" color="dimmed" truncate>
                          {label}
                        </Text>
                      </span>
                      <span className="font-display text-[26px] font-light tracking-[-0.04em] tabular-nums">
                        {data.metrics.sources[label] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <Paper p="lg" radius={32}>
              {pipelineError && (
                <Alert color="orange" role="alert" mb="md">
                  {pipelineError}
                  <Button variant="subtle" onClick={() => void refreshPipeline()}>
                    Retry pipeline
                  </Button>
                </Alert>
              )}
              <Group mb="lg" spacing="xs" aria-label="Lead pipeline stages">
                <Button
                  variant={!status ? 'filled' : 'light'}
                  size="xs"
                  onClick={() => setStatus(null)}
                >
                  All stages
                </Button>
                {[...pipelineStages, { value: 'enrolled', label: 'Enrolled' }].map((stage) => (
                  <Button
                    key={stage.value}
                    size="xs"
                    variant={status === stage.value ? 'filled' : 'light'}
                    onClick={() => setStatus(stage.value)}
                  >
                    {stage.label} · {data.leads.filter((l) => l.status === stage.value).length}
                  </Button>
                ))}
              </Group>
              <Stack spacing={8} mb="lg">
                <Text size="sm" weight={600}>
                  Interest level
                </Text>
                <Group spacing="xs" aria-label="Lead interest levels">
                  <Button
                    size="xs"
                    variant={!interest ? 'filled' : 'light'}
                    onClick={() => setInterest(null)}
                  >
                    All interest levels
                  </Button>
                  {['cold', 'warm', 'hot'].map((level) => (
                    <Button
                      key={level}
                      size="xs"
                      color={level === 'hot' ? 'red' : level === 'warm' ? 'orange' : 'blue'}
                      variant={interest === level ? 'filled' : 'light'}
                      disabled={!!pipelineError}
                      onClick={() => setInterest(level)}
                    >
                      {level[0].toUpperCase() + level.slice(1)} ·{' '}
                      {pipelineError
                        ? 'Unavailable'
                        : pipeline.filter(
                            (l) => l.heat === level && data.leads.some((row) => row.id === l.id)
                          ).length}
                    </Button>
                  ))}
                </Group>
                <Text size="xs" color="dimmed">
                  Cold, Warm and Hot describe interest. New, Contacted and Enrolled describe
                  progress.
                </Text>
              </Stack>
              <Group mb="md">
                <TextInput
                  aria-label="Search leads"
                  placeholder="Search name, email, phone or course"
                  radius="xl"
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  style={{ flex: 1, minWidth: 220 }}
                />
                <LeadSelect
                  aria-label="Filter by source"
                  placeholder="All sources"
                  clearable
                  data={sources}
                  value={source}
                  onChange={setSource}
                />
                <LeadSelect
                  aria-label="Filter by status"
                  placeholder="All statuses"
                  clearable
                  data={[...pipelineStages, { value: 'enrolled', label: 'Enrolled' }]}
                  value={status}
                  onChange={setStatus}
                />
                <LeadSelect
                  aria-label="Filter by follow-up"
                  placeholder="All follow-ups"
                  clearable
                  data={['Overdue', 'Due today', 'Upcoming']}
                  value={followFilter}
                  onChange={setFollowFilter}
                  disabled={!!pipelineError}
                />
              </Group>
              <div style={{ overflowX: 'auto' }}>
                <Table verticalSpacing="sm" highlightOnHover>
                  <thead>
                    <tr>
                      {[
                        'Lead',
                        'Contact',
                        'Source',
                        'Status',
                        'Interest',
                        'Next follow-up',
                        'Interested course',
                        'Assigned to',
                        'Actions',
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice((currentPage - 1) * 20, currentPage * 20).map((lead) => (
                      <tr key={lead.id}>
                        <td>
                          <Text weight={500}>{lead.name}</Text>
                          <Text size="xs" color="dimmed">
                            {lead.number}
                          </Text>
                        </td>
                        <td>
                          <Text size="sm">{lead.email || '—'}</Text>
                          <Text size="xs" color="dimmed">
                            {lead.phone || '—'}
                          </Text>
                        </td>
                        <td>{lead.sourceGroup}</td>
                        <td>
                          <Badge color={lead.conversion ? 'green' : 'blue'}>
                            {statusLabel(lead.status)}
                          </Badge>
                        </td>
                        <td>
                          <Badge
                            color={
                              interestFor(lead.id) === 'hot'
                                ? 'red'
                                : interestFor(lead.id) === 'warm'
                                ? 'orange'
                                : 'blue'
                            }
                          >
                            {pipelineError ? 'Unavailable' : interestFor(lead.id) || 'Not set'}
                          </Badge>
                        </td>
                        <td>
                          {pipelineError ? (
                            'Unavailable'
                          ) : nextTask(lead.id) ? (
                            <FollowUpBadge task={nextTask(lead.id)} />
                          ) : (
                            <Text size="sm" color="dimmed">
                              Not scheduled
                            </Text>
                          )}
                        </td>
                        <td>{lead.program || '—'}</td>
                        <td>{lead.advisorName || 'Unassigned'}</td>
                        <td>
                          <Group spacing="xs" noWrap>
                            <Button compact variant="subtle" onClick={() => openLead(lead)}>
                              Details
                            </Button>
                            <Button
                              compact
                              variant="light"
                              disabled={!!pipelineError || !interestFor(lead.id)}
                              onClick={() => setPipelineId(lead.id)}
                            >
                              Pipeline & follow-up
                            </Button>
                            {!lead.conversion && (
                              <Button compact onClick={() => beginConversion(lead)}>
                                Enroll
                              </Button>
                            )}
                          </Group>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              {!filtered.length && (
                <Text align="center" color="dimmed" py="xl">
                  {data.leads.length
                    ? 'No leads match your filters.'
                    : 'No leads yet. Add your first lead to get started.'}
                </Text>
              )}
              <Group position="apart" mt="md">
                <Text size="sm" color="dimmed">
                  {filtered.length} leads
                </Text>
                <Pagination total={pageCount} value={currentPage} onChange={setPage} />
              </Group>
            </Paper>
          </>
        )
      )}
      {pipelineId && data?.leads.find((l) => l.id === pipelineId) && (
        <LeadPipeline
          lead={data.leads.find((l) => l.id === pipelineId)!}
          heat={interestFor(pipelineId) || 'cold'}
          tasks={tasks.filter((t) => t.leadId === pipelineId)}
          advisors={data.advisors}
          onClose={() => setPipelineId(null)}
          onSaved={refreshAll}
        />
      )}
      <LeadModal
        opened={opened}
        onClose={() => {
          if (!saving) setOpened(false);
        }}
        title={selected ? 'Lead details' : 'Add lead'}
        size="lg"
        closeOnEscape={!saving}
        closeOnClickOutside={!saving}
      >
        <form onSubmit={save}>
          <Stack>
            {formError && (
              <Alert color="red" role="alert">
                {formError}
              </Alert>
            )}
            {selected?.conversion && (
              <Alert color="green">
                Converted to trainee {selected.conversion.traineeId || ''}. Enrollment #
                {selected.conversion.enrollmentId}. Manage their profile and course access from
                Trainees.
              </Alert>
            )}
            <TextInput
              label="Name"
              required
              maxLength={200}
              value={form.name}
              disabled={!!selected?.conversion}
              onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
            />
            <SimpleGrid cols={2} breakpoints={[{ maxWidth: 500, cols: 1 }]}>
              <TextInput
                label="Email"
                type="email"
                description="Required when converting to trainee"
                value={form.email}
                disabled={!!selected?.conversion}
                onChange={(e) => setForm({ ...form, email: e.currentTarget.value })}
              />
              <TextInput
                label="Phone"
                placeholder="Include country code"
                value={form.phone}
                disabled={!!selected?.conversion}
                onChange={(e) => setForm({ ...form, phone: e.currentTarget.value })}
              />
              <LeadSelect
                label="Source"
                required
                data={sources}
                value={form.source}
                disabled={!!selected?.conversion}
                onChange={(v) => setForm({ ...form, source: v || 'Other' })}
              />
              <LeadSelect
                label="Status"
                data={
                  selected?.conversion
                    ? [{ value: 'enrolled', label: 'Enrolled' }]
                    : [
                        ...statuses,
                        ...(!statuses.some((s) => s.value === form.status)
                          ? [{ value: form.status, label: statusLabel(form.status) }]
                          : []),
                      ]
                }
                value={form.status}
                disabled={!!selected?.conversion}
                onChange={(v) => setForm({ ...form, status: v || 'new' })}
              />
            </SimpleGrid>
            <TextInput
              label="Interested course"
              value={form.program}
              disabled={!!selected?.conversion}
              onChange={(e) => setForm({ ...form, program: e.currentTarget.value })}
            />
            <LeadSelect
              label="Assigned to"
              clearable
              placeholder="Unassigned"
              data={(data?.advisors || []).map((a) => ({
                value: a.id,
                label: a.name || 'Unnamed',
              }))}
              value={form.advisorId}
              disabled={!!selected?.conversion}
              onChange={(v) => setForm({ ...form, advisorId: v })}
            />
            <Textarea
              label="Notes"
              maxLength={5000}
              value={form.description}
              disabled={!!selected?.conversion}
              onChange={(e) => setForm({ ...form, description: e.currentTarget.value })}
            />
            {!selected?.conversion && (
              <Button type="submit" loading={saving}>
                {selected ? 'Save changes' : 'Create lead'}
              </Button>
            )}
            {selected && (
              <>
                <Title order={5}>Lead history</Title>
                {historyError && <Text color="red">{historyError}</Text>}
                {history.map((item, i) => (
                  <Paper key={i} withBorder p="sm">
                    <Text size="sm" weight={500}>
                      {item.verb}
                    </Text>
                    <Text size="sm">{item.detail}</Text>
                    <Text size="xs" color="dimmed">
                      {new Date(item.ts).toLocaleString()}
                    </Text>
                  </Paper>
                ))}
              </>
            )}
          </Stack>
        </form>
      </LeadModal>
      <LeadModal
        opened={!!converting}
        onClose={() => {
          if (!saving) setConverting(null);
        }}
        title="Enroll & convert to trainee"
        closeOnEscape={!saving}
        closeOnClickOutside={!saving}
      >
        <form onSubmit={convert}>
          <Stack>
            <Text weight={500}>{converting?.name}</Text>
            <Text size="sm">
              {converting?.email || 'Add an email address in lead details first.'}
            </Text>
            {conversionError && (
              <Alert color="red" role="alert">
                {conversionError}
              </Alert>
            )}
            <LeadSelect
              label="Course"
              required
              data={(data?.courses || []).map((c) => ({ value: String(c.id), label: c.title }))}
              value={course}
              onChange={(v) => {
                setCourse(v);
                setBatch(null);
              }}
            />
            <LeadSelect
              label="Batch"
              required
              disabled={!course}
              placeholder="Select an upcoming or running batch"
              data={(data?.batches || [])
                .filter((b) => String(b.trainingProgramId) === course)
                .map((b) => ({ value: String(b.id), label: b.name }))}
              value={batch}
              onChange={setBatch}
            />
            {data && !data.courses.length && (
              <Alert>Create an LMS course before enrolling a lead.</Alert>
            )}
            {course && !data?.batches.some((b) => String(b.trainingProgramId) === course) && (
              <Alert>
                Create an upcoming or running batch for this course in Batch Management first.
              </Alert>
            )}
            <Text size="sm" color="dimmed">
              An existing trainee account will be linked by email. New accounts can set a password
              using Forgot password. Existing passwords stay unchanged.
            </Text>
            <Checkbox
              label="I confirm this lead has enrolled in the selected course and batch."
              checked={confirmed}
              onChange={(e) => setConfirmed(e.currentTarget.checked)}
            />
            <Button
              type="submit"
              loading={saving}
              disabled={!course || !batch || !confirmed || !converting?.email}
            >
              Confirm enrollment
            </Button>
          </Stack>
        </form>
      </LeadModal>
    </Stack>
  );
}
