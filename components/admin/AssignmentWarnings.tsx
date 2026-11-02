import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Loader, Stack, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';

type Preview = {
  userId: string;
  role: 'trainer' | 'trainee';
  trainingProgramIds?: number[];
  trainingBatchIds: number[];
  replacingEnrollmentId?: number;
};
export default function AssignmentWarnings({ preview }: { preview: Preview }) {
  const [body] = useDebouncedValue(JSON.stringify(preview), 300);
  const pending = body !== JSON.stringify(preview);
  const query = useQuery<{ warnings: string[]; total: number; basis: string }>({
    queryKey: ['assignment-warnings', body],
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/admin/assignment-warnings', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (!response.ok) throw new Error('Could not check assignment dates.');
      return response.json();
    },
    retry: false,
  });
  if (pending || query.isLoading)
    return <Loader size="xs" aria-label="Checking assignment dates" />;
  if (query.isError)
    return (
      <Alert color="orange">
        Date checks unavailable. Confirm the timetable manually.{' '}
        <Button size="xs" variant="subtle" onClick={() => query.refetch()}>
          Retry
        </Button>
      </Alert>
    );
  return (
    <Alert
      color={query.data?.total ? 'orange' : 'blue'}
      title={query.data?.total ? 'Potential scheduling conflicts' : 'Assignment date check'}
    >
      <Stack spacing={4}>
        {query.data?.warnings.map((warning, index) => (
          <Text size="sm" key={index}>
            {warning}
          </Text>
        ))}
        {!query.data?.total && <Text size="sm">No date-range overlaps found.</Text>}
        {(query.data?.total || 0) > 50 && (
          <Text size="sm">Showing the first 50 of {query.data?.total} warnings.</Text>
        )}
        <Text size="xs">{query.data?.basis}</Text>
      </Stack>
    </Alert>
  );
}
