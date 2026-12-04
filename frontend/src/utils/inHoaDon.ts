import type { Branch, Order, PaymentMethod } from '../types';
import { formatSTT, formatVND } from './dinhDang';

export interface PrintReceiptOptions {
  branch?: Branch;
  paymentMethod?: PaymentMethod;
  receiptType?: 'paid' | 'provisional';
}

const BANK_BIN = 'BIDV';
const BANK_ACCOUNT_NO = '7610601622';
const BANK_ACCOUNT_NAME = "DineFlow's Restaurant";

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  vietqr: 'Chuyển khoản VietQR',
  momo: 'Ví điện tử MoMo (QR)',
  cash: 'Tiền mặt tại bàn',
  banking: 'Thẻ ngân hàng / POS',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderReceiptHtml(order: Order, options: PrintReceiptOptions = {}): string {
  const { branch, paymentMethod, receiptType = 'paid' } = options;
  const isProvisional = receiptType === 'provisional';
  const nowStr = new Date().toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const effectiveMethod = paymentMethod || order.paymentMethod;
  const methodLabel = isProvisional
    ? 'Chờ nhân viên thu ngân thanh toán'
    : effectiveMethod
      ? PAYMENT_METHOD_LABEL[effectiveMethod] || effectiveMethod
      : 'Đã thanh toán';

  const rowsHtml = order.items
    .map((item, index) => {
      const extras: string[] = [];
      if (item.selectedSize?.name) extras.push(`Size ${item.selectedSize.name}`);
      if (item.selectedToppings?.length) {
        extras.push(item.selectedToppings.map(t => t.name).join(', '));
      }
      const extraLine = extras.length
        ? `<div class="item-meta">${escapeHtml(extras.join(' • '))}</div>`
        : '';
      const noteLine = item.note
        ? `<div class="item-meta">Ghi chú: ${escapeHtml(item.note)}</div>`
        : '';
      const lineTotal = item.price * item.quantity;

      return `
        <tr>
          <td class="col-name">
            <div class="item-name">${index + 1}. ${escapeHtml(item.name)}</div>
            ${extraLine}
            ${noteLine}
          </td>
          <td class="col-qty">${item.quantity}</td>
          <td class="col-price">${escapeHtml(formatVND(lineTotal))}</td>
        </tr>
      `;
    })
    .join('');

  const discountRow =
    order.discountAmount > 0
      ? `
        <div class="sum-row">
          <span>Giảm giá${order.voucherCode ? ` (${escapeHtml(order.voucherCode)})` : ''}</span>
          <span>-${escapeHtml(formatVND(order.discountAmount))}</span>
        </div>
      `
      : '';

  const surchargeRow =
    order.surcharge > 0
      ? `
        <div class="sum-row">
          <span>Phụ phí</span>
          <span>+${escapeHtml(formatVND(order.surcharge))}</span>
        </div>
      `
      : '';

  const branchName = branch?.name || 'DineFlow Restaurant';
  const branchAddress = branch?.address || '';
  const branchPhone = branch?.phone || '';

  const roundedTotal = Math.max(0, Math.round(order.total));
  const transferNote = `DINEFLOW ${formatSTT(order.sequenceNumber)} ${order.tableName}`.replace(/#/g, '');
  const vietQrUrl = `https://img.vietqr.io/image/${BANK_BIN}-${BANK_ACCOUNT_NO}-qr_only.png?amount=${roundedTotal}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(BANK_ACCOUNT_NAME)}`;

  const qrPaymentSection =
    roundedTotal > 0
      ? `
    <div class="qr-box">
      <div class="qr-title">QUÉT MÃ QR THANH TOÁN (VIETQR)</div>
      <img class="qr-img" src="${escapeHtml(vietQrUrl)}" alt="Mã QR thanh toán VietQR" />
      <div class="qr-info">
        <div><strong>${escapeHtml(BANK_BIN)}</strong> • STK: <strong>${escapeHtml(BANK_ACCOUNT_NO)}</strong></div>
        <div>Chủ TK: ${escapeHtml(BANK_ACCOUNT_NAME)}</div>
        <div>Nội dung: <strong>${escapeHtml(transferNote)}</strong></div>
      </div>
    </div>
      `
      : '';

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <title>${isProvisional ? 'Phiếu Tạm Tính' : 'Hóa Đơn Thanh Toán'} ${escapeHtml(formatSTT(order.sequenceNumber))}</title>
    <style>
      @page {
        size: 80mm auto;
        margin: 4mm;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        padding: 8px 10px;
        font-family: 'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif;
        color: #1f1914;
        background: #ffffff;
        width: 100%;
        max-width: 78mm;
        font-size: 12px;
        line-height: 1.45;
      }
      .center {
        text-align: center;
      }
      .brand {
        font-size: 17px;
        font-weight: 800;
        letter-spacing: 0.04em;
        margin: 0;
      }
      .sub {
        font-size: 11px;
        color: #554c43;
        margin: 2px 0;
      }
      .title {
        margin: 10px 0 6px;
        padding: 6px 0;
        border-top: 1px dashed #8a7f73;
        border-bottom: 1px dashed #8a7f73;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.03em;
      }
      .meta {
        margin: 8px 0;
        font-size: 11.5px;
      }
      .meta-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        margin: 2px 0;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 8px;
        border-top: 1px dashed #8a7f73;
        border-bottom: 1px dashed #8a7f73;
      }
      th {
        font-size: 11px;
        text-transform: uppercase;
        padding: 6px 2px;
        border-bottom: 1px solid #d4ccc2;
        text-align: left;
      }
      th.col-qty, td.col-qty {
        text-align: center;
        width: 34px;
      }
      th.col-price, td.col-price {
        text-align: right;
        white-space: nowrap;
      }
      td {
        padding: 6px 2px;
        vertical-align: top;
        border-bottom: 1px dotted #e4ddd4;
      }
      .item-name {
        font-weight: 700;
      }
      .item-meta {
        font-size: 10.5px;
        color: #6b6356;
      }
      .summary {
        margin-top: 8px;
        font-size: 12px;
      }
      .sum-row {
        display: flex;
        justify-content: space-between;
        margin: 3px 0;
      }
      .sum-total {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1.5px solid #1f1914;
        font-size: 15px;
        font-weight: 800;
      }
      .footer {
        margin-top: 12px;
        padding-top: 8px;
        border-top: 1px dashed #8a7f73;
        text-align: center;
        font-size: 11px;
        color: #554c43;
      }
      .qr-box {
        margin-top: 10px;
        padding: 10px 6px 8px;
        border-top: 1px dashed #8a7f73;
        text-align: center;
      }
      .qr-title {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.03em;
        margin-bottom: 6px;
        color: #1f1914;
      }
      .qr-img {
        width: 148px;
        height: 148px;
        display: block;
        margin: 0 auto 6px;
        padding: 4px;
        border: 1px solid #d4ccc2;
        border-radius: 6px;
        background: #ffffff;
        object-fit: contain;
      }
      .qr-info {
        font-size: 10.5px;
        color: #3f3730;
        line-height: 1.4;
      }
    </style>
  </head>
  <body>
    <div class="center">
      <div class="brand">DINEFLOW</div>
      <div class="sub">${escapeHtml(branchName)}</div>
      ${branchAddress ? `<div class="sub">${escapeHtml(branchAddress)}</div>` : ''}
      ${branchPhone ? `<div class="sub">Hotline: ${escapeHtml(branchPhone)}</div>` : ''}
      <div class="title">${isProvisional ? 'PHIẾU TẠM TÍNH' : 'HÓA ĐƠN THANH TOÁN'}</div>
    </div>

    <div class="meta">
      <div class="meta-row"><span>Số hóa đơn:</span><strong>${escapeHtml(formatSTT(order.sequenceNumber))}</strong></div>
      <div class="meta-row"><span>Bàn:</span><strong>${escapeHtml(order.tableName)}</strong></div>
      <div class="meta-row"><span>Khách hàng:</span><span>${escapeHtml(order.customerName || 'Khách tại bàn')}</span></div>
      <div class="meta-row"><span>Thời gian:</span><span>${escapeHtml(nowStr)}</span></div>
      <div class="meta-row"><span>Thanh toán:</span><span>${escapeHtml(methodLabel)}</span></div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="col-name">Món ăn</th>
          <th class="col-qty">SL</th>
          <th class="col-price">Thành tiền</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary">
      <div class="sum-row">
        <span>Tạm tính (${order.items.reduce((s, i) => s + i.quantity, 0)} món)</span>
        <span>${escapeHtml(formatVND(order.subtotal))}</span>
      </div>
      ${discountRow}
      ${surchargeRow}
      <div class="sum-row sum-total">
        <span>TỔNG CỘNG</span>
        <span>${escapeHtml(formatVND(order.total))}</span>
      </div>
    </div>

    ${qrPaymentSection}

    <div class="footer">
      <div><strong>${isProvisional ? 'Vui lòng kiểm tra hóa đơn trước khi thanh toán.' : 'Cảm ơn quý khách đã dùng bữa tại DineFlow!'}</strong></div>
      <div>Hẹn gặp lại quý khách • dineflow.vn</div>
    </div>
  </body>
</html>`;
}

// Chống gọi in trùng lặp nhiều lần cho cùng 1 hóa đơn trong khoảng thời gian ngắn
const lastPrintedAtByOrder = new Map<string, number>();

/**
 * Tự động kích hoạt lệnh in hóa đơn bằng iframe ẩn (không bị chặn popup trên trình duyệt & WebView).
 */
export function printOrderReceipt(order: Order, options: PrintReceiptOptions = {}): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  const now = Date.now();
  const printKey = `${order.id}:${options.receiptType || 'paid'}`;
  const lastAt = lastPrintedAtByOrder.get(printKey) ?? 0;
  if (now - lastAt < 4000) {
    return false;
  }
  lastPrintedAtByOrder.set(printKey, now);

  try {
    const html = buildOrderReceiptHtml(order, options);
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      iframe.remove();
      return false;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const cleanup = () => {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    };

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Bỏ qua nếu môi trường không hỗ trợ hộp thoại in
      } finally {
        cleanup();
      }
    };

    // Chờ ảnh mã QR thanh toán trong hóa đơn tải xong trước khi gọi lệnh in (tối đa 1.8 giây)
    const images = Array.from(frameDoc.querySelectorAll('img'));
    const pendingImages = images.filter(img => !img.complete);
    if (pendingImages.length === 0) {
      window.setTimeout(triggerPrint, 180);
    } else {
      let remaining = pendingImages.length;
      const onImgDone = () => {
        remaining -= 1;
        if (remaining <= 0) {
          window.setTimeout(triggerPrint, 120);
        }
      };
      pendingImages.forEach(img => {
        img.addEventListener('load', onImgDone, { once: true });
        img.addEventListener('error', onImgDone, { once: true });
      });
      window.setTimeout(triggerPrint, 1800);
    }
    return true;
  } catch {
    return false;
  }
}
