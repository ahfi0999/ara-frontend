export type BetaSession = {
  user: { sub: string; email: string; emailVerified: boolean; name: string };
  access: 'beta-admin';
};

export function betaOrigin(): string {
  return (process.env.AUTH0_BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');
}

export function isAllowedMutation(method: string, origin?: string): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return true;
  return origin === betaOrigin();
}
