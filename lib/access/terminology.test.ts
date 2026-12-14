import { normalizePermissions, normalizeRoleName } from './terminology';
import { permissions, rolePermissions } from '../data/rabc';

describe('training permission transition', () => {
  it('retains equivalent read access without granting administrative access', () => {
    const mapped = normalizePermissions(['read:mycourses', 'read:project_files']);
    expect(mapped).toEqual(['read:my-training', 'read:project_files']);
    expect(mapped).not.toContain('update:training-programs');
    expect(mapped).not.toContain('admin:dashboards');
  });

  it('accepts new permissions and removes duplicate legacy aliases', () => {
    expect(
      normalizePermissions(['update:courses', 'update:training-programs', 'read:users'])
    ).toEqual(['update:training-programs', 'read:users']);
  });

  it('does not infer permissions from malformed input', () => {
    expect(normalizePermissions('admin:dashboards')).toEqual([]);
    expect(normalizePermissions([null, {}, false])).toEqual([]);
    expect(normalizePermissions(undefined)).toEqual([]);
  });

  it('preserves role separation in the new tenant', () => {
    expect(rolePermissions.admin).toEqual(expect.arrayContaining([...permissions]));
    expect(rolePermissions.trainee).toContain('read:my-training');
    expect(rolePermissions.trainee).not.toContain('admin:dashboards');
    expect(rolePermissions.trainee).not.toContain('update:training-programs');
    expect(normalizeRoleName('learner')).toBe('trainee');
    expect(normalizeRoleName('admin')).toBe('admin');
  });
});
