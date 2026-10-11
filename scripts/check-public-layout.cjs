// Isolated headless browser: public login only, no stored sessions or provider navigation.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const runtime = path.resolve(__dirname, '../.runtime');
fs.mkdirSync(runtime, { recursive: true });
const profile = fs.mkdtempSync(path.join(runtime, 'public-layout-'));
const browser = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
  '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
  '--user-data-dir=' + profile, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
let socket;
const pending = new Map();
let sequence = 0;
function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Browser command timed out: ' + method)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
(async () => {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100 && !fs.existsSync(portFile); attempt++) await sleep(100);
  if (!fs.existsSync(portFile)) throw new Error('Isolated browser did not start');
  const port = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0]);
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = pages.find(value => value.type === 'page' && value.url === 'about:blank');
  if (!page) throw new Error('Isolated blank page missing');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const response = JSON.parse(event.data);
    const task = pending.get(response.id);
    if (!task) return;
    clearTimeout(task.timer); pending.delete(response.id);
    if (response.error) task.reject(new Error(response.error.message)); else task.resolve(response.result);
  };
  await send('Page.enable');
  const results = [];
  for (const [label, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: label === 'mobile' });
    await send('Page.navigate', { url: 'http://localhost:3001' });
    for (let attempt = 0; attempt < 60; attempt++) {
      const ready = await send('Runtime.evaluate', { expression: "document.readyState === 'complete' && !!document.querySelector('#login-title')", returnByValue: true });
      if (ready.result.value) break;
      await sleep(100);
    }
    await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
    const metrics = await send('Runtime.evaluate', { expression: `JSON.stringify({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,title:document.querySelector('#login-title')?.textContent,titleFont:getComputedStyle(document.querySelector('#login-title')).fontFamily,inputVisible:document.querySelector('input[type=email]').getBoundingClientRect().right<=innerWidth})`, returnByValue: true });
    results.push({ label, ...JSON.parse(metrics.result.value) });
    const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(runtime, `login-${label}-preview.png`), Buffer.from(screenshot.data, 'base64'));
  }
  fs.writeFileSync(path.join(runtime, 'public-layout-check.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
  if (results.some(result => result.scrollWidth > result.width || !result.inputVisible)) process.exitCode = 1;
  await send('Browser.close');
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => {
  socket?.close(); browser.kill();
  for (const task of pending.values()) clearTimeout(task.timer);
});
