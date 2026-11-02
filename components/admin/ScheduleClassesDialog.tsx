import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Chip, Group, Modal, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { DIALOG_WIDTH, dialogClassNames } from './admin-dialog';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; // 0 = Monday
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/** Count class days between two dates on the chosen weekdays (Monday = 0). */
function countClasses(start: string, end: string, days: number[]) {
  if (!start || !end || !days.length) return 0;
  let n = 0;
  for (let d = new Date(start + 'T00:00:00'); d <= new Date(end + 'T00:00:00'); d.setDate(d.getDate() + 1)) {
    if (days.includes((d.getDay() + 6) % 7)) n += 1;
  }
  return n;
}

/**
 * Schedule a batch's live classes: the LMS creates one recurring Zoom meeting (cloud recording
 * on, batch code in the topic) and saves every class to the batch, so each recording reaches
 * the batch automatically.
 */
export default function ScheduleClassesDialog({
  opened,
  onClose,
  onScheduled,
  batch,
  trainers,
}: {
  opened: boolean;
  onClose: () => void;
  onScheduled: () => void;
  batch: { id: number; name: string; startDate?: string | null; endDate?: string | null };
  trainers: { id: string; name: string }[];
}) {
  const overview = useQuery({
    queryKey: ['zoom-overview'],
    enabled: opened,
    queryFn: async () =>
      (await http.get<{ accounts: { id: string; label: string; status: string }[] }>('/api/zoom/overview')).data,
  });
  const accounts = (overview.data?.accounts ?? []).filter((a) => a.status === 'CONNECTED');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [title, setTitle] = useState(batch.name);
  // Zoom cannot schedule classes in the past: start from today at the earliest.
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(
    [(batch.startDate || '').slice(0, 10), today].filter(Boolean).sort().pop() || today
  );
  const [endDate, setEndDate] = useState((batch.endDate || '').slice(0, 10));
  const [startTime, setStartTime] = useState('20:30');
  const [duration, setDuration] = useState<number | ''>(90);
  const [days, setDays] = useState<string[]>(['0', '2', '4']);
  const [hostEmail, setHostEmail] = useState('');
  useEffect(() => {
    if (!accountId && accounts.length === 1) setAccountId(accounts[0].id);
    if (!trainerId && trainers.length === 1) setTrainerId(trainers[0].id);
  }, [accounts, trainers, accountId, trainerId]);
  const count = useMemo(() => countClasses(startDate, endDate, days.map(Number)), [startDate, endDate, days]);
  const save = useMutation({
    mutationFn: async () =>
      (await http.post<{ message: string; topic: string }>(`/api/zoom/batches/${batch.id}/schedule`, {
        accountId, trainerId, title, startDate, endDate, startTime, hostEmail,
        durationMinutes: Number(duration), weekdays: days.map(Number), timezone: 'Asia/Kolkata',
      })).data,
    onSuccess: (data) => {
      notify({ title: data.message, message: `Zoom meeting “${data.topic}” created with cloud recording on.`, type: 'success' });
      onScheduled();
    },
  });
  const ready = accountId && trainerId && startDate && endDate && startTime && duration && days.length && count > 0 && count <= 60;
  return (
    <Modal opened={opened} onClose={onClose} title="Schedule live classes" size={DIALOG_WIDTH} classNames={dialogClassNames}>
      <Stack spacing="md">
        <Text size="sm" color="dimmed">
          The LMS creates one recurring Zoom meeting for <b>{batch.name}</b> with cloud recording on.
          Every class recording then reaches this batch automatically.
        </Text>
        {!overview.isLoading && !accounts.length && (
          <Alert color="yellow">Connect a Zoom account first in Setup → Zoom Accounts.</Alert>
        )}
        <Group grow align="flex-start">
          <Select label="Zoom account" placeholder="Choose account" value={accountId} onChange={setAccountId}
            data={accounts.map((a) => ({ value: a.id, label: a.label }))} required />
          <Select label="Trainer" placeholder="Choose trainer" value={trainerId} onChange={setTrainerId}
            data={trainers.map((t) => ({ value: t.id, label: t.name }))} required
            nothingFound="Assign a trainer to this batch first" />
        </Group>
        <TextInput label="Class title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} maxLength={150}
          description={`Zoom topic will be “${title || batch.name} [ARA-B${batch.id}]”. The code links recordings to this batch.`} />
        <Group grow align="flex-start">
          <TextInput type="date" label="First class" value={startDate} onChange={(e) => setStartDate(e.currentTarget.value)} required />
          <TextInput type="date" label="Last class" value={endDate} onChange={(e) => setEndDate(e.currentTarget.value)} required />
        </Group>
        <div>
          <Text size="sm" weight={600} mb={6}>Class days</Text>
          <Chip.Group multiple value={days} onChange={setDays}>
            <Group spacing={6}>
              {DAYS.map((d, i) => (
                <Chip key={d} value={String(i)} radius="xl" size="sm">{d}</Chip>
              ))}
            </Group>
          </Chip.Group>
        </div>
        <Group grow align="flex-start">
          <TextInput type="time" label="Start time (IST)" value={startTime} onChange={(e) => setStartTime(e.currentTarget.value)} required />
          <NumberInput label="Duration (minutes)" value={duration} onChange={setDuration} min={15} max={480} step={15} required />
        </Group>
        <TextInput label="Host (optional)" placeholder="Zoom user email; leave empty for the account owner"
          value={hostEmail} onChange={(e) => setHostEmail(e.currentTarget.value)} />
        <Text size="sm" color={count > 60 ? 'red' : 'dimmed'}>
          {count > 60 ? `${count} classes: Zoom allows up to 60 per meeting. Shorten the dates.` : `${count} classes will be created.`}
        </Text>
        {save.isError && <Alert color="red">{reason(save.error)}</Alert>}
        <Group position="right">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button loading={save.isPending} disabled={!ready} onClick={() => save.mutate()}>Create Zoom classes</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
