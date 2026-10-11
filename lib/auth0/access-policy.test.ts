import { getPortalHome, hasAccess, isCurrentEnrollment } from './access-policy';
import { rolePermissions } from '../data/rabc';

describe('four-role access policy', () => {
  it.each([
    ['admin', '/admin'],
    ['trainee', '/dashboard'],
    ['trainer', '/trainer'],
    ['reporter', '/reports'],
  ] as const)('routes %s to its own portal', (role, home) => {
    expect(getPortalHome(rolePermissions[role])).toBe(home);
  });
  it('does not give unknown users trainee access', () => {
    expect(getPortalHome([])).toBe('/unauthorized');
  });
  it('keeps reporters out of training and all management permissions', () => {
    for (const permission of [
      'admin:dashboards',
      'read:my-training',
      'read:assigned-training',
      'read:users',
      'update:training-programs',
      'utils:upload_files',
    ]) {
      expect(hasAccess(rolePermissions.reporter, permission)).toBe(false);
    }
    expect(hasAccess(rolePermissions.reporter, 'read:reports')).toBe(true);
  });
  it('gives trainers scoped read permissions without global access or editing', () => {
    expect(hasAccess(rolePermissions.trainer, 'read:assigned-progress')).toBe(true);
    for (const permission of [
      'read:users',
      'read:reports',
      'update:training-programs',
      'manage:trainer-assignments',
    ])
      expect(hasAccess(rolePermissions.trainer, permission)).toBe(false);
  });
  it('keeps existing administrators working with newly introduced permissions', () => {
    expect(hasAccess(['admin:dashboards'], 'manage:trainer-assignments')).toBe(true);
    expect(hasAccess(['read:mycourses'], 'read:my-training')).toBe(true);
  });
  it('rejects cancelled and expired enrollments even when their record exists', () => {
    const now = new Date('2026-09-24T00:00:00Z');
    expect(isCurrentEnrollment({ status: 'CANCELLED', expiresAt: null }, now)).toBe(false);
    expect(isCurrentEnrollment({ status: 'EXPIRED', expiresAt: null }, now)).toBe(false);
    expect(isCurrentEnrollment({ status: 'ACTIVE', expiresAt: now }, now)).toBe(false);
    expect(isCurrentEnrollment({ status: 'COMPLETED', expiresAt: null }, now)).toBe(true);
    expect(isCurrentEnrollment({ status: 'ACTIVE', expiresAt: new Date('2026-09-25') }, now)).toBe(
      true
    );
  });
});
