const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup } = require('@testing-library/react');
const userEvent = require('@testing-library/user-event').default;
require('@testing-library/jest-dom');
// Mantine selects and nested dialogs need extra time on the local Windows runner.
jest.setTimeout(20000);
const { MantineProvider } = require('@mantine/core');
const { ModalsProvider } = require('@mantine/modals');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const Management = require('../../components/admin/TraineeManagement.tsx').default;
const { renewalDate } = require('../../components/admin/TraineeManagement.tsx');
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
const profile = {
  firstName: 'Test',
  lastName: 'Trainee',
  dateOfBirth: '2000-01-01',
  gender: 'Other',
  nationality: 'Indian',
  country: 'India',
};
const data = {
  user: {
    id: 'local|test',
    name: 'Test Trainee',
    email: 'test@example.test',
    traineeId: 'FSI100',
    blocked: false,
  },
  profile,
  manualHold: false,
  holdReason: '',
  history: [],
  courses: [
    { id: 1, title: 'Web' },
    { id: 2, title: 'Data' },
  ],
  batches: [
    { id: 11, name: 'Web morning', trainingProgramId: 1, status: 'UPCOMING' },
    { id: 22, name: 'Data morning', trainingProgramId: 2, status: 'RUNNING' },
  ],
  enrollments: [],
};
function mount(payload = data) {
  global.fetch = jest.fn().mockImplementation(async (url, options) => ({
    ok: true,
    json: async () =>
      url.includes('user-activity')
        ? { items: [], nextCursor: null }
        : url.includes('assignment-warnings')
        ? { warnings: [], total: 0, basis: 'Date-range check only.' }
        : options.method === 'GET'
        ? payload
        : { message: 'Saved successfully' },
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(
        MantineProvider,
        {},
        React.createElement(
          ModalsProvider,
          {},
          React.createElement(Management, { email: 'test@example.test' })
        )
      )
    )
  );
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
  jest.restoreAllMocks();
});

test('profile exposes required fields and saves their values', async () => {
  mount();
  for (const label of [
    'First Name',
    'Last Name',
    'Date of Birth',
    'Gender',
    'Nationality',
    'Country',
  ])
    expect(await screen.findByLabelText(new RegExp(label))).toBeRequired();
  fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: 'Updated' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      '/api/admin/trainee-management/profile',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          userId: 'local|test',
          profile: { ...profile, firstName: 'Updated' },
        }),
      })
    )
  );
  const saved = await screen.findByText(/Saved successfully/);
  expect(saved.closest('[role="status"]')).toBeInTheDocument();
});

test('course selection filters batches and enrollment sends the selected IDs', async () => {
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByLabelText(/^Course/));
  await user.click(screen.getByRole('option', { name: 'Web' }));
  await user.click(screen.getByLabelText('Batch (optional)'));
  expect(screen.queryByRole('option', { name: /Data morning/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: /Web morning/ }));
  await user.click(screen.getByRole('button', { name: 'Enroll trainee' }));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        ([path, options]) =>
          path.endsWith('/enrollments') && JSON.parse(options.body).trainingBatchId === 11
      )
    ).toBe(true)
  );
});

test('manual hold needs confirmation and sends a reason without touching expiry', async () => {
  mount();
  fireEvent.change(await screen.findByRole('textbox', { name: 'Reason for access change' }), {
    target: { value: 'Payment review' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Place on hold' }));
  expect(await screen.findByRole('dialog', { name: 'Confirm change' })).toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url.endsWith('/hold'))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      '/api/admin/trainee-management/hold',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ userId: 'local|test', manualHold: true, reason: 'Payment review' }),
      })
    )
  );
});

test('renewal preserves the identity-block warning and reports API errors', async () => {
  mount({
    ...data,
    user: { ...data.user, blocked: true },
    enrollments: [
      {
        id: 5,
        trainingProgramId: 1,
        title: 'Web',
        enrolledAt: '2025-01-01',
        expiresAt: '2025-07-01',
        trainingBatchId: 11,
        accessStatus: 'Expired',
        progressPct: 60,
      },
    ],
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Renew' }));
  expect(screen.getByText(/Holds and identity blocks stay in place/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/^New expiry date/), { target: { value: '2028-01-01' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), {
    target: { value: 'Renewed' },
  });
  fetch.mockImplementation(async () => ({
    ok: false,
    json: async () => ({ message: 'This batch is full' }),
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm renewal' }));
  await waitFor(() => expect(screen.getAllByText('This batch is full').length).toBeGreaterThan(0));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('renewal date clamps month end rather than rolling into March', () => {
  expect(renewalDate('2030-08-31T00:00:00Z')).toBe('2031-02-28');
});
