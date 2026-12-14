/** @jest-environment node */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isNativeLeadPath } from './native-backend';
import { isProviderOAuthPath } from './provider-oauth';

jest.mock('../../../lib/auth/server', () => ({}));
jest.mock('next/server', () => ({}));

test('every mapped CRM router endpoint reaches FastAPI or its browser OAuth bridge', () => {
  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'contracts/lead-routes.json'), 'utf8')) as Record<string, string[]>;
  const missing: string[] = [];
  for (const [source, endpoints] of Object.entries(manifest)) {
    if (!source.startsWith('features/lead-management/server/routes/')) continue;
    for (const endpoint of endpoints) {
      const [method, fullPath] = endpoint.split(' ');
      const path = fullPath.replace('/api/lead-management', '').replace(/\{([^}]+)\}/g, (_, name: string) => {
        if (['surface', 'scope', 'kind'].includes(name)) return 'leads';
        if (name === 'content_sid') return 'HX' + '1'.repeat(32);
        if (name === 'provider') return source.includes('google') ? 'google' : 'slack';
        if (name === 'action') return 'schedule';
        return '12345678-1234-1234-1234-123456789012';
      });
      if (!isNativeLeadPath(path, method) && !isProviderOAuthPath(path)) missing.push(endpoint);
    }
  }
  expect(missing).toEqual([]);
});
