import { Badge, Select } from '@mantine/core';
import type { UserStatus } from '../../types/backend';

export const USER_STATUSES: UserStatus[] = ['Active', 'Inactive', 'Completed', 'Blocked'];
const colors: Record<UserStatus, string> = {
  Active: 'teal',
  Inactive: 'gray',
  Completed: 'blue',
  Blocked: 'red',
};
export const STATUS_HELP =
  'Blocked: blocked account. Trainees: Active with a current enrollment; Completed when all enrollments are completed; otherwise Inactive. Trainers: Active or Inactive by profile; completion is not tracked.';

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <Badge color={colors[status]} variant="light">
      {status}
    </Badge>
  );
}

export default function UserStatusFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      aria-label="Filter by user status"
      placeholder="All statuses"
      clearable
      data={USER_STATUSES}
      value={value || null}
      onChange={(next) => onChange(next || '')}
      sx={{ width: 180, maxWidth: '100%' }}
    />
  );
}
