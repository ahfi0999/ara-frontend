import { Avatar, Box, Menu, Text } from '@mantine/core';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import AdminGlobalSearch from './admin/AdminGlobalSearch';
import AdminNotifications from './admin/AdminNotifications';
import { profilePicture } from '../lib/avatar';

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

      <Menu position="bottom-end" withinPortal width={270} offset={10}>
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
              src={profilePicture(user?.picture)}
              radius="xl"
              size={44}
              styles={{
                placeholder: { background: 'var(--ui-primary)', color: '#ffffff', fontWeight: 600 },
              }}
            >
              {initials}
            </Avatar>
          </Box>
        </Menu.Target>
        <Menu.Dropdown>
          <Box px="md" pt={12} pb={8}>
            <Text weight={700} size="md" lineClamp={1}>
              {user?.name || 'Admin'}
            </Text>
            {user?.email && (
              <Text size="xs" color="dimmed" lineClamp={1}>
                {user.email}
              </Text>
            )}
          </Box>
          <Menu.Item component={Link} href="/profile">
            Update Profile
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item color="red" component={Link} href="/api/auth/logout">
            Logout
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}

export default AdminHeader;
