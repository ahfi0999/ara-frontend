import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Loader,
  Pagination,
  Paper,
  Progress,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import Link from 'next/link';
import type { TraineeDirectoryEntry } from '../../types/backend';
import UserStatusFilter, { STATUS_HELP, UserStatusBadge } from './UserStatusFilter';

export default function TraineeList({
  initialData,
  initialSearch = '',
  initialStatus = '',
  onStatusChanged,
}: {
  initialData?: TraineeDirectoryEntry[];
  initialSearch?: string;
  initialStatus?: string;
  onStatusChanged?: () => void;
}) {
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState(initialStatus);
  const [page, setPage] = useState(1);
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
  const filtered = trainees.filter(
    (row) =>
      (!status || row.status === status) &&
      [row.name, row.email, row.traineeId, row.id].some((value) =>
        (value || '').toLowerCase().includes(term)
      )
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  const visible = filtered.slice((currentPage - 1) * 10, currentPage * 10);
  async function toggleBlocked(row: TraineeDirectoryEntry) {
    const blocked = !(row.identityBlocked ?? row.status === 'Blocked');
    if (
      !window.confirm(
        `${blocked ? 'Block' : 'Unblock'} ${
          row.email
        }? This changes whether the account can sign in.`
      )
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
        ['trainee-directory', 'users-with-roles', 'admin-global-search'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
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
          <Button component={Link} href="/admin/trainees/create-user" size="xs">
            Create User
          </Button>
        </Group>
        <Group spacing="sm">
          <TextInput
            aria-label="Search trainees"
            placeholder="Search ID, name or email"
            icon={<IconSearch size={16} />}
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setPage(1);
            }}
            sx={{ flex: 1, minWidth: 180 }}
          />
          <UserStatusFilter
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
        <Text size="xs" color="dimmed">
          {STATUS_HELP}
        </Text>
        {actionError && (
          <Alert color="red" role="alert">
            {actionError}
          </Alert>
        )}
        {query.isError ? (
          <Alert color="red">
            Unable to load trainees.{' '}
            <Button size="xs" variant="subtle" onClick={() => query.refetch()}>
              Retry
            </Button>
          </Alert>
        ) : query.isLoading ? (
          <Loader size="sm" />
        ) : (
          <>
            <Box sx={{ overflowX: 'auto' }}>
              <Table highlightOnHover verticalSpacing="md">
                <thead>
                  <tr>
                    <th>Trainee ID</th>
                    <th>Trainee</th>
                    <th>Courses</th>
                    <th>Progress</th>
                    <th>Certificates</th>
                    <th>Status</th>
                    <th>Last active (UTC)</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.id}>
                      <td>{row.traineeId || '—'}</td>
                      <td>
                        <Text size="sm" weight={600}>
                          {row.name}
                        </Text>
                        <Text size="xs" color="dimmed">
                          {row.email}
                        </Text>
                      </td>
                      <td>{row.enrolled}</td>
                      <td>
                        <Text size="xs">{row.progressPct}%</Text>
                        <Progress value={row.progressPct} size="xs" miw={75} />
                      </td>
                      <td>{row.trainingCertificates}</td>
                      <td>
                        <UserStatusBadge status={row.status} />
                      </td>
                      <td>
                        <Text size="xs">
                          {row.lastActiveAt
                            ? new Date(row.lastActiveAt)
                                .toISOString()
                                .slice(0, 16)
                                .replace('T', ' ')
                            : 'Never'}
                        </Text>
                      </td>
                      <td>
                        <Group spacing="xs" noWrap>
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
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={8}>
                        <Text align="center" color="dimmed" py="lg">
                          No trainees match these filters.
                        </Text>
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Box>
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
    </Paper>
  );
}
