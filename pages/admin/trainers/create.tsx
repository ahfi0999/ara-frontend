import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { getCreateUserProps } from '../../../lib/create-user-page';

export { default } from '../trainees/create-user';

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: (context: GetServerSidePropsContext) =>
    getCreateUserProps(context, 'trainer'),
});
