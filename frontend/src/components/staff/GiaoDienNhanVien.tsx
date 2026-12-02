import React, { useState, useEffect, useRef } from 'react';
import { SoDoBanAn } from './SoDoBanAn';
import { DanhSachDonHang } from './DanhSachDonHang';
import { Order, StaffCallType } from '../../types';
import { ThanhToanDonHangModal } from '../customer/ThanhToanDonHangModal';
import { LayoutGrid, ListOrdered, Bell, Utensils, CheckCircle, X, Receipt } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { soundEffects } from '../../utils/hieuUngAmThanh';
import { formatSTT } from '../../utils/dinhDang';
import { printOrderReceipt } from '../../utils/inHoaDon';

interface StaffPopupAlert {
  id: string;
  kind: 'call' | 'ready' | 'paid' | 'new_order';
  title: string;
  body: string;
  createdAt: number;
}

const CALL_TYPE_LABEL: Record<StaffCallType, string> = {
  call_waiter: 'Gọi nhân viên phục vụ',
  request_water: 'Xin thêm nước uống',
  request_utensils: 'Xin thêm chén đũa / khăn giấy',
  request_bill: 'Yêu cầu tính tiền',
  other: 'Yêu cầu hỗ trợ khác',
};

interface GiaoDienNhanVienProps {
  onOpenCallInbox: () => void;
}

