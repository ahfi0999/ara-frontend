import typography from '../styles/admin-typography.module.css';
import { useEffect } from 'react';
import { Box } from '@mantine/core';
import { useRouter } from 'next/router';
import PageHeader from '../components/ui/PageHeader';
import AdminTopBar from '../components/AdminTopBar';
import AdminSideNav from '../components/AdminSideNav';
import AdminNavigationLoading from '../components/admin/AdminNavigationLoading';
import useRABC from '../hooks/useRABC';
import { notify } from '../lib/notify';
import styles from '../styles/admin-shell.module.css';

type AdminLayoutProps = {
  children: React.ReactNode;
  title?: string;
  /** Sits under the title. Pages carrying their own heading can leave both off. */
  subtitle?: string;
  /** Primary action for the page, shown opposite the title. */
  actionButton?: React.ReactNode;
  breadcrumbs?: { title: string; href: string }[];
  /** Small uppercase label above the title, e.g. "Course catalog". */
  eyebrow?: string;
  /** Inner pages: back button target when the user has no previous page. */
  back?: { href: string; label: string };
  noPadding?: boolean;
  /** Kept for existing callers; every admin page now shares one appearance. */
  dashboard?: boolean;
};

function AdminLayout(props: AdminLayoutProps) {
  const rabc = useRABC();
  const router = useRouter();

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
    <Box className={`${styles.shell} ${typography.shell}`}>
      <a href="#admin-content" className="ui-skip-link">
        Skip to content
      </a>
      <AdminSideNav />
      <div className={styles.main}>
        <AdminTopBar />

        <div id="admin-content" data-shell-scroll tabIndex={-1} className={styles.scroll}>
          <AdminNavigationLoading>
          {props.noPadding ? (
            <div className={styles.flush}>{props.children}</div>
          ) : (
            <div className={styles.content} key={router.asPath.split('?')[0]}>
              {(props.title || props.actionButton || props.back) && (
                <PageHeader
                  title={props.title}
                  subtitle={props.subtitle}
                  actions={props.actionButton}
                  breadcrumbs={props.breadcrumbs}
                  eyebrow={props.eyebrow}
                  back={props.back}
                />
              )}
              {props.children}
            </div>
          )}
          </AdminNavigationLoading>
        </div>
      </div>
    </Box>
  );
}

export default AdminLayout;
