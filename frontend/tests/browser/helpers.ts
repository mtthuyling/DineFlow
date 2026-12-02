import { readFileSync } from 'node:fs';
import type { Browser, BrowserContext, Page } from '@playwright/test';
export function fixture() {
  return JSON.parse(readFileSync(process.env.DINEFLOW_BROWSER_DATA!, 'utf8'));
}
export async function session(browser: Browser, key: string, width = 390) {
  const f = fixture(),
    identity = f.identities[key];
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  await context.route(
    /https:\/\/(identitytoolkit|securetoken)\.googleapis\.com\//,
    async (route) => {
      const url = route.request().url();
      let body: Record<string, unknown> = {};
      if (url.includes('signInWithPassword'))
        body = {
          kind: 'identitytoolkit#VerifyPasswordResponse',
          localId: identity.uid,
          email: identity.email,
          displayName: identity.name,
          idToken: identity.token,
          refreshToken: key,
          expiresIn: '7200',
          registered: true,
        };
      else if (url.includes('accounts:lookup'))
        body = {
          users: [
            {
              localId: identity.uid,
              email: identity.email,
              displayName: identity.name,
              emailVerified: identity.emailVerified,
              providerUserInfo: [
                {
                  providerId: 'password',
                  email: identity.email,
                  federatedId: identity.email,
                  rawId: identity.email,
                },
              ],
              createdAt: String(Date.now()),
              lastLoginAt: String(Date.now()),
            },
          ],
        };
      else if (url.includes('securetoken'))
        body = {
          access_token: identity.token,
          id_token: identity.token,
          user_id: identity.uid,
          refresh_token: key,
          expires_in: '7200',
          token_type: 'Bearer',
          project_id: 'dineflow-fixture',
        };
      else body = { authorizedDomains: ['127.0.0.1', 'localhost'] };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    },
  );
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('Browser error:', e.message));
  await page.goto(f.web + '/login');
  if (key === 'customer')
    await page.getByRole('button', { name: 'Đăng nhập thành viên', exact: true }).click();
  else {
    await page.getByRole('button', { name: 'Bên quán', exact: true }).click();
    await page
      .getByRole('button', {
        name:
          key === 'admin'
            ? /Admin Điều hành/
            : key === 'chef'
              ? /Bếp Gửi trọn/
              : /Phục vụ Chăm sóc/,
      })
      .click();
  }
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(identity.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('fixture-password');
  await page
    .getByRole('button', {
      name:
        key === 'customer'
          ? 'Đăng nhập thành viên'
          : key === 'admin'
            ? 'Đăng nhập Admin'
            : key === 'chef'
              ? 'Đăng nhập Bếp'
              : 'Đăng nhập Phục vụ',
      exact: true,
    })
    .click();
  await page.locator('.df-bottom-nav').waitFor({ timeout: 25000 });
  return { page, context };
}
export async function api(
  key: string,
  path: string,
  method = 'GET',
  body?: unknown,
  role?: string,
  participant?: string,
  idempotencyKey?: string,
) {
  const f = fixture();
  const response = await fetch(`${f.api}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${f.identities[key].token}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(role ? { 'X-DineFlow-Role': role } : {}),
      ...(participant ? { 'X-Table-Session': participant } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: await response.json() };
}
export async function refresh(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
}
export async function close(context: BrowserContext) {
  await context.close();
}
