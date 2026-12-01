import { test, expect } from '@playwright/test';
import { fixture, session, api } from './helpers';

test('QR approval → quote → lost response retry → KDS → serving → cash and VietQR → close', async ({
  browser,
}) => {
  const f = fixture();
  const staff = await session(browser, 'waiter');
  const chef = await session(browser, 'chef', 1280);
  const customer = await session(browser, 'customer');
  staff.page.on('dialog', async (d) => {
    await d.accept(d.type() === 'prompt' ? `fixture-${crypto.randomUUID()}` : undefined);
  });
  const nav = (page: typeof staff.page, name: string) =>
    page.locator('.df-bottom-nav').getByRole('button', { name, exact: true }).click();
  for (const [index, method] of ['cash', 'bank'].entries()) {
    const table = f.tables[index],
      prefix = `branches/demo-q1/tables/${table}`;
    await nav(staff.page, 'Quản lý bàn');
    const card = staff.page
      .locator('article')
      .filter({ has: staff.page.getByRole('heading', { name: `Bàn 0${index + 1}`, exact: true }) });
    await card.getByRole('button', { name: 'Mở phiên', exact: true }).click();
    await expect(card.getByText('Đang phục vụ', { exact: true })).toBeVisible();
    const locator = await api('waiter', `${prefix}/qr`, 'POST', undefined, 'staff');
    expect(locator.status).toBe(200);

    await nav(customer.page, 'Trang chủ');
    if (index) {
      customer.page.once('dialog', (d) => d.accept());
      await customer.page.getByRole('button', { name: 'Quét bàn khác' }).click();
    }
    await customer.page
      .getByLabel('Liên kết QR bàn')
      .fill(`${f.web}/table?branch=demo-q1&session=${locator.body.data.code}`);
    await customer.page.getByRole('button', { name: 'Nhận bàn', exact: true }).click();
    await customer.page.getByRole('button', { name: 'Gửi / kiểm tra yêu cầu vào bàn' }).click();
    await nav(staff.page, 'Thanh toán');
    await staff.page.getByRole('button', { name: 'Duyệt khách', exact: true }).click();
    await customer.page.getByRole('button', { name: 'Gửi / kiểm tra yêu cầu vào bàn' }).click();
    await customer.page.getByRole('button', { name: 'Chọn món cho bàn' }).click();
    await customer.page.getByRole('button', { name: 'Thêm Trà đào (demo)', exact: true }).click();
    await customer.page
      .getByRole('dialog')
      .getByRole('button', { name: 'Thêm vào giỏ', exact: true })
      .click();
    await customer.page.getByRole('button', { name: 'Giỏ món (1)', exact: true }).click();
    await customer.page.getByRole('button', { name: 'Xem báo giá từ nhà hàng' }).click();
    await expect(customer.page.getByRole('dialog').getByText('Tổng:')).toContainText('45.000');
    let originalKey = '';
    if (index === 0) {
      await customer.page.route(
        `${f.api}/orders`,
        async (route) => {
          originalKey = route.request().headers()['idempotency-key'];
          const response = await route.fetch();
          expect(response.ok()).toBeTruthy();
          await route.abort('failed');
        },
        { times: 1 },
      );
    }
    await customer.page.getByRole('button', { name: 'Xác nhận đặt món', exact: true }).click();
    if (index === 0) {
      await expect(
        customer.page.getByRole('button', { name: 'Kiểm tra / gửi lại cùng mã' }),
      ).toBeEnabled();
      await customer.page
        .getByRole('dialog')
        .getByRole('button', { name: 'Đóng', exact: true })
        .click();
      await customer.page.reload();
      await customer.page.getByRole('button', { name: 'Gửi / kiểm tra yêu cầu vào bàn' }).click();
      await customer.page.getByRole('button', { name: 'Chọn món cho bàn' }).click();
      await customer.page.getByRole('button', { name: 'Giỏ món (1)', exact: true }).click();
      const retry = customer.page.waitForRequest(
        (r) => r.url() === `${f.api}/orders` && r.method() === 'POST',
      );
      await customer.page.getByRole('button', { name: 'Kiểm tra / gửi lại cùng mã' }).click();
      expect((await retry).headers()['idempotency-key']).toBe(originalKey);
    }
    await expect(
      customer.page.getByRole('heading', { name: 'Đơn của bàn', exact: true }),
    ).toBeVisible();
    const own = await api('customer', 'customer/orders');
    expect(own.body.data).toHaveLength(index + 1);
    const order = own.body.data.find((o: { status: string }) => o.status === 'pending_confirm');
    expect(order).toBeTruthy();
    await nav(staff.page, 'Đơn hàng');
    await staff.page.getByRole('button', { name: 'Tiếp nhận và gửi bếp', exact: true }).click();
    await chef.page.getByRole('button', { name: 'Tải lại', exact: true }).click();
    await chef.page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await nav(chef.page, 'Đang chế biến');
    await chef.page.getByRole('button', { name: 'Xong món', exact: true }).click();
    await nav(chef.page, 'Hoàn thành');
    await expect(chef.page.getByText('1 × Trà đào (demo)', { exact: true })).toHaveCount(index + 1);
    await staff.page.getByRole('button', { name: 'Tải lại', exact: true }).click();
    await staff.page.getByRole('button', { name: 'Mang ra bàn', exact: true }).click();
    await staff.page.getByRole('button', { name: 'Đã phục vụ đủ', exact: true }).click();
    await nav(customer.page, 'Thanh toán');
    await customer.page
      .getByRole('button', {
        name: method === 'cash' ? 'Yêu cầu trả tiền mặt' : 'Xem VietQR chuyển khoản',
        exact: true,
      })
      .click();
    await expect(customer.page.getByText('Chờ xử lý', { exact: true })).toBeVisible();
    if (method === 'bank')
      await expect(
        customer.page.getByRole('img', { name: 'VietQR cho hóa đơn hiện tại' }),
      ).toBeVisible();
    await nav(staff.page, 'Thanh toán');
    await staff.page.getByRole('button', { name: 'Kiểm tra và xác nhận' }).click();
    await customer.page.getByRole('button', { name: 'Tải lại', exact: true }).click();
    await expect(customer.page.getByText('Đã thanh toán', { exact: true })).toBeVisible();
    await nav(staff.page, 'Quản lý bàn');
    await card.getByRole('button', { name: 'Đóng phiên', exact: true }).click();
    await expect(card.getByRole('button', { name: 'Mở phiên', exact: true })).toBeVisible();
    const joined = await api('customer', 'customer/join', 'POST', {
      branch_id: 'demo-q1',
      code: locator.body.data.code,
    });
    expect(joined.status).toBe(409);
    expect((await api('customer', 'customer/orders')).body.data).toHaveLength(index + 1);
    await customer.page.screenshot({
      path: `../.rebuild-check/customer-${method}.png`,
      fullPage: true,
    });
    if (index === 0) await nav(chef.page, 'Trang chủ');
  }
  expect((await api('customer', 'branches/demo-q1/tables')).status).toBe(403);
  await Promise.all([staff.context.close(), chef.context.close(), customer.context.close()]);
});
