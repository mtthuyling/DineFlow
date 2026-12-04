import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award, Coins, CreditCard, Lock, Mail, Pencil, Phone, RefreshCw,
  Search, Star, Trash2, TrendingUp, Unlock, Users, X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { initialCustomers } from '../../data/duLieuKhoiTao';
import { useRestaurant } from '../../context/RestaurantContext';
import { firebaseDb } from '../../lib/firebase';
import { formatDateTime, formatVND } from '../../utils/dinhDang';
import type { CustomerMember } from '../../types';
import './QuanLyKhachHang.css';

interface ManagedCustomer extends CustomerMember {
  cardCode: string;
  status: 'active' | 'locked';
  baseSpend: number;
  authProvider?: 'email' | 'google';
  source?: 'firebase' | 'local' | 'seed';
  createdAt?: number;
}

const STORAGE_KEY = 'dineflow_crm_customers_v1';

const TIER_META: Record<
  CustomerMember['tier'],
  { label: string; rate: string; badgeClass: string }
> = {
  Bronze: { label: 'Hội viên Đồng (Bronze)', rate: '1.0x (3%)', badgeClass: 'crm-tier-bronze' },
  Silver: { label: 'Hội viên Bạc (Silver)', rate: '1.2x (5%)', badgeClass: 'crm-tier-silver' },
  Gold: { label: 'Hội viên Vàng (Gold)', rate: '1.5x (8%)', badgeClass: 'crm-tier-gold' },
  Diamond: { label: 'Hội viên Kim Cương (Diamond)', rate: '2.0x (12%)', badgeClass: 'crm-tier-diamond' },
};

function computeTier(points: number): CustomerMember['tier'] {
  if (points >= 1000) return 'Diamond';
  if (points >= 300) return 'Gold';
  if (points >= 100) return 'Silver';
  return 'Bronze';
}

function generateCardCode(id: string, index: number): string {
  const digits = String(259300 + index * 137 + id.charCodeAt(id.length - 1)).slice(0, 6);
  return `DINE-${digits}`;
}

function seedCustomers(): ManagedCustomer[] {
  return initialCustomers.map((c, idx) => ({
    ...c,
    cardCode: generateCardCode(c.id, idx),
    status: 'active',
    baseSpend: c.points * 10000,
    source: 'seed',
  }));
}

function deduplicateCustomers(list: ManagedCustomer[]): ManagedCustomer[] {
  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();
  const result: ManagedCustomer[] = [];
  for (const item of list) {
    const cleanEmail = (item.email || '').trim().toLowerCase();
    if (seenIds.has(item.id)) continue;
    if (cleanEmail && seenEmails.has(cleanEmail)) continue;
    seenIds.add(item.id);
    if (cleanEmail) seenEmails.add(cleanEmail);
    result.push(item);
  }
  return result;
}

function loadStoredCustomers(): ManagedCustomer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedCustomers();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return deduplicateCustomers(parsed);
  } catch {
    // Fallback về danh sách mẫu
  }
  return seedCustomers();
}

