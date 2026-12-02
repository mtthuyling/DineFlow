import React, { useState } from 'react';
import { Order, PaymentMethod } from '../../types';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import { printOrderReceipt } from '../../utils/inHoaDon';
import { X, QrCode, Banknote, CreditCard, CheckCircle, Printer, Star } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';

const BANK_BIN = 'BIDV';
const BANK_ACCOUNT_NO = '7610601622';
const BANK_ACCOUNT_NAME = "DineFlow's Restaurant";
const BANK_DISPLAY_NAME = 'BIDV (Ngân hàng TMCP Đầu tư & Phát triển Việt Nam)';

interface ThanhToanDonHangModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
  onPaymentSuccess?: (paidOrder: Order) => void;
  onOpenReview?: (paidOrder: Order) => void;
}

export const ThanhToanDonHangModal: React.FC<ThanhToanDonHangModalProps> = ({
  isOpen,
  onClose,
  order,
  onPaymentSuccess,
  onOpenReview,
}) => {
  const { payOrder, branches } = useRestaurant();
  const [method, setMethod] = useState<PaymentMethod>('vietqr');
  const [useStaticQrFallback, setUseStaticQrFallback] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  if (!isOpen) return null;

  const currentBranch = branches.find(b => b.id === order.branchId) || branches[0];
  const transferNote = `DINEFLOW ${formatSTT(order.sequenceNumber)} ${order.tableName}`.replace(/#/g, '');
  const vietQrImageUrl = `https://img.vietqr.io/image/${BANK_BIN}-${BANK_ACCOUNT_NO}-qr_only.png?amount=${Math.max(0, Math.round(order.total))}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(BANK_ACCOUNT_NAME)}`;

  const handleConfirmPayment = () => {
    setIsProcessing(true);
    const snapshotOrder: Order = { ...order, paymentMethod: method, paymentStatus: 'paid', status: 'paid' };
    setTimeout(() => {
      // Gọi payOrder kèm tableId để tự động cập nhật bàn (và nhóm bàn gộp) sang trạng thái Trống realtime
      payOrder(order.id, method, order.tableId);
      // Tự động in hóa đơn thanh toán ngay sau khi thanh toán thành công
      printOrderReceipt(snapshotOrder, {
        branch: currentBranch,
        paymentMethod: method,
        receiptType: 'paid',
      });
      setCompletedOrder(snapshotOrder);
      setIsProcessing(false);
      setIsCompleted(true);

      if (onPaymentSuccess) {
        onPaymentSuccess(snapshotOrder);
      }
    }, 800);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '500px' }}
      >
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
              Thanh Toán Đơn {formatSTT(order.sequenceNumber)}
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
              {order.tableName} • Tổng cộng: <strong style={{ color: 'var(--primary)' }}>{formatVND(order.total)}</strong>
            </p>
          </div>
          <button onClick={onClose} style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        {isCompleted ? (
          <div style={{ padding: '36px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              <CheckCircle size={40} />
            </div>
            <h4 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#166534', marginBottom: '6px' }}>
              Thanh toán thành công!
            </h4>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Đơn hàng {formatSTT(order.sequenceNumber)} đã được thanh toán hoàn tất. DineFlow xin chân thành cảm ơn quý khách!
            </p>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: 'var(--radius-full)',
                background: '#ecfdf5',
                border: '1.5px solid #a7f3d0',
                color: '#065f46',
                fontSize: '0.82rem',
                fontWeight: 700,
              }}
            >
              <span>🟢 Bàn {order.tableName} đã tự động cập nhật: <strong>TRỐNG (AVAILABLE)</strong></span>
            </div>
            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '0.78rem', color: '#6b6356', fontWeight: 600 }}>
                🖨️ Đã tự động gửi lệnh in hóa đơn thanh toán
              </span>

              {onOpenReview && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const target = completedOrder || order;
                    setIsCompleted(false);
                    onOpenReview(target);
                  }}
                  style={{ borderRadius: '999px', padding: '10px 22px', width: '100%', maxWidth: '280px' }}
                >
                  <Star size={16} fill="#ffffff" />
                  <span>Đánh giá nhà hàng ngay</span>
                </button>
              )}

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    printOrderReceipt(completedOrder || order, {
                      branch: currentBranch,
                      paymentMethod: method,
                      receiptType: 'paid',
                    })
                  }
                  style={{ borderRadius: '999px' }}
                >
                  <Printer size={14} />
                  <span>In lại hóa đơn</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setIsCompleted(false);
                    onClose();
                  }}
                  style={{ borderRadius: '999px' }}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="modal-body" style={{ padding: '20px' }}>
            {/* Phương thức thanh toán tabs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '20px' }}>
              <button
                type="button"
                onClick={() => setMethod('vietqr')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '12px 6px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'vietqr' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  background: method === 'vietqr' ? '#FCF9EA' : '#ffffff',
                  color: method === 'vietqr' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <QrCode size={22} />
                <span>VietQR Chuyển khoản</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('cash')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '12px 6px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'cash' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  background: method === 'cash' ? '#FCF9EA' : '#ffffff',
                  color: method === 'cash' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <Banknote size={22} />
                <span>Tiền mặt tại bàn</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('banking')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '12px 6px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'banking' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  background: method === 'banking' ? '#FCF9EA' : '#ffffff',
                  color: method === 'banking' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <CreditCard size={22} />
                <span>Quẹt thẻ POS</span>
              </button>
            </div>

            {/* Chi tiết theo phương thức */}
            {method === 'vietqr' && (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '16px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
                  QUÉT MÃ QR BẰNG APP NGÂN HÀNG HOẶC VÍ ĐIỆN TỬ
                </div>

                <div
                  style={{
                    background: '#ffffff',
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    display: 'inline-block',
                    boxShadow: 'var(--shadow-sm)',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <img
                    src={useStaticQrFallback ? '/vietqr-bidv.jpg' : vietQrImageUrl}
                    alt="Mã VietQR BIDV - DineFlow's Restaurant"
                    onError={() => setUseStaticQrFallback(true)}
                    style={{
                      width: '210px',
                      height: useStaticQrFallback ? 'auto' : '210px',
                      objectFit: 'contain',
                      display: 'block',
                      borderRadius: '8px',
                    }}
                  />
                </div>

                <div style={{ marginTop: '12px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  <div>Ngân hàng: <strong>{BANK_DISPLAY_NAME}</strong></div>
                  <div>Số tài khoản: <strong style={{ color: '#0f172a', letterSpacing: '0.03em' }}>{BANK_ACCOUNT_NO}</strong></div>
                  <div>Chủ tài khoản: <strong style={{ color: '#0f172a' }}>{BANK_ACCOUNT_NAME}</strong></div>
                  <div>Nội dung: <strong>{transferNote}</strong></div>
                  <div style={{ marginTop: '6px', fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary)' }}>
                    Số tiền: {formatVND(order.total)}
                  </div>
                </div>
              </div>
            )}

            {method === 'cash' && (
              <div
                style={{
                  background: '#FCF9EA',
                  border: '1px solid #A8BBA3',
                  borderRadius: 'var(--radius-md)',
                  padding: '20px',
                  textAlign: 'center',
                }}
              >
                <Banknote size={44} color="var(--primary)" style={{ margin: '0 auto 12px auto' }} />
                <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#533416', marginBottom: '6px' }}>
                  Thanh toán tiền mặt tại bàn hoặc quầy
                </h4>
                <p style={{ fontSize: '0.85rem', color: '#DB9558' }}>
                  Nhân viên thu ngân sẽ mang hóa đơn và tiền thối tới tận bàn của bạn.
                </p>
                <div style={{ marginTop: '14px', fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)' }}>
                  Tổng tiền: {formatVND(order.total)}
                </div>
              </div>
            )}

            {method === 'banking' && (
              <div
                style={{
                  background: '#f0f9ff',
                  border: '1px solid #bae6fd',
                  borderRadius: 'var(--radius-md)',
                  padding: '20px',
                  textAlign: 'center',
                }}
              >
                <CreditCard size={44} color="#0284c7" style={{ margin: '0 auto 12px auto' }} />
                <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#0369a1', marginBottom: '6px' }}>
                  Thanh toán qua máy POS cầm tay
                </h4>
                <p style={{ fontSize: '0.85rem', color: '#075985' }}>
                  Hỗ trợ Visa, Mastercard, JCB, thẻ ATM nội địa và Apple Pay / Google Pay.
                </p>
                <div style={{ marginTop: '14px', fontSize: '1.25rem', fontWeight: 800, color: '#0284c7' }}>
                  Tổng tiền: {formatVND(order.total)}
                </div>
              </div>
            )}

            {/* Chi tiết hóa đơn */}
            <div style={{ marginTop: '16px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Tiền món ({order.items.reduce((s, i) => s + i.quantity, 0)} món):</span>
                <span>{formatVND(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', color: '#16a34a' }}>
                  <span>Voucher giảm giá ({order.voucherCode}):</span>
                  <span>-{formatVND(order.discountAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.95rem', color: '#0f172a', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                <span>Tổng phải trả:</span>
                <span style={{ color: 'var(--primary)' }}>{formatVND(order.total)}</span>
              </div>
            </div>
          </div>
        )}

        {!isCompleted && (
          <div
            className="modal-footer"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '14px 16px',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ flex: '1 1 90px', padding: '10px 14px', fontSize: '0.86rem' }}
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleConfirmPayment}
              disabled={isProcessing}
              className="btn btn-primary"
              style={{
                flex: '2 1 180px',
                padding: '10px 14px',
                fontSize: '0.86rem',
                whiteSpace: 'normal',
                textAlign: 'center',
                lineHeight: 1.25,
              }}
            >
              {isProcessing ? 'Đang xử lý...' : 'Xác nhận Đã Thanh Toán'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
