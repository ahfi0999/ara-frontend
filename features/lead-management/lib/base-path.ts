export const BASE_PATH = "/admin/lead-management";

/** Used by CRM links, navigation and fetch without changing Beta's base path. */
export function workspacePath(path = "/"): string {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/api/auth/')) return path;
  if (path === BASE_PATH || ['/', '?', '#'].some(separator => path.startsWith(`${BASE_PATH}${separator}`))) return path;
  if (path === '/') return BASE_PATH;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}

export function stripWorkspacePath(path: string): string {
  return path === BASE_PATH ? "/" : path.startsWith(`${BASE_PATH}/`) ? path.slice(BASE_PATH.length) : path;
}
