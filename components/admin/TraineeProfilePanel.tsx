import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Badge, Button, Group, Stack, Text } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import TraineeManagement, { TraineeManagementData } from './TraineeManagement';
import TraineeAttendance from './TraineeAttendance';
import UserActivity from './UserActivity';
import PersonAvatar from './PersonAvatar';
import { ErrorState, LoadingState, StatusBadge } from '../ui/Patterns';
import { formatDay } from './format-date';
import styles from './People.module.css';

export default function TraineeProfilePanel({
  email,
  showHead = true,
}: {
  email: string;
  /** False when the dialog title already shows the avatar, name, email and ID. */
  showHead?: boolean;
}) {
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
        <Group>
          <Button
            variant="default"
            size="sm"
            leftIcon={<IconArrowLeft size={16} />}
            onClick={() => setManaging(false)}
          >
            Back to profile overview
          </Button>
        </Group>
        <TraineeManagement email={email} />
      </Stack>
    );
  return (
    <div className={styles.profileBody}>
      {showHead && (
        <div className={styles.profileHead}>
          <PersonAvatar name={data.user.name} size={60} />
          <div>
            <h3>{data.user.name}</h3>
            <p className={styles.profileHeadMeta}>
              {data.user.email}
              <span className={styles.tag}>{data.user.traineeId || 'ID not assigned'}</span>
            </p>
          </div>
        </div>
      )}
      <Group>
        <Button size="sm" className={styles.btnSm} onClick={() => setManaging(true)}>
          Manage profile &amp; assignments
        </Button>
      </Group>
      {data.user.blocked && <Alert color="red">Account is blocked.</Alert>}
      {data.manualHold && <Alert color="orange">Access is on hold: {data.holdReason}</Alert>}
      {data.profile && (
        <section aria-label="Personal details">
          <h4 className={styles.subhead}>Personal details</h4>
          <div className={`${styles.infoGrid} ${styles.infoGrid4}`}>
            {[
              ['Date of birth', formatDay(data.profile.dateOfBirth)],
              ['Gender', data.profile.gender],
              ['Nationality', data.profile.nationality],
              ['Country', data.profile.country],
            ].map(([label, value]) => (
              <div key={label} className={styles.metric}>
                <div className={styles.metricLabel}>{label}</div>
                <div className={styles.metricValue}>{value || 'Not provided'}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <section aria-label="Enrolled courses and progress">
        <h4 className={styles.subhead}>Enrolled courses &amp; progress</h4>
        {data.enrollments.length ? (
          <div className={styles.peopleList} style={{ gap: 10 }}>
            {data.enrollments.map((enrollment) => (
              <div key={enrollment.id} className={`${styles.metric} ${styles.enrollment}`}>
                <strong>{enrollment.title}</strong>
                <StatusBadge status={enrollment.accessStatus} />
                <span className={styles.muted} style={{ fontSize: 13 }}>
                  {enrollment.batchName || 'No batch assigned'} · Access expires:{' '}
                  {enrollment.expiresAt ? formatDay(enrollment.expiresAt) : 'No expiry'}
                </span>
                <span
                  className={styles.progressText}
                  role="progressbar"
                  aria-label={`${enrollment.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={enrollment.progressPct ?? 0}
                >
                  Progress: {enrollment.progressPct ?? 0}%
                </span>
              </div>
            ))}
          </div>
        ) : (
          <Text color="dimmed">No course enrollments yet.</Text>
        )}
      </section>
      <div className={styles.twoCol}>
        <section aria-label="Attendance">
          <h4 className={styles.subhead}>Attendance</h4>
          <TraineeAttendance email={email} />
        </section>
        <section aria-label="Certificates">
          <h4 className={styles.subhead}>Certificates</h4>
          {data.certificates?.length ? (
            <Stack spacing="sm">
              {data.certificates.map((certificate) => (
                <div key={certificate.id}>
                  <Text size="sm" weight={600}>
                    {certificate.title}{' '}
                    {certificate.revokedAt && (
                      <Badge color="red" size="sm">
                        Revoked
                      </Badge>
                    )}
                  </Text>
                  <Text size="xs" color="dimmed">
                    {certificate.serial} · Issued {formatDay(certificate.issuedAt)}
                  </Text>
                </div>
              ))}
            </Stack>
          ) : (
            <Text size="sm" color="dimmed">
              No certificates issued.
            </Text>
          )}
        </section>
      </div>
      <UserActivity userId={data.user.id} />
    </div>
  );
}
