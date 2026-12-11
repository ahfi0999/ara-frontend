import type { GetServerSidePropsContext } from 'next';
import { checkAuthorizationForPage } from './auth-utils';
import { backendForPage } from './backend';
import { normalizeRoleName } from './access/terminology';

/** Role-specific creation props; called only from getServerSideProps. */
export async function getCreateUserProps(
  context: GetServerSidePropsContext,
  creationRole: 'trainer' | 'trainee'
) {
  await checkAuthorizationForPage(context, 'create:users');
  const roles = await backendForPage<{ id: string; name: string }[]>(
    context,
    '/api/lms/users/role-options'
  );
  return {
    props: {
      creationRole,
      roles: roles
        .map((role) => ({ ...role, name: normalizeRoleName(role.name.toLowerCase()) || '' }))
        .filter((role) => role.name === creationRole),
    },
  };
}
