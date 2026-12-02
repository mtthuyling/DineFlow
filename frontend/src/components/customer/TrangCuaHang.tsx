import React from 'react';
import {
  Clock, Flame, Heart, MapPin, Navigation, Phone, ShieldCheck, Store,
} from 'lucide-react';
import type { Branch } from '../../types';
import { DineFlowLogo } from '../common/DineFlowLogo';
import './TrangCuaHang.css';

interface TrangCuaHangProps {
  branches: Branch[];
  activeBranchId: string;
  onSelectBranch: (branchId: string) => void;
  onOpenNearestBranch: () => void;
}

function googleMapsUrl(branch: Branch): string {
  if (typeof branch.latitude === 'number' && typeof branch.longitude === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${branch.latitude},${branch.longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.address)}`;
}

export const TrangCuaHang: React.FC<TrangCuaHangProps> = ({
  branches,
  activeBranchId,
  onSelectBranch,
  onOpenNearestBranch,
}) => {
  return (
    <div className="df-store-page">
      <div className="container">
        {/* 1. Câu chuyện thương hiệu chuẩn mẫu OTTO, chủ đề ẩm thực Việt */}
        <section className="df-store-hero">
          <span className="df-store-pill">
            <Store size={14} />
            Câu chuyện thương hiệu
          </span>
          <h1 className="df-store-title">Đam Mê Tinh Hoa Ẩm Thực Việt</h1>
          <p className="df-store-desc">
            DineFlow được khởi nguồn từ tình yêu với mâm cơm Việt truyền thống, nồi nước dùng ninh xương chậm 24 giờ và nguyên liệu tươi sạch ba miền. Chúng tôi tin rằng mỗi bữa ăn không chỉ là thưởng thức, mà là sự gắn kết yêu thương và năng lượng tích cực mỗi ngày.
          </p>
        </section>

        {/* 2. 3 Giá trị cốt lõi */}
        <section className="df-store-values" aria-label="Giá trị cốt lõi DineFlow">
          <article className="df-store-value-card">
            <span className="df-store-value-icon">
              <ShieldCheck size={20} />
            </span>
            <h2 className="df-store-value-title">Nguồn Gốc Nguyên Bản</h2>
            <p className="df-store-value-text">
              Nguyên liệu tươi sạch tuyển chọn kỹ lưỡng mỗi sáng từ các vùng nông sản Việt, cam kết an toàn vệ sinh thực phẩm và không sử dụng hương liệu độc hại.
            </p>
          </article>

          <article className="df-store-value-card">
            <span className="df-store-value-icon">
              <Flame size={20} />
            </span>
            <h2 className="df-store-value-title">Công Thức Độc Bản</h2>
            <p className="df-store-value-text">
              Đội ngũ đầu bếp giàu kinh nghiệm gìn giữ hương vị tròn đầy, thanh ngọt tự nhiên — hòa quyện tinh hoa ẩm thực Bắc, Trung, Nam trong từng món ăn.
            </p>
          </article>

          <article className="df-store-value-card">
            <span className="df-store-value-icon">
              <Heart size={20} />
            </span>
            <h2 className="df-store-value-title">Phục Vụ Tận Tâm</h2>
            <p className="df-store-value-text">
              Luôn lắng nghe và chăm chút từng trải nghiệm của thực khách từ không gian ấm cúng cho tới tốc độ gọi món QR và phục vụ nóng hổi tại bàn.
            </p>
          </article>
        </section>

        {/* 3. Danh Sách Chi Nhánh Phục Vụ */}
        <section aria-label="Danh sách chi nhánh DineFlow">
          <div className="df-store-branches-head">
            <h2 className="df-store-branches-title">Danh Sách Chi Nhánh Phục Vụ</h2>
            <p className="df-store-branches-sub">
              Ghé thăm các cơ sở của DineFlow để tận hưởng không gian ấm cúng và món Việt chuẩn vị
            </p>
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ borderRadius: '999px', padding: '8px 16px' }}
                onClick={onOpenNearestBranch}
              >
                <Navigation size={14} />
                <span>Tìm chi nhánh gần vị trí của bạn</span>
              </button>
            </div>
          </div>

          <div className="df-store-branch-grid">
            {branches.map(branch => {
              const isOpen = branch.status === 'open';
              const isCurrent = branch.id === activeBranchId;
              return (
                <article
                  key={branch.id}
                  className={`df-store-branch-card ${isCurrent ? 'df-store-branch-card-active' : ''}`}
                >
                  <div>
                    <h3 className="df-store-branch-name">{branch.name}</h3>
                    <div className="df-store-branch-info">
                      <div className="df-store-branch-line">
                        <MapPin size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{branch.address}</span>
                      </div>
                      <div className="df-store-branch-line">
                        <Phone size={14} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>Hotline: {branch.phone}</span>
                      </div>
                      <div className="df-store-branch-line">
                        <Clock size={14} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>Giờ hoạt động: {branch.openHours} hàng ngày</span>
                      </div>
                    </div>
                  </div>

                  <div className="df-store-branch-foot">
                    <span className={`df-store-status ${!isOpen ? 'df-store-status-closed' : ''}`}>
                      <span className="df-store-status-dot" />
                      {isOpen ? 'Đang mở cửa' : 'Tạm đóng'}
                    </span>

                    <div className="df-store-branch-actions">
                      <button
                        type="button"
                        className="df-store-map-btn"
                        style={
                          isCurrent
                            ? { background: 'var(--primary)', borderColor: 'var(--primary)', color: '#ffffff' }
                            : undefined
                        }
                        onClick={() => onSelectBranch(branch.id)}
                      >
                        {isCurrent ? 'Đang chọn' : 'Xem thực đơn'}
                      </button>
                      <a
                        href={googleMapsUrl(branch)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="df-store-map-btn"
                      >
                        <MapPin size={13} color="var(--primary)" />
                        <span>Chỉ đường</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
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
              <h4 className="df-footer-heading">Liên hệ &amp; Chăm sóc khách hàng</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span>Hotline: <strong style={{ color: 'var(--text-main)' }}>028 3822 9999</strong></span>
                <span>Email: contact@dineflow.vn</span>
                <span>100% nguyên liệu tươi sạch chuẩn vệ sinh ATTP</span>
              </div>
            </div>
          </div>
          <div className="df-footer-bottom">
            <span>© {new Date().getFullYear()} DineFlow — Ẩm thực Việt Nam.</span>
            <span>Không gian ấm cúng • Phục vụ tận tâm</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
