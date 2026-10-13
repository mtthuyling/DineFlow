import React, { useState } from 'react';
import { SoDoBanAn } from './SoDoBanAn';
import { DanhSachDonHang } from './DanhSachDonHang';
import { Order } from '../../types';
import { ThanhToanDonHangModal } from '../customer/ThanhToanDonHangModal';
import { LayoutGrid, ListOrdered, Bell } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';

interface GiaoDienNhanVienProps {
  onOpenCallInbox: () => void;
}

export const GiaoDienNhanVien: React.FC<GiaoDienNhanVienProps> = ({ onOpenCallInbox }) => {
  const [activeTab, setActiveTab] = useState<'floor' | 'orders'>('floor');
  const [orderForPayment, setOrderForPayment] = useState<Order | null>(null);
  const { staffCalls } = useRestaurant();
  const { activeBranchId } = useAuth();

  const pendingCalls = staffCalls.filter(c => c.branchId === activeBranchId && c.status === 'pending');

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))', background: '#faf7f2', paddingBottom: '40px' }}>
      {/* Sub-header Tabs for Staff */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid var(--border-light)',
          padding: '10px 0',
        }}
      >
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setActiveTab('floor')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 18px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.88rem',
                fontWeight: activeTab === 'floor' ? 800 : 600,
                background: activeTab === 'floor' ? 'var(--primary)' : '#f8fafc',
                color: activeTab === 'floor' ? '#ffffff' : 'var(--text-main)',
                border: activeTab === 'floor' ? 'none' : '1px solid var(--border-light)',
                transition: 'all 0.15s ease',
              }}
            >
              <LayoutGrid size={16} />
              <span>Sơ Đồ Bàn (Floor Plan)</span>
            </button>

            <button
              onClick={() => setActiveTab('orders')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 18px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.88rem',
                fontWeight: activeTab === 'orders' ? 800 : 600,
                background: activeTab === 'orders' ? 'var(--primary)' : '#f8fafc',
                color: activeTab === 'orders' ? '#ffffff' : 'var(--text-main)',
                border: activeTab === 'orders' ? 'none' : '1px solid var(--border-light)',
                transition: 'all 0.15s ease',
              }}
            >
              <ListOrdered size={16} />
              <span>Danh Sách Đơn Hàng</span>
            </button>
          </div>

          {/* Quick Alert Bell */}
          {pendingCalls.length > 0 && (
            <button
              onClick={onOpenCallInbox}
              className="btn btn-primary btn-sm"
              style={{ background: '#ef4444', border: 'none' }}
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
