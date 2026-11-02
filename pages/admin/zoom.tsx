import { useState } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconBrandZoom,
  IconCalendarEvent,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconKey,
  IconLink,
  IconPlayerPause,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AdminLayout from '../../layouts/admin-layout';
import WelcomeCard from '../../components/ui/WelcomeCard';
import ui from '../../components/admin/comms/workspace.module.css';
import styles from '../../components/admin/comms/Zoom.module.css';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import http from '../../lib/http-client';
import ZoomKeysDialog from '../../components/admin/zoom/ZoomKeysDialog';
import ZoomRecordings from '../../components/admin/zoom/ZoomRecordings';

type Account = {
  id: string;
  label: string;
  zoomAccountId: string;
  status: string;
  method?: 'keys' | 'sign-in';
  authorizedAt?: string | null;
  classes?: number;
  recordings?: number;
  waiting?: number;
  lastRecording?: string | null;
};
type Props = {
  configured: boolean;
  /** Server-to-Server accounts (own app keys) need no public callback. */
  keysReady?: boolean;
  webhookConfigured: boolean;
  accounts: Account[];
  batches: { value: string; label: string }[];
  trainers: { value: string; label: string }[];
  sessions: {
    id: string;
    title: string;
    batch: string;
    accountId: string;
    meetingId: string;
    meetingUuid: string | null;
    scheduledStart: string;
  }[];
  events: {
    id: string;
    event: string;
    zoomAccountId: string;
    meetingId: string | null;
    meetingUuid: string | null;
    occurredAt: string;
  }[];
};
type Meeting = {
  topic: string;
  type: number;
  start_time?: string;
  duration?: number;
  occurrences?: { occurrence_id: string; start_time: string; duration: number; status: string }[];
};
const date = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const day = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const initials = (label: string) =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
const localStart = (value: string) =>
  value ? new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 19) : '';
const statusLabel: Record<string, string> = {
  CONNECTED: 'Connected',
  INACTIVE: 'Inactive',
  RECONNECT_REQUIRED: 'Reconnect needed',
};
const eventLabel: Record<string, string> = {
  'recording.completed': 'Recording available',
  'meeting.ended': 'Class ended',
  app_deauthorized: 'Account disconnected',
};

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: typeof IconBrandZoom;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Stack align="center" spacing="sm" py={40} px="lg">
      <span className="ui-empty-icon" aria-hidden="true">
        <Icon size={26} stroke={1.6} />
      </span>
      <Text size="lg" weight={700} align="center">
        {title}
      </Text>
      <Text size="sm" color="dimmed" align="center" maw={410} sx={{ lineHeight: 1.7 }}>
        {description}
      </Text>
      {action && <Box mt="sm">{action}</Box>}
    </Stack>
  );
}

