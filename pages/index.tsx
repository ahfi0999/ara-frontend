import { useState, type FormEvent } from 'react';
import type { GetServerSidePropsContext } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Alert, Button, PasswordInput, TextInput } from '@mantine/core';
import { IconAlertCircle, IconArrowRight, IconInfoCircle } from '@tabler/icons-react';
import { getSession } from '../lib/auth/server';
import { getHomeForPage } from '../lib/auth-utils';
import account from '../lib/data/account';
import styles from '../styles/login.module.css';
import AuthShell from '../components/auth/AuthShell';
import TwoStepSignIn, { type TwoStepChallenge } from '../components/auth/TwoStepSignIn';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(typeof router.query.email === 'string' ? router.query.email : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [twoStep, setTwoStep] = useState<TwoStepChallenge | null>(null);
  const returnTo = typeof router.query.returnTo === 'string' ? router.query.returnTo : undefined;
  const notice =
    router.query.reason === 'password-set'
      ? 'Your password is saved. Sign in with it.'
      : router.query.reason === 'session-expired'
      ? 'Your session ended. Sign in again to continue.'
      : '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Browsers can fill these boxes without telling the page until the person clicks,
    // so read what is actually in the form, not only what was typed.
    const form = new FormData(event.currentTarget);
    const emailValue = String(form.get('email') || email).trim();
    const passwordValue = String(form.get('password') || password);
    if (!emailValue || !passwordValue) {
      setError('Enter your email address and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailValue, password: passwordValue, returnTo }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Sign-in failed. Try again.');
        setBusy(false);
        return;
      }
      if (data.twoStep) {
        // Right password; the code from the authenticator app comes next.
        setPassword('');
        setBusy(false);
        setTwoStep({ step: data.twoStep, challenge: data.challenge });
        return;
      }
      // A full page load, so every part of the app starts with the new session.
      window.location.assign(data.redirectTo || '/');
    } catch {
      setError('The sign-in service is not reachable. Check your connection and try again.');
      setBusy(false);
    }
  }

  if (twoStep) {
    return <TwoStepSignIn challenge={twoStep} returnTo={returnTo} onRestart={() => setTwoStep(null)} />;
  }

  return (
    <AuthShell
      title="Welcome back"
      intro="Sign in to your admin, trainer, or trainee workspace with your ARA Solutions account."
      footer={
        <p className={styles.contact}>
          Don&apos;t have an account yet?{' '}
          <a href={account.contactPage} target="_blank" rel="noreferrer">
            Contact ARA Solutions
          </a>
        </p>
      }
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {notice && !error && (
          <Alert icon={<IconInfoCircle size={18} />} color="blue" radius="md">
            {notice}
          </Alert>
        )}
        {error && (
          <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" role="alert">
            {error}
          </Alert>
        )}
        <TextInput
          label="Email address"
          name="email"
          autoComplete="username"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={e => setEmail(e.currentTarget.value)}
          size="md"
          required
          autoFocus={!email}
        />
        <div>
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.currentTarget.value)}
            size="md"
            required
            autoFocus={Boolean(email)}
          />
          <Link className={styles.forgot} href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}>
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          fullWidth
          size="md"
          className={styles.primary}
          loading={busy}
          rightIcon={<IconArrowRight size={15} aria-hidden />}
        >
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}

export const getServerSideProps = async (context: GetServerSidePropsContext) => {
  const session = await getSession(context.req, context.res);
  if (session?.user) {
    try {
      return { redirect: { destination: await getHomeForPage(context), permanent: false } };
    } catch (error) {
      // The session ended (idle timeout, password change, block): show the sign-in form.
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
      if (!['ERR_EXPIRED_ACCESS_TOKEN', 'ERR_MISSING_SESSION'].includes(code)) throw error;
    }
  }
  return { props: {} };
};