export const GiaoDienNhanVien: React.FC<GiaoDienNhanVienProps> = ({ onOpenCallInbox }) => {
  const [activeTab, setActiveTab] = useState<'floor' | 'orders'>('floor');
  const [orderForPayment, setOrderForPayment] = useState<Order | null>(null);
  const { staffCalls, orders, branches } = useRestaurant();
  const { activeBranchId } = useAuth();
  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  const [alerts, setAlerts] = useState<StaffPopupAlert[]>([]);
  const seenCallIdsRef = useRef<Set<string> | null>(null);
  const prevOrderSnapshotRef = useRef<Map<string, { status: string; readyCount: number }> | null>(null);

  const pushAlert = (_alert: Omit<StaffPopupAlert, 'id' | 'createdAt'>) => {
    // Đã ẩn toàn bộ popup thông báo realtime nổi trên giao diện theo yêu cầu
  };

  // 1. Nổi thông báo realtime khi có khách gọi nhân viên mới
  useEffect(() => {
    const branchPendingCalls = staffCalls.filter(
      c => c.branchId === activeBranchId && c.status === 'pending'
    );
    if (seenCallIdsRef.current === null) {
      seenCallIdsRef.current = new Set(branchPendingCalls.map(c => c.id));
      return;
    }
    const newCalls = branchPendingCalls.filter(c => !seenCallIdsRef.current!.has(c.id));
    if (newCalls.length > 0) {
      soundEffects.playCallStaff();
      newCalls.forEach(call => {
        seenCallIdsRef.current!.add(call.id);
        // Nếu khách gọi yêu cầu thanh toán -> tự động in phiếu tạm tính tại máy Nhân viên / POS
        if (call.type === 'request_bill') {
          const tableOrder = orders.find(
            o =>
              o.branchId === activeBranchId &&
              o.status !== 'paid' &&
              o.status !== 'cancelled' &&
              (o.tableId === call.tableId || Boolean(o.mergedTableIds?.includes(call.tableId)))
          );
          if (tableOrder) {
            printOrderReceipt(tableOrder, { branch: activeBranch, receiptType: 'provisional' });
          }
        }
        pushAlert({
          kind: 'call',
          title: `🔔 ${call.tableName} đang gọi phục vụ!`,
          body: `${CALL_TYPE_LABEL[call.type] || 'Yêu cầu hỗ trợ'}${call.note ? ` — "${call.note}"` : ''}`,
        });
      });
    }
  }, [staffCalls, activeBranchId]);

  // 2. Nổi thông báo realtime khi Bếp nấu xong món, có đơn mới hoặc khách vừa tự thanh toán xong
  useEffect(() => {
    const branchOrders = orders.filter(o => o.branchId === activeBranchId);
    if (prevOrderSnapshotRef.current === null) {
      const initMap = new Map<string, { status: string; readyCount: number }>();
      branchOrders.forEach(o => {
        initMap.set(o.id, {
          status: o.status,
          readyCount: o.items.filter(i => i.status === 'ready').length,
        });
      });
      prevOrderSnapshotRef.current = initMap;
      return;
    }

    const prevMap = prevOrderSnapshotRef.current;
    const nextMap = new Map<string, { status: string; readyCount: number }>();

    branchOrders.forEach(o => {
      const readyCount = o.items.filter(i => i.status === 'ready').length;
      nextMap.set(o.id, { status: o.status, readyCount });
      const prev = prevMap.get(o.id);

      if (!prev && o.status !== 'paid' && o.status !== 'cancelled') {
        soundEffects.playOrderPlaced();
        pushAlert({
          kind: 'new_order',
          title: `📝 Đơn mới ${formatSTT(o.sequenceNumber)} — ${o.tableName}`,
          body: `Khách vừa đặt ${o.items.length} món mới.`,
        });
        return;
      }

      if (prev) {
        // Bếp vừa báo xong món (từng món hoặc cả đơn) -> nhắc nhân viên ra quầy bếp bưng món
        if (readyCount > prev.readyCount || (o.status === 'item_completed' && prev.status !== 'item_completed')) {
          soundEffects.playKitchenAlert();
          const readyNames = o.items
            .filter(i => i.status === 'ready')
            .map(i => `${i.quantity}x ${i.name}`)
            .slice(0, 2)
            .join(', ');
          pushAlert({
            kind: 'ready',
            title: `🍽️ Bếp đã nấu xong món cho ${o.tableName}!`,
            body: readyNames
              ? `Đơn ${formatSTT(o.sequenceNumber)}: ${readyNames} — Ra lấy món đem phục vụ ngay.`
              : `Đơn ${formatSTT(o.sequenceNumber)} đã sẵn sàng mang ra bàn.`,
          });
        }

        // Khách vừa tự thanh toán xong -> tự động in hóa đơn tại quầy Nhân viên / POS
        if (o.status === 'paid' && prev.status !== 'paid') {
          soundEffects.playPaymentSuccess();
          printOrderReceipt(o, { branch: activeBranch, paymentMethod: o.paymentMethod, receiptType: 'paid' });
          pushAlert({
            kind: 'paid',
            title: `✅ ${o.tableName} đã thanh toán xong!`,
            body: `Đơn ${formatSTT(o.sequenceNumber)} hoàn tất — Bàn đã tự động chuyển sang TRỐNG.`,
          });
        }
      }
    });

    prevOrderSnapshotRef.current = nextMap;
  }, [orders, activeBranchId]);

  const pendingCalls = staffCalls.filter(c => c.branchId === activeBranchId && c.status === 'pending');

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))', background: '#FCF9EA', paddingBottom: '40px', position: 'relative' }}>
      {/* Khung thông báo nổi realtime cho Nhân viên phục vụ (Yêu cầu khách / Món bếp xong / Thanh toán xong) */}
      {alerts.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: '76px',
            right: '14px',
            zIndex: 1200,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            width: 'min(360px, calc(100vw - 28px))',
          }}
        >
          {alerts.map(alert => {
            const palette =
              alert.kind === 'call'
                ? { bg: '#fef2f2', border: '#ef4444', title: '#991b1b', icon: <Bell size={18} color="#dc2626" className="pulse-animation" /> }
                : alert.kind === 'ready'
                ? { bg: '#ecfdf5', border: '#10b981', title: '#065f46', icon: <Utensils size={18} color="#059669" /> }
                : alert.kind === 'paid'
                ? { bg: '#f0fdf4', border: '#16a34a', title: '#166534', icon: <CheckCircle size={18} color="#16a34a" /> }
                : { bg: '#FCF9EA', border: '#DB9558', title: '#533416', icon: <Receipt size={18} color="#DB9558" /> };

            return (
              <div
                key={alert.id}
                onClick={() => {
                  if (alert.kind === 'call') {
                    onOpenCallInbox();
                  } else if (alert.kind === 'ready' || alert.kind === 'new_order') {
                    setActiveTab('orders');
                  } else if (alert.kind === 'paid') {
                    setActiveTab('floor');
                  }
                  setAlerts(prev => prev.filter(a => a.id !== alert.id));
                }}
                style={{
                  background: palette.bg,
                  border: `1.5px solid ${palette.border}`,
                  borderRadius: '14px',
                  padding: '12px 14px',
                  boxShadow: '0 10px 26px rgba(15, 23, 42, 0.16)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  cursor: 'pointer',
                  animation: 'fadeIn 0.2s ease-out',
                }}
              >
                <div style={{ marginTop: '2px', flexShrink: 0 }}>{palette.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: palette.title, lineHeight: 1.3 }}>
                    {alert.title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: '3px', lineHeight: 1.4 }}>
                    {alert.body}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setAlerts(prev => prev.filter(a => a.id !== alert.id));
                  }}
                  style={{ padding: '2px', color: '#64748b', flexShrink: 0 }}
                  aria-label="Đóng thông báo"
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Sub-header Tabs for Staff */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid var(--border-light)',
          padding: '10px 0',
        }}
      >
        <div className="container df-staff-subbar">
          <div className="df-staff-tabs">
            <button
              onClick={() => setActiveTab('floor')}
              className="df-staff-tab-btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.84rem',
                fontWeight: activeTab === 'floor' ? 800 : 600,
                background: activeTab === 'floor' ? 'var(--primary)' : '#f8fafc',
                color: activeTab === 'floor' ? '#ffffff' : 'var(--text-main)',
                border: activeTab === 'floor' ? 'none' : '1px solid var(--border-light)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              <LayoutGrid size={15} />
              <span>Sơ Đồ Bàn</span>
            </button>

            <button
              onClick={() => setActiveTab('orders')}
              className="df-staff-tab-btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.84rem',
                fontWeight: activeTab === 'orders' ? 800 : 600,
                background: activeTab === 'orders' ? 'var(--primary)' : '#f8fafc',
                color: activeTab === 'orders' ? '#ffffff' : 'var(--text-main)',
                border: activeTab === 'orders' ? 'none' : '1px solid var(--border-light)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              <ListOrdered size={15} />
              <span>Danh Sách Đơn Hàng</span>
            </button>
          </div>

          {/* Quick Alert Bell */}
          {pendingCalls.length > 0 && (
            <button
              onClick={onOpenCallInbox}
              className="btn btn-primary btn-sm"
              style={{ background: '#ef4444', border: 'none', whiteSpace: 'nowrap' }}
            >
              <Bell size={14} className="pulse-animation" />
              <span>{pendingCalls.length} bàn đang gọi phục vụ!</span>
            </button>
          )}
        </div>
      </div>

      {/* Main View Area */}
      {activeTab === 'floor' ? (
        <SoDoBanAn
          onOpenPaymentForOrder={ord => setOrderForPayment(ord)}
        />
      ) : (
        <DanhSachDonHang
          onOpenPayment={ord => setOrderForPayment(ord)}
        />
      )}

      {/* Modal Thanh toán tại bàn */}
      {orderForPayment && (
        <ThanhToanDonHangModal
          isOpen={!!orderForPayment}
          onClose={() => setOrderForPayment(null)}
          order={orderForPayment}
        />
      )}
    </div>
  );
};
