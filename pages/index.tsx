import { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { TextInput, Button } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { getHomeForPage } from '../lib/auth-utils';
import account from '../lib/data/account';
import styles from '../styles/login.module.css';
import Logo from '../components/Logo';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  return (
    <div className={styles.page}>
      <header className={styles.brand}>
        <Logo width={176} height={88} href="/" />
      </header>
      <div className={styles.grid}>
        <section className={styles.intro} aria-label="Fiona learning portal">
          <h1>
            Learn
            <br />
            something new
            <br />
            <em>every day</em>
          </h1>
          <svg className={styles.ribbon} viewBox="0 0 850 650" fill="none" aria-hidden="true">
            <defs>
              <linearGradient
                id="ribbon"
                x1="0"
                y1="0"
                x2="800"
                y2="650"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#00AEEF" stopOpacity=".08" />
                <stop offset=".43" stopColor="#40B9F5" stopOpacity=".6" />
                <stop offset=".7" stopColor="#007CB5" stopOpacity=".4" />
                <stop offset="1" stopColor="#00AEEF" stopOpacity=".08" />
              </linearGradient>
            </defs>
            <path
              d="M-80 20C180 380 790 10 740 280C710 510 200 190 270 680"
              stroke="url(#ribbon)"
              strokeWidth="120"
            />
            <path
              d="M-70 130C230 400 790 110 670 380C590 530 220 300 450 720"
              stroke="url(#ribbon)"
              strokeWidth="85"
            />
          </svg>
        </section>
        <section className={styles.card} aria-labelledby="login-title">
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
              rightIcon={<IconArrowRight size={18} />}
            >
              Continue to sign in
            </Button>
            <p>
              You’ll enter your password on the secure sign-in page. Your account determines which
              workspace opens.
            </p>
          </form>
          <p className={styles.contact}>
            Don&apos;t have an account yet?{' '}
            <a href={account.contactPage} target="_blank" rel="noreferrer">
              Contact Fiona Admissions
            </a>
          </p>
        </section>
      </div>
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
