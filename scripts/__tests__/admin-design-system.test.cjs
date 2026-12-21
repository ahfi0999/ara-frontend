const React = require('react');
const { render, screen, fireEvent, cleanup, waitFor } = require('@testing-library/react');
require('@testing-library/jest-dom');
const { MantineProvider, TextInput } = require('@mantine/core');
const { ModalsProvider } = require('@mantine/modals');
const {
  SearchField,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  FormSection,
  StatusBadge,
} = require('../../components/ui/Patterns.tsx');
const MetricCard = require('../../components/ui/MetricCard.tsx').default;
const PageHeader = require('../../components/ui/PageHeader.tsx').default;
const { confirmAction } = require('../../lib/confirm-action.tsx');
jest.setTimeout(20000);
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
afterEach(cleanup);
function mount(children) {
  return render(React.createElement(MantineProvider, {}, children));
}

test('header exposes a single h1 and an accessible current breadcrumb', () => {
  mount(
    React.createElement(PageHeader, {
      title: 'Trainers',
      subtitle: 'Manage trainers',
      breadcrumbs: [
        { title: 'Admin', href: '/admin' },
        { title: 'Trainers', href: '/admin/trainers' },
      ],
    })
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Trainers');
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  expect(screen.getByText('Trainers', { selector: '[aria-current="page"]' })).toBeInTheDocument();
});
test('search, form fields, table and statuses have accessible names', () => {
  mount(
    React.createElement(
      React.Fragment,
      {},
      React.createElement(SearchField, { 'aria-label': 'Search batches' }),
      React.createElement(
        FormSection,
        { title: 'Contact details' },
        React.createElement(TextInput, { label: 'Email', error: 'Enter an email address' })
      ),
      React.createElement(
        DataTable,
        { label: 'Batches' },
        React.createElement(
          'tbody',
          {},
          React.createElement('tr', {}, React.createElement('td', {}, 'Web'))
        )
      ),
      React.createElement(StatusBadge, { status: 'Active' })
    )
  );
  expect(screen.getByRole('searchbox', { name: 'Search batches' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Contact details' })).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('region', { name: 'Batches table' })).toHaveAttribute('tabindex', '0');
  expect(screen.getByRole('table', { name: 'Batches' })).toBeInTheDocument();
  expect(screen.getByText('Active')).toBeInTheDocument();
});
test('async states announce loading and errors and provide retry', () => {
  const retry = jest.fn();
  mount(
    React.createElement(
      React.Fragment,
      {},
      React.createElement(LoadingState, { label: 'Loading trainees' }),
      React.createElement(ErrorState, { message: 'Network unavailable', onRetry: retry }),
      React.createElement(EmptyState, { title: 'No results' })
    )
  );
  expect(screen.getByRole('status', { name: 'Loading trainees' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByText('No results')).toBeInTheDocument();
});
test.each([undefined, null, NaN, Infinity, 'invalid'])(
  'metric invalid value %s renders zero',
  (value) => {
    mount(React.createElement(MetricCard, { label: 'Total trainees', value }));
    expect(screen.getByText('0')).toBeInTheDocument();
  }
);
test('account confirmation requires an explicit decision and cancellation is safe', async () => {
  const decision = jest.fn();
  mount(
    React.createElement(
      ModalsProvider,
      {},
      React.createElement(
        'button',
        { onClick: async () => decision(await confirmAction('Delete this account?', 'Delete')) },
        'Open confirmation'
      )
    )
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open confirmation' }));
  expect(await screen.findByRole('dialog', { name: 'Confirm change' })).toBeInTheDocument();
  expect(decision).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(decision).toHaveBeenCalledWith(false));
});
