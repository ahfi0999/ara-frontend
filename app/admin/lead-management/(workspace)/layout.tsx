import { AppShell } from "@crm/components/shell/AppShell";

export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return AppShell({ children });
}
