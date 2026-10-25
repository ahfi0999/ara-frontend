import BatchWorkspace, { BatchIndex } from '../../components/admin/BatchWorkspace';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
export default BatchWorkspace;
export const getServerSideProps = withPageAuthRequired<{ initial: BatchIndex }>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return {
      props: { initial: await backendForPage<BatchIndex>(context, '/api/lms/batch-workflow') },
    };
  },
});
