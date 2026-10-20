import { Badge, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { UserStatusBadge } from './UserStatusFilter';
import type { UserStatus } from '../../types/backend';

type Assignment = { value: string; label: string };
export type TrainerDirectoryEntry = {
  value: string;
  label: string;
  status: UserStatus;
  email?: string;
  address?: string;
  phone?: string;
  assignedCourses?: Assignment[];
  runningBatches?: Assignment[];
  completedBatches?: Assignment[];
};

export default function TrainerProfileDetails({ trainer }: { trainer: TrainerDirectoryEntry }) {
  return (
    <Stack spacing="lg">
      <Group position="apart">
        <Title order={3}>{trainer.label}</Title>
        <UserStatusBadge status={trainer.status} />
      </Group>
      <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
        {[
          ['Name', trainer.label],
          ['Email ID', trainer.email],
          ['Phone Number', trainer.phone],
          ['Address', trainer.address],
        ].map(([label, value]) => (
          <div key={label}>
            <Text size="xs" color="dimmed">
              {label}
            </Text>
            <Text size="sm" weight={500} sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
              {value || 'Not provided'}
            </Text>
          </div>
        ))}
      </SimpleGrid>
      {[
        { title: 'Assigned courses', items: trainer.assignedCourses },
        { title: 'Currently running batches', items: trainer.runningBatches },
        { title: 'Completed batches', items: trainer.completedBatches },
      ].map(({ title, items }) => (
        <Paper key={title} p="md" withBorder radius="md" component="section" aria-label={title}>
          <Group spacing="xs" mb="sm">
            <Text weight={600}>{title}</Text>
            <Badge>{items?.length ?? 0}</Badge>
          </Group>
          {items === undefined ? (
            <Text size="sm" color="dimmed">
              Details unavailable. Refresh after restarting the backend.
            </Text>
          ) : items.length ? (
            <Stack spacing="xs">
              {items.map((item) => (
                <Text size="sm" key={item.value}>
                  {item.label}
                </Text>
              ))}
            </Stack>
          ) : (
            <Text size="sm" color="dimmed">
              None assigned.
            </Text>
          )}
        </Paper>
      ))}
    </Stack>
  );
}
