import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Avatar,
  Button,
  Group,
  Pagination,
  Paper,
  Progress,
  Stack,
  SimpleGrid,
  Modal,
  Text,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { confirmAction } from '../../lib/confirm-action';
import Link from 'next/link';
import type { TraineeDirectoryEntry } from '../../types/backend';
import { UserStatusBadge } from './UserStatusFilter';
import DirectoryStatusTabs from './DirectoryStatusTabs';
import TraineeProfilePanel from './TraineeProfilePanel';
import { SearchField, EmptyState, LoadingState, ErrorState } from '../ui/Patterns';

export default function TraineeList({
  initialData,
  initialSearch = '',
  initialStatus = '',
  onStatusChanged,
  searchOpen = true,
  showActions = true,
}: {
  initialData?: TraineeDirectoryEntry[];
  initialSearch?: string;
  initialStatus?: string;
  onStatusChanged?: () => void;
  searchOpen?: boolean;
  showActions?: boolean;
}) {
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  useEffect(() => {
    setSearch(initialSearch);
    setStatus(initialStatus);
    setPage(1);
  }, [initialSearch, initialStatus]);
  const query = useQuery({
    queryKey: ['trainee-directory'],
    initialData,
    staleTime: 15000,
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/admin/trainees', { signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load trainees');
      return (await response.json()) as TraineeDirectoryEntry[];
    },
    retry: false,
  });
  const trainees = query.data || [];
  const term = search.trim().toLowerCase();
  const matching = trainees.filter((row) =>
    [row.name, row.email, row.traineeId, row.id].some((value) =>
      (value || '').toLowerCase().includes(term)
    )
  );
  const filtered = matching.filter((row) => !status || row.status === status);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  const visible = filtered.slice((currentPage - 1) * 10, currentPage * 10);
  async function toggleBlocked(row: TraineeDirectoryEntry) {
    const blocked = !(row.identityBlocked ?? row.status === 'Blocked');
    if (
      !(await confirmAction(
        `${blocked ? 'Block' : 'Unblock'} ${
          row.email
        }? This changes whether the account can sign in.`
      ))
    )
      return;
    setPendingId(row.id);
    setActionError('');
    try {
      const response = await fetch('/api/users/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: row.id, blocked }),
      });
      if (!response.ok) throw new Error('Unable to change account access. Please try again.');
      await Promise.all(
        [
          'trainee-directory',
          'users-with-roles',
          'admin-global-search',
          'user-activity',
          'trainee-management',
          'dashboard-alerts',
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      );
      onStatusChanged?.();
    } catch {
      setActionError('Unable to change account access. Please try again.');
    } finally {
      setPendingId(null);
    }
  }
  return (
    <Paper p="lg" radius="md" withBorder>
      <Stack spacing="md">
        <Group position="apart">
          <Text weight={700}>
            Trainees <Badge variant="light">{filtered.length}</Badge>
          </Text>
          {showActions && (
            <Button
              component={Link}
              href="/admin/trainees/create-user"
              leftIcon={<IconPlus size={16} />}
            >
              Add
            </Button>
          )}
        </Group>
        {searchOpen && (
          <SearchField
            id="trainee-search"
            aria-label="Search trainees"
            placeholder="Search ID, name or email"
            autoFocus={!showActions}
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setPage(1);
            }}
          />
        )}
        {search && !searchOpen && (
          <Text size="sm" color="dimmed">
            Results for “{search}”
          </Text>
        )}
        <Group spacing="sm">
          <DirectoryStatusTabs
            rows={matching}
            includeCompleted
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {(search || status) && (
            <Button
              variant="subtle"
              onClick={() => {
                setSearch('');
                setStatus('');
                setPage(1);
              }}
            >
              Clear
            </Button>
          )}
        </Group>
        {actionError && (
          <Alert color="red" role="alert">
            {actionError}
          </Alert>
        )}
        {query.isError ? (
          <ErrorState message="Unable to load trainees." onRetry={() => void query.refetch()} />
        ) : query.isLoading ? (
          <LoadingState label="Loading trainees" />
        ) : (
          <>
            <SimpleGrid
              cols={3}
              breakpoints={[
                { maxWidth: 'lg', cols: 2 },
                { maxWidth: 'sm', cols: 1 },
              ]}
            >
              {visible.map((row) => (
                <Paper key={row.id} p="md" radius="md" withBorder>
                  <Stack spacing="sm">
                    <Group position="apart">
                      <Avatar radius="xl" color="blue">
                        {row.name.slice(0, 1).toUpperCase()}
                      </Avatar>
                      <UserStatusBadge status={row.status} />
                    </Group>
                    <div>
                      <Text weight={600}>{row.name}</Text>
                      <Text size="xs" color="dimmed" sx={{ overflowWrap: 'anywhere' }}>
                        {row.email}
                      </Text>
                      <Text size="xs" color="dimmed">
                        {row.traineeId || 'ID not assigned'}
                      </Text>
                    </div>
                    <Group position="apart">
                      <Text size="xs">{row.enrolled} courses</Text>
                      <Text size="xs">{row.trainingCertificates} certificates</Text>
                    </Group>
                    <div>
                      <Text size="xs">Progress: {row.progressPct ?? 0}%</Text>
                      <Progress
                        value={row.progressPct ?? 0}
                        size="xs"
                        aria-label={`${row.name} progress`}
                      />
                    </div>
                    <Button
                      variant="light"
                      onClick={() => setSelectedEmail(row.email)}
                      aria-label={`View profile for ${row.name}`}
                    >
                      View profile
                    </Button>
                    <Group position="apart" spacing="xs">
                      <Button
                        component={Link}
                        href={`/admin/trainees/manage-user?${new URLSearchParams({
                          email: row.email,
                        })}`}
                        size="xs"
                        variant="light"
                      >
                        Manage
                      </Button>
                      <Button
                        size="xs"
                        variant="subtle"
                        color={row.identityBlocked ?? row.status === 'Blocked' ? 'blue' : 'red'}
                        loading={pendingId === row.id}
                        disabled={pendingId !== null}
                        onClick={() => toggleBlocked(row)}
                      >
                        {row.identityBlocked ?? row.status === 'Blocked' ? 'Unblock' : 'Block'}
                      </Button>
                    </Group>
                  </Stack>
                </Paper>
              ))}
            </SimpleGrid>
            {visible.length === 0 && (
              <EmptyState
                title="No trainees match these filters."
                description="Try another name or clear the status filter."
              />
            )}
            <Group position="apart">
              <Text size="xs" color="dimmed">
                {filtered.length ? (currentPage - 1) * 10 + 1 : 0}–
                {Math.min(currentPage * 10, filtered.length)} of {filtered.length} trainees
              </Text>
              {filtered.length > 10 && (
                <Pagination
                  value={currentPage}
                  onChange={setPage}
                  total={Math.ceil(filtered.length / 10)}
                  size="sm"
                />
              )}
            </Group>
          </>
        )}
      </Stack>
      <Modal
        opened={Boolean(selectedEmail)}
        onClose={() => setSelectedEmail(null)}
        title="Trainee profile"
        size="xl"
      >
        {selectedEmail && <TraineeProfilePanel key={selectedEmail} email={selectedEmail} />}
      </Modal>
    </Paper>
  );
}
