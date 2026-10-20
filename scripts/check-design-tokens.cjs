const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '../styles/fiona-system.css'), 'utf8');
function luminance(rgb) {
  return rgb
    .map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}
for (const name of ['text', 'muted', 'primary', 'success', 'warning', 'danger', 'input-border']) {
  const match = css.match(new RegExp(`--ui-rgb-${name}: ([\\d ]+);`));
  assert.ok(match, `Missing ${name} token`);
  const ratio = 1.05 / (luminance(match[1].split(' ').map(Number)) + 0.05);
  assert.ok(
    ratio >= (name === 'input-border' ? 3 : 4.5),
    `${name}: ${ratio.toFixed(2)} fails contrast against white`
  );
}
assert.ok(css.includes('prefers-reduced-motion: reduce'));
assert.ok(css.includes(':focus-visible'));
console.log(
  'Shared token checks passed: text/semantic colors >=4.5:1 on white, input borders >=3:1, focus and reduced-motion rules present.'
);
