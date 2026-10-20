import { useState, useEffect } from 'react';
import { Box } from '@mantine/core';
import { useRouter } from 'next/router';
import PageHeader from '../components/ui/PageHeader';
import AdminHeader from '../components/admin-header';
import useRABC from '../hooks/useRABC';
import { notify } from '../lib/notify';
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
  dashboard?: boolean;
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
      <a href="#admin-content" className="ui-skip-link">
        Skip to content
      </a>
      {/* Sidebar */}
      <AdminSideNav
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        dashboard={props.dashboard}
      />

      {/* Right column: header + scrollable content */}
      <Box
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}
      >
        <AdminHeader />
        <Box
          id="admin-content"
          tabIndex={-1}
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
            <Box className={`${styles.content} ${props.dashboard ? styles.dashboardCanvas : ''}`}>
              {(props.title || props.actionButton) && (
                <PageHeader
                  title={props.title}
                  subtitle={props.subtitle}
                  actions={props.actionButton}
                  breadcrumbs={props.breadcrumbs}
                />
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
