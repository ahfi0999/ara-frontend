import { useEffect } from 'react';
import NextApp, { AppProps, AppContext } from 'next/app';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { UserProvider } from '@auth0/nextjs-auth0/client';
import { ModalsProvider } from '@mantine/modals';
import queryClient from '../lib/query-client';
import theme from '../theme';
import modals from '../lib/modals';
import '../styles/global.css';
import '../styles/fiona-system.css';
import { browserIcon, browserTitle } from '../lib/branding';
import { trackBackTrail } from '../lib/back-trail';
import { trackPointerLight } from '../lib/pointer-light';
import { trackMotion } from '../lib/motion';

export default function App(props: AppProps) {
  const { Component, pageProps } = props;
  const router = useRouter();

  // Remember where the user came from so inner pages can offer "← previous page".
  useEffect(() => trackBackTrail(router), [router]);
  // Soft light that follows the pointer across cards.
  useEffect(() => trackPointerLight(), []);
  // Cards rise in and numbers count up as they come into view.
  useEffect(() => trackMotion(), []);

  return (
    <>
      <Head>
        <title>{browserTitle}</title>
        <meta name="viewport" content="minimum-scale=1, initial-scale=1, width=device-width" />
        <link rel="icon" href={browserIcon} type="image/png" />
      </Head>

      <main>
        <UserProvider>
          <QueryClientProvider client={queryClient}>
            <MantineProvider
              theme={{ ...theme, colorScheme: 'light' }}
              withGlobalStyles
              withNormalizeCSS
            >
              <ModalsProvider modals={modals} modalProps={{ centered: true }}>
                <Component {...pageProps} />
                <Notifications position="bottom-right" />
              </ModalsProvider>
            </MantineProvider>
            <ReactQueryDevtools initialIsOpen={false} />
          </QueryClientProvider>
        </UserProvider>
      </main>
    </>
  );
}

App.getInitialProps = async (appContext: AppContext) => {
  const appProps = await NextApp.getInitialProps(appContext);
  return {
    ...appProps,
  };
};
