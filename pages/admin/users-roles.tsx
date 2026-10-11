import { withPageAuthRequired } from '../../lib/page-auth';
import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  createStyles,
  Divider,
  Group,
  Loader,
  Modal,
  Pagination,
  PasswordInput,
  rem,
  ScrollArea,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
  ThemeIcon,
  Collapse,
} from '@mantine/core';
import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconKey,
  IconRefresh,
  IconSearch,
  IconShield,
  IconShieldCheck,
  IconTrash,
  IconUserCheck,
  IconUserCircle,
  IconUserPlus,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import UserStatusFilter, {
  STATUS_HELP,
  UserStatusBadge,
} from '../../components/admin/UserStatusFilter';
import type { UserStatus } from '../../types/backend';
import { useDebouncedValue } from '@mantine/hooks';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';

// ─── Types ────────────────────────────────────────────────────────────────────

type RoleData = {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  userCount: number;
};

type UserRole = { roleId: string; roleName: string } | null;

type UserData = {
  id: string;
  name: string;
  email: string;
  picture: string;
  lastLogin: string;
  blocked: boolean;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
  role: UserRole;
};

type ListResponse = {
  users: UserData[];
  total: number;
  roles: { id: string; name: string }[];
};

// ─── Permission label map ──────────────────────────────────────────────────────

const PERM_LABELS: Record<string, string> = {
  'read:users': 'View Users',
  'create:users': 'Create Users',
  'update:users': 'Edit Users',
  'write:project_files': 'Upload Project Files',
  'read:project_files': 'View Project Files',
  'write:resources': 'Upload Resources',
  'read:resources': 'View Resources',
  'view:admin_page': 'Access Admin Panel',
  'read:training-programs': 'View Training Programs',
  'read:my-training': 'View My Training',
  'create:training-programs': 'Create Training Programs',
  'update:training-programs': 'Edit Training Programs',
  'utils:upload_files': 'Upload Files',
  'admin:dashboards': 'Admin Dashboards',
  'read:app_events': 'View Audit Events',
  'read:reports': 'View Reports & Analytics',
  'read:assigned-training': 'View Assigned Training',
  'read:assigned-progress': 'View Assigned Trainee Progress',
  'manage:trainer-assignments': 'Manage Trainer Assignments',
};

