import { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { TextInput, Button } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { getHomeForPage } from '../lib/auth-utils';
import account from '../lib/data/account';
import styles from '../styles/login.module.css';
import Logo from '../components/Logo';
import { Eyebrow } from '../components/ui/Patterns';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  return (
    <div className={styles.page}>
      <section className={styles.art} aria-label="Fiona learning portal">
        <div className={styles.brand}>
          <Logo width={112} height={56} href="/" />
        </div>
        <div className={styles.copy}>
          <Eyebrow>{account.name} learning portal</Eyebrow>
          <h1>
            Learn something new <span className={styles.underline}>every day</span>
          </h1>
          <p>
            One sign-in for admins, trainers and trainees. Your account opens the right workspace.
          </p>
          <ul className={styles.roles} aria-label="Workspaces">
            <li>Admin</li>
            <li>Trainer</li>
            <li>Trainee</li>
          </ul>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.illustration} src="/img/hero-illustration.png" alt="" />
      </section>
      <section className={styles.panel} aria-labelledby="login-title">
        <div className={styles.card}>
          <h2 id="login-title">Welcome back</h2>
          <p>Sign in to your admin, trainer, or trainee workspace with your Fiona account.</p>
          <form className={styles.form} action="/api/auth/login" method="get">
            <TextInput
              label="Email Address"
              name="login_hint"
              autoComplete="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              size="md"
              required
            />
            <Button
              type="submit"
              fullWidth
              size="md"
              className={styles.primary}
              rightIcon={<IconArrowRight size={15} aria-hidden />}
            >
              Continue to sign in
            </Button>
          </form>
          <p className={styles.hint}>
            You’ll enter your password on the secure sign-in page. Your account determines which
            workspace opens.
          </p>
          <p className={styles.contact}>
            Don&apos;t have an account yet?{' '}
            <a href={account.contactPage} target="_blank" rel="noreferrer">
              Contact Fiona Admissions
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}

export const getServerSideProps = async (context: GetServerSidePropsContext) => {
  const session = await getSession(context.req, context.res);
  if (session?.user) {
    return { redirect: { destination: await getHomeForPage(context), permanent: false } };
  }
  return { props: {} };
};
