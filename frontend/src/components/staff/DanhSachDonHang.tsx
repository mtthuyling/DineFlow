import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Order, OrderStatus, OrderItemStatus } from '../../types';
import { formatVND, formatSTT, formatTime, getElapsedTimeMinutes } from '../../utils/dinhDang';
import {
  Search,
  CheckCircle,
  Clock,
  Utensils,
  Receipt,
  XCircle,
  Eye,
  ChefHat,
  Flame,
} from 'lucide-react';

interface DanhSachDonHangProps {
  onOpenPayment: (order: Order) => void;
}

export const DanhSachDonHang: React.FC<DanhSachDonHangProps> = ({ onOpenPayment }) => {
  const { orders, updateOrderStatus, updateOrderItemStatus, cancelOrder } = useRestaurant();
  const { activeBranchId } = useAuth();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const selectedOrderForDetail = selectedOrderId ? orders.find(o => o.id === selectedOrderId) || null : null;

  // Lọc theo chi nhánh
  const branchOrders = orders.filter(o => o.branchId === activeBranchId);

  // Lọc theo trạng thái và tìm kiếm
  const filteredOrders = branchOrders.filter(order => {
    if (statusFilter !== 'all' && order.status !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchSTT = formatSTT(order.sequenceNumber).toLowerCase().includes(q);
      const matchTable = order.tableName.toLowerCase().includes(q);
      const matchItems = order.items.some(i => i.name.toLowerCase().includes(q));
      if (!matchSTT && !matchTable && !matchItems) return false;
    }
    return true;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'received':
        return <span className="badge badge-ordering">🟡 Đã tiếp nhận</span>;
      case 'preparing':
        return <span className="badge badge-ordering">🔵 Bếp đang nấu</span>;
      case 'item_completed':
        return <span className="badge badge-available">🟢 Đã xong món</span>;
      case 'serving':
        return <span className="badge badge-serving">🟠 Đang phục vụ</span>;
      case 'served':
        return <span className="badge badge-available">✓ Đã phục vụ đủ</span>;
      case 'pending_payment':
        return <span className="badge badge-pending-pay">🔴 Chờ tính tiền</span>;
      case 'paid':
        return <span className="badge badge-available">✓ Đã thanh toán</span>;
      case 'cancelled':
        return <span className="badge badge-maintenance">✕ Đã hủy</span>;
      default:
        return <span className="badge badge-maintenance">{status}</span>;
    }
  };

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="container">
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
              Quản Lý Đơn Hàng & Phục Vụ
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Theo dõi và cập nhật trạng thái đơn hàng của thực khách thời gian thực
            </p>
          </div>

          {/* Ô tìm kiếm */}
          <div style={{ position: 'relative', width: 'min(280px, 100%)', flex: '1 1 220px', maxWidth: '320px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Tìm theo mã STT, tên bàn..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="form-input"
              style={{ paddingLeft: '36px', height: '38px', borderRadius: 'var(--radius-full)', fontSize: '0.85rem' }}
            />
          </div>
        </div>

        {/* Status Tabs */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '16px' }}>
          {[
            { key: 'all', label: 'Tất cả đơn', count: branchOrders.length },
            { key: 'received', label: 'Tiếp nhận', count: branchOrders.filter(o => o.status === 'received').length },
            { key: 'preparing', label: 'Bếp nấu', count: branchOrders.filter(o => o.status === 'preparing').length },
            { key: 'item_completed', label: 'Đã xong món', count: branchOrders.filter(o => o.status === 'item_completed').length },
            { key: 'serving', label: 'Đang phục vụ', count: branchOrders.filter(o => o.status === 'serving').length },
            { key: 'served', label: 'Đã phục vụ đủ', count: branchOrders.filter(o => o.status === 'served').length },
            { key: 'pending_payment', label: 'Chờ thanh toán', count: branchOrders.filter(o => o.status === 'pending_payment').length },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              style={{
                padding: '7px 14px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.82rem',
                fontWeight: statusFilter === tab.key ? 700 : 500,
                background: statusFilter === tab.key ? 'var(--primary)' : '#ffffff',
                color: statusFilter === tab.key ? '#ffffff' : 'var(--text-main)',
                border: statusFilter === tab.key ? 'none' : '1px solid var(--border-light)',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        {/* Danh sách Đơn hàng (Dạng Bảng Card chuẩn F&B) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredOrders.length === 0 ? (
            <div className="card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Không có đơn hàng nào trong mục này
            </div>
          ) : (
            filteredOrders.map(order => {
              const elapsed = getElapsedTimeMinutes(order.createdAt);
              const isUrgent = elapsed > 20 && order.status !== 'paid' && order.status !== 'cancelled';

              return (
                <div
                  key={order.id}
                  className="card"
                  style={{
                    padding: '16px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '14px',
                    borderLeft: isUrgent ? '4px solid #ef4444' : '4px solid var(--primary)',
                  }}
                >
                  {/* Mã đơn & Bàn */}
                  <div style={{ minWidth: '160px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {formatSTT(order.sequenceNumber)}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                        {order.tableName}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={13} />
                      <span>{formatTime(order.createdAt)} ({elapsed} phút trước)</span>
                    </div>
                  </div>

                  {/* Danh sách món ăn kèm trạng thái real-time từng món */}
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {order.items.map((item, idx) => {
                        const itemColor =
                          item.status === 'served'
                            ? { bg: '#ecfdf5', text: '#065f46', dot: '✓' }
                            : item.status === 'ready'
                            ? { bg: '#dcfce7', text: '#15803d', dot: '🟢' }
                            : item.status === 'preparing'
                            ? { bg: '#dbeafe', text: '#1e40af', dot: '🔵' }
                            : { bg: '#fef3c7', text: '#92400e', dot: '🟡' };
                        return (
                          <span
                            key={item.id || idx}
                            style={{
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: '6px',
                              background: itemColor.bg,
                              color: itemColor.text,
                            }}
                          >
                            {itemColor.dot} {item.quantity}× {item.name}
                          </span>
                        );
                      })}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '5px' }}>
                      Tổng {order.items.length} món • <strong style={{ color: 'var(--primary)' }}>{formatVND(order.total)}</strong>
                      {order.customerName && ` • Khách: ${order.customerName}`}
                    </div>
                  </div>

                  {/* Trạng thái hiện tại */}
                  <div style={{ minWidth: '130px' }}>
                    {getStatusBadge(order.status)}
                  </div>

                  {/* Các nút cập nhật tiến độ real-time cho nhân viên */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => setSelectedOrderId(order.id)}
                      className="btn btn-secondary btn-sm"
                      title="Xem & làm đơn chi tiết"
                    >
                      <Eye size={14} /> Chi tiết
                    </button>

                    {order.status === 'pending_confirm' && (
                      <button
                        onClick={() => updateOrderStatus(order.id, 'received')}
                        className="btn btn-primary btn-sm"
                      >
                        <CheckCircle size={14} /> Tiếp nhận
                      </button>
                    )}

                    {order.status === 'received' && (
                      <button
                        onClick={() => updateOrderStatus(order.id, 'preparing')}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#1e40af', borderColor: '#93c5fd' }}
                      >
                        <ChefHat size={14} /> Báo bếp nấu
                      </button>
                    )}

                    {order.status === 'preparing' && (
                      <button
                        onClick={() => updateOrderStatus(order.id, 'item_completed')}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#059669', borderColor: '#6ee7b7' }}
                      >
                        <Flame size={14} /> Xong món
                      </button>
                    )}

                    {(order.status === 'item_completed' || order.items.some(i => i.status === 'ready')) && order.status !== 'serving' && order.status !== 'served' && (
                      <button
                        onClick={() => updateOrderStatus(order.id, 'serving')}
                        className="btn btn-primary btn-sm"
                      >
                        <Utensils size={14} /> Đem ra bàn
                      </button>
                    )}

                    {order.status === 'serving' && (
                      <button
                        onClick={() => updateOrderStatus(order.id, 'served')}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#16a34a', borderColor: '#16a34a' }}
                      >
                        <CheckCircle size={14} /> Đã đủ món
                      </button>
                    )}

                    {order.status !== 'paid' && order.status !== 'cancelled' && (
                      <button
                        onClick={() => onOpenPayment(order)}
                        className="btn btn-primary btn-sm"
                      >
                        <Receipt size={14} /> Thu tiền
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Xem chi tiết & Điều phối từng món Real-time */}
        {selectedOrderForDetail && (
          <div className="modal-overlay" onClick={() => setSelectedOrderId(null)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
              <div className="modal-header">
                <div>
                  <h3 style={{ margin: 0, fontWeight: 800 }}>
                    Chi Tiết & Xử Lý Đơn {formatSTT(selectedOrderForDetail.sequenceNumber)}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {selectedOrderForDetail.tableName} • Đặt lúc {formatTime(selectedOrderForDetail.createdAt)}
                  </p>
                </div>
                <button onClick={() => setSelectedOrderId(null)}><XCircle size={18} /></button>
              </div>

              <div className="modal-body" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedOrderForDetail.items.map((item, idx) => {
                    const nextAction: { label: string; nextStatus: OrderItemStatus; color: string } | null =
                      item.status === 'pending'
                        ? { label: '🍳 Bắt đầu nấu', nextStatus: 'preparing', color: '#2563eb' }
                        : item.status === 'preparing'
                        ? { label: '✓ Báo xong món', nextStatus: 'ready', color: '#059669' }
                        : item.status === 'ready'
                        ? { label: '🍽️ Bưng ra bàn', nextStatus: 'served', color: '#DB9558' }
                        : null;

                    return (
                      <div key={item.id || idx} style={{ padding: '12px', background: '#f8fafc', borderRadius: 'var(--radius-sm)', border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                            <span>{item.quantity} × {item.name}</span>
                            <span style={{ fontSize: '0.78rem', color: 'var(--primary)' }}>{formatVND(item.price * item.quantity)}</span>
                          </div>
                          {(item.selectedSize || item.selectedToppings.length > 0 || item.note) && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                              {item.selectedSize && `Size: ${item.selectedSize.name}`}
                              {item.selectedToppings.length > 0 && ` • Topping: ${item.selectedToppings.map(t => t.name).join(', ')}`}
                              {item.note && ` • Ghi chú: ${item.note}`}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {nextAction ? (
                            <button
                              type="button"
                              onClick={() => updateOrderItemStatus(selectedOrderForDetail.id, item.id, nextAction.nextStatus)}
                              className="btn btn-sm"
                              style={{
                                background: nextAction.color,
                                color: '#ffffff',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                padding: '5px 10px',
                              }}
                            >
                              {nextAction.label}
                            </button>
                          ) : (
                            <span className="badge badge-available" style={{ fontSize: '0.74rem' }}>
                              ✓ Đã phục vụ
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: '16px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem' }}>
                  <span>Tổng tiền:</span>
                  <span style={{ color: 'var(--primary)' }}>{formatVND(selectedOrderForDetail.total)}</span>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  onClick={() => {
                    cancelOrder(selectedOrderForDetail.id, 'Nhân viên hủy đơn');
                    setSelectedOrderId(null);
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#ef4444' }}
                >
                  Hủy đơn này
                </button>
                <button
                  onClick={() => {
                    onOpenPayment(selectedOrderForDetail);
                    setSelectedOrderId(null);
                  }}
                  className="btn btn-primary btn-sm"
                >
                  Thanh toán ngay
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
