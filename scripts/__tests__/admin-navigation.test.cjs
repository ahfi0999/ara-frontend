const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup, within } = require('@testing-library/react');
const userEvent = require('@testing-library/user-event').default;
require('@testing-library/jest-dom');
// Directory cards and Mantine controls mount slowly on the local Windows runner.
jest.setTimeout(20000);
const { MantineProvider } = require('@mantine/core');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
jest.mock('next/navigation', () => ({ usePathname: jest.fn(() => '/admin') }));
jest.mock('../../components/Logo.tsx', () => ({ __esModule: true, default: () => null }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: React.forwardRef(({ href, children, ...props }, ref) =>
    React.createElement('a', { ...props, href, ref }, children)
  ),
}));
const TraineeList = require('../../components/admin/TraineeList.tsx').default;
const GlobalSearch = require('../../components/admin/AdminGlobalSearch.tsx').default;
const AdminSideNav = require('../../components/AdminSideNav.tsx').default;
const { sidebarPalette } = require('../../theme/sidebar.ts');
const { usePathname } = require('next/navigation');
window.matchMedia = jest.fn().mockImplementation(() => ({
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
const clients = [];
function mount(component) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
    logger: { log() {}, warn() {}, error() {} },
  });
  clients.push(client);
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(MantineProvider, {}, component)
    )
  );
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
  jest.restoreAllMocks();
});
const data = Array.from({ length: 15 }, (_, i) => ({
  id: `auth0|${i}`,
  name: `Person ${i}`,
  email: `person${i}@example.test`,
  traineeId: `FSI${i}`,
  enrolled: 1,
  progressPct: 50,
  trainingCertificates: 0,
  status: i === 14 ? 'Blocked' : i === 13 ? 'Completed' : i === 12 ? 'Inactive' : 'Active',
}));

test.each([false, true])('management has exactly three ordered tabs, collapsed=%s', (collapsed) => {
  usePathname.mockReturnValue('/admin');
  mount(React.createElement(AdminSideNav, { collapsed, onToggle: jest.fn() }));
  const sections = screen.getAllByRole('navigation', { name: 'Management' });
  expect(sections).toHaveLength(1);
  const links = within(sections[0]).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
    'Leads',
    'Trainers',
    'Trainee',
  ]);
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/admin/lead-management/leads',
    '/admin/trainers',
    '/admin/trainee-directory',
  ]);
  expect(screen.queryByRole('link', { name: 'Create User' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'CRM' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Lead Management' })).not.toBeInTheDocument();
});

test('dashboard appearance preserves every ordered navigation destination and bottom collapse', () => {
  usePathname.mockReturnValue('/admin');
  mount(
    React.createElement(AdminSideNav, { collapsed: false, dashboard: true, onToggle: jest.fn() })
  );
  const links = screen
    .getAllByRole('navigation')
    .flatMap((nav) => within(nav).getAllByRole('link'));
  expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
    'Dashboard',
    'Batch Management',
    'Batches',
    'Courses',
    'Reports',
    'Leads',
    'Trainers',
    'Trainee',
    'Email Center',
    'Templates',
    'Email Logs',
    'Slack',
    'Zoom Accounts',
    'Users & Roles',
    'Settings',
  ]);
  expect(links[0]).toHaveAttribute('aria-current', 'page');
  const collapse = screen.getByRole('button', { name: 'Collapse sidebar' });
  expect(
    links[links.length - 1].compareDocumentPosition(collapse) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

test.each([false, true])('sidebar uses the light brand palette, dashboard=%s', (dashboard) => {
  usePathname.mockReturnValue('/admin');
  mount(React.createElement(AdminSideNav, { collapsed: false, dashboard, onToggle: jest.fn() }));
  const main = screen.getByRole('navigation', { name: 'Main' });
  const activeLink = within(main).getByRole('link', { name: 'Dashboard' });
  expect(activeLink).toHaveStyle({
    color: sidebarPalette.accent,
    backgroundColor: sidebarPalette.active,
  });
  expect(within(main).getByRole('link', { name: 'Courses' })).toHaveStyle({
    color: sidebarPalette.text,
  });
  expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveStyle({
    color: sidebarPalette.muted,
  });
});

test.each([
  ['/admin/lead-management/records/123', 'Leads'],
  ['/admin/trainers/create', 'Trainers'],
  ['/admin/trainees/create-user', 'Trainee'],
  ['/admin/trainees/manage-user', 'Trainee'],
])('management stays selected on %s', (pathname, label) => {
  usePathname.mockReturnValue(pathname);
  mount(React.createElement(AdminSideNav, { collapsed: false, onToggle: jest.fn() }));
  expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
  expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
});

test('mobile navigation opens a named drawer and preserves management links', async () => {
  jest.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query === '(max-width: 48em)',
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  }));
  mount(React.createElement(AdminSideNav, { collapsed: false, onToggle: jest.fn() }));
  fireEvent.click(await screen.findByRole('button', { name: 'Open navigation' }));
  const dialog = await screen.findByRole('dialog', { name: 'Navigation' });
  expect(within(dialog).getAllByRole('navigation', { name: 'Management' })).toHaveLength(1);
  const section = within(dialog).getByRole('navigation', { name: 'Management' });
  expect(
    within(section)
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label'))
  ).toEqual(['Leads', 'Trainers', 'Trainee']);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Collapse sidebar' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument()
  );
});

