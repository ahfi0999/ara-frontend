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

type Status = 'WAITING' | 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED' | 'IGNORED';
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
  zoomAccount: string | null;
  playerUrl: string | null;
};
type Sync = { accounts: number; found: number; started: number; ready: number; failed: number; errors: string[] };
type View = 'review' | 'shared' | 'ignored' | 'all';

const label: Record<Status, string> = {
  WAITING: 'Needs batch',
  UPLOADING: 'Copying to Vimeo',
  PROCESSING: 'Vimeo processing',
  READY: 'Ready',
  FAILED: 'Failed',
  IGNORED: 'Not a class',
};
const PAGE = 10;
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/**
 * Admin view of the Zoom → Vimeo → LMS recording pipeline.
 * Recordings of meetings added under Classes are copied and shared automatically.
 * Any other Zoom recording waits here: choose the batch to share it with (it is copied then),
 * or mark it "Not a class" (internal meetings) so it never reaches trainees.
 */
export default function ZoomRecordings({ batches }: { batches: { value: string; label: string }[] }) {
  const client = useQueryClient();
  const [summary, setSummary] = useState<Sync | null>(null);
  const [view, setView] = useState<View>('review');
  const [page, setPage] = useState(1);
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
    mutationFn: async ({ id, ...body }: { id: string; trainingBatchId?: number; hidden?: boolean; notAClass?: boolean }) =>
      (await http.patch(`/api/zoom/recordings/${id}`, body)).data,
    onSuccess: (_, vars) => {
      if (vars.trainingBatchId) notify({ message: 'Shared with the batch. Copying to Vimeo if needed.', type: 'success' });
      if (vars.notAClass) notify({ message: 'Marked as not a class. Trainees will never see it.', type: 'success' });
      client.invalidateQueries({ queryKey: ['zoom-recordings'] });
    },
    onError: (error) => notify({ title: 'Could not update', message: reason(error), type: 'error' }),
  });

  const data = list.data;
  const items = data?.items ?? [];
  const groups = useMemo(
    () => ({
      review: items.filter((r) => r.status !== 'IGNORED' && !r.batchId),
      shared: items.filter((r) => r.status !== 'IGNORED' && r.batchId),
      ignored: items.filter((r) => r.status === 'IGNORED'),
      all: items,
    }),
    [items]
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
            Recordings of meetings added under Classes are shared with that batch automatically.
            For any other Zoom recording, choose the batch to share it with, or mark it as not a class.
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
        <Alert color="yellow" mb="md">Add the Vimeo access token in the backend settings to start copying recordings.</Alert>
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
      <SegmentedControl
        radius="xl"
        mb="md"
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
          { value: 'review', label: `Needs batch · ${groups.review.length}` },
          { value: 'shared', label: `Shared · ${groups.shared.length}` },
          { value: 'ignored', label: `Not a class · ${groups.ignored.length}` },
          { value: 'all', label: `All · ${groups.all.length}` },
        ]}
      />
      {!shown.length ? (
        <EmptyState
          icon={<IconVideo size={24} stroke={1.6} />}
          title={view === 'review' ? 'Nothing waiting' : 'No recordings here'}
          description={
            view === 'review'
              ? 'New Zoom recordings that are not linked to a class appear here for you to review.'
              : 'Recordings appear here after the next check.'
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
                  </small>
                  {r.status === 'FAILED' && r.error && <small className={css.error}>{r.error}</small>}
                </div>
                <div className={css.state}>
                  <StatusBadge status={label[r.status]} />
                  {r.status === 'READY' && r.playerUrl && (
                    <Button size="xs" radius="xl" leftIcon={<IconPlayerPlayFilled size={12} />}
                      onClick={() => setWatching(r)}>
                      Watch
                    </Button>
                  )}
                </div>
                {r.status === 'IGNORED' ? (
                  <div className={css.restore}>
                    <Button size="xs" variant="default" radius="xl"
                      onClick={() => update.mutate({ id: r.id, notAClass: false })}>
                      Restore
                    </Button>
                  </div>
                ) : (
                  <div className={css.share}>
                    <Select
                      label="Show to batch"
                      placeholder="Choose the batch"
                      size="sm"
                      value={r.batchId ? String(r.batchId) : null}
                      data={batches}
                      searchable
                      maxDropdownHeight={280}
                      dropdownPosition="bottom"
                      onChange={(value) => value && update.mutate({ id: r.id, trainingBatchId: Number(value) })}
                    />
                    <div className={css.shareActions}>
                      {r.batchId ? (
                        <Switch size="sm" label="Visible to trainees" checked={!r.hidden}
                          onChange={(e) => update.mutate({ id: r.id, hidden: !e.currentTarget.checked })} />
                      ) : null}
                      <Button size="xs" variant="subtle" color="gray"
                        onClick={() => update.mutate({ id: r.id, notAClass: true })}>
                        Not a class
                      </Button>
                    </div>
                  </div>
                )}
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
