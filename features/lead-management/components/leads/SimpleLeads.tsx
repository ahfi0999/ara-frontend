'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Group,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { IconDatabaseOff, IconPlus, IconSearch, IconUserSearch } from '@tabler/icons-react';
import { RotateCw } from 'lucide-react';
import { LeadModal, LeadSelect } from './LeadControls';
import { LeadIntegrations } from './LeadIntegrations';
import LoadingSkeleton from '../../../../components/ui/LoadingSkeleton';
import PageHeader from '../../../../components/ui/PageHeader';
import { EmptyState } from '../../../../components/ui/Patterns';
import ListPager from '../../../../components/ui/ListPager';
import usePersistentState from '../../../../lib/use-persistent-state';
import ui from '../../../../components/admin/comms/workspace.module.css';
import leadStyles from './SimpleLeads.module.css';
import LeadPipeline, {
  FollowUpBadge,
  followUpState,
  formatDateTime,
  pipelineStages,
} from './LeadPipeline';
import { getLeads, getLeadTasks } from '../../lib/api';
import type { Lead as PipelineLead, LeadTask } from '../../lib/types';

const sources = ['Website', 'Email', 'Phone', 'WhatsApp', 'Facebook', 'Other'];
const capitalize = (value?: string) => (value ? value[0].toUpperCase() + value.slice(1) : value);
// Pill colour for each pipeline stage.
const STAGE_TONES: Record<string, string> = {
  new: 'navy',
  contacted: 'amber',
  interested: 'green',
  interested_in_demo: 'navy',
  lost_lead: 'red',
  enrolled: 'green',
};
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
  const [search, setSearch] = usePersistentState('leads:search', '');
  const [source, setSource] = usePersistentState<string | null>('leads:source', null);
  const [status, setStatus] = usePersistentState<string | null>('leads:status', null);
  const [interest, setInterest] = usePersistentState<string | null>('leads:interest', null);
  const [followFilter, setFollowFilter] = usePersistentState<string | null>(
    'leads:follow-up',
    null
  );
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
      // Never let an unexpected response shape crash the leads list.
      setPipeline(Array.isArray(leads) ? leads : []);
      setTasks(Array.isArray(followUps) ? followUps : []);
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
  const statusTone = (lead: Lead) =>
    lead.conversion ? 'green' : STAGE_TONES[lead.status] || undefined;

  const heatTone = (heat?: string) =>
    heat === 'hot' ? 'red' : heat === 'warm' ? 'amber' : heat === 'cold' ? 'blue' : undefined;

  return (
    <Stack spacing={0} className={leadStyles.page}>
      <PageHeader
        eyebrow="Management"
        title="Leads"
        subtitle="Manage enquiries and enroll leads into training."
        actions={
          <>
            <LeadIntegrations />
            <Button
              variant="default"
              leftIcon={<RotateCw size={16} aria-hidden="true" />}
              onClick={() => void refreshAll()}
              loading={loading}
            >
              Refresh
            </Button>
            <Button
              onClick={() => openLead(null)}
              disabled={!data}
              rightIcon={<IconPlus size={15} stroke={2.4} aria-hidden="true" />}
            >
              Add lead
            </Button>
          </>
        }
      />
      {notice && (
        <Alert color="green" withCloseButton onClose={() => setNotice('')} mb="lg">
          {notice}
        </Alert>
      )}
      {error && data && (
        <Alert color="red" role="alert" mb="lg">
          {error}
        </Alert>
      )}
      {error && !data && !loading && (
        <section className={`${ui.card} ${ui.stateCard}`} role="alert">
          <span className={ui.stateIcon} aria-hidden="true">
            <IconDatabaseOff size={26} stroke={1.7} />
          </span>
          <h2 className={ui.stateTitle}>Leads are unavailable right now</h2>
          <p className={ui.stateText}>{error}</p>
          <p className={ui.stateText}>Your leads are safe. Try again in a moment.</p>
          <Button
            mt="sm"
            leftIcon={<RotateCw size={16} aria-hidden="true" />}
            onClick={() => void refreshAll()}
          >
            Try again
          </Button>
        </section>
      )}
      {!data && loading ? (
        <LoadingSkeleton label="Loading leads…" />
      ) : (
        data && (
          <>
            {/* Same counts as before: the total, then every source. */}
            <section aria-label="Leads by source" className={`${ui.statRow} ${ui.statRowTight}`}>
              <div className={`${ui.statCard} ${ui.statNavy}`}>
                <div className={ui.statLabel}>Total leads</div>
                <div className={ui.statValue}>{data.metrics.total}</div>
              </div>
              {sources.map((label) => (
                <div key={label} className={ui.statCard}>
                  <div className={ui.statLabel}>{label}</div>
                  <div className={ui.statValue}>{data.metrics.sources[label] ?? 0}</div>
                </div>
              ))}
            </section>
            <section className={`${ui.card} ${ui.filterCard}`} aria-label="Lead filters">
              {pipelineError && (
                <Alert color="orange" role="alert">
                  {pipelineError}
                  <Button variant="subtle" onClick={() => void refreshPipeline()}>
                    Retry pipeline
                  </Button>
                </Alert>
              )}
              <div className={ui.tabs} role="group" aria-label="Lead pipeline stages">
                <button
                  type="button"
                  className={ui.tab}
                  aria-pressed={!status}
                  onClick={() => setStatus(null)}
                >
                  All stages
                </button>
                {[...pipelineStages, { value: 'enrolled', label: 'Enrolled' }].map((stage) => (
                  <button
                    type="button"
                    key={stage.value}
                    className={ui.tab}
                    aria-pressed={status === stage.value}
                    onClick={() => setStatus(stage.value)}
                  >
                    {stage.label} · {data.leads.filter((l) => l.status === stage.value).length}
                  </button>
                ))}
              </div>
              <div className={ui.chips} role="group" aria-label="Lead interest levels">
                <button
                  type="button"
                  className={ui.chip}
                  aria-pressed={!interest}
                  onClick={() => setInterest(null)}
                >
                  All interest levels
                </button>
                {['cold', 'warm', 'hot'].map((level) => (
                  <button
                    type="button"
                    key={level}
                    className={ui.chip}
                    data-tone={level}
                    aria-pressed={interest === level}
                    disabled={!!pipelineError}
                    onClick={() => setInterest(level)}
                  >
                    {level[0].toUpperCase() + level.slice(1)} ·{' '}
                    {pipelineError
                      ? 'Unavailable'
                      : pipeline.filter(
                          (l) => l.heat === level && data.leads.some((row) => row.id === l.id)
                        ).length}
                  </button>
                ))}
                <span className={ui.hint}>
                  Cold, Warm and Hot describe interest. New, Contacted and Enrolled describe
                  progress.
                </span>
              </div>
              <div className={leadStyles.filters}>
                <TextInput
                  aria-label="Search leads"
                  placeholder="Search name, email, phone or course"
                  radius="xl"
                  type="search"
                  icon={<IconSearch size={16} aria-hidden="true" />}
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  className={leadStyles.search}
                />
                <LeadSelect
                  aria-label="Filter by source"
                  placeholder="All sources"
                  clearable
                  radius="xl"
                  data={sources}
                  value={source}
                  onChange={setSource}
                />
                <LeadSelect
                  aria-label="Filter by status"
                  placeholder="All statuses"
                  clearable
                  radius="xl"
                  data={[...pipelineStages, { value: 'enrolled', label: 'Enrolled' }]}
                  value={status}
                  onChange={setStatus}
                />
                <LeadSelect
                  aria-label="Filter by follow-up"
                  placeholder="All follow-ups"
                  clearable
                  radius="xl"
                  data={['Overdue', 'Due today', 'Upcoming']}
                  value={followFilter}
                  onChange={setFollowFilter}
                  disabled={!!pipelineError}
                />
              </div>
            </section>
            <section className={`${ui.card} ${ui.cardTable}`} aria-label="Leads">
              <div className={ui.tableWrap}>
                <Table verticalSpacing="md" highlightOnHover className={leadStyles.table}>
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
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice((currentPage - 1) * 20, currentPage * 20).map((lead) => (
                      <tr key={lead.id}>
                        <td>
                          <div className={`${ui.cellTitle} ${leadStyles.leadName}`}>{lead.name}</div>
                          <div className={ui.cellSub}>{lead.number}</div>
                        </td>
                        <td className={leadStyles.contact}>
                          {/* Long addresses wrap just before the @, never mid-word. */}
                          <div>
                            {lead.email
                              ? lead.email.split('@').map((part, index) => (
                                  <span key={index}>
                                    {index > 0 && <wbr />}
                                    {index > 0 && '@'}
                                    {part}
                                  </span>
                                ))
                              : '—'}
                          </div>
                          <div className={ui.cellSub}>{lead.phone || 'Not set'}</div>
                        </td>
                        <td>{lead.sourceGroup}</td>
                        <td>
                          <span className={ui.pill} data-tone={statusTone(lead)}>
                            {statusLabel(lead.status)}
                          </span>
                        </td>
                        <td>
                          {pipelineError ? (
                            <span className={ui.pill}>Unavailable</span>
                          ) : (
                            <span className={ui.pill} data-tone={heatTone(interestFor(lead.id))}>
                              {capitalize(interestFor(lead.id)) || 'Not set'}
                            </span>
                          )}
                        </td>
                        <td>
                          {pipelineError ? (
                            <span className={ui.cellSub}>Unavailable</span>
                          ) : nextTask(lead.id) ? (
                            <FollowUpBadge task={nextTask(lead.id)} />
                          ) : (
                            <span className={ui.cellSub}>Not scheduled</span>
                          )}
                        </td>
                        <td>{lead.program || '—'}</td>
                        <td>
                          {lead.advisorName || <span className={ui.cellSub}>Unassigned</span>}
                        </td>
                        <td>
                          <div className={ui.rowActions}>
                            <Button compact variant="subtle" onClick={() => openLead(lead)}>
                              Details
                            </Button>
                            <Button
                              compact
                              variant="subtle"
                              disabled={!!pipelineError || !interestFor(lead.id)}
                              onClick={() => setPipelineId(lead.id)}
                            >
                              Pipeline & follow-up
                            </Button>
                            {!lead.conversion && (
                              <Button
                                compact
                                variant="default"
                                onClick={() => beginConversion(lead)}
                              >
                                Enroll
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              {!filtered.length && (
                <EmptyState
                  icon={<IconUserSearch size={24} stroke={1.6} />}
                  title={data.leads.length ? 'No leads match your filters.' : 'No leads yet'}
                  description={
                    data.leads.length
                      ? 'Try another stage, interest level or search.'
                      : 'Add your first lead to get started.'
                  }
                />
              )}
              <div className={ui.listFoot}>
                <ListPager
                  page={currentPage}
                  pageSize={20}
                  total={filtered.length}
                  onChange={setPage}
                  label="leads"
                  labelOne="lead"
                />
              </div>
            </section>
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
              <Group position="right" spacing="sm" className={leadStyles.foot}>
                <Button
                  type="button"
                  variant="default"
                  disabled={saving}
                  onClick={() => setOpened(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {selected ? 'Save changes' : 'Create lead'}
                </Button>
              </Group>
            )}
            {selected && (
              <section aria-labelledby="lead-history-title" className={leadStyles.history}>
                <Title order={4} id="lead-history-title" className={leadStyles.sectionTitle}>
                  Lead history
                </Title>
                {historyError && <Text color="red">{historyError}</Text>}
                {!historyError && !history.length && (
                  <Text size="sm" color="dimmed">
                    No history yet.
                  </Text>
                )}
                <ol className={leadStyles.timeline}>
                  {history.map((item, i) => (
                    <li key={i}>
                      <Text size="sm" weight={700}>
                        {item.verb}
                      </Text>
                      <Text size="sm">{item.detail}</Text>
                      <span className={ui.cellSub}>{formatDateTime(item.ts)}</span>
                    </li>
                  ))}
                </ol>
              </section>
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
            <div className={ui.tile}>
              <div className={ui.cellTitle}>{converting?.name}</div>
              <div className={ui.cellSub}>
                {converting?.email || 'Add an email address in lead details first.'}
              </div>
            </div>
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
            <Group position="right" spacing="sm" className={leadStyles.foot}>
              <Button
                type="button"
                variant="default"
                disabled={saving}
                onClick={() => setConverting(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={saving}
                disabled={!course || !batch || !confirmed || !converting?.email}
              >
                Confirm enrollment
              </Button>
            </Group>
          </Stack>
        </form>
      </LeadModal>
    </Stack>
  );
}
