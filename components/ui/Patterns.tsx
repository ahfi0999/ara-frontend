import type { ReactNode } from 'react';
import { forwardRef } from 'react';
import { Alert, Badge, Button, Skeleton, Stack, Table, Text, TextInput } from '@mantine/core';
import type { TableProps, TextInputProps } from '@mantine/core';
import { IconAlertCircle, IconInbox, IconSearch } from '@tabler/icons-react';

export const SearchField = forwardRef<HTMLInputElement, TextInputProps & { 'aria-label': string }>(
  (props, ref) => (
    <TextInput
      ref={ref}
      type="search"
      radius="xl"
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
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optional icon shown in a soft circle above the title. */
  icon?: ReactNode;
}) {
  return (
    <Stack align="center" spacing="sm" py="xl" role="status" className="ui-empty-state">
      <span className="ui-empty-icon" aria-hidden="true">
        {icon ?? <IconInbox size={24} stroke={1.6} />}
      </span>
      <Text weight={700} align="center" size="md">
        {title}
      </Text>
      {description && (
        <Text size="sm" color="dimmed" align="center" maw={420}>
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
  active: { color: '#0e9f6e', background: '#e3f6ee' },
  published: { color: '#0e9f6e', background: '#e3f6ee' },
  sent: { color: '#0e9f6e', background: '#e3f6ee' },
  connected: { color: '#0e9f6e', background: '#e3f6ee' },
  enrolled: { color: '#0e9f6e', background: '#e3f6ee' },
  failed: { color: '#c2132a', background: '#ffe9ec' },
  running: { color: '#0e9f6e', background: '#e3f6ee' },
  ready: { color: '#0e9f6e', background: '#e3f6ee' },
  'vimeo processing': { color: '#b26a00', background: '#fff3dc' },
  'copying to vimeo': { color: '#b26a00', background: '#fff3dc' },
  'waiting to copy': { color: '#b26a00', background: '#fff3dc' },
  'copy failed': { color: '#c2132a', background: '#ffe9ec' },
  'not a class': { color: 'var(--ui-muted)', background: 'var(--ui-subtle)' },
  'deleted in vimeo': { color: '#c2132a', background: '#ffe9ec' },
  blocked: { color: '#c2132a', background: '#ffe9ec' },
  cancelled: { color: '#c2132a', background: '#ffe9ec' },
  dropped: { color: '#c2132a', background: '#ffe9ec' },
  completed: { color: 'var(--ui-primary)', background: '#eef1fb' },
  upcoming: { color: '#b26a00', background: '#fff3dc' },
  inactive: { color: 'var(--ui-muted)', background: 'var(--ui-subtle)' },
};
/** A status pill with a coloured dot, e.g. "● Active". */
export function StatusBadge({ status }: { status: string }) {
  const tone = tones[status.toLowerCase()] || {
    color: 'var(--ui-muted)',
    background: 'var(--ui-subtle)',
  };
  return (
    <Badge
      styles={{ root: { ...tone, textTransform: 'none', fontWeight: 700 } }}
      leftSection={<span className="ui-status-dot" aria-hidden="true" />}
    >
      {status}
    </Badge>
  );
}
/** Small uppercase label above a page title, with the red graduation-cap mark. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="ui-eyebrow">
      {/* Filled graduation cap, as in the design. */}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3 1 9l11 6 9-4.9V17h2V9z" />
        <path d="M5 13.2V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.8l-7 3.8z" />
      </svg>
      {children}
    </span>
  );
}
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="ui-form-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}
