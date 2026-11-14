import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../../', import.meta.url));
const checks = resolve(root, '.rebuild-check');
await mkdir(checks, { recursive: true });
const profile = await mkdtemp(join(checks, 'chrome-'));
const chrome = spawn(process.env.CHROME_EXECUTABLE ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless', '--no-first-run', '--disable-background-networking',
  '--remote-debugging-port=0', '--window-size=1200,900', `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore', windowsHide: true });

const pending = new Map();
let sequence = 0;
let sessionId;
let socket;
let launchError;
chrome.on('error', (error) => { launchError = error; });

function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chrome timed out at ${method}`));
    }, 10_000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

async function evaluate(expression) {
  const response = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  if (response.exceptionDetails) throw new Error('Browser assertion script failed');
  return response.result.value;
}

async function until(label, probe) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const result = await probe();
    if (result) return result;
    await delay(300);
  }
  throw new Error(label);
}

try {
  const endpoint = await until('Chrome did not expose its debugging endpoint', async () => {
    if (launchError) throw new Error('Chrome failed to start');
    const config = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    const [port, path] = config.trim().split(/\r?\n/);
    return /^\d+$/.test(port) && path?.startsWith('/devtools/browser/')
      ? `ws://127.0.0.1:${port}${path}` : null;
  });
  socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome connection timed out')), 10_000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Chrome connection failed')); }, { once: true });
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  const navigation = await send('Page.navigate', { url: 'http://localhost:7357/' });
  if (navigation.errorText) throw new Error(navigation.errorText);
  await until('Flutter did not render', () => evaluate("Boolean(document.querySelector('flutter-view'))"));
  await evaluate(`window.dineflowSmokeElements = selector => {
    function find(root) {
      return [...root.querySelectorAll(selector), ...[...root.querySelectorAll('*')]
        .flatMap(node => node.shadowRoot ? find(node.shadowRoot) : [])];
    }
    return find(document);
  }`);
  const catalog = await evaluate(`(async () => {
    const response = await fetch('http://localhost:8000/api/v1/menu-items?branch_id=demo-q1');
    const payload = await response.json();
    return response.status === 200 && payload.data.some(item => item.id === 'demo-tra-dao');
  })()`);
  if (!catalog) throw new Error('Browser API/CORS check failed');
  console.log('Chrome loaded Flutter and fetched live Laravel catalog: PASS');

  // Flutter exposes the controls after its accessibility placeholder is activated.
  await evaluate("window.dineflowSmokeElements('flt-semantics-placeholder')[0]?.click()");
  await until('Login screen did not expose guest navigation', () => evaluate(
    `(() => {
      const label = /^(browse the menu as a guest|xem thực đơn với tư cách khách)$/i;
      const button = window.dineflowSmokeElements('flt-semantics,[aria-label]').filter(
        node => label.test((node.getAttribute('aria-label') ?? node.textContent).trim()),
      ).at(-1);
      if (!button) return false;
      const control = button.closest('[role="button"]') ?? button;
      control.click();
      return true;
    })()`,
  ));
  await until('Guest button did not navigate', () => evaluate("location.hash === '#/menu'"));
  await until('Guest menu did not render seeded dish', () => evaluate(
    `window.dineflowSmokeElements('flt-semantics,[aria-label]').some(
      node => /Trà đào \\(demo\\)/.test(node.getAttribute('aria-label') ?? node.textContent),
    )`,
  ));
  console.log('Chrome guest navigation and rendered E-Menu: PASS');
} catch (error) {
  console.error(error.message);
  if (sessionId) {
    const state = await evaluate(`({
      route: location.hash,
      labels: window.dineflowSmokeElements?.('[aria-label]').slice(0, 20)
        .map(node => node.getAttribute('aria-label')),
    })`).catch(() => null);
    if (state) console.error(JSON.stringify(state));
  }
  process.exitCode = 1;
} finally {
  socket?.close();
  chrome.kill();
  console.log('Chrome profile is isolated under .rebuild-check.');
}
