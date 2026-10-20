import { Group, ActionIcon, Avatar, Text, Box, Menu, createStyles, rem } from '@mantine/core';
import { IconMail, IconChevronDown, IconUser, IconLogout } from '@tabler/icons-react';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import AdminGlobalSearch from './admin/AdminGlobalSearch';

const useStyles = createStyles((theme) => ({
  iconBtn: {
    color: theme.colors.gray[6],
    '&:hover': {
      color: theme.colors.gray[9],
      backgroundColor: theme.colors.gray[0],
    },
  },
  userBox: {
    display: 'flex',
    alignItems: 'center',
    gap: rem(10),
    padding: `${rem(6)} ${rem(10)}`,
    borderRadius: theme.radius.md,
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: theme.colors.gray[0],
    },
  },
  userName: {
    fontSize: theme.fontSizes.sm,
    fontWeight: 600,
    color: theme.colors.gray[9],
    lineHeight: 1.2,
  },
  userEmail: {
    fontSize: rem(12),
    color: 'var(--ui-muted)',
    lineHeight: 1.2,
  },
}));

function AdminHeader() {
  const { classes } = useStyles();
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
    <Box
      sx={{
        minHeight: 64,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'white',
        borderBottom: '1px solid #e9ecef',
        padding: '0 24px',
        '@media (max-width: 48em)': { padding: '12px', '& > div': { gap: 8 } },
      }}
    >
      <Group position="apart" w="100%" spacing="md">
        {/* Search */}
        <AdminGlobalSearch />

        {/* Right side */}
        <Group spacing="xs" noWrap>
          <ActionIcon
            component={Link}
            href="/admin/email-center"
            aria-label="Email"
            className={classes.iconBtn}
            size={40}
            radius="md"
            variant="subtle"
          >
            <IconMail size={20} />
          </ActionIcon>

          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <Box
                component="button"
                type="button"
                aria-label="Account menu"
                className={classes.userBox}
                sx={{ background: 'transparent', border: 0 }}
              >
                <Avatar src={user?.picture} radius="xl" size={36} color="blue">
                  {initials}
                </Avatar>
                <Box sx={{ '@media (max-width: 48em)': { display: 'none' } }}>
                  <Text className={classes.userName}>{user?.name || 'Admin'}</Text>
                  {user?.email && <Text className={classes.userEmail}>{user.email}</Text>}
                </Box>
                <IconChevronDown size={14} color="#868e96" style={{ marginLeft: 2 }} />
              </Box>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item component={Link} href="/profile" icon={<IconUser size={14} />}>
                Update Profile
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                color="red"
                component={Link}
                href="/api/auth/logout"
                icon={<IconLogout size={14} />}
              >
                Logout
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>
    </Box>
  );
}

export default AdminHeader;
