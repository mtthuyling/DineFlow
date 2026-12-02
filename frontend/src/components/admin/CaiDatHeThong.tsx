import React, { useState } from 'react';
import {
  Building2, Check, Sparkles, Store, TicketPercent,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { QuanLyChiNhanh } from './QuanLyChiNhanh';
import { QuanLyVoucher } from './QuanLyVoucher';
import './CaiDatHeThong.css';

interface SystemSettings {
  brandName: string;
  slogan: string;
  hotline: string;
  email: string;
  open24h: boolean;
  openTime: string;
  closeTime: string;
  brandColor: string;
  standardFee: string;
  freeThreshold: string;
  logoUrl: string;
  hqAddress: string;
  servicePolicy: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  aiEnabled: boolean;
  aiName: string;
  aiTone: 'friendly' | 'professional' | 'traditional';
  aiGreeting: string;
  aiSuggestCombo: boolean;
}

const STORAGE_KEY = 'dineflow_system_settings_v1';

const DEFAULT_SETTINGS: SystemSettings = {
  brandName: 'DineFlow',
  slogan: 'Hồn Việt trong từng món ngon. Đưa ẩm thực Việt vươn tầm.',
  hotline: '028 3822 9999',
  email: 'contact@dineflow.vn',
  open24h: false,
  openTime: '07:00',
  closeTime: '23:00',
  brandColor: '#DB9558',
  standardFee: '15000',
  freeThreshold: '150000',
  logoUrl: '',
  hqAddress: '88 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
  servicePolicy: 'Phục vụ tại bàn nhanh gọn qua mã QR, đảm bảo chuẩn nhiệt độ và tươi mới nguyên bản.',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  aiEnabled: true,
  aiName: 'Trợ lý Ẩm thực AI DineFlow',
  aiTone: 'friendly',
  aiGreeting: 'Xin chào quý khách! Mình có thể gợi ý món Việt hợp khẩu vị, combo tiết kiệm hoặc áp mã ưu đãi cho bàn của bạn.',
  aiSuggestCombo: true,
};

function loadSettings(): SystemSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

type SettingsSubTab = 'brand' | 'branches' | 'vouchers' | 'ai';

export const CaiDatHeThong: React.FC = () => {
  const { branches, vouchers } = useRestaurant();
  const [subTab, setSubTab] = useState<SettingsSubTab>('brand');
  const [form, setForm] = useState<SystemSettings>(loadSettings);
  const [savedNotice, setSavedNotice] = useState('');

  const updateField = <K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
    setSavedNotice('Đã lưu cấu hình hệ thống DineFlow thành công!');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <section className="sys-page">
      {/* 4 Tab pills trên cùng giống mẫu OTTO, giữ màu sắc DineFlow */}
      <div className="sys-tabs" role="tablist" aria-label="Cài đặt hệ thống">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'brand'}
          className={`sys-tab-pill ${subTab === 'brand' ? 'sys-tab-pill-active' : ''}`}
          onClick={() => setSubTab('brand')}
        >
          <Store size={15} />
          <span>Thương Hiệu &amp; Cửa Hàng</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'branches'}
          className={`sys-tab-pill ${subTab === 'branches' ? 'sys-tab-pill-active' : ''}`}
          onClick={() => setSubTab('branches')}
        >
          <Building2 size={15} />
          <span>Chi nhánh ({branches.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'vouchers'}
          className={`sys-tab-pill ${subTab === 'vouchers' ? 'sys-tab-pill-active' : ''}`}
          onClick={() => setSubTab('vouchers')}
        >
          <TicketPercent size={15} />
          <span>Khuyến mãi ({vouchers.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'ai'}
          className={`sys-tab-pill ${subTab === 'ai' ? 'sys-tab-pill-active' : ''}`}
          onClick={() => setSubTab('ai')}
        >
          <Sparkles size={15} />
          <span>AI Tư Vấn Khách Hàng</span>
        </button>
      </div>

      {savedNotice && (
        <div className="sys-notice" role="status">
          <Check size={16} />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Tab 1: Thông Tin Thương Hiệu & Cửa Hàng */}
      {subTab === 'brand' && (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <header className="sys-header">
            <div className="sys-header-left">
              <div className="sys-title-row">
                <Store size={20} color="var(--primary)" />
                <h2 className="sys-title">Thông Tin Thương Hiệu &amp; Cửa Hàng</h2>
              </div>
              <p className="sys-subtitle">
                Cấu hình thông tin nhận diện hiển thị trên toàn hệ thống website, thực đơn và hóa đơn bán hàng
              </p>
            </div>
            <button type="submit" className="sys-btn-save">
              <Check size={16} />
              <span>Lưu thay đổi</span>
            </button>
          </header>

          <div className="sys-card">
            <div className="sys-card-head">
              <span className="sys-card-icon">
                <Store size={19} />
              </span>
              <div>
                <h3 className="sys-card-title">Nhận Diện Thương Hiệu Cửa Hàng</h3>
                <p className="sys-card-sub">Thông tin gốc được dùng trên website &amp; hóa đơn thanh toán</p>
              </div>
            </div>

            <div className="sys-grid-2">
              {/* Cột trái */}
              <div className="sys-col">
                <label className="sys-field">
                  <span className="sys-label">
                    Tên thương hiệu cửa hàng <span className="sys-label-req">*</span>
                  </span>
                  <input
                    className="sys-input"
                    required
                    value={form.brandName}
                    onChange={e => updateField('brandName', e.target.value)}
                  />
                  <span className="sys-hint">Tên hiển thị tại tiêu đề website, chân trang và trên hóa đơn thanh toán</span>
                </label>

                <label className="sys-field">
                  <span className="sys-label">Khẩu hiệu / Slogan thương hiệu</span>
                  <input
                    className="sys-input"
                    value={form.slogan}
                    onChange={e => updateField('slogan', e.target.value)}
                  />
                </label>

                <div className="sys-sub-grid">
                  <label className="sys-field">
                    <span className="sys-label">Hotline liên hệ / CSKH</span>
                    <input
                      className="sys-input"
                      value={form.hotline}
                      onChange={e => updateField('hotline', e.target.value)}
                    />
                  </label>
                  <label className="sys-field">
                    <span className="sys-label">Email cửa hàng</span>
                    <input
                      type="email"
                      className="sys-input"
                      value={form.email}
                      onChange={e => updateField('email', e.target.value)}
                    />
                  </label>
                </div>

                <div className="sys-sub-grid">
                  <div className="sys-field">
                    <div className="sys-hours-head">
                      <span className="sys-label">Khung giờ hoạt động chung</span>
                      <label className="sys-check-pill">
                        <input
                          type="checkbox"
                          checked={form.open24h}
                          onChange={e => updateField('open24h', e.target.checked)}
                        />
                        <span>24/24</span>
                      </label>
                    </div>
                    <div className="sys-sub-grid" style={{ gap: 8 }}>
                      <input
                        type="time"
                        className="sys-input"
                        disabled={form.open24h}
                        value={form.openTime}
                        onChange={e => updateField('openTime', e.target.value)}
                      />
                      <input
                        type="time"
                        className="sys-input"
                        disabled={form.open24h}
                        value={form.closeTime}
                        onChange={e => updateField('closeTime', e.target.value)}
                      />
                    </div>
                    <span className="sys-hint">
                      Hiển thị thực tế: {form.open24h ? 'Mở cửa 24/24 hàng ngày' : `${form.openTime} - ${form.closeTime} hàng ngày`}
                    </span>
                  </div>

                  <label className="sys-field">
                    <span className="sys-label">Mã màu nhận diện thương hiệu</span>
                    <div className="sys-color-row">
                      <input
                        type="color"
                        className="sys-color-swatch"
                        value={form.brandColor}
                        onChange={e => updateField('brandColor', e.target.value)}
                      />
                      <input
                        className="sys-input"
                        value={form.brandColor}
                        onChange={e => updateField('brandColor', e.target.value)}
                      />
                    </div>
                  </label>
                </div>
              </div>

              {/* Cột phải */}
              <div className="sys-col">
                <div className="sys-sub-grid">
                  <label className="sys-field">
                    <span className="sys-label">Phí giao hàng chuẩn (VNĐ)</span>
                    <input
                      type="number"
                      min={0}
                      className="sys-input"
                      value={form.standardFee}
                      onChange={e => updateField('standardFee', e.target.value)}
                    />
                    <span className="sys-hint">Cước phí giao hàng cố định cho mỗi đơn hàng</span>
                  </label>
                  <label className="sys-field">
                    <span className="sys-label">Mức đơn Freeship (VNĐ)</span>
                    <input
                      type="number"
                      min={0}
                      className="sys-input"
                      value={form.freeThreshold}
                      onChange={e => updateField('freeThreshold', e.target.value)}
                    />
                    <span className="sys-hint">Đơn từ mức này trở lên sẽ được miễn phí (0 = tắt)</span>
                  </label>
                </div>

                <label className="sys-field">
                  <span className="sys-label">Logo URL (Tùy chọn)</span>
                  <input
                    className="sys-input"
                    placeholder="https://... hoặc /logo.png"
                    value={form.logoUrl}
                    onChange={e => updateField('logoUrl', e.target.value)}
                  />
                </label>

                <label className="sys-field">
                  <span className="sys-label">Địa chỉ trụ sở / Cửa hàng chính</span>
                  <input
                    className="sys-input"
                    value={form.hqAddress}
                    onChange={e => updateField('hqAddress', e.target.value)}
                  />
                </label>

                <label className="sys-field">
                  <span className="sys-label">Chính sách phục vụ &amp; giao hàng</span>
                  <textarea
                    rows={2}
                    className="sys-textarea"
                    value={form.servicePolicy}
                    onChange={e => updateField('servicePolicy', e.target.value)}
                  />
                </label>

                <div className="sys-divider-title">Đường dẫn Mạng xã hội &amp; Kênh truyền thông</div>

                <label className="sys-field">
                  <span className="sys-hint">Fanpage Facebook</span>
                  <input
                    className="sys-input"
                    value={form.facebookUrl}
                    onChange={e => updateField('facebookUrl', e.target.value)}
                  />
                </label>

                <div className="sys-sub-grid">
                  <label className="sys-field">
                    <span className="sys-hint">Instagram</span>
                    <input
                      className="sys-input"
                      value={form.instagramUrl}
                      onChange={e => updateField('instagramUrl', e.target.value)}
                    />
                  </label>
                  <label className="sys-field">
                    <span className="sys-hint">Kênh YouTube / TikTok</span>
                    <input
                      className="sys-input"
                      value={form.youtubeUrl}
                      onChange={e => updateField('youtubeUrl', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: Quản lý Chi nhánh */}
      {subTab === 'branches' && <QuanLyChiNhanh />}

      {/* Tab 3: Quản lý Khuyến mãi */}
      {subTab === 'vouchers' && <QuanLyVoucher />}

      {/* Tab 4: AI Tư Vấn Khách Hàng */}
      {subTab === 'ai' && (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <header className="sys-header">
            <div className="sys-header-left">
              <div className="sys-title-row">
                <Sparkles size={20} color="var(--primary)" />
                <h2 className="sys-title">Cấu Hình Trợ Lý AI Tư Vấn Khách Hàng</h2>
              </div>
              <p className="sys-subtitle">
                Tùy chỉnh trợ lý ẩm thực ảo hỗ trợ gợi ý món ăn, giải đáp thành phần và mã khuyến mãi cho thực khách
              </p>
            </div>
            <button type="submit" className="sys-btn-save">
              <Check size={16} />
              <span>Lưu cấu hình AI</span>
            </button>
          </header>

          <div className="sys-card">
            <label className="sys-switch-row">
              <div className="sys-switch-label">
                <strong>Hiển thị Trợ lý AI trên giao diện khách hàng</strong>
                <span>Bật nút logo Trợ lý ảo ở góc dưới bên phải để hỗ trợ thực khách 24/7</span>
              </div>
              <input
                type="checkbox"
                style={{ width: 20, height: 20, accentColor: 'var(--primary)' }}
                checked={form.aiEnabled}
                onChange={e => updateField('aiEnabled', e.target.checked)}
              />
            </label>

            <div className="sys-grid-2">
              <label className="sys-field">
                <span className="sys-label">Tên hiển thị của Trợ lý AI</span>
                <input
                  className="sys-input"
                  value={form.aiName}
                  onChange={e => updateField('aiName', e.target.value)}
                />
              </label>

              <label className="sys-field">
                <span className="sys-label">Phong cách giao tiếp</span>
                <select
                  className="sys-select"
                  value={form.aiTone}
                  onChange={e => updateField('aiTone', e.target.value as SystemSettings['aiTone'])}
                >
                  <option value="friendly">Thân thiện &amp; gần gũi</option>
                  <option value="professional">Chuyên nghiệp &amp; súc tích</option>
                  <option value="traditional">Ấm áp bản sắc Việt</option>
                </select>
              </label>
            </div>

            <label className="sys-field">
              <span className="sys-label">Lời chào mặc định khi khách mở khung chat</span>
              <textarea
                rows={3}
                className="sys-textarea"
                value={form.aiGreeting}
                onChange={e => updateField('aiGreeting', e.target.value)}
              />
            </label>

            <label className="sys-switch-row">
              <div className="sys-switch-label">
                <strong>Tự động gợi ý Combo &amp; Mã Voucher ưu đãi</strong>
                <span>Khi khách hỏi về giá hoặc đi theo nhóm, AI chủ động đề xuất mã giảm giá đang hoạt động</span>
              </div>
              <input
                type="checkbox"
                style={{ width: 20, height: 20, accentColor: 'var(--primary)' }}
                checked={form.aiSuggestCombo}
                onChange={e => updateField('aiSuggestCombo', e.target.checked)}
              />
            </label>
          </div>
        </form>
      )}
    </section>
  );
};