export default function ZoomPage({
  configured,
  keysReady = false,
  webhookConfigured,
  accounts,
  batches,
  trainers,
  sessions,
  events,
}: Props) {
  const router = useRouter();
  const contextBatch =
    typeof router.query.batchId === 'string' &&
    batches.some((b) => b.value === router.query.batchId)
      ? router.query.batchId
      : null;
  const [tab, setTab] = useState<string | null>(
    router.query.tab === 'recordings' ? 'recordings' : contextBatch ? 'classes' : 'accounts'
  );
  const [setupOpen, setSetupOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [keysFor, setKeysFor] = useState<Account | null>(null);
  const [confirm, setConfirm] = useState<{
    account: Account;
    action: 'deactivate' | 'remove';
  } | null>(null);
  const openKeys = (account: Account | null) => {
    setKeysFor(account);
    setKeysOpen(true);
  };
  const [classOpen, setClassOpen] = useState(false);
  const [reviewEvent, setReviewEvent] = useState<Props['events'][number] | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [meetingId, setMeetingId] = useState('');
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [duration, setDuration] = useState<number | ''>(60);
  const [occurrenceId, setOccurrenceId] = useState<string | null>(null);
  const connected = accounts.filter((account) => account.status === 'CONNECTED');
  const reviewAccount = accounts.find(
    (account) => account.zoomAccountId === reviewEvent?.zoomAccountId
  );
  const reviewOptions = sessions
    .filter(
      (session) =>
        session.accountId === reviewAccount?.id &&
        session.meetingId === reviewEvent?.meetingId &&
        (!session.meetingUuid || session.meetingUuid === reviewEvent?.meetingUuid)
    )
    .map((session) => ({
      value: session.id,
      label: `${session.title} · ${session.batch} · ${date(session.scheduledStart)} IST`,
    }));
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to complete the request. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  function connect() {
    if (!configured) {
      setSetupOpen(true);
      return;
    }
    void run(async () => {
      const { data } = await http.post('/api/zoom/connect');
      window.location.assign(data.url);
    });
  }
  function openClass() {
    setError('');
    setMeeting(null);
    setMeetingId('');
    setTitle('');
    setStart('');
    setBatchId(contextBatch);
    setTrainerId(null);
    setOccurrenceId(null);
    setDuration(60);
    setAccountId(connected.length === 1 ? connected[0].id : null);
    setClassOpen(true);
  }
  async function readMeeting() {
    await run(async () => {
      const { data } = await http.get<Meeting>('/api/zoom/meeting', {
        params: { accountId, meetingId },
      });
      setMeeting(data);
      setTitle(data.topic);
      setStart(localStart(data.start_time || ''));
      setDuration(data.duration || 60);
    });
  }
  async function saveClass() {
    await run(async () => {
      const occurrence = meeting?.occurrences?.find((item) => item.occurrence_id === occurrenceId);
      const scheduled = new Date(
        meeting?.type === 8 && occurrence ? occurrence.start_time : `${start}+05:30`
      );
      if (!Number.isFinite(scheduled.getTime())) {
        setError('Choose a valid class date and time.');
        return;
      }
      await http.post('/api/zoom/sessions', {
        accountId,
        trainingBatchId: Number(batchId),
        trainerId,
        title,
        meetingId,
        occurrenceId: occurrenceId || undefined,
        scheduledStart: scheduled.toISOString(),
        durationMinutes: duration,
      });
      setClassOpen(false);
      setTab('classes');
      setMessage('Class added to the training batch.');
      await router.replace('/admin/zoom');
    });
  }
  const addButton = (
    <Tooltip label="Connect a Zoom account first" disabled={connected.length > 0}>
      <span>
        <Button size="sm" disabled={busy || !connected.length} onClick={openClass}>
          Add class
        </Button>
      </span>
    </Tooltip>
  );
  const errorNotice = error && (
    <Alert color="red" role="alert">
      {error}
    </Alert>
  );
  return (
    <AdminLayout
      eyebrow="Integrations"
      title="Zoom"
      subtitle="Your accounts, live classes and meeting activity."
      actionButton={
        <Button variant="default" onClick={() => setSetupOpen(true)}>
          Connection settings
        </Button>
      }
    >
      <Stack spacing="lg">
        {contextBatch && (
          <Group>
            <Button
              component={Link}
              href={`/admin/batches?batchId=${contextBatch}`}
              variant="subtle"
              leftIcon={<IconArrowLeft size={16} />}
            >
              Back to batch
            </Button>
          </Group>
        )}
        {error && !classOpen && !reviewEvent && !confirm && errorNotice}
        {message && (
          <Alert color="green" withCloseButton onClose={() => setMessage('')}>
            {message}
          </Alert>
        )}
        {router.query.connection === 'success' && (
          <Alert color="green" withCloseButton onClose={() => router.replace('/admin/zoom')}>
            Zoom account connected.
          </Alert>
        )}
        {router.query.connection === 'failed' && (
          <Alert color="red">
            We couldn’t connect this account. Check connection settings and try again.
          </Alert>
        )}
        <WelcomeCard aria-label="Zoom Meetings" className={styles.banner}>
          <div className={styles.bannerRow}>
            <Group spacing={18} noWrap>
              <span className={styles.bannerIcon} aria-hidden="true">
                <IconBrandZoom size={28} stroke={1.6} />
              </span>
              <div>
                <h2 className={styles.bannerTitle}>
                  Zoom Meetings{' '}
                  <span
                    className={styles.bannerPill}
                    data-ready={(configured && webhookConfigured) || keysReady ? 'true' : undefined}
                  >
                    {(configured && webhookConfigured) || keysReady ? 'Ready to connect' : 'Setup pending'}
                  </span>
                </h2>
                <p className={styles.bannerText}>
                  {connected.length
                    ? `${connected.length} connected account${
                        connected.length === 1 ? '' : 's'
                      } · Manage classes across your training batches.`
                    : 'Connect your Zoom accounts to bring classes into one place.'}
                </p>
              </div>
            </Group>
            <Button
              variant="white"
              className={styles.bannerButton}
              onClick={() => setSetupOpen(true)}
            >
              View setup
            </Button>
          </div>
        </WelcomeCard>
        <Tabs value={tab} onTabChange={setTab} keepMounted={false}>
          <Tabs.List mb={20}>
            <Tabs.Tab value="accounts">
              Accounts <span className={styles.count}>{accounts.length}</span>
            </Tabs.Tab>
            <Tabs.Tab value="classes">Classes</Tabs.Tab>
            <Tabs.Tab value="recordings">Recordings</Tabs.Tab>
            <Tabs.Tab value="activity">Activity</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="recordings">
            <ZoomRecordings batches={batches} />
          </Tabs.Panel>
          <Tabs.Panel value="accounts">
            <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="zoom-accounts-title">
              <div className={ui.cardHead}>
                <div>
                  <h2 id="zoom-accounts-title" className={ui.cardTitle}>
                    Connected accounts
                  </h2>
                  <p className={ui.cardSub}>
                    Every connected account is checked for new cloud recordings automatically.
                  </p>
                </div>
                {accounts.length > 0 && keysReady && (
                  <Button leftIcon={<IconPlus size={16} />} onClick={() => openKeys(null)}>
                    Add another account
                  </Button>
                )}
              </div>
              {!keysReady && (
                <Alert color="yellow" mb="md" title="Zoom is not switched on for this site yet">
                  Secure key storage is missing on this server, so accounts can&apos;t be saved.
                  It&apos;s a one-time server setting (ZOOM_TOKEN_ENCRYPTION_KEY).
                </Alert>
              )}
              {accounts.length === 0 ? (
                <EmptyState
                  icon={IconBrandZoom}
                  title="Connect your first Zoom account"
                  description="Paste the app keys from the Zoom account that hosts your classes. Its cloud recordings will be copied to Vimeo and shared with the right batch automatically."
                  action={
                    <Button
                      size="md"
                      leftIcon={<IconPlus size={18} />}
                      disabled={!keysReady}
                      onClick={() => openKeys(null)}
                    >
                      Add Zoom account
                    </Button>
                  }
                />
              ) : (
                <div className={styles.accountGrid}>
                  {accounts.map((account) => {
                    const tone =
                      account.status === 'CONNECTED'
                        ? 'green'
                        : account.status === 'INACTIVE'
                        ? undefined
                        : 'amber';
                    return (
                      <article key={account.id} className={styles.accountCard} data-status={account.status}>
                        <Group noWrap spacing={14} align="flex-start">
                          <Avatar radius="xl" size={46} color="blue">
                            {initials(account.label)}
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Text weight={700} size="lg" lineClamp={1}>
                              {account.label}
                            </Text>
                            <Group spacing={8} mt={4}>
                              <span className={ui.pill} data-tone={tone}>
                                {statusLabel[account.status] || account.status}
                              </span>
                              <span className={styles.method}>
                                {account.method === 'keys' ? 'App keys' : 'Zoom sign-in'}
                              </span>
                            </Group>
                          </Box>
                        </Group>
                        <dl className={styles.facts}>
                          <div>
                            <dt>Zoom account ID</dt>
                            <dd>•••• {account.zoomAccountId.slice(-4)}</dd>
                          </div>
                          <div>
                            <dt>Connected</dt>
                            <dd>{account.authorizedAt ? day(account.authorizedAt) : '—'}</dd>
                          </div>
                          <div>
                            <dt>Classes</dt>
                            <dd>{account.classes ?? 0}</dd>
                          </div>
                          <div>
                            <dt>Videos in Vimeo</dt>
                            <dd>
                              {account.recordings ?? 0}
                              {account.waiting ? (
                                <Text component="span" size="xs" color="orange" ml={6}>
                                  {account.waiting} need a batch
                                </Text>
                              ) : null}
                            </dd>
                          </div>
                          <div className={styles.factWide}>
                            <dt>Latest recording</dt>
                            <dd>{account.lastRecording ? `${date(account.lastRecording)} IST` : 'None yet'}</dd>
                          </div>
                        </dl>
                        <Group spacing={8} className={styles.cardActions}>
                          {account.method === 'keys' ? (
                            <Button
                              size="xs"
                              variant={account.status === 'CONNECTED' ? 'default' : 'filled'}
                              leftIcon={<IconKey size={14} />}
                              disabled={busy || !keysReady}
                              onClick={() => openKeys(account)}
                            >
                              {account.status === 'CONNECTED' ? 'Update keys' : 'Reconnect'}
                            </Button>
                          ) : (
                            account.status !== 'CONNECTED' && (
                              <Button size="xs" onClick={connect} disabled={busy}>
                                Reconnect
                              </Button>
                            )
                          )}
                          {account.status === 'CONNECTED' && (
                            <Button
                              size="xs"
                              variant="default"
                              leftIcon={<IconPlayerPause size={14} />}
                              disabled={busy}
                              onClick={() => setConfirm({ account, action: 'deactivate' })}
                            >
                              Pause
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="subtle"
                            color="red"
                            leftIcon={<IconTrash size={14} />}
                            disabled={busy}
                            onClick={() => setConfirm({ account, action: 'remove' })}
                          >
                            Remove
                          </Button>
                        </Group>
                      </article>
                    );
                  })}
                  {keysReady && (
                    <button type="button" className={styles.addTile} onClick={() => openKeys(null)}>
                      <span aria-hidden="true">
                        <IconPlus size={22} />
                      </span>
                      <b>Add another account</b>
                      <small>Another Zoom account that hosts classes</small>
                    </button>
                  )}
                </div>
              )}
            </section>
          </Tabs.Panel>
          <Tabs.Panel value="classes">
            <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="zoom-classes-title">
              <div className={ui.cardHead}>
                <div>
                  <h2 id="zoom-classes-title" className={ui.cardTitle}>
                    Training classes
                  </h2>
                  <p className={ui.cardSub}>Your latest 100 classes · All times in IST</p>
                </div>
                {addButton}
              </div>
              {sessions.length === 0 ? (
                <EmptyState
                  icon={IconCalendarEvent}
                  title="Your classes will appear here"
                  description={
                    connected.length
                      ? 'Add an existing Zoom meeting, then choose its training batch and trainer.'
                      : 'Connect a Zoom account first, then add classes for your training batches.'
                  }
                  action={
                    !connected.length ? (
                      <Button variant="default" onClick={() => setTab('accounts')}>
                        Go to accounts
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className={ui.tableWrap}>
                  <Table verticalSpacing="md" highlightOnHover sx={{ minWidth: 660 }}>
                    <thead>
                      <tr>
                        <th>Class</th>
                        <th>Training batch</th>
                        <th>Scheduled start</th>
                        <th>Activity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((session) => (
                        <tr key={session.id}>
                          <td>
                            <div className={ui.cellTitle}>{session.title}</div>
                            <div className={ui.cellSub}>Meeting {session.meetingId}</div>
                          </td>
                          <td>{session.batch}</td>
                          <td>{date(session.scheduledStart)}</td>
                          <td>
                            <span
                              className={ui.pill}
                              data-tone={session.meetingUuid ? 'green' : undefined}
                            >
                              {session.meetingUuid ? 'Linked' : 'Awaiting meeting'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </section>
          </Tabs.Panel>
          <Tabs.Panel value="activity">
            <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="zoom-activity-title">
              <div className={ui.cardHead}>
                <div>
                  <h2 id="zoom-activity-title" className={ui.cardTitle}>
                    Meeting activity
                  </h2>
                  <p className={ui.cardSub}>
                    The latest 100 updates from Zoom. Review an update to link it to a class.
                  </p>
                </div>
              </div>
              {events.length === 0 ? (
                <EmptyState
                  icon={IconClock}
                  title="No meeting activity yet"
                  description="Updates will appear here after your connected Zoom meetings finish or recordings become available."
                />
              ) : (
                <Stack spacing={10}>
                  {events.map((event) => {
                    const account = accounts.find(
                      (item) => item.zoomAccountId === event.zoomAccountId
                    );
                    const linked = sessions.find(
                      (item) =>
                        item.accountId === account?.id &&
                        item.meetingUuid === event.meetingUuid &&
                        !!event.meetingUuid
                    );
                    return (
                      <div key={event.id} className={styles.row}>
                        <Box>
                          <Text weight={700}>{eventLabel[event.event] || 'Zoom update'}</Text>
                          <Text size="sm" color="dimmed">
                            {account?.label || 'Unconnected account'} · {date(event.occurredAt)} IST
                          </Text>
                          {linked && (
                            <Text size="sm" color="green">
                              {linked.title}
                            </Text>
                          )}
                        </Box>
                        {event.meetingUuid &&
                          (linked ? (
                            <span className={ui.pill} data-tone="green">
                              Linked
                            </span>
                          ) : (
                            <Button
                              variant="default"
                              size="xs"
                              onClick={() => {
                                setReviewEvent(event);
                                setMatchId(null);
                                setError('');
                              }}
                            >
                              Review
                            </Button>
                          ))}
                      </div>
                    );
                  })}
                </Stack>
              )}
            </section>
          </Tabs.Panel>
        </Tabs>
        <p className={styles.footnote}>
          Cloud recordings are copied to Vimeo and shared with the matching batch. Trainers mark
          attendance from their dashboard.
        </p>
        <ZoomKeysDialog
          opened={keysOpen}
          existing={keysFor}
          onClose={() => setKeysOpen(false)}
          onConnected={() => {
            setKeysOpen(false);
            setTab('accounts');
            setMessage(keysFor ? 'Zoom keys updated.' : 'Zoom account connected.');
            void router.replace(router.asPath);
          }}
        />
      </Stack>
      <Modal
        opened={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Zoom connection settings"
        size={640}
      >
        <Stack spacing="md">
          {[
            {
              label: 'Add accounts with app keys',
              ready: keysReady,
              state: keysReady ? 'Ready' : 'Not switched on',
              description: keysReady
                ? 'Paste a Zoom account’s Server-to-Server app keys. No password is shared.'
                : 'This server is missing ZOOM_TOKEN_ENCRYPTION_KEY, so keys can’t be stored yet.',
            },
            {
              label: 'Recordings to Vimeo',
              ready: connected.length > 0,
              state: connected.length ? 'Automatic' : 'Waiting for an account',
              description:
                'New cloud recordings are found, copied to Vimeo and shared with their batch automatically.',
            },
            {
              label: 'Zoom sign-in (optional)',
              ready: configured,
              state: configured ? 'Available' : 'Not used',
              description: 'An alternative to app keys. Not needed for recordings.',
            },
            {
              label: 'Instant meeting updates (optional)',
              ready: webhookConfigured,
              state: webhookConfigured ? 'On' : 'Not used',
              description: 'Zoom notifies the LMS the moment a class ends. Without it, the LMS checks on a schedule.',
            },
          ].map((item) => (
            <div key={item.label} className={styles.row}>
              <Box sx={{ flex: 1 }}>
                <Text weight={700}>{item.label}</Text>
                <Text size={13.5} color="dimmed" mt={2}>
                  {item.description}
                </Text>
              </Box>
              <span className={ui.pill} data-tone={item.ready ? 'green' : undefined}>
                {item.state}
              </span>
            </div>
          ))}
          <Group position="right">
            <Button variant="default" onClick={() => setSetupOpen(false)}>
              Close
            </Button>
            {keysReady && (
              <Button
                leftIcon={<IconPlus size={16} />}
                onClick={() => {
                  setSetupOpen(false);
                  openKeys(null);
                }}
              >
                Add Zoom account
              </Button>
            )}
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={!!confirm}
        onClose={() => !busy && setConfirm(null)}
        title={confirm?.action === 'remove' ? 'Remove this Zoom account?' : 'Pause this Zoom account?'}
        size={520}
      >
        <Stack spacing="md">
          {errorNotice}
          <Text size="sm">
            <b>{confirm?.account.label}</b>{' '}
            {confirm?.action === 'remove'
              ? 'will be removed from the LMS and its keys erased. Videos already in Vimeo, past classes and attendance stay. You can add it again any time.'
              : 'will stop being checked for new recordings and its keys are erased. You can reconnect it later with its keys.'}
          </Text>
          <Group position="right">
            <Button variant="default" disabled={busy} onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={busy}
              onClick={() =>
                run(async () => {
                  const { data } = await http.patch('/api/zoom/accounts', {
                    id: confirm?.account.id,
                    action: confirm?.action,
                  });
                  setConfirm(null);
                  setMessage(data?.message || 'Done.');
                  await router.replace(router.asPath);
                })
              }
            >
              {confirm?.action === 'remove' ? 'Remove account' : 'Pause account'}
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={classOpen}
        onClose={() => !busy && setClassOpen(false)}
        closeOnClickOutside={!busy}
        closeOnEscape={!busy}
        title="Add Zoom class"
        size="lg"
      >
        <Stack spacing="md">
          {errorNotice}
          <Text size="sm" color="dimmed">
            Find your Zoom meeting, then assign its training batch and trainer.
          </Text>
          <Select
            required
            label="Zoom account"
            placeholder="Choose an account"
            data={connected.map((account) => ({ value: account.id, label: account.label }))}
            value={accountId}
            onChange={(value) => {
              setAccountId(value);
              setMeeting(null);
              setOccurrenceId(null);
            }}
            disabled={busy}
          />
          <Group align="end" noWrap>
            <TextInput
              required
              label="Meeting ID"
              placeholder="e.g. 123 456 7890"
              value={meetingId}
              onChange={(e) => {
                setMeetingId(e.currentTarget.value.replace(/\s/g, ''));
                setMeeting(null);
                setOccurrenceId(null);
              }}
              disabled={busy}
              sx={{ flex: 1 }}
            />
            <Button
              variant="default"
              loading={busy}
              disabled={!accountId || !meetingId}
              onClick={readMeeting}
            >
              Find meeting
            </Button>
          </Group>
          {meeting && (
            <>
              <Group spacing={7}>
                <IconCircleCheck size={17} color="#0e9f6e" />
                <Text size="sm" color="green">
                  Meeting found
                </Text>
              </Group>
              <Divider />
              <TextInput
                required
                label="Class title"
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                disabled={busy}
              />
              <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
                <Select
                  required
                  label="Training batch"
                  placeholder="Choose a batch"
                  searchable
                  data={batches}
                  value={batchId}
                  onChange={setBatchId}
                  disabled={busy}
                />
                <Select
                  required
                  label="Trainer"
                  placeholder="Choose a trainer"
                  searchable
                  data={trainers}
                  value={trainerId}
                  onChange={setTrainerId}
                  disabled={busy}
                />
              </SimpleGrid>
              <Text size="xs" color="dimmed">
                Choose a trainer already assigned to this batch or training program.
              </Text>
              {meeting.type === 8 && (
                <Select
                  required
                  label="Class occurrence"
                  placeholder="Choose a scheduled meeting"
                  data={(meeting.occurrences || [])
                    .filter((item) => item.status === 'available')
                    .map((item) => ({
                      value: item.occurrence_id,
                      label: `${date(item.start_time)} IST`,
                    }))}
                  value={occurrenceId}
                  onChange={(id) => {
                    setOccurrenceId(id);
                    const item = meeting.occurrences?.find((entry) => entry.occurrence_id === id);
                    if (item) {
                      setStart(localStart(item.start_time));
                      setDuration(item.duration);
                    }
                  }}
                  disabled={busy}
                />
              )}
              <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
                <TextInput
                  required
                  type="datetime-local"
                  step={1}
                  label="Date & time (IST)"
                  value={start}
                  onChange={(e) => setStart(e.currentTarget.value)}
                  disabled={busy || meeting.type === 8}
                />
                <NumberInput
                  required
                  label="Duration (minutes)"
                  min={1}
                  max={1440}
                  value={duration}
                  onChange={setDuration}
                  disabled={busy}
                />
              </SimpleGrid>
            </>
          )}
          <Divider />
          <Group position="right">
            <Button variant="default" disabled={busy} onClick={() => setClassOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              disabled={
                !meeting ||
                !accountId ||
                !batchId ||
                !trainerId ||
                !title ||
                !start ||
                !duration ||
                (meeting.type === 8 && !occurrenceId)
              }
              onClick={saveClass}
            >
              Add class
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={!!reviewEvent}
        onClose={() => !busy && setReviewEvent(null)}
        closeOnClickOutside={!busy}
        title="Link meeting activity"
        size="lg"
      >
        <Stack>
          {errorNotice}
          <Text size="sm">
            Choose the class that belongs to this meeting. Recording uploads are not started by this
            action.
          </Text>
          {reviewEvent && (
            <div className={ui.tile}>
              <Text weight={700}>{reviewAccount?.label || 'Unconnected account'}</Text>
              <Text size="sm">
                Meeting {reviewEvent.meetingId} · {date(reviewEvent.occurredAt)} IST
              </Text>
              <details>
                <summary
                  style={{
                    fontSize: 13,
                    color: 'var(--ui-muted)',
                    cursor: 'pointer',
                    marginTop: 8,
                  }}
                >
                  Meeting identifier
                </summary>
                <Text size="xs" sx={{ overflowWrap: 'anywhere' }}>
                  {reviewEvent.meetingUuid}
                </Text>
              </details>
            </div>
          )}
          <Select
            label="Training class"
            placeholder="Choose a matching class"
            data={reviewOptions}
            value={matchId}
            onChange={setMatchId}
            searchable
            disabled={busy}
          />
          {reviewOptions.length === 0 && (
            <Text size="sm" color="dimmed">
              No matching class found in the latest classes. Add the class for this account and
              meeting first.
            </Text>
          )}
          <Group position="right">
            <Button variant="default" onClick={() => setReviewEvent(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              leftIcon={<IconLink size={16} />}
              loading={busy}
              disabled={!matchId}
              onClick={() =>
                run(async () => {
                  await http.post('/api/zoom/match-event', {
                    eventId: reviewEvent?.id,
                    sessionId: matchId,
                  });
                  setReviewEvent(null);
                  setMessage('Meeting activity linked to the class.');
                  await router.replace('/admin/zoom');
                })
              }
            >
              Link to class
            </Button>
          </Group>
        </Stack>
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: await backendForPage<Props>(context, '/api/lms/zoom/overview') };
  },
});
