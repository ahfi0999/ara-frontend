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
  trainer: { metricsConfirmed: true, total: 4, active: 3, assigned: 2, unassigned: 2 },
  batch: { total: 8, ongoing: 4, upcoming: 3, completed: 1 },
  course: { total: 5, live: 4, running: 2, upcoming: 1, active: 4, archived: 1, enrolled: 3 },
};
const html = renderToStaticMarkup(React.createElement(Dashboard, { data }));
const sections = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1]);
assert.deepEqual(sections, ['Trainee', 'Trainer', 'Batch', 'Course']);
const labels = [...html.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]);
assert.equal(labels.length, 16);
assert.deepEqual(labels, [
  'Total Trainees',
  'Active Trainees',
  'Enrolled This Month',
  'Expiring This Month',
  'Total Trainers',
  'Active Trainers',
  'Assigned Trainers',
  'Unassigned Trainers',
  'Total Batches',
  'Ongoing Batches',
  'Upcoming Batches',
  'Completed Batches',
  'Total Courses',
  'Live Courses',
  'Currently Running Courses',
  'Upcoming Courses',
]);
assert.ok(html.includes('1,200'));
assert.ok(!html.includes('Provisional metrics'));
assert.ok(html.includes('Assigned to at least one batch'));
assert.ok(!html.includes('Archived Courses'));
assert.ok(!html.includes('Courses with Enrollments'));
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
for (const invalid of [undefined, null, '', ' ', false, -1, 'invalid', NaN, Infinity, -Infinity]) {
  const incomplete = structuredClone(data);
  for (const group of ['trainee', 'trainer', 'batch', 'course']) {
    for (const key of Object.keys(incomplete[group])) {
      if (typeof incomplete[group][key] === 'number') incomplete[group][key] = invalid;
    }
  }
  const rendered = renderToStaticMarkup(React.createElement(Dashboard, { data: incomplete }));
  assert.equal([...rendered.matchAll(/>Unavailable<\/p>/g)].length, 16);
  assert.equal([...rendered.matchAll(/>0<\/p>/g)].length, 0);
  assert.ok(!rendered.includes('NaN'));
  assert.ok(!rendered.includes('Infinity'));
}
const partial = renderToStaticMarkup(
  React.createElement(Dashboard, { data: { month: data.month, timezone: 'UTC' } })
);
assert.equal([...partial.matchAll(/>Unavailable<\/p>/g)].length, 16);
assert.ok(partial.includes('Learning overview'));
// Actual dashboard palette: small text >= 4.5:1, chart strokes >= 3:1.
function luminance(hex) {
  const values = hex.match(/[a-f0-9]{2}/gi).map((value) => parseInt(value, 16) / 255);
  return values
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
}
for (const [foreground, background, minimum] of [
  ['#192641', '#ffffff', 4.5],
  ['#7d4c13', '#fff4e0', 4.5],
  ['#126b50', '#eaf6f1', 4.5],
  ['#5c687b', '#eef0f5', 4.5],
  ['#5c687b', '#f7f8fa', 4.5],
  ['#4255c9', '#ffffff', 4.5],
  ['#a6b5d0', '#13213b', 4.5],
  ['#d9e2f3', '#13213b', 4.5],
  ['#c8d2e4', '#23345c', 4.5],
  ['#bac8df', '#23345c', 4.5],
  ['#bd5166', '#ffffff', 3],
  ['#b57c2c', '#ffffff', 3],
  ['#6375db', '#ffffff', 3],
]) {
  const a = luminance(foreground),
    b = luminance(background);
  assert.ok(
    (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= minimum,
    `Contrast ${foreground} on ${background}`
  );
}
const dashboardCss = fs.readFileSync(
  path.join(__dirname, '../components/admin/DashboardOverview.module.css'),
  'utf8'
);
assert.ok(dashboardCss.includes('prefers-reduced-motion: reduce'));
assert.ok(dashboardCss.includes(':focus-visible'));
console.log(
  'Dashboard checks passed: four sections, 16 exact metrics, valid links, formatted counts, genuine zeros, unavailable invalid counts and missing groups.'
);
