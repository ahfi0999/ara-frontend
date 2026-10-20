import { Button, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconBrandSlack, IconExternalLink } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { StatusBadge } from '../../components/ui/Patterns';

type Props = {
  slackUrl: string;
  oauthConfigured: boolean;
};

export default function SlackPage({ slackUrl, oauthConfigured }: Props) {
  return (
    <AdminLayout title="Slack" subtitle="Connect your Slack workspace to the LMS.">
      <Paper withBorder p="xl" maw={720}>
        <Stack spacing="md">
          <Group noWrap>
            <ThemeIcon color="indigo" variant="light" size={48} radius="md">
              <IconBrandSlack size={28} />
            </ThemeIcon>
            <div>
              <Title order={3}>Slack integration</Title>
              <Text color="dimmed" size="sm">
                Sign in to Slack and authorize access from this LMS workspace.
              </Text>
            </div>
          </Group>
          <Group>
            <StatusBadge status={oauthConfigured ? 'OAuth configured' : 'Setup required'} />
            <Text size="xs" color="dimmed">
              Configuration status only; connection is confirmed in Slack.
            </Text>
          </Group>
          <Text size="sm">
            {oauthConfigured
              ? 'Continue to Slack to authorize the configured LMS integration.'
              : 'Slack OAuth is not configured yet, so this will open the standard Slack sign-in page.'}
          </Text>
          <Group>
            <Button
              component="a"
              href={slackUrl}
              target="_blank"
              rel="noopener noreferrer"
              leftIcon={<IconExternalLink size={16} />}
            >
              {oauthConfigured ? 'Connect Slack' : 'Sign in to Slack'}
            </Button>
          </Group>
        </Stack>
      </Paper>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const clientId = process.env.SLACK_CLIENT_ID || process.env.NEXT_PUBLIC_SLACK_CLIENT_ID;
    const redirectUri = process.env.SLACK_REDIRECT_URI;
    const oauthConfigured = Boolean(clientId && redirectUri);
    const slackUrl = oauthConfigured
      ? `https://slack.com/oauth/v2/authorize?client_id=${encodeURIComponent(
          clientId as string
        )}&redirect_uri=${encodeURIComponent(redirectUri as string)}`
      : 'https://slack.com/signin';

    return { props: { slackUrl, oauthConfigured } };
  },
});
