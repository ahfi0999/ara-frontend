import { Permission, Role } from '../../types/access';

export const permissions = [
  'read:users',
  'create:users',
  'update:users',
  'write:project_files',
  'read:project_files',
  'write:resources',
  'read:resources',
  'view:admin_page',
  'read:training-programs',
  'read:my-training',
  'create:training-programs',
  'update:training-programs',
  'utils:upload_files',
  'admin:dashboards',
  'read:app_events',
  'read:reports',
  'read:assigned-training',
  'read:assigned-progress',
  'manage:trainer-assignments',
] as const;

export const roles = ['admin', 'trainee', 'trainer', 'reporter'] as const;

export const roleDescriptions: Record<Role, string> = {
  admin: 'Manage the LMS, users, training programs, batches, and assignments',
  trainee: 'Access enrolled training and personal progress',
  trainer: 'View assigned training programs, batches, and their trainee progress',
  reporter: 'View platform reports and analytics without editing or exporting data',
};

export const rolePermissions: Record<Role, Permission[]> = {
  admin: [...permissions],
  trainee: ['read:my-training', 'read:project_files', 'read:resources'],
  trainer: [
    'read:assigned-training',
    'read:assigned-progress',
    'read:project_files',
    'read:resources',
  ],
  reporter: ['read:reports'],
};
