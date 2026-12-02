export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Tính giá sau khuyến mãi thống nhất giữa hiển thị thực đơn và tính tiền giỏ hàng/đơn hàng.
 */
export function getDiscountedPrice(price: number, discountPercent?: number): number {
  if (typeof discountPercent !== 'number' || Number.isNaN(discountPercent) || discountPercent <= 0) {
    return price;
  }
  const safePercent = Math.min(100, Math.max(0, discountPercent));
  return Math.round((price * (100 - safePercent)) / 100);
}

/**
 * Ảnh dự phòng nội bộ dạng SVG khi ảnh món từ URL ngoài bị lỗi hoặc không tải được.
 */
export const DISH_FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#FCF9EA"/>
      <circle cx="200" cy="132" r="56" fill="#DB9558" fill-opacity="0.16" stroke="#DB9558" stroke-width="3"/>
      <path d="M174 138h52c0 16-12 28-26 28s-26-12-26-28z" fill="#DB9558"/>
      <path d="M188 112c0-7 5-10 5-16M200 108c0-7 5-10 5-16M212 112c0-7 5-10 5-16" stroke="#b46a2c" stroke-width="3" stroke-linecap="round" fill="none"/>
      <text x="200" y="228" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#533416">DineFlow • Ẩm Thực Việt</text>
    </svg>`
  );

export function formatSTT(num: number): string {
  return `#${num.toString().padStart(3, '0')}`;
}

export function formatDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  return `${hours}:${minutes} - ${day}/${month}/${year}`;
}

export function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getElapsedTimeMinutes(timestamp: number): number {
  return Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
}
