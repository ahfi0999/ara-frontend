import { withPageAuthRequired } from '../../lib/page-auth';
import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Group,
  Menu,
  Modal,
  Pagination,
  PasswordInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconChartBar,
  IconChevronDown,
  IconRefresh,
  IconSchool,
  IconShield,
  IconShieldCheck,
  IconUser,
  IconUserPlus,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import AdminLayout from '../../layouts/admin-layout';
import { confirmAction } from '../../lib/confirm-action';
import { DIALOG_WIDTH, dialogClassNames } from '../../components/admin/admin-dialog';
import {
  dialogTitleSub,
  kebabDanger,
  kebabMenuClassNames,
} from '../../components/admin/kebab-menu';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import UserStatusFilter, {
  STATUS_HELP,
  UserStatusBadge,
} from '../../components/admin/UserStatusFilter';
import type { UserStatus } from '../../types/backend';
import { useDebouncedValue } from '@mantine/hooks';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { DataTable, EmptyState, LoadingState, SearchField } from '../../components/ui/Patterns';
import PersonAvatar from '../../components/admin/PersonAvatar';
import styles from '../../components/admin/People.module.css';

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
  twoStep?: boolean;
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

const ROLE_TONES: Record<string, string> = {
  admin: styles.roleAdmin,
  trainer: styles.roleTrainer,
  reporter: styles.roleReporter,
};

function RolePill({ name }: { name?: string | null }) {
  if (!name) return <span className={styles.rolePill}>No role</span>;
  return (
    <span className={`${styles.rolePill} ${ROLE_TONES[name.toLowerCase()] ?? ''}`}>{name}</span>
  );
}

const ROLE_ICONS: Record<string, { icon: JSX.Element; tone: string }> = {
  admin: { icon: <IconShieldCheck size={22} stroke={1.8} />, tone: styles.iconNavy },
  reporter: { icon: <IconChartBar size={22} stroke={1.8} />, tone: '' },
  trainee: { icon: <IconUser size={22} stroke={1.8} />, tone: '' },
  trainer: { icon: <IconSchool size={22} stroke={1.8} />, tone: styles.iconRed },
};

// ─── Role Card ────────────────────────────────────────────────────────────────

