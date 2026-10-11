// Run from any directory. Scan all source, including unused files, before sharing.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const failures = [];
const forbidden = /^(?:auth0$|jsonwebtoken$|jwks-rsa$|@prisma\/|prisma$|drizzle-|pg$|postgres$|psycopg|@langchain\/|@anthropic-ai\/|openai$|@aws-sdk\/|nodemailer$|imapflow$|resend$|twilio$)/;
const backendEnv = /\b(?:DATABASE_URL|LMS_DATABASE_URL|LEAD_MANAGEMENT_APP_DATABASE_URL|AUTH0_M2M_CLIENT_SECRET|AUTH0_MANAGEMENT_CLIENT_SECRET|AWS_SECRET_ACCESS_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|SLACK_CLIENT_SECRET|GOOGLE_CLIENT_SECRET|TWILIO_AUTH_TOKEN|BLOB_READ_WRITE_TOKEN)\b/;
let count = 0;
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['node_modules', 'coverage', 'out', 'build', 'public', 'assets'].includes(entry.name)) continue;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { visit(file); continue; }
    if (!/\.(ts|tsx|js|cjs|mjs)$/.test(file) || file === __filename) continue;
    const source = fs.readFileSync(file, 'utf8');
    const label = path.relative(root, file);
    count++;
    for (const imported of ts.preProcessFile(source, true, true).importedFiles) {
      if (forbidden.test(imported.fileName)) failures.push(`${label}: backend package ${imported.fileName}`);
    }
    if (backendEnv.test(source)) failures.push(`${label}: backend-only configuration`);
    if (/(?:\.\.\/)+(?:backend-beta|beta)\//.test(source)) failures.push(`${label}: sibling repository dependency`);
  }
}
visit(root);
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
  if (forbidden.test(name)) failures.push(`package.json: backend package ${name}`);
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log(`Frontend boundary check passed (${count} source files; no backend packages, secrets, or sibling imports).`);
