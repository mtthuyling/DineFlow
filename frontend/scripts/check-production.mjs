import { loadEnv } from 'vite';
import { apiBaseUrl } from '../src/lib/apiClient.ts';
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env };
try {
  apiBaseUrl(env.VITE_API_URL ?? '', true);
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
  console.log(
    'Đã kiểm tra URL API và Web cho bản production. Vẫn cần nghiệm thu kết nối hệ thống thật.',
  );
} catch (error) {
  console.error('BLOCKED production:', error.message);
  process.exitCode = 1;
}
