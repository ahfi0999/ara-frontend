"use client";
import NextLink from 'next/link';
import { forwardRef, type ComponentProps } from 'react';
import { workspacePath } from './base-path';

const Link = forwardRef<HTMLAnchorElement, ComponentProps<typeof NextLink>>(function CrmLink({ href, ...props }, ref) {
  const target = typeof href === 'string' ? workspacePath(href) : {
    ...href, pathname: href.pathname ? workspacePath(href.pathname) : href.pathname,
  };
  return <NextLink {...props} href={target} ref={ref} />;
});
export default Link;
