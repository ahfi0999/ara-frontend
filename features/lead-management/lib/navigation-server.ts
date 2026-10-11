import { redirect as nextRedirect } from 'next/navigation';
import { workspacePath } from './base-path';
export { notFound } from 'next/navigation';
export function redirect(href: string): never { return nextRedirect(workspacePath(href)); }
