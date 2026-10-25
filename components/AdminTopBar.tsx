import AdminSideNav from './AdminSideNav';
import AdminHeader from './admin-header';
import Logo from './Logo';
import useGlassHeader from './ui/useGlassHeader';
import styles from '../styles/admin-shell.module.css';

/** Logo, floating dock and account actions. Shared by the LMS admin layout and the CRM workspace. */
export default function AdminTopBar() {
  const header = useGlassHeader();
  return (
    <header ref={header} className={styles.topBar}>
      <span className={styles.brand}>
        <Logo width={144} height={72} href="/admin" />
      </span>
      <AdminSideNav />
      <div className={styles.topActions}>
        <AdminHeader />
      </div>
    </header>
  );
}
