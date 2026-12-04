import React, { useState, useEffect, useRef } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Order, OrderItemStatus } from '../../types';
import { formatSTT, formatTime, getElapsedTimeMinutes } from '../../utils/dinhDang';
import {
  ChefHat,
  Clock,
  CheckCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Flame,
  Inbox,
  RefreshCw,
  LogOut,
  PackageMinus,
  Ban,
  X,
} from 'lucide-react';
import { soundEffects } from '../../utils/hieuUngAmThanh';
import { DineFlowLogo } from '../common/DineFlowLogo';

export const ManHinhBepKDS: React.FC = () => {
  const {
    branches,
    orders,
    menuItems,
    updateOrderItemStatus,
    updateOrderStatus,
    toggleItemAvailability,
    addAuditLog,
    syncNow,
  } = useRestaurant();
  const { activeBranchId, currentUser, logout } = useAuth();

  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  // Tab lọc đơn giống hình mẫu: Tất cả | Chờ chế biến | Đang chế biến | Đã xong
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'cooking' | 'history'>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowClock, setNowClock] = useState(() => new Date());

  // Modal Báo Hết món (86'd) & Modal Xuất kho / Hao hụt
  const [isOutOfStockOpen, setIsOutOfStockOpen] = useState(false);
  const [isWasteModalOpen, setIsWasteModalOpen] = useState(false);
  const [wasteItemName, setWasteItemName] = useState('');
  const [wasteQty, setWasteQty] = useState('1');
  const [wasteReason, setWasteReason] = useState('Xuất nguyên liệu chế biến trong ca');

  // Theo dõi trạng thái đơn trước đó để phát chuông *ting* khi nhân viên phục vụ bấm "Báo bếp nấu"
  const prevOrderStatusRef = useRef<Map<string, Order['status']>>(new Map());
  const isOrderTrackerReadyRef = useRef(false);
  const localKitchenActionIdsRef = useRef<Set<string>>(new Set());

  const markLocalKitchenAction = (orderId: string) => {
    localKitchenActionIdsRef.current.add(orderId);
    window.setTimeout(() => {
      localKitchenActionIdsRef.current.delete(orderId);
    }, 2500);
  };

  // Mở khóa AudioContext ngay khi bếp có tương tác đầu tiên trên trang
  useEffect(() => {
    const handleUnlock = () => soundEffects.unlock();
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Reset bộ theo dõi khi đổi chi nhánh
  useEffect(() => {
    prevOrderStatusRef.current = new Map();
    isOrderTrackerReadyRef.current = false;
  }, [activeBranchId]);

  // Phát tiếng chuông *ting* khi có đơn chuyển sang trạng thái 'preparing' từ nhân viên phục vụ ("Báo bếp nấu")
  useEffect(() => {
    const branchOrders = orders.filter(o => o.branchId === activeBranchId);

    if (!isOrderTrackerReadyRef.current) {
      const initialMap = new Map<string, Order['status']>();
      branchOrders.forEach(o => initialMap.set(o.id, o.status));
      prevOrderStatusRef.current = initialMap;
      isOrderTrackerReadyRef.current = true;
      return;
    }

    let shouldRingTing = false;
    const nextMap = new Map<string, Order['status']>();

    for (const order of branchOrders) {
      const prevStatus = prevOrderStatusRef.current.get(order.id);
      nextMap.set(order.id, order.status);

      const movedToPreparing = order.status === 'preparing' && prevStatus !== 'preparing';
      if (movedToPreparing && !localKitchenActionIdsRef.current.has(order.id)) {
        shouldRingTing = true;
      }
    }

    prevOrderStatusRef.current = nextMap;

    if (shouldRingTing && soundEnabled) {
      soundEffects.playKitchenTing();
    }
  }, [orders, activeBranchId, soundEnabled]);

  // Đồng hồ chạy realtime từng giây (HH:mm:ss)
  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = (_msg: string) => {
    // Đã ẩn toàn bộ popup thông báo realtime nổi trên giao diện Bếp theo yêu cầu
  };

  // 1. Các đơn đang cần bếp xử lý
  const activeWorkingOrders = orders.filter(o => {
    if (o.branchId !== activeBranchId) return false;
    if (o.status === 'pending_confirm' || o.status === 'paid' || o.status === 'cancelled') return false;
    if (o.status === 'item_completed' || o.status === 'serving' || o.status === 'served') return false;
    return o.items.some(item => item.status === 'pending' || item.status === 'preparing');
  });

  // 2. Các đơn bếp đã hoàn thành
  const completedKitchenOrders = orders.filter(o => {
    if (o.branchId !== activeBranchId) return false;
    if (o.status === 'cancelled') return false;
    return (
      o.status === 'item_completed' ||
      o.status === 'serving' ||
      o.status === 'served' ||
      o.items.every(i => i.status === 'ready' || i.status === 'served')
    );
  });

  // Phân nhóm Chờ chế biến vs Đang chế biến
  const pendingOrders = activeWorkingOrders.filter(o =>
    o.items.filter(i => i.status === 'pending' || i.status === 'preparing').every(i => i.status === 'pending')
  );
  const cookingOrders = activeWorkingOrders.filter(o => o.items.some(i => i.status === 'preparing'));

  const displayedOrders =
    filterTab === 'all'
      ? activeWorkingOrders
      : filterTab === 'pending'
      ? pendingOrders
      : filterTab === 'cooking'
      ? cookingOrders
      : completedKitchenOrders;

  // Bắt đầu nấu toàn bộ món trong phiếu (cập nhật nguyên tử 1 lần để tránh ghi đè state cũ)
  const handleStartAll = (order: Order) => {
    markLocalKitchenAction(order.id);
    updateOrderStatus(order.id, 'preparing');
    showToast(`🍳 Đã bắt đầu chế biến Đơn ${formatSTT(order.sequenceNumber)} (${order.tableName})`);
  };

  // Hoàn thành toàn bộ phiếu
  const handleCompleteAll = (order: Order) => {
    updateOrderStatus(order.id, 'item_completed');
    if (soundEnabled) soundEffects.playKitchenAlert();
    showToast(`✨ Đã hoàn thành Đơn ${formatSTT(order.sequenceNumber)} (${order.tableName}) — Đã báo quầy phục vụ!`);
  };

  // Đổi trạng thái từng món lẻ
  const handleToggleItemStatus = (order: Order, itemId: string, currentStatus: OrderItemStatus, itemName: string) => {
    if (currentStatus === 'pending') {
      markLocalKitchenAction(order.id);
      updateOrderItemStatus(order.id, itemId, 'preparing');
      showToast(`🍳 Bắt đầu nấu: ${itemName}`);
    } else if (currentStatus === 'preparing') {
      updateOrderItemStatus(order.id, itemId, 'ready');
      if (soundEnabled) soundEffects.playKitchenAlert();
      showToast(`✓ Đã xong món: ${itemName}`);
    }
  };

  // Khôi phục đơn từ tab Đã xong
  const handleReopenOrder = (order: Order) => {
    markLocalKitchenAction(order.id);
    updateOrderStatus(order.id, 'preparing');
    showToast(`↩ Đã khôi phục Đơn ${formatSTT(order.sequenceNumber)} về bếp chế biến!`);
  };

  // Ghi nhận Xuất kho / Hao hụt nguyên liệu
  const handleSubmitWaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteItemName.trim()) return;
    addAuditLog(
      'Bếp Xuất kho / Hao hụt',
      `Nguyên liệu: ${wasteItemName.trim()} (SL: ${wasteQty}) — Lý do: ${wasteReason}`,
      activeBranchId
    );
    showToast(`📦 Đã ghi nhận xuất kho / hao hụt: ${wasteItemName.trim()} (${wasteQty})`);
    setWasteItemName('');
    setWasteQty('1');
    setIsWasteModalOpen(false);
  };

  const formattedClock = nowClock.toLocaleTimeString('vi-VN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const outOfStockCount = menuItems.filter(m => !m.isAvailable).length;

  const renderTicket = (order: Order, isHistoryView = false) => {
    const elapsed = getElapsedTimeMinutes(order.createdAt);
    const isOverdue = !isHistoryView && elapsed > 15;
    const isPendingAll = order.items
      .filter(i => i.status === 'pending' || i.status === 'preparing')
      .every(i => i.status === 'pending');
    const doneCount = order.items.filter(i => i.status === 'ready' || i.status === 'served').length;
    const totalCount = order.items.length;

    return (
      <div
        key={order.id}
        style={{
          background: '#ffffff',
          borderRadius: '20px',
          border: isOverdue
            ? '2px solid #ef4444'
            : isHistoryView
            ? '1.5px solid #a7f3d0'
            : '1.5px solid #A8BBA3',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 6px 18px rgba(83, 52, 22, 0.06)',
        }}
      >
        {/* Ticket Header */}
        <div
          style={{
            padding: '13px 16px',
            background: isOverdue ? '#fef2f2' : isHistoryView ? '#ecfdf5' : '#FCF9EA',
            borderBottom: '1px solid #FCF9EA',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.15rem', fontWeight: 900, color: '#DB9558' }}>
                {formatSTT(order.sequenceNumber)}
              </span>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: '#533416' }}>
                {order.tableName}
              </span>
            </div>
            <div style={{ fontSize: '0.73rem', color: '#7b5b3c', marginTop: '2px' }}>
              Đặt lúc: {formatTime(order.createdAt)} • {order.customerName || 'Khách tại bàn'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: '999px',
                background: doneCount === totalCount ? '#d1fae5' : '#FCF9EA',
                color: doneCount === totalCount ? '#065f46' : '#DB9558',
              }}
            >
              {doneCount}/{totalCount} xong
            </span>
            {!isHistoryView && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: isOverdue ? '#ef4444' : '#97A87A',
                  color: isOverdue ? '#ffffff' : '#164e63',
                }}
              >
                <Clock size={12} />
                <span>{elapsed}p</span>
              </span>
            )}
          </div>
        </div>

        {/* Danh sách món ăn trong Ticket */}
        <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', gap: '9px' }}>
          {order.items.map((item, idx) => {
            const isItemDone = item.status === 'ready' || item.status === 'served';
            const isItemCooking = item.status === 'preparing';

            return (
              <div
                key={item.id || idx}
                style={{
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: isItemDone ? '#ecfdf5' : isItemCooking ? '#eff6ff' : '#FCF9EA',
                  border: isItemDone
                    ? '1px solid #a7f3d0'
                    : isItemCooking
                    ? '1px solid #bfdbfe'
                    : '1px solid #FCF9EA',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span
                      style={{
                        background: '#DB9558',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        padding: '1px 7px',
                        borderRadius: '6px',
                      }}
                    >
                      ×{item.quantity}
                    </span>
                    <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#533416' }}>
                      {item.name}
                    </span>
                  </div>

                  {(item.selectedSize || item.selectedToppings.length > 0) && (
                    <div style={{ fontSize: '0.74rem', color: '#7b5b3c', marginTop: '3px' }}>
                      {item.selectedSize && `Size: ${item.selectedSize.name}`}
                      {item.selectedToppings.length > 0 && ` + ${item.selectedToppings.map(t => t.name).join(', ')}`}
                    </div>
                  )}

                  {(item.note || item.removedIngredients.length > 0) && (
                    <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 700, marginTop: '3px' }}>
                      {item.removedIngredients.length > 0 && `⚠️ BỎ: ${item.removedIngredients.join(', ')} `}
                      {item.note && `⚠️ GHI CHÚ: "${item.note}"`}
                    </div>
                  )}
                </div>

                {!isHistoryView && (
                  <div style={{ flexShrink: 0 }}>
                    {item.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleToggleItemStatus(order, item.id, item.status, item.name)}
                        style={{
                          background: '#DB9558',
                          color: '#ffffff',
                          padding: '6px 11px',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Flame size={13} />
                        <span>Bắt đầu</span>
                      </button>
                    )}
                    {item.status === 'preparing' && (
                      <button
                        type="button"
                        onClick={() => handleToggleItemStatus(order, item.id, item.status, item.name)}
                        style={{
                          background: '#10b981',
                          color: '#ffffff',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <CheckCircle size={13} />
                        <span>Xong món</span>
                      </button>
                    )}
                    {isItemDone && (
                      <span style={{ color: '#059669', fontWeight: 800, fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle size={14} /> Xong
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Ticket Footer */}
        <div style={{ padding: '12px 14px', background: '#FCF9EA', borderTop: '1px solid #FCF9EA' }}>
          {isHistoryView ? (
            <button
              type="button"
              onClick={() => handleReopenOrder(order)}
              className="btn btn-secondary btn-sm w-full"
              style={{ borderRadius: '999px' }}
            >
              <RotateCcw size={14} />
              <span>Khôi phục về bếp</span>
            </button>
          ) : isPendingAll ? (
            <button
              type="button"
              onClick={() => handleStartAll(order)}
              className="btn btn-primary btn-sm w-full"
              style={{ borderRadius: '999px' }}
            >
              <Flame size={14} />
              <span>Bắt đầu chế biến tất cả</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleCompleteAll(order)}
              style={{
                width: '100%',
                padding: '9px',
                borderRadius: '999px',
                background: '#10b981',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Sparkles size={14} />
              <span>Hoàn thành toàn bộ phiếu này</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))', background: '#FCF9EA', display: 'flex', flexDirection: 'column' }}>
      {/* Thanh công cụ KDS trên cùng (1 hàng gọn gàng giống hình mẫu) */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #A8BBA3',
          padding: '10px 20px',
        }}
      >
        <div
          style={{
            maxWidth: '1400px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* Trái: Logo DineFlow + KDS BẾP + số đơn chờ + Chi nhánh */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
            <DineFlowLogo size={40} rounded="circle" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontWeight: 900, fontSize: '0.96rem', color: '#533416', letterSpacing: '0.01em' }}>
                  KDS BẾP CHẾ BIẾN
                </span>
                <span
                  style={{
                    background: '#FCF9EA',
                    border: '1px solid #A8BBA3',
                    color: '#7b5b3c',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 9px',
                    borderRadius: '999px',
                  }}
                >
                  {pendingOrders.length} đơn chờ
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#7b5b3c', marginTop: '1px' }}>
                {activeBranch?.name.replace(' (Trụ sở)', '')} • <strong style={{ color: '#533416' }}>{currentUser?.name?.split(' (')[0] || 'Bếp trưởng'}</strong>
              </div>
            </div>
          </div>

          {/* Giữa: Cụm Tabs lọc (Tất cả / Chờ chế biến / Đang chế biến / Đã xong) + Đồng hồ realtime */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', maxWidth: '100%' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                background: '#FCF9EA',
                border: '1px solid #A8BBA3',
                borderRadius: '999px',
                padding: '3px',
                maxWidth: '100%',
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {[
                { key: 'all' as const, label: `Tất cả (${activeWorkingOrders.length})` },
                { key: 'pending' as const, label: `Chờ chế biến (${pendingOrders.length})` },
                { key: 'cooking' as const, label: `Đang chế biến (${cookingOrders.length})` },
                { key: 'history' as const, label: `Đã xong (${completedKitchenOrders.length})` },
              ].map(tab => {
                const isActive = filterTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: isActive ? 800 : 600,
                      background: isActive ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)' : 'transparent',
                      color: isActive ? '#ffffff' : '#533416',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Đồng hồ kỹ thuật số HH:mm:ss */}
            <div
              style={{
                background: '#FCF9EA',
                border: '1px solid #A8BBA3',
                borderRadius: '10px',
                padding: '6px 13px',
                fontSize: '0.84rem',
                fontWeight: 800,
                color: '#533416',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.04em',
              }}
            >
              {formattedClock}
            </div>
          </div>

          {/* Phải: Chuông + Xuất kho / Hao hụt + Hết món + Làm mới + Đăng xuất */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) soundEffects.playKitchenTing();
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '999px',
                background: '#ffffff',
                border: '1px solid #A8BBA3',
                color: '#533416',
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              {soundEnabled ? <Volume2 size={14} color="#DB9558" /> : <VolumeX size={14} color="#7b5b3c" />}
              <span>{soundEnabled ? 'Bật chuông' : 'Tắt chuông'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsWasteModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 14px',
                borderRadius: '999px',
                background: 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                boxShadow: '0 3px 10px rgba(219, 149, 88, 0.22)',
              }}
            >
              <PackageMinus size={14} />
              <span>Xuất kho / Hao hụt</span>
            </button>

            <button
              type="button"
              onClick={() => setIsOutOfStockOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 13px',
                borderRadius: '999px',
                background: outOfStockCount > 0 ? '#fef2f2' : '#ffffff',
                border: outOfStockCount > 0 ? '1px solid #fecaca' : '1px solid #A8BBA3',
                color: outOfStockCount > 0 ? '#dc2626' : '#533416',
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              <Ban size={13} />
              <span>Hết món{outOfStockCount > 0 ? ` (${outOfStockCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                syncNow();
                showToast('↻ Đã làm mới danh sách phiếu bếp!');
              }}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                background: '#ffffff',
                border: '1px solid #A8BBA3',
                color: '#533416',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Làm mới ngay"
            >
              <RefreshCw size={14} />
            </button>

            <button
              type="button"
              onClick={logout}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Đăng xuất"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Khu vực nội dung chính (Trạng thái trống căn giữa y hệt hình mẫu, hoặc lưới thẻ đơn hàng) */}
      <div style={{ flex: 1, padding: '24px 20px', maxWidth: '1400px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column' }}>
        {displayedOrders.length === 0 ? (
          <div
            style={{
              flex: 1,
              minHeight: '55vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '40px 20px',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '18px',
                background: '#ffffff',
                border: '1px solid #FCF9EA',
                boxShadow: '0 4px 16px rgba(83, 52, 22, 0.05)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#8c6d4e',
                marginBottom: '16px',
              }}
            >
              <Inbox size={28} />
            </div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#26140c', margin: '0 0 6px 0' }}>
              Hiện Không Có Đơn Ở Mục Này
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#7b5b3c', maxWidth: '380px', margin: 0, lineHeight: 1.55 }}>
              Đơn hàng mới từ thu ngân hoặc khách đặt online sẽ tự động xuất hiện tại đây kèm âm báo chuông.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(310px, 100%), 1fr))',
              gap: '16px',
              alignItems: 'start',
            }}
          >
            {displayedOrders.map(order => renderTicket(order, filterTab === 'history'))}
          </div>
        )}
      </div>

      {/* Modal Báo Hết Món / Còn Món nhanh từ Bếp */}
      {isOutOfStockOpen && (
        <div className="modal-overlay" onClick={() => setIsOutOfStockOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px', borderRadius: '20px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.05rem', color: '#533416' }}>
                  Báo Hết Món / Còn Món Nhanh
                </h3>
                <p style={{ margin: 0, fontSize: '0.76rem', color: '#7b5b3c' }}>
                  Thay đổi sẽ cập nhật realtime ngay lập tức lên E-Menu của khách hàng
                </p>
              </div>
              <button type="button" onClick={() => setIsOutOfStockOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ padding: '16px 20px', maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {menuItems.map(item => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: item.isAvailable ? '#FCF9EA' : '#fef2f2',
                    border: item.isAvailable ? '1px solid #FCF9EA' : '1px solid #fecaca',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <img src={item.image} alt={item.name} style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover' }} />
                    <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#533416' }}>{item.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleItemAvailability(item.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      background: item.isAvailable ? '#d1fae5' : '#ef4444',
                      color: item.isAvailable ? '#065f46' : '#ffffff',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.isAvailable ? '🟢 Còn món' : '🔴 Đã hết'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Xuất kho / Hao hụt nguyên liệu */}
      {isWasteModalOpen && (
        <div className="modal-overlay" onClick={() => setIsWasteModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px', borderRadius: '20px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.05rem', color: '#533416' }}>
                Ghi Nhận Xuất Kho / Hao Hụt Bếp
              </h3>
              <button type="button" onClick={() => setIsWasteModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmitWaste}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Tên nguyên liệu / Thành phẩm:</label>
                  <input
                    type="text"
                    value={wasteItemName}
                    onChange={e => setWasteItemName(e.target.value)}
                    className="form-input"
                    placeholder="VD: Thịt bò thăn (kg), Trứng gà, Rau thơm..."
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Số lượng xuất / hao hụt:</label>
                  <input
                    type="text"
                    value={wasteQty}
                    onChange={e => setWasteQty(e.target.value)}
                    className="form-input"
                    placeholder="VD: 2 kg, 5 phần..."
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Lý do:</label>
                  <select value={wasteReason} onChange={e => setWasteReason(e.target.value)} className="form-select">
                    <option value="Xuất nguyên liệu chế biến trong ca">Xuất nguyên liệu chế biến trong ca</option>
                    <option value="Hao hụt sơ chế / Hư hỏng tự nhiên">Hao hụt sơ chế / Hư hỏng tự nhiên</option>
                    <option value="Làm lại món đổi cho khách">Làm lại món đổi cho khách</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsWasteModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu phiếu xuất / hao hụt</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