test('trainee creation stays inside its directory', () => {
  mount(React.createElement(TraineeList, { initialData: data }));
  expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute(
    'href',
    '/admin/trainees/create-user'
  );
  expect(screen.queryByRole('link', { name: 'Create User' })).not.toBeInTheDocument();
});

test('trainee status buttons are side-by-side and combine with search', async () => {
  mount(React.createElement(TraineeList, { initialData: data }));
  const user = userEvent.setup();
  const filters = screen.getByRole('group', { name: 'Directory status' });
  for (const name of ['Active', 'Inactive', 'Completed', 'Blocked'])
    expect(
      within(filters).getByRole('button', { name: new RegExp(`^${name} `) })
    ).toBeInTheDocument();
  await user.click(within(filters).getByRole('button', { name: /^Blocked / }));
  expect(screen.getByText('Person 14')).toBeInTheDocument();
  expect(screen.queryByText('Person 0')).not.toBeInTheDocument();
  expect(screen.getByText('1–1 of 1 trainees')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search trainees'), { target: { value: 'Person 0' } });
  expect(screen.getByText('No trainees match these filters.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.getByText('Person 0')).toBeInTheDocument();
  expect(screen.getByText('1–10 of 15 trainees')).toBeInTheDocument();
});

test('each status returns its own records and deep-link search matches an exact ID', () => {
  for (const [status, name] of [
    ['Active', 'Person 0'],
    ['Inactive', 'Person 12'],
    ['Completed', 'Person 13'],
    ['Blocked', 'Person 14'],
  ]) {
    const view = mount(
      React.createElement(TraineeList, { initialData: data, initialStatus: status })
    );
    expect(screen.getByText(name)).toBeInTheDocument();
    view.unmount();
  }
  mount(React.createElement(TraineeList, { initialData: data, initialSearch: 'auth0|14' }));
  expect(screen.getByText('Person 14')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
    'href',
    '/admin/trainees/manage-user?email=person14%40example.test'
  );
});

test('global search groups real responses, supports shortcut and uses supplied destinations', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      groups: {
        trainees: [
          {
            id: '1',
            label: 'Alice',
            detail: 'alice@example.test',
            href: '/admin/trainee-directory?search=auth0%7C1',
          },
        ],
        trainers: [],
        batches: [{ id: '2', label: 'Morning', detail: 'Web', href: '/admin/batches?batchId=2' }],
        courses: [{ id: '3', label: 'Web', detail: 'Course', href: '/admin/training-programs/3' }],
      },
      hasMore: { trainees: false, trainers: false, batches: false, courses: true },
    }),
  });
  mount(React.createElement(GlobalSearch));
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  fireEvent.change(screen.getByLabelText('Search all four categories'), {
    target: { value: 'al' },
  });
  expect(await screen.findByRole('link', { name: /Alice/ })).toHaveAttribute(
    'href',
    '/admin/trainee-directory?search=auth0%7C1'
  );
  expect(screen.getByRole('link', { name: /Morning/ })).toHaveAttribute(
    'href',
    '/admin/batches?batchId=2'
  );
  expect(screen.getByRole('link', { name: /Web Course/ })).toHaveAttribute(
    'href',
    '/admin/training-programs/3'
  );
  for (const name of ['Trainees', 'Trainers', 'Batches', 'Courses'])
    expect(screen.getByRole('region', { name })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText('Search all four categories'), { key: 'ArrowDown' });
  expect(screen.getByRole('link', { name: /Alice/ })).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Search all four categories'), {
    target: { value: 'new term' },
  });
  expect(screen.queryByRole('link', { name: /Alice/ })).not.toBeInTheDocument();
});

test('global search reports failed requests instead of showing empty results', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false });
  mount(React.createElement(GlobalSearch));
  fireEvent.click(screen.getByRole('button', { name: /Search trainees/ }));
  fireEvent.change(screen.getByLabelText('Search all four categories'), {
    target: { value: 'test' },
  });
  expect(await screen.findByText(/Search could not load/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});
