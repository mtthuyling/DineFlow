import { test, expect } from '@playwright/test';
import { fixture, session, api, refresh } from './helpers';
import { writeFileSync } from 'node:fs';
test('Admin dashboard, mobile navigation, checkbox grants and revocation on an open session', async ({
  browser,
}) => {
  const f = fixture();
  const admin = await session(browser, 'admin', 1440);
  const waiter = await session(browser, 'waiter');
  await expect(admin.page.getByRole('heading', { name: 'Tổng quan nhà hàng' })).toBeVisible();
  await admin.page.screenshot({ path: '../.rebuild-check/admin-dashboard.png', fullPage: true });
  await expect(waiter.page.locator('.df-bottom-nav').getByRole('button')).toHaveCount(5);
  await expect(waiter.page.getByLabel('Chuyển khu làm việc').locator('option')).toHaveCount(2);
  await admin.page.getByRole('button', { name: 'Nhân viên', exact: true }).click();
  await admin.page.getByLabel('Tìm nhân viên theo tên hoặc email').fill('Waiter Fixture');
  await admin.page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await admin.page.getByRole('button', { name: 'Quyền và lịch sử' }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Bếp', exact: true }).check();
  admin.page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Lưu phân quyền' }).click();
  await expect(dialog.getByText('Đang lưu…')).toHaveCount(0);
  await expect
    .poll(async () => (await api('waiter', 'auth/me')).body.data.roles)
    .toContain('kitchen');
  await refresh(waiter.page);
  await expect(waiter.page.getByLabel('Chuyển khu làm việc').locator('option')).toHaveCount(3);
  await waiter.page.getByLabel('Chuyển khu làm việc').selectOption('kitchen');
  await expect(waiter.page.getByRole('heading', { name: /Bếp sẵn sàng/ })).toBeVisible();
  expect((await api('waiter', 'admin/personnel', 'GET', undefined, 'kitchen')).status).toBe(403);
  expect(
    (await api('waiter', 'branches/fixture-q3/kitchen/orders', 'GET', undefined, 'kitchen')).status,
  ).toBe(403);
  await dialog.getByRole('checkbox', { name: 'Bếp', exact: true }).uncheck();
  admin.page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Lưu phân quyền' }).click();
  await expect
    .poll(
      async () =>
        (await api('waiter', 'branches/demo-q1/kitchen/orders', 'GET', undefined, 'kitchen'))
          .status,
    )
    .toBe(403);
  await refresh(waiter.page);
  await expect(
    waiter.page.getByLabel('Chuyển khu làm việc').locator('option[value="kitchen"]'),
  ).toHaveCount(0);
  await waiter.page.screenshot({ path: '../.rebuild-check/staff-mobile.png', fullPage: true });
  const last = await api('admin', `admin/personnel/${f.users.admin}/access`);
  expect(
    (
      await api('admin', `admin/personnel/${f.users.admin}/access`, 'PUT', {
        version: last.body.data.version,
        status: 'locked',
        grants: [],
      })
    ).status,
  ).toBe(409);
  await admin.context.close();
  await waiter.context.close();
});
test('Timed grant follows the server clock; Admin uses only the selected workspace', async ({
  browser,
}) => {
  const f = fixture();
  const current = await api('admin', `admin/personnel/${f.users.waiter}/access`);
  const deadline = new Date(new Date(f.now).getTime() + 3600000).toISOString();
  const grant = {
    role: 'kitchen',
    branch_ids: ['demo-q1'],
    mode: 'custom',
    starts_at: new Date(new Date(f.now).getTime() - 60000).toISOString(),
    expires_at: deadline,
  };
  const normal = current.body.data.grants.map((g: Record<string, unknown>) => ({
    ...g,
    mode: 'permanent',
  }));
  expect(
    (
      await api('admin', `admin/personnel/${f.users.waiter}/access`, 'PUT', {
        version: current.body.data.version,
        status: 'active',
        grants: [...normal, grant],
      })
    ).status,
  ).toBe(200);
  const waiter = await session(browser, 'waiter');
  await waiter.page.getByLabel('Chuyển khu làm việc').selectOption('kitchen');
  try {
    writeFileSync(f.clock, deadline);
    expect(
      (await api('waiter', 'branches/demo-q1/kitchen/orders', 'GET', undefined, 'kitchen')).status,
    ).toBe(403);
    expect((await api('waiter', 'branches/demo-q1/tables', 'GET', undefined, 'staff')).status).toBe(
      200,
    );
    await refresh(waiter.page);
    await expect(waiter.page.getByLabel('Chuyển khu làm việc')).toHaveValue('staff');
  } finally {
    writeFileSync(f.clock, f.now);
    await waiter.context.close();
  }
  const adminProfile = await api('admin', `admin/personnel/${f.users.admin}/access`);
  expect(
    (
      await api('admin', `admin/personnel/${f.users.admin}/access`, 'PUT', {
        version: adminProfile.body.data.version,
        status: 'active',
        grants: [
          { role: 'admin', mode: 'permanent', branch_ids: [] },
          { role: 'staff', mode: 'permanent', branch_ids: ['demo-q1'] },
        ],
      })
    ).status,
  ).toBe(200);
  const admin = await session(browser, 'admin');
  await admin.page.getByLabel('Chuyển khu làm việc').selectOption('staff');
  await expect(
    admin.page.locator('.df-bottom-nav').getByRole('button', { name: 'Quản lý bàn', exact: true }),
  ).toBeVisible();
  await expect(
    admin.page.locator('.df-bottom-nav').getByRole('button', { name: 'Nhân viên', exact: true }),
  ).toHaveCount(0);
  expect((await api('admin', 'admin/personnel', 'GET', undefined, 'staff')).status).toBe(403);
  await admin.page.getByLabel('Chuyển khu làm việc').selectOption('admin');
  await expect(admin.page.getByRole('heading', { name: 'Tổng quan nhà hàng' })).toBeVisible();
  await admin.context.close();
});
