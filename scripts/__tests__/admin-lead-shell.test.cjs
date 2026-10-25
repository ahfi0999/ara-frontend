const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup } = require('@testing-library/react');
require('@testing-library/jest-dom');
const { useQueryClient } = require('@tanstack/react-query');
const { confirmAction } = require('../../lib/confirm-action.tsx');
jest.setTimeout(20000);

jest.mock('@auth0/nextjs-auth0/client', () => ({
  UserProvider: ({ children }) => children,
  useUser: () => ({ user: { name: 'Test Admin' } }),
}));
jest.mock('../../components/Logo', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/AdminSideNav', () => ({
  __esModule: true,
  default: ({ onToggle }) => React.createElement('button', { onClick: onToggle }, 'Toggle sidebar'),
}));
jest.mock('@crm/lib/navigation', () => ({ usePathname: () => '/' }), { virtual: true });
jest.mock(
  '@crm/lib/link',
  () => ({
    __esModule: true,
    default: ({ children, ...props }) => React.createElement('a', props, children),
  }),
  { virtual: true }
);
jest.mock('../../features/lead-management/components/shell/NotificationProvider', () => ({
  NotificationProvider: ({ children }) => children,
}));
jest.mock('../../features/lead-management/components/shell/NotificationToaster', () => ({
  NotificationToaster: () => null,
}));
const {
  AppShellClient,
} = require('../../features/lead-management/components/shell/AppShellClient.tsx');

window.matchMedia = jest.fn(() => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
}));
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const clients = new Set();
function Probe() {
  const client = useQueryClient();
  clients.add(client);
  return React.createElement(
    React.Fragment,
    {},
    React.createElement('span', {}, 'Workspace content'),
    React.createElement(
      'button',
      {
        onClick: () => {
          void confirmAction('Clear the configuration?', 'Clear');
        },
      },
      'Confirm workspace action'
    )
  );
}
function mount() {
  return render(
    React.createElement(
      AppShellClient,
      {
        currentUser: null,
        summary: { overall: { total: 0 } },
        recentRuns: [],
      },
      React.createElement(Probe)
    )
  );
}
afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.clear();
  jest.restoreAllMocks();
});

test('real admin header and search render without an outer Pages Router provider', () => {
  mount();
  expect(
    screen.getByRole('button', { name: 'Search trainees, trainers, batches and courses' })
  ).toBeVisible();
  expect(screen.getByText('Workspace content')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
  expect(clients.size).toBe(1);
});

test('CRM workspace provides shared confirmations without the Pages Router provider', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm workspace action' }));
  expect(await screen.findByRole('dialog', { name: 'Confirm change' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Confirm change' })).not.toBeInTheDocument()
  );
});

test('search in Lead Management requests and displays all four LMS categories', async () => {
  const groups = Object.fromEntries(
    ['trainees', 'trainers', 'batches', 'courses'].map((category) => [
      category,
      [
        {
          id: category,
          label: `Found ${category}`,
          detail: 'Test result',
          href: `/admin/${category}`,
        },
      ],
    ])
  );
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ groups, hasMore: {} }) });
  mount();
  fireEvent.click(
    screen.getByRole('button', { name: 'Search trainees, trainers, batches and courses' })
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Search all four categories' }), {
    target: { value: 'test' },
  });
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      '/api/admin/search?q=test',
      expect.objectContaining({ cache: 'no-store' })
    )
  );
  for (const category of Object.keys(groups)) {
    expect(
      await screen.findByRole('link', { name: new RegExp(`Found ${category}`) })
    ).toHaveAttribute('href', `/admin/${category}`);
  }
});

test('new shell mounts receive separate query caches', () => {
  mount().unmount();
  mount();
  expect(clients.size).toBe(2);
});
