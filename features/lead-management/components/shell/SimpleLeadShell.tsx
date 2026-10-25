'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProvider } from '@auth0/nextjs-auth0/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import AdminSideNav from '../../../../components/AdminSideNav';
import AdminHeader from '../../../../components/admin-header';
import theme from '../../../../theme';

export function SimpleLeadShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [client] = useState(() => new QueryClient());
  return (
    <UserProvider>
      <QueryClientProvider client={client}>
        <MantineProvider theme={{ ...theme, colorScheme: 'light' }}>
          <ModalsProvider>
            <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
              <AdminSideNav collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <AdminHeader />
                <main
                  id="crm-content"
                  style={{ flex: 1, overflowY: 'auto', background: '#f5fafd', padding: 24 }}
                >
                  {children}
                </main>
              </div>
            </div>
          </ModalsProvider>
        </MantineProvider>
      </QueryClientProvider>
    </UserProvider>
  );
}
