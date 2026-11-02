'use client';
import { useState } from 'react';
import { Alert, Button, Group, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { createLeadTask, updateLeadTask } from '../../lib/api';
import type { LeadTask } from '../../lib/types';
import { LeadModal, LeadSelect } from './LeadControls';
import ui from '../../../../components/admin/comms/workspace.module.css';
import styles from './SimpleLeads.module.css';

export const pipelineStages = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'interested', label: 'Interested' },
  { value: 'interested_in_demo', label: 'Counselling / Demo' },
  { value: 'lost_lead', label: 'Lost' },
];
async function savePipeline(id: string, heat: string, leadStatus: string) {
  const response = await fetch(`/api/leads/${encodeURIComponent(id)}/pipeline`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ heat, leadStatus }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.detail || 'Pipeline could not be saved.');
}
export function followUpState(dueAt: string, now = new Date()) {
  const due = new Date(dueAt);
  if (due.getTime() < now.getTime()) return 'Overdue';
  return due.toDateString() === now.toDateString() ? 'Due today' : 'Upcoming';
}
/** "30 Oct 2026, 11:00" for display only. */
export function formatDateTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
const TASK_TONES: Record<string, string> = { done: 'green', cancelled: 'red', open: 'navy' };
export function FollowUpBadge({ task }: { task: LeadTask }) {
  const state = followUpState(task.dueAt);
  return (
    <Stack spacing={4} align="flex-start">
      <span
        className={ui.pill}
        data-tone={state === 'Overdue' ? 'red' : state === 'Due today' ? 'amber' : 'navy'}
      >
        {state}
      </span>
      <span className={ui.cellSub}>
        {formatDateTime(task.dueAt)} · {task.assigneeName || 'Unassigned'}
      </span>
    </Stack>
  );
}
type Props = {
  lead: { id: string; name: string; status: string; advisorId: string | null; conversion: unknown };
  heat: string;
  tasks: LeadTask[];
  advisors: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => Promise<void>;
};
export default function LeadPipeline({
  lead,
  heat: initialHeat,
  tasks,
  advisors,
  onClose,
  onSaved,
}: Props) {
  const [heat, setHeat] = useState(initialHeat);
  const [status, setStatus] = useState(lead.status);
  const [title, setTitle] = useState('Follow up with ' + lead.name);
  const [due, setDue] = useState('');
  const [notes, setNotes] = useState('');
  const [assignee, setAssignee] = useState<string | null>(lead.advisorId);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const closed = !!lead.conversion || lead.status === 'enrolled';
  async function action(work: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      setNotice(message);
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function editTask(task: LeadTask) {
    const d = new Date(task.dueAt);
    setDue(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setTitle(task.title);
    setNotes(task.notes || '');
    setAssignee(task.assigneeId);
    setEditing(task.id);
  }
  return (
    <LeadModal
      opened
      onClose={() => {
        if (!busy) onClose();
      }}
      title={`Pipeline & follow-up — ${lead.name}`}
      size="lg"
      closeOnEscape={!busy}
      closeOnClickOutside={!busy}
    >
      <Stack spacing="lg">
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        {notice && (
          <Alert color="green" role="status">
            {notice}
          </Alert>
        )}
        {closed ? (
          <Alert color="green">
            Enrolled. Manage the trainee from the Trainee directory. Existing follow-ups can still
            be completed or cancelled below.
          </Alert>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(() => savePipeline(lead.id, heat, status), 'Pipeline saved.');
            }}
          >
            <Stack className={ui.tile}>
              <Group grow align="flex-end">
                <LeadSelect
                  label="Interest level"
                  required
                  value={heat}
                  onChange={(v) => setHeat(v || 'cold')}
                  data={['cold', 'warm', 'hot'].map((value) => ({
                    value,
                    label: value[0].toUpperCase() + value.slice(1),
                  }))}
                />
                <LeadSelect
                  label="Pipeline stage"
                  required
                  value={status}
                  onChange={(v) => setStatus(v || 'new')}
                  data={[
                    ...pipelineStages,
                    ...(!pipelineStages.some((s) => s.value === status)
                      ? [{ value: status, label: status.replace(/_/g, ' ') }]
                      : []),
                  ]}
                />
              </Group>
              <Text size="xs" color="dimmed">
                Use Enroll on the lead to create the trainee link. Interest level is separate from
                the pipeline stage.
              </Text>
              <Group position="right">
                <Button type="submit" disabled={busy}>
                  Save pipeline
                </Button>
              </Group>
            </Stack>
          </form>
        )}
        {!closed && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!due || !Number.isFinite(new Date(due).getTime())) {
                setError('Choose a valid follow-up date and time.');
                return;
              }
              const payload = {
                title,
                notes: notes || null,
                dueAt: new Date(due).toISOString(),
                assigneeId: assignee,
              };
              void action(
                async () => {
                  if (editing) await updateLeadTask(editing, payload);
                  else await createLeadTask({ ...payload, lead: lead.id, kind: 'follow_up' });
                  setDue('');
                  setNotes('');
                  setEditing(null);
                },
                editing ? 'Follow-up updated.' : 'Follow-up scheduled.'
              );
            }}
          >
            <Stack>
              <Title order={4} className={styles.sectionTitle}>
                {editing ? 'Reschedule follow-up' : 'Schedule next follow-up'}
              </Title>
              <TextInput
                label="Follow-up title"
                required
                maxLength={2000}
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
              />
              <TextInput
                label="Next follow-up date and time"
                type="datetime-local"
                required
                value={due}
                onChange={(e) => setDue(e.currentTarget.value)}
                description={`Your timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}
              />
              <LeadSelect
                label="Follow-up assigned to"
                clearable
                placeholder="Use lead advisor or current user"
                value={assignee}
                onChange={setAssignee}
                data={advisors.map((a) => ({ value: a.id, label: a.name }))}
              />
              <Textarea
                label="Follow-up notes"
                maxLength={5000}
                value={notes}
                onChange={(e) => setNotes(e.currentTarget.value)}
              />
              <Group position="right">
                <Button type="submit" disabled={busy}>
                  {editing ? 'Save follow-up' : 'Schedule follow-up'}
                </Button>
                {editing && (
                  <Button
                    variant="subtle"
                    disabled={busy}
                    onClick={() => {
                      setEditing(null);
                      setDue('');
                      setNotes('');
                    }}
                  >
                    Cancel editing
                  </Button>
                )}
              </Group>
            </Stack>
          </form>
        )}
        <Title order={4} className={styles.sectionTitle}>
          Follow-up history
        </Title>
        {!tasks.length && <Text color="dimmed">No follow-ups scheduled yet.</Text>}
        {tasks.map((task) => (
          <div key={task.id} className={ui.tile}>
            <Stack spacing="xs">
              <Group position="apart">
                <span className={ui.cellTitle}>{task.title}</span>
                <span className={ui.pill} data-tone={TASK_TONES[task.status]}>
                  {task.status[0].toUpperCase() + task.status.slice(1)}
                </span>
              </Group>
              {task.status === 'open' ? (
                <FollowUpBadge task={task} />
              ) : (
                <span className={ui.cellSub}>{formatDateTime(task.dueAt)}</span>
              )}
              {task.notes && (
                <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                  {task.notes}
                </Text>
              )}
              {task.status === 'open' && (
                <Group spacing="xs">
                  <Button
                    compact
                    variant="default"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        () => updateLeadTask(task.id, { status: 'done' }),
                        'Follow-up completed.'
                      )
                    }
                  >
                    Mark completed
                  </Button>
                  {!closed && (
                    <Button compact variant="subtle" disabled={busy} onClick={() => editTask(task)}>
                      Reschedule
                    </Button>
                  )}
                  <Button
                    compact
                    variant="subtle"
                    color="red"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        () => updateLeadTask(task.id, { status: 'cancelled' }),
                        'Follow-up cancelled.'
                      )
                    }
                  >
                    Cancel follow-up
                  </Button>
                </Group>
              )}
            </Stack>
          </div>
        ))}
      </Stack>
    </LeadModal>
  );
}
