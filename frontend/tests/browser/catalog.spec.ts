import { test, expect } from '@playwright/test';
import { session, api } from './helpers';
test('Admin creates catalog and branch price; Kitchen availability controls the public menu', async ({
  browser,
}) => {
  const admin = await session(browser, 'admin');
  await admin.page.getByRole('button', { name: 'Quản lý nhà hàng', exact: true }).click();
  await admin.page.getByRole('button', { name: 'Danh mục', exact: true }).click();
  await admin.page.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.page
    .getByRole('dialog')
    .getByLabel('Tên danh mục', { exact: true })
    .fill('Món kiểm thử');
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(
    admin.page.getByRole('heading', { name: 'Món kiểm thử', exact: true }),
  ).toBeVisible();
  await admin.page
    .locator('.df-bottom-nav')
    .getByRole('button', { name: 'Thực đơn', exact: true })
    .click();
  await admin.page.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByLabel('Tên món', { exact: true }).fill('Món kiểm thử API');
  await dialog.getByLabel('Danh mục', { exact: true }).selectOption({ label: 'Món kiểm thử' });
  await dialog.getByLabel('Giá (VND)', { exact: true }).fill('50000');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  const card = admin.page
    .locator('article')
    .filter({ has: admin.page.getByRole('heading', { name: 'Món kiểm thử API', exact: true }) });
  await card.getByRole('button', { name: 'Tùy chọn / giá chi nhánh' }).click();
  await admin.page.getByRole('button', { name: 'Đặt tình trạng và giá chi nhánh' }).click();
  const price = admin.page.getByRole('dialog', {
    name: 'Giá và tình trạng theo chi nhánh',
    exact: true,
  });
  await price.getByRole('checkbox', { name: 'Mở bán tại chi nhánh' }).check();
  await price.getByLabel('Giá riêng (VND)', { exact: true }).fill('52000');
  await price.getByRole('button', { name: 'Lưu phân phối' }).click();
  await expect(price).toBeHidden();
  const publicMenu = await api('customer', 'menu-items?branch_id=demo-q1');
  const item = publicMenu.body.data.find((i: { name: string }) => i.name === 'Món kiểm thử API');
  expect(item.price).toBe(52000);
  const chef = await session(browser, 'chef');
  await chef.page.getByRole('button', { name: 'Món đang bán / tạm hết', exact: true }).click();
  chef.page.once('dialog', (d) => d.accept());
  await chef.page
    .getByRole('checkbox', { name: 'Đang bán Món kiểm thử API', exact: true })
    .click();
  await expect(
    chef.page.getByRole('checkbox', { name: 'Đang bán Món kiểm thử API', exact: true }),
  ).not.toBeChecked();
  await expect
    .poll(async () => {
      const menu = await api('customer', 'menu-items?branch_id=demo-q1');
      return menu.body.data.some((i: { id: string }) => i.id === item.id);
    })
    .toBe(false);
  await admin.context.close();
  await chef.context.close();
});
