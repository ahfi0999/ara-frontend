import { withPageAuthRequired } from '../lib/page-auth';
import { checkAuthorizationForPage } from '../lib/auth-utils';
import type { ReportsResponse } from '../types/backend';
import { backendForPage } from '../lib/backend';

export { default } from './admin/analytics';

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'read:reports');
    const { analytics, trainingPrograms: topTrainingPrograms } = await backendForPage<ReportsResponse>(context, '/api/lms/reports');
    return { props: { analytics, topTrainingPrograms, reporterView: true } };
  },
});
