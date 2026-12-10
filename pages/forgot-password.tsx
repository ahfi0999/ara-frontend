import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Alert, Button, TextInput } from '@mantine/core';
import { IconAlertCircle, IconArrowLeft, IconMailCheck } from '@tabler/icons-react';
import styles from '../styles/login.module.css';
import AuthShell from '../components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState(typeof router.query.email === 'string' ? router.query.email : '');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // A direct visit to /forgot-password?email=... only has the query after hydration.
  useEffect(() => {
    if (router.isReady && typeof router.query.email === 'string') setEmail((current) => current || String(router.query.email));
  }, [router.isReady, router.query.email]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/password/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.error || 'The request could not be sent. Try again.');
      else setSentTo(email.trim());
    } catch {
      setError('The sign-in service is not reachable. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <p className={styles.contact}>
      <Link href="/" className={styles.forgot}>
        <IconArrowLeft size={14} aria-hidden style={{ verticalAlign: '-2px', marginRight: 4 }} />
        Back to sign in
      </Link>
    </p>
  );

  if (sentTo) {
    return (
      <AuthShell title="Check your email" pageTitle="Reset password" footer={back}>
        <Alert icon={<IconMailCheck size={18} />} color="teal" radius="md" mt={24}>
          If an account uses <strong>{sentTo}</strong>, we have sent it a link to choose a new password. The link
          works for 1 hour.
        </Alert>
        <p className={styles.hint}>
          Nothing arrived after a few minutes? Check your spam folder, or ask your trainer or administrator.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      pageTitle="Reset password"
      intro="Enter the email you sign in with. We will send you a link to choose a new password."
      footer={back}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {error && (
          <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" role="alert">
            {error}
          </Alert>
        )}
        <TextInput
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={e => setEmail(e.currentTarget.value)}
          size="md"
          required
          autoFocus
        />
        <Button type="submit" fullWidth size="md" className={styles.primary} loading={busy} disabled={!email.trim()}>
          Send reset link
        </Button>
      </form>
    </AuthShell>
  );
}
