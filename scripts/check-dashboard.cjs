// Server-render the real dashboard component without Next's dev server or a login.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

require.extensions['.tsx'] = (module, filename) => {
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};
require.extensions['.css'] = (module) => {
  module.exports = new Proxy({}, { get: (_, name) => String(name) });
};
const Dashboard = require('../components/admin/DashboardOverview.tsx').default;
const data = {
  asOf: '2026-12-15T12:00:00Z',
  month: 'December 2026',
  timezone: 'UTC',
  trainee: { total: 1200, active: 23, enrolled: 7, expiring: 3 },
  trainer: { metricsConfirmed: false, total: 4, active: 3, assigned: 2, unassigned: 2 },
  batch: { total: 8, ongoing: 4, upcoming: 3, completed: 1 },
  course: { total: 5, active: 4, archived: 1, enrolled: 3 },
};
const html = renderToStaticMarkup(React.createElement(Dashboard, { data }));
const sections = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1]);
assert.deepEqual(sections, ['Trainee', 'Trainer', 'Batch', 'Course']);
const labels = [...html.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]);
assert.equal(labels.length, 16);
assert.deepEqual(labels.slice(0, 4), [
  'Total Trainees',
  'Active Trainees',
  'Enrolled this Month',
  'Expiring this Month',
]);
assert.ok(html.includes('1,200'));
assert.ok(html.includes('Provisional metrics'));
for (const href of [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])) {
  const page = path.join(__dirname, '..', 'pages', href);
  assert.ok(
    fs.existsSync(page + '.tsx') || fs.existsSync(path.join(page, 'index.tsx')),
    `Missing destination ${href}`
  );
}
for (const group of ['trainee', 'trainer', 'batch', 'course']) {
  for (const key of Object.keys(data[group]))
    if (typeof data[group][key] === 'number') data[group][key] = 0;
}
const empty = renderToStaticMarkup(React.createElement(Dashboard, { data }));
assert.equal([...empty.matchAll(/>0<\/p>/g)].length, 16);
console.log(
  'Dashboard checks passed: four sections, 16 cards, exact labels, valid links, formatted counts and zero states.'
);
