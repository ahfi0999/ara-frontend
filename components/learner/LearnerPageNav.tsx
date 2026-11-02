import Link from 'next/link';
import BackLink from '../ui/BackLink';

/**
 * Back button and breadcrumb row for learner inner pages whose header is not
 * the standard page title (lesson player, certificate request). Same markup
 * and classes as the shared PageHeader navigation.
 */
export default function LearnerPageNav({
  back,
  breadcrumbs,
}: {
  back: { href: string; label: string };
  breadcrumbs: { title: string; href: string }[];
}) {
  return (
    <div className="ui-page-nav">
      <BackLink fallback={back} />
      <nav aria-label="Breadcrumb">
        <ol className="ui-breadcrumbs">
          {breadcrumbs.map((item, index) => (
            <li key={`${index}-${item.href}`}>
              {index === breadcrumbs.length - 1 ? (
                <span aria-current="page">{item.title}</span>
              ) : (
                <Link href={item.href}>{item.title}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
