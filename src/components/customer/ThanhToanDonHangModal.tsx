import React, { useState, useEffect } from 'react';
import { Order, PaymentMethod } from '../../types';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import { X, QrCode, Banknote, CreditCard, CheckCircle } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';

interface ThanhToanDonHangModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
  onPaymentSuccess?: () => void;
}

export const ThanhToanDonHangModal: React.FC<ThanhToanDonHangModalProps> = ({
  isOpen,
  onClose,
  order,
  onPaymentSuccess,
}) => {
  const { payOrder } = useRestaurant();
  const [method, setMethod] = useState<PaymentMethod>('vietqr');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  // Sinh mã QR chuyển khoản VietQR
  useEffect(() => {
    if (isOpen && order) {
      // Chuỗi chuyển khoản ngân hàng chuẩn Napas VietQR giả lập
      const qrPayload = `https://img.vietqr.io/image/MB-0901234567-compact2.png?amount=${order.total}&addInfo=DINEFLOW%20${order.id}%20${encodeURIComponent(order.tableName)}&accountName=NHA%20HANG%20DINEFLOW`;
      
      // Tạo fallback mã QR canvas cục bộ bằng thư viện qrcode
      QRCode.toDataURL(qrPayload, { width: 220, margin: 1 })
        .then(url => setQrDataUrl(url))
        .catch(() => {
          setQrDataUrl('');
        });
    }
  }, [isOpen, order]);

  if (!isOpen) return null;

  const handleConfirmPayment = () => {
    setIsProcessing(true);
    setTimeout(() => {
      // Gọi payOrder kèm tableId để tự động cập nhật bàn sang trạng thái Trống (Available)
      payOrder(order.id, method, order.tableId);
      setIsProcessing(false);
      setIsCompleted(true);

      // Bắn pháo hoa rực rỡ ăn mừng
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });

      if (onPaymentSuccess) {
        onPaymentSuccess();
      }

      setTimeout(() => {
        setIsCompleted(false);
        onClose();
      }, 2600);
    }, 1000);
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
                  background: method === 'vietqr' ? '#fff7ed' : '#ffffff',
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
                  background: method === 'cash' ? '#fff7ed' : '#ffffff',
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
                  background: method === 'banking' ? '#fff7ed' : '#ffffff',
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
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="VietQR Code" style={{ width: '180px', height: '180px', display: 'block' }} />
                  ) : (
                    <div style={{ width: '180px', height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      Đang tải mã QR...
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '12px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  <div>Ngân hàng: <strong>MBBank (Ngân hàng Quân Đội)</strong></div>
                  <div>Số tài khoản: <strong>0901 234 567</strong></div>
                  <div>Chủ tài khoản: <strong>NHA HANG DINEFLOW</strong></div>
                  <div>Nội dung: <strong>DINEFLOW {order.id} {order.tableName}</strong></div>
                  <div style={{ marginTop: '6px', fontSize: '1rem', fontWeight: 800, color: 'var(--primary)' }}>
                    Số tiền: {formatVND(order.total)}
                  </div>
                </div>
              </div>
            )}

            {method === 'cash' && (
              <div
                style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  borderRadius: 'var(--radius-md)',
                  padding: '20px',
                  textAlign: 'center',
                }}
              >
                <Banknote size={44} color="var(--primary)" style={{ margin: '0 auto 12px auto' }} />
                <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#9a3412', marginBottom: '6px' }}>
                  Thanh toán tiền mặt tại bàn hoặc quầy
                </h4>
                <p style={{ fontSize: '0.85rem', color: '#c2410c' }}>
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
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Đóng
            </button>
            <button
              type="button"
              onClick={handleConfirmPayment}
              disabled={isProcessing}
              className="btn btn-primary"
              style={{ padding: '10px 24px' }}
            >
              {isProcessing ? 'Đang xử lý...' : 'Xác nhận Đã Thanh Toán'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
