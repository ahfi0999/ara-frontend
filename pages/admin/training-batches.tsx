import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
export default function LegacyBatchManagement() {
  return null;
}
export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { redirect: { destination: '/admin/batches', permanent: false } };
  },
});
