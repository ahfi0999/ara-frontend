'use client';
import typography from '../../../../styles/admin-typography.module.css';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProvider } from '../../../../lib/auth/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import AdminTopBar from '../../../../components/AdminTopBar';
import AdminSideNav from '../../../../components/AdminSideNav';
import theme from '../../../../theme';
import styles from '../../../../styles/admin-shell.module.css';

export function SimpleLeadShell({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <UserProvider>
      <QueryClientProvider client={client}>
        <MantineProvider theme={{ ...theme, colorScheme: 'light' }}>
          <ModalsProvider>
            <div className={`${styles.shell} ${typography.shell}`}>
              <a className="ui-skip-link" href="#crm-content">
                Skip to content
              </a>
              <AdminSideNav />
              <div className={styles.main}>
                <AdminTopBar />
                <main id="crm-content" data-shell-scroll tabIndex={-1} className={styles.scroll}>
                  <div className={styles.content}>{children}</div>
                </main>
              </div>
            </div>
          </ModalsProvider>
        </MantineProvider>
      </QueryClientProvider>
    </UserProvider>
  );
}
