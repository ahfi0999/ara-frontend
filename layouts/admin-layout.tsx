import { useState } from 'react';
import { Box, Group, Text, Title } from '@mantine/core';
import AdminHeader from '../components/admin-header';
import useRABC from '../hooks/useRABC';
import { useRouter } from 'next/router';
import { notify } from '../lib/notify';
import { useEffect } from 'react';
import AdminSideNav from '../components/AdminSideNav';
import styles from '../styles/admin-shell.module.css';

type AdminLayoutProps = {
  children: React.ReactNode;
  title?: string;
  /** Sits under the title. Pages carrying their own heading can leave both off. */
  subtitle?: string;
  /** Primary action for the page, shown opposite the title. */
  actionButton?: React.ReactNode;
  breadcrumbs?: { title: string; href: string }[];
  noPadding?: boolean;
};

function AdminLayout(props: AdminLayoutProps) {
  const rabc = useRABC();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!rabc.check('view:admin_page') && rabc.isSuccess) {
      notify({
        title: 'Access Denied',
        message: 'You do not have access to this page',
        type: 'error',
      });
      router.push('/dashboard');
    }
  }, []);

  return (
    <Box className={styles.shell}>
      {/* Sidebar */}
      <AdminSideNav collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />

      {/* Right column: header + scrollable content */}
      <Box
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}
      >
        <AdminHeader />
        <Box
          sx={{
            flex: 1,
            overflow: 'hidden',
            backgroundColor: props.noPadding ? 'white' : '#F5FAFD',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {props.noPadding ? (
            props.children
          ) : (
            <Box className={styles.content}>
              {(props.title || props.actionButton) && (
                <Group position="apart" align="flex-start" mb="lg" spacing="md">
                  <Box sx={{ minWidth: 0 }}>
                    {props.title && (
                      <Title order={2} weight={700} sx={{ letterSpacing: '-0.02em' }}>
                        {props.title}
                      </Title>
                    )}
                    {props.subtitle && (
                      <Text size="sm" color="dimmed" mt={4}>
                        {props.subtitle}
                      </Text>
                    )}
                  </Box>
                  {props.actionButton}
                </Group>
              )}
              {props.children}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

export default AdminLayout;
