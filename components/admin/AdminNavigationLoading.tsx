import { ReactNode } from 'react';
import NavigationLoading from '../ui/NavigationLoading';

export default function AdminNavigationLoading({ children }: { children: ReactNode }) {
  return <NavigationLoading scrollId="admin-content">{children}</NavigationLoading>;
}
