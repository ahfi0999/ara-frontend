/** Allow existing sessions to survive the terminology change until tenant cutover. */
const permissionNames: Record<string, string> = {
  'read:courses': 'read:training-programs',
  'read:mycourses': 'read:my-training',
  'create:courses': 'create:training-programs',
  'update:courses': 'update:training-programs',
};

export function normalizePermissions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((permission): permission is string => typeof permission === 'string')
        .map((permission) => permissionNames[permission] || permission)
    )
  );
}

export function normalizeRoleName(name: string | undefined): string | undefined {
  return name === 'learner' ? 'trainee' : name;
}
