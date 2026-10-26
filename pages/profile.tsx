import { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import {
  Grid,
  Title,
  Text,
  Paper,
  Group,
  Stack,
  TextInput,
  Button,
  Avatar,
  Tabs,
  Divider,
  Badge,
} from '@mantine/core';
import { IconUserCircle, IconLock, IconCheck, IconX, IconMail } from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import http from '../lib/http-client';
import useRABC from '../hooks/useRABC';
import usePasswordResetMutation from '../hooks/usePasswordResetMutation';
import { backendForPage } from '../lib/backend';

/**
 * The profile page previously seeded its form with an invented identity
 * ("Alex Morgan", a fake phone number, a fake bio and Student ID #LRN-10248)
 * and its Save button did nothing.
 *
 * It now loads the real Auth0 session and saves through PUT /api/update-profile,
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

export default function ProfilePage({ user, enrolledCount, traineeId }: Props) {
  const rabc = useRABC();
  const [activeTab, setActiveTab] = useState<string | null>('profile-info');
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);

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

  return (
    <FionaLayout
      title="Account & Profile Settings"
      subtitle="Manage your personal information and security preferences."
    >
      <Stack spacing="xl">
        <Paper p="lg" radius="md" withBorder className="fiona-card">
          <Group position="apart">
            <Group spacing="lg">
              <Avatar
                src={user.picture}
                size={84}
                radius="xl"
                sx={{ border: '3px solid #011a6e', boxShadow: '0 4px 12px rgba(0, 124, 181, 0.3)' }}
              >
                {user.name ? user.name.charAt(0).toUpperCase() : null}
              </Avatar>
              <Stack spacing={2}>
                {traineeId && (
                  <Text size="sm" weight={600}>
                    Trainee ID: {traineeId}
                  </Text>
                )}
                <Group spacing="xs">
                  <Title order={2} color="slate.9" sx={{ fontFamily: "var(--ui-display)" }}>
                    {user.name || user.email}
                  </Title>
                  {user.emailVerified && (
                    <Badge color="green" variant="light" size="sm">
                      Email verified
                    </Badge>
                  )}
                </Group>
                <Text size="sm" color="dimmed">
                  {user.email}
                  {rabc.check('read:my-training') && <> ? Enrolled in {enrolledCount}{' '}
                    {enrolledCount === 1 ? 'training program' : 'training programs'}</>}
                </Text>
              </Stack>
            </Group>
          </Group>
        </Paper>

        <Tabs
          value={activeTab}
          onTabChange={setActiveTab}
          color="indigo"
          variant="outline"
          radius="md"
        >
          <Tabs.List>
            <Tabs.Tab value="profile-info" icon={<IconUserCircle size={16} />}>
              Profile Information
            </Tabs.Tab>
            <Tabs.Tab value="security" icon={<IconLock size={16} />}>
              Security & Password
            </Tabs.Tab>
          </Tabs.List>

          {/* Profile Info Tab */}
          <Tabs.Panel value="profile-info" pt="xl">
            <Paper p="xl" radius="md" withBorder className="fiona-card">
              <Stack spacing="lg">
                <Title order={3} color="slate.9" sx={{ fontFamily: "var(--ui-display)" }}>
                  Personal Information
                </Title>

                <Grid gutter="md">
                  <Grid.Col span={12} sm={6}>
                    <TextInput
                      label="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      size="md"
                      radius="md"
                    />
                  </Grid.Col>
                  <Grid.Col span={12} sm={6}>
                    <TextInput
                      label="Email Address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      icon={<IconMail size={18} color="#94A3B8" />}
                      size="md"
                      radius="md"
                    />
                  </Grid.Col>
                </Grid>

                <Divider my="sm" color="gray.1" />

                <Group position="right">
                  <Button
                    size="md"
                    color="indigo"
                    radius="md"
                    leftIcon={<IconCheck size={18} />}
                    loading={saveProfile.isPending}
                    disabled={!dirty || !name || !email}
                    onClick={() => saveProfile.mutate()}
                  >
                    Save Changes
                  </Button>
                </Group>
              </Stack>
            </Paper>
          </Tabs.Panel>

          {/* Security Tab */}
          <Tabs.Panel value="security" pt="xl">
            <Paper p="xl" radius="md" withBorder className="fiona-card">
              <Stack spacing="md">
                <Title order={3} color="slate.9" sx={{ fontFamily: "var(--ui-display)" }}>
                  Password & Security Settings
                </Title>
                <Text size="sm" color="dimmed">
                  We will email you a link to set a new password.
                </Text>

                <Button
                  size="sm"
                  color="indigo"
                  variant="light"
                  sx={{ width: 220 }}
                  loading={passwordReset.isPending}
                  onClick={() => passwordReset.mutate()}
                >
                  Send Password Reset Link
                </Button>
              </Stack>
            </Paper>
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    const session = await getSession(context.req, context.res);
    const user = session?.user;
    const userId = user?.sub as string | undefined;

    const { enrolledCount, traineeId } = await backendForPage<{
      enrolledCount: number; traineeId: string | null;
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
