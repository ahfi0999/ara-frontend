import { useState } from 'react';
import AdminLayout from '../../../layouts/admin-layout';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { z } from 'zod';
import { backendForPage } from '../../../lib/backend';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import { useRouter } from 'next/router';
import {
  Alert,
  Box,
  Button,
  Center,
  Code,
  Container,
  Group,
  Paper,
  Space,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  createStyles,
} from '@mantine/core';
import Image from 'next/image';
import { IconError404, IconMoodEmpty } from '@tabler/icons-react';
import { Permission, UserInfo } from '../../../types/auth0';
import logger from '../../../lib/logger';
import { TrainingProgram } from '../../../types/training-programs';
import UnenrollButton from '../../../components/UnenrollButton';

const useStyles = createStyles((theme) => ({
  dl: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  dt: {
    fontWeight: 600,
  },
  dd: {
    marginBottom: 0,
  },
}));

type ManageUserPageProps =
  | {
      result: 'success';
      data: UserInfo & {
        trainingPrograms: Pick<TrainingProgram, 'id' | 'title' | 'archived'>[];
      };
    }
  | {
      result: 'error';
      message: string;
    };

function ManageUserPage(props: ManageUserPageProps) {
  const router = useRouter();
  const styles = useStyles();

  const [email, setEmail] = useState<string>(router.query.email as string);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(`/admin/trainees/manage-user?email=${encodeURIComponent(email)}`);
  };

  const handleReset = () => {
    setEmail('');
    router.push(router.pathname);
  };

  return (
    <AdminLayout
      title="Fetch User Info"
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Manage User', href: '/admin/trainees/manage-user' },
      ]}
    >
      <Container>
        <Stack spacing="xl">
          <form onSubmit={handleSubmit}>
            <Stack>
              <TextInput
                required
                withAsterisk
                label="Email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Group>
                <Button
                  type="submit"
                  disabled={!email || !z.string().email().safeParse(email).success}
                >
                  Submit
                </Button>
                <Button variant="outline" onClick={handleReset}>
                  Reset
                </Button>
              </Group>
            </Stack>
          </form>

          {props.result === 'success' ? (
            <Paper p="md" withBorder>
              <Stack spacing="xl">
                <Stack spacing={0}>
                  <Title align="center" order={3}>
                    {props.data.name}
                  </Title>
                  <Text align="center" size="sm">
                    {props.data.email}
                  </Text>
                </Stack>

                <Stack>
                  <Center>
                    <Image
                      alt="Profile picture"
                      width={200}
                      height={200}
                      src={props.data.picture}
                    />
                  </Center>
                  <Box>
                    <dl className={styles.classes.dl}>
                      <dt className={styles.classes.dt}>Last Login: </dt>
                      <dd className={styles.classes.dd}>{props.data.lastLogin}</dd>

                      <dt className={styles.classes.dt}>Email Verifie: d</dt>
                      <dd className={styles.classes.dd}>
                        {props.data.emailVerified ? 'Yes' : 'No'}
                      </dd>

                      <dt className={styles.classes.dt}>My Training: </dt>
                      <dd className={styles.classes.dd}>{props.data.trainingPrograms.length}</dd>

                      <dt className={styles.classes.dt}>Auth0 ID: </dt>
                      <dd className={styles.classes.dd}>
                        <Code>{props.data.id}</Code>
                      </dd>
                    </dl>
                  </Box>
                </Stack>

                <Stack>
                  <Title align="center" order={4}>
                    Training Programs
                  </Title>
                  {props.data.trainingPrograms.length === 0 ? (
                    <Alert icon={<IconMoodEmpty />} variant="light" color="blue">
                      User is not enrolled in any training programs
                    </Alert>
                  ) : (
                    <Table withBorder variant="striped" highlightOnHover withColumnBorders>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Training Program</th>
                          <th>Archived</th>
                          <th>
                            <Text align="center">Unenroll</Text>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {props.data.trainingPrograms.map((trainingProgram) => (
                          <tr key={trainingProgram.id}>
                            <td>
                              <Code>{trainingProgram.id}</Code>
                            </td>
                            <td>
                              <Text>{trainingProgram.title}</Text>
                            </td>
                            <td>{trainingProgram.archived ? 'Yes' : 'No'}</td>
                            <td>
                              <UnenrollButton
                                trainingProgramId={trainingProgram.id}
                                userId={props.data.id}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </Stack>
              </Stack>
            </Paper>
          ) : null}

          {props.result === 'error' ? (
            <Alert icon={<IconError404 />} variant="light" color="red">
              {props.message}
            </Alert>
          ) : null}
        </Stack>
        <Space h="xl" />
      </Container>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, [
      'read:users',
      'update:training-programs',
      'update:users',
    ] as Permission[]);
    const email = z.string().email().safeParse(context.query.email);

    if (!email.success) {
      return {
        props: {},
      };
    }

    const props = await backendForPage<ManageUserPageProps>(context, '/api/lms/users/manage?email=' + encodeURIComponent(email.data));
    return { props };
  },
});

export default ManageUserPage;
