// CSS imports in standalone Jest configs: class names come back as their own keys,
// so `styles.dockItemActive` renders as "dockItemActive" and tests stay readable.
module.exports = new Proxy(
  {},
  {
    get: (_target, key) => (key === '__esModule' ? false : String(key)),
  }
);
