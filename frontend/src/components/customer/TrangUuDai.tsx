import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, Clock, Gift, Phone, Sparkles,
  TicketPercent, UtensilsCrossed,
} from 'lucide-react';
import type { Branch, Voucher } from '../../types';
import { formatVND } from '../../utils/dinhDang';
import { DineFlowLogo } from '../common/DineFlowLogo';
import './TrangUuDai.css';

interface TrangUuDaiProps {
  branches: Branch[];
  vouchers: Voucher[];
  onExploreMenu: (categoryId?: string) => void;
  onOpenMember: () => void;
}

function formatExpiry(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

export const TrangUuDai: React.FC<TrangUuDaiProps> = ({
  branches,
  vouchers,
  onExploreMenu,
  onOpenMember,
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const voucherListRef = useRef<HTMLDivElement>(null);

  const activeVouchers = useMemo(
    () => vouchers.filter(v => v.isActive),
    [vouchers],
  );

  const handleUseVoucher = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode(prev => (prev === code ? null : prev));
    }, 2200);
  };

  return (
    <div className="df-promo-page">
      <div className="container">
        {/* 1. Hero Card Ưu Đãi chuẩn mẫu OTTO, giữ bảng màu DineFlow */}
        <section className="df-promo-hero" aria-label="Săn mã ưu đãi DineFlow">
          <div className="df-promo-hero-inner">
            <span className="df-promo-pill">
              <Sparkles size={13} color="var(--primary)" />
              ĐẶC QUYỀN THÀNH VIÊN DINEFLOW
            </span>
            <h1 className="df-promo-title">
              Săn Mã Ưu Đãi &amp; <em>Thưởng Thức Tinh Hoa Ẩm Thực Việt</em>
            </h1>
            <p className="df-promo-desc">
              Nhận ngay voucher giảm giá đến 50.000₫, ưu đãi combo gia đình và nhiều đặc quyền hấp dẫn khi gọi món tại bàn cùng DineFlow.
            </p>
            <div className="df-promo-hero-actions">
              <button
                type="button"
                className="df-promo-btn-main"
                onClick={() => onExploreMenu('cat-all')}
              >
                <span>Khám phá thực đơn</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="df-promo-btn-sub"
                onClick={() =>
                  voucherListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                <TicketPercent size={16} color="var(--primary)" />
                <span>Xem mã giảm giá</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Danh sách Mã Giảm Giá & Voucher Đang Áp Dụng */}
        <section ref={voucherListRef} className="df-promo-section">
          <span className="df-promo-kicker">● MÃ GIẢM GIÁ HIỆU LỰC HÔM NAY</span>
          <h2 className="df-promo-h2">Mã Giảm Giá &amp; Voucher Đang Áp Dụng</h2>
          <p className="df-promo-sub">
            Bấm “Dùng ngay” để sao chép mã ưu đãi và áp dụng trực tiếp trong giỏ hàng khi đặt món tại bàn.
          </p>

          {activeVouchers.length === 0 ? (
            <div
              style={{
                padding: '36px 20px',
                background: '#ffffff',
                borderRadius: 18,
                border: '1px solid #ebe6d7',
                textAlign: 'center',
                color: 'var(--text-muted)',
              }}
            >
              Hiện chưa có mã voucher nào đang kích hoạt. Hãy quay lại sau nhé!
            </div>
          ) : (
            <div className="df-promo-vouchers">
              {activeVouchers.map(v => {
                const isCopied = copiedCode === v.code;
                const badgeText =
                  v.discountType === 'percent'
                    ? `GIẢM ${v.discountValue}%`
                    : `GIẢM ${formatVND(v.discountValue)}`;
                const title =
                  v.code === 'WELCOME20'
                    ? 'Chào Mừng Thực Khách Mới'
                    : v.code === 'VIPDINE'
                      ? 'Đặc Quyền Hội Viên VIP'
                      : `Ưu Đãi Mã ${v.code}`;

                return (
                  <article key={v.id} className="df-promo-voucher-card">
                    <div>
                      <div className="df-promo-v-top">
                        <span className="df-promo-v-badge">{badgeText}</span>
                        <span className="df-promo-v-exp">HSD: {formatExpiry(v.validTo)}</span>
                      </div>
                      <h3 className="df-promo-v-title">{title}</h3>
                      <p className="df-promo-v-desc">{v.description}</p>
                    </div>

                    <div className="df-promo-v-foot">
                      <span className="df-promo-v-code">{v.code}</span>
                      <button
                        type="button"
                        className="df-promo-v-use"
                        onClick={() => handleUseVoucher(v.code)}
                      >
                        {isCopied ? <Check size={14} /> : <TicketPercent size={14} />}
                        <span>{isCopied ? 'Đã sao chép' : 'Dùng ngay'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Sự Kiện Đặc Biệt — Khung Giờ Vàng & Ưu Đãi Định Kỳ */}
        <section className="df-promo-section">
          <span className="df-promo-kicker df-promo-kicker-sage">● SỰ KIỆN ĐẶC BIỆT</span>
          <h2 className="df-promo-h2">Khung Giờ Vàng &amp; Ưu Đãi Định Kỳ</h2>
          <p className="df-promo-sub">
            Thưởng thức những món Việt nóng hổi chuẩn vị với các khung giờ vàng và sự kiện hội viên hấp dẫn.
          </p>

          <div className="df-promo-events">
            <article className="df-promo-event-card">
              <div>
                <span className="df-promo-event-icon">
                  <Clock size={20} />
                </span>
                <div className="df-promo-event-time">11:00 – 14:00 HÀNG NGÀY</div>
                <h3 className="df-promo-event-title">Giờ Vàng Cơm Trưa Văn Phòng</h3>
                <p className="df-promo-event-desc">
                  Ưu đãi đặc biệt cho thực đơn Cơm, Phở, Bún truyền thống phục vụ nóng hổi, nhanh gọn trong khung giờ trưa.
                </p>
              </div>
              <button
                type="button"
                className="df-promo-event-link"
                onClick={() => onExploreMenu('cat-main')}
              >
                <span>Xem các món chính</span>
                <ArrowRight size={14} />
              </button>
            </article>

            <article className="df-promo-event-card">
              <div>
                <span className="df-promo-event-icon">
                  <UtensilsCrossed size={20} />
                </span>
                <div className="df-promo-event-time">THỨ 4 &amp; THỨ 6 HÀNG TUẦN</div>
                <h3 className="df-promo-event-title">Ưu Đãi Combo &amp; Mẹt Nhóm</h3>
                <p className="df-promo-event-desc">
                  Tiết kiệm hơn khi đi nhóm 2 – 6 người cùng các set Combo Đặc sản và Mẹt khai vị ba miền cực đầy đặn.
                </p>
              </div>
              <button
                type="button"
                className="df-promo-event-link"
                onClick={() => onExploreMenu('cat-combo')}
              >
                <span>Xem combo tiết kiệm</span>
                <ArrowRight size={14} />
              </button>
            </article>

            <article className="df-promo-event-card">
              <div>
                <span className="df-promo-event-icon">
                  <Gift size={20} />
                </span>
                <div className="df-promo-event-time">DÀNH CHO THÀNH VIÊN</div>
                <h3 className="df-promo-event-title">Tích Điểm Thưởng DineFlow Club</h3>
                <p className="df-promo-event-desc">
                  Tích điểm trên mọi hóa đơn, nâng hạng thẻ Bạc – Vàng – Kim Cương để nhận chiết khấu bậc cao và quà sinh nhật.
                </p>
              </div>
              <button
                type="button"
                className="df-promo-event-link"
                onClick={onOpenMember}
              >
                <span>Mở thẻ hội viên</span>
                <ArrowRight size={14} />
              </button>
            </article>
          </div>
        </section>
      </div>

      {/* 4. Footer DineFlow */}
      <footer className="df-home-footer">
        <div className="container">
          <div className="df-footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <DineFlowLogo size={34} rounded="rounded" />
                <span style={{ fontSize: 17, fontWeight: 800, color: '#533416' }}>
                  Dine<span style={{ color: 'var(--primary)' }}>Flow</span>
                </span>
              </div>
              <p style={{ margin: 0, lineHeight: 1.65 }}>
                Hồn Việt trong từng món ngon — hệ thống nhà hàng ẩm thực Việt và gọi món QR thông minh tại bàn.
              </p>
            </div>
            <div>
              <h4 className="df-footer-heading">Hệ thống chi nhánh</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {branches.map(b => (
                  <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <strong style={{ color: 'var(--text-main)', fontSize: 12.5 }}>{b.name}</strong>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                      <Clock size={12} color="var(--primary)" /> {b.openHours} • <Phone size={12} color="var(--primary)" /> {b.phone}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="df-footer-bottom">
            <span>© {new Date().getFullYear()} DineFlow — Ẩm thực Việt Nam.</span>
            <span>Ưu đãi áp dụng trực tiếp tại bàn qua E-Menu QR</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
