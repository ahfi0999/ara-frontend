import { withPageAuthRequired as sessionPage, safeReturnTo } from './auth/server';
import type { GetServerSideProps } from 'next';
import { PageAccessDenied } from './auth-utils';

const SIGNED_OUT = ['ERR_EXPIRED_ACCESS_TOKEN', 'ERR_MISSING_REFRESH_TOKEN', 'ERR_MISSING_SESSION'];

/** Keep the session gate; render permission denials as an access page. */
export function withPageAuthRequired<P extends Record<string, any> = Record<string, any>>(
  options: { getServerSideProps?: GetServerSideProps<P>; returnTo?: string } = {}
) {
  const getServerSideProps: GetServerSideProps<P> = async context => {
    try {
      return options.getServerSideProps ? await options.getServerSideProps(context) : { props: {} as P };
    } catch (error) {
      // The session ended while the page was loading (idle timeout, password change, block).
      // Go through sign-in and come back, rather than rendering a server error.
      if (error && typeof error === 'object' && 'code' in error && SIGNED_OUT.includes(String(error.code))) {
        const returnTo = safeReturnTo(context?.resolvedUrl);
        const destination = '/api/auth/login' + (returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '');
        return { redirect: { destination, permanent: false } };
      }
      if (error instanceof PageAccessDenied) {
        return { redirect: { destination: '/unauthorized', permanent: false } };
      }
      throw error;
    }
  };
  return sessionPage({ ...options, getServerSideProps });
}
