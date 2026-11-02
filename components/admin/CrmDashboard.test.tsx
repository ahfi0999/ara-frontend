import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import CrmDashboard from './CrmDashboard';
import type { SummaryResponse } from '../../features/lead-management/lib/types';

const summary: SummaryResponse = {
  overall: {
    total: 1234,
    hot: 30,
    warm: 204,
    cold: 1000,
    hotOvernight: 2,
    pendingApprovals: 7,
    liveAgents: 1,
  },
  byStage: [
    { stage: 'new', count: 20, deal_value_sum: null },
    { stage: 'won', count: 5, deal_value_sum: '50000' },
  ],
  cases: { open: 9, overdue: 3 },
};
const originalFetch = global.fetch;
let client: QueryClient;

function mount() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(
    <QueryClientProvider client={client}>
      <CrmDashboard />
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  client.clear();
  global.fetch = originalFetch;
});

test('shows loading without fabricated zero metrics', () => {
  global.fetch = jest.fn(() => new Promise<Response>(() => {}));
  mount();
  expect(screen.getByRole('status', { name: 'Loading CRM dashboard' })).toBeInTheDocument();
  expect(screen.queryByText('Total leads')).not.toBeInTheDocument();
});

test('renders CRM figures and valid workspace navigation from the summary', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => summary });
  mount();
  const total = await screen.findByRole('link', { name: /Total leads/ });
  expect(within(total).getByText('1,234')).toBeInTheDocument();
  expect(total).toHaveAttribute('href', '/admin/lead-management/leads');
  expect(screen.getByRole('link', { name: 'View pipeline' })).toHaveAttribute(
    'href',
    '/admin/lead-management/pipeline'
  );
  expect(screen.getByRole('link', { name: 'Review cases' })).toHaveAttribute(
    'href',
    '/admin/lead-management/cases'
  );
  expect(screen.getByRole('progressbar', { name: 'New: 20 leads' })).toHaveAttribute(
    'aria-valuenow',
    '80'
  );
  expect(screen.getByRole('progressbar', { name: 'Won: 5 leads' })).toHaveAttribute(
    'aria-valuenow',
    '20'
  );
  expect(global.fetch).toHaveBeenCalledWith(
    '/admin/lead-management/api/summary',
    expect.objectContaining({
      cache: 'no-store',
      credentials: 'same-origin',
    })
  );
});

test('shows unavailable state and lets the user retry', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, json: async () => summary });
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('CRM data is temporarily unavailable');
  expect(screen.queryByText('Total leads')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('link', { name: /Total leads/ })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('renders an empty CRM without invalid pipeline percentages', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      overall: {
        total: 0,
        hot: 0,
        warm: 0,
        cold: 0,
        hotOvernight: 0,
        pendingApprovals: 0,
        liveAgents: 0,
      },
      byStage: [],
      cases: { open: 0, overdue: 0 },
    }),
  });
  mount();
  expect(await screen.findByText('No leads in the pipeline yet.')).toBeInTheDocument();
  expect(screen.getByText(/No leads recorded yet/)).toBeInTheDocument();
  screen.getAllByRole('progressbar').forEach((bar) => {
    expect(bar).toHaveAttribute('aria-valuenow', '0');
  });
});

test('does not turn missing or malformed metrics into zeros or chart segments', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ overall: { total: null, hot: 'invalid' }, cases: {}, byStage: null }),
  });
  mount();
  const total = await screen.findByRole('link', { name: /Total leads/ });
  expect(within(total).getByText('Unavailable')).toBeInTheDocument();
  expect(screen.getByText('Pipeline distribution unavailable.')).toBeInTheDocument();
  expect(screen.getByText('Temperature distribution unavailable.')).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByText(/No leads recorded yet/)).not.toBeInTheDocument();
});

test('exposes a real-data chart summary and safely formats long counts', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      ...summary,
      overall: { ...summary.overall, total: 1234567890 },
    }),
  });
  mount();
  const total = await screen.findByRole('link', { name: /Total leads/ });
  expect(within(total).getByText('1,234,567,890')).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /Hot 30, Warm 204, Cold 1,000. Classified total 1,234/ })
  ).toBeInTheDocument();
});
