import { SimpleLeadShell } from './SimpleLeadShell';

export async function AppShell({ children }: { children: React.ReactNode }) {
  return <SimpleLeadShell>{children}</SimpleLeadShell>;
}
