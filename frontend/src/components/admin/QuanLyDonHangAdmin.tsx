import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2, ChefHat, Clock, Eye, Flame, Receipt,
  RefreshCw, Search, ShoppingBag, User, Utensils, X, XCircle,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import type { Order, OrderItemStatus, OrderStatus } from '../../types';
import { formatDateTime, formatSTT, formatTime, formatVND } from '../../utils/dinhDang';
import './QuanLyDonHangAdmin.css';

interface QuanLyDonHangAdminProps {
  onOpenPayment: (order: Order) => void;
}

type OrderTabKey =
  | 'all'
  | 'preparing'
  | 'ready'
  | 'serving'
  | 'pending_payment'
  | 'paid'
  | 'cancelled';

function formatOrderCode(order: Order): string {
  const d = new Date(order.createdAt);
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const stt = formatSTT(order.sequenceNumber).replace('#', '');
  return `DINE-${yy}${mm}${dd}-${stt}`;
}

function mapStatusGroup(status: OrderStatus): OrderTabKey {
  if (status === 'received' || status === 'preparing') return 'preparing';
  if (status === 'item_completed') return 'ready';
  if (status === 'serving' || status === 'served') return 'serving';
  if (status === 'pending_confirm' || status === 'pending_payment') return 'pending_payment';
  if (status === 'paid') return 'paid';
  return 'cancelled';
}

