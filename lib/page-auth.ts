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
      if (error instanceof PageAccessDenied) {
        return { redirect: { destination: '/unauthorized', permanent: false } };
      }
      throw error;
    }
  };
  return auth0Page({ ...options, getServerSideProps });
}
