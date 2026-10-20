import { Select } from '@mantine/core';
import { StatusBadge } from '../ui/Patterns';
import type { UserStatus } from '../../types/backend';

export const USER_STATUSES: UserStatus[] = ['Active', 'Inactive', 'Completed', 'Blocked'];
export const STATUS_HELP =
  'Blocked: identity block or expired access with no current enrollment. Manual holds are Inactive. Trainees are Active with current enrollment; Completed uses existing course-completion records. Trainers use their profile status.';

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return <StatusBadge status={status} />;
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
