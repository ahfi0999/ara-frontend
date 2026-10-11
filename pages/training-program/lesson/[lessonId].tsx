import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { backendForPage } from '../../../lib/backend';

export default function LessonRedirect() { return null; }
export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    const topicId = Number(context.params?.lessonId);
    const result = Number.isInteger(topicId) && topicId > 0
      ? await backendForPage<{ programId: number | null }>(context, `/api/lms/training-programs/topic/${topicId}/destination`)
      : { programId: null };
    return { redirect: { destination: result.programId ? `/training-program/${result.programId}` : '/my-training', permanent: false } };
  },
});
