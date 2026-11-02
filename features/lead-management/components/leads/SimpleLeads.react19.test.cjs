const React = require('react');
const { createRoot } = require('react-dom/client');
const { MantineProvider } = require('@mantine/core');
const { SimpleLeads } = require('./SimpleLeads');

test('App Router React 19 renders filters and both dialogs without legacy ref access', async () => {
  expect(React.version).toMatch(/^19/);
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = jest.fn(query => ({ matches: false, media: query,
    addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({
    leads: [{ id: '1', name: 'Test lead', email: 'test@example.test', sourceGroup: 'Email', status: 'new', conversion: null }],
    metrics: { total: 1, sources: { Email: 1, Phone: 0, WhatsApp: 0, Facebook: 0, Other: 0 } },
    courses: [{ id: 1, title: 'Course' }], batches: [], advisors: [],
  }) }));
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const click = async text => {
    const button = [...container.querySelectorAll('button')].find(node => node.textContent === text);
    expect(button).toBeTruthy();
    await React.act(async () => button.click());
  };
  try {
    await React.act(async () => root.render(React.createElement(MantineProvider, null, React.createElement(SimpleLeads))));
    expect(container.querySelector('select[aria-label="Filter by source"]')).toBeTruthy();
    await click('Add lead');
    expect(container.querySelector('dialog[open]')).toBeTruthy();
    await click('Close');
    await click('Enroll');
    expect(container.querySelector('dialog[open]')).toBeTruthy();
    expect(errors.mock.calls.filter(args => args.some(arg => String(arg).includes('element.ref')))).toEqual([]);
  } finally {
    await React.act(async () => root.unmount());
    container.remove();
    errors.mockRestore();
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
