import { useEffect, useMemo, useState } from 'react';
import { Button, SegmentedControl, Select, Textarea, TextInput } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@auth0/nextjs-auth0/client';
import { IconSpeakerphone, IconTrash, IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { EmptyState, StatusBadge } from '../ui/Patterns';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import ui from '../../styles/learner-ui.module.css';
import css from './TrainerBatches.module.css';

type Mark = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
type Session = { id: string; title: string | null; scheduledStart: string; durationMinutes: number | null; marks: Record<string, Mark> };
type Batch = {
  id: number; name: string; status: string; startDate: string; endDate: string; courseId: number; courseTitle: string;
  trainees: { id: string; name: string | null; email: string; progressPct: number }[];
  sessions: Session[];
};
type Workspace = { batches: Batch[]; attendanceAvailable: boolean; announcementsAvailable: boolean };
type Announcement = { id: number; title: string; body: string; createdAt: string; authorId: string; authorName: string };

const MARKS: { value: Mark; label: string }[] = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'LATE', label: 'Late' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'EXCUSED', label: 'Excused' },
];

const message = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

function Announcements({ batch, available }: { batch: Batch; available: boolean }) {
  const { user } = useUser();
  const client = useQueryClient();
  const key = ['trainer', 'announcements', batch.id];
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const list = useQuery({
    queryKey: key,
    enabled: available,
    queryFn: async () => (await http.get<{ items: Announcement[] }>(`/api/trainer/batches/${batch.id}/announcements`)).data,
  });
  const post = useMutation({
    mutationFn: async () => (await http.post(`/api/trainer/batches/${batch.id}/announcements`, { title, body })).data,
    onSuccess: () => {
      setTitle('');
      setBody('');
      notify({ message: `Announcement posted to ${batch.name}`, type: 'success' });
      client.invalidateQueries({ queryKey: key });
    },
    onError: (error) => notify({ title: 'Could not post', message: message(error), type: 'error' }),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => (await http.delete(`/api/trainer/announcements/${id}`)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: (error) => notify({ title: 'Could not remove', message: message(error), type: 'error' }),
  });

  if (!available) {
    return (
      <p className={css.note}>
        Announcements are not switched on yet for this environment. Ask an admin to enable them.
      </p>
    );
  }
  return (
    <div className={css.block}>
      <form
        className={css.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim() && body.trim()) post.mutate();
        }}
      >
        <TextInput label="Title" placeholder="e.g. Class moved to 6 PM" maxLength={120} value={title}
          onChange={(e) => setTitle(e.currentTarget.value)} required />
        <Textarea label="Message" placeholder="What should your trainees know?" maxLength={2000} minRows={3}
          value={body} onChange={(e) => setBody(e.currentTarget.value)} required />
        <div className={css.formFoot}>
          <span>Trainees in this batch see it on their dashboard.</span>
          <Button type="submit" className={css.smallBtn} loading={post.isPending}
            disabled={!title.trim() || !body.trim()}>
            Post announcement
          </Button>
        </div>
      </form>
      {list.isLoading ? (
        <LoadingSkeleton label="Loading announcements" />
      ) : list.data?.items.length ? (
        <ul className={css.feed} aria-label={`Announcements for ${batch.name}`}>
          {list.data.items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <p>{item.body}</p>
                <small>
                  {item.authorName} · {dayjs(item.createdAt).format('D MMM YYYY, h:mm A')}
                </small>
              </div>
              {item.authorId === user?.sub && (
                <Button variant="subtle" color="red" radius="xl" className={css.iconBtn}
                  aria-label={`Remove announcement ${item.title}`} loading={remove.isPending}
                  onClick={() => remove.mutate(item.id)}>
                  <IconTrash size={16} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={css.note}>No announcements yet.</p>
      )}
    </div>
  );
}

function Attendance({ batch, available }: { batch: Batch; available: boolean }) {
  const client = useQueryClient();
  const past = useMemo(() => batch.sessions.filter((s) => dayjs(s.scheduledStart).isBefore(dayjs())), [batch.sessions]);
  const [sessionId, setSessionId] = useState<string | null>(past[0]?.id ?? null);
  const session = past.find((s) => s.id === sessionId);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  useEffect(() => setMarks(session?.marks ?? {}), [session]);
  const save = useMutation({
    mutationFn: async () =>
      (await http.put(`/api/trainer/batches/${batch.id}/attendance`, {
        sessionId,
        marks: Object.entries(marks).map(([email, status]) => ({ email, status })),
      })).data,
    onSuccess: () => {
      notify({ message: 'Attendance saved', type: 'success' });
      client.invalidateQueries({ queryKey: ['trainer', 'batches'] });
    },
    onError: (error) => notify({ title: 'Could not save attendance', message: message(error), type: 'error' }),
  });

  if (!available) {
    return <p className={css.note}>Attendance is not switched on yet for this environment. Ask an admin to enable it.</p>;
  }
  if (!past.length) {
    return (
      <p className={css.note}>
        <IconVideo size={16} aria-hidden /> No live sessions have taken place yet. Sessions appear here
        once Zoom classes are scheduled for this batch and have started.
      </p>
    );
  }
  return (
    <div className={css.block}>
      <Select
        label="Session"
        value={sessionId}
        onChange={setSessionId}
        data={past.map((s) => ({
          value: s.id,
          label: `${s.title || 'Live class'} · ${dayjs(s.scheduledStart).format('D MMM YYYY, h:mm A')}`,
        }))}
        maw={420}
      />
      {batch.trainees.length === 0 ? (
        <p className={css.note}>No trainees in this batch yet.</p>
      ) : (
        <ul className={css.roster} aria-label="Attendance">
          {batch.trainees.map((trainee) => (
            <li key={trainee.id}>
              <div>
                <strong>{trainee.name || trainee.email}</strong>
                <small>{trainee.email}</small>
              </div>
              <SegmentedControl
                size="xs"
                radius="xl"
                aria-label={`Attendance for ${trainee.name || trainee.email}`}
                value={marks[trainee.email] ?? ''}
                onChange={(value) => setMarks((current) => ({ ...current, [trainee.email]: value as Mark }))}
                data={MARKS}
              />
            </li>
          ))}
        </ul>
      )}
      <div className={css.formFoot}>
        <span>
          {Object.keys(marks).length} of {batch.trainees.length} marked
        </span>
        <Button className={css.smallBtn} loading={save.isPending}
          disabled={!sessionId || Object.keys(marks).length === 0} onClick={() => save.mutate()}>
          Save attendance
        </Button>
      </div>
    </div>
  );
}

/** "My batches": each batch the trainer runs, with announcements and attendance. */
export default function TrainerBatches() {
  const query = useQuery({
    queryKey: ['trainer', 'batches'],
    queryFn: async () => (await http.get<Workspace>('/api/trainer/batches')).data,
  });
  const [tabs, setTabs] = useState<Record<number, 'announcements' | 'attendance'>>({});

  return (
    <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="trainer-batches-title">
      <div className={ui.cardHead}>
        <div>
          <h2 id="trainer-batches-title" className={ui.cardTitle}>My batches</h2>
          <p className={ui.cardSub}>Post updates to your trainees and record attendance for live classes.</p>
        </div>
      </div>
      {query.isLoading ? (
        <LoadingSkeleton label="Loading your batches" />
      ) : query.isError ? (
        <EmptyState title="Batches could not load" description="Please refresh the page in a moment." />
      ) : !query.data?.batches.length ? (
        <EmptyState icon={<IconSpeakerphone size={24} stroke={1.6} />} title="No batches assigned yet"
          description="When an admin assigns you to a batch it appears here." />
      ) : (
        <div className={css.batches}>
          {query.data.batches.map((batch) => {
            const tab = tabs[batch.id] ?? 'announcements';
            return (
              <article key={batch.id} className={css.batch} aria-labelledby={`batch-${batch.id}`}>
                <header className={css.batchHead}>
                  <div>
                    <h3 id={`batch-${batch.id}`}>{batch.name}</h3>
                    <small>
                      {batch.courseTitle} · {dayjs(batch.startDate).format('D MMM')} – {dayjs(batch.endDate).format('D MMM YYYY')} ·{' '}
                      {batch.trainees.length} {batch.trainees.length === 1 ? 'trainee' : 'trainees'}
                    </small>
                  </div>
                  <StatusBadge status={batch.status.charAt(0) + batch.status.slice(1).toLowerCase()} />
                </header>
                <SegmentedControl
                  radius="xl"
                  value={tab}
                  onChange={(value) => setTabs((current) => ({ ...current, [batch.id]: value as typeof tab }))}
                  data={[
                    { value: 'announcements', label: 'Announcements' },
                    { value: 'attendance', label: 'Attendance' },
                  ]}
                  className={css.switch}
                />
                {tab === 'announcements' ? (
                  <Announcements batch={batch} available={query.data.announcementsAvailable} />
                ) : (
                  <Attendance batch={batch} available={query.data.attendanceAvailable} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
