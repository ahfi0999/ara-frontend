import { useState } from 'react';
import { confirmAction } from '../../lib/confirm-action';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import TraineeProfileFields, { emptyProfile, type TraineeProfile } from './TraineeProfileFields';
import AssignmentWarnings from './AssignmentWarnings';
import UserActivity from './UserActivity';

type Enrollment = {
  id: number;
  trainingProgramId: number;
  trainingBatchId: number | null;
  title: string;
  batchName: string | null;
  enrolledAt: string;
  expiresAt: string | null;
  progressPct: number;
  accessStatus: string;
};
export type TraineeManagementData = {
  user: { id: string; name: string; email: string; traineeId: string | null; blocked: boolean };
  profile: TraineeProfile | null;
  manualHold: boolean;
  holdReason: string;
  enrollments: Enrollment[];
  courses: { id: number; title: string }[];
  batches: {
    id: number;
    name: string;
    trainingProgramId: number;
    status: string;
    capacity: number;
  }[];
  history: { action: string; detail: Record<string, unknown>; createdAt: string }[];
  certificates?: {
    id: number;
    serial: string;
    title: string;
    issuedAt: string;
    revokedAt: string | null;
  }[];
};
const dateLabel = (value: string | null) => (value ? value.slice(0, 10) : 'No expiry set');
export function renewalDate(value: string | null) {
  const now = new Date();
  const start = value && new Date(value) > now ? new Date(value) : now;
  const target = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 6, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  target.setUTCDate(Math.min(start.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
}
async function request(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  const response = await fetch(`/api/admin/trainee-management${path}`, {
    method,
    signal,
    cache: 'no-store',
    ...(body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to complete this request');
  return data;
}

function ManagementForm({
  data,
  refresh,
}: {
  data: TraineeManagementData;
  refresh: () => Promise<unknown>;
}) {
  const [profile, setProfile] = useState(data.profile || { ...emptyProfile });
  const [course, setCourse] = useState<string | null>(null);
  const [batch, setBatch] = useState<string | null>(null);
  const [enrolledOn, setEnrolledOn] = useState(new Date().toISOString().slice(0, 10));
  const [holdReason, setHoldReason] = useState('');
  const [action, setAction] = useState<{ kind: 'renew' | 'batch'; enrollment: Enrollment } | null>(
    null
  );
  const [expiresOn, setExpiresOn] = useState('');
  const [nextBatch, setNextBatch] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const userId = data.user.id;
  const batchOptions = (id: number) =>
    data.batches
      .filter((b) => b.trainingProgramId === id)
      .map((b) => ({
        value: String(b.id),
        label: `${b.name} · ${b.status === 'RUNNING' ? 'Ongoing' : 'Upcoming'}`,
      }));
  async function mutate(path: string, method: string, body: Record<string, unknown>) {
    setPending(true);
    setError('');
    setMessage('');
    try {
      const result = await request(path, method, { userId, ...body });
      setMessage(result.message);
      setAction(null);
      if (path === '/enrollments') {
        setCourse(null);
        setBatch(null);
      }
      if (path === '/hold') setHoldReason('');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save');
    } finally {
      setPending(false);
    }
  }
  return (
    <Stack spacing="lg">
      <Paper radius="lg" p="lg" withBorder shadow="xs">
        <Group position="apart">
          <Box>
            <Title order={3}>{data.user.name}</Title>
            <Text color="dimmed">{data.user.email}</Text>
          </Box>
          <Badge size="lg">{data.user.traineeId || 'ID assigned on save'}</Badge>
        </Group>
        <Text size="sm" mt="sm">
          Access dates use UTC. Expiry is exclusive: access stops at 00:00 UTC on the displayed
          expiry date.
        </Text>
        {data.user.blocked && (
          <Alert color="red" mt="sm">
            This identity is blocked. Renewing a course does not remove an identity block. Use the
            trainee directory to unblock it after review.
          </Alert>
        )}
        {data.manualHold && (
          <Alert color="orange" mt="sm">
            Access is on manual hold: {data.holdReason}
          </Alert>
        )}
      </Paper>
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {message && (
        <Alert color="teal" role="status">
          {message}
        </Alert>
      )}
      <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'md', cols: 1 }]}>
        <Paper radius="lg" p="lg" withBorder>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void mutate('/profile', 'PUT', { profile });
            }}
          >
            <Stack>
              <Title order={4}>Trainee profile</Title>
              {!data.profile && (
                <Text size="sm" color="orange">
                  Complete the required profile details. Existing trainee IDs are preserved.
                </Text>
              )}
              <TraineeProfileFields value={profile} onChange={setProfile} />
              <Button type="submit" loading={pending}>
                Save profile
              </Button>
            </Stack>
          </form>
        </Paper>
        <Paper radius="lg" p="lg" withBorder>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void mutate('/enrollments', 'POST', {
                trainingProgramId: Number(course),
                trainingBatchId: batch ? Number(batch) : null,
                enrolledOn,
              });
            }}
          >
            <Stack>
              <Title order={4}>Assign a course</Title>
              <Text size="sm" color="dimmed">
                New enrollments receive six calendar months of access. Each batch belongs to one
                course.
              </Text>
              <Select
                required
                searchable
                label="Course"
                placeholder="Choose a course"
                value={course}
                data={data.courses
                  .filter((c) => !data.enrollments.some((e) => e.trainingProgramId === c.id))
                  .map((c) => ({ value: String(c.id), label: c.title }))}
                onChange={(v) => {
                  setCourse(v);
                  setBatch(null);
                }}
              />
              <Select
                clearable
                searchable
                disabled={!course}
                label="Batch (optional)"
                placeholder="No batch"
                value={batch}
                data={batchOptions(Number(course))}
                onChange={setBatch}
              />
              <TextInput
                required
                type="date"
                label="Enrollment date (UTC)"
                max={new Date().toISOString().slice(0, 10)}
                value={enrolledOn}
                onChange={(e) => setEnrolledOn(e.currentTarget.value)}
              />
              {batch && (
                <AssignmentWarnings
                  preview={{ userId, role: 'trainee', trainingBatchIds: [Number(batch)] }}
                />
              )}
              <Button type="submit" disabled={!course} loading={pending}>
                Enroll trainee
              </Button>
            </Stack>
          </form>
        </Paper>
      </SimpleGrid>
      <Paper radius="lg" p="lg" withBorder>
        <Title order={4} mb="md">
          Course access &amp; renewals
        </Title>
        <Box sx={{ overflowX: 'auto' }}>
          <Table verticalSpacing="md">
            <thead>
              <tr>
                <th>Course / Batch</th>
                <th>Enrolled (UTC)</th>
                <th>Expiry (UTC)</th>
                <th>Access</th>
                <th>Progress</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.enrollments.map((enrollment) => (
                <tr key={enrollment.id}>
                  <td>
                    <Text weight={600}>{enrollment.title}</Text>
                    <Text size="xs" color="dimmed">
                      {enrollment.batchName || 'No batch assigned'}
                    </Text>
                  </td>
                  <td>{dateLabel(enrollment.enrolledAt)}</td>
                  <td>{dateLabel(enrollment.expiresAt)}</td>
                  <td>
                    <Badge
                      color={
                        data.user.blocked || enrollment.accessStatus === 'Expired'
                          ? 'red'
                          : data.manualHold
                          ? 'orange'
                          : 'blue'
                      }
                    >
                      {data.user.blocked
                        ? 'Blocked'
                        : data.manualHold
                        ? 'On hold'
                        : enrollment.accessStatus}
                    </Badge>
                  </td>
                  <td>{enrollment.progressPct}%</td>
                  <td>
                    <Group spacing="xs" noWrap>
                      <Button
                        size="xs"
                        variant="light"
                        disabled={
                          pending ||
                          (!enrollment.expiresAt &&
                            ['Active', 'Completed'].includes(enrollment.accessStatus))
                        }
                        onClick={() => {
                          setAction({ kind: 'renew', enrollment });
                          setExpiresOn(renewalDate(enrollment.expiresAt));
                          setReason('');
                        }}
                      >
                        Renew
                      </Button>
                      <Button
                        size="xs"
                        variant="subtle"
                        disabled={pending}
                        onClick={() => {
                          setAction({ kind: 'batch', enrollment });
                          setNextBatch(
                            enrollment.trainingBatchId ? String(enrollment.trainingBatchId) : null
                          );
                          setReason('');
                        }}
                      >
                        Change batch
                      </Button>
                    </Group>
                  </td>
                </tr>
              ))}
              {!data.enrollments.length && (
                <tr>
                  <td colSpan={6}>
                    <Text align="center" color="dimmed">
                      No course enrollments yet.
                    </Text>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Box>
      </Paper>
      <Paper radius="lg" p="lg" withBorder>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await confirmAction(
                `${data.manualHold ? 'Restore' : 'Pause'} course access for ${
                  data.user.email
                }? Enrollment dates and identity blocks will not change.`
              )
            )
              void mutate('/hold', 'PUT', { manualHold: !data.manualHold, reason: holdReason });
          }}
        >
          <Stack>
            <Title order={4}>Manual access hold</Title>
            <Text size="sm" color="dimmed">
              Use after reviewing a missed payment or another access issue. No automatic payment
              blocking is enabled. Removing a hold does not renew expired courses.
            </Text>
            <Textarea
              required
              minLength={3}
              maxLength={500}
              label="Reason for access change"
              value={holdReason}
              onChange={(e) => setHoldReason(e.currentTarget.value)}
            />
            <Group>
              <Button
                type="submit"
                color={data.manualHold ? 'teal' : 'orange'}
                variant="light"
                loading={pending}
              >
                {data.manualHold ? 'Remove hold' : 'Place on hold'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
      <UserActivity userId={userId} />
      <Modal
        opened={!!action}
        onClose={() => {
          if (!pending) setAction(null);
        }}
        title={action?.kind === 'renew' ? 'Renew course access' : 'Change batch'}
        centered
      >
        {action && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void mutate(
                `/enrollments/${action.enrollment.id}/${action.kind}`,
                action.kind === 'renew' ? 'POST' : 'PATCH',
                action.kind === 'renew'
                  ? { expiresOn, reason }
                  : { trainingBatchId: nextBatch ? Number(nextBatch) : null, reason }
              );
            }}
          >
            <Stack>
              <Text weight={600}>{action.enrollment.title}</Text>
              {error && (
                <Alert color="red" role="alert">
                  {error}
                </Alert>
              )}
              {action.kind === 'renew' ? (
                <>
                  <Text size="sm">
                    This extends course access only. Holds and identity blocks stay in place.
                  </Text>
                  <TextInput
                    required
                    type="date"
                    label="New expiry date (UTC, exclusive)"
                    value={expiresOn}
                    onChange={(e) => setExpiresOn(e.currentTarget.value)}
                  />
                </>
              ) : (
                <Select
                  clearable
                  searchable
                  label="New batch"
                  placeholder="No batch"
                  data={batchOptions(action.enrollment.trainingProgramId)}
                  value={nextBatch}
                  onChange={setNextBatch}
                />
              )}
              <Textarea
                required
                minLength={3}
                maxLength={500}
                label="Reason"
                value={reason}
                onChange={(e) => setReason(e.currentTarget.value)}
              />
              {action.kind === 'batch' && (
                <AssignmentWarnings
                  preview={{
                    userId,
                    role: 'trainee',
                    trainingBatchIds: nextBatch ? [Number(nextBatch)] : [],
                    replacingEnrollmentId: action.enrollment.id,
                  }}
                />
              )}
              <Button type="submit" loading={pending}>
                Confirm {action.kind === 'renew' ? 'renewal' : 'batch change'}
              </Button>
            </Stack>
          </form>
        )}
      </Modal>
    </Stack>
  );
}

export default function TraineeManagement({ email }: { email: string }) {
  const client = useQueryClient();
  const query = useQuery<TraineeManagementData>({
    queryKey: ['trainee-management', email],
    retry: false,
    queryFn: ({ signal }) =>
      request(`?${new URLSearchParams({ email })}`, 'GET', undefined, signal),
  });
  if (query.isLoading) return <Loader aria-label="Loading trainee" />;
  if (query.isError || !query.data)
    return (
      <Alert color="red" role="alert">
        {query.error?.message || 'Could not load trainee'}{' '}
        <Button variant="subtle" size="xs" onClick={() => query.refetch()}>
          Retry
        </Button>
      </Alert>
    );
  return (
    <ManagementForm
      key={query.data.user.id}
      data={query.data}
      refresh={() =>
        Promise.all(
          [
            'trainee-management',
            'trainee-directory',
            'users-with-roles',
            'admin-global-search',
            'user-activity',
            'dashboard-alerts',
          ].map((key) => client.invalidateQueries({ queryKey: [key] }))
        )
      }
    />
  );
}
