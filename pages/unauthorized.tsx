import { Button, Paper, Stack, Text, Title } from '@mantine/core';
import { useUser } from '@auth0/nextjs-auth0/client';

function Unauthorized() {
  const { user } = useUser();
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <Paper p="xl" maw={520}>
        <Stack>
          <Title order={2}>Access required</Title>
          <Text>This session does not have permission to open this page.</Text>
          {user?.email && <Text size="sm" color="dimmed">Signed in as {user.email}</Text>}
          <Text size="sm">If your role was recently updated, sign out and sign in again with your admin account.</Text>
          <Button component="a" href="/api/auth/logout">Sign out</Button>
          <Button component="a" href="/" variant="default">Back to my workspace</Button>
        </Stack>
      </Paper>
    </main>
  );
}

export default Unauthorized;
