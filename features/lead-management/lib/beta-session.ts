export type BetaSession = {
  user: { sub: string; email: string; emailVerified: boolean; name: string };
  access: "beta-admin";
};

export function betaOrigin(): string {
  return (process.env.AUTH0_BASE_URL || "http://localhost:3001").replace(/\/+$/, "");
}

/** Validate every request against Beta's own encrypted, live login session. */
export async function readBetaSession(cookie: string | undefined): Promise<{
  session?: BetaSession; status: number;
}> {
  if (!cookie) return { status: 401 };
  const origin = (process.env.BETA_INTERNAL_ORIGIN || betaOrigin()).replace(/\/+$/, "");
  try {
    const response = await fetch(`${origin}/api/lead-management/session`, {
      headers: { cookie }, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { status: response.status === 403 ? 403 : response.status === 401 ? 401 : 503 };
    const session = await response.json() as BetaSession;
    if (session.access !== "beta-admin" || !session.user?.sub) return { status: 403 };
    return { session, status: 200 };
  } catch {
    return { status: 503 };
  }
}

export function isAllowedMutation(method: string, origin?: string): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) return true;
  return origin === betaOrigin();
}
