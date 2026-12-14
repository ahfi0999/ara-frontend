import AdminHeader from './admin-header';
import Logo from './Logo';
import useGlassHeader from './ui/useGlassHeader';
import styles from '../styles/admin-shell.module.css';

/** Search, notifications and account, over the page. The logo shows here only on phones. */
export default function AdminTopBar() {
  const header = useGlassHeader();
  return (
    <header ref={header} className={styles.topBar}>
      <span className={styles.topBrand}>
        <Logo width={92} height={46} href="/admin" />
      </span>
      <div className={styles.topActions}>
        <AdminHeader />
      </div>
    </header>
  );
}
