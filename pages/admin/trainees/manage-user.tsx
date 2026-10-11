import { useState } from 'react';
import { useRouter } from 'next/router';
import { Button, Container, Group, Stack, Text, TextInput } from '@mantine/core';
import AdminLayout from '../../../layouts/admin-layout';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import TraineeManagement from '../../../components/admin/TraineeManagement';

export default function ManageTraineePage() {
  const router = useRouter();
  const email = typeof router.query.email === 'string' ? router.query.email : '';
  const [search, setSearch] = useState(email);
  return (
    <AdminLayout
      title="Manage Trainee"
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Trainees', href: '/admin/trainee-directory' },
      ]}
    >
      <Container size="xl">
        <Stack spacing="lg">
          <Text color="dimmed">
            Manage profile details, course enrollment, batch assignment and access renewals.
          </Text>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void router.push({ pathname: router.pathname, query: { email: search.trim() } });
            }}
          >
            <Group align="end">
              <TextInput
                required
                type="email"
                label="Trainee email"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                sx={{ flex: 1 }}
              />
              <Button type="submit">Find trainee</Button>
            </Group>
          </form>
          {email && <TraineeManagement key={email} email={email} />}
        </Stack>
      </Container>
    </AdminLayout>
  );
}
export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: {} };
  },
});
