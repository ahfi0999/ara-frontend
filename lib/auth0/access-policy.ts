import { normalizePermissions } from './terminology';

export function hasAccess(permissions: readonly string[], permission: string) {
  const granted = normalizePermissions(permissions);
  return granted.includes('admin:dashboards') || granted.includes(permission);
}

export function getPortalHome(permissions: readonly string[]) {
  if (permissions.includes('admin:dashboards')) return '/admin';
  if (permissions.includes('read:assigned-training')) return '/trainer';
  if (permissions.includes('read:reports')) return '/reports';
  if (hasAccess(permissions, 'read:my-training')) return '/dashboard';
  return '/unauthorized';
}

export function isCurrentEnrollment(
  enrollment: { status: string; expiresAt: Date | null } | null,
  now = new Date()
) {
  return Boolean(
    enrollment &&
      ['ACTIVE', 'COMPLETED'].includes(enrollment.status) &&
      (!enrollment.expiresAt || enrollment.expiresAt > now)
  );
}
