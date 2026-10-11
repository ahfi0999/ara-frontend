import { cookies } from "next/headers";
import { betaOrigin } from "./beta-session";

// Selected only by the server webpack build; never shipped in browser bundles.
export async function sessionHeaders(): Promise<Record<string, string>> {
  return { cookie: (await cookies()).toString(), origin: betaOrigin() };
}
