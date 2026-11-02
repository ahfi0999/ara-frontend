const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup } = require('@testing-library/react');
require('@testing-library/jest-dom');
// Allow Mantine form mounting on the local Windows runner.
jest.setTimeout(20000);
const { MantineProvider } = require('@mantine/core');

jest.mock('next/router', () => ({
  useRouter: () => ({
    push: mockPush,
    asPath: '/admin/trainees/create-user',
    events: { on: jest.fn(), off: jest.fn(), emit: jest.fn() },
  }),
}));
jest.mock('../../layouts/admin-layout.tsx', () => ({
  __esModule: true,
  default: ({ children, title }) =>
    React.createElement('main', {}, React.createElement('h1', {}, title), children),
}));
jest.mock('../../lib/page-auth.ts', () => ({
  withPageAuthRequired: (options) => options.getServerSideProps,
}));
jest.mock('../../lib/auth-utils.tsx', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../../lib/backend.ts', () => ({ backendForPage: jest.fn() }));
jest.mock('../../lib/http-client.ts', () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock('../../lib/notify.tsx', () => ({ notify: jest.fn() }));
jest.mock('../../components/admin/TraineeProfileFields.tsx', () => ({
  __esModule: true,
  default: () => React.createElement('div', {}, 'Trainee profile fields'),
  emptyProfile: {},
}));

const mockPush = jest.fn();
const page = require('../../pages/admin/trainees/create-user.tsx');
const trainerPage = require('../../pages/admin/trainers/create.tsx');
const { backendForPage } = require('../../lib/backend.ts');
const { checkAuthorizationForPage } = require('../../lib/auth-utils.tsx');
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

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});

test.each([
  ['trainer', trainerPage.getServerSideProps],
  ['trainee', page.getServerSideProps],
])(
  '%s creation loads only its role and keeps the creation permission check',
  async (role, getProps) => {
    backendForPage.mockResolvedValue([
      { id: 'r-admin', name: 'admin' },
      { id: 'r-trainer', name: 'Trainer' },
      { id: 'r-trainee', name: 'learner' },
    ]);
    const context = {};
    const result = await getProps(context);
    expect(checkAuthorizationForPage).toHaveBeenCalledWith(context, 'create:users');
    expect(result.props).toEqual({
      creationRole: role,
      roles: [{ id: `r-${role}`, name: role }],
    });
  }
);

test('trainer creation fixes the account type and returns to the trainers tab', async () => {
  http.post.mockResolvedValue({ data: {} });
  render(
    React.createElement(
      MantineProvider,
      {},
      React.createElement(page.default, {
        creationRole: 'trainer',
        roles: [{ id: 'r-trainer', name: 'trainer' }],
      })
    )
  );
  expect(screen.getByRole('textbox', { name: 'Account type' })).toHaveValue('Trainer');
  expect(screen.getByRole('textbox', { name: 'Account type' })).toHaveAttribute('readonly');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByText('Trainee profile fields')).not.toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('John Doe'), {
    target: { value: 'Example Trainer' },
  });
  fireEvent.change(screen.getByPlaceholderText('user@example.com'), {
    target: { value: 'trainer@example.test' },
  });
  fireEvent.change(screen.getByPlaceholderText('Must be at least 8 characters'), {
    target: { value: 'Test-only-password1!' },
  });
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+91 1234567890' } });
  fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'Test Street' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Create Trainer' }).closest('form'));
  await waitFor(() =>
    expect(http.post).toHaveBeenCalledWith('/api/users/create', {
      name: 'Example Trainer',
      email: 'trainer@example.test',
      password: 'Test-only-password1!',
      roleId: 'r-trainer',
      phone: '+91 1234567890',
      address: 'Test Street',
    })
  );
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/admin/trainers'));
});

test('missing trainer role disables account creation', () => {
  render(
    React.createElement(
      MantineProvider,
      {},
      React.createElement(page.default, { creationRole: 'trainer', roles: [] })
    )
  );
  expect(screen.getByRole('button', { name: 'Create Trainer' })).toBeDisabled();
  expect(screen.getByText(/Trainer role is not configured/)).toBeInTheDocument();
});

test('trainee creation retains its required profile fields and directory link', () => {
  render(
    React.createElement(
      MantineProvider,
      {},
      React.createElement(page.default, {
        creationRole: 'trainee',
        roles: [{ id: 'r-trainee', name: 'trainee' }],
      })
    )
  );
  expect(screen.getByRole('textbox', { name: 'Account type' })).toHaveValue('Trainee');
  expect(screen.getByText('Trainee profile fields')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Trainee' })).toHaveAttribute(
    'href',
    '/admin/trainee-directory'
  );
});
