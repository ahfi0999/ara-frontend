const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup, within } = require('@testing-library/react');
require('@testing-library/jest-dom');
const { MantineProvider } = require('@mantine/core');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
// Mantine modal/select mounting is slower on the local Windows test runner.
jest.setTimeout(15000);
jest.mock('next/router', () => ({ useRouter: () => mockRouter }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: React.forwardRef(({ href, children, ...props }, ref) =>
    React.createElement('a', { ...props, href, ref }, children)
  ),
}));
jest.mock('../../layouts/admin-layout.tsx', () => ({
  __esModule: true,
  default: ({ children, title, actionButton }) =>
    React.createElement(
      'main',
      {},
      React.createElement('h1', {}, title),
      React.createElement('header', {}, actionButton),
      children
    ),
}));
jest.mock('../../lib/page-auth.ts', () => ({
  withPageAuthRequired: (options) => options.getServerSideProps,
}));
jest.mock('../../lib/auth-utils.tsx', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../../lib/backend.ts', () => ({ backendForPage: jest.fn() }));
jest.mock('../../lib/http-client.ts', () => ({ __esModule: true, default: { put: jest.fn() } }));
jest.mock('../../lib/notify.tsx', () => ({ notify: jest.fn() }));
const mockRouter = {
  query: {},
  asPath: '/admin/trainers',
  replace: jest.fn().mockResolvedValue(true),
};
const TrainersPage = require('../../pages/admin/trainers.tsx').default;
const TraineesPage = require('../../pages/admin/trainee-directory.tsx').default;
const http = require('../../lib/http-client.ts').default;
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
const trainers = [
  {
    value: 'trainer-1',
    label: 'Asha Rao',
    email: 'asha@example.test',
    status: 'Active',
    phone: '+91 1234567890',
    address: '12 Test Street',
    assignedCourses: [{ value: '1', label: 'Web Development' }],
    runningBatches: [{ value: '2', label: 'Morning cohort' }],
    completedBatches: [{ value: '3', label: 'Spring cohort' }],
  },
  {
    value: 'trainer-2',
    label: 'Ben Smith',
    email: 'ben@example.test',
    status: 'Inactive',
    assignedCourses: [],
    runningBatches: [],
    completedBatches: [],
  },
  {
    value: 'trainer-3',
    label: 'Chris Lee',
    status: 'Blocked',
    assignedCourses: [],
    runningBatches: [],
    completedBatches: [],
  },
];
const props = {
  trainers,
  programs: [{ value: '1', label: 'Web Development' }],
  batches: [{ value: '2', label: 'Morning cohort' }],
  profiles: [
    {
      userId: 'trainer-1',
      bio: 'Web trainer',
      expertise: ['React'],
      active: true,
      programAssignments: [{ trainingProgramId: 1 }],
      batchAssignments: [{ trainingBatchId: 2 }],
    },
  ],
};
const clients = [];
function mount(component = React.createElement(TrainersPage, props)) {
  global.fetch = jest.fn(async (url) => ({
    ok: true,
    json: async () =>
      url.includes('user-activity')
        ? { items: [], nextCursor: null }
        : { warnings: [], total: 0, basis: 'Date-range check only.' },
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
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
  // List filters are kept for the tab session; start each test fresh.
  sessionStorage.clear();
  clients.splice(0).forEach((client) => client.clear());
  mockRouter.query = {};
  jest.clearAllMocks();
});
test('trainer directory has top Search and Add, no table or always-visible editor', () => {
  mount();
  const header = document.querySelector('header');
  expect(within(header).getByRole('button', { name: 'Search' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(within(header).getByRole('link', { name: 'Add' })).toHaveAttribute(
    'href',
    '/admin/trainers/create'
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Profile biography')).not.toBeInTheDocument();
  const status = screen.getByRole('group', { name: 'Directory status' });
  expect(
    within(status)
      .getAllByRole('button')
      .map((b) => b.textContent)
  ).toEqual(['All3', 'Active1', 'Inactive1', 'Blocked1']);
});
test('search finds email and phone, opens complete profile and preserves existing editor save', async () => {
  http.put.mockResolvedValue({});
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  const input = screen.getByLabelText('Search trainers');
  fireEvent.change(input, { target: { value: 'asha@example.test' } });
  expect(screen.queryByText('Ben Smith')).not.toBeInTheDocument();
  fireEvent.change(input, { target: { value: '1234567890' } });
  fireEvent.click(screen.getByRole('button', { name: 'View profile for Asha Rao' }));
  const profile = await screen.findByRole('dialog');
  for (const value of [
    'Name',
    'Address',
    'Phone Number',
    'Email ID',
    '12 Test Street',
    '+91 1234567890',
  ])
    expect(within(profile).getByText(value)).toBeInTheDocument();
  expect(within(profile).getByRole('region', { name: 'Assigned courses' })).toHaveTextContent(
    'Web Development'
  );
  expect(
    within(profile).getByRole('region', { name: 'Currently running batches' })
  ).toHaveTextContent('Morning cohort');
  expect(within(profile).getByRole('region', { name: 'Completed batches' })).toHaveTextContent(
    'Spring cohort'
  );
  fireEvent.click(within(profile).getByRole('button', { name: 'Edit profile & assignments' }));
  expect(screen.getByLabelText('Profile biography')).toHaveValue('Web trainer');
  fireEvent.change(screen.getByLabelText('Profile biography'), {
    target: { value: 'Updated bio' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save Profile & Assignments' }));
  await waitFor(() =>
    expect(http.put).toHaveBeenCalledWith('/api/trainers', {
      userId: 'trainer-1',
      bio: 'Updated bio',
      phone: '+91 1234567890',
      address: '12 Test Street',
      expertise: ['React'],
      active: true,
      trainingProgramIds: [1],
      trainingBatchIds: [2],
    })
  );
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/admin/trainers'));
});
test('inactive filter and search combine, missing contacts and empty assignments are explicit', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: /^Inactive / }));
  expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View profile for Ben Smith' }));
  const profile = await screen.findByRole('dialog');
  expect(within(profile).getAllByText('Not provided')).toHaveLength(2);
  expect(within(profile).getAllByText('None assigned.')).toHaveLength(3);
});
test('global-search deep link opens the requested trainer profile', async () => {
  mockRouter.query = { userId: 'trainer-1' };
  mount();
  expect(await screen.findByRole('dialog')).toHaveTextContent('12 Test Street');
});
test('no-match search can be cleared and empty directory explains Add', () => {
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  fireEvent.change(screen.getByLabelText('Search trainers'), { target: { value: 'unknown' } });
  expect(screen.getByText('No trainers match these filters.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.getByText('Asha Rao')).toBeInTheDocument();
  view.unmount();
  mount(React.createElement(TrainersPage, { ...props, trainers: [] }));
  expect(screen.getByText('No trainers yet. Use Add to create a trainer.')).toBeInTheDocument();
});
test('trainee page has one top-right Add and Search reveals its search field', () => {
  mount(React.createElement(TraineesPage, { trainees: [], initialSearch: '', initialStatus: '' }));
  const header = document.querySelector('header');
  expect(screen.getAllByRole('link', { name: 'Add' })).toHaveLength(1);
  expect(within(header).getByRole('link', { name: 'Add' })).toHaveAttribute(
    'href',
    '/admin/trainees/create-user'
  );
  expect(screen.queryByLabelText('Search trainees')).not.toBeInTheDocument();
  fireEvent.click(within(header).getByRole('button', { name: 'Search' }));
  expect(screen.getByLabelText('Search trainees')).toBeInTheDocument();
});
