import { Badge, Button, Group } from '@mantine/core';
import type { UserStatus } from '../../types/backend';

export default function DirectoryStatusTabs({
  rows,
  value,
  onChange,
  includeCompleted = false,
}: {
  rows: { status: UserStatus }[];
  value: string;
  onChange: (value: string) => void;
  includeCompleted?: boolean;
}) {
  const statuses = [
    'All',
    'Active',
    'Inactive',
    ...(includeCompleted ? ['Completed'] : []),
    'Blocked',
  ];
  return (
    <Group role="group" aria-label="Directory status" spacing="xs">
      {statuses.map((status) => {
        const key = status === 'All' ? '' : status;
        const count = key ? rows.filter((row) => row.status === key).length : rows.length;
        return (
          <Button
            key={status}
            variant={value === key ? 'filled' : 'light'}
            color={status === 'Inactive' ? 'gray' : status === 'Blocked' ? 'red' : 'blue'}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            rightIcon={
              <Badge variant="white" size="sm">
                {count}
              </Badge>
            }
          >
            {status}
          </Button>
        );
      })}
    </Group>
  );
}
