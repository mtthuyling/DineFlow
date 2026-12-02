import { spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import type { FullConfig } from '@playwright/test';
async function port() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const value = (server.address() as { port: number }).port;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return value;
}
export default async function setup(_config: FullConfig) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
  const frontend = resolve(root, 'frontend');
  const backend = resolve(root, 'backend');
  const folder = resolve(backend, 'storage/framework/testing');
  await mkdir(folder, { recursive: true });
  await mkdir(resolve(root, '.rebuild-check'), { recursive: true });
  const id = randomUUID();
  const database = resolve(folder, `browser-${id}.sqlite`);
  const clock = resolve(folder, `browser-${id}.clock`);
  await writeFile(database, '');
  const now = new Date().toISOString();
  await writeFile(clock, now);
  const apiPort = await port();
  const webPort = await port();
  const api = `http://127.0.0.1:${apiPort}/api/v1`;
  const web = `http://127.0.0.1:${webPort}`;
  const identities = Object.fromEntries(
    ['admin', 'waiter', 'chef', 'customer'].map((key) => {
      const uid = `fixture-${key}`;
      const email = `${key}@fixture.example`;
      const name = {
        admin: 'Admin Fixture',
        waiter: 'Waiter Fixture',
        chef: 'Chef Fixture',
        customer: 'Customer Fixture',
      }[key]!;
      const timestamp = Math.floor(Date.now() / 1000);
      const token = [
        Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
        Buffer.from(
          JSON.stringify({
            aud: 'dineflow-fixture',
            iss: 'https://securetoken.google.com/dineflow-fixture',
            sub: uid,
            user_id: uid,
            email,
            email_verified: key !== 'admin',
            iat: timestamp,
            exp: timestamp + 7200,
            auth_time: timestamp,
            firebase: { sign_in_provider: 'password', identities: { email: [email] } },
          }),
        ).toString('base64url'),
        randomBytes(32).toString('base64url'),
      ].join('.');
      return [key, { uid, email, name, token, emailVerified: key !== 'admin' }];
    }),
  );
  const env = {
    ...process.env,
    APP_ENV: 'testing',
    APP_DEBUG: 'false',
    APP_KEY: 'base64:' + randomBytes(32).toString('base64'),
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: database,
    DB_URL: '',
    CACHE_STORE: 'array',
    SESSION_DRIVER: 'array',
    QUEUE_CONNECTION: 'sync',
    DINEFLOW_BROWSER_FIXTURE: '1',
    DINEFLOW_BROWSER_IDENTITIES: JSON.stringify(identities),
    DINEFLOW_TEST_CLOCK: clock,
    DINEFLOW_WEB_ORIGINS: web,
    DINEFLOW_PAYMENT_DEMO: 'true',
    DINEFLOW_APP_CHECK_MODE: 'off',
  };
  const php =
    process.env.PHP_BINARY ?? (process.platform === 'win32' ? 'C:/xampp/php/php.exe' : 'php');
  const seed = spawnSync(php, ['-d', 'extension=sodium', 'tests/Browser/seed.php'], {
    cwd: backend,
    env,
    encoding: 'utf8',
    windowsHide: true,
  });
  if (seed.status !== 0) throw new Error(`Fixture seed failed: ${seed.stderr}\n${seed.stdout}`);
  const fixture = { api, web, identities, ...JSON.parse(seed.stdout), clock, now };
  const fixturePath = resolve(folder, `browser-${id}.json`);
  await writeFile(fixturePath, JSON.stringify(fixture));
  process.env.DINEFLOW_BROWSER_DATA = fixturePath;
  const phpProcess = spawn(
    php,
    [
      '-d',
      'extension=sodium',
      '-S',
      `127.0.0.1:${apiPort}`,
      '-t',
      'public',
      'tests/Browser/server.php',
    ],
    { cwd: backend, env, windowsHide: true, stdio: 'ignore' },
  );
  const vite = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      '--host',
      '127.0.0.1',
      '--port',
      String(webPort),
      '--strictPort',
    ],
    {
      cwd: frontend,
      env: {
        ...process.env,
        VITE_API_URL: api,
        VITE_FIREBASE_API_KEY: 'fixture-key',
        VITE_FIREBASE_PROJECT_ID: 'dineflow-fixture',
        VITE_FIREBASE_AUTH_DOMAIN: 'dineflow-fixture.firebaseapp.com',
        VITE_FIREBASE_APP_ID: '1:123456789:web:fixture',
        VITE_ANALYTICS_ENABLED: 'false',
      },
      windowsHide: true,
      stdio: 'ignore',
    },
  );
  const stop = () => {
    vite.kill();
    phpProcess.kill();
  };
  try {
    for (const url of [web, api + '/branches']) {
      const deadline = Date.now() + 30000;
      let ready = false;
      while (Date.now() < deadline) {
        try {
          const response = await fetch(url);
          if (response.ok) {
            ready = true;
            break;
          }
        } catch {}
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      if (!ready) throw new Error(`Fixture server not ready: ${url}`);
    }
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
