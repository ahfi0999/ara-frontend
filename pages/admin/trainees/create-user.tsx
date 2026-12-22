import { useState } from 'react';
import Link from 'next/link';
import { TextInput, Textarea, PasswordInput, Button, Alert } from '@mantine/core';
import AdminLayout from '../../../layouts/admin-layout';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { getCreateUserProps } from '../../../lib/create-user-page';
import { notify } from '../../../lib/notify';
import { useRouter } from 'next/router';
import http from '../../../lib/http-client';
import { IconAlertCircle } from '@tabler/icons-react';
import { fieldsClass } from '../../../components/admin/admin-dialog';
import { GetServerSidePropsContext } from 'next';
import TraineeProfileFields, { emptyProfile } from '../../../components/admin/TraineeProfileFields';
import useUnsavedChangesGuard from '../../../lib/use-unsaved-changes';
import styles from '../../../components/admin/People.module.css';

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

  // Warn before leaving with typed details (not while the account is being created).
  const dirty =
    !loading &&
    Boolean(
      form.name ||
        form.email ||
        form.password ||
        phone ||
        address ||
        Object.values(profile).some((value) => Boolean(value))
    );
  useUnsavedChangesGuard(dirty);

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
      const created = response.data.traineeId
        ? `Trainee created: ${response.data.traineeId}.`
        : `${roleLabel} created.`;
      if (response.data.welcomeEmailSent === false) {
        // The account exists; only the welcome email failed. Say why so it can be fixed or resent.
        notify({
          title: 'Account created, but the welcome email was not sent',
          message: `${created} ${response.data.welcomeEmailProblem || 'The email service did not answer.'} They can use "Forgot password" on the sign-in page.`,
          type: 'warning',
        });
      } else {
        notify({
          title: 'Success',
          message: `${created} A welcome email with a link to set their password was sent to ${form.email}.`,
          type: 'success',
        });
      }
      if (isTrainee) {
        const returnBatch = router.query.returnBatch;
        if (typeof returnBatch === 'string' && /^[1-9]\d*$/.test(returnBatch)) {
          await router.push(
            `/admin/batches?batchId=${returnBatch}&tab=trainees&enrollEmail=${encodeURIComponent(
              form.email
            )}`
          );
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

  const listLabel = isTrainee ? 'Trainees' : 'Trainers';
  return (
    <AdminLayout
      title={`Create ${roleLabel}`}
      subtitle={`Fill in the details below to create a new ${creationRole} account.`}
      back={{ href: returnPath, label: listLabel }}
      breadcrumbs={[
        { title: listLabel, href: returnPath },
        {
          title: `Create ${roleLabel}`,
          href: isTrainee ? '/admin/trainees/create-user' : '/admin/trainers/create',
        },
      ]}
    >
      <form onSubmit={handleSubmit} className={`${styles.card} ${fieldsClass}`}>
        {error && (
          <Alert icon={<IconAlertCircle size="1rem" />} color="red" mb="xl" radius="md">
            {error}
          </Alert>
        )}
        {!roleId && (
          <Alert color="orange" mb="lg">
            The {roleLabel} role is not configured. Configure it before creating an account.
          </Alert>
        )}

        {isTrainee && (
          <div className={styles.formSection}>
            <TraineeProfileFields value={profile} onChange={setProfile} />
          </div>
        )}
        {!isTrainee && (
          <div className={styles.formSection}>
            <h3>Trainer details</h3>
            <div className={styles.formGrid}>
              <TextInput
                required
                id="create-user-name"
                label="Full Name"
                placeholder="John Doe"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
              />
              <TextInput
                label="Phone number"
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.currentTarget.value)}
              />
              <Textarea
                className={styles.fullRow}
                label="Address"
                maxLength={1000}
                autosize
                minRows={1}
                value={address}
                onChange={(e) => setAddress(e.currentTarget.value)}
              />
            </div>
          </div>
        )}
        <div className={styles.formSection}>
          <h3>Sign-in</h3>
          <div className={styles.formGrid}>
            <TextInput
              required
              id="create-user-email"
              label="Email Address"
              placeholder="user@example.com"
              type="email"
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
            />
            <div>
              <PasswordInput
                required
                id="create-user-password"
                label="Temporary Password"
                placeholder="Must be at least 8 characters"
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
              />
              <p className={styles.hint}>
                Share credentials securely. The user can reset the password from the sign-in page.
              </p>
            </div>
            <TextInput label="Account Type" aria-label="Account type" readOnly value={roleLabel} />
          </div>
        </div>

        <div className={styles.formActions}>
          <Button component={Link} href={returnPath} variant="default">
            Back to {isTrainee ? 'Trainee' : 'Trainers'}
          </Button>
          <Button type="submit" loading={loading} disabled={!roleId}>
            Create {roleLabel}
          </Button>
        </div>
      </form>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: (context: GetServerSidePropsContext) =>
    getCreateUserProps(context, 'trainee'),
});