export const QuanLyKhachHang: React.FC = () => {
  const { reviews, orders } = useRestaurant();
  const [customers, setCustomers] = useState<ManagedCustomer[]>(loadStoredCustomers);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | CustomerMember['tier']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [refreshTick, setRefreshTick] = useState(0);

  // Modal chỉnh điểm
  const [adjusting, setAdjusting] = useState<ManagedCustomer | null>(null);
  const [pointDelta, setPointDelta] = useState('50');
  const [adjustMode, setAdjustMode] = useState<'add' | 'sub'>('add');
  const adjustDialog = useRef<HTMLDialogElement>(null);

  // Modal chỉnh sửa thông tin tài khoản khách hàng
  const [editing, setEditing] = useState<ManagedCustomer | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPoints, setEditPoints] = useState('0');
  const [editStatus, setEditStatus] = useState<'active' | 'locked'>('active');
  const [syncError, setSyncError] = useState<string | null>(null);
  const editDialog = useRef<HTMLDialogElement>(null);

  // Đồng bộ realtime danh sách khách hàng đăng ký qua Email / Google từ Firestore collection `users` (role == 'customer')
  useEffect(() => {
    if (!firebaseDb) return;
    const customersQuery = query(collection(firebaseDb, 'users'), where('role', '==', 'customer'));
    const unsubscribe = onSnapshot(
      customersQuery,
      snapshot => {
        setSyncError(null);
        const cloudCustomers: ManagedCustomer[] = snapshot.docs.map((docSnap, idx) => {
          const data = docSnap.data() as Record<string, unknown>;
          const points = typeof data.points === 'number' && !Number.isNaN(data.points) ? Math.max(0, Math.floor(data.points)) : 0;
          const tierVal = data.tier;
          const tier: CustomerMember['tier'] =
            tierVal === 'Bronze' || tierVal === 'Silver' || tierVal === 'Gold' || tierVal === 'Diamond'
              ? tierVal
              : computeTier(points);
          const status: 'active' | 'locked' = data.status === 'locked' ? 'locked' : 'active';
          const authProvider = data.authProvider === 'google' || data.authProvider === 'email' ? data.authProvider : undefined;
          return {
            id: docSnap.id,
            name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Khách hàng',
            email: typeof data.email === 'string' ? data.email.trim() : '',
            phone: typeof data.phone === 'string' ? data.phone.trim() : '',
            points,
            tier,
            favoriteItemIds: [],
            cardCode: generateCardCode(docSnap.id, idx),
            status,
            baseSpend: 0,
            authProvider,
            source: 'firebase',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          };
        });

        setCustomers(prev => {
          const sortedCloud = deduplicateCustomers(
            [...cloudCustomers].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
          );
          // Khi đã có dữ liệu khách hàng thật trên Firebase -> hiển thị trực tiếp danh sách Firebase (không trộn khách mẫu tránh trùng lặp)
          if (sortedCloud.length > 0) {
            return sortedCloud;
          }
          // Nếu Firestore chưa có khách hàng nào thì giữ bản cục bộ đã khử trùng theo id và email
          const seedIds = new Set(initialCustomers.map(c => c.id));
          const normalizedPrev = prev.map(c => (seedIds.has(c.id) ? { ...c, source: 'seed' as const } : c));
          return deduplicateCustomers(normalizedPrev);
        });
      },
      err => {
        console.warn('[QuanLyKhachHang] Firestore users sync error:', err);
        setSyncError('Chưa thể đồng bộ khách hàng từ Firebase (hãy kiểm tra Firestore Rules đã Publish).');
      },
    );
    return () => unsubscribe();
  }, [refreshTick]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customers));
    } catch {
      // Bỏ qua nếu storage đầy
    }
  }, [customers]);

  useEffect(() => {
    if (adjusting) adjustDialog.current?.showModal();
  }, [adjusting]);

  useEffect(() => {
    if (editing) editDialog.current?.showModal();
  }, [editing]);

  // Tính tổng chi tiêu thực tế từ đơn đã thanh toán kết hợp chi tiêu tích lũy
  const spendByCustomer = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.paymentStatus !== 'paid') continue;
      if (o.customerId) {
        map.set(o.customerId, (map.get(o.customerId) ?? 0) + o.total);
      } else if (o.customerName) {
        const key = o.customerName.trim().toLocaleLowerCase();
        map.set(`name:${key}`, (map.get(`name:${key}`) ?? 0) + o.total);
      }
    }
    return map;
  }, [orders, refreshTick]);

  const enrichedCustomers = useMemo(() => {
    return customers.map(c => {
      const orderSpend =
        (spendByCustomer.get(c.id) ?? 0) +
        (spendByCustomer.get(`name:${c.name.trim().toLocaleLowerCase()}`) ?? 0);
      return {
        ...c,
        totalSpend: c.baseSpend + orderSpend,
      };
    });
  }, [customers, spendByCustomer]);

  // KPI tổng quan
  const kpi = useMemo(() => {
    const total = enrichedCustomers.length;
    const vipCount = enrichedCustomers.filter(c => c.tier === 'Gold' || c.tier === 'Diamond').length;
    const totalPoints = enrichedCustomers.reduce((sum, c) => sum + c.points, 0);
    const totalRevenue = enrichedCustomers.reduce((sum, c) => sum + c.totalSpend, 0);
    return { total, vipCount, totalPoints, totalRevenue };
  }, [enrichedCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return enrichedCustomers.filter(c => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.phone} ${c.email ?? ''} ${c.cardCode}`
        .toLocaleLowerCase()
        .includes(q);
    });
  }, [enrichedCustomers, search, tierFilter, statusFilter]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return '4.9';
    const avg = reviews.reduce((s, r) => s + r.overallRating, 0) / reviews.length;
    return avg.toFixed(1);
  }, [reviews]);

  const handleApplyPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    const delta = Math.max(0, Math.floor(Number(pointDelta) || 0));
    if (delta === 0) return;

    const nextPoints = adjustMode === 'add' ? adjusting.points + delta : Math.max(0, adjusting.points - delta);
    const nextTier = computeTier(nextPoints);

    setCustomers(prev =>
      prev.map(c => (c.id === adjusting.id ? { ...c, points: nextPoints, tier: nextTier } : c)),
    );
    if (firebaseDb && adjusting.source === 'firebase') {
      updateDoc(doc(firebaseDb, 'users', adjusting.id), {
        points: nextPoints,
        tier: nextTier,
        updatedAt: Date.now(),
      }).catch(err => console.warn('[QuanLyKhachHang] update points failed:', err));
    }
    adjustDialog.current?.close();
    setAdjusting(null);
  };

  const openEditModal = (c: ManagedCustomer) => {
    setEditing(c);
    setEditName(c.name);
    setEditPhone(c.phone || '');
    setEditEmail(c.email || '');
    setEditPoints(String(c.points));
    setEditStatus(c.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanName = editName.trim().slice(0, 80);
    if (cleanName.length < 2) return;
    const cleanPhone = editPhone.trim().slice(0, 30);
    const cleanEmail = editEmail.trim().toLowerCase().slice(0, 160);
    const nextPoints = Math.max(0, Math.min(10000000, Math.floor(Number(editPoints) || 0)));
    const nextTier = computeTier(nextPoints);

    setCustomers(prev =>
      prev.map(c =>
        c.id === editing.id
          ? {
              ...c,
              name: cleanName,
              phone: cleanPhone,
              email: cleanEmail,
              points: nextPoints,
              tier: nextTier,
              status: editStatus,
            }
          : c,
      ),
    );
    if (firebaseDb && editing.source === 'firebase') {
      updateDoc(doc(firebaseDb, 'users', editing.id), {
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        points: nextPoints,
        tier: nextTier,
        status: editStatus,
        updatedAt: Date.now(),
      }).catch(err => console.warn('[QuanLyKhachHang] update customer failed:', err));
    }
    editDialog.current?.close();
    setEditing(null);
  };

  const toggleLock = (c: ManagedCustomer) => {
    const nextStatus: 'active' | 'locked' = c.status === 'locked' ? 'active' : 'locked';
    setCustomers(prev => prev.map(item => (item.id === c.id ? { ...item, status: nextStatus } : item)));
    if (firebaseDb && c.source === 'firebase') {
      updateDoc(doc(firebaseDb, 'users', c.id), {
        status: nextStatus,
        updatedAt: Date.now(),
      }).catch(err => console.warn('[QuanLyKhachHang] toggleLock failed:', err));
    }
  };

  const handleDelete = (c: ManagedCustomer) => {
    if (!window.confirm(`Bạn có chắc muốn xóa tài khoản khách hàng "${c.name}" (${c.email || c.cardCode})?`)) return;
    setCustomers(prev => prev.filter(item => item.id !== c.id));
    if (firebaseDb && c.source === 'firebase') {
      deleteDoc(doc(firebaseDb, 'users', c.id)).catch(err =>
        console.warn('[QuanLyKhachHang] delete customer failed:', err),
      );
    }
  };

  return (
    <section className="crm-page">
      {/* Header giống bố cục mẫu OTTO, giữ màu DineFlow */}
      <header className="crm-header">
        <div className="crm-header-left">
          <div className="crm-title-row">
            <Users size={22} color="var(--primary)" />
            <h2 className="crm-title">Quản Lý Khách Hàng &amp; Hạng Thẻ Hội Viên</h2>
          </div>
          <p className="crm-subtitle">
            Theo dõi danh sách khách hàng, điểm tích lũy, mã thẻ thành viên và lịch sử chi tiêu
          </p>
        </div>

        <div className="crm-header-actions">
          <span className="crm-realtime-pill">
            <span className="crm-realtime-dot" />
            Realtime tự động (12s)
          </span>
          <button
            type="button"
            className="crm-btn-refresh"
            onClick={() => setRefreshTick(n => n + 1)}
          >
            <RefreshCw size={14} />
            Làm mới danh sách
          </button>
        </div>
      </header>

      {/* 4 Thẻ KPI */}
      <div className="crm-kpi-grid">
        <div className="crm-kpi-card">
          <div className="crm-kpi-info">
            <span className="crm-kpi-label">Tổng khách hàng</span>
            <span className="crm-kpi-value">{kpi.total.toLocaleString('vi-VN')}</span>
            <span className="crm-kpi-sub">Thành viên có tài khoản</span>
          </div>
          <span className="crm-kpi-icon crm-kpi-icon-warm">
            <Users size={20} />
          </span>
        </div>

        <div className="crm-kpi-card">
          <div className="crm-kpi-info">
            <span className="crm-kpi-label">Hội viên VIP (Vàng/KC)</span>
            <span className="crm-kpi-value crm-kpi-value-vip">{kpi.vipCount.toLocaleString('vi-VN')}</span>
            <span className="crm-kpi-sub">Tích điểm bậc cao (8% - 12%)</span>
          </div>
          <span className="crm-kpi-icon crm-kpi-icon-gold">
            <Award size={20} />
          </span>
        </div>

        <div className="crm-kpi-card">
          <div className="crm-kpi-info">
            <span className="crm-kpi-label">Tổng điểm thưởng</span>
            <span className="crm-kpi-value">{kpi.totalPoints.toLocaleString('vi-VN')}</span>
            <span className="crm-kpi-sub">Điểm đang lưu hành</span>
          </div>
          <span className="crm-kpi-icon crm-kpi-icon-warm">
            <Coins size={20} />
          </span>
        </div>

        <div className="crm-kpi-card">
          <div className="crm-kpi-info">
            <span className="crm-kpi-label">Doanh thu hội viên</span>
            <span className="crm-kpi-value crm-kpi-value-rev">{formatVND(kpi.totalRevenue)}</span>
            <span className="crm-kpi-sub">Chi tiêu tích lũy qua tài khoản</span>
          </div>
          <span className="crm-kpi-icon crm-kpi-icon-sage">
            <TrendingUp size={20} />
          </span>
        </div>
      </div>

      {/* Bộ lọc tìm kiếm, trạng thái & hạng thẻ */}
      <div className="crm-filter-card">
        <div className="crm-filter-top">
          <div className="crm-search-box">
            <Search size={16} className="crm-search-icon" />
            <input
              className="crm-search-input"
              placeholder="Tìm theo tên khách, SĐT, email, mã thẻ..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            className="crm-status-select"
            aria-label="Lọc theo trạng thái hội viên"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'locked')}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>

        <div className="crm-tier-row">
          <span className="crm-tier-label">Hạng thẻ:</span>
          {(
            [
              { id: 'all', label: 'Tất cả hạng' },
              { id: 'Bronze', label: 'Đồng (Bronze)' },
              { id: 'Silver', label: 'Bạc (Silver)' },
              { id: 'Gold', label: 'Vàng (Gold)' },
              { id: 'Diamond', label: 'Kim Cương (Diamond)' },
            ] as const
          ).map(item => (
            <button
              key={item.id}
              type="button"
              className={`crm-tier-pill ${tierFilter === item.id ? 'crm-tier-pill-active' : ''}`}
              onClick={() => setTierFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cảnh báo đồng bộ Firestore (nếu có) */}
      {syncError && (
        <div
          role="alert"
          style={{
            marginBottom: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: '#fff5f2',
            border: '1px solid #f2c4b8',
            color: '#a93822',
            fontSize: '0.84rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            aria-label="Đóng thông báo"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a93822', display: 'flex' }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Bảng danh sách khách hàng */}
      <div className="crm-table-card">
        <div className="crm-table-scroll">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Khách hàng &amp; Email</th>
                <th>Số điện thoại &amp; Mã thẻ</th>
                <th>Hạng thẻ hội viên</th>
                <th className="crm-col-right">Điểm tích lũy</th>
                <th className="crm-col-right">Tổng chi tiêu</th>
                <th>Trạng thái</th>
                <th className="crm-col-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="crm-empty-row">
                    Không tìm thấy khách hàng hội viên nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map(c => {
                  const meta = TIER_META[c.tier];
                  const initial = (c.name.trim()[0] || 'K').toUpperCase();
                  const isLocked = c.status === 'locked';

                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="crm-customer-cell">
                          <span className="crm-avatar">{initial}</span>
                          <div className="crm-customer-meta">
                            <span className="crm-customer-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              {c.name}
                              {c.authProvider && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    background: c.authProvider === 'google' ? '#eef4ff' : '#f7f1e6',
                                    color: c.authProvider === 'google' ? '#2c5cc5' : '#9c5d26',
                                    border: c.authProvider === 'google' ? '1px solid #d4e2ff' : '1px solid #ead8be',
                                  }}
                                >
                                  {c.authProvider === 'google' ? 'Google' : 'Email'}
                                </span>
                              )}
                            </span>
                            <span className="crm-customer-email">
                              <Mail size={12} />
                              {c.email || 'Chưa cập nhật email'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="crm-phone-cell">
                          <span className="crm-phone-line">
                            <Phone size={12} color="var(--text-subtle)" />
                            {c.phone || '—'}
                          </span>
                          <span className="crm-card-code">
                            <CreditCard size={11} />
                            {c.cardCode}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="crm-tier-cell">
                          <span className={`crm-tier-badge ${meta.badgeClass}`}>
                            <span className="crm-tier-dot" />
                            {meta.label}
                          </span>
                          <span className="crm-tier-rate">{meta.rate}</span>
                        </div>
                      </td>

                      <td className="crm-col-right">
                        <div className="crm-points-cell">
                          <span className="crm-points-val">
                            {c.points.toLocaleString('vi-VN')}
                            <span className="crm-points-unit">điểm</span>
                          </span>
                          <button
                            type="button"
                            className="crm-btn-adjust"
                            onClick={() => {
                              setAdjusting(c);
                              setPointDelta('50');
                              setAdjustMode('add');
                            }}
                          >
                            + Chỉnh điểm
                          </button>
                        </div>
                      </td>

                      <td className="crm-col-right">
                        <span className="crm-spend-val">{formatVND(c.totalSpend)}</span>
                      </td>

                      <td>
                        <span className={`crm-status-pill ${isLocked ? 'crm-status-locked' : 'crm-status-active'}`}>
                          {isLocked ? 'Đã khóa' : 'Hoạt động'}
                        </span>
                      </td>

                      <td className="crm-col-right">
                        <div className="crm-actions">
                          <button
                            type="button"
                            className="crm-icon-btn"
                            title="Chỉnh sửa thông tin khách hàng"
                            aria-label={`Chỉnh sửa ${c.name}`}
                            onClick={() => openEditModal(c)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={`crm-icon-btn ${isLocked ? 'crm-icon-btn-unlock' : 'crm-icon-btn-lock'}`}
                            title={isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                            aria-label={isLocked ? `Mở khóa ${c.name}` : `Khóa ${c.name}`}
                            onClick={() => toggleLock(c)}
                          >
                            {isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                          </button>
                          <button
                            type="button"
                            className="crm-icon-btn crm-icon-btn-delete"
                            title="Xóa tài khoản khách hàng"
                            aria-label={`Xóa ${c.name}`}
                            onClick={() => handleDelete(c)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Đánh Giá & Phản Hồi Từ Khách Hàng */}
      <div className="crm-reviews-card">
        <div className="crm-reviews-header" style={{ marginBottom: reviews.length > 0 ? 14 : 0 }}>
          <h3 className="crm-reviews-title">
            <Star size={18} color="var(--primary)" />
            Đánh Giá &amp; Phản Hồi Từ Khách Hàng ({reviews.length} lượt đánh giá)
          </h3>
          <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#c57e42' }}>
            ⭐ {avgRating} / 5.0 (Xuất sắc)
          </span>
        </div>

        {reviews.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {reviews.map(r => (
              <div
                key={r.id}
                style={{
                  padding: '13px 16px',
                  borderRadius: '12px',
                  background: '#fcfaf2',
                  border: '1px solid #ebe6d7',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>{r.customerName}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({r.tableName})</span>
                  </div>
                  <div style={{ display: 'flex', color: 'var(--primary)' }}>
                    {Array.from({ length: r.overallRating }).map((_, i) => (
                      <Star key={i} size={14} fill="currentColor" />
                    ))}
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', margin: 0, fontStyle: 'italic' }}>
                  "{r.comment}"
                </p>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '6px' }}>
                  Gửi lúc: {formatDateTime(r.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Chỉnh điểm tích lũy */}
      {adjusting && (
        <dialog
          ref={adjustDialog}
          className="crm-dialog"
          aria-labelledby="crm-adjust-title"
          onCancel={() => setAdjusting(null)}
        >
          <div className="crm-dialog-header">
            <h3 id="crm-adjust-title" className="crm-dialog-title">
              Chỉnh điểm — {adjusting.name}
            </h3>
            <button
              type="button"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-subtle)' }}
              onClick={() => {
                adjustDialog.current?.close();
                setAdjusting(null);
              }}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleApplyPoints}>
            <div className="crm-dialog-body">
              <p className="crm-subtitle">
                Điểm hiện tại: <strong>{adjusting.points.toLocaleString('vi-VN')} điểm</strong> ({TIER_META[adjusting.tier].label}).
                Hạng thẻ sẽ tự động cập nhật theo mốc điểm (Bạc ≥ 100, Vàng ≥ 300, Kim Cương ≥ 1.000).
              </p>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className={`crm-tier-pill ${adjustMode === 'add' ? 'crm-tier-pill-active' : ''}`}
                  onClick={() => setAdjustMode('add')}
                >
                  + Cộng điểm
                </button>
                <button
                  type="button"
                  className={`crm-tier-pill ${adjustMode === 'sub' ? 'crm-tier-pill-active' : ''}`}
                  onClick={() => setAdjustMode('sub')}
                >
                  − Trừ điểm
                </button>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Số điểm muốn điều chỉnh</span>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  required
                  className="crm-search-input"
                  style={{ paddingLeft: 14 }}
                  value={pointDelta}
                  onChange={e => setPointDelta(e.target.value)}
                />
              </label>
            </div>
            <div className="crm-dialog-footer">
              <button
                type="button"
                className="crm-btn-refresh"
                onClick={() => {
                  adjustDialog.current?.close();
                  setAdjusting(null);
                }}
              >
                Hủy
              </button>
              <button type="submit" className="crm-btn-primary">
                Xác nhận cập nhật
              </button>
            </div>
          </form>
        </dialog>
      )}
      {/* Dialog chỉnh sửa thông tin tài khoản khách hàng */}
      {editing && (
        <dialog
          ref={editDialog}
          className="crm-dialog"
          onCancel={e => {
            e.preventDefault();
            editDialog.current?.close();
            setEditing(null);
          }}
        >
          <div className="crm-dialog-head">
            <h3 className="crm-dialog-title">Chỉnh sửa tài khoản — {editing.name}</h3>
            <button
              type="button"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-subtle)' }}
              onClick={() => {
                editDialog.current?.close();
                setEditing(null);
              }}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSaveEdit}>
            <div className="crm-dialog-body">
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Họ &amp; tên khách hàng</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  className="crm-search-input"
                  style={{ paddingLeft: 14 }}
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Email tài khoản</span>
                <input
                  type="email"
                  maxLength={160}
                  className="crm-search-input"
                  style={{ paddingLeft: 14 }}
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Số điện thoại</span>
                <input
                  type="tel"
                  maxLength={30}
                  className="crm-search-input"
                  style={{ paddingLeft: 14 }}
                  value={editPhone}
                  onChange={e => setEditPhone(e.target.value)}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Điểm tích lũy</span>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    className="crm-search-input"
                    style={{ paddingLeft: 14 }}
                    value={editPoints}
                    onChange={e => setEditPoints(e.target.value)}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Trạng thái tài khoản</span>
                  <select
                    className="crm-select"
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as 'active' | 'locked')}
                  >
                    <option value="active">Hoạt động</option>
                    <option value="locked">Đã khóa</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="crm-dialog-footer">
              <button
                type="button"
                className="crm-btn-refresh"
                onClick={() => {
                  editDialog.current?.close();
                  setEditing(null);
                }}
              >
                Hủy
              </button>
              <button type="submit" className="crm-btn-primary">
                Lưu thay đổi
              </button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
};
