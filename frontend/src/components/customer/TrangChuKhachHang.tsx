import React, { useMemo, useState } from 'react';
import {
  ArrowRight, Award, Bell, Bookmark, BookmarkCheck, Check, Clock, MapPin,
  MessageSquareHeart, Phone, QrCode, Sparkles, Star, UserPlus, UtensilsCrossed, X,
} from 'lucide-react';
import type { Branch, MenuItem, Review, Table, Voucher } from '../../types';
import { formatDateTime, formatVND } from '../../utils/dinhDang';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { DineFlowLogo } from '../common/DineFlowLogo';

interface TrangChuKhachHangProps {
  branches: Branch[];
  currentBranch: Branch;
  currentTable: Table;
  hasBoundTable: boolean;
  menuItems: MenuItem[];
  vouchers: Voucher[];
  reviews: Review[];
  canWriteReview?: boolean;
  onOpenWriteReview?: () => void;
  onExploreMenu: () => void;
  onOpenQr: () => void;
  onOpenCallStaff: () => void;
  onOpenNearestBranch: () => void;
  onOpenMember: () => void;
  onSelectItem: (item: MenuItem) => void;
}

const CULINARY_STORIES = [
  {
    id: 'broth',
    tabLabel: 'Nước Dùng Ninh Xương',
    badge: 'TINH HOA BẾP VIỆT • 24 GIỜ NINH XƯƠNG',
    title: 'Nước dùng trong ngọt thanh — linh hồn của từng tô bún, phở Việt',
    description:
      'Mỗi nồi nước dùng tại DineFlow được ninh chậm từ xương ống tươi, tôm khô, hành gừng nướng thơm và gia vị thảo mộc chuẩn vị truyền thống, mang đến vị ngọt thanh tự nhiên khó quên ngay từ thìa đầu tiên.',
    image: '/images/home/viet-broth.jpg',
    stat1Val: '24 giờ',
    stat1Label: 'Ninh xương chậm giữ vị ngọt thanh',
    stat2Val: '100%',
    stat2Label: 'Thảo mộc & nguyên liệu tự nhiên',
  },
  {
    id: 'family',
    tabLabel: 'Mâm Cơm Nhà Việt',
    badge: 'VĂN HÓA SUM VẦY • CƠM NHÀ ẤM CÚNG',
    title: 'Mâm cơm mẹt tre đậm đà — cá kho tộ, canh chua, rau muống xào tỏi',
    description:
      'Tái hiện trọn vẹn hương vị bữa cơm gia đình Việt với nồi cá kho tộ keo đậm đà, tô canh chua thanh mát, đĩa rau muống xanh giòn và chén nước mắm ớt tỏi — giản dị mà ấm lòng trong từng bữa ăn.',
    image: '/images/home/viet-family-meal.jpg',
    stat1Val: '3 Miền',
    stat1Label: 'Hội tụ tinh hoa ẩm thực Bắc – Trung – Nam',
    stat2Val: 'Tươi mới',
    stat2Label: 'Chế biến nóng hổi ngay khi khách gọi',
  },
  {
    id: 'feast',
    tabLabel: 'Mẹt Đặc Sản Quây Quần',
    badge: 'TIỆC GẶP MẶT • CHIA SẺ NIỀM VUI',
    title: 'Mẹt khai vị & gỏi cuốn đặc sản — trọn vẹn khoảnh khắc quây quần',
    description:
      'Từ cuốn gỏi tôm thịt thanh mát, chả giò giòn rụm, bánh tráng mè thơm bùi đến các món nhâm nhi đậm vị miền Nam — lý tưởng cho những buổi họp mặt gia đình, bạn bè và đồng nghiệp.',
    image: '/images/home/viet-feast.jpg',
    stat1Val: '20+ Món',
    stat1Label: 'Khai vị, gỏi cuốn & đặc sản vùng miền',
    stat2Val: 'Combo',
    stat2Label: 'Tiết kiệm hơn khi đi nhóm 2 – 6 người',
  },
] as const;

