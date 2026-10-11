import { withPageAuthRequired as auth0Page } from '@auth0/nextjs-auth0';
import type { GetServerSideProps } from 'next';
import { PageAccessDenied } from './auth-utils';

/** Preserve Auth0's session gate; render permission denials as an access page. */
export function withPageAuthRequired<P extends Record<string, any> = Record<string, any>>(
  options: { getServerSideProps?: GetServerSideProps<P>; returnTo?: string } = {}
) {
  const getServerSideProps: GetServerSideProps<P> = async context => {
    try {
      return options.getServerSideProps ? await options.getServerSideProps(context) : { props: {} as P };
    } catch (error) {
      // The session cookie can outlive its API token. Re-enter Auth0's normal
      // login flow rather than rendering a server error or using an expired token.
      if (error && typeof error === 'object' && 'code' in error &&
          ['ERR_EXPIRED_ACCESS_TOKEN', 'ERR_MISSING_REFRESH_TOKEN'].includes(String(error.code))) {
        return { redirect: { destination: '/api/auth/login', permanent: false } };
      }
      if (error instanceof PageAccessDenied) {
        return { redirect: { destination: '/unauthorized', permanent: false } };
      }
      throw error;
    }
  };
  return auth0Page({ ...options, getServerSideProps });
}
