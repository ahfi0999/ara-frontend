'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProvider } from '../../../../lib/auth/client';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import AdminTopBar from '../../../../components/AdminTopBar';
import AdminSideNav from '../../../../components/AdminSideNav';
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
            <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
              <a className="ui-skip-link" href="#crm-content">
                Skip to content
              </a>
              <AdminSideNav />
              <div
                style={{
                  display: 'flex',
                  flex: 1,
                  flexDirection: 'column',
                  minWidth: 0,
                  minHeight: 0,
                  overflow: 'hidden',
                }}
              >
                <AdminTopBar />
                <div
                  style={{
                    display: 'flex',
                    flex: 1,
                    flexDirection: 'column',
                    minWidth: 0,
                    minHeight: 0,
                    overflow: 'hidden',
                  }}
                >
                  <div className="px-6 pb-3 pt-1 md:px-10">
                    <nav
                      aria-label="Lead Management"
                      className="fiona-workspace-nav flex gap-1 overflow-x-auto rounded-full border border-[rgba(17,19,34,.08)] bg-paper p-[5px] shadow-raised scroll-x-clean"
                    >
                      {items.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                          className={`whitespace-nowrap rounded-full px-4 py-2 text-[15px] transition-colors ${
                            isActive(pathname, item.href)
                              ? 'bg-brand-blue font-semibold text-white'
                              : 'text-ink2 hover:bg-[rgba(17,19,34,.06)]'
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
            </div>
          </ModalsProvider>
        </MantineProvider>
      </QueryClientProvider>
    </UserProvider>
  );
}
