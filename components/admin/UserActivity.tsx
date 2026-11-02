import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Group, Stack, Text } from '@mantine/core';
import { ErrorState, LoadingState } from '../ui/Patterns';
import styles from './People.module.css';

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
    <section className={styles.metric} aria-label="Activity history">
      <div className={styles.activityHead}>
        <h4 className={styles.subhead} style={{ margin: 0 }}>
          Activity history
        </h4>
      </div>
      <p className={styles.muted} style={{ margin: '4px 0 12px', fontSize: 13 }}>
        Recorded changes only. Older actions may not have been logged. Times are UTC.
      </p>
      {query.isLoading ? (
        <LoadingState label="Loading activity" />
      ) : query.isError ? (
        <ErrorState message="Activity unavailable." onRetry={() => void query.refetch()} />
      ) : items.length ? (
        <Stack spacing="md">
          <ul className={styles.activityList}>
            {items.map((item) => (
              <li key={item.id}>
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
                  <Text size="xs">
                    Trainer status: {item.detail.active ? 'Active' : 'Inactive'}
                  </Text>
                )}
                {typeof item.detail.role === 'string' && (
                  <Text size="xs">Account role: {item.detail.role}</Text>
                )}
              </li>
            ))}
          </ul>
          {query.hasNextPage && (
            <Group>
              <Button
                variant="subtle"
                size="sm"
                loading={query.isFetchingNextPage}
                onClick={() => query.fetchNextPage()}
              >
                Load older activity
              </Button>
            </Group>
          )}
        </Stack>
      ) : (
        <p className={styles.muted} style={{ margin: 0, fontSize: 14 }} role="status">
          No recorded activity yet.
        </p>
      )}
    </section>
  );
}
