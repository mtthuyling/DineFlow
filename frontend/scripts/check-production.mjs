import { loadEnv } from 'vite';
import { apiBaseUrl } from '../src/lib/apiClient.ts';
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env };
try {
  const api = apiBaseUrl(env.VITE_API_URL ?? '', true);
  const url = new URL(env.VITE_ORDER_WEB_URL ?? '');
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    /^(localhost|127\.|\[::1\])/.test(url.hostname)
  )
    throw new Error('VITE_ORDER_WEB_URL cần là tên miền Web HTTPS hiện có của nhóm.');
  if (env.VITE_PAYMENT_DEMO === 'true')
    throw new Error('Không bật thanh toán demo trong bản production.');
  const response = await fetch(`${api}/branches`, {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw new Error(
      `Laravel API chưa sẵn sàng (${response.status}). URL Web/Vite không thay thế được API.`,
    );
  const body = await response.json();
  if (!Array.isArray(body.data) || typeof body.meta?.last_page !== 'number')
    throw new Error('API chưa trả đúng hợp đồng danh sách chi nhánh Laravel.');
  console.log(
    'URL HTTPS và API chi nhánh đã được kiểm tra. Còn cần nghiệm thu tài khoản, CORS, thanh toán và thiết bị thật.',
  );
} catch (error) {
  console.error('BLOCKED production:', error.message);
  process.exitCode = 1;
}