const ROLE_COLORS: Record<string, string> = {
  admin: 'cyan',
  trainee: 'blue',
  trainer: 'teal',
  reporter: 'orange',
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const useStyles = createStyles((theme) => ({
  roleCard: {
    backgroundColor: 'white',
    border: `${rem(1)} solid ${theme.colors.gray[2]}`,
    borderRadius: theme.radius.md,
    padding: rem(16),
    flex: 1,
    minWidth: 240,
  },
  tableCard: {
    backgroundColor: 'white',
    border: `${rem(1)} solid ${theme.colors.gray[2]}`,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
  },
  permBadge: {
    fontSize: rem(11),
    fontWeight: 500,
  },
}));

// ─── Role Card ────────────────────────────────────────────────────────────────

function RoleCard({ role }: { role: RoleData }) {
  const { classes } = useStyles();
  const [expanded, setExpanded] = useState(false);
  const color = ROLE_COLORS[role.name?.toLowerCase()] ?? 'gray';

  return (
    <Box className={classes.roleCard}>
      <Group position="apart" mb="xs">
        <Group spacing="xs">
          <ThemeIcon color={color} variant="light" size="md" radius="md">
            <IconShield size={16} />
          </ThemeIcon>
          <Text weight={700} size="sm" sx={{ textTransform: 'capitalize' }}>
            {role.name}
          </Text>
        </Group>
        <Badge color={color} variant="light" size="sm">
          {role.userCount} users
        </Badge>
      </Group>

      {role.description && (
        <Text size="xs" color="dimmed" mb="sm">
          {role.description}
        </Text>
      )}

      <Group spacing={4} mb="xs">
        {role.permissions.slice(0, expanded ? undefined : 4).map((p) => (
          <Badge key={p} size="xs" variant="outline" color={color} className={classes.permBadge}>
            {PERM_LABELS[p] ?? p}
          </Badge>
        ))}
        {!expanded && role.permissions.length > 4 && (
          <Badge
            size="xs"
            variant="filled"
            color="gray"
            sx={{ cursor: 'pointer' }}
            onClick={() => setExpanded(true)}
          >
            +{role.permissions.length - 4} more
          </Badge>
        )}
      </Group>

      {expanded && (
        <Text size="xs" color="blue" sx={{ cursor: 'pointer' }} onClick={() => setExpanded(false)}>
          Show less
        </Text>
      )}

      <Divider mt="xs" mb="xs" />
      <Text size="xs" color="dimmed">
        <IconKey size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
        {role.permissions.length} permission{role.permissions.length !== 1 ? 's' : ''}
      </Text>
    </Box>
  );
}

// ─── Assign Role Modal ────────────────────────────────────────────────────────

function AssignRoleModal({
  user,
  roles,
  opened,
  onClose,
  onSaved,
}: {
  user: UserData | null;
  roles: { id: string; name: string }[];
  opened: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(user?.role?.roleId ?? null);

  const mutation = useMutation({
    mutationFn: async () => {
      await http.post('/api/users/assign-role', {
        userId: user!.id,
        roleId: selectedRoleId,
      });
    },
    onSuccess: () => {
      notify({
        type: 'success',
        message: `Role updated for ${user?.name}. Ask them to sign out and sign in to refresh access.`,
      });
      onSaved();
      onClose();
    },
    onError: () => notify({ type: 'error', message: 'Failed to update role' }),
  });

  if (!user) return null;

  const roleOptions = roles.map((r) => ({
    value: r.id,
    label: r.name.charAt(0).toUpperCase() + r.name.slice(1),
  }));

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Group spacing="xs">
          <IconShieldCheck size={18} color="#008BC7" />
          <Text weight={600}>Change Role</Text>
        </Group>
      }
      centered
      size="sm"
    >
      <Group mb="lg" spacing="sm">
        <Avatar src={user.picture} size={40} radius="xl" />
        <Box>
          <Text size="sm" weight={600}>
            {user.name}
          </Text>
          <Text size="xs" color="dimmed">
            {user.email}
          </Text>
        </Box>
      </Group>

      <Text size="xs" color="dimmed" weight={600} mb={6}>
        CURRENT ROLE
      </Text>
      <Badge
        color={ROLE_COLORS[user.role?.roleName?.toLowerCase() ?? ''] ?? 'gray'}
        variant="light"
        mb="md"
        size="md"
      >
        {user.role?.roleName ?? 'No role assigned'}
      </Badge>

      <Select
        label="Assign New Role"
        placeholder="Select a role..."
        data={roleOptions}
        value={selectedRoleId}
        onChange={setSelectedRoleId}
        icon={<IconShield size={14} />}
        mb="lg"
      />

      <Group position="right">
        <Button variant="subtle" color="gray" onClick={onClose}>
          Cancel
        </Button>
        <Button
          leftIcon={<IconCheck size={14} />}
          loading={mutation.isPending}
          disabled={!selectedRoleId || selectedRoleId === user.role?.roleId}
          onClick={() => mutation.mutate()}
          color="cyan"
        >
          Save Role
        </Button>
      </Group>
    </Modal>
  );
}