export const TrangChuKhachHang: React.FC<TrangChuKhachHangProps> = ({
  branches,
  currentBranch,
  currentTable,
  hasBoundTable,
  menuItems,
  vouchers,
  reviews,
  canWriteReview = false,
  onOpenWriteReview,
  onExploreMenu,
  onOpenQr,
  onOpenCallStaff,
  onOpenNearestBranch,
  onOpenMember,
  onSelectItem,
}) => {
  const { currentMember, openLogin } = useAuth();
  const { savedVoucherCodes, saveMemberVoucher, isVoucherUsedByMember } = useRestaurant();
  const [activeStoryId, setActiveStoryId] = useState<(typeof CULINARY_STORIES)[number]['id']>('broth');
  const [justSavedCode, setJustSavedCode] = useState<string | null>(null);
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return '5.0';
    return (reviews.reduce((acc, r) => acc + r.overallRating, 0) / reviews.length).toFixed(1);
  }, [reviews]);

  const avgFoodRating = useMemo(() => {
    if (reviews.length === 0) return '5.0';
    return (reviews.reduce((acc, r) => acc + r.foodRating, 0) / reviews.length).toFixed(1);
  }, [reviews]);

  const avgServiceRating = useMemo(() => {
    if (reviews.length === 0) return '5.0';
    return (reviews.reduce((acc, r) => acc + r.serviceRating, 0) / reviews.length).toFixed(1);
  }, [reviews]);

  const activeStory = CULINARY_STORIES.find(s => s.id === activeStoryId) ?? CULINARY_STORIES[0];

  const signatureItems = useMemo(() => {
    const available = menuItems.filter(m => m.isAvailable);
    const best = available.filter(m => m.isBestSeller || m.isNew);
    const merged = [...best, ...available.filter(m => !best.some(b => b.id === m.id))];
    return merged.slice(0, 4);
  }, [menuItems]);

  const activeVouchers = useMemo(
    () => vouchers.filter(v => v.isActive),
    [vouchers],
  );

  const handleSaveVoucher = (code: string) => {
    saveMemberVoucher(code);
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setJustSavedCode(code);
    window.setTimeout(() => setJustSavedCode(prev => (prev === code ? null : prev)), 2000);
  };

  return (
    <div>
      {/* 1. Hero Banner phong cách OTTO với video nền động ẩm thực Việt */}
      <section className="df-home-hero" aria-label="Giới thiệu DineFlow">
        <video
          className="df-home-hero-video"
          src="/videos/hero-vietnamese-cuisine.mp4"
          poster="/auth-bg.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
        <div className="df-home-hero-overlay" aria-hidden="true" />
        <div className="df-home-hero-inner">
          <span className="df-home-hero-pill">DINEFLOW • ẨM THỰC VIỆT</span>
          <h1 className="df-home-hero-brand">DINEFLOW</h1>
          <p className="df-home-hero-quote">
            “Where Vietnamese heritage lives in every flavor.
            <br />
            Every shared meal tells a story.”
          </p>
          <p className="df-home-hero-desc">
            Từ nồi nước dùng ninh chậm 24 giờ, mâm cơm mẹt tre ấm cúng đến những cuốn gỏi tươi thanh — DineFlow gìn giữ hồn ẩm thực Việt truyền thống trong từng khoảnh khắc sum vầy.
          </p>

          <div className="df-home-hero-actions">
            <button type="button" className="df-hero-btn-primary" onClick={onExploreMenu}>
              <span>Khám phá thực đơn</span>
              <ArrowRight size={16} />
            </button>

            {hasBoundTable ? (
              <span
                className="df-hero-btn-dark"
                style={{ cursor: 'default', pointerEvents: 'none' }}
                title="Bàn đã cố định theo mã QR — Liên hệ nhân viên nếu cần chuyển hoặc gộp bàn"
              >
                <QrCode size={16} />
                <span>Đang ngồi • {currentTable.name}</span>
              </span>
            ) : (
              <button type="button" className="df-hero-btn-dark" onClick={onOpenQr}>
                <QrCode size={16} />
                <span>Quét mã QR tại bàn</span>
              </button>
            )}

            <button type="button" className="df-hero-btn-ghost" onClick={onOpenCallStaff}>
              <Bell size={15} />
              <span>Gọi nhân viên</span>
            </button>

            <button type="button" className="df-hero-btn-ghost" onClick={onOpenNearestBranch}>
              <MapPin size={15} />
              <span>Chọn chi nhánh</span>
            </button>

            <button
              type="button"
              className="df-hero-btn-ghost"
              onClick={() => setIsReviewsModalOpen(true)}
            >
              <Star size={15} fill="#f59e0b" color="#f59e0b" />
              <span>
                Đánh giá nhà hàng{reviews.length > 0 ? ` (${avgRating}★ • ${reviews.length})` : ''}
              </span>
            </button>
          </div>

          <div className="df-home-hero-highlights">
            <div className="df-hero-highlight-item">
              <div className="df-hero-highlight-title">Hương vị chuẩn Việt</div>
              <div className="df-hero-highlight-sub">Công thức gia truyền tinh tế</div>
            </div>
            <div className="df-hero-highlight-item">
              <div className="df-hero-highlight-title">Nguyên liệu tươi sạch</div>
              <div className="df-hero-highlight-sub">Tuyển chọn mới mỗi ngày</div>
            </div>
            <div className="df-hero-highlight-item">
              <div className="df-hero-highlight-title">Đặt món QR tại bàn</div>
              <div className="df-hero-highlight-sub">Theo dõi bếp theo thời gian thực</div>
            </div>
            <div className="df-hero-highlight-item">
              <div className="df-hero-highlight-title">Phục vụ nhanh gọn</div>
              <div className="df-hero-highlight-sub">Trọn vẹn hương vị nóng hổi</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Hành trình hương vị & văn hóa ẩm thực Việt Nam (3 tab tương tác) */}
      <section className="df-home-section">
        <div className="container">
          <div className="df-section-head">
            <span className="df-section-eyebrow">HÀNH TRÌNH HƯƠNG VỊ VIỆT</span>
            <h2 className="df-section-title">Tinh Hoa Ẩm Thực &amp; Văn Hóa Quây Quần</h2>
            <p className="df-section-desc">
              Mỗi món ăn tại DineFlow là một lát cắt văn hóa — từ nồi nước dùng nóng hổi đến mâm cơm mẹt tre đầm ấm.
            </p>
          </div>

          <div className="df-story-tabs" role="tablist" aria-label="Câu chuyện ẩm thực Việt">
            {CULINARY_STORIES.map(story => (
              <button
                key={story.id}
                type="button"
                role="tab"
                aria-selected={activeStoryId === story.id}
                className={`df-story-tab ${activeStoryId === story.id ? 'df-story-tab-active' : ''}`}
                onClick={() => setActiveStoryId(story.id)}
              >
                {story.tabLabel}
              </button>
            ))}
          </div>

          <article className="df-story-card">
            <div className="df-story-img-wrap">
              <img
                src={activeStory.image}
                alt={activeStory.title}
                className="df-story-img"
              />
            </div>

            <div className="df-story-body">
              <span className="df-story-badge">{activeStory.badge}</span>
              <h3 className="df-story-heading">{activeStory.title}</h3>
              <p className="df-story-text">{activeStory.description}</p>

              <div className="df-story-stats">
                <div>
                  <div className="df-story-stat-val">{activeStory.stat1Val}</div>
                  <div className="df-story-stat-label">{activeStory.stat1Label}</div>
                </div>
                <div>
                  <div className="df-story-stat-val">{activeStory.stat2Val}</div>
                  <div className="df-story-stat-label">{activeStory.stat2Label}</div>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ borderRadius: '999px', padding: '10px 22px' }}
                  onClick={onExploreMenu}
                >
                  <span>Xem thực đơn ngay</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* 3. Món ngon đặc sắc (Best Sellers từ thực đơn DineFlow) */}
      {signatureItems.length > 0 && (
        <section className="df-home-section df-home-section-alt">
          <div className="container">
            <div className="df-section-head">
              <span className="df-section-eyebrow">THỰC ĐƠN NỔI BẬT</span>
              <h2 className="df-section-title">Món Ngon Được Yêu Thích Nhất</h2>
              <p className="df-section-desc">
                Những hương vị đặc trưng làm nên dấu ấn DineFlow — bấm vào từng món để tùy chọn kích cỡ, topping và đặt ngay.
              </p>
            </div>

            <div className="df-sig-grid">
              {signatureItems.map(item => (
                <article key={item.id} className="df-sig-card">
                  <div className="df-sig-img-wrap">
                    <img src={item.image} alt={item.name} className="df-sig-img" />
                    {(item.isBestSeller || item.isNew) && (
                      <span className="df-sig-tag">
                        {item.isBestSeller ? '★ Best Seller' : '✦ Món mới'}
                      </span>
                    )}
                  </div>
                  <div className="df-sig-body">
                    <h3 className="df-sig-name">{item.name}</h3>
                    <p className="df-sig-desc">{item.description}</p>
                    <div className="df-sig-foot">
                      <span className="df-sig-price">{formatVND(item.price)}</span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ borderRadius: '999px', padding: '6px 13px' }}
                        onClick={() => onSelectItem(item)}
                      >
                        Chọn món
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div style={{ textAlign: 'center', marginTop: 26 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ borderRadius: '999px', padding: '10px 24px', fontWeight: 700 }}
                onClick={onExploreMenu}
              >
                <UtensilsCrossed size={15} />
                <span>Xem toàn bộ thực đơn ({menuItems.length} món)</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4. Văn hóa bếp Việt & Không gian nhà hàng (ảnh nón lá & bếp than hồng) */}
      <section className="df-home-section">
        <div className="container">
          <article className="df-story-card df-heritage-card">
            <div className="df-story-img-wrap" style={{ aspectRatio: '4 / 3' }}>
              <img
                src="/images/home/viet-heritage.jpg"
                alt="Văn hóa bếp Việt truyền thống tại DineFlow"
                className="df-story-img"
              />
            </div>

            <div className="df-story-body">
              <span className="df-story-badge">VĂN HÓA BẾP VIỆT • KHÔNG GIAN ẤM CÚNG</span>
              <h3 className="df-story-heading">
                Nơi lửa bếp truyền thống gặp gỡ trải nghiệm phục vụ hiện đại
              </h3>
              <p className="df-story-text">
                Từ chiếc nón lá mộc mạc, ánh lửa bếp than hồng nghi ngút khói đến không gian nhà hàng ấm cúng giữa lòng thành phố — DineFlow gìn giữ nét duyên ẩm thực Việt đồng thời ứng dụng gọi món QR nhanh gọn tại bàn.
              </p>

              <div className="df-story-stats">
                <div>
                  <div className="df-story-stat-val">{branches.length} Chi nhánh</div>
                  <div className="df-story-stat-label">Đang mở cửa tại TP. Hồ Chí Minh</div>
                </div>
                <div>
                  <div className="df-story-stat-val">{currentBranch.openHours}</div>
                  <div className="df-story-stat-label">Phục vụ xuyên suốt mỗi ngày</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ borderRadius: '999px', padding: '10px 20px' }}
                  onClick={onOpenNearestBranch}
                >
                  <MapPin size={15} />
                  <span>Tìm chi nhánh gần bạn</span>
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* 5. Ưu đãi & Mã giảm giá (chỉ hiển thị sau khi khách hàng đăng nhập thành viên) */}
      {activeVouchers.length > 0 && (
        <section className="df-home-section df-home-section-alt">
          <div className="container">
            <div className="df-section-head">
              <span className="df-section-eyebrow">ƯU ĐÃI DÀNH RIÊNG CHO THÀNH VIÊN</span>
              <h2 className="df-section-title">Mã Khuyến Mãi Đang Áp Dụng</h2>
              <p className="df-section-desc">
                {currentMember
                  ? 'Bấm "Lưu mã" để cất vào mục Mã ưu đãi trong giỏ thanh toán và chọn nhanh khi đặt món.'
                  : 'Đăng nhập hoặc đăng ký Thành viên DineFlow Club để mở khóa và lưu các mã voucher ưu đãi.'}
              </p>
            </div>

            {currentMember ? (
              <div className="df-voucher-grid">
                {activeVouchers.map(v => {
                  const cleanCode = v.code.toUpperCase();
                  const isUsed = isVoucherUsedByMember(cleanCode);
                  const isSaved = savedVoucherCodes.includes(cleanCode);
                  const isJustSaved = justSavedCode === v.code;
                  return (
                    <div
                      key={v.id}
                      className="df-voucher-card"
                      style={isUsed ? { opacity: 0.62 } : undefined}
                    >
                      <div>
                        <div className="df-voucher-top">
                          <span className="df-voucher-code">{v.code}</span>
                          <span className="df-voucher-value">
                            {v.discountType === 'percent' ? `Giảm ${v.discountValue}%` : `Giảm ${formatVND(v.discountValue)}`}
                          </span>
                        </div>
                        <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                          {v.description}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid #f2efe5', gap: 8 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                          Đơn tối thiểu {formatVND(v.minOrderValue)} • 1 lần/thành viên
                        </span>
                        {isUsed ? (
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              padding: '5px 11px',
                              borderRadius: '999px',
                              background: '#f1f5f9',
                              color: '#64748b',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            Đã sử dụng
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={`btn btn-sm ${isSaved ? 'btn-secondary' : 'btn-primary'}`}
                            style={{ borderRadius: '999px', padding: '5px 12px', whiteSpace: 'nowrap' }}
                            onClick={() => handleSaveVoucher(v.code)}
                          >
                            {isJustSaved ? <Check size={13} /> : isSaved ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
                            <span>{isJustSaved ? 'Đã lưu vào giỏ' : isSaved ? 'Đã lưu' : 'Lưu mã'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  maxWidth: 620,
                  margin: '0 auto',
                  padding: '22px 24px',
                  borderRadius: 18,
                  background: '#ffffff',
                  border: '1.5px dashed var(--primary)',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  boxShadow: '0 8px 24px rgba(83, 52, 22, 0.06)',
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 800, color: '#533416' }}>
                  🎟️ Hiện có {activeVouchers.length} mã voucher đang chờ bạn mở khóa
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  Đăng nhập tài khoản thành viên (Email hoặc Google) để xem chi tiết, lưu mã ưu đãi và chọn áp dụng nhanh ngay trong giỏ thanh toán.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ borderRadius: '999px', padding: '9px 20px' }}
                  onClick={() => openLogin('customer')}
                >
                  <UserPlus size={15} />
                  <span>Đăng nhập / Đăng ký để xem Voucher</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. Banner DineFlow Club (tông xanh sage đậm đồng bộ màu sắc DineFlow) */}
      <section className="df-club-banner">
        <div className="df-club-inner">
          <span className="df-home-hero-pill" style={{ marginBottom: 4 }}>
            <Sparkles size={12} /> DINEFLOW CLUB
          </span>
          <h2 className="df-club-title">Tích Điểm Thưởng — Nhận Đặc Quyền Hội Viên</h2>
          <p className="df-club-desc">
            Đăng ký hội viên miễn phí để tích điểm trên mỗi bữa ăn, thăng hạng thẻ Bạc – Vàng – Kim Cương và nhận ưu đãi sinh nhật hấp dẫn.
          </p>
          <div className="df-club-actions">
            <button type="button" className="df-hero-btn-primary" onClick={onOpenMember}>
              <Award size={16} />
              <span>Tham gia DineFlow Club</span>
            </button>
            <button type="button" className="df-hero-btn-ghost" onClick={onOpenQr}>
              <QrCode size={15} />
              <span>Quét mã QR tại bàn</span>
            </button>
          </div>
        </div>
      </section>

      {/* 7. Footer DineFlow */}
      <footer className="df-home-footer">
        <div className="container">
          <div className="df-footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <DineFlowLogo size={36} rounded="rounded" />
                <span style={{ fontSize: 18, fontWeight: 800, color: '#533416' }}>
                  Dine<span style={{ color: 'var(--primary)' }}>Flow</span>
                </span>
              </div>
              <p style={{ margin: 0, lineHeight: 1.65 }}>
                Hệ thống nhà hàng ẩm thực Việt hiện đại — kết nối tinh hoa hương vị truyền thống với trải nghiệm đặt món QR thông minh tại bàn.
              </p>
            </div>

            <div>
              <h4 className="df-footer-heading">Điều hướng nhanh</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <button type="button" onClick={onExploreMenu} style={{ textAlign: 'left', color: 'var(--text-muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                  Thực đơn món Việt
                </button>
                <button type="button" onClick={onOpenQr} style={{ textAlign: 'left', color: 'var(--text-muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                  Quét mã QR tại bàn
                </button>
                <button type="button" onClick={onOpenNearestBranch} style={{ textAlign: 'left', color: 'var(--text-muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                  Tìm chi nhánh gần nhất
                </button>
                <button type="button" onClick={onOpenMember} style={{ textAlign: 'left', color: 'var(--text-muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                  Hội viên DineFlow Club
                </button>
              </div>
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
            <span>© {new Date().getFullYear()} DineFlow — Tinh hoa ẩm thực Việt Nam.</span>
            <span>Đặt món QR thông minh • Phục vụ tận tâm</span>
          </div>
        </div>
      </footer>

      {/* Modal Đánh Giá Nhà Hàng cho khách hàng đọc & viết đánh giá sau thanh toán */}
      {isReviewsModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restaurant-reviews-title"
          onClick={() => setIsReviewsModalOpen(false)}
        >
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '540px',
              width: 'calc(100vw - 24px)',
              maxHeight: '88dvh',
              borderRadius: '20px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              background: '#ffffff',
            }}
          >
            <div
              className="modal-header"
              style={{
                background: '#fdfbf4',
                borderBottom: '1px solid #ece6d8',
                padding: '16px 20px',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '11px',
                    background: 'rgba(219, 149, 88, 0.16)',
                    color: '#b46a2c',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MessageSquareHeart size={19} />
                </span>
                <div>
                  <h3 id="restaurant-reviews-title" style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#3d2c1e' }}>
                    Đánh Giá Nhà Hàng DineFlow
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#6b6356' }}>
                    Cảm nhận thực tế từ thực khách đã dùng bữa
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng cửa sổ đánh giá nhà hàng"
                onClick={() => setIsReviewsModalOpen(false)}
                style={{ padding: '6px', color: '#8f887a' }}
              >
                <X size={19} />
              </button>
            </div>

            <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Tổng hợp điểm số */}
              <div
                style={{
                  background: '#FCF9EA',
                  border: '1px solid #e6dec8',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 900, color: '#b46a2c', lineHeight: 1 }}>
                    {avgRating}
                  </div>
                  <div>
                    <div style={{ display: 'flex', gap: '2px', marginBottom: '3px' }}>
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star key={s} size={15} fill={s <= Math.round(Number(avgRating)) ? '#f59e0b' : 'none'} color="#f59e0b" />
                      ))}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#6b6356', fontWeight: 600 }}>
                      {reviews.length} lượt đánh giá • Món ăn {avgFoodRating}★ • Phục vụ {avgServiceRating}★
                    </div>
                  </div>
                </div>

                {canWriteReview && onOpenWriteReview && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ borderRadius: '999px', padding: '8px 14px' }}
                    onClick={() => {
                      setIsReviewsModalOpen(false);
                      onOpenWriteReview();
                    }}
                  >
                    <Star size={14} fill="#ffffff" />
                    <span>Viết đánh giá của bạn</span>
                  </button>
                )}
              </div>

              {/* Danh sách nhận xét */}
              {reviews.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 14px', color: '#6b6356', fontSize: '0.86rem' }}>
                  Chưa có đánh giá nào. Hãy dùng bữa và để lại cảm nhận đầu tiên cho DineFlow sau khi thanh toán nhé!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {reviews.map(review => (
                    <div
                      key={review.id}
                      style={{
                        border: '1px solid #ece6d8',
                        borderRadius: '14px',
                        padding: '13px 15px',
                        background: '#ffffff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#3d2c1e' }}>
                            {review.customerName || 'Khách tại bàn'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#8f887a' }}>
                            {review.tableName} • {formatDateTime(review.createdAt)}
                          </div>
                        </div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                          {[1, 2, 3, 4, 5].map(s => (
                            <Star
                              key={s}
                              size={14}
                              fill={s <= review.overallRating ? '#f59e0b' : 'none'}
                              color={s <= review.overallRating ? '#f59e0b' : '#cbd5e1'}
                            />
                          ))}
                        </div>
                      </div>
                      <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: '#4a3d31', lineHeight: 1.5 }}>
                        {review.comment}
                      </p>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.73rem', color: '#6b6356', fontWeight: 600 }}>
                        <span>🍲 Món ăn: {review.foodRating}/5★</span>
                        <span>🛎️ Phục vụ: {review.serviceRating}/5★</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
