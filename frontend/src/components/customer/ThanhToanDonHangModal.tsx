import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Order, PaymentMethod } from '../../types';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import { printOrderReceipt } from '../../utils/inHoaDon';
import {
  addMemberCard,
  getMemberCards,
  removeMemberCard,
  type SavedBankCard,
} from '../../utils/theNganHangThanhVien';
import {
  X,
  QrCode,
  Banknote,
  CreditCard,
  CheckCircle,
  Printer,
  Star,
  Smartphone,
  Plus,
  Trash2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';

const BANK_BIN = 'BIDV';
const BANK_ACCOUNT_NO = '7610601622';
const BANK_ACCOUNT_NAME = "DineFlow's Restaurant";
const BANK_DISPLAY_NAME = 'BIDV (Ngân hàng TMCP Đầu tư & Phát triển Việt Nam)';
const MOMO_PHONE = '0901234567';
const MOMO_DISPLAY_NAME = "DineFlow's Restaurant";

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
  const { payOrder, updateOrderStatus, callStaff, branches } = useRestaurant();
  const { currentRole, currentMember, openLogin } = useAuth();
  const canPrintReceipt = currentRole === 'staff' || currentRole === 'admin' || currentRole === 'manager';
  const [method, setMethod] = useState<PaymentMethod>('vietqr');
  const isCustomerView = !canPrintReceipt;
  const [useStaticQrFallback, setUseStaticQrFallback] = useState(false);
  const [momoQrDataUrl, setMomoQrDataUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isPaymentRequestSent, setIsPaymentRequestSent] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  // Quản lý thẻ ngân hàng liên kết dành cho khách đã đăng ký thành viên
  const [savedCards, setSavedCards] = useState<SavedBankCard[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [showAddCardForm, setShowAddCardForm] = useState(false);
  const [newBankName, setNewBankName] = useState('Vietcombank');
  const [newCardBrand, setNewCardBrand] = useState<'Visa' | 'Mastercard' | 'Napas'>('Visa');
  const [newCardNumber, setNewCardNumber] = useState('');
  const [newHolderName, setNewHolderName] = useState('');
  const [newExpiry, setNewExpiry] = useState('');
  const [cardError, setCardError] = useState('');

  const transferNote = `DINEFLOW ${formatSTT(order.sequenceNumber)} ${order.tableName}`.replace(/#/g, '');
  const momoDeepLink = `https://me.momo.vn/${MOMO_PHONE}?amount=${Math.max(0, Math.round(order.total))}&note=${encodeURIComponent(transferNote)}`;

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    const momoPayload = `2|99|${MOMO_PHONE}|${MOMO_DISPLAY_NAME}||0|0|${Math.max(0, Math.round(order.total))}|${transferNote}|transfer_myqr`;
    QRCode.toDataURL(momoPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#A50064', light: '#FFFFFF' },
    })
      .then(url => {
        if (alive) setMomoQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setMomoQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [isOpen, order.total, transferNote]);

  useEffect(() => {
    if (!isOpen || !currentMember) {
      setSavedCards([]);
      setSelectedCardId('');
      return;
    }
    const list = getMemberCards(currentMember.id);
    setSavedCards(list);
    setSelectedCardId(prev => (prev && list.some(c => c.id === prev) ? prev : list[0]?.id || ''));
  }, [isOpen, currentMember]);

  if (!isOpen) return null;

  const currentBranch = branches.find(b => b.id === order.branchId) || branches[0];
  const vietQrImageUrl = `https://img.vietqr.io/image/${BANK_BIN}-${BANK_ACCOUNT_NO}-qr_only.png?amount=${Math.max(0, Math.round(order.total))}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(BANK_ACCOUNT_NAME)}`;

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    const digits = newCardNumber.replace(/\D/g, '');
    if (digits.length < 12 || digits.length > 19) {
      setCardError('Số thẻ ngân hàng phải gồm 12 đến 19 chữ số.');
      return;
    }
    if (newHolderName.trim().length < 2) {
      setCardError('Vui lòng nhập tên chủ thẻ (không dấu, in hoa).');
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(newExpiry.trim())) {
      setCardError('Hạn sử dụng phải theo định dạng MM/YY (vd: 08/28).');
      return;
    }
    const created = addMemberCard(currentMember.id, {
      bankName: newBankName,
      cardBrand: newCardBrand,
      cardNumber: digits,
      holderName: newHolderName,
      expiry: newExpiry,
    });
    const updated = getMemberCards(currentMember.id);
    setSavedCards(updated);
    setSelectedCardId(created.id);
    setNewCardNumber('');
    setNewHolderName('');
    setNewExpiry('');
    setCardError('');
    setShowAddCardForm(false);
  };

  const handleDeleteCard = (cardId: string) => {
    if (!currentMember) return;
    const updated = removeMemberCard(currentMember.id, cardId);
    setSavedCards(updated);
    if (selectedCardId === cardId) {
      setSelectedCardId(updated[0]?.id || '');
    }
  };

  const handleConfirmPayment = () => {
    setIsProcessing(true);

    // Khách hàng TUYỆT ĐỐI KHÔNG tự đánh dấu đã thanh toán cho bất kỳ phương thức nào (chống gian lận doanh thu ảo).
    // Chỉ chuyển đơn sang Chờ thanh toán và gọi nhân viên kiểm tra tiền mặt / biến động số dư rồi xác nhận.
    if (isCustomerView) {
      const methodLabel =
        method === 'cash'
          ? 'Tiền mặt tại bàn'
          : method === 'vietqr'
            ? 'Chuyển khoản VietQR'
            : method === 'momo'
              ? 'Ví MoMo QR'
              : 'Thẻ ngân hàng';
      setTimeout(() => {
        updateOrderStatus(order.id, 'pending_payment');
        callStaff(
          order.branchId,
          order.tableId,
          'request_bill',
          `Khách báo thanh toán (${methodLabel}) — Tổng ${formatVND(order.total)}`,
        );
        setIsProcessing(false);
        setIsPaymentRequestSent(true);
      }, 450);
      return;
    }

    const snapshotOrder: Order = { ...order, paymentMethod: method, paymentStatus: 'paid', status: 'paid' };
    setTimeout(() => {
      // Gọi payOrder kèm tableId để tự động cập nhật bàn (và nhóm bàn gộp) sang trạng thái Trống realtime
      payOrder(order.id, method, order.tableId);
      // Chỉ tự động in hóa đơn ở phân quyền Nhân viên / Quản lý / Admin (không bật hộp thoại in trên máy Khách hàng)
      if (canPrintReceipt) {
        printOrderReceipt(snapshotOrder, {
          branch: currentBranch,
          paymentMethod: method,
          receiptType: 'paid',
        });
      }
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

        {isPaymentRequestSent ? (
          <div style={{ padding: '32px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              {method === 'cash' ? <Banknote size={38} /> : <QrCode size={36} />}
            </div>
            <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#92400e', marginBottom: '8px' }}>
              {method === 'cash'
                ? 'Đã gửi yêu cầu thanh toán tiền mặt!'
                : 'Đã gửi yêu cầu xác nhận thanh toán!'}
            </h4>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: '18px' }}>
              Đơn hàng <strong>{formatSTT(order.sequenceNumber)}</strong> ({formatVND(order.total)}) đã chuyển sang trạng thái <strong>Chờ tính tiền</strong>.{' '}
              {method === 'cash'
                ? `Nhân viên phục vụ đang đến bàn ${order.tableName} để thu tiền mặt và xác nhận hóa đơn.`
                : `Nhân viên thu ngân sẽ kiểm tra giao dịch và xác nhận hoàn tất hóa đơn cho bàn ${order.tableName}.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setIsPaymentRequestSent(false);
                onClose();
              }}
              className="btn btn-primary"
              style={{ borderRadius: '999px', padding: '10px 24px' }}
            >
              Đã hiểu, chờ nhân viên xác nhận
            </button>
          </div>
        ) : isCompleted ? (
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
            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
              {canPrintReceipt && (
                <span style={{ fontSize: '0.78rem', color: '#6b6356', fontWeight: 600 }}>
                  🖨️ Đã tự động gửi lệnh in hóa đơn thanh toán
                </span>
              )}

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
                {canPrintReceipt && (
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
                )}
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
            {/* Phương thức thanh toán tabs (4 lựa chọn gọn đẹp 2x2 trên mobile/desktop) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', marginBottom: '18px' }}>
              <button
                type="button"
                onClick={() => setMethod('vietqr')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 8px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'vietqr' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  background: method === 'vietqr' ? '#FCF9EA' : '#ffffff',
                  color: method === 'vietqr' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <QrCode size={18} />
                <span>VietQR Ngân hàng</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('momo')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 8px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'momo' ? '1.5px solid #A50064' : '1px solid var(--border-light)',
                  background: method === 'momo' ? '#fdf2f8' : '#ffffff',
                  color: method === 'momo' ? '#A50064' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <Smartphone size={18} />
                <span>Ví MoMo QR</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('banking')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 8px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'banking' ? '1.5px solid #0284c7' : '1px solid var(--border-light)',
                  background: method === 'banking' ? '#f0f9ff' : '#ffffff',
                  color: method === 'banking' ? '#0284c7' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <CreditCard size={18} />
                <span>Thẻ ngân hàng</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('cash')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 8px',
                  borderRadius: 'var(--radius-md)',
                  border: method === 'cash' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  background: method === 'cash' ? '#FCF9EA' : '#ffffff',
                  color: method === 'cash' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                <Banknote size={18} />
                <span>Tiền mặt tại bàn</span>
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

            {method === 'momo' && (
              <div
                style={{
                  background: '#fdf2f8',
                  border: '1px solid #f5b8d9',
                  borderRadius: 'var(--radius-lg)',
                  padding: '16px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#A50064', marginBottom: '10px' }}>
                  QUÉT MÃ QR BẰNG ỨNG DỤNG VÍ MOMO
                </div>

                <div
                  style={{
                    background: '#ffffff',
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    display: 'inline-block',
                    boxShadow: 'var(--shadow-sm)',
                    border: '1.5px solid #f5b8d9',
                  }}
                >
                  {momoQrDataUrl ? (
                    <img
                      src={momoQrDataUrl}
                      alt="Mã QR Ví MoMo - DineFlow's Restaurant"
                      style={{ width: '200px', height: '200px', display: 'block', borderRadius: '6px' }}
                    />
                  ) : (
                    <div style={{ width: '200px', height: '200px', display: 'grid', placeItems: 'center', color: '#A50064', fontSize: '0.8rem' }}>
                      Đang tạo mã QR MoMo…
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '10px', fontSize: '0.82rem', color: '#6b3254', lineHeight: 1.55 }}>
                  <div>Ví nhận: <strong>MoMo • {MOMO_DISPLAY_NAME}</strong></div>
                  <div>Số điện thoại MoMo: <strong>{MOMO_PHONE}</strong></div>
                  <div>Lời nhắn: <strong>{transferNote}</strong></div>
                  <div style={{ marginTop: '6px', fontSize: '1.05rem', fontWeight: 800, color: '#A50064' }}>
                    Số tiền: {formatVND(order.total)}
                  </div>
                </div>

                <a
                  href={momoDeepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginTop: '10px',
                    padding: '8px 16px',
                    borderRadius: '999px',
                    background: '#A50064',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  <Smartphone size={14} />
                  <span>Mở nhanh ứng dụng MoMo</span>
                </a>
              </div>
            )}

            {method === 'banking' && (
              <div
                style={{
                  background: '#f0f9ff',
                  border: '1px solid #bae6fd',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px',
                }}
              >
                {currentMember ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem', fontWeight: 800, color: '#0369a1' }}>
                        <ShieldCheck size={16} />
                        <span>Thẻ ngân hàng thành viên ({savedCards.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCardForm(v => !v);
                          setCardError('');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ borderRadius: '999px', padding: '5px 11px', fontSize: '0.76rem' }}
                      >
                        <Plus size={13} />
                        <span>{showAddCardForm ? 'Đóng form' : 'Thêm thẻ mới'}</span>
                      </button>
                    </div>

                    {savedCards.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {savedCards.map(card => {
                          const selected = selectedCardId === card.id;
                          return (
                            <div
                              key={card.id}
                              onClick={() => setSelectedCardId(card.id)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                padding: '10px 12px',
                                borderRadius: '10px',
                                background: selected ? '#ffffff' : 'rgba(255,255,255,0.65)',
                                border: selected ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                cursor: 'pointer',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                <CreditCard size={20} color="#0284c7" style={{ flexShrink: 0 }} />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                                    {card.bankName} • {card.cardBrand} •••• {card.last4}
                                  </div>
                                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                    {card.holderName} • Hết hạn {card.expiry}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label="Xóa thẻ ngân hàng"
                                onClick={e => {
                                  e.stopPropagation();
                                  handleDeleteCard(card.id);
                                }}
                                style={{ padding: '6px', color: '#dc2626', flexShrink: 0 }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      !showAddCardForm && (
                        <div style={{ textAlign: 'center', fontSize: '0.82rem', color: '#075985', padding: '6px 0' }}>
                          Bạn chưa liên kết thẻ nào. Bấm <strong>"Thêm thẻ mới"</strong> để lưu thẻ thanh toán nhanh cho các lần sau!
                        </div>
                      )
                    )}

                    {showAddCardForm && (
                      <form
                        onSubmit={handleAddCard}
                        style={{
                          background: '#ffffff',
                          borderRadius: '12px',
                          padding: '12px',
                          border: '1px solid #bae6fd',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <select
                            value={newBankName}
                            onChange={e => setNewBankName(e.target.value)}
                            className="form-select"
                            style={{ fontSize: '0.8rem', padding: '7px 9px' }}
                          >
                            <option value="Vietcombank">Vietcombank</option>
                            <option value="BIDV">BIDV</option>
                            <option value="Techcombank">Techcombank</option>
                            <option value="MB Bank">MB Bank</option>
                            <option value="ACB">ACB</option>
                            <option value="VPBank">VPBank</option>
                            <option value="TPBank">TPBank</option>
                          </select>
                          <select
                            value={newCardBrand}
                            onChange={e => setNewCardBrand(e.target.value as 'Visa' | 'Mastercard' | 'Napas')}
                            className="form-select"
                            style={{ fontSize: '0.8rem', padding: '7px 9px' }}
                          >
                            <option value="Visa">Visa</option>
                            <option value="Mastercard">Mastercard</option>
                            <option value="Napas">Napas (ATM)</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={19}
                          value={newCardNumber}
                          onChange={e => setNewCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                          placeholder="Số thẻ (chỉ lưu 4 số cuối để bảo mật)"
                          className="form-input"
                          style={{ fontSize: '0.82rem', padding: '8px 10px' }}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '8px' }}>
                          <input
                            type="text"
                            maxLength={60}
                            value={newHolderName}
                            onChange={e => setNewHolderName(e.target.value.toUpperCase())}
                            placeholder="TÊN CHỦ THẺ"
                            className="form-input"
                            style={{ fontSize: '0.82rem', padding: '8px 10px' }}
                          />
                          <input
                            type="text"
                            maxLength={5}
                            value={newExpiry}
                            onChange={e => setNewExpiry(e.target.value)}
                            placeholder="MM/YY"
                            className="form-input"
                            style={{ fontSize: '0.82rem', padding: '8px 10px' }}
                          />
                        </div>
                        {cardError && (
                          <div style={{ fontSize: '0.76rem', color: '#dc2626', fontWeight: 600 }}>{cardError}</div>
                        )}
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          style={{ borderRadius: '999px', width: '100%' }}
                        >
                          Lưu thẻ thành viên
                        </button>
                      </form>
                    )}

                    <div style={{ textAlign: 'center', fontSize: '1.05rem', fontWeight: 800, color: '#0284c7' }}>
                      Tổng thanh toán: {formatVND(order.total)}
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '6px 4px' }}>
                    <CreditCard size={40} color="#0284c7" style={{ margin: '0 auto 10px auto' }} />
                    <h4 style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0369a1', marginBottom: '6px' }}>
                      Liên kết thẻ ngân hàng dành cho Thành viên
                    </h4>
                    <p style={{ fontSize: '0.82rem', color: '#075985', lineHeight: 1.5, marginBottom: '12px' }}>
                      Đăng ký / đăng nhập Thành viên DineFlow Club để thêm thẻ Visa, Mastercard, Napas và thanh toán 1 chạm. Khách vãng lai vẫn có thể quẹt thẻ POS trực tiếp tại bàn hoặc dùng VietQR / MoMo QR.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openLogin('customer');
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ borderRadius: '999px', padding: '8px 16px' }}
                    >
                      <UserPlus size={14} />
                      <span>Đăng ký / Đăng nhập Thành viên</span>
                    </button>
                  </div>
                )}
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

        {!isCompleted && !isPaymentRequestSent && (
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
              {isProcessing
                ? 'Đang gửi yêu cầu...'
                : isCustomerView
                  ? method === 'cash'
                    ? 'Gửi yêu cầu thu tiền mặt'
                    : 'Báo đã thanh toán — Chờ xác nhận'
                  : 'Xác nhận Đã Thanh Toán'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
