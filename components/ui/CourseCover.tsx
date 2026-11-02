import {
  BarChart3,
  BookOpen,
  Briefcase,
  Cloud,
  Code2,
  Cpu,
  Database,
  Layers,
  Settings,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import styles from './CourseCover.module.css';

// The first matching keyword in the title picks the cover icon.
const ICONS: [RegExp, LucideIcon][] = [
  [/\b(ai|artificial|machine learning|ml|deep learning)\b/i, Cpu],
  [/\b(data|analytics|analysis|bi|power bi|tableau|statistic)/i, BarChart3],
  [/\b(sql|postgres|mysql|database|mongo)/i, Database],
  [/\b(python|java|terminal|linux|shell|devops)\b/i, Terminal],
  [/\b(web|html|css|javascript|react|frontend|full[- ]?stack)/i, Code2],
  [/\b(cloud|aws|azure|gcp)\b/i, Cloud],
  [/\b(servicenow|administration|admin|itsm)\b/i, Settings],
  [/\b(business|management|finance|marketing)\b/i, Briefcase],
  [/\b(course|program|foundation)/i, BookOpen],
];

function iconFor(title: string): LucideIcon {
  return ICONS.find(([pattern]) => pattern.test(title))?.[1] ?? Layers;
}

/** A tone picked from the title, so a course keeps the same cover everywhere. */
function toneFor(title: string) {
  return [...title].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 4;
}

/**
 * The course picture when there is one; otherwise a branded cover with the
 * title and an icon, so every course card looks consistent.
 */
export default function CourseCover({
  title,
  picture,
  iconOnly = false,
  className,
}: {
  title: string;
  picture?: string | null;
  /** Hide the title on the cover, e.g. when it is shown right beside it. */
  iconOnly?: boolean;
  className?: string;
}) {
  if (picture) {
    return (
      <div className={`${styles.frame} ${className ?? ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture} alt="" />
      </div>
    );
  }
  const Icon = iconFor(title);
  return (
    <div className={`${styles.frame} ${className ?? ''}`}>
      <div
        className={`${styles.cover} ${iconOnly ? styles.iconOnly : ''}`}
        data-tone={toneFor(title)}
        role="img"
        aria-label={`${title} cover`}
      >
        <div className={styles.text}>
          <i />
          <b>{title}</b>
        </div>
        <div className={styles.icon}>
          <Icon strokeWidth={1.8} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
