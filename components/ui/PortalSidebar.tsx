import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Tooltip } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from '@tabler/icons-react';
import Logo from '../Logo';
import SlidingDock from './SlidingDock';
import { brandLogoAlt } from '../../lib/data/account';
import styles from '../../styles/admin-shell.module.css';

/*
 * The portal sidebar: the top bar's floating dock, standing up. Same pills,
 * same sliding active pill and hover pill, same type. Admin, CRM, trainee and
 * trainer shells all use it; each passes its own sections.
 */

export type SidebarItem = { label: string; icon: React.FC<any>; href: string; active: boolean };
export type SidebarSection = { label?: string; items: SidebarItem[] };

// The collapsed choice is shared by every portal and every tab.
const KEY = 'fiona.sidebar.collapsed';
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  const storage = (event: StorageEvent) => event.key === KEY && listener();
  window.addEventListener('storage', storage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', storage);
  };
}
function read() {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function useSidebarCollapsed(): [boolean, (value: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const set = (value: boolean) => {
    try {
      window.localStorage.setItem(KEY, value ? '1' : '0');
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    listeners.forEach((listener) => listener());
  };
  return [collapsed, set];
}

/** Narrow laptops and tablets always get the icon rail; the toggle only shows on wide screens. */
const RAIL_QUERY = '(max-width: 75em)';

export default function PortalSidebar({
  sections,
  home,
  route,
}: {
  sections: SidebarSection[];
  home: string;
  route: string | null;
}) {
  const [collapsed] = useSidebarCollapsed();
  const narrow = useMediaQuery(RAIL_QUERY, false);
  const rail = collapsed || narrow;
  // Width changes animate only after the first paint, so a saved choice never plays on load.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={styles.sidebar}
      data-collapsed={collapsed || undefined}
      data-ready={ready || undefined}
    >
      <div className={styles.sideBrand}>
        <span className={styles.sideLogoFull}>
          <Logo width={116} height={58} href={home} />
        </span>
        <Link href={home} aria-label={`${brandLogoAlt} home`} className={styles.sideLogoMark}>
          <img src="/ara-mark.png" alt="" width={44} height={28} />
        </Link>
      </div>
      <SlidingDock className={styles.sideDock} route={route}>
        {sections.map((section, index) => (
          <div className={styles.sideSection} key={section.label || index}>
            {section.label && (
              <span className={styles.sideLabel} aria-hidden>
                {section.label}
              </span>
            )}
            <nav aria-label={section.label || 'Main'} className={styles.sideList}>
              {section.items.map((item) => (
                <Tooltip
                  key={item.href}
                  label={item.label}
                  position="right"
                  offset={14}
                  withinPortal
                  disabled={!rail}
                >
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    className={`${item.active ? styles.dockItemActive : styles.dockItem} ${
                      styles.sideItem
                    }`}
                  >
                    <item.icon size={19} stroke={1.8} aria-hidden className={styles.sideIcon} />
                    <span className={styles.sideText}>{item.label}</span>
                  </Link>
                </Tooltip>
              ))}
            </nav>
          </div>
        ))}
        <div className={styles.sideFoot}>
          <SidebarToggle rail={rail} />
        </div>
      </SlidingDock>
    </div>
  );
}

/** Foot of the sidebar: collapses it to icons and back. Hidden where the rail is forced. */
function SidebarToggle({ rail }: { rail: boolean }) {
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const Icon = collapsed ? IconLayoutSidebarLeftExpand : IconLayoutSidebarLeftCollapse;
  const label = collapsed ? 'Expand the menu' : 'Collapse the menu';
  return (
    <Tooltip label={label} position="right" offset={14} withinPortal disabled={!rail}>
      <button
        type="button"
        className={`${styles.dockItem} ${styles.sideItem} ${styles.sideToggle}`}
        aria-label={label}
        aria-pressed={collapsed}
        onClick={() => setCollapsed(!collapsed)}
      >
        <Icon size={19} stroke={1.8} aria-hidden className={styles.sideIcon} />
        <span className={styles.sideText}>Collapse menu</span>
      </button>
    </Tooltip>
  );
}

/** Phones: the same pages in a floating bottom bar. */
export function PortalBottomBar({ items, route }: { items: SidebarItem[]; route: string | null }) {
  return (
    <SlidingDock label="Portal navigation" className={styles.bottomBar} route={route}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={item.active ? styles.bottomItemActive : styles.bottomItem}
        >
          {item.label}
        </Link>
      ))}
    </SlidingDock>
  );
}
