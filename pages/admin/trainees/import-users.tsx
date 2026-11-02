import { Button, Text } from '@mantine/core';
import FileField from '../../../components/FileField';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import { useState, FormEventHandler } from 'react';
import AdminLayout from '../../../layouts/admin-layout';
import http from '../../../lib/http-client';
import { notify } from '../../../lib/notify';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import { withPageAuthRequired } from '../../../lib/page-auth';
import useUnsavedChangesGuard from '../../../lib/use-unsaved-changes';
import styles from '../../../components/admin/People.module.css';

function ImportUsersPage() {
  const [value, setValue] = useState<File | null>(null);
  const router = useRouter();
  const mutation = useMutation({
    mutationKey: ['import-users'],
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('csv', value as File);
      const response = await http.post('/api/users/import', formData);
      return response.data;
    },
    onSuccess: (result) => {
      notify({
        type: result.failed?.length ? 'error' : 'success',
        message: result.failed?.length
          ? `${result.created?.length || 0} trainee IDs created; ${
              result.failed.length
            } rows need review (account creation or invitation failed). Check existing accounts before retrying.`
          : `${result.created?.length || 0} trainees imported with unique IDs`,
      });
      setValue(null);
      router.replace(router.asPath);
    },
    onError: () => {
      notify({
        type: 'error',
        message: 'Something went wrong',
      });
    },
  });

  // A chosen file that has not been uploaded yet counts as unsaved.
  useUnsavedChangesGuard(Boolean(value) && !mutation.isPending);

  const handleSubmit: FormEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <AdminLayout
      title="Import Users"
      subtitle="Create trainee accounts in bulk from a CSV file."
      back={{ href: '/admin/trainee-directory', label: 'Trainees' }}
      breadcrumbs={[
        { title: 'Trainees', href: '/admin/trainee-directory' },
        { title: 'Import Users', href: '/admin/trainees/import-users' },
      ]}
    >
      <form onSubmit={handleSubmit} className={styles.card}>
        <div className={styles.formSection}>
          <h3>CSV upload</h3>
          <FileField
            label="CSV File"
            accept=".csv"
            placeholder="Select CSV file"
            withAsterisk
            value={value}
            onChange={setValue}
            description={
              <Text>
                Template file can be downloaded from <a href="/api/users/import-template">here</a>.
              </Text>
            }
          />
        </div>
        <div className={styles.formActions}>
          <Button type="submit" loading={mutation.isPending}>
            {mutation.isPending ? 'Uploading...' : 'Upload'}
          </Button>
        </div>
      </form>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'create:users');
    return { props: {} };
  },
});

export default ImportUsersPage;
