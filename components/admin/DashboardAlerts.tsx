import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Alert, Badge, Button, Group, Skeleton, Stack, Text } from '@mantine/core';
import { BellRing } from 'lucide-react';
import { metricCount, metricText } from '../ui/MetricCard';
import styles from './DashboardOverview.module.css';

type GroupData = {
  title: string;
  count: number;
  items: { label: string; detail: string; href: string }[];
};
async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Alerts could not load.');
  return response.json();
}
function AlertGroup({ title, count, items }: GroupData) {
  const total = metricCount(count);
  const availableItems = Array.isArray(items) ? items : [];
  return (
    <section className={styles.alertGroup} aria-label={title}>
      <Group position="apart" mb="sm">
        <h3>{title}</h3>
        <Badge
          color={total === null ? 'gray' : total ? 'orange' : 'teal'}
          styles={{
            root: {
              color: total === null ? '#5c687b' : total ? '#7d4c13' : '#126b50',
              backgroundColor: total === null ? '#eef0f5' : total ? '#fff4e0' : '#eaf6f1',
            },
          }}
        >
          {metricText(count)}
        </Badge>
      </Group>
      <Stack spacing="xs">
        {availableItems.map((item, index) => (
          <Link className={styles.alertRow} href={item.href} key={`${item.href}-${index}`}>
            {item.label}
            <small>{item.detail}</small>
          </Link>
        ))}
        {total === 0 && (
          <Text size="sm" color="dimmed">
            Nothing needs attention.
          </Text>
        )}
        {total === null && (
          <Text size="sm" color="dimmed">
            Alert count unavailable.
          </Text>
        )}
        {total !== null && total > availableItems.length && (
          <Text size="xs" color="dimmed">
            Showing {availableItems.length} of {metricText(total)}.
          </Text>
        )}
      </Stack>
    </section>
  );
}
export default function DashboardAlerts() {
  const lms = useQuery({
    queryKey: ['dashboard-alerts'],
    retry: false,
    staleTime: 30000,
    queryFn: ({ signal }) => read<{ groups: GroupData[] }>('/api/admin/dashboard-alerts', signal),
  });
  const crm = useQuery({
    queryKey: ['crm-follow-up-alerts'],
    retry: false,
    staleTime: 30000,
    queryFn: ({ signal }) =>
      read<{ count: number; items: { title: string; dueAt: string; leadNumber: string }[] }>(
        '/admin/lead-management/api/dashboard-alerts',
        signal
      ),
  });
  return (
    <aside className={`${styles.panel} ${styles.alertPanel}`} aria-label="Needs attention">
      <header className={styles.panelHeader}>
        <div>
          <span className={styles.panelEyebrow}>YOUR NEXT PRIORITIES</span>
          <h2>Needs attention</h2>
          <p>Upcoming dates and follow-ups to review. Dates use UTC.</p>
        </div>
        <BellRing size={20} color="#93611d" aria-hidden="true" />
      </header>
      {lms.isLoading ? (
        <Stack role="status" aria-label="Loading LMS alerts" aria-busy="true" mb="md">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} height={78} radius="md" />
          ))}
        </Stack>
      ) : lms.isError ? (
        <Alert color="orange" role="alert">
          LMS alerts unavailable.{' '}
          <Button variant="subtle" size="xs" onClick={() => lms.refetch()}>
            Retry LMS alerts
          </Button>
        </Alert>
      ) : (
        <div>
          {(Array.isArray(lms.data?.groups) ? lms.data.groups : []).map((group) => (
            <AlertGroup key={group.title} {...group} />
          ))}
          {!Array.isArray(lms.data?.groups) && (
            <Text size="sm" color="dimmed">
              LMS alert data unavailable.
            </Text>
          )}
        </div>
      )}
      {crm.isLoading ? (
        <div role="status" aria-label="Loading follow-up alerts" aria-busy="true">
          <Skeleton height={78} radius="md" />
        </div>
      ) : crm.isError ? (
        <Alert color="orange" role="alert">
          CRM follow-up alerts unavailable.{' '}
          <Button variant="subtle" size="xs" onClick={() => crm.refetch()}>
            Retry CRM alerts
          </Button>
        </Alert>
      ) : (
        crm.data && (
          <AlertGroup
            title="Overdue lead follow-ups"
            count={crm.data.count}
            items={(Array.isArray(crm.data.items) ? crm.data.items : []).map((item) => ({
              label: item.title,
              detail: item.dueAt
                ? `Due ${item.dueAt.slice(0, 16).replace('T', ' ')} UTC`
                : 'Due date unavailable',
              href: `/admin/lead-management/records/${encodeURIComponent(item.leadNumber)}`,
            }))}
          />
        )
      )}
    </aside>
  );
}
