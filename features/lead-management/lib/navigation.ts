"use client";
import { useRouter as useNextRouter, usePathname as useNextPathname, useSearchParams as useNextSearchParams, useParams as useNextParams } from 'next/navigation';
import { useMemo } from 'react';
import { workspacePath, stripWorkspacePath } from './base-path';
const emptySearchParams = new URLSearchParams();
export function useSearchParams() { return useNextSearchParams() ?? emptySearchParams; }
export function useParams<T extends Record<string, string | string[]> = Record<string, string | string[]>>() {
  return useNextParams<T>() ?? ({} as T);
}
export function usePathname() { return stripWorkspacePath(useNextPathname() || '/'); }
export function useRouter() {
  const router = useNextRouter();
  return useMemo(() => ({ ...router,
    push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(workspacePath(href), options),
    replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(workspacePath(href), options),
    prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => router.prefetch(workspacePath(href), options),
  }), [router]);
}
