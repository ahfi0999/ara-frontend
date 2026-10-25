import type { ReactNode } from 'react';
import Link from 'next/link';

export default function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumbs = [],
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumbs?: { title: string; href: string }[];
}) {
  return (
    <header className="ui-page-header">
      <div>
        {!!breadcrumbs.length && (
          <nav aria-label="Breadcrumb">
            <ol className="ui-breadcrumbs">
              {breadcrumbs.map((item, index) => (
                <li key={item.href}>
                  {index === breadcrumbs.length - 1 ? (
                    <span aria-current="page">{item.title}</span>
                  ) : (
                    <Link href={item.href}>{item.title}</Link>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {title && <h1>{title}</h1>}
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-header-actions">{actions}</div>}
    </header>
  );
}
