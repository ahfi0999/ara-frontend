import { useMemo, useState } from 'react';
import { ActionIcon, Alert, Button, Modal, SegmentedControl, Select, Switch, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconPlayerPlayFilled, IconRefresh, IconTrash, IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../../../lib/http-client';
import { notify } from '../../../lib/notify';
import { EmptyState, StatusBadge } from '../../ui/Patterns';
import ListPager, { pageSlice } from '../../ui/ListPager';
import ui from '../comms/workspace.module.css';
import { DIALOG_WIDTH, confirmClassNames, confirmDanger } from '../admin-dialog';
import css from './ZoomRecordings.module.css';
import {
  accountKey,
  accountOptions,
  dayOptions,
  recordingDay,
  recordingStatus,
  type RecordingStatus as Status,
} from './recording-status';

type Recording = {
  id: string;
  topic: string;
  recordedAt: string;
  durationMinutes: number | null;
  status: Status;
  error: string | null;
  hidden: boolean;
  batchId: number | null;
  batchName: string | null;
  courseTitle: string | null;
  zoomAccountId: string | null;
  zoomAccount: string | null;
  playerUrl: string | null;
  /** Course lessons whose link points at this recording's Vimeo video. */
  usedIn: { courseId: number; course: string; module: string; topic: string }[];
};
type Sync = { accounts: number; found: number; started: number; ready: number; failed: number; errors: string[] };
type View = 'all' | 'ready' | 'copying' | 'unused' | 'ignored';

const COPYING: Status[] = ['WAITING', 'UPLOADING', 'PROCESSING'];
const PAGE = 10;

/** Something trainees can reach: a course lesson links to it, or its batch can watch it. */
const inUse = (r: Recording) =>
  r.usedIn.length > 0 || (!!r.batchId && !r.hidden && r.status === 'READY');
/** Why a recording cannot be deleted right now, or null when it can. */
const keepReason = (r: Recording) => {
  if (r.usedIn.length) {
    const [first] = r.usedIn;
    return `Used in ${first.course} › ${first.module}${r.usedIn.length > 1 ? ` and ${r.usedIn.length - 1} more` : ''}. Remove it from the lesson first.`;
  }
  if (inUse(r)) return 'Its batch can watch it. Turn off “Visible to batch” first.';
  if (r.status === 'UPLOADING' || r.status === 'PROCESSING') return 'Still copying to Vimeo.';
  return null;
};
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/**
 * Admin view of the Zoom → Vimeo recording pipeline. Every Zoom recording is copied to Vimeo
 * automatically; admins add one to a course lesson from the lesson's "Add link" picker.
 * "Not a class" sets internal meetings aside so they are never copied or offered. Recordings no
 * course lesson or batch uses can be deleted from Vimeo to free space (Vimeo keeps them in Trash).
 */
export default function ZoomRecordings() {
  const client = useQueryClient();
  const [summary, setSummary] = useState<Sync | null>(null);
  const [view, setView] = useState<View>('all');
  const [page, setPage] = useState(1);
  // Narrow the list: one Zoom account, then one day (empty = all).
  const [account, setAccount] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  // Preview inside the LMS: the videos are locked to play only on the LMS domain.
  const [watching, setWatching] = useState<Recording | null>(null);
  const list = useQuery({
    queryKey: ['zoom-recordings'],
    queryFn: async () =>
      (await http.get<{ available: boolean; vimeoReady: boolean; items: Recording[] }>('/api/zoom/recordings')).data,
    refetchInterval: (query) =>
      query.state.data?.items.some((r) => r.status === 'UPLOADING' || r.status === 'PROCESSING') ? 30000 : false,
  });
  const sync = useMutation({
    mutationFn: async () => (await http.post<Sync>('/api/zoom/recordings/sync')).data,
    onSuccess: (data) => {
      setSummary(data);
      client.invalidateQueries({ queryKey: ['zoom-recordings'] });
    },
    onError: (error) => notify({ title: 'Check failed', message: reason(error), type: 'error' }),
  });
  const update = useMutation({
    mutationFn: async ({ id, ...body }: { id: string; hidden?: boolean; notAClass?: boolean }) =>
      (await http.patch(`/api/zoom/recordings/${id}`, body)).data,
    onSuccess: (_, vars) => {
      if (vars.notAClass) notify({ message: 'Marked as not a class. It will not be offered for lessons.', type: 'success' });
      if (vars.notAClass === false) notify({ message: 'Restored. It is copied to Vimeo if needed.', type: 'success' });
      client.invalidateQueries({ queryKey: ['zoom-recordings'] });
    },
    onError: (error) => notify({ title: 'Could not update', message: reason(error), type: 'error' }),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => (await http.delete(`/api/zoom/recordings/${id}`)).data,
    onSuccess: () => {
      notify({ message: 'Deleted from Vimeo. Vimeo keeps it in Trash for 30 days.', type: 'success' });
      client.invalidateQueries({ queryKey: ['zoom-recordings'] });
    },
    onError: (error) => notify({ title: 'Could not delete', message: reason(error), type: 'error' }),
  });
  const confirmDelete = (r: Recording) =>
    modals.openConfirmModal({
      title: 'Delete this recording?',
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          “{r.topic}” from {dayjs(r.recordedAt).format('D MMM YYYY, h:mm A')} will be deleted from Vimeo and
          removed from this list. It is not used in any course. Vimeo keeps it in Trash for 30 days.
        </Text>
      ),
      labels: { confirm: 'Delete recording', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () => remove.mutate(r.id),
    });

  const data = list.data;
  const items = useMemo(() => data?.items ?? [], [data]);
  const accounts = useMemo(() => accountOptions(items), [items]);
  const ofAccount = useMemo(() => (account ? items.filter((r) => accountKey(r) === account) : items), [items, account]);
  const days = useMemo(() => dayOptions(ofAccount), [ofAccount]);
  const filtered = useMemo(
    () => (day ? ofAccount.filter((r) => recordingDay(r.recordedAt) === day) : ofAccount),
    [ofAccount, day]
  );
  const groups = useMemo(
    () => ({
      all: filtered.filter((r) => r.status !== 'IGNORED'),
      ready: filtered.filter((r) => r.status === 'READY'),
      copying: filtered.filter((r) => COPYING.includes(r.status)),
      // In Vimeo (or set aside) but in no course and no batch: candidates to delete.
      unused: filtered.filter((r) => (r.status === 'READY' || r.status === 'IGNORED') && !inUse(r)),
      ignored: filtered.filter((r) => r.status === 'IGNORED'),
    }),
    [filtered]
  );
  const shown = groups[view];
  const visible = pageSlice(shown, page, PAGE);

  return (
    <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="zoom-recordings-title">
      <div className={ui.cardHead}>
        <div>
          <h2 id="zoom-recordings-title" className={ui.cardTitle}>
            Class recordings
          </h2>
          <p className={ui.cardSub}>
            Every Zoom recording is copied to Vimeo automatically. To use one in a course, open the course’s
            Modules and press Add link on the topic. Mark internal meetings as not a class.
          </p>
        </div>
        <Button size="sm" variant="default" leftIcon={<IconRefresh size={16} />} loading={sync.isPending}
          disabled={!data?.available || !data?.vimeoReady} onClick={() => sync.mutate()}>
          Check now
        </Button>
      </div>
      {data && !data.available && (
        <Alert color="yellow" mb="md">Class recordings are not switched on yet for this environment.</Alert>
      )}
      {data && data.available && !data.vimeoReady && (
        <Alert color="yellow" mb="md">Connect Vimeo in Setup → Vimeo to start copying recordings.</Alert>
      )}
      {summary && (
        <Alert color={summary.errors.length ? 'yellow' : 'green'} mb="md" withCloseButton onClose={() => setSummary(null)}>
          Checked {summary.accounts} {summary.accounts === 1 ? 'account' : 'accounts'}: {summary.found} recordings seen,{' '}
          {summary.started} copies started, {summary.ready} became ready, {summary.failed} failed.
          {summary.errors.map((e) => (
            <div key={e}>{e}</div>
          ))}
        </Alert>
      )}
      <div className={css.toolbar}>
        <div className={css.filters}>
          <Select
            aria-label="Zoom account"
            placeholder="All Zoom accounts"
            data={accounts}
            value={account}
            onChange={(value) => {
              setAccount(value);
              setDay(null);
              setPage(1);
            }}
            clearable
            radius="xl"
          />
          <Select
            aria-label="Date"
            placeholder="All dates"
            data={days}
            value={day}
            onChange={(value) => {
              setDay(value);
              setPage(1);
            }}
            clearable
            searchable
            nothingFound="No recordings on that date"
            maxDropdownHeight={280}
            radius="xl"
          />
        </div>
      <SegmentedControl
        radius="xl"
        styles={{
          indicator: { background: 'var(--ui-primary)' },
          label: { fontWeight: 600 },
          // A page-level style paints the active control white; keep it clear so the navy indicator shows.
          controlActive: { background: 'transparent !important', '& label': { color: '#fff !important' } },
        }}
        value={view}
        onChange={(value) => {
          setView(value as View);
          setPage(1);
        }}
        data={[
          { value: 'all', label: `All · ${groups.all.length}` },
          { value: 'ready', label: `Ready · ${groups.ready.length}` },
          { value: 'copying', label: `Copying · ${groups.copying.length}` },
          { value: 'unused', label: `Not used · ${groups.unused.length}` },
          { value: 'ignored', label: `Not a class · ${groups.ignored.length}` },
        ]}
      />
      </div>
      {view === 'unused' && !!shown.length && (
        <p className={css.hint}>
          Not in any course lesson or batch. Watch to check, then delete the ones you don’t need to free Vimeo space.
          New recordings show here until you add them to a course.
        </p>
      )}
      {!shown.length ? (
        <EmptyState
          icon={<IconVideo size={24} stroke={1.6} />}
          title={
            view === 'copying' ? 'Nothing copying' : view === 'unused' ? 'Every recording is in use' : 'No recordings here'
          }
          description={
            view === 'ignored'
              ? 'Recordings you mark as not a class appear here.'
              : view === 'unused'
                ? 'Each recording in Vimeo is linked from a course lesson or watched by a batch.'
                : 'New Zoom cloud recordings appear here after the next check.'
          }
        />
      ) : (
        <>
          <ul className={css.list}>
            {visible.map((r) => (
              <li key={r.id} className={css.row}>
                <div className={css.main}>
                  <strong>{r.topic}</strong>
                  <small>
                    {dayjs(r.recordedAt).format('D MMM YYYY, h:mm A')}
                    {r.durationMinutes ? ` · ${r.durationMinutes} min` : ''}
                    {r.zoomAccount ? ` · ${r.zoomAccount}` : ''}
                    {r.batchName ? ` · ${r.batchName}` : ''}
                  </small>
                  {r.status === 'FAILED' && r.error && <small className={css.error}>{r.error}</small>}
                  {r.usedIn.length ? (
                    <small className={css.used}>
                      Used in {r.usedIn[0].course} › {r.usedIn[0].module} › {r.usedIn[0].topic}
                      {r.usedIn.length > 1 ? ` and ${r.usedIn.length - 1} more` : ''}
                    </small>
                  ) : r.status === 'READY' && !inUse(r) ? (
                    <small>Not used in any course</small>
                  ) : null}
                </div>
                <div className={css.state}>
                  <StatusBadge status={recordingStatus[r.status]} />
                  {r.status === 'READY' && r.playerUrl && (
                    <Button size="xs" radius="xl" leftIcon={<IconPlayerPlayFilled size={12} />}
                      onClick={() => setWatching(r)}>
                      Watch
                    </Button>
                  )}
                </div>
                <div className={css.actions}>
                  {r.status === 'IGNORED' ? (
                    <Button size="xs" variant="default" radius="xl"
                      onClick={() => update.mutate({ id: r.id, notAClass: false })}>
                      Restore
                    </Button>
                  ) : (
                    <>
                      {/* Classes of a batch also show in that batch's recordings; this hides one there. */}
                      {r.batchId ? (
                        <Switch size="sm" label="Visible to batch" checked={!r.hidden}
                          onChange={(e) => update.mutate({ id: r.id, hidden: !e.currentTarget.checked })} />
                      ) : null}
                      <Button size="xs" variant="subtle" color="gray"
                        onClick={() => update.mutate({ id: r.id, notAClass: true })}>
                        Not a class
                      </Button>
                    </>
                  )}
                  {/* A wrapper so the tooltip still explains a disabled button. */}
                  <Tooltip label={keepReason(r) ?? 'Delete from Vimeo'} multiline width={260} withArrow>
                    <span>
                      <ActionIcon
                        aria-label={`Delete recording ${r.topic}`}
                        color="red"
                        variant="subtle"
                        radius="xl"
                        size={36}
                        disabled={!!keepReason(r)}
                        loading={remove.isPending && remove.variables === r.id}
                        onClick={() => confirmDelete(r)}
                      >
                        <IconTrash size={17} />
                      </ActionIcon>
                    </span>
                  </Tooltip>
                </div>
              </li>
            ))}
          </ul>
          <ListPager page={page} pageSize={PAGE} total={shown.length} onChange={setPage}
            label="recordings" labelOne="recording" />
        </>
      )}
      <Modal opened={!!watching} onClose={() => setWatching(null)} size="xl" radius={24}
        title={watching ? `${watching.topic} · ${dayjs(watching.recordedAt).format('D MMM YYYY')}` : ''}>
        {watching?.playerUrl && (
          <div className={css.player}>
            <iframe src={watching.playerUrl} title={watching.topic}
              allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          </div>
        )}
      </Modal>
    </section>
  );
}
