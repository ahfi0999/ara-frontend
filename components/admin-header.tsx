import { Avatar, Box, Menu, Text } from '@mantine/core';
import { IconUser, IconLogout } from '@tabler/icons-react';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import AdminGlobalSearch from './admin/AdminGlobalSearch';
import AdminNotifications from './admin/AdminNotifications';

/** Right-hand actions of the admin top bar: search, notifications, account. */
function AdminHeader() {
  const { user } = useUser();

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'AD';

  return (
    <>
      <AdminGlobalSearch />
      <AdminNotifications />

      <Menu position="bottom-end" withinPortal width={240}>
        <Menu.Target>
          <Box
            component="button"
            type="button"
            aria-label="Account menu"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: 0,
              border: 0,
              background: 'transparent',
              borderRadius: 999,
              cursor: 'pointer',
              transition: 'transform var(--ui-dur-fast) var(--ui-ease-spring)',
              '&:active': { transform: 'scale(0.96)' },
            }}
          >
            <Avatar
              src={user?.picture}
              radius="xl"
              size={44}
              styles={{
                placeholder: { background: 'var(--ui-signal)', color: '#ffffff', fontWeight: 600 },
              }}
            >
              {initials}
            </Avatar>
          </Box>
        </Menu.Target>
        <Menu.Dropdown>
          <Box px="sm" py={8}>
            <Text weight={600} size="sm" lineClamp={1}>
              {user?.name || 'Admin'}
            </Text>
            {user?.email && (
              <Text size="xs" color="dimmed" lineClamp={1}>
                {user.email}
              </Text>
            )}
          </Box>
          <Menu.Divider />
          <Menu.Item component={Link} href="/profile" icon={<IconUser size={16} />}>
            Update Profile
          </Menu.Item>
          <Menu.Item
            color="red"
            component={Link}
            href="/api/auth/logout"
            icon={<IconLogout size={16} />}
          >
            Logout
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}

export default AdminHeader;
