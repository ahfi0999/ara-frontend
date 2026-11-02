const React = require('react');
const { render, screen, fireEvent, cleanup } = require('@testing-library/react');
require('@testing-library/jest-dom');
const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const LeadManagementError = require('../../app/admin/lead-management/error.tsx').default;

afterEach(cleanup);

test('service errors provide a safe retry and dashboard exit without leaking details', () => {
  const reset = jest.fn();
  render(
    React.createElement(LeadManagementError, {
      error: new Error('private upstream configuration'),
      reset,
    })
  );
  expect(screen.getByRole('alert')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Lead Management could not load' })).toBeVisible();
  expect(screen.queryByText(/private upstream configuration/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Return to dashboard' })).toHaveAttribute(
    'href',
    '/admin'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(reset).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
});