function RoleCard({ role }: { role: RoleData }) {
  const [expanded, setExpanded] = useState(false);
  const look = ROLE_ICONS[role.name?.toLowerCase()] ?? {
    icon: <IconShield size={22} stroke={1.8} />,
    tone: '',
  };

  return (
    <article className={styles.roleCard}>
      <div className={styles.roleCardTop}>
        <span className={`${styles.iconCircle} ${look.tone}`} aria-hidden="true">
          {look.icon}
        </span>
        <span className={styles.tag}>
          {role.userCount} {role.userCount === 1 ? 'user' : 'users'}
        </span>
      </div>
      <h2 className={styles.cardTitle}>{role.name}</h2>
      {role.description && <p className={styles.cardSub}>{role.description}</p>}
      <ul className={styles.chipList} style={{ margin: '14px 0 10px' }}>
        {role.permissions.slice(0, expanded ? undefined : 4).map((p) => (
          <li key={p} className={styles.chip}>
            {PERM_LABELS[p] ?? p}
          </li>
        ))}
        {!expanded && role.permissions.length > 4 && (
          <li>
            <button
              type="button"
              className={`${styles.chip} ${styles.chipMuted}`}
              onClick={() => setExpanded(true)}
            >
              +{role.permissions.length - 4} more
            </button>
          </li>
        )}
        {expanded && (
          <li>
            <button
              type="button"
              className={`${styles.chip} ${styles.chipMuted}`}
              onClick={() => setExpanded(false)}
            >
              Show less
            </button>
          </li>
        )}
      </ul>
      <span className={styles.roleFoot}>
        {role.permissions.length} permission{role.permissions.length !== 1 ? 's' : ''}
      </span>
    </article>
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
        <>
          Change Role
          <span className={dialogTitleSub}>
            {[user.name, user.email].filter(Boolean).join(' · ')}
          </span>
        </>
      }
      centered
      size={DIALOG_WIDTH}
      classNames={dialogClassNames}
    >

      <Text size="xs" color="dimmed" weight={700} mb={6} sx={{ letterSpacing: '0.06em' }}>
        CURRENT ROLE
      </Text>
      <Box mb="md">
        <RolePill name={user.role?.roleName ?? 'No role assigned'} />
      </Box>

      <Select
        label="Assign New Role"
        placeholder="Select a role..."
        data={roleOptions}
        value={selectedRoleId}
        onChange={setSelectedRoleId}
        rightSection={<IconChevronDown size={16} aria-hidden />}
        styles={{ rightSection: { pointerEvents: 'none', color: 'var(--ui-muted)' } }}
        mb={16}
      />

      <Group position="right" spacing={10} mt={16}>
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={mutation.isPending}
          disabled={!selectedRoleId || selectedRoleId === user.role?.roleId}
          onClick={() => mutation.mutate()}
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
    <Modal
      opened={opened}
      onClose={onClose}
      title="Edit User"
      centered
      size={DIALOG_WIDTH}
      classNames={dialogClassNames}
    >
      <Stack spacing={16}>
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
          rightSection={<IconChevronDown size={16} aria-hidden />}
          styles={{ rightSection: { pointerEvents: 'none', color: 'var(--ui-muted)' } }}
        />
        <Group position="right" spacing={10} mt={16}>
          <Button variant="default" onClick={onClose}>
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
          >
            Save changes
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

// ─── Add User Modal ───────────────────────────────────────────────────────────

const ROLE_ORDER = ['admin', 'reporter', 'trainer', 'trainee'];
const ROLE_HINTS: Record<string, string> = {
  admin: 'Full access. Sets up 2-step login with an authenticator app at first sign-in.',
  reporter: 'Can only view reports and analytics.',
  trainer: 'Sees the batches and trainees assigned to them.',
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_NEW_USER = { roleId: '', name: '', email: '', password: '' };

const titleCase = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const roleRank = (name: string) => {
  const rank = ROLE_ORDER.indexOf(name.toLowerCase());
  return rank === -1 ? ROLE_ORDER.length : rank;
};

function AddUserModal({
  roles,
  opened,
  onClose,
  onSaved,
}: {
  roles: { id: string; name: string }[];
  opened: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState(EMPTY_NEW_USER);
  const roleName = roles.find((role) => role.id === form.roleId)?.name.toLowerCase() ?? '';
  const isTrainee = roleName === 'trainee';
  const ready =
    Boolean(form.roleId) &&
    !isTrainee &&
    Boolean(form.name.trim()) &&
    EMAIL.test(form.email.trim()) &&
    form.password.length >= 8;

  const set = (field: keyof typeof EMPTY_NEW_USER, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));
  const close = () => {
    setForm(EMPTY_NEW_USER);
    onClose();
  };

  const mutation = useMutation({
    mutationFn: () =>
      http.post('/api/users/create', {
        roleId: form.roleId,
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      }),
    onSuccess: () => {
      const created = `${titleCase(roleName)} account created for ${form.email.trim()}.`;
      notify({
        type: 'success',
        message: `${created} Share the temporary password with them securely.`,
      });
      onSaved();
      close();
    },
    onError: (error: any) =>
      notify({
        type: 'error',
        message:
          error.response?.data?.message ||
          error.response?.data?.detail ||
          error.response?.data?.error ||
          'Failed to create user',
      }),
  });

  const roleOptions = [...roles]
    .sort((a, b) => roleRank(a.name) - roleRank(b.name))
    .map((role) => ({ value: role.id, label: titleCase(role.name) }));

  return (
    <Modal
      opened={opened}
      onClose={close}
      title="Add user"
      centered
      size={DIALOG_WIDTH}
      classNames={dialogClassNames}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) mutation.mutate();
        }}
      >
        <Stack spacing={16}>
          <Select
            label="Role"
            required
            placeholder="Choose a role"
            data={roleOptions}
            value={form.roleId || null}
            onChange={(value) => set('roleId', value || '')}
            description={ROLE_HINTS[roleName]}
            rightSection={<IconChevronDown size={16} aria-hidden />}
            styles={{ rightSection: { pointerEvents: 'none', color: 'var(--ui-muted)' } }}
          />
          {isTrainee ? (
            <Text size="sm" color="dimmed">
              Trainees need their full profile (contact details, education and course), so they are
              added on the trainee form.
            </Text>
          ) : (
            <>
              <TextInput
                label="Full name"
                required
                autoComplete="off"
                value={form.name}
                onChange={(event) => set('name', event.currentTarget.value)}
              />
              <TextInput
                label="Email"
                type="email"
                required
                autoComplete="off"
                value={form.email}
                onChange={(event) => set('email', event.currentTarget.value)}
              />
              <PasswordInput
                label="Temporary password"
                required
                autoComplete="new-password"
                description="At least 8 characters. They can change it with “Forgot password” on the sign-in page."
                value={form.password}
                onChange={(event) => set('password', event.currentTarget.value)}
              />
            </>
          )}
          <Group position="right" spacing={10} mt={8}>
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            {isTrainee ? (
              <Button component={Link} href="/admin/trainees/create-user">
                Open trainee form
              </Button>
            ) : (
              <Button type="submit" loading={mutation.isPending} disabled={!ready}>
                Create user
              </Button>
            )}
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function UsersRolesPage() {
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
  const [addModalOpen, setAddModal] = useState(false);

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
    if (
      !(await confirmAction(
        `Delete ${user.email}? Their account and sign-in are removed from the LMS. This cannot be undone.`,
        'Delete User',
        'Delete User'
      ))
    )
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

  const resetTwoStep = async (user: UserData) => {
    if (
      !(await confirmAction(
        `Reset 2-step login for ${user.email}? Use this when they lost their phone. They are signed out everywhere and set up an authenticator app again at their next sign-in (administrators must).`,
        'Reset 2-step login',
        'Reset 2-step login?'
      ))
    )
      return;
    try {
      await http.post('/api/users/two-step-reset', { userId: user.id });
      notify({ type: 'success', message: `2-step login was reset for ${user.email}.` });
      await queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
    } catch (error: any) {
      notify({
        type: 'error',
        message: error.response?.data?.detail || error.response?.data?.message || 'Failed to reset 2-step login',
      });
    }
  };

  const roleFilterOptions = [
    { value: '', label: 'All Roles' },
    ...allRoles.map((r) => ({
      value: r.name,
      label: r.name.charAt(0).toUpperCase() + r.name.slice(1),
    })),
  ];

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
    queryClient.invalidateQueries({ queryKey: ['roles-detail'] });
    queryClient.invalidateQueries({ queryKey: ['trainee-directory'] });
    queryClient.invalidateQueries({ queryKey: ['admin-global-search'] });
  };

  return (
    <AdminLayout
      title="Users & Roles"
      eyebrow="Settings"
      subtitle="Manage roles and permissions for all platform users."
      actionButton={
        <Group spacing={10} noWrap>
          <Button
            variant="default"
            leftIcon={<IconRefresh size={16} />}
            loading={usersQuery.isFetching}
            onClick={refresh}
          >
            Refresh
          </Button>
          <Button leftIcon={<IconUserPlus size={16} />} onClick={() => setAddModal(true)}>
            Add user
          </Button>
        </Group>
      }
    >
      {/* Role Cards */}
      <h2 className={styles.sectionLabel}>Roles overview</h2>
      {rolesQuery.isLoading ? (
        <LoadingState label="Loading roles" rows={2} />
      ) : (rolesQuery.data ?? []).length === 0 ? (
        <Text size="sm" color="dimmed" mb="xl">
          {rolesQuery.isError
            ? 'Unable to load roles. Please refresh and try again.'
            : 'No roles found.'}
        </Text>
      ) : (
        <div className={styles.roleGrid}>
          {(rolesQuery.data ?? []).map((role) => (
            <RoleCard key={role.id} role={role} />
          ))}
        </div>
      )}

      {/* Users Table */}
      <section className={styles.card} aria-labelledby="all-users-title">
        <div className={styles.cardHead} style={{ alignItems: 'center' }}>
          <div>
            <h2 id="all-users-title" className={styles.cardTitle}>
              All users
            </h2>
            <p className={styles.cardSub}>{STATUS_HELP}</p>
          </div>
          <div className={styles.filters}>
            <SearchField
              aria-label="Search by name or email"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.currentTarget.value);
                setPage(0);
              }}
            />
            <Select
              aria-label="Filter by role"
              placeholder="All Roles"
              radius="xl"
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
              <Button variant="subtle" leftIcon={<IconX size={14} />} onClick={clearFilters}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {usersQuery.isError && (
          <Text color="red" role="alert" mb="sm">
            Unable to load users. Use Refresh to try again.
          </Text>
        )}
        <DataTable label="All users" verticalSpacing="sm">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Last Login</th>
              <th className={styles.actionsCell}>Actions</th>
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
                  <LoadingState label="Loading users" rows={4} />
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={<IconUsers size={24} stroke={1.6} />}
                    title="No users found"
                    action={
                      hasFilters ? (
                        <Button size="sm" variant="subtle" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className={styles.userCell}>
                      <PersonAvatar
                        name={user.name || user.email}
                        picture={user.picture}
                        size={40}
                      />
                      <Text className={styles.cellTitle} lineClamp={1}>
                        {user.name}
                      </Text>
                    </div>
                  </td>
                  <td>{user.email}</td>
                  <td>
                    <RolePill name={user.role?.roleName} />
                  </td>
                  <td>
                    <UserStatusBadge status={user.status} />
                  </td>
                  <td className={user.lastLogin ? undefined : styles.muted}>
                    {user.lastLogin
                      ? new Date(user.lastLogin).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Never'}
                  </td>
                  <td className={styles.actionsCell}>
                    <Menu position="bottom-end" withinPortal classNames={kebabMenuClassNames}>
                      <Menu.Target>
                        <Button
                          variant="default"
                          size="sm"
                          className={styles.btnSm}
                          loading={deletingUserId === user.id}
                          rightIcon={<IconChevronDown size={14} />}
                          aria-label={`Actions for ${user.name || user.email}`}
                        >
                          Actions
                        </Button>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          component={Link}
                          href={`/admin/trainees/manage-user?email=${encodeURIComponent(
                            user.email
                          )}`}
                        >
                          View Profile
                        </Menu.Item>
                        <Menu.Item
                          onClick={() => {
                            setEditUser(user);
                            setEditModal(true);
                          }}
                        >
                          Edit User
                        </Menu.Item>
                        <Menu.Item
                          onClick={() => openAssign(user)}
                        >
                          Change Role
                        </Menu.Item>
                        {user.twoStep && (
                          <Menu.Item onClick={() => resetTwoStep(user)}>Reset 2-step login</Menu.Item>
                        )}
                        <Menu.Divider />
                        <Menu.Item
                          color="red"
                          className={kebabDanger}
                          onClick={() => deleteUser(user)}
                        >
                          Delete User
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </DataTable>

        {totalPages > 1 && (
          <div className={styles.pager}>
            <span className={styles.pagerInfo}>
              Showing {page * 25 + 1}–{Math.min((page + 1) * 25, total)} of {total} users
            </span>
            <Pagination
              total={totalPages}
              value={page + 1}
              onChange={(p) => setPage(p - 1)}
              getControlProps={(control) =>
                control === 'previous'
                  ? { 'aria-label': 'Previous page' }
                  : control === 'next'
                  ? { 'aria-label': 'Next page' }
                  : {}
              }
            />
          </div>
        )}
      </section>

      {/* Assign Role Modal */}
      <AssignRoleModal
        user={selectedUser}
        roles={allRoles}
        opened={modalOpen}
        onClose={() => setModal(false)}
        onSaved={refresh}
      />
      <UpdateUserModal
        user={editUser}
        roles={allRoles}
        opened={editModalOpen}
        onClose={() => setEditModal(false)}
        onSaved={refresh}
      />
      <AddUserModal
        roles={allRoles}
        opened={addModalOpen}
        onClose={() => setAddModal(false)}
        onSaved={refresh}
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
