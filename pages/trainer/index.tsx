import { Alert, Button, Group, Paper, Progress, Stack, Text, Title } from '@mantine/core';
import Link from 'next/link';
import { withPageAuthRequired } from '../../lib/page-auth';
import { DataTable, EmptyState, StatusBadge } from '../../components/ui/Patterns';
import FionaLayout from '../../components/FionaLayout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { TrainerOverview as Props } from '../../types/backend';
import { backendForPage } from '../../lib/backend';

export default function TrainerPage({ profile, programs }: Props) {
  return (
    <FionaLayout
      title="Trainer Dashboard"
      subtitle="Your assigned training programs and trainee progress."
    >
      <Stack spacing="lg">
        {!profile && (
          <Alert>
            No active trainer profile is configured. Ask your administrator to assign your training
            programs or batches.
          </Alert>
        )}
        {profile && (
          <Paper p="lg" withBorder radius="md">
            <Title order={3}>{profile.name}</Title>
            <Text>{profile.bio}</Text>
            <Text color="dimmed" size="sm">
              {profile.expertise.join(' · ')}
            </Text>
          </Paper>
        )}
        {programs.length === 0 && (
          <EmptyState
            title="Your teaching workspace is ready"
            description="No training programs or batches are assigned yet. Ask your administrator to review your assignments."
          />
        )}
        {programs.map((program) => (
          <Paper key={program.id} p="lg" withBorder radius="md">
            <Group position="apart" mb="md">
              <Title order={2} size="h3">
                {program.title}
              </Title>
              <Button component={Link} href={`/training-program/${program.id}`} variant="light">
                Open Training
              </Button>
            </Group>
            {program.trainees.length === 0 ? (
              <EmptyState
                title="No trainees in your assigned scope"
                description="Trainees will appear here when enrolled in your assigned work."
              />
            ) : (
              <DataTable label={`${program.title} assigned trainees`}>
                <thead>
                  <tr>
                    <th>Trainee</th>
                    <th>Training Batch</th>
                    <th>Status</th>
                    <th>Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {program.trainees.map((trainee) => (
                    <tr key={trainee.userId}>
                      <td>{trainee.name}</td>
                      <td>{trainee.batchName || 'Unassigned'}</td>
                      <td>
                        <StatusBadge status={trainee.status} />
                      </td>
                      <td>
                        <Text size="sm">{trainee.progressPct}%</Text>
                        <Progress
                          aria-label={`${trainee.name} course progress`}
                          value={trainee.progressPct}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </Paper>
        ))}
      </Stack>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['read:assigned-training', 'read:assigned-progress']);
    return { props: await backendForPage<Props>(context, '/api/lms/trainer/overview') };
  },
});
