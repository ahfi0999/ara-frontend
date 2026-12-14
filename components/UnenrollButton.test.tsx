import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
jest.mock('next/router', () => ({ useRouter: () => ({ replace: jest.fn(), asPath: '/' }) }));
jest.mock('../lib/notify', () => ({ notify: jest.fn() }));
jest.mock('../lib/http-client', () => ({
  __esModule: true,
  default: { post: jest.fn().mockResolvedValue({ data: {} }) },
}));
import UnenrollButton from './UnenrollButton';
import http from '../lib/http-client';

function show(onUnenroll = jest.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <ModalsProvider>
          <UnenrollButton trainingProgramId={3} userId="local|a" userName="Ananya Iyer" onUnenroll={onUnenroll} />
        </ModalsProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
  return onUnenroll;
}

beforeEach(() => jest.clearAllMocks());

test('asks before unenrolling and does nothing on cancel', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Unenroll user from training program' }));
  expect(await screen.findByText(/Ananya Iyer will lose access to this course/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByText(/will lose access/)).not.toBeInTheDocument());
  expect(http.post).not.toHaveBeenCalled();
});

test('unenrolls only after the admin confirms', async () => {
  const onUnenroll = show();
  fireEvent.click(screen.getByRole('button', { name: 'Unenroll user from training program' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Unenroll' }));
  await waitFor(() =>
    expect(http.post).toHaveBeenCalledWith('/api/training-programs/unenroll', {
      userId: 'local|a',
      trainingProgramId: 3,
    })
  );
  await waitFor(() => expect(onUnenroll).toHaveBeenCalled());
});
