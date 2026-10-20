'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProvider } from '@auth0/nextjs-auth0/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import AdminSideNav from '../../../../components/AdminSideNav';
import AdminHeader from '../../../../components/admin-header';
import theme from '../../../../theme';
import Link from '@crm/lib/link';
import { usePathname } from '@crm/lib/navigation';
import { buildNavItems, filterNavItems, isActive } from './navItems';
import { NotificationProvider } from './NotificationProvider';
import { NotificationToaster } from './NotificationToaster';
import type { CurrentUser, RecentRun, SummaryResponse } from '@crm/lib/types';

export function AppShellClient({
  currentUser,
  summary,
  children,
}: {
  recentRuns: RecentRun[];
  currentUser: CurrentUser | null;
  summary: SummaryResponse;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  // App Router pages do not inherit the provider in pages/_app.tsx.
  // Keep one cache per mounted shell, not a shared server-side singleton.
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname();
  const items = filterNavItems(buildNavItems(summary), currentUser);
  return (
    <UserProvider>
      <QueryClientProvider client={queryClient}>
        <MantineProvider theme={{ ...theme, colorScheme: 'light' }}>
          <ModalsProvider>
            <div
              style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: '#fff' }}
            >
              <a className="ui-skip-link" href="#crm-content">
                Skip to content
              </a>
              <AdminSideNav
                collapsed={collapsed}
                onToggle={() => setCollapsed((value) => !value)}
              />
              <div
                style={{
                  display: 'flex',
                  flex: 1,
                  flexDirection: 'column',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <AdminHeader />
                <div className="border-b border-rule bg-paper px-5 py-3">
                  <h1 className="mb-2 text-lg font-semibold">Lead Management</h1>
                  <nav
                    aria-label="Lead Management"
                    className="fiona-workspace-nav flex gap-1 overflow-x-auto"
                  >
                    {items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${
                          isActive(pathname, item.href)
                            ? 'bg-warm2 font-semibold text-brand-violet'
                            : 'text-mute hover:bg-warm'
                        }`}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                </div>
                <main
                  id="crm-content"
                  tabIndex={-1}
                  className="relative min-h-0 flex-1 overflow-y-auto bg-canvas"
                >
                  <NotificationProvider
                    enabled={currentUser?.permissions.includes('messaging.read') ?? false}
                  >
                    <NotificationToaster />
                    {children}
                  </NotificationProvider>
                </main>
              </div>
            </div>
          </ModalsProvider>
        </MantineProvider>
      </QueryClientProvider>
    </UserProvider>
  );
}