function UpdateUserModal({
  user,
  roles,
  opened,
  onClose,
  onSaved,
}: {
  user: UserData | null;
  roles: { id: string; name: string }[];
  opened: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: '', email: '', password: '', roleId: '' });

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        password: '',
        roleId: user.role?.roleId || '',
      });
    }
  }, [user]);

  const mutation = useMutation({
    mutationFn: async () => {
      await http.patch(`/api/users/${encodeURIComponent(user!.id)}`, {
        name: form.name.trim(),
        email: form.email.trim(),
        ...(form.password ? { password: form.password } : {}),
        ...(form.roleId ? { roleId: form.roleId } : {}),
      });
    },
    onSuccess: () => {
      notify({ type: 'success', message: `User ${form.email} updated successfully.` });
      onSaved();
      onClose();
    },
    onError: (error: any) =>
      notify({ type: 'error', message: error.response?.data?.message || 'Failed to update user' }),
  });

  if (!user) return null;

  return (
    <Modal opened={opened} onClose={onClose} title="Edit User" centered size="sm">
      <Stack spacing="sm">
        <TextInput
          label="Name"
          required
          value={form.name}
          onChange={(event) => setForm((value) => ({ ...value, name: event.currentTarget.value }))}
        />
        <TextInput
          label="Email"
          type="email"
          required
          value={form.email}
          onChange={(event) => setForm((value) => ({ ...value, email: event.currentTarget.value }))}
        />
        <PasswordInput
          label="New password"
          placeholder="Leave blank to keep current password"
          value={form.password}
          onChange={(event) =>
            setForm((value) => ({ ...value, password: event.currentTarget.value }))
          }
        />
        <Select
          label="Primary role"
          data={roles.map((role) => ({ value: role.id, label: role.name }))}
          value={form.roleId || null}
          onChange={(value) => setForm((current) => ({ ...current, roleId: value || '' }))}
          placeholder="Select a role"
        />
        <Group position="right" mt="md">
          <Button variant="subtle" color="gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={
              !form.name.trim() ||
              !form.email.trim() ||
              (form.password.length > 0 && form.password.length < 8)
            }
            onClick={() => mutation.mutate()}
            color="cyan"
          >
            Save changes
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function UsersRolesPage() {
  const { classes } = useStyles();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 400);
  const [page, setPage] = useState(0);
  const [selectedUser, setUser] = useState<UserData | null>(null);
  const [modalOpen, setModal] = useState(false);
  const [editUser, setEditUser] = useState<UserData | null>(null);
  const [editModalOpen, setEditModal] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  // Fetch users with roles
  const usersQuery = useQuery({
    queryKey: ['users-with-roles', debouncedSearch, roleFilter, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      const res = await http.get<ListResponse>(`/api/users/list-with-roles?${params}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  // Fetch roles detail (for role cards)
  const rolesQuery = useQuery({
    queryKey: ['roles-detail'],
    queryFn: async () => {
      const res = await http.get<{ roles: RoleData[] }>('/api/users/roles');
      return res.data.roles;
    },
    staleTime: 5 * 60 * 1000,
  });

  const users = usersQuery.data?.users ?? [];
  const allRoles = usersQuery.data?.roles ?? [];
  const total = usersQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / 25);
  const hasFilters = search || roleFilter || statusFilter;

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(0);
  };

  const openAssign = (user: UserData) => {
    setUser(user);
    setModal(true);
  };

  const deleteUser = async (user: UserData) => {
    if (!window.confirm(`Delete ${user.email} from Auth0 and the LMS? This cannot be undone.`))
      return;
    setDeletingUserId(user.id);
    try {
      await http.delete(`/api/users/${encodeURIComponent(user.id)}`);
      notify({ type: 'success', message: `${user.email} was deleted.` });
      await queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      await queryClient.invalidateQueries({ queryKey: ['roles-detail'] });
      queryClient.invalidateQueries({ queryKey: ['trainee-directory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-global-search'] });
    } catch (error: any) {
      notify({ type: 'error', message: error.response?.data?.message || 'Failed to delete user' });
    } finally {
      setDeletingUserId(null);
    }
  };

  const roleFilterOptions = [
    { value: '', label: 'All Roles' },
    ...allRoles.map((r) => ({
      value: r.name,
      label: r.name.charAt(0).toUpperCase() + r.name.slice(1),
    })),
  ];

  return (
    <AdminLayout
      title="Users & Roles"
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Users & Roles', href: '/admin/users-roles' },
      ]}
    >
      {/* Header */}
      <Group position="apart" mb="xl">
        <Box>
          <Title order={3} weight={700}>
            Users & Roles
          </Title>
          <Text size="sm" color="dimmed" mt={4}>
            Manage Auth0 roles and permissions for all platform users.
          </Text>
        </Box>
        <Group spacing="xs">
          <Tooltip label="Refresh">
            <ActionIcon
              size="lg"
              variant="light"
              color="blue"
              loading={usersQuery.isFetching}
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
                queryClient.invalidateQueries({ queryKey: ['roles-detail'] });
                queryClient.invalidateQueries({ queryKey: ['trainee-directory'] });
                queryClient.invalidateQueries({ queryKey: ['admin-global-search'] });
              }}
            >
              <IconRefresh size={18} />
            </ActionIcon>
          </Tooltip>
          <Button
            component={Link}
            href="/admin/trainees/create-user"
            leftIcon={<IconUserPlus size={16} />}
            color="cyan"
          >
            Create User
          </Button>
        </Group>
      </Group>

      {/* Role Cards */}
      <Box mb="xl">
        <Text
          size="xs"
          weight={700}
          color="dimmed"
          mb="sm"
          sx={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}
        >
          Roles Overview
        </Text>
        {rolesQuery.isLoading ? (
          <Center py="md">
            <Loader size="sm" />
          </Center>
        ) : (
          <Group align="flex-start" grow>
            {(rolesQuery.data ?? []).map((role) => (
              <RoleCard key={role.id} role={role} />
            ))}
            {(rolesQuery.data ?? []).length === 0 && (
              <Text size="sm" color="dimmed">
                {rolesQuery.isError ? 'Unable to load roles. Please refresh and try again.' : 'No roles found.'}
              </Text>
            )}
          </Group>
        )}
      </Box>

      {/* Users Table */}
      <Box mb="md">
        <Text
          size="xs"
          weight={700}
          color="dimmed"
          mb="sm"
          sx={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}
        >
          All Users
        </Text>

        <Group mb="md" spacing="sm">
          <TextInput
            placeholder="Search by name or email..."
            icon={<IconSearch size={14} />}
            value={search}
            onChange={(e) => {
              setSearch(e.currentTarget.value);
              setPage(0);
            }}
            sx={{ flex: 1 }}
          />
          <Select
            placeholder="All Roles"
            icon={<IconShield size={14} />}
            value={roleFilter || null}
            onChange={(v) => {
              setRoleFilter(v ?? '');
              setPage(0);
            }}
            data={roleFilterOptions}
            sx={{ width: 160 }}
            clearable
          />
          <UserStatusFilter
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(0);
            }}
          />
          {hasFilters && (
            <Button
              variant="subtle"
              color="gray"
              leftIcon={<IconX size={14} />}
              onClick={clearFilters}
            >
              Clear
            </Button>
          )}
        </Group>

        <Text size="xs" color="dimmed" mb="sm">
          {STATUS_HELP}
        </Text>
        {usersQuery.isError && (
          <Text color="red" role="alert">
            Unable to load users. Use Refresh to try again.
          </Text>
        )}
        <Box className={classes.tableCard} sx={{ overflowX: 'auto' }}>
          <Table highlightOnHover verticalSpacing="sm">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {usersQuery.isError ? (
                <tr>
                  <td colSpan={6}>
                    <Text align="center" color="red" py="lg">
                      User records could not be loaded.
                    </Text>
                  </td>
                </tr>
              ) : usersQuery.isFetching || search !== debouncedSearch ? (
                <tr>
                  <td colSpan={6}>
                    <Center py="xl">
                      <Loader size="sm" />
                    </Center>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <Center py="xl">
                      <Stack align="center" spacing="xs">
                        <IconUsers size={36} color="#9aa0a6" />
                        <Text color="dimmed" size="sm">
                          {usersQuery.isError ? 'Unable to load users. Please refresh and try again.' : 'No users found'}
                        </Text>
                        {hasFilters && (
                          <Button size="xs" variant="subtle" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        )}
                      </Stack>
                    </Center>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const roleColor = ROLE_COLORS[user.role?.roleName?.toLowerCase() ?? ''] ?? 'gray';
                  return (
                    <tr key={user.id}>
                      <td>
                        <Group spacing="sm" noWrap>
                          <Avatar src={user.picture} size={34} radius="xl" />
                          <Text size="sm" weight={500} lineClamp={1}>
                            {user.name}
                          </Text>
                        </Group>
                      </td>
                      <td>
                        <Text size="sm" color="dimmed">
                          {user.email}
                        </Text>
                      </td>
                      <td>
                        {user.role ? (
                          <Badge
                            color={roleColor}
                            variant="light"
                            size="sm"
                            leftSection={<IconShield size={10} />}
                            sx={{ textTransform: 'capitalize' }}
                          >
                            {user.role.roleName}
                          </Badge>
                        ) : (
                          <Badge color="gray" variant="outline" size="sm">
                            No role
                          </Badge>
                        )}
                      </td>
                      <td>
                        <UserStatusBadge status={user.status} />
                      </td>
                      <td>
                        <Text size="xs" color="dimmed">
                          {user.lastLogin
                            ? new Date(user.lastLogin).toLocaleDateString([], {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Never'}
                        </Text>
                      </td>
                      <td>
                        <Group spacing={4}>
                          <Tooltip label="Change Role">
                            <ActionIcon
                              size="sm"
                              variant="light"
                              color="cyan"
                              onClick={() => openAssign(user)}
                            >
                              <IconShieldCheck size={14} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Edit User">
                            <ActionIcon
                              size="sm"
                              variant="light"
                              color="teal"
                              onClick={() => {
                                setEditUser(user);
                                setEditModal(true);
                              }}
                            >
                              <IconEdit size={14} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Delete User">
                            <ActionIcon
                              size="sm"
                              variant="light"
                              color="red"
                              loading={deletingUserId === user.id}
                              onClick={() => deleteUser(user)}
                            >
                              <IconTrash size={14} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="View Profile">
                            <ActionIcon
                              size="sm"
                              variant="light"
                              color="blue"
                              component={Link}
                              href={`/admin/trainees/manage-user?email=${encodeURIComponent(
                                user.email
                              )}`}
                            >
                              <IconUserCircle size={14} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>

          {totalPages > 1 && (
            <Group position="apart" px="md" py="sm" sx={{ borderTop: '1px solid #e0e0e0' }}>
              <Text size="xs" color="dimmed">
                Showing {page * 25 + 1}–{Math.min((page + 1) * 25, total)} of {total} users
              </Text>
              <Pagination
                total={totalPages}
                value={page + 1}
                onChange={(p) => setPage(p - 1)}
                size="sm"
              />
            </Group>
          )}
        </Box>
      </Box>

      {/* Assign Role Modal */}
      <AssignRoleModal
        user={selectedUser}
        roles={allRoles}
        opened={modalOpen}
        onClose={() => setModal(false)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
          queryClient.invalidateQueries({ queryKey: ['roles-detail'] });
          queryClient.invalidateQueries({ queryKey: ['trainee-directory'] });
          queryClient.invalidateQueries({ queryKey: ['admin-global-search'] });
        }}
      />
      <UpdateUserModal
        user={editUser}
        roles={allRoles}
        opened={editModalOpen}
        onClose={() => setEditModal(false)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
          queryClient.invalidateQueries({ queryKey: ['roles-detail'] });
          queryClient.invalidateQueries({ queryKey: ['trainee-directory'] });
          queryClient.invalidateQueries({ queryKey: ['admin-global-search'] });
        }}
      />
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: any) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: {} };
  },
});
