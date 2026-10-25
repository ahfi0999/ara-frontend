import type { ReactNode } from 'react';
import { forwardRef } from 'react';
import { Alert, Badge, Button, Skeleton, Stack, Table, Text, TextInput } from '@mantine/core';
import type { TableProps, TextInputProps } from '@mantine/core';
import { IconAlertCircle, IconSearch } from '@tabler/icons-react';

export const SearchField = forwardRef<HTMLInputElement, TextInputProps & { 'aria-label': string }>(
  (props, ref) => (
    <TextInput
      ref={ref}
      type="search"
      icon={<IconSearch size={16} aria-hidden="true" />}
      {...props}
    />
  )
);
SearchField.displayName = 'SearchField';
export function FilterToolbar({
  children,
  label = 'Filters',
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div className="ui-filter-toolbar" role="group" aria-label={label}>
      {children}
    </div>
  );
}
export function DataTable({ label, children, ...props }: TableProps & { label: string }) {
  return (
    // A horizontally scrollable region must be focusable for keyboard scrolling.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="ui-table-region" role="region" aria-label={`${label} table`} tabIndex={0}>
      <Table {...props}>
        <caption>{label}</caption>
        {children}
      </Table>
    </div>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Stack align="center" spacing="sm" py="xl" role="status">
      <Text weight={600} align="center">
        {title}
      </Text>
      {description && (
        <Text size="sm" color="dimmed" align="center">
          {description}
        </Text>
      )}
      {action}
    </Stack>
  );
}
export function LoadingState({
  label = 'Loading content',
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <Stack spacing="sm" role="status" aria-label={label}>
      <Text size="sm" color="dimmed">
        {label}
      </Text>
      <div aria-hidden="true">
        <Stack spacing="sm">
          {Array.from({ length: rows }, (_, index) => (
            <Skeleton key={index} height={48} />
          ))}
        </Stack>
      </div>
    </Stack>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert
      color="red"
      title="Unable to complete this request"
      icon={<IconAlertCircle size={18} />}
      role="alert"
    >
      <Text size="sm">{message}</Text>
      {onRetry && (
        <Button mt="sm" variant="outline" color="red" onClick={onRetry}>
          Retry
        </Button>
      )}
    </Alert>
  );
}
const tones: Record<string, { color: string; background: string }> = {
  active: { color: 'var(--ui-success)', background: '#e9f5ee' },
  published: { color: 'var(--ui-success)', background: '#e9f5ee' },
  sent: { color: 'var(--ui-success)', background: '#e9f5ee' },
  connected: { color: 'var(--ui-success)', background: '#e9f5ee' },
  failed: { color: 'var(--ui-danger)', background: '#fff0f0' },
  running: { color: 'var(--ui-success)', background: '#e9f5ee' },
  blocked: { color: 'var(--ui-danger)', background: '#fff0f0' },
  cancelled: { color: 'var(--ui-danger)', background: '#fff0f0' },
  completed: { color: 'var(--ui-primary)', background: '#eef1fb' },
  upcoming: { color: 'var(--ui-warning)', background: '#fff6e5' },
};
export function StatusBadge({ status }: { status: string }) {
  const tone = tones[status.toLowerCase()] || {
    color: 'var(--ui-muted)',
    background: 'var(--ui-subtle)',
  };
  return <Badge styles={{ root: tone }}>{status}</Badge>;
}
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="ui-form-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}
