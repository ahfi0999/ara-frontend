import { useMemo, useState } from 'react';
import { Alert, Button, Center, Loader, Modal, Select } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { IconArrowLeft, IconCheck, IconPlayerPlayFilled, IconSparkles, IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
import { DIALOG_WIDTH, dialogClassNames } from './admin/admin-dialog';
import { EmptyState, StatusBadge } from './ui/Patterns';
import {
  accountKey,
  accountOptions,
  dayOptions,
  recordingDay,
  recordingStatus,
  type RecordingStatus,
} from './admin/zoom/recording-status';
import player from './admin/zoom/ZoomRecordings.module.css';
import css from './AddRecordingLink.module.css';

type Recording = {
  id: string;
  topic: string;
  /** What the class was about, suggested by AI from its captions (Setup -> AI). */
  aiTitle?: string | null;
  recordedAt: string;
  durationMinutes: number | null;
  status: RecordingStatus;
  zoomAccountId: string | null;
  zoomAccount: string | null;
  playerUrl: string | null;
};

/**
 * Admin "Add link" for a lesson: pick a class recording by Zoom account, then date, then the
 * recording itself (with a preview), and its Vimeo player link fills the lesson's Link box.
 * Recordings still copying to Vimeo are listed but can be used only once they are ready.
 */
export default function AddRecordingLink({
  trainingProgramId,
  onPick,
}: {
  trainingProgramId: number;
  onPick: (url: string, title: string) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [preview, setPreview] = useState<Recording | null>(null);

  const query = useQuery({
    queryKey: ['lesson-recordings', trainingProgramId, 'picker'],
    queryFn: async () =>
      (await http.get<{ items: Recording[] }>(`/api/training-programs/${trainingProgramId}/lesson-recordings`)).data,
    enabled: opened,
    staleTime: 30000,
    retry: false,
    // While copies are running, keep the list fresh so "Use" turns on by itself.
    refetchInterval: (q) => (opened && q.state.data?.items.some((r) => r.status !== 'READY') ? 30000 : false),
  });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);

  const accounts = useMemo(() => accountOptions(items), [items]);
  // One Zoom account: skip the first step.
  const chosenAccount = account ?? (accounts.length === 1 ? accounts[0].value : null);
  const ofAccount = useMemo(
    () => items.filter((r) => accountKey(r) === chosenAccount),
    [items, chosenAccount]
  );
  const dates = useMemo(() => dayOptions(ofAccount), [ofAccount]);
  const ofDay = useMemo(
    () =>
      ofAccount
        .filter((r) => recordingDay(r.recordedAt) === date)
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)),
    [ofAccount, date]
  );

  const close = () => {
    setOpened(false);
    setPreview(null);
  };
  const use = (r: Recording) => {
    if (!r.playerUrl) return;
    onPick(r.playerUrl, `${r.topic} (${dayjs(r.recordedAt).format('D MMM YYYY')})`);
    notify({ message: 'Link added. Press Save to keep it.', type: 'success' });
    close();
  };

  return (
    <>
      <button type="button" className={css.trigger} onClick={() => setOpened(true)}>
        <IconVideo size={15} stroke={2} aria-hidden="true" />
        Add link
      </button>
      <Modal
        opened={opened}
        onClose={close}
        size={preview ? 'xl' : DIALOG_WIDTH}
        radius={24}
        classNames={dialogClassNames}
        title={preview ? `${preview.aiTitle || preview.topic} · ${dayjs(preview.recordedAt).format('D MMM YYYY')}` : 'Add a class recording'}
      >
        {preview ? (
          <>
            {preview.playerUrl && (
              <div className={player.player}>
                <iframe src={preview.playerUrl} title={preview.topic}
                  allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
              </div>
            )}
            <div className={css.previewFoot}>
              <Button variant="default" radius="xl" leftIcon={<IconArrowLeft size={16} />} onClick={() => setPreview(null)}>
                Back
              </Button>
              <Button radius="xl" leftIcon={<IconCheck size={16} />} onClick={() => use(preview)}>
                Use this recording
              </Button>
            </div>
          </>
        ) : query.isLoading ? (
          <Center py="xl">
            <Loader size="sm" />
          </Center>
        ) : query.isError ? (
          <Alert color="red" radius="md">Recordings could not load right now. Please try again.</Alert>
        ) : !items.length ? (
          <EmptyState
            icon={<IconVideo size={24} stroke={1.6} />}
            title="No class recordings yet"
            description="Zoom cloud recordings appear here a few minutes after the class ends."
          />
        ) : (
          <div className={css.steps}>
            <Select
              label="Zoom account"
              placeholder="Choose the Zoom account"
              data={accounts}
              value={chosenAccount}
              onChange={(value) => {
                setAccount(value);
                setDate(null);
              }}
              withinPortal
            />
            <Select
              label="Date"
              placeholder={chosenAccount ? 'Choose the date' : 'Choose the Zoom account first'}
              data={dates}
              value={date}
              onChange={setDate}
              disabled={!chosenAccount}
              searchable
              nothingFound="No recordings on that date"
              maxDropdownHeight={280}
              withinPortal
            />
            {date && (
              <div>
                <span className={css.listLabel}>Recording</span>
                <ul className={css.list}>
                  {ofDay.map((r) => {
                    const ready = r.status === 'READY' && !!r.playerUrl;
                    return (
                      <li key={r.id} className={css.row}>
                        <div className={css.info}>
                          <strong title={r.aiTitle || r.topic}>
                            {r.aiTitle && <IconSparkles size={13} className={css.spark} aria-label="Suggested by AI" />}
                            {r.aiTitle || r.topic}
                          </strong>
                          <small>
                            {r.aiTitle ? `${r.topic} · ` : ''}
                            {dayjs(r.recordedAt).format('h:mm A')}
                            {r.durationMinutes ? ` · ${r.durationMinutes} min` : ''}
                            {ready ? '' : ' · can be used once it is ready in Vimeo'}
                          </small>
                        </div>
                        <div className={css.rowActions}>
                          {ready ? (
                            <>
                              <Button size="xs" variant="default" radius="xl"
                                leftIcon={<IconPlayerPlayFilled size={12} />} onClick={() => setPreview(r)}>
                                Play
                              </Button>
                              <Button size="xs" radius="xl" onClick={() => use(r)}>
                                Use
                              </Button>
                            </>
                          ) : (
                            <StatusBadge status={recordingStatus[r.status]} />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
