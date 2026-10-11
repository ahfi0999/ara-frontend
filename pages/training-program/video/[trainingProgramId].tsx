import { GetServerSidePropsContext } from 'next';

/**
 * This route used to render a hardcoded course player: a fixed title, three
 * invented modules with eight invented lessons, and a completion state of
 * [1, 2, 3] regardless of who was signed in. The courseId in the URL was read
 * and then ignored entirely.
 *
 * The real, database-backed player is /course/[id], which resolves the course,
 * its modules and topics, and the signed-in learner's access. Rather than keep
 * a second player in sync, this route now redirects there.
 */
export default function TrainingProgramVideoRedirect() {
  return null;
}

export const getServerSideProps = async (context: GetServerSidePropsContext) => {
  const trainingProgramId = Number(context.params?.trainingProgramId);

  return {
    redirect: {
      destination: Number.isInteger(trainingProgramId)
        ? `/training-program/${trainingProgramId}`
        : '/my-training',
      permanent: false,
    },
  };
};
