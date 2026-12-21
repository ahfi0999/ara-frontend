import { useQuery } from '@tanstack/react-query';
import { Group, Text } from '@mantine/core';
import http from '../../lib/http-client';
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
      try {
        const { data } = await http.post('/api/batches/attendance/trainee', { email }, { signal });
        return data;
      } catch {
        throw new Error('Attendance could not load right now.');
      }
    },
    retry: false,
  });
  if (query.isLoading) return <LoadingState label="Loading attendance" rows={2} />;
  if (query.isError)
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!query.data?.matched)
    return (
      <Text size="sm" color="dimmed">
        No LMS account matches this email.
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
        Classes marked by trainers in the LMS. Percentage counts present and late; excused and
        unmarked classes are left out.
      </Text>
    </>
  );
}
