import { withPageAuthRequired } from './page-auth';
import { PageAccessDenied } from './auth-utils';

jest.mock('@auth0/nextjs-auth0', () => ({ withPageAuthRequired: (options: any) => options.getServerSideProps }));
jest.mock('./auth-utils', () => ({ PageAccessDenied: class PageAccessDenied extends Error {} }));

test('permission denial redirects without rendering protected page data', async () => {
  const page = withPageAuthRequired({ getServerSideProps: async () => { throw new PageAccessDenied(); } });
  expect(await page({} as any)).toEqual({ redirect: { destination: '/unauthorized', permanent: false } });
});

test('database failures are not disguised as permission denials', async () => {
  const error = new Error('Database unavailable');
  const page = withPageAuthRequired({ getServerSideProps: async () => { throw error; } });
  await expect(page({} as any)).rejects.toThrow(error);
});

test('authorized page results are preserved', async () => {
  const page = withPageAuthRequired({ getServerSideProps: async () => ({ props: { ok: true } }) });
  expect(await page({} as any)).toEqual({ props: { ok: true } });
});

test.each(['ERR_EXPIRED_ACCESS_TOKEN', 'ERR_MISSING_REFRESH_TOKEN'])(
  '%s starts a fresh login instead of crashing or returning protected data', async code => {
    const page = withPageAuthRequired({ getServerSideProps: async () => {
      throw Object.assign(new Error('Token unavailable'), { code });
    } });
    expect(await page({} as any)).toEqual({ redirect: { destination: '/api/auth/login', permanent: false } });
  }
);
