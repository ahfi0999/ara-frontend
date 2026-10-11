import { isWorkspaceConfigured } from "@crm/lib/configuration";

export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ service: "lead-management", configured: isWorkspaceConfigured() }, {
    headers: { "Cache-Control": "no-store" },
  });
}