export const QuanLyDonHangAdmin: React.FC<QuanLyDonHangAdminProps> = ({ onOpenPayment }) => {
  const { orders, branches, updateOrderStatus, updateOrderItemStatus, cancelOrder } = useRestaurant();
  const { currentUser, activeBranchId } = useAuth();

  const isManager = currentUser?.role === 'manager';
  const [selectedBranch, setSelectedBranch] = useState<string>(isManager ? activeBranchId : 'all');
  const [statusTab, setStatusTab] = useState<OrderTabKey>('all');
  const [search, setSearch] = useState('');
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [, setRefreshTick] = useState(0);
  const detailDialog = useRef<HTMLDialogElement>(null);

  const detailOrder = detailOrderId ? orders.find(o => o.id === detailOrderId) ?? null : null;

  useEffect(() => {
    if (detailOrder) detailDialog.current?.showModal();
  }, [detailOrder]);

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) map.set(b.id, b.name);
    return map;
  }, [branches]);

  // Lọc theo chi nhánh trước để tính số đếm từng tab
  const scopedOrders = useMemo(() => {
    const list = selectedBranch === 'all'
      ? orders
      : orders.filter(o => o.branchId === selectedBranch);
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, selectedBranch]);

  const tabCounts = useMemo(() => {
    const counts: Record<OrderTabKey, number> = {
      all: scopedOrders.length,
      preparing: 0,
      ready: 0,
      serving: 0,
      pending_payment: 0,
      paid: 0,
      cancelled: 0,
    };
    for (const o of scopedOrders) {
      counts[mapStatusGroup(o.status)] += 1;
    }
    return counts;
  }, [scopedOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return scopedOrders.filter(o => {
      if (statusTab !== 'all' && mapStatusGroup(o.status) !== statusTab) return false;
      if (!q) return true;
      const code = formatOrderCode(o).toLocaleLowerCase();
      const stt = formatSTT(o.sequenceNumber).toLocaleLowerCase();
      const customer = (o.customerName || 'khách vãng lai').toLocaleLowerCase();
      const table = o.tableName.toLocaleLowerCase();
      const itemsText = o.items.map(i => i.name).join(' ').toLocaleLowerCase();
      return code.includes(q) || stt.includes(q) || customer.includes(q) || table.includes(q) || itemsText.includes(q);
    });
  }, [scopedOrders, statusTab, search]);

  const renderStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'received':
      case 'preparing':
        return (
          <span className="ord-status-badge ord-status-preparing">
            <Flame size={12} />
            Đang chế biến
          </span>
        );
      case 'item_completed':
        return (
          <span className="ord-status-badge ord-status-ready">
            <CheckCircle2 size={12} />
            Sẵn sàng phục vụ
          </span>
        );
      case 'serving':
      case 'served':
        return (
          <span className="ord-status-badge ord-status-serving">
            <Utensils size={12} />
            {status === 'serving' ? 'Đang phục vụ' : 'Đã phục vụ đủ'}
          </span>
        );
      case 'pending_confirm':
      case 'pending_payment':
        return (
          <span className="ord-status-badge ord-status-payment">
            <Receipt size={12} />
            {status === 'pending_confirm' ? 'Chờ duyệt' : 'Chờ thanh toán'}
          </span>
        );
      case 'paid':
        return (
          <span className="ord-status-badge ord-status-paid">
            <CheckCircle2 size={12} />
            Hoàn tất
          </span>
        );
      case 'cancelled':
        return (
          <span className="ord-status-badge ord-status-cancelled">
            <XCircle size={12} />
            Đã hủy
          </span>
        );
      default:
        return <span className="ord-status-badge ord-status-preparing">{status}</span>;
    }
  };

  const renderPrimaryAction = (order: Order) => {
    if (order.status === 'pending_confirm' || order.status === 'received') {
      return (
        <button
          type="button"
          className="ord-btn-next"
          onClick={() => updateOrderStatus(order.id, 'preparing')}
        >
          Bắt đầu nấu
        </button>
      );
    }
    if (order.status === 'preparing') {
      return (
        <button
          type="button"
          className="ord-btn-next"
          onClick={() => updateOrderStatus(order.id, 'item_completed')}
        >
          Sẵn sàng
        </button>
      );
    }
    if (order.status === 'item_completed') {
      return (
        <button
          type="button"
          className="ord-btn-next"
          onClick={() => updateOrderStatus(order.id, 'serving')}
        >
          Mang ra bàn
        </button>
      );
    }
    if (order.status === 'serving' || order.status === 'served' || order.status === 'pending_payment') {
      return (
        <button
          type="button"
          className="ord-btn-next"
          onClick={() => onOpenPayment(order)}
        >
          Thanh toán
        </button>
      );
    }
    return null;
  };

  const tabs: { key: OrderTabKey; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'preparing', label: 'Đang chế biến' },
    { key: 'ready', label: 'Sẵn sàng' },
    { key: 'serving', label: 'Đang phục vụ' },
    { key: 'pending_payment', label: 'Chờ thanh toán' },
    { key: 'paid', label: 'Hoàn tất' },
    { key: 'cancelled', label: 'Đã hủy' },
  ];

  return (
    <section className="ord-page">
      {/* Header giống bố cục mẫu OTTO, giữ màu sắc DineFlow */}
      <header className="ord-header">
        <div className="ord-header-left">
          <span className="ord-kicker">
            <span className="ord-kicker-dot" />
            ĐƠN HÀNG HỆ THỐNG
          </span>
          <h2 className="ord-title">Theo Dõi Đơn Hàng &amp; Chế Biến</h2>
          <p className="ord-subtitle">
            Giám sát toàn bộ đơn tại bàn, tiến độ bếp KDS và thanh toán trên toàn hệ thống chi nhánh
          </p>
        </div>

        <div className="ord-header-actions">
          <span className="ord-realtime-pill">
            <span className="ord-realtime-dot" />
            Realtime tự động (8s)
          </span>
          <button
            type="button"
            className="ord-btn-refresh"
            onClick={() => setRefreshTick(n => n + 1)}
          >
            <RefreshCw size={14} />
            Làm mới
          </button>
        </div>
      </header>

      {/* Thanh tìm kiếm, lọc chi nhánh & tabs trạng thái */}
      <div className="ord-filter-card">
        <div className="ord-filter-top">
          <div className="ord-search-box">
            <Search size={16} className="ord-search-icon" />
            <input
              className="ord-search-input"
              placeholder="Tìm theo mã đơn (DINE...), tên bàn, khách hàng, món ăn..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <label className="ord-branch-filter">
            <span>Chi nhánh:</span>
            <select
              className="ord-branch-select"
              value={selectedBranch}
              disabled={isManager}
              onChange={e => setSelectedBranch(e.target.value)}
            >
              {!isManager && <option value="all">Tất cả chi nhánh</option>}
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="ord-tabs-row">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              className={`ord-tab-pill ${statusTab === t.key ? 'ord-tab-pill-active' : ''}`}
              onClick={() => setStatusTab(t.key)}
            >
              <span>{t.label}</span>
              <span className="ord-tab-count">{tabCounts[t.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Lưới thẻ đơn hàng 3 cột */}
      {filteredOrders.length === 0 ? (
        <div className="ord-empty">
          <ShoppingBag size={36} color="var(--primary)" />
          <strong style={{ color: 'var(--text-main)', fontSize: 15 }}>
            Chưa có đơn hàng nào trong mục này
          </strong>
          <span style={{ fontSize: 13 }}>
            Đơn gọi món mới từ thực khách tại bàn sẽ tự động xuất hiện ở đây theo thời gian thực.
          </span>
        </div>
      ) : (
        <div className="ord-grid">
          {filteredOrders.map(order => {
            const branchName = branchNameMap.get(order.branchId) || order.branchId;
            const visibleItems = order.items.slice(0, 3);
            const extraCount = order.items.length - visibleItems.length;

            return (
              <article key={order.id} className="ord-card">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="ord-card-top">
                    <span className="ord-code-badge">{formatOrderCode(order)}</span>
                    {renderStatusBadge(order.status)}
                  </div>

                  <div className="ord-card-meta">
                    <div className="ord-branch-row">
                      <span className="ord-branch-name">{branchName.split(' (')[0]}</span>
                      <span className="ord-table-tag">{order.tableName}</span>
                    </div>
                    <div className="ord-customer-row">
                      <span className="ord-customer-info">
                        <User size={13} />
                        {order.customerName || 'Khách vãng lai'}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <Clock size={12} />
                        {formatTime(order.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="ord-items-box">
                  <span className="ord-items-label">
                    SẢN PHẨM ({order.items.reduce((sum, i) => sum + i.quantity, 0)} MÓN):
                  </span>
                  {visibleItems.map(item => (
                    <div key={item.id} className="ord-item-row">
                      <span className="ord-item-name">
                        <span className="ord-item-qty">{item.quantity}x</span>
                        {item.name}
                      </span>
                      <span className="ord-item-price">{formatVND(item.price * item.quantity)}</span>
                    </div>
                  ))}
                  {extraCount > 0 && (
                    <span className="ord-items-more">+ {extraCount} món khác…</span>
                  )}
                </div>

                <div className="ord-card-footer">
                  <div className="ord-total-wrap">
                    <span className="ord-total-label">TỔNG ĐƠN</span>
                    <span className="ord-total-val">{formatVND(order.total)}</span>
                  </div>
                  <div className="ord-card-actions">
                    {renderPrimaryAction(order)}
                    <button
                      type="button"
                      className="ord-btn-eye"
                      title="Xem chi tiết đơn hàng"
                      aria-label={`Xem chi tiết ${formatOrderCode(order)}`}
                      onClick={() => setDetailOrderId(order.id)}
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal chi tiết đơn hàng */}
      {detailOrder && (
        <dialog
          ref={detailDialog}
          className="ord-dialog"
          aria-labelledby="ord-detail-title"
          onCancel={() => setDetailOrderId(null)}
        >
          <div className="ord-dialog-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ChefHat size={18} color="var(--primary)" />
              <h3 id="ord-detail-title" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                Chi tiết {formatOrderCode(detailOrder)} — {detailOrder.tableName}
              </h3>
            </div>
            <button
              type="button"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-subtle)' }}
              onClick={() => {
                detailDialog.current?.close();
                setDetailOrderId(null);
              }}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>

          <div className="ord-dialog-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {branchNameMap.get(detailOrder.branchId) || detailOrder.branchId} • {formatDateTime(detailOrder.createdAt)}
              </span>
              {renderStatusBadge(detailOrder.status)}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {detailOrder.items.map(item => (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: '#fcfaf2',
                    border: '1px solid #ebe6d7',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>
                      {item.quantity}x {item.name}
                    </span>
                    {item.selectedSize && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Size: {item.selectedSize.name}
                      </span>
                    )}
                    {item.selectedToppings.length > 0 && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Topping: {item.selectedToppings.map(t => t.name).join(', ')}
                      </span>
                    )}
                    {item.note && (
                      <span style={{ fontSize: 12, color: '#b91c1c', fontWeight: 600 }}>
                        Ghi chú: {item.note}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {formatVND(item.price * item.quantity)}
                    </span>
                    {detailOrder.status !== 'paid' && detailOrder.status !== 'cancelled' && (
                      <select
                        value={item.status}
                        onChange={e =>
                          updateOrderItemStatus(detailOrder.id, item.id, e.target.value as OrderItemStatus)
                        }
                        style={{
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: '1px solid #ddd8c9',
                          fontSize: 12,
                          background: '#ffffff',
                        }}
                      >
                        <option value="pending">Chờ nấu</option>
                        <option value="preparing">Đang nấu</option>
                        <option value="ready">Đã xong</option>
                        <option value="served">Đã phục vụ</option>
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid #f0ece0', paddingTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 800 }}>
              <span>Tổng thanh toán</span>
              <span style={{ color: 'var(--primary-hover)' }}>{formatVND(detailOrder.total)}</span>
            </div>
          </div>

          <div className="ord-dialog-footer">
            {detailOrder.status !== 'paid' && detailOrder.status !== 'cancelled' && (
              <button
                type="button"
                className="ord-btn-refresh"
                style={{ color: '#dc2626', borderColor: '#fecaca' }}
                onClick={() => {
                  if (window.confirm(`Hủy đơn ${formatOrderCode(detailOrder)}?`)) {
                    cancelOrder(detailOrder.id);
                    detailDialog.current?.close();
                    setDetailOrderId(null);
                  }
                }}
              >
                Hủy đơn
              </button>
            )}
            <button
              type="button"
              className="ord-btn-refresh"
              onClick={() => {
                detailDialog.current?.close();
                setDetailOrderId(null);
              }}
            >
              Đóng
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
};
