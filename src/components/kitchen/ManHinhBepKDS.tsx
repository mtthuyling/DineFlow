import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Order, OrderItemStatus } from '../../types';
import { formatSTT, formatTime, getElapsedTimeMinutes } from '../../utils/dinhDang';
import {
  ChefHat,
  Clock,
  CheckCircle,
  Volume2,
  RotateCcw,
  Sparkles,
  Flame,
  X,
} from 'lucide-react';
import { soundEffects } from '../../utils/hieuUngAmThanh';

export const ManHinhBepKDS: React.FC = () => {
  const { orders, updateOrderItemStatus, updateOrderStatus } = useRestaurant();
  const { activeBranchId } = useAuth();

  // Tab hiển thị: Đang chế biến (mặc định) hoặc Lịch sử vừa hoàn thành
  const [activeTab, setActiveTab] = useState<'working' | 'history'>('working');

  // Chế độ tự động biến mất món đã nấu xong (mặc định: BẬT)
  const [hideCompletedItems, setHideCompletedItems] = useState(true);

  // Toast thông báo ngắn khi món/phiếu hoàn thành
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3500);
  };

  // 1. Danh sách các đơn còn CẦN BẾP CHẾ BIẾN (Chưa xong toàn bộ và còn món đang chờ/đang nấu)
  // Khi hoàn thành hết món, đơn sẽ tự động BIẾN MẤT LUÔN khỏi danh sách này!
  const activeWorkingOrders = orders.filter(o => {
    if (o.branchId !== activeBranchId) return false;
    if (o.status === 'pending_confirm' || o.status === 'paid' || o.status === 'cancelled') return false;

    // Nếu đơn đã đánh dấu xong món toàn bộ / đang phục vụ / đã phục vụ -> biến mất khỏi bếp
    if (o.status === 'item_completed' || o.status === 'serving' || o.status === 'served') return false;

    // Đơn chỉ hiển thị trên bếp nếu còn ít nhất 1 món ở trạng thái 'pending' hoặc 'preparing'
    const hasRemainingItems = o.items.some(
      item => item.status === 'pending' || item.status === 'preparing'
    );
    return hasRemainingItems;
  });

  // 2. Danh sách các đơn BẾP ĐÃ HOÀN THÀNH (Dùng cho tab Lịch sử để kiểm tra lại nếu cần)
  const completedKitchenOrders = orders.filter(o => {
    if (o.branchId !== activeBranchId) return false;
    if (o.status === 'cancelled') return false;

    // Đơn đã xong món hoặc toàn bộ món đã ready/served
    const isCompleted =
      o.status === 'item_completed' ||
      o.status === 'serving' ||
      o.status === 'served' ||
      o.items.every(i => i.status === 'ready' || i.status === 'served');

    return isCompleted;
  });

  // Phân nhóm đơn đang làm việc:
  // - Cột 1: Chờ chế biến (tất cả các món chưa xong đều đang là 'pending' hoặc đơn mới nhận)
  // - Cột 2: Đang nấu trên bếp (có ít nhất 1 món đang 'preparing')
  const pendingOrders = activeWorkingOrders.filter(
    o => o.items.filter(i => i.status === 'pending' || i.status === 'preparing').every(i => i.status === 'pending')
  );
  const cookingOrders = activeWorkingOrders.filter(
    o => o.items.some(i => i.status === 'preparing')
  );

  // Bắt đầu nấu toàn bộ món trong phiếu
  const handleStartAll = (order: Order) => {
    order.items.forEach(item => {
      if (item.status === 'pending') {
        updateOrderItemStatus(order.id, item.id, 'preparing');
      }
    });
    updateOrderStatus(order.id, 'preparing');
    showToast(`🍳 Đã bắt đầu nấu toàn bộ món của Đơn ${formatSTT(order.sequenceNumber)} (${order.tableName})`);
  };

  // Hoàn thành toàn bộ phiếu này -> Phiếu biến mất luôn khỏi màn hình bếp!
  const handleCompleteAll = (order: Order) => {
    order.items.forEach(item => {
      if (item.status !== 'ready' && item.status !== 'served') {
        updateOrderItemStatus(order.id, item.id, 'ready');
      }
    });
    updateOrderStatus(order.id, 'item_completed');
    soundEffects.playKitchenAlert();
    showToast(`✨ Đã hoàn thành toàn bộ Đơn ${formatSTT(order.sequenceNumber)} (${order.tableName})! Phiếu đã chuyển ra quầy phục vụ.`);
  };

  // Đổi trạng thái từng món: pending -> preparing -> ready (Xong món thì biến mất luôn)
  const handleToggleItemStatus = (order: Order, itemId: string, currentStatus: OrderItemStatus, itemName: string) => {
    if (currentStatus === 'pending') {
      updateOrderItemStatus(order.id, itemId, 'preparing');
      showToast(`🍳 Bắt đầu nấu: ${itemName}`);
    } else if (currentStatus === 'preparing') {
      updateOrderItemStatus(order.id, itemId, 'ready');
      soundEffects.playKitchenAlert();

      // Kiểm tra xem đây có phải là món cuối cùng chưa hoàn thành không
      const remainingUnfinished = order.items.filter(
        i => i.id !== itemId && (i.status === 'pending' || i.status === 'preparing')
      );

      if (remainingUnfinished.length === 0) {
        showToast(`🎉 Món cuối cùng [${itemName}] đã xong! Toàn bộ Đơn ${formatSTT(order.sequenceNumber)} đã hoàn tất và biến mất khỏi bếp.`);
      } else {
        showToast(`✓ Đã xong món: [${itemName}] (Món đã hoàn thành và biến mất khỏi phiếu)`);
      }
    }
  };

  // Hoàn tác đưa đơn trở lại bếp nấu (từ tab Lịch sử)
  const handleReopenOrder = (order: Order) => {
    order.items.forEach(item => {
      updateOrderItemStatus(order.id, item.id, 'preparing');
    });
    updateOrderStatus(order.id, 'preparing');
    showToast(`↩ Đã khôi phục Đơn ${formatSTT(order.sequenceNumber)} (${order.tableName}) về màn hình bếp!`);
  };

  // Render một Ticket trên màn hình Bếp
  const renderTicket = (order: Order, isHistoryView = false) => {
    const elapsed = getElapsedTimeMinutes(order.createdAt);
    const isOverdue = elapsed > 15;

    // Nếu hideCompletedItems bật và đang ở màn hình làm việc: ẩn các món đã xong (ready/served)
    const itemsToDisplay = isHistoryView || !hideCompletedItems
      ? order.items
      : order.items.filter(i => i.status === 'pending' || i.status === 'preparing');

    const doneCount = order.items.filter(i => i.status === 'ready' || i.status === 'served').length;
    const totalCount = order.items.length;

    return (
      <div
        key={order.id}
        style={{
          background: isHistoryView ? '#1e293b' : '#1e293b',
          borderRadius: 'var(--radius-lg)',
          border: isHistoryView ? '1.5px solid #10b981' : isOverdue ? '2px solid #ef4444' : '1px solid #334155',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 8px 16px rgba(0, 0, 0, 0.25)',
          color: '#ffffff',
          marginBottom: '16px',
          transition: 'all 0.25s ease',
        }}
      >
        {/* Ticket Header */}
        <div
          style={{
            padding: '12px 16px',
            background: isHistoryView ? '#064e3b' : isOverdue ? '#991b1b' : '#0f172a',
            borderBottom: '1px solid #334155',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#f59e0b' }}>
                {formatSTT(order.sequenceNumber)}
              </span>
              <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                {order.tableName}
              </span>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
              Phiếu lúc: {formatTime(order.createdAt)}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Tiến độ món đã hoàn thành */}
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 'var(--radius-full)',
                background: doneCount === totalCount ? '#065f46' : '#334155',
                color: doneCount === totalCount ? '#a7f3d0' : '#cbd5e1',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              {doneCount}/{totalCount} món xong
            </div>

            {/* Đồng hồ đếm thời gian */}
            {!isHistoryView && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-full)',
                  background: isOverdue ? '#ef4444' : '#1e293b',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: '#ffffff',
                }}
              >
                <Clock size={13} />
                <span>{elapsed}p</span>
              </div>
            )}
          </div>
        </div>

        {/* Danh sách món ăn trong Ticket */}
        <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {itemsToDisplay.length === 0 ? (
            <div style={{ padding: '16px', textAlign: 'center', color: '#a7f3d0', background: '#064e3b', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', fontWeight: 700 }}>
              ✓ Tất cả món trong phiếu đã hoàn thành!
            </div>
          ) : (
            itemsToDisplay.map((item, idx) => {
              const isItemDone = item.status === 'ready' || item.status === 'served';
              const isItemCooking = item.status === 'preparing';

              return (
                <div
                  key={item.id || idx}
                  style={{
                    background: isItemDone ? '#0f291e' : isItemCooking ? '#1e3a5f' : '#334155',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    border: isItemDone ? '1px solid #10b981' : isItemCooking ? '1px solid #3b82f6' : '1px solid #475569',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          background: '#f59e0b',
                          color: '#0f172a',
                          fontWeight: 900,
                          fontSize: '0.85rem',
                          padding: '2px 8px',
                          borderRadius: '4px',
                        }}
                      >
                        ×{item.quantity}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                        {item.name}
                      </span>
                    </div>

                    {/* Tùy chỉnh size & topping */}
                    {(item.selectedSize || item.selectedToppings.length > 0) && (
                      <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: '3px' }}>
                        {item.selectedSize && `Size: ${item.selectedSize.name}`}
                        {item.selectedToppings.length > 0 && ` + ${item.selectedToppings.map(t => t.name).join(', ')}`}
                      </div>
                    )}

                    {/* Ghi chú đặc biệt / Bỏ nguyên liệu (Dị ứng) */}
                    {(item.note || item.removedIngredients.length > 0) && (
                      <div style={{ fontSize: '0.78rem', color: '#f87171', fontWeight: 700, marginTop: '3px' }}>
                        {item.removedIngredients.length > 0 && `⚠️ BỎ: ${item.removedIngredients.join(', ')} `}
                        {item.note && `⚠️ GHI CHÚ: "${item.note}"`}
                      </div>
                    )}
                  </div>

                  {/* Nút bấm trạng thái từng món */}
                  {!isHistoryView && (
                    <div>
                      {item.status === 'pending' && (
                        <button
                          onClick={() => handleToggleItemStatus(order, item.id, item.status, item.name)}
                          style={{
                            background: '#3b82f6',
                            color: '#ffffff',
                            padding: '6px 12px',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Bấm để bắt đầu nấu món này"
                        >
                          <Flame size={13} />
                          <span>Bắt đầu</span>
                        </button>
                      )}
                      {item.status === 'preparing' && (
                        <button
                          onClick={() => handleToggleItemStatus(order, item.id, item.status, item.name)}
                          style={{
                            background: '#10b981',
                            color: '#ffffff',
                            padding: '6px 14px',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
                          }}
                          title="Bấm để hoàn thành món (Món sẽ biến mất khỏi phiếu)"
                        >
                          <CheckCircle size={14} />
                          <span>✓ Xong món</span>
                        </button>
                      )}
                      {isItemDone && (
                        <span style={{ color: '#10b981', fontWeight: 800, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle size={15} /> Đã xong
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Ticket Footer Action */}
        <div style={{ padding: '12px 14px', background: '#0f172a', borderTop: '1px solid #334155', display: 'flex', gap: '8px' }}>
          {isHistoryView ? (
            <button
              onClick={() => handleReopenOrder(order)}
              style={{
                flex: 1,
                background: '#3b82f6',
                color: '#ffffff',
                padding: '9px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 700,
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <RotateCcw size={14} />
              <span>↩ Khôi phục về bếp</span>
            </button>
          ) : order.items.filter(i => i.status === 'pending' || i.status === 'preparing').every(i => i.status === 'pending') ? (
            <button
              onClick={() => handleStartAll(order)}
              style={{
                flex: 1,
                background: '#3b82f6',
                color: '#ffffff',
                padding: '10px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 800,
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Flame size={15} />
              <span>Nấu tất cả các món</span>
            </button>
          ) : (
            <button
              onClick={() => handleCompleteAll(order)}
              style={{
                flex: 1,
                background: '#10b981',
                color: '#ffffff',
                padding: '10px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 800,
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: '0 2px 10px rgba(16, 185, 129, 0.3)',
              }}
              title="Bấm để hoàn thành phiếu và phiếu biến mất khỏi màn hình bếp"
            >
              <Sparkles size={15} />
              <span>✓ Hoàn thành toàn bộ phiếu này</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))', background: '#09130e', color: '#ffffff', padding: '20px 0' }}>
      <div className="container">
        {/* Banner Toast thông báo hoàn thành */}
        {toastMessage && (
          <div
            style={{
              position: 'fixed',
              top: '75px',
              right: '24px',
              zIndex: 9999,
              background: '#064e3b',
              border: '1.5px solid #10b981',
              color: '#ffffff',
              padding: '12px 18px',
              borderRadius: 'var(--radius-md)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
              fontSize: '0.88rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              maxWidth: '420px',
              animation: 'fadeIn 0.2s ease',
            }}
          >
            <span>{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer', padding: 0 }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* KDS Header Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '14px',
            background: '#13281d',
            padding: '14px 20px',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid #1f4231',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: '#f59e0b',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChefHat size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#ffffff', margin: 0 }}>
                Hệ Thống Màn Hình Bếp KDS (Kitchen Display System)
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: 0 }}>
                Cập nhật tự động thời gian thực • Món & Phiếu hoàn thành sẽ biến mất ngay lập tức
              </p>
            </div>
          </div>

          {/* Công cụ & Bộ lọc Header */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            {/* Chuyển đổi Tab: Đang làm việc vs Lịch sử đã xong */}
            <div style={{ display: 'flex', background: '#09130e', borderRadius: 'var(--radius-full)', padding: '3px', border: '1px solid #1f4231' }}>
              <button
                onClick={() => setActiveTab('working')}
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  background: activeTab === 'working' ? 'var(--primary)' : 'transparent',
                  color: '#ffffff',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                🍳 Đang làm ({activeWorkingOrders.length})
              </button>
              <button
                onClick={() => setActiveTab('history')}
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  background: activeTab === 'history' ? '#10b981' : 'transparent',
                  color: '#ffffff',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                ✓ Đã hoàn thành ({completedKitchenOrders.length})
              </button>
            </div>

            {/* Công tắc Bật/Tắt biến mất món đã xong */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#cbd5e1',
                cursor: 'pointer',
                background: '#09130e',
                padding: '6px 12px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid #1f4231',
              }}
            >
              <input
                type="checkbox"
                checked={hideCompletedItems}
                onChange={e => setHideCompletedItems(e.target.checked)}
                style={{ accentColor: '#10b981', cursor: 'pointer' }}
              />
              <span>Ẩn món đã xong</span>
            </label>

            {/* Nút thử chuông */}
            <button
              onClick={() => soundEffects.playKitchenAlert()}
              className="btn btn-secondary btn-sm"
              style={{ background: '#1e3a5f', color: '#ffffff', border: 'none', borderRadius: 'var(--radius-full)' }}
              title="Thử âm thanh chuông báo bếp"
            >
              <Volume2 size={15} /> <span>Chuông báo</span>
            </button>
          </div>
        </div>

        {/* Nội dung theo Tab */}
        {activeTab === 'working' ? (
          <div>
            {activeWorkingOrders.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '80px 20px',
                  background: '#13281d',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid #1f4231',
                }}
              >
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: '#064e3b',
                    color: '#10b981',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px auto',
                  }}
                >
                  <CheckCircle size={36} />
                </div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#ffffff', marginBottom: '8px' }}>
                  Bếp Hiện Đang Trống - Toàn Bộ Món Đã Hoàn Thành!
                </h3>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '480px', margin: '0 auto' }}>
                  Không còn món nào đang chờ hoặc đang nấu. Tất cả các phiếu đã hoàn tất và biến mất khỏi bếp để phục vụ mang ra bàn.
                </p>
              </div>
            ) : (
              /* 2 Cột KDS Trực Quan: Cột 1 Chờ chế biến, Cột 2 Đang nấu */
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: '20px',
                }}
              >
                {/* Cột 1: Chờ chế biến */}
                <div>
                  <div
                    style={{
                      background: '#854d0e',
                      color: '#fef08a',
                      padding: '12px 18px',
                      borderRadius: 'var(--radius-md)',
                      fontWeight: 900,
                      fontSize: '0.95rem',
                      marginBottom: '14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Clock size={16} />
                      <span>🟡 CHỜ CHẾ BIẾN</span>
                    </div>
                    <span>{pendingOrders.length} phiếu</span>
                  </div>

                  {pendingOrders.length === 0 ? (
                    <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', background: '#0f172a', borderRadius: 'var(--radius-md)', border: '1px dashed #334155' }}>
                      Không có phiếu chờ
                    </div>
                  ) : (
                    pendingOrders.map(order => renderTicket(order))
                  )}
                </div>

                {/* Cột 2: Đang nấu trên bếp */}
                <div>
                  <div
                    style={{
                      background: '#1e40af',
                      color: '#bfdbfe',
                      padding: '12px 18px',
                      borderRadius: 'var(--radius-md)',
                      fontWeight: 900,
                      fontSize: '0.95rem',
                      marginBottom: '14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Flame size={16} />
                      <span>🔵 ĐANG NẤU TRÊN BẾP</span>
                    </div>
                    <span>{cookingOrders.length} phiếu</span>
                  </div>

                  {cookingOrders.length === 0 ? (
                    <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', background: '#0f172a', borderRadius: 'var(--radius-md)', border: '1px dashed #334155' }}>
                      Không có món đang nấu
                    </div>
                  ) : (
                    cookingOrders.map(order => renderTicket(order))
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Tab Lịch sử đã hoàn thành (Xem lại & Có thể khôi phục nếu lỡ bấm nhầm) */
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                  Lịch Sử Các Phiếu Bếp Vừa Hoàn Thành
                </h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '2px 0 0 0' }}>
                  Các phiếu đã nấu xong và chuyển ra quầy phục vụ. Bạn có thể bấm "Khôi phục" nếu lỡ tay bấm nhầm.
                </p>
              </div>
            </div>

            {completedKitchenOrders.length === 0 ? (
              <div style={{ padding: '50px', textAlign: 'center', color: '#64748b', background: '#0f172a', borderRadius: 'var(--radius-md)' }}>
                Chưa có phiếu hoàn thành nào trong ca làm hiện tại.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                  gap: '16px',
                }}
              >
                {completedKitchenOrders.map(order => renderTicket(order, true))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
