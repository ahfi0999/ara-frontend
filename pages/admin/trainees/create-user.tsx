import { useState } from 'react';
import Link from 'next/link';
import {
  TextInput,
  Textarea,
  PasswordInput,
  Button,
  Container,
  Title,
  Paper,
  Alert,
  Group,
  Text,
  ThemeIcon,
  Grid,
  Box,
} from '@mantine/core';
import AdminLayout from '../../../layouts/admin-layout';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { getCreateUserProps } from '../../../lib/create-user-page';
import { notify } from '../../../lib/notify';
import { useRouter } from 'next/router';
import http from '../../../lib/http-client';
import {
  IconAlertCircle,
  IconUser,
  IconMail,
  IconLock,
  IconShieldCheck,
  IconUserPlus,
  IconInfoCircle,
} from '@tabler/icons-react';
import { GetServerSidePropsContext } from 'next';
import TraineeProfileFields, { emptyProfile } from '../../../components/admin/TraineeProfileFields';

interface Props {
  roles: { id: string; name: string }[];
  creationRole: 'trainer' | 'trainee';
}

export default function CreateUserPage({ roles, creationRole }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState({ ...emptyProfile });
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const isTrainee = creationRole === 'trainee';
  const roleLabel = isTrainee ? 'Trainee' : 'Trainer';
  const returnPath = isTrainee ? '/admin/trainee-directory' : '/admin/trainers';
  const roleId = roles.find((role) => role.name === creationRole)?.id || '';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  });

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleId) {
      setError(`The ${roleLabel} role is not configured. Configure it before creating an account.`);
      return;
    }
    setLoading(true);
    setError('');

    try {
      const response = await http.post('/api/users/create', {
        ...form,
        roleId,
        ...(isTrainee
          ? { name: `${profile.firstName} ${profile.lastName}`, profile }
          : { phone, address }),
      });
      notify({
        title: 'Success',
        message: response.data.traineeId
          ? `Trainee created: ${response.data.traineeId}`
          : `${roleLabel} created successfully`,
        type: 'success',
      });
      if (isTrainee) {
        const returnBatch = router.query.returnBatch;
        if (typeof returnBatch === 'string' && /^[1-9]\d*$/.test(returnBatch)) {
          await router.push(`/admin/batches?batchId=${returnBatch}&tab=trainees&enrollEmail=${encodeURIComponent(form.email)}`);
          return;
        }
        await router.push(`/admin/trainees/manage-user?email=${encodeURIComponent(form.email)}`);
        return;
      }
      await router.push('/admin/trainers');
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Failed to create user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout
      title={`Create ${roleLabel}`}
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: isTrainee ? 'Trainee' : 'Trainers', href: returnPath },
      ]}
    >
      <Container size="sm" py="xl">
        <Paper
          withBorder
          p={30}
          radius="lg"
          shadow="sm"
          sx={{ borderColor: '#f1f3f5', backgroundColor: '#ffffff' }}
        >
          {/* Header Section */}
          <Group mb={50}>
            <ThemeIcon
              size={64}
              radius="lg"
              variant="light"
              color="blue"
              sx={{ backgroundColor: '#f0f4f8' }}
            >
              <IconUserPlus size={24} color="#339af0" stroke={1.5} />
            </ThemeIcon>
            <div>
              <Title order={3} sx={{ fontWeight: 700, color: '#1c2e46' }} mb={2}>
                Create {roleLabel}
              </Title>
              <Text color="dimmed" size="xs" weight={500}>
                Fill in the details below to create a new {creationRole} account.
              </Text>
            </div>
          </Group>

          {error && (
            <Alert
              icon={<IconAlertCircle size="1rem" />}
              color="red"
              mb="xl"
              variant="light"
              radius="md"
            >
              {error}
            </Alert>
          )}
          {!roleId && (
            <Alert color="orange" mb="lg">
              The {roleLabel} role is not configured. Configure it before creating an account.
            </Alert>
          )}

          {/* Form Section */}
          <form onSubmit={handleSubmit}>
            {isTrainee && (
              <Box mb="lg">
                <TraineeProfileFields value={profile} onChange={setProfile} />
              </Box>
            )}
            {!isTrainee && (
              <Grid align="center" mb={20}>
                <Grid.Col span={12} sm={4}>
                  <Text component="label" htmlFor="create-user-name" weight={600} size="sm" color="#1c2e46">
                    Full Name <span style={{ color: 'red' }}>*</span>
                  </Text>
                </Grid.Col>
                <Grid.Col span={12} sm={8}>
                  <TextInput
                    required
                    id="create-user-name"
                  placeholder="John Doe"
                    icon={<IconUser size="1rem" stroke={1.5} color="#adb5bd" />}
                    value={form.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    radius="md"
                    styles={{
                      input: { borderColor: '#e9ecef', '&:focus': { borderColor: '#339af0' } },
                    }}
                  />
                </Grid.Col>
              </Grid>
            )}

            {!isTrainee && (
              <Box mb="lg">
                <TextInput
                  label="Phone number"
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.currentTarget.value)}
                  mb="md"
                />
                <Textarea
                  label="Address"
                  maxLength={1000}
                  value={address}
                  onChange={(e) => setAddress(e.currentTarget.value)}
                />
              </Box>
            )}
            <Grid align="center" mb={20}>
              <Grid.Col span={12} sm={4}>
                <Text component="label" htmlFor="create-user-email" weight={600} size="sm" color="#1c2e46">
                  Email Address <span style={{ color: 'red' }}>*</span>
                </Text>
              </Grid.Col>
              <Grid.Col span={12} sm={8}>
                <TextInput
                  required
                  id="create-user-email"
                  placeholder="user@example.com"
                  type="email"
                  icon={<IconMail size="1rem" stroke={1.5} color="#adb5bd" />}
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  radius="md"
                  styles={{
                    input: { borderColor: '#e9ecef', '&:focus': { borderColor: '#339af0' } },
                  }}
                />
              </Grid.Col>
            </Grid>

            <Grid align="flex-start" mb={20}>
              <Grid.Col span={12} sm={4} pt="sm">
                <Text component="label" htmlFor="create-user-password" weight={600} size="sm" color="#1c2e46">
                  Temporary Password
                </Text>
              </Grid.Col>
              <Grid.Col span={12} sm={8}>
                <PasswordInput
                  required
                  id="create-user-password"
                  placeholder="Must be at least 8 characters"
                  icon={<IconLock size="1rem" stroke={1.5} color="#adb5bd" />}
                  value={form.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  radius="md"
                  styles={{
                    input: { borderColor: '#e9ecef', '&:focus': { borderColor: '#339af0' } },
                    innerInput: { borderColor: 'transparent' },
                  }}
                />
                <Group spacing={6} mt={6}>
                  <IconInfoCircle size="0.9rem" color="#339af0" stroke={1.5} />
                  <Text size="xs" color="dimmed" weight={500}>
                    Share credentials securely. The user can reset the password from the sign-in
                    page.
                  </Text>
                </Group>
              </Grid.Col>
            </Grid>

            <Grid align="center" mb={30}>
              <Grid.Col span={12} sm={4}>
                <Text weight={600} size="sm" color="#1c2e46">
                  Account Type
                </Text>
              </Grid.Col>
              <Grid.Col span={12} sm={8}>
                <TextInput
                  aria-label="Account type"
                  readOnly
                  icon={<IconShieldCheck size="1rem" stroke={1.5} color="#adb5bd" />}
                  value={roleLabel}
                  radius="md"
                  styles={{
                    input: { borderColor: '#e9ecef', '&:focus': { borderColor: '#339af0' } },
                  }}
                />
              </Grid.Col>
            </Grid>

            <Button
              type="submit"
              loading={loading}
              disabled={!roleId}
              size="md"
              radius="md"
              fullWidth
              leftIcon={<IconUserPlus size="1.2rem" stroke={1.5} />}
              variant="gradient"
              gradient={{ from: '#0095d0', to: '#011a6e', deg: 90 }}
              sx={{
                fontWeight: 600,
                fontSize: 15,
                boxShadow: '0 4px 14px 0 rgba(0, 124, 181, 0.18)',
              }}
            >
              Create {roleLabel}
            </Button>
            <Button component={Link} href={returnPath} variant="subtle" fullWidth mt="sm">
              Back to {isTrainee ? 'Trainee' : 'Trainers'}
            </Button>
          </form>
        </Paper>
      </Container>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: (context: GetServerSidePropsContext) =>
    getCreateUserProps(context, 'trainee'),
});
