import type { ReactNode } from 'react';
import Link from 'next/link';
import BackLink from './BackLink';
import { Eyebrow } from './Patterns';

export default function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumbs = [],
  eyebrow,
  back,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumbs?: { title: string; href: string }[];
  /** Small uppercase label above the title, e.g. "Course catalog". */
  eyebrow?: string;
  /** Inner pages: "← previous page" button, falling back to this parent. */
  back?: { href: string; label: string };
}) {
  return (
    <>
      {(back || breadcrumbs.length > 0) && (
        <div className="ui-page-nav">
          {back && <BackLink fallback={back} />}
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
        </div>
      )}
      {(title || subtitle || eyebrow || actions) && (
        <header className="ui-page-header">
          <div>
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="ui-page-header-actions">{actions}</div>}
        </header>
      )}
    </>
  );
}
