import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../../', import.meta.url));
const checks = resolve(root, 'backend/storage/framework/testing/browser');
await mkdir(checks, { recursive: true });
const profile = await mkdtemp(join(checks, 'chrome-'));
const chrome = spawn(process.env.CHROME_EXECUTABLE ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless', '--no-first-run', '--disable-background-networking',
  '--remote-debugging-port=0', `--window-size=${process.env.DINEFLOW_SMOKE_WINDOW ?? '1440,900'}`, `--user-data-dir=${profile}`,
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

async function snapshot(label) {
  if (process.env.DINEFLOW_SMOKE_CAPTURE !== '1') return;
  const size = (process.env.DINEFLOW_SMOKE_WINDOW ?? '1440,900').replace(',', 'x');
  if (!/^\d+x\d+$/.test(size)) throw new Error('Invalid screenshot size');
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(checks, `ux-${label}-${size}.png`), Buffer.from(data, 'base64'));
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
  if (process.env.DINEFLOW_SMOKE_WINDOW) {
    const [width, height] = process.env.DINEFLOW_SMOKE_WINDOW.split(',').map(Number);
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }
  if (process.env.DINEFLOW_SMOKE_LOCALE) {
    const userAgent = await evaluate('navigator.userAgent');
    await send('Emulation.setUserAgentOverride', {
      userAgent,
      acceptLanguage: process.env.DINEFLOW_SMOKE_LOCALE,
    });
  }
  if (process.env.DINEFLOW_SMOKE_QR_PRINT === '1') {
    const sheet = await send('Page.navigate', { url: 'http://localhost:7358/' });
    if (sheet.errorText) throw new Error(sheet.errorText);
    await until('The QR print sheet did not render its heading and image', () => evaluate(
      `(() => {
        const qr = document.querySelector('img');
        const table = 'Bàn 03 <sân vườn>';
        return document.title === 'DineFlow · ' + table &&
          document.querySelector('h1')?.textContent === table &&
          qr?.naturalWidth === 900 && qr?.naturalHeight === 900 &&
          qr.style.padding === '8mm' && qr.src.startsWith('data:image/png;base64,');
      })()`,
    ));
    await snapshot('table-qr-print');
    console.log('Chrome rendered the table QR print sheet: PASS');
  } else {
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
      if (response.status !== 200 || !payload.data.some(item => item.id === 'demo-tra-dao')) return false;
      const photos = payload.data.filter(row => row.image?.startsWith('menu-photos/'));
      if (photos.length < 10) return false;
      for (const item of photos) {
        const photo = await fetch('http://localhost:8000/api/v1/' + item.image);
        if (!photo.ok) return false;
        const bitmap = await createImageBitmap(await photo.blob());
        const valid = bitmap.width > 100 && bitmap.height > 100;
        bitmap.close();
        if (!valid) return false;
      }
      return true;
    })()`);
    if (!catalog) throw new Error('Browser API/CORS check failed');
    console.log('Chrome loaded Flutter, fetched the Laravel catalog and decoded its food photos: PASS');

    // Flutter exposes the controls after its accessibility placeholder is activated.
    await evaluate("window.dineflowSmokeElements('flt-semantics-placeholder')[0]?.click()");
    await until('Flutter sign-in guest action did not render', () => evaluate(
      `(() => {
        window.dineflowSmokeElements('flt-semantics-placeholder')[0]?.click();
        return window.dineflowSmokeElements('flt-semantics,[aria-label]').some(
          node => /browse the menu as a guest|khám phá thực đơn/i.test(
            node.getAttribute('aria-label') ?? node.textContent));
      })()`,
    ));
    await snapshot('flutter-login');
    const menuStart = performance.now();
    await until('Login screen did not expose guest navigation', () => evaluate(
      `(() => {
        const label = /^(browse the menu as a guest|khám phá thực đơn)$/i;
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
        node => /Phở bò|Trà đào \\(demo\\)|Bún thịt nướng|Cơm gà nướng/.test(node.getAttribute('aria-label') ?? node.textContent),
      )`,
    ));
    console.log('Chrome guest navigation and rendered E-Menu: PASS (' + Math.round(performance.now() - menuStart) + ' ms)');
    await snapshot('flutter-menu');
    await until('Menu did not offer a dish action', () => evaluate(
      `(() => {
        const button = window.dineflowSmokeElements('flt-semantics,[aria-label]').filter(
          node => /^(add|thêm)$/i.test((node.getAttribute('aria-label') ?? node.textContent).trim()),
        ).at(-1);
        if (!button) return false;
        (button.closest('[role="button"]') ?? button).click();
        return true;
      })()`,
    ));
    await until('Dish detail did not render an add-to-cart action', () => evaluate(
      `window.dineflowSmokeElements('flt-semantics,[aria-label]').some(
        node => /(?:add dish|thêm món).*[₫]/i.test(node.getAttribute('aria-label') ?? node.textContent),
      )`,
    ));
    console.log('Chrome rendered live Laravel dish details and price: PASS');

    // A signed locator identifies a table. An unauthenticated browser must see login.
    const locator = 'tqr1.01J00000000000000000000000.' + 'a'.repeat(64);
    const fragment = '/table?' + new URLSearchParams({ branch: 'demo-q1', session: locator });
    await evaluate(`location.hash = ${JSON.stringify(fragment)}; true`);
    await until('Table link did not preserve its destination at login', () => evaluate(
      `location.hash === ${JSON.stringify('#' + fragment)} &&
        window.dineflowSmokeElements('flt-semantics,[aria-label]').some(
          node => /sign in to join your table|đăng nhập để vào bàn/i.test(node.getAttribute('aria-label') ?? node.textContent))`,
    ));
    console.log('Chrome retained the table locator at the Firebase sign-in screen: PASS');

    if (process.env.DINEFLOW_SMOKE_REACT === '1') {
      await send('Page.navigate', { url: 'http://localhost:5173/login' });
      await until('Original React login was not rendered', () => evaluate(
        `document.querySelector('.auth-brand-icon')?.getBoundingClientRect().width === 45
          && getComputedStyle(document.querySelector('.auth-story')).backgroundColor === 'rgb(18, 62, 50)'`,
      ));
      await snapshot('react-login');
      if (!await evaluate(`(() => {
        const guest = document.querySelector('.auth-customer-intro .auth-primary');
        guest?.click();
        return Boolean(guest);
      })()`)) throw new Error('React guest action missing');
      await until('Original React menu cards did not render', () => evaluate(
        `document.body.innerText.includes('E-Menu Gọi Món') && Boolean(document.querySelector('.card img[src]'))`,
      ));
      await snapshot('react-menu');
      console.log('Chrome rendered the original React login and guest menu: PASS');
    }
  }
} catch (error) {
  console.error(error.message);
  if (sessionId) {
    const state = await evaluate(`({
      route: location.hash.split('?')[0],
      labels: window.dineflowSmokeElements?.('[aria-label]').slice(0, 20)
        .map(node => node.getAttribute('aria-label')),
    })`).catch(() => null);
    if (state) console.error(JSON.stringify(state));
  }
  process.exitCode = 1;
} finally {
  socket?.close();
  chrome.kill();

}
