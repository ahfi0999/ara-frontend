import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { EmptyState, ErrorState, LoadingState } from '../ui/Patterns';

type ActivityPage = {
  items: {
    id: number;
    action: string;
    actorName: string;
    actorId: string;
    createdAt: string;
    detail: Record<string, unknown>;
  }[];
  nextCursor: number | null;
};
export default function UserActivity({ userId }: { userId: string }) {
  const query = useInfiniteQuery<ActivityPage>({
    queryKey: ['user-activity', userId],
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({
        userId,
        ...(pageParam ? { before: String(pageParam) } : {}),
      });
      const response = await fetch(`/api/admin/user-activity?${params}`, {
        signal,
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Activity history could not load.');
      return response.json();
    },
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.items) || [];
  return (
    <Paper p="md" withBorder radius="md" component="section" aria-label="Activity history">
      <Title order={4} mb="sm">
        Activity history
      </Title>
      <Text size="xs" color="dimmed" mb="md">
        Recorded changes only. Older actions may not have been logged. Times are UTC.
      </Text>
      {query.isLoading ? (
        <LoadingState label="Loading activity" />
      ) : query.isError ? (
        <ErrorState message="Activity unavailable." onRetry={() => void query.refetch()} />
      ) : items.length ? (
        <Stack spacing="md">
          {items.map((item) => (
            <div key={item.id}>
              <Text size="sm" weight={600}>
                {item.action}
              </Text>
              <Text size="xs" color="dimmed">
                By {item.actorName} · {item.createdAt.slice(0, 16).replace('T', ' ')} UTC
              </Text>
              {typeof item.detail.reason === 'string' && (
                <Text size="xs">{item.detail.reason}</Text>
              )}
              {typeof item.detail.active === 'boolean' && (
                <Text size="xs">Trainer status: {item.detail.active ? 'Active' : 'Inactive'}</Text>
              )}
              {typeof item.detail.role === 'string' && (
                <Text size="xs">Account role: {item.detail.role}</Text>
              )}
            </div>
          ))}
          {query.hasNextPage && (
            <Group>
              <Button
                variant="subtle"
                loading={query.isFetchingNextPage}
                onClick={() => query.fetchNextPage()}
              >
                Load older activity
              </Button>
            </Group>
          )}
        </Stack>
      ) : (
        <EmptyState title="No recorded activity yet." />
      )}
    </Paper>
  );
}
