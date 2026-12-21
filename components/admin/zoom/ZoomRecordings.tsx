import { useMemo, useState } from 'react';
import { Alert, Button, Modal, SegmentedControl, Select, Switch } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconPlayerPlayFilled, IconRefresh, IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../../../lib/http-client';
import { notify } from '../../../lib/notify';
import { EmptyState, StatusBadge } from '../../ui/Patterns';
import ListPager, { pageSlice } from '../../ui/ListPager';
import ui from '../comms/workspace.module.css';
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
};
type Sync = { accounts: number; found: number; started: number; ready: number; failed: number; errors: string[] };
type View = 'all' | 'ready' | 'copying' | 'ignored';

const COPYING: Status[] = ['WAITING', 'UPLOADING', 'PROCESSING'];
const PAGE = 10;
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/**
 * Admin view of the Zoom → Vimeo recording pipeline. Every Zoom recording is copied to Vimeo
 * automatically; admins add one to a course lesson from the lesson's "Add link" picker.
 * "Not a class" sets internal meetings aside so they are never copied or offered.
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
          { value: 'ignored', label: `Not a class · ${groups.ignored.length}` },
        ]}
      />
      </div>
      {!shown.length ? (
        <EmptyState
          icon={<IconVideo size={24} stroke={1.6} />}
          title={view === 'copying' ? 'Nothing copying' : 'No recordings here'}
          description={
            view === 'ignored'
              ? 'Recordings you mark as not a class appear here.'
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
