import { useQuery } from '@tanstack/react-query';
import { Group, Text } from '@mantine/core';
import { ErrorState, LoadingState } from '../ui/Patterns';
import styles from './People.module.css';

export default function TraineeAttendance({ email }: { email: string }) {
  const query = useQuery<{
    matched: boolean;
    percentage: number | null;
    counts: Record<string, number>;
  }>({
    queryKey: ['trainee-attendance', email],
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `/admin/lead-management/api/lms-attendance?${new URLSearchParams({ email })}`,
        { signal, cache: 'no-store' }
      );
      if (!response.ok)
        throw new Error(
          response.status === 409
            ? 'Multiple CRM learners match this email. Resolve the duplicate identity to view attendance.'
            : 'CRM attendance is unavailable or your account does not have access.'
        );
      return response.json();
    },
    retry: false,
  });
  if (query.isLoading) return <LoadingState label="Loading attendance" rows={2} />;
  if (query.isError)
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!query.data?.matched)
    return (
      <Text size="sm" color="dimmed">
        No matching CRM learner found for this email.
      </Text>
    );
  return (
    <>
      <Text weight={600}>
        {query.data.percentage === null
          ? 'No attendance recorded yet'
          : `${query.data.percentage}% attendance`}
      </Text>
      <Group mt="xs" spacing={8}>
        {['present', 'late', 'absent', 'excused'].map((key) => (
          <span className={styles.tag} key={key}>
            {key}: {query.data.counts[key] ?? 0}
          </span>
        ))}
      </Group>
      <Text size="xs" color="dimmed" mt="xs">
        CRM delivered sessions matched by email. Percentage includes present and late; excludes
        excused and unmarked sessions.
      </Text>
    </>
  );
}
