import { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '../lib/auth/server';
import { withPageAuthRequired } from '../lib/page-auth';
import { profilePicture } from '../lib/avatar';
import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { TextInput, Button, Avatar, Tabs } from '@mantine/core';
import { IconUserCircle, IconLock, IconCheck, IconX } from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import TwoStepSettings from '../components/account/TwoStepSettings';
import http from '../lib/http-client';
import useRABC from '../hooks/useRABC';
import usePasswordResetMutation from '../hooks/usePasswordResetMutation';
import useUnsavedChangesGuard from '../lib/use-unsaved-changes';
import usePersistentState from '../lib/use-persistent-state';
import { backendForPage } from '../lib/backend';
import ui from '../styles/learner-ui.module.css';
import css from '../styles/profile.module.css';

/**
 * The profile page previously seeded its form with an invented identity
 * ("Alex Morgan", a fake phone number, a fake bio and Student ID #LRN-10248)
 * and its Save button did nothing.
 *
 * It now loads the real sign-in session and saves through PUT /api/update-profile,
 * which is the endpoint that actually persists a name, email and avatar. Fields
 * that have nowhere to be stored - phone, organization, bio, per-user
 * notification toggles - have been removed rather than shown as if they save.
 */

type Props = {
  user: {
    name: string;
    email: string;
    picture: string | null;
    emailVerified: boolean;
  };
  enrolledCount: number;
  traineeId: string | null;
};

function initials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  ).toUpperCase();
}

export default function ProfilePage({ user, enrolledCount, traineeId }: Props) {
  const rabc = useRABC();
  const [activeTab, setActiveTab] = usePersistentState<string | null>(
    'profile-tab',
    'profile-info'
  );
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  // What was last saved, so leaving after a successful save does not warn.
  const [saved, setSaved] = useState({ name: user.name, email: user.email });

  const passwordReset = usePasswordResetMutation(user.email);

  const saveProfile = useMutation({
    mutationFn: async () => {
      // The endpoint parses multipart form data, so send it as such.
      const form = new FormData();
      form.append('name', name);
      form.append('email', email);
      const res = await http.put('/api/update-profile', form);
      return res.data;
    },
    onSuccess: () => {
      setSaved({ name, email });
      notifications.show({
        title: 'Profile updated.',
        message: 'Your changes have been saved.',
        color: 'teal',
        icon: <IconCheck />,
      });
    },
    onError: () => {
      notifications.show({
        title: 'Could not save your profile.',
        message: 'Please try again later.',
        color: 'red',
        icon: <IconX />,
      });
    },
  });

  const dirty = name !== user.name || email !== user.email;
  useUnsavedChangesGuard(name !== saved.name || email !== saved.email);

  return (
    <FionaLayout
      eyebrow="Account"
      title="Account & Profile Settings"
      subtitle="Manage your personal information and security preferences."
    >
      <div className={css.grid}>
        <aside className={`${ui.card} ${css.profileCard}`} aria-label="Your account">
          <Avatar
            src={profilePicture(user.picture)}
            size={96}
            radius={999}
            className={css.avatar}
            styles={{
              placeholder: {
                background: 'var(--ui-primary)',
                color: '#fff',
                fontSize: 32,
                fontWeight: 700,
              },
            }}
          >
            {initials(user.name || user.email) || null}
          </Avatar>
          {traineeId && <p className={css.traineeId}>Trainee ID: {traineeId}</p>}
          <h2 className={css.name}>{user.name || user.email}</h2>
          {user.emailVerified && (
            <p className={css.verified}>
              <span className={ui.pill} data-tone="green">
                Email verified
              </span>
            </p>
          )}
          <p className={css.detail}>{user.email}</p>
          {rabc.check('read:my-training') && (
            <p className={css.detail}>
              Enrolled in {enrolledCount}{' '}
              {enrolledCount === 1 ? 'training program' : 'training programs'}
            </p>
          )}
        </aside>

        <Tabs value={activeTab} onTabChange={setActiveTab} className={css.tabs}>
          <Tabs.List aria-label="Profile sections">
            <Tabs.Tab value="profile-info" icon={<IconUserCircle size={16} />}>
              Profile Information
            </Tabs.Tab>
            <Tabs.Tab value="security" icon={<IconLock size={16} />}>
              Security & Password
            </Tabs.Tab>
          </Tabs.List>

          {/* Profile Info Tab */}
          <Tabs.Panel value="profile-info" pt="lg">
            <section className={`${ui.card} ${ui.cardPad}`}>
              <h2 className={`${ui.cardTitle} ${css.panelTitle}`}>Personal Information</h2>
              <div className={css.formGrid}>
                <TextInput
                  label="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  size="md"
                />
                <TextInput
                  label="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  size="md"
                />
              </div>
              <div className={css.formActions}>
                <Button
                  size="md"
                  leftIcon={<IconCheck size={18} />}
                  loading={saveProfile.isPending}
                  disabled={!dirty || !name || !email}
                  onClick={() => saveProfile.mutate()}
                >
                  Save Changes
                </Button>
              </div>
            </section>
          </Tabs.Panel>

          {/* Security Tab */}
          <Tabs.Panel value="security" pt="lg">
            <section className={`${ui.card} ${ui.cardPad}`}>
              <h2 className={ui.cardTitle}>Password & Security Settings</h2>
              <p className={`${ui.cardSub} ${css.securityText}`}>
                We will email you a link to set a new password.
              </p>
              <Button
                variant="default"
                loading={passwordReset.isPending}
                onClick={() => passwordReset.mutate()}
              >
                Send Password Reset Link
              </Button>
            </section>
            <TwoStepSettings />
          </Tabs.Panel>
        </Tabs>
      </div>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    const session = await getSession(context.req, context.res);
    const user = session?.user;
    const userId = user?.sub as string | undefined;

    const { enrolledCount, traineeId } = await backendForPage<{
      enrolledCount: number;
      traineeId: string | null;
    }>(context, '/api/lms/me/profile');

    return {
      props: {
        user: {
          name: (user?.name as string) ?? '',
          email: (user?.email as string) ?? '',
          picture: (user?.picture as string) ?? null,
          emailVerified: Boolean(user?.email_verified),
        },
        enrolledCount,
        traineeId,
      },
    };
  },
});
