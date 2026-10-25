import { useState } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import {
  IconBrandZoom,
  IconCalendarEvent,
  IconCheck,
  IconChevronRight,
  IconCircleCheck,
  IconClock,
  IconLink,
  IconPlugConnected,
  IconPlus,
  IconSettings,
} from '@tabler/icons-react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import http from '../../lib/http-client';

type Props = {
  configured: boolean;
  webhookConfigured: boolean;
  accounts: { id: string; label: string; zoomAccountId: string; status: string }[];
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
    dateStyle: 'medium',
    timeStyle: 'short',
  });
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
    <Stack align="center" spacing="sm" py={54} px="lg">
      <ThemeIcon size={66} radius={22} color="blue" variant="light" mb={5}>
        <Icon size={30} stroke={1.5} />
      </ThemeIcon>
      <Text size="lg" weight={600} align="center">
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
  const [tab, setTab] = useState<string | null>(contextBatch ? 'classes' : 'accounts');
  const [setupOpen, setSetupOpen] = useState(false);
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
      label: `${session.title} ? ${session.batch} ? ${date(session.scheduledStart)} IST`,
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
  const connectButton = (
    <Button
      color="blue"
      radius="md"
      leftIcon={<IconPlus size={16} />}
      loading={busy}
      onClick={connect}
    >
      {configured ? 'Connect account' : 'Set up Zoom'}
    </Button>
  );
  const addButton = (
    <Tooltip label="Connect a Zoom account first" disabled={connected.length > 0}>
      <span>
        <Button
          color="blue"
          radius="md"
          leftIcon={<IconPlus size={16} />}
          disabled={busy || !connected.length}
          onClick={openClass}
        >
          Add class
        </Button>
      </span>
    </Tooltip>
  );
  const errorNotice = error && (
    <Alert color="red" role="alert" radius="md">
      {error}
    </Alert>
  );
  return (
    <AdminLayout
      title="Zoom"
      subtitle="Your accounts, live classes and meeting activity."
      actionButton={
        <Button
          variant="default"
          radius="md"
          leftIcon={<IconSettings size={16} />}
          onClick={() => setSetupOpen(true)}
        >
          Connection settings
        </Button>
      }
    >
      <Stack spacing="lg">
        {contextBatch && (
          <Button component={Link} href={`/admin/batches?batchId=${contextBatch}`} variant="subtle">
            Back to batch
          </Button>
        )}
        {error && !classOpen && !reviewEvent && errorNotice}
        {message && (
          <Alert color="green" radius="md" withCloseButton onClose={() => setMessage('')}>
            {message}
          </Alert>
        )}
        {router.query.connection === 'success' && (
          <Alert
            color="green"
            radius="md"
            withCloseButton
            onClose={() => router.replace('/admin/zoom')}
          >
            Zoom account connected.
          </Alert>
        )}
        {router.query.connection === 'failed' && (
          <Alert color="red" radius="md">
            We couldn?t connect this account. Check connection settings and try again.
          </Alert>
        )}
        <Paper
          withBorder
          radius="lg"
          p="lg"
          sx={{
            borderColor: '#dbe8f7',
            background: 'linear-gradient(110deg, #f1f7ff 0%, #ffffff 72%)',
          }}
        >
          <Group position="apart" spacing="lg">
            <Group spacing="md" noWrap>
              <ThemeIcon size={52} radius={16} color="blue" sx={{ flexShrink: 0 }}>
                <IconBrandZoom size={29} stroke={1.6} />
              </ThemeIcon>
              <Box>
                <Group spacing="xs">
                  <Text weight={600}>Zoom Meetings</Text>
                  <Badge
                    size="sm"
                    color={configured && webhookConfigured ? 'green' : 'gray'}
                    variant="light"
                  >
                    {configured && webhookConfigured ? 'Ready to connect' : 'Setup pending'}
                  </Badge>
                </Group>
                <Text size="sm" color="dimmed" mt={4}>
                  {connected.length
                    ? `${connected.length} connected account${
                        connected.length === 1 ? '' : 's'
                      } ? Manage classes across your training batches.`
                    : 'Connect your Zoom accounts to bring classes into one place.'}
                </Text>
              </Box>
            </Group>
            <Button
              variant="subtle"
              color="blue"
              rightIcon={<IconChevronRight size={15} />}
              onClick={() => setSetupOpen(true)}
            >
              View setup
            </Button>
          </Group>
        </Paper>
        <Paper withBorder radius="lg" sx={{ overflow: 'hidden', borderColor: '#e4e9f0' }}>
          <Tabs value={tab} onTabChange={setTab} color="blue" keepMounted={false}>
            <Tabs.List px="lg" pt={8}>
              <Tabs.Tab value="accounts" icon={<IconPlugConnected size={17} />}>
                Accounts{' '}
                <Badge size="xs" color="gray" ml={7}>
                  {accounts.length}
                </Badge>
              </Tabs.Tab>
              <Tabs.Tab value="classes" icon={<IconCalendarEvent size={17} />}>
                Classes
              </Tabs.Tab>
              <Tabs.Tab value="activity" icon={<IconClock size={17} />}>
                Activity
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="accounts">
              <Group position="apart" p="lg">
                <Box>
                  <Text weight={600}>Connected accounts</Text>
                  <Text size="xs" color="dimmed" mt={3}>
                    Manage the Zoom accounts your trainers use.
                  </Text>
                </Box>
                {accounts.length > 0 && connectButton}
              </Group>
              {accounts.length === 0 ? (
                <EmptyState
                  icon={IconBrandZoom}
                  title="Connect your first Zoom account"
                  description="Each account can host classes for multiple batches. Add more accounts whenever your team grows."
                  action={connectButton}
                />
              ) : (
                <Stack px="lg" pb="lg" spacing="sm">
                  {accounts.map((account) => (
                    <Paper key={account.id} withBorder radius="md" p="md">
                      <Group position="apart">
                        <Group noWrap>
                          <Avatar color="blue" radius="md">
                            <IconBrandZoom size={22} />
                          </Avatar>
                          <Box>
                            <Text size="sm" weight={600}>
                              {account.label}
                            </Text>
                            <Text size="xs" color="dimmed">
                              {
                                sessions.filter((session) => session.accountId === account.id)
                                  .length
                              }{' '}
                              classes in recent view
                            </Text>
                          </Box>
                        </Group>
                        <Group spacing="sm">
                          <Badge
                            color={
                              account.status === 'CONNECTED'
                                ? 'green'
                                : account.status === 'INACTIVE'
                                ? 'gray'
                                : 'orange'
                            }
                            variant="light"
                          >
                            {statusLabel[account.status] || account.status}
                          </Badge>
                          {account.status === 'RECONNECT_REQUIRED' && (
                            <Button
                              variant="light"
                              size="xs"
                              color="blue"
                              onClick={connect}
                              disabled={busy}
                            >
                              Reconnect
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="subtle"
                            color="gray"
                            disabled={busy || account.status === 'INACTIVE'}
                            onClick={() =>
                              run(async () => {
                                await http.patch('/api/zoom/accounts', {
                                  id: account.id,
                                  action: 'deactivate',
                                });
                                await router.replace('/admin/zoom');
                              })
                            }
                          >
                            Deactivate
                          </Button>
                        </Group>
                      </Group>
                    </Paper>
                  ))}
                </Stack>
              )}
            </Tabs.Panel>
            <Tabs.Panel value="classes">
              <Group position="apart" p="lg">
                <Box>
                  <Text weight={600}>Training classes</Text>
                  <Text size="xs" color="dimmed" mt={3}>
                    Your latest 100 classes ? All times in IST
                  </Text>
                </Box>
                {addButton}
              </Group>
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
                      <Button
                        variant="light"
                        color="blue"
                        radius="md"
                        onClick={() => setTab('accounts')}
                      >
                        Go to accounts
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <Box sx={{ overflowX: 'auto' }} px="lg" pb="lg">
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
                            <Text size="sm" weight={500}>
                              {session.title}
                            </Text>
                            <Text size="xs" color="dimmed">
                              Meeting {session.meetingId}
                            </Text>
                          </td>
                          <td>{session.batch}</td>
                          <td>
                            <Text size="sm">{date(session.scheduledStart)}</Text>
                          </td>
                          <td>
                            <Badge variant="light" color={session.meetingUuid ? 'green' : 'gray'}>
                              {session.meetingUuid ? 'Linked' : 'Awaiting meeting'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Box>
              )}
            </Tabs.Panel>
            <Tabs.Panel value="activity">
              <Box p="lg">
                <Text weight={600}>Meeting activity</Text>
                <Text size="xs" color="dimmed" mt={3}>
                  The latest 100 updates from Zoom. Review an update to link it to a class.
                </Text>
              </Box>
              {events.length === 0 ? (
                <EmptyState
                  icon={IconClock}
                  title="No meeting activity yet"
                  description="Updates will appear here after your connected Zoom meetings finish or recordings become available."
                />
              ) : (
                <Stack px="lg" pb="lg">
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
                      <Paper key={event.id} p="md" withBorder radius="md">
                        <Group position="apart">
                          <Group noWrap>
                            <ThemeIcon
                              variant="light"
                              color={linked ? 'green' : 'blue'}
                              radius="xl"
                              size={36}
                            >
                              {linked ? <IconCheck size={18} /> : <IconClock size={18} />}
                            </ThemeIcon>
                            <Box>
                              <Text size="sm" weight={500}>
                                {eventLabel[event.event] || 'Zoom update'}
                              </Text>
                              <Text size="xs" color="dimmed">
                                {account?.label || 'Unconnected account'} ? {date(event.occurredAt)}{' '}
                                IST
                              </Text>
                              {linked && (
                                <Text size="xs" color="green">
                                  {linked.title}
                                </Text>
                              )}
                            </Box>
                          </Group>
                          {event.meetingUuid &&
                            (linked ? (
                              <Badge color="green" variant="light">
                                Linked
                              </Badge>
                            ) : (
                              <Button
                                variant="light"
                                color="blue"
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
                        </Group>
                      </Paper>
                    );
                  })}
                </Stack>
              )}
            </Tabs.Panel>
          </Tabs>
          <Divider />
          <Group px="lg" py="sm" spacing={7}>
            <IconClock size={14} color="#8794a7" />
            <Text size="xs" color="dimmed">
              Recording uploads and attendance tracking are not enabled yet.
            </Text>
          </Group>
        </Paper>
      </Stack>
      <Modal
        opened={setupOpen}
        onClose={() => setSetupOpen(false)}
        title={<Text weight={600}>Zoom connection settings</Text>}
        radius="lg"
        centered
        size="md"
      >
        <Stack spacing="lg">
          <Text size="sm" color="dimmed">
            Complete these connections before using Zoom with your training batches.
          </Text>
          {[
            {
              label: 'Zoom account authorization',
              ready: configured,
              description: 'Allows an administrator to connect Zoom accounts.',
            },
            {
              label: 'Meeting updates',
              ready: webhookConfigured,
              description: 'Receives class and recording updates from Zoom.',
            },
          ].map((item) => (
            <Group key={item.label} align="flex-start" noWrap>
              <ThemeIcon
                color={item.ready ? 'green' : 'gray'}
                variant="light"
                radius="xl"
                size={30}
              >
                {item.ready ? <IconCheck size={16} /> : <IconClock size={16} />}
              </ThemeIcon>
              <Box sx={{ flex: 1 }}>
                <Text size="sm" weight={500}>
                  {item.label}
                </Text>
                <Text size="xs" color="dimmed" mt={3}>
                  {item.description}
                </Text>
              </Box>
              <Badge color={item.ready ? 'green' : 'gray'} size="sm">
                {item.ready ? 'Configured' : 'Pending'}
              </Badge>
            </Group>
          ))}
          {(!configured || !webhookConfigured) && (
            <Text size="sm">
              Your system administrator needs to finish the Zoom app configuration. No Zoom account
              has to be shared by password.
            </Text>
          )}
          <Divider />
          <Text size="xs" color="dimmed">
            Reconnect an account by authorizing it again. Deactivating an account keeps its past
            classes.
          </Text>
          <Group position="right">
            <Button variant="default" radius="md" onClick={() => setSetupOpen(false)}>
              Close
            </Button>
            {configured && (
              <Button
                color="blue"
                radius="md"
                loading={busy}
                onClick={() => {
                  setSetupOpen(false);
                  connect();
                }}
              >
                Connect account
              </Button>
            )}
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={classOpen}
        onClose={() => !busy && setClassOpen(false)}
        closeOnClickOutside={!busy}
        closeOnEscape={!busy}
        title={<Text weight={600}>Add Zoom class</Text>}
        radius="lg"
        centered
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
              color="blue"
              variant="light"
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
                <IconCircleCheck size={17} color="#2f9e44" />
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
            <Button
              variant="default"
              radius="md"
              disabled={busy}
              onClick={() => setClassOpen(false)}
            >
              Cancel
            </Button>
            <Button
              color="blue"
              radius="md"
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
        title={<Text weight={600}>Link meeting activity</Text>}
        centered
        radius="lg"
        size="lg"
      >
        <Stack>
          {errorNotice}
          <Text size="sm">
            Choose the class that belongs to this meeting. Recording uploads are not started by this
            action.
          </Text>
          {reviewEvent && (
            <Paper p="md" radius="md" bg="gray.0">
              <Text size="sm" weight={500}>
                {reviewAccount?.label || 'Unconnected account'}
              </Text>
              <Text size="sm">
                Meeting {reviewEvent.meetingId} ? {date(reviewEvent.occurredAt)} IST
              </Text>
              <details>
                <summary
                  style={{ fontSize: 12, color: '#788597', cursor: 'pointer', marginTop: 8 }}
                >
                  Meeting identifier
                </summary>
                <Text size="xs" sx={{ overflowWrap: 'anywhere' }}>
                  {reviewEvent.meetingUuid}
                </Text>
              </details>
            </Paper>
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
              color="blue"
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
