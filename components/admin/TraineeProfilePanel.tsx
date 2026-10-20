import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Badge, Button, Group, Paper, Progress, Stack, Text, Title } from '@mantine/core';
import TraineeManagement, { TraineeManagementData } from './TraineeManagement';
import TraineeAttendance from './TraineeAttendance';
import UserActivity from './UserActivity';
import { ErrorState, LoadingState } from '../ui/Patterns';

export default function TraineeProfilePanel({ email }: { email: string }) {
  const [managing, setManaging] = useState(false);
  const query = useQuery<TraineeManagementData>({
    queryKey: ['trainee-management', email],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `/api/admin/trainee-management?${new URLSearchParams({ email })}`,
        { signal, cache: 'no-store' }
      );
      if (!response.ok) throw new Error('Trainee profile could not load.');
      return response.json();
    },
  });
  if (query.isLoading) return <LoadingState label="Loading trainee profile" />;
  if (query.isError || !query.data)
    return <ErrorState message="Profile unavailable." onRetry={() => void query.refetch()} />;
  const data = query.data;
  if (managing)
    return (
      <Stack>
        <Button variant="subtle" onClick={() => setManaging(false)}>
          Back to profile overview
        </Button>
        <TraineeManagement email={email} />
      </Stack>
    );
  return (
    <Stack>
      <Group position="apart">
        <div>
          <Title order={3}>{data.user.name}</Title>
          <Text color="dimmed">{data.user.email}</Text>
          <Badge mt="xs">{data.user.traineeId || 'ID not assigned'}</Badge>
        </div>
        <Button onClick={() => setManaging(true)}>Manage profile &amp; assignments</Button>
      </Group>
      {data.user.blocked && <Alert color="red">Account is blocked.</Alert>}
      {data.manualHold && <Alert color="orange">Access is on hold: {data.holdReason}</Alert>}
      {data.profile && (
        <Paper p="md" withBorder radius="md">
          <Text weight={600} mb="xs">
            Personal details
          </Text>
          <Text size="sm">Date of birth: {data.profile.dateOfBirth}</Text>
          <Text size="sm">
            Gender: {data.profile.gender} · Nationality: {data.profile.nationality} · Country:{' '}
            {data.profile.country}
          </Text>
        </Paper>
      )}
      <Title order={4}>Enrolled courses &amp; progress</Title>
      {data.enrollments.length ? (
        data.enrollments.map((enrollment) => (
          <Paper key={enrollment.id} p="md" radius="md" withBorder>
            <Group position="apart">
              <Text weight={600}>{enrollment.title}</Text>
              <Badge>{enrollment.accessStatus}</Badge>
            </Group>
            <Text size="sm" color="dimmed">
              {enrollment.batchName || 'No batch assigned'}
            </Text>
            <Text size="xs" mt="xs">
              Progress: {enrollment.progressPct ?? 0}%
            </Text>
            <Progress
              value={enrollment.progressPct ?? 0}
              aria-label={`${enrollment.title} progress`}
            />
            <Text size="xs" color="dimmed" mt="xs">
              Access expires: {enrollment.expiresAt?.slice(0, 10) || 'No expiry'}
            </Text>
          </Paper>
        ))
      ) : (
        <Text color="dimmed">No course enrollments yet.</Text>
      )}
      <Paper p="md" withBorder radius="md">
        <Title order={4} mb="sm">
          Attendance
        </Title>
        <TraineeAttendance email={email} />
      </Paper>
      <Paper p="md" withBorder radius="md">
        <Title order={4} mb="sm">
          Certificates
        </Title>
        {data.certificates?.length ? (
          <Stack spacing="sm">
            {data.certificates.map((certificate) => (
              <div key={certificate.id}>
                <Text size="sm" weight={600}>
                  {certificate.title} {certificate.revokedAt && <Badge color="red">Revoked</Badge>}
                </Text>
                <Text size="xs" color="dimmed">
                  {certificate.serial} · Issued {certificate.issuedAt.slice(0, 10)}
                </Text>
              </div>
            ))}
          </Stack>
        ) : (
          <Text size="sm" color="dimmed">
            No certificates issued.
          </Text>
        )}
      </Paper>
      <UserActivity userId={data.user.id} />
    </Stack>
  );
}
