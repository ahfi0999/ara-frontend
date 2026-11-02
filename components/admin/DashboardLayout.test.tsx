import type { ReactNode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import AdminPage from '../../pages/admin';
import type { DashboardOverview } from '../../types/backend';

jest.mock('../../layouts/admin-layout', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('../../lib/page-auth', () => ({ withPageAuthRequired: jest.fn() }));
jest.mock('../../lib/auth-utils', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../../lib/backend', () => ({ backendForPage: jest.fn() }));
jest.mock('./CrmDashboard', () => ({
  __esModule: true,
  default: () => <section aria-label="CRM dashboard">CRM dashboard</section>,
}));
jest.mock('./DashboardAlerts', () => ({
  __esModule: true,
  default: () => <section aria-label="Needs attention">Needs attention</section>,
}));

const overview: DashboardOverview = {
  asOf: '2026-10-21T10:00:00Z',
  month: 'October 2026',
  timezone: 'UTC',
  trainee: { total: 12, active: 8, enrolled: 3, expiring: 0 },
  trainer: { metricsConfirmed: true, total: 4, active: 4, assigned: 3, unassigned: 1 },
  batch: { total: 6, ongoing: 2, upcoming: 1, completed: 3 },
  course: { total: 5, live: 4, running: 2, upcoming: 1, active: 4, archived: 1, enrolled: 12 },
};

afterEach(cleanup);

test('keeps a compact heading without the hero, attention panel or CRM (CRM has its own page)', () => {
  render(<AdminPage overview={overview} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
  expect(screen.getByText('October 2026 / UTC')).toBeInTheDocument();
  expect(screen.queryByText('LEARNING INTELLIGENCE')).not.toBeInTheDocument();
  expect(screen.queryByText(/Learning overview/)).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Needs attention' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'CRM dashboard' })).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Platform overview' })).toBeInTheDocument();
});

test('preserves four summary groups, all sixteen metrics and their management links', () => {
  render(<AdminPage overview={overview} />);
  const destinations = [
    ['Trainee', '/admin/trainee-directory'],
    ['Trainer', '/admin/trainers'],
    ['Batch', '/admin/batches'],
    ['Course', '/admin/training-programs'],
  ];
  destinations.forEach(([name, href]) => {
    const section = screen.getByRole('region', { name });
    expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(4);
    expect(within(section).getByRole('link', { name: `Manage ${name}` })).toHaveAttribute(
      'href',
      href
    );
  });
  expect(
    within(screen.getByRole('region', { name: 'Trainee' })).getByText('0')
  ).toBeInTheDocument();
  expect(screen.queryByText('Archived Courses')).not.toBeInTheDocument();
});
