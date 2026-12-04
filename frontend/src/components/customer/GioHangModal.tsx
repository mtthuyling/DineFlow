import React, { useState } from 'react';
import { OrderItem } from '../../types';
import { formatVND } from '../../utils/dinhDang';
import { X, Trash2, Plus, Minus, CheckCircle2, AlertCircle, ShoppingBag, UserPlus } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';

interface GioHangModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: OrderItem[];
  onUpdateQuantity: (index: number, newQty: number) => void;
  onRemoveItem: (index: number) => void;
  onCheckout: (voucherCode?: string, customerName?: string) => string | void;
  tableName: string;
}

export const GioHangModal: React.FC<GioHangModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  tableName,
}) => {
  const { validateVoucher } = useRestaurant();
  const { currentMember, openLogin } = useAuth();
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; discount: number; message: string } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState(currentMember ? currentMember.name : '');

  if (!isOpen) return null;

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = appliedVoucher ? appliedVoucher.discount : 0;
  const total = Math.max(0, subtotal - discountAmount);

  const handleApplyVoucher = () => {
    if (!voucherInput.trim()) {
      setVoucherError('Vui lòng nhập mã giảm giá trước khi áp dụng.');
      setAppliedVoucher(null);
      return;
    }
    const res = validateVoucher(voucherInput, subtotal);
    if (res.valid) {
      setAppliedVoucher({ code: voucherInput.trim().toUpperCase(), discount: res.discount, message: res.message });
      setVoucherError(null);
    } else {
      setVoucherError(res.message);
      setAppliedVoucher(null);
    }
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherInput('');
    setVoucherError(null);
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ justifyContent: 'flex-end', padding: 0 }}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '460px',
          height: '100vh',
          maxHeight: '100vh',
          borderRadius: 0,
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        {/* Tiêu đề giỏ */}
        <div className="modal-header" style={{ padding: '16px 20px', background: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--primary-light)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>Giỏ Hàng Của Bạn</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Đang phục vụ tại: <strong style={{ color: 'var(--primary)' }}>{tableName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng giỏ hàng"
            style={{ padding: '8px', borderRadius: '50%', background: '#f1f5f9' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Món ăn trong giỏ */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {cartItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                  color: 'var(--text-subtle)',
                }}
              >
                <ShoppingBag size={30} />
              </div>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '6px' }}>Giỏ hàng chưa có món nào</h4>
              <p style={{ fontSize: '0.85rem' }}>Hãy chọn món ngon từ thực đơn để tiếp tục đặt hàng bạn nhé.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {cartItems.map((item, idx) => (
                <div
                  key={`${item.menuItemId}-${idx}`}
                  style={{
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-light)',
                    background: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>{item.name}</h4>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {formatVND(item.price)}
                      </div>
                    </div>
                    <button
                      onClick={() => onRemoveItem(idx)}
                      style={{ color: '#ef4444', padding: '4px' }}
                      title="Xóa món"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {(item.selectedSize || item.selectedToppings.length > 0 || item.removedIngredients.length > 0 || item.note) && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '2px', background: '#f8fafc', padding: '6px 8px', borderRadius: '4px' }}>
                      {item.selectedSize && <div>• Kích cỡ: {item.selectedSize.name}</div>}
                      {item.selectedToppings.length > 0 && (
                        <div>• Topping: {item.selectedToppings.map(t => t.name).join(', ')}</div>
                      )}
                      {item.removedIngredients.length > 0 && (
                        <div style={{ color: '#ef4444' }}>• Bỏ: {item.removedIngredients.join(', ')}</div>
                      )}
                      {item.note && <div style={{ fontStyle: 'italic' }}>• Ghi chú: "{item.note}"</div>}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        border: '1px solid var(--border-light)',
                        borderRadius: 'var(--radius-full)',
                        padding: '1px',
                        background: '#f8fafc',
                      }}
                    >
                      <button
                        onClick={() => onUpdateQuantity(idx, item.quantity - 1)}
                        style={{ width: '26px', height: '26px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Minus size={13} />
                      </button>
                      <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 700, fontSize: '0.85rem' }}>
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                        style={{ width: '26px', height: '26px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                      {formatVND(item.price * item.quantity)}
                    </div>
                  </div>
                </div>
              ))}

              <div style={{ marginTop: '8px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px', display: 'block' }}>
                  Tên của bạn (để nhân viên xưng hô):
                </label>
                <input
                  type="text"
                  maxLength={80}
                  aria-label="Tên khách hàng"
                  placeholder="Ví dụ: Anh Tuấn, Chị Mai..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value.slice(0, 80))}
                  className="form-input"
                  style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                />
              </div>

              {/* Nhập mã giảm giá (chỉ dành cho thành viên đã đăng ký, giới hạn 1 lần/mã) */}
              <div style={{ marginTop: '4px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px', display: 'block' }}>
                  Mã ưu đãi / Khuyến mãi:
                </label>

                {currentMember ? (
                  <>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Nhập WELCOME20, DINEFLOW10K..."
                        value={voucherInput}
                        onChange={(e) => setVoucherInput(e.target.value)}
                        disabled={!!appliedVoucher}
                        className="form-input"
                        style={{ textTransform: 'uppercase', fontSize: '0.85rem', flex: 1 }}
                      />
                      {appliedVoucher ? (
                        <button type="button" onClick={handleRemoveVoucher} className="btn btn-danger btn-sm">
                          Gỡ bỏ
                        </button>
                      ) : (
                        <button type="button" onClick={handleApplyVoucher} className="btn btn-secondary btn-sm">
                          Áp dụng
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
                      Ưu đãi thành viên: mỗi mã voucher chỉ áp dụng <strong>1 lần duy nhất</strong>.
                    </div>

                    {appliedVoucher && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontSize: '0.8rem', marginTop: '6px', fontWeight: 600 }}>
                        <CheckCircle2 size={14} />
                        <span>{appliedVoucher.message} (-{formatVND(appliedVoucher.discount)})</span>
                      </div>
                    )}
                    {voucherError && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ef4444', fontSize: '0.8rem', marginTop: '6px' }}>
                        <AlertCircle size={14} />
                        <span>{voucherError}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: '#FCF9EA',
                      border: '1px dashed var(--primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ fontSize: '0.79rem', color: '#533416', lineHeight: 1.45 }}>
                      🎟️ <strong>Chỉ dành cho Thành viên:</strong> Đăng ký hoặc đăng nhập Thành viên DineFlow Club để sử dụng mã voucher (mỗi mã dùng 1 lần).
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openLogin('customer');
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ borderRadius: '999px', alignSelf: 'flex-start', padding: '6px 14px', fontSize: '0.78rem' }}
                    >
                      <UserPlus size={14} />
                      <span>Đăng ký / Đăng nhập Thành viên</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Chân giỏ hàng */}
        {cartItems.length > 0 && (
          <div
            style={{
              padding: '16px 20px',
              borderTop: '1px solid var(--border-light)',
              background: '#ffffff',
              boxShadow: '0 -4px 12px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <span>Tạm tính ({cartItems.reduce((acc, i) => acc + i.quantity, 0)} món)</span>
                <span>{formatVND(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#16a34a', fontWeight: 600 }}>
                  <span>Giảm giá khuyến mãi ({appliedVoucher?.code})</span>
                  <span>-{formatVND(discountAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <span>Phí dịch vụ / VAT</span>
                <span>0₫ (Đã bao gồm)</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '8px',
                  borderTop: '1px dashed var(--border-light)',
                  marginTop: '4px',
                }}
              >
                <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Tổng thanh toán:</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-heading)' }}>
                  {formatVND(total)}
                </span>
              </div>
            </div>

            {checkoutError && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  marginBottom: '10px',
                }}
              >
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{checkoutError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCheckoutError(null);
                const err = onCheckout(appliedVoucher?.code, customerName.trim().slice(0, 80));
                if (typeof err === 'string' && err) {
                  setCheckoutError(err);
                }
              }}
              className="btn btn-primary w-full btn-lg"
              style={{ borderRadius: 'var(--radius-full)' }}
            >
              Xác nhận Đặt món • {formatVND(total)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
