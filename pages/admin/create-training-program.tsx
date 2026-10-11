import { GetServerSidePropsContext } from 'next';

/**
 * This route used to render a four-step "Create Course" wizard that held its
 * answers in local state and had no submit handler at all - no API call, no
 * database write. Anything typed into it was silently discarded on navigation,
 * and its category/level dropdowns offered fields the Course model does not
 * have.
 *
 * The working create flow is /admin/courses/new, so this route redirects there.
 */
export default function CreateTrainingProgramRedirect() {
  return null;
}

export const getServerSideProps = async (_context: GetServerSidePropsContext) => ({
  redirect: { destination: '/admin/training-programs/new', permanent: false },
});
