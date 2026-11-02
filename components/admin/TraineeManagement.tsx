import { useEffect, useState } from 'react';
import { confirmAction } from '../../lib/confirm-action';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import TraineeProfileFields, { emptyProfile, type TraineeProfile } from './TraineeProfileFields';
import AssignmentWarnings from './AssignmentWarnings';
import UserActivity from './UserActivity';
import WelcomeCard from '../ui/WelcomeCard';
import { DataTable, StatusBadge } from '../ui/Patterns';
import { initials } from './PersonAvatar';
import { formatDay } from './format-date';
import styles from './People.module.css';
import { DIALOG_WIDTH, confirmDanger, dialogClassNames, fieldsClass } from './admin-dialog';
import { ChevronDown } from 'lucide-react';
import LoadingSkeleton from '../ui/LoadingSkeleton';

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
const dateLabel = (value: string | null) => (value ? formatDay(value) : 'No expiry set');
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
  onDirtyChange,
}: {
  data: TraineeManagementData;
  refresh: () => Promise<unknown>;
  onDirtyChange?: (dirty: boolean) => void;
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
  // Unsaved edits in any of the forms below (the page warns before leaving).
  const dirty =
    !pending &&
    (JSON.stringify(profile) !== JSON.stringify(data.profile || { ...emptyProfile }) ||
      Boolean(course) ||
      Boolean(holdReason.trim()) ||
      Boolean(action && reason.trim()));
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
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
    <Stack spacing={24} className={fieldsClass}>
      <WelcomeCard aria-label="Trainee">
        <div className={styles.welcomeRow}>
          <span className={styles.welcomeAvatar} aria-hidden="true">
            {initials(data.user.name)}
          </span>
          <div>
            <h2>{data.user.name}</h2>
            <p>
              {data.user.email}
              <span className={styles.welcomePill}>
                {data.user.traineeId || 'ID assigned on save'}
              </span>
            </p>
            <p className={styles.welcomeNote}>
              Access dates use UTC. Expiry is exclusive: access stops at 00:00 UTC on the displayed
              expiry date.
            </p>
          </div>
        </div>
      </WelcomeCard>
      {data.user.blocked && (
        <Alert color="red">
          This identity is blocked. Renewing a course does not remove an identity block. Use the
          trainee directory to unblock it after review.
        </Alert>
      )}
      {data.manualHold && <Alert color="orange">Access is on manual hold: {data.holdReason}</Alert>}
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
      <form
        className={styles.card}
        onSubmit={(e) => {
          e.preventDefault();
          void mutate('/profile', 'PUT', { profile });
        }}
      >
        <h2 className={styles.cardTitle} style={{ marginBottom: 18 }}>
          Trainee profile
        </h2>
        {!data.profile && (
          <Text size="sm" color="orange" mb="md">
            Complete the required profile details. Existing trainee IDs are preserved.
          </Text>
        )}
        <TraineeProfileFields value={profile} onChange={setProfile} hideLegend />
        <div className={styles.formActions}>
          <Button type="submit" loading={pending}>
            Save profile
          </Button>
        </div>
      </form>
      <form
        className={styles.card}
        onSubmit={(e) => {
          e.preventDefault();
          void mutate('/enrollments', 'POST', {
            trainingProgramId: Number(course),
            trainingBatchId: batch ? Number(batch) : null,
            enrolledOn,
          });
        }}
      >
        <h2 className={styles.cardTitle}>Assign a course</h2>
        <p className={styles.cardSub} style={{ marginBottom: 18 }}>
          New enrollments receive six calendar months of access. Each batch belongs to one course.
        </p>
        <div className={styles.formGrid}>
          <Select
            required
            searchable
            label="Course"
            placeholder="Choose a course"
            rightSection={<ChevronDown size={16} aria-hidden />}
            styles={{ rightSection: { pointerEvents: 'none', color: 'var(--ui-muted)' } }}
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
        </div>
        {batch && (
          <div style={{ marginTop: 18 }}>
            <AssignmentWarnings
              preview={{ userId, role: 'trainee', trainingBatchIds: [Number(batch)] }}
            />
          </div>
        )}
        <div className={styles.formActions}>
          <Button type="submit" disabled={!course} loading={pending}>
            Enroll trainee
          </Button>
        </div>
      </form>
      <section className={styles.card}>
        <h2 className={styles.cardTitle} style={{ marginBottom: 14 }}>
          Course access &amp; renewals
        </h2>
        <DataTable label="Enrollment access and renewals" verticalSpacing="md">
          <thead>
            <tr>
              <th>Course / Batch</th>
              <th>Enrolled (UTC)</th>
              <th>Expiry (UTC)</th>
              <th>Access</th>
              <th>Progress</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.enrollments.map((enrollment) => (
              <tr key={enrollment.id}>
                <td>
                  <div className={styles.cellTitle}>{enrollment.title}</div>
                  <div className={styles.cellSub}>
                    {enrollment.batchName || 'No batch assigned'}
                  </div>
                </td>
                <td>{dateLabel(enrollment.enrolledAt)}</td>
                <td>{dateLabel(enrollment.expiresAt)}</td>
                <td>
                  {data.user.blocked ? (
                    <StatusBadge status="Blocked" />
                  ) : data.manualHold ? (
                    <Badge color="orange">On hold</Badge>
                  ) : enrollment.accessStatus === 'Expired' ? (
                    <Badge color="red">Expired</Badge>
                  ) : (
                    <StatusBadge status={enrollment.accessStatus} />
                  )}
                </td>
                <td>{enrollment.progressPct}%</td>
                <td>
                  <Group spacing="xs" noWrap position="right">
                    <Button
                      size="sm"
                      variant="default"
                      className={styles.btnSm}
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
                      size="sm"
                      variant="default"
                      className={styles.btnSm}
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
        </DataTable>
      </section>
      <section className={styles.card} aria-label="Manual access hold">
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
          <Stack spacing="md">
            <div>
              <h2 className={styles.cardTitle}>Manual access hold</h2>
              <p className={styles.cardSub}>
                Use after reviewing a missed payment or another access issue. No automatic payment
                blocking is enabled. Removing a hold does not renew expired courses.
              </p>
            </div>
            <Textarea
              required
              minLength={3}
              maxLength={500}
              label="Reason for access change"
              value={holdReason}
              onChange={(e) => setHoldReason(e.currentTarget.value)}
              autosize
              minRows={3}
            />
            <Group position="right">
              <Button
                type="submit"
                color={data.manualHold ? 'teal' : 'red'}
                className={data.manualHold ? undefined : confirmDanger}
                loading={pending}
              >
                {data.manualHold ? 'Remove hold' : 'Place on hold'}
              </Button>
            </Group>
          </Stack>
        </form>
      </section>
      <div className={styles.activityCard}>
        <UserActivity userId={userId} />
      </div>
      <Modal
        opened={!!action}
        onClose={() => {
          if (!pending) setAction(null);
        }}
        title={action?.kind === 'renew' ? 'Renew course access' : 'Change batch'}
        centered
        size={DIALOG_WIDTH}
        classNames={dialogClassNames}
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
                minRows={3}
                autosize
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
              <Group position="right" spacing={10} mt={16}>
                <Button variant="default" disabled={pending} onClick={() => setAction(null)}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending}>
                  Confirm {action.kind === 'renew' ? 'renewal' : 'batch change'}
                </Button>
              </Group>
            </Stack>
          </form>
        )}
      </Modal>
    </Stack>
  );
}

export default function TraineeManagement({
  email,
  onDirtyChange,
}: {
  email: string;
  /** Called with whether any of the forms has unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const client = useQueryClient();
  const query = useQuery<TraineeManagementData>({
    queryKey: ['trainee-management', email],
    retry: false,
    queryFn: ({ signal }) =>
      request(`?${new URLSearchParams({ email })}`, 'GET', undefined, signal),
  });
  if (query.isLoading) return <LoadingSkeleton label="Loading trainee" detail />;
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
      onDirtyChange={onDirtyChange}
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
