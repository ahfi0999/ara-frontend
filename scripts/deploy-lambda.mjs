// Deploy website code only: keep the Lambda's settings and secrets, and restore the previous
// code if the deployed site fails its checks. LAMBDA_FUNCTION and LAMBDA_URL name the
// environment's Lambda; run scripts/package-lambda.sh first.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const FUNCTION = process.env.LAMBDA_FUNCTION;
const SITE = (process.env.LAMBDA_URL || '').replace(/\/+$/, '');
if (!FUNCTION || !SITE) throw new Error('Set LAMBDA_FUNCTION and LAMBDA_URL');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.join(root, '.runtime/lambda-frontend.zip');
const previous = path.join(root, '.runtime/lambda-frontend-previous.zip');

function aws(...args) {
  let out;
  try {
    out = execFileSync('aws', ['lambda', ...args, '--region', 'ap-south-1', '--output', 'json'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    // stdout can hold the function's settings, which include secrets: never print it.
    throw new Error(`AWS Lambda command failed: ${args[0]} ${args[1] ?? ''}`.trim());
  }
  return out.trim() ? JSON.parse(out) : {};
}

async function expectStatus(urlPath, expected) {
  let status = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const response = await fetch(SITE + urlPath, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
      status = response.status;
      if (status === expected) return response;
    } catch {
      status = 0;
    }
    await sleep(5000);
  }
  throw new Error(`${urlPath}: expected ${expected}, received ${status}`);
}

async function smoke() {
  // The sign-in page renders on the server, its scripts load, and the session route answers.
  const page = await (await expectStatus('/', 200)).text();
  const script = page.match(/\/_next\/static\/[^"'\s]+\.js/)?.[0];
  if (!script) throw new Error('/: the sign-in page has no Next.js scripts');
  await expectStatus(script, 200);
  await expectStatus('/api/auth/me', 204);
}

const current = aws('get-function', '--function-name', FUNCTION);
// The signed download URL is a credential: never log it.
const download = await fetch(current.Code.Location, { signal: AbortSignal.timeout(120000) });
if (!download.ok) throw new Error('Could not keep a copy of the current code');
writeFileSync(previous, Buffer.from(await download.arrayBuffer()));
const expected = createHash('sha256').update(readFileSync(pkg)).digest('base64');
let updated = false;
try {
  aws('update-function-code', '--function-name', FUNCTION, '--revision-id', current.Configuration.RevisionId,
    '--zip-file', `fileb://${pkg}`);
  updated = true;
  aws('wait', 'function-updated-v2', '--function-name', FUNCTION);
  if (aws('get-function-configuration', '--function-name', FUNCTION).CodeSha256 !== expected) {
    throw new Error('Deployed package digest does not match the tested build');
  }
  await smoke();
  console.log(`${FUNCTION} updated; package digest, sign-in page, scripts and session checks passed.`);
} catch (error) {
  if (updated) {
    aws('wait', 'function-updated-v2', '--function-name', FUNCTION);
    aws('update-function-code', '--function-name', FUNCTION, '--zip-file', `fileb://${previous}`);
    aws('wait', 'function-updated-v2', '--function-name', FUNCTION);
    console.error('Deployment checks failed; previous code restored.');
  }
  throw error;
} finally {
  rmSync(previous, { force: true });
}
