import { useState } from 'react';
import { useRouter } from 'next/router';
import { Button, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import AdminLayout from '../../../layouts/admin-layout';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import TraineeManagement from '../../../components/admin/TraineeManagement';
import useUnsavedChangesGuard from '../../../lib/use-unsaved-changes';
import styles from '../../../components/admin/People.module.css';

export default function ManageTraineePage() {
  const router = useRouter();
  const email = typeof router.query.email === 'string' ? router.query.email : '';
  const [search, setSearch] = useState(email);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(dirty);
  const findForm = (
    <form
      className={styles.card}
      onSubmit={(e) => {
        e.preventDefault();
        void router.push({ pathname: router.pathname, query: { email: search.trim() } });
      }}
    >
      <div className={styles.filters} style={{ alignItems: 'flex-end' }}>
        <TextInput
          required
          type="email"
          label="Trainee email"
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <Button type="submit" leftIcon={<IconSearch size={16} />}>
          Find trainee
        </Button>
      </div>
    </form>
  );
  return (
    <AdminLayout
      title="Manage Trainee"
      subtitle="Manage profile details, course enrollment, batch assignment and access renewals."
      back={{ href: '/admin/trainee-directory', label: 'Trainees' }}
      breadcrumbs={[
        { title: 'Trainees', href: '/admin/trainee-directory' },
        { title: 'Manage', href: '/admin/trainees/manage-user' },
      ]}
    >
      <div className={styles.stack}>
        {!email && findForm}
        {email && <TraineeManagement key={email} email={email} onDirtyChange={setDirty} />}
        {email && findForm}
      </div>
    </AdminLayout>
  );
}
export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: {} };
  },
});
