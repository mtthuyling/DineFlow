import React, { useState } from 'react';
import { Order, OrderStatus, OrderItemStatus } from '../../types';
import { formatVND, formatSTT, formatTime } from '../../utils/dinhDang';
import {
  CheckCircle,
  Clock,
  ChefHat,
  Utensils,
  Receipt,
  Bell,
  Star,
  Sparkles,
  XCircle,
  X,
  AlertTriangle,
} from 'lucide-react';

interface TheoDoiDonHangProps {
  order: Order;
  onCallStaff: () => void;
  onOpenPayment: () => void;
  onOpenReview: () => void;
  onCancelOrder?: (reason: string) => void;
  onBackToMenu: () => void;
}

const CUSTOMER_CANCEL_REASONS = [
  'Chờ món quá lâu',
  'Đặt nhầm món / muốn chọn lại món khác',
  'Thay đổi kế hoạch / có việc đột xuất',
  'Gọi nhầm bàn / đổi ý không dùng bữa',
  'Lý do khác',
];

export const TheoDoiDonHang: React.FC<TheoDoiDonHangProps> = ({
  order,
  onCallStaff,
  onOpenPayment,
  onOpenReview,
  onCancelOrder,
  onBackToMenu,
}) => {
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedCancelReason, setSelectedCancelReason] = useState(CUSTOMER_CANCEL_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState('');

  const completedItems = order.items.filter(i => i.status === 'ready' || i.status === 'served');
  const completedLossAmount = completedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const hasKitchenStarted =
    (order.status !== 'pending_confirm' && order.status !== 'received') ||
    order.items.some(i => i.status === 'preparing' || i.status === 'ready' || i.status === 'served');
  const canCustomerCancel =
    order.paymentStatus !== 'paid' && order.status !== 'cancelled' && !hasKitchenStarted;
  const steps: { key: OrderStatus; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      key: 'received',
      label: 'Đã tiếp nhận',
      desc: 'Nhà hàng đã ghi nhận đơn',
      icon: <CheckCircle size={18} />,
    },
    {
      key: 'preparing',
      label: 'Bếp đang nấu',
      desc: 'Đầu bếp đang chế biến các món',
      icon: <ChefHat size={18} />,
    },
    {
      key: 'item_completed',
      label: 'Đã xong món',
      desc: 'Món ăn đã ra khỏi bếp',
      icon: <Sparkles size={18} />,
    },
    {
      key: 'serving',
      label: 'Đang phục vụ',
      desc: 'Nhân viên đang mang món ra bàn',
      icon: <Utensils size={18} />,
    },
    {
      key: 'served',
      label: 'Đã phục vụ đủ',
      desc: 'Chúc quý khách ngon miệng!',
      icon: <CheckCircle size={18} />,
    },
    {
      key: 'paid',
      label: 'Đã thanh toán',
      desc: 'Cảm ơn quý khách đã ghé thăm',
      icon: <Receipt size={18} />,
    },
  ];

  const statusOrder: Record<OrderStatus, number> = {
    pending_confirm: 0,
    received: 1,
    preparing: 2,
    item_completed: 3,
    serving: 4,
    served: 5,
    pending_payment: 5.5,
    paid: 6,
    cancelled: -1,
  };

  const currentLevel = statusOrder[order.status] ?? 1;

  const getBannerAlert = () => {
    switch (order.status) {
      case 'received':
        return {
          bg: '#eff6ff',
          border: '#bfdbfe',
          color: '#1e40af',
          icon: <Bell size={18} color="#2563eb" />,
          title: `🔔 Đơn ${formatSTT(order.sequenceNumber)} đã được tiếp nhận!`,
          message: 'Hệ thống đã tự động chuyển phiếu gọi món tới quầy bếp.',
        };
      case 'preparing':
        return {
          bg: '#FCF9EA',
          border: '#A8BBA3',
          color: '#533416',
          icon: <ChefHat size={18} color="#DB9558" className="pulse-animation" />,
          title: `🍳 Bếp đang chuẩn bị đơn ${formatSTT(order.sequenceNumber)}`,
          message: 'Các đầu bếp đang tích cực nấu để đảm bảo món ăn nóng hổi.',
        };
      case 'item_completed':
        return {
          bg: '#ecfdf5',
          border: '#a7f3d0',
          color: '#065f46',
          icon: <Sparkles size={18} color="#059669" />,
          title: `✅ Món ăn của đơn ${formatSTT(order.sequenceNumber)} đã sẵn sàng!`,
          message: 'Nhân viên phục vụ đang kiểm tra và chuẩn bị đưa ra bàn.',
        };
      case 'serving':
        return {
          bg: '#fdf4ff',
          border: '#f5d0fe',
          color: '#86198f',
          icon: <Utensils size={18} color="#c026d3" className="pulse-animation" />,
          title: `🍽️ Nhân viên đang mang món ra ${order.tableName}`,
          message: 'Vui lòng kiểm tra các món khi nhân viên dọn ra bàn nhé.',
        };
      case 'served':
      case 'pending_payment':
        return {
          bg: '#f0fdf4',
          border: '#bbf7d0',
          color: '#166534',
          icon: <CheckCircle size={18} color="#16a34a" />,
          title: `😋 Đã phục vụ đủ các món! Chúc quý khách ngon miệng`,
          message: 'Bạn có thể gọi thêm món hoặc thanh toán bất kỳ lúc nào.',
        };
      case 'paid':
        return {
          bg: '#f0fdf4',
          border: '#bbf7d0',
          color: '#166534',
          icon: <Receipt size={18} color="#16a34a" />,
          title: `🎉 Đơn hàng đã hoàn tất & Thanh toán thành công!`,
          message: 'DineFlow xin cảm ơn quý khách. Hãy để lại đánh giá trải nghiệm nhé!',
        };
      default:
        return null;
    }
  };

  const banner = getBannerAlert();

  const getItemBadge = (status: OrderItemStatus) => {
    switch (status) {
      case 'ready':
        return <span className="badge badge-available">🟢 Đã xong món</span>;
      case 'preparing':
        return <span className="badge badge-ordering">🔵 Đang nấu</span>;
      case 'served':
        return <span className="badge badge-available">✓ Đã phục vụ</span>;
      case 'cancelled':
        return <span className="badge badge-maintenance">✕ Đã hủy</span>;
      default:
        return <span className="badge badge-occupied">🟡 Chờ nấu</span>;
    }
  };

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto', padding: '16px' }}>
      {/* Header STT */}
      <div
        className="card"
        style={{
          padding: '20px',
          marginBottom: '16px',
          background: 'linear-gradient(135deg, #ffffff, #FCF9EA)',
          border: '1.5px solid var(--primary-border)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: 'var(--primary)',
                  fontFamily: 'var(--font-heading)',
                }}
              >
                ĐƠN {formatSTT(order.sequenceNumber)}
              </span>
              <span
                style={{
                  background: '#97A87A',
                  color: '#164e63',
                  border: '1px solid #8fd4d9',
                  padding: '3px 10px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                }}
              >
                {order.tableName}
              </span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Mã đơn: <code>{order.id}</code> • Đặt lúc {formatTime(order.createdAt)}
            </p>
          </div>

          <button onClick={onBackToMenu} className="btn btn-secondary btn-sm">
            + Gọi thêm món
          </button>
        </div>

        {/* Hàng đợi số thứ tự STT */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-md)',
            padding: '12px 16px',
            border: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>SỐ THỨ TỰ CỦA BẠN</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>
              {formatSTT(order.sequenceNumber)}
            </div>
          </div>
          <div style={{ height: '30px', width: '1px', background: 'var(--border-light)' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>ĐANG PHỤC VỤ</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#16a34a' }}>
              {formatSTT(Math.max(1, order.sequenceNumber - 2))}
            </div>
          </div>
          <div style={{ height: '30px', width: '1px', background: 'var(--border-light)' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>TIẾP THEO</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f59e0b' }}>
              {formatSTT(Math.max(1, order.sequenceNumber - 1))}
            </div>
          </div>
        </div>
      </div>

      {banner && (
        <div
          style={{
            background: banner.bg,
            border: `1px solid ${banner.border}`,
            color: banner.color,
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <div style={{ marginTop: '2px' }}>{banner.icon}</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{banner.title}</div>
            <div style={{ fontSize: '0.82rem', marginTop: '2px', opacity: 0.9 }}>{banner.message}</div>
          </div>
        </div>
      )}

      {/* Tiến trình xử lý đơn */}
      <div className="card" style={{ padding: '20px', marginBottom: '16px' }}>
        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
          TIẾN TRÌNH XỬ LÝ ĐƠN HÀNG
        </h4>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative' }}>
          {steps.map((step) => {
            const stepLevel = statusOrder[step.key];
            const isCompleted = currentLevel > stepLevel;
            const isCurrent = currentLevel === stepLevel;

            return (
              <div
                key={step.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isCurrent
                      ? 'var(--primary)'
                      : isCompleted
                        ? '#10b981'
                        : '#f1f5f9',
                    color: isCompleted || isCurrent ? '#ffffff' : '#94a3b8',
                    boxShadow: isCurrent ? '0 0 12px var(--primary-glow)' : 'none',
                    zIndex: 2,
                    flexShrink: 0,
                    transition: 'all 0.3s ease',
                  }}
                  className={isCurrent ? 'pulse-animation' : ''}
                >
                  {isCompleted ? <CheckCircle size={18} strokeWidth={2.5} /> : step.icon}
                </div>

                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: '0.9rem',
                      fontWeight: isCurrent ? 800 : isCompleted ? 700 : 500,
                      color: isCurrent ? 'var(--primary)' : isCompleted ? '#0f172a' : 'var(--text-muted)',
                    }}
                  >
                    {step.label} {isCurrent && <span style={{ fontSize: '0.72rem', color: 'var(--primary)', marginLeft: '6px' }}>● Đang xử lý</span>}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {step.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trạng thái từng món lẻ */}
      <div className="card" style={{ padding: '20px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
            TIẾN ĐỘ TỪNG MÓN ĂN ({order.items.length} món)
          </h4>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Cập nhật trực tiếp từ Bếp
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {order.items.map((item, idx) => (
            <div
              key={item.id || idx}
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                background: '#f8fafc',
                border: '1px solid var(--border-light)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                    {item.name}
                  </span>
                  <span
                    style={{
                      background: '#e2e8f0',
                      color: '#334155',
                      padding: '1px 7px',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                    }}
                  >
                    ×{item.quantity}
                  </span>
                </div>

                {(item.selectedSize || item.selectedToppings.length > 0 || item.note) && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                    {item.selectedSize && `Size: ${item.selectedSize.name}`}
                    {item.selectedToppings.length > 0 && ` • Topping: ${item.selectedToppings.map(t => t.name).join(', ')}`}
                    {item.note && ` • Ghi chú: ${item.note}`}
                  </div>
                )}
              </div>

              <div>{getItemBadge(item.status)}</div>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: '16px',
            paddingTop: '12px',
            borderTop: '1px dashed var(--border-light)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Tổng thanh toán:</span>
            {order.discountAmount > 0 && (
              <span style={{ fontSize: '0.78rem', color: '#16a34a', marginLeft: '6px' }}>
                (Đã giảm {formatVND(order.discountAmount)})
              </span>
            )}
          </div>
          <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-heading)' }}>
            {formatVND(order.total)}
          </span>
        </div>
      </div>

      {/* Hành động nhanh (tối ưu gọn gàng không tràn viền trên màn hình điện thoại) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          marginTop: '10px',
        }}
      >
        <button
          onClick={onCallStaff}
          className="btn btn-secondary"
          style={{
            flex: '1 1 140px',
            minWidth: 0,
            padding: '12px 14px',
            fontSize: '0.88rem',
            borderRadius: 'var(--radius-lg)',
            whiteSpace: 'normal',
            lineHeight: 1.25,
          }}
        >
          <Bell size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
          <span>Gọi nhân viên</span>
        </button>

        {order.paymentStatus === 'paid' ? (
          <button
            onClick={onOpenReview}
            className="btn btn-primary"
            style={{
              flex: '1.3 1 170px',
              minWidth: 0,
              padding: '12px 14px',
              fontSize: '0.88rem',
              borderRadius: 'var(--radius-lg)',
              whiteSpace: 'normal',
              lineHeight: 1.25,
            }}
          >
            <Star size={16} style={{ flexShrink: 0 }} />
            <span>Đánh giá món ăn</span>
          </button>
        ) : (
          <button
            onClick={onOpenPayment}
            className="btn btn-primary"
            style={{
              flex: '1.4 1 180px',
              minWidth: 0,
              padding: '12px 14px',
              fontSize: '0.88rem',
              borderRadius: 'var(--radius-lg)',
              whiteSpace: 'normal',
              lineHeight: 1.25,
            }}
          >
            <Receipt size={16} style={{ flexShrink: 0 }} />
            <span>Thanh toán ({formatVND(order.total)})</span>
          </button>
        )}

        {canCustomerCancel && onCancelOrder && (
          <button
            type="button"
            onClick={() => setIsCancelModalOpen(true)}
            className="btn btn-secondary"
            style={{
              flex: '1 1 100%',
              minWidth: 0,
              padding: '10px 14px',
              fontSize: '0.84rem',
              borderRadius: 'var(--radius-lg)',
              borderColor: '#fecaca',
              background: '#fff5f5',
              color: '#dc2626',
              fontWeight: 700,
            }}
          >
            <XCircle size={15} style={{ flexShrink: 0 }} />
            <span>Hủy đơn hàng</span>
          </button>
        )}

        {!canCustomerCancel && order.paymentStatus !== 'paid' && order.status !== 'cancelled' && (
          <div
            style={{
              flex: '1 1 100%',
              textAlign: 'center',
              fontSize: '0.78rem',
              color: '#7b5b3c',
              background: '#FCF9EA',
              border: '1px solid #e6dec8',
              borderRadius: '10px',
              padding: '8px 12px',
            }}
          >
            🍳 Bếp đã bắt đầu chế biến nên không thể tự hủy đơn. Vui lòng bấm <strong>Gọi nhân viên</strong> nếu cần hỗ trợ.
          </div>
        )}
      </div>

      {/* Modal xác nhận hủy đơn hàng cho khách hàng */}
      {isCancelModalOpen && onCancelOrder && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-cancel-order-title"
          onClick={() => setIsCancelModalOpen(false)}
        >
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: '440px', width: 'calc(100vw - 24px)', borderRadius: '18px' }}
          >
            <div className="modal-header">
              <div>
                <h4 id="customer-cancel-order-title" style={{ margin: 0, fontWeight: 800, color: '#991b1b' }}>
                  Hủy Đơn {formatSTT(order.sequenceNumber)}
                </h4>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {order.tableName} • {order.items.length} món
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng cửa sổ hủy đơn"
                onClick={() => setIsCancelModalOpen(false)}
                style={{ padding: '6px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: completedLossAmount > 0 ? '#fff5f2' : '#f4f8ef',
                  border: completedLossAmount > 0 ? '1px solid #fecaca' : '1px solid #c5d6b5',
                  fontSize: '0.79rem',
                  color: completedLossAmount > 0 ? '#991b1b' : '#4a6035',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  lineHeight: 1.45,
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  {completedLossAmount > 0
                    ? `Đơn hiện có ${completedItems.length} món đã hoàn thành xong (${formatVND(completedLossAmount)}). Hủy đơn lúc này sẽ ghi nhận phần món đã hoàn thành vào thiệt hại của nhà hàng.`
                    : 'Các món trong đơn hiện chưa hoàn thành nên hủy đơn sẽ không phát sinh thiệt hại món ăn.'}
                </span>
              </div>

              <div>
                <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', marginBottom: '8px' }}>
                  Vui lòng chọn lý do hủy đơn:
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  {CUSTOMER_CANCEL_REASONS.map(reason => {
                    const active = selectedCancelReason === reason;
                    return (
                      <label
                        key={reason}
                        onClick={() => setSelectedCancelReason(reason)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '9px 12px',
                          borderRadius: '10px',
                          border: active ? '1.5px solid #dc2626' : '1px solid var(--border-light)',
                          background: active ? '#fff5f5' : '#ffffff',
                          fontSize: '0.83rem',
                          fontWeight: active ? 700 : 500,
                          color: '#3d2c1e',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="radio"
                          name="customer-cancel-reason"
                          checked={active}
                          onChange={() => setSelectedCancelReason(reason)}
                          style={{ accentColor: '#dc2626' }}
                        />
                        <span>{reason}</span>
                      </label>
                    );
                  })}
                </div>

                {selectedCancelReason === 'Lý do khác' && (
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={customCancelReason}
                    onChange={e => setCustomCancelReason(e.target.value.slice(0, 200))}
                    placeholder="Nhập lý do cụ thể..."
                    className="form-textarea"
                    style={{ marginTop: '8px', fontSize: '0.82rem' }}
                  />
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="btn btn-secondary"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalReason =
                    selectedCancelReason === 'Lý do khác' && customCancelReason.trim()
                      ? customCancelReason.trim()
                      : selectedCancelReason;
                  onCancelOrder(finalReason);
                  setIsCancelModalOpen(false);
                  setCustomCancelReason('');
                }}
                className="btn btn-danger"
                style={{ background: '#dc2626', color: '#ffffff' }}
              >
                Xác nhận hủy đơn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
