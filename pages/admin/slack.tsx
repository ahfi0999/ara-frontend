import { Button, Group, Stack, Text } from '@mantine/core';
import { IconArrowUpRight, IconBrandSlack, IconAlertCircle } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import ui from '../../components/admin/comms/workspace.module.css';
import styles from '../../components/admin/comms/Integrations.module.css';

type Props = {
  slackUrl: string;
  oauthConfigured: boolean;
};

export default function SlackPage({ slackUrl, oauthConfigured }: Props) {
  return (
    <AdminLayout
      eyebrow="Communication"
      title="Slack"
      subtitle="Connect your Slack workspace to the LMS."
    >
      <section
        className={`${ui.card} ${ui.cardPad}`}
        style={{ maxWidth: 760 }}
        aria-labelledby="slack-title"
      >
        <Group align="flex-start" spacing={20}>
          <span className={styles.icon} aria-hidden="true">
            <IconBrandSlack size={30} stroke={1.7} />
          </span>
          <Stack spacing={0} sx={{ flex: 1, minWidth: 260 }}>
            <Group spacing={12}>
              <h2 id="slack-title" className={ui.cardTitle}>
                Slack integration
              </h2>
              <span className={ui.pill} data-tone={oauthConfigured ? 'green' : 'amber'}>
                {oauthConfigured ? 'OAuth configured' : 'Setup required'}
              </span>
            </Group>
            <p className={ui.cardSub}>
              Sign in to Slack and authorize access from this LMS workspace.
            </p>
            <div className={styles.notice}>
              <IconAlertCircle size={20} aria-hidden="true" />
              <span>
                {oauthConfigured
                  ? 'Continue to Slack to authorize the configured LMS integration.'
                  : 'Slack OAuth is not configured yet, so this will open the standard Slack sign-in page.'}
              </span>
            </div>
            <Group>
              <Button
                component="a"
                href={slackUrl}
                target="_blank"
                rel="noopener noreferrer"
                rightIcon={<IconArrowUpRight size={15} stroke={2.2} aria-hidden="true" />}
              >
                {oauthConfigured ? 'Connect Slack' : 'Sign in to Slack'}
              </Button>
            </Group>
            <Text size={13} color="dimmed" mt={14}>
              Configuration status only; connection is confirmed in Slack.
            </Text>
          </Stack>
        </Group>
      </section>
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
