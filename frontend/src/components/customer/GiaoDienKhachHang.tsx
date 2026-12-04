import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { TuyChonMonAnModal } from './TuyChonMonAnModal';
import { GioHangModal } from './GioHangModal';
import { TheoDoiDonHang } from './TheoDoiDonHang';
import { GoiPhucVuModal } from './GoiPhucVuModal';
import { ThanhToanDonHangModal } from './ThanhToanDonHangModal';
import { DanhGiaDichVuModal } from './DanhGiaDichVuModal';
import { HoiVienModal } from './HoiVienModal';
import { TroLyAmThucAI } from './TroLyAmThucAI';
import { GoiYChiNhanhGanNhatModal } from './GoiYChiNhanhGanNhatModal';
import { ChinhSuaAnhMonModal } from '../common/ChinhSuaAnhMonModal';
import { QuetMaQrModal } from '../auth/QuetMaQrModal';
import { TrangChuKhachHang } from './TrangChuKhachHang';
import { TrangThucDon } from './TrangThucDon';
import { TrangUuDai } from './TrangUuDai';
import { TrangCuaHang } from './TrangCuaHang';
import { MenuItem, Order, OrderItem } from '../../types';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import {
  ShoppingBag,
  Bell,
  Clock,
  MapPin,
  Award,
  ChevronRight,
  Navigation,
  X,
  Home,
  UtensilsCrossed,
  Package,
  User,
  QrCode,
} from 'lucide-react';
import './ThanhCongCuKhachHang.css';
import './TrangChuHero.css';

export const GiaoDienKhachHang: React.FC = () => {
  const {
    branches,
    categories,
    menuItems,
    vouchers,
    tables,
    orders,
    reviews,
    activeTableId,
    setActiveTableId,
    syncTransferredTableId,
    placeOrder,
    cancelOrder,
    updateMenuItem,
  } = useRestaurant();

  const { activeBranchId, setActiveBranchId, currentMember, currentUser } = useAuth();
  const canEditDishImage = currentUser?.role === 'admin' || currentUser?.role === 'manager';

  // State cục bộ
  const [selectedCategoryId, setSelectedCategoryId] = useState('cat-all');
  const [searchQuery, setSearchQuery] = useState('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under50' | '50to100' | 'above100'>('all');
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<MenuItem | null>(null);
  const [editingImageItem, setEditingImageItem] = useState<MenuItem | null>(null);
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCallStaffOpen, setIsCallStaffOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [paidOrderForReview, setPaidOrderForReview] = useState<Order | null>(() => {
    try {
      const raw = sessionStorage.getItem('df_paid_order_for_review');
      return raw ? (JSON.parse(raw) as Order) : null;
    } catch {
      return null;
    }
  });
  const promptedReviewOrderIdRef = useRef<string | null>(null);
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [isMemberAuthOpen, setIsMemberAuthOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [autoRequestLocation, setAutoRequestLocation] = useState(false);
  const [showLocationPrompt, setShowLocationPrompt] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      // Nếu khách quét QR trực tiếp tại bàn (đã có ?branch=...) thì không hiện banner gợi ý tự động
      if (params.get('branch')) return false;
      return sessionStorage.getItem('df_dismiss_location_prompt') !== '1';
    } catch {
      return true;
    }
  });
  const [viewMode, setViewMode] = useState<'home' | 'menu' | 'promos' | 'stores' | 'tracking'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('table') ? 'menu' : 'home';
    } catch {
      return 'home';
    }
  });
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [tableGateIntent, setTableGateIntent] = useState<null | 'cart' | 'orders'>(null);
  const [pendingAfterQr, setPendingAfterQr] = useState<null | 'cart' | 'orders'>(null);
  const [qrInvalidMessage, setQrInvalidMessage] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qrTable = params.get('table')?.trim();
      const qrBranch = params.get('branch')?.trim();
      if (!qrTable && !qrBranch) return null;
      if (qrBranch && !branches.some(b => b.id === qrBranch)) {
        return `Mã QR chứa chi nhánh không hợp lệ ("${qrBranch}"). Vui lòng quét lại mã QR đặt trên bàn!`;
      }
      if (qrTable) {
        const matched = tables.find(t => t.id === qrTable);
        if (!matched) {
          return `Mã QR không tìm thấy bàn "${qrTable}". Vui lòng quét lại mã QR đúng trên bàn!`;
        }
        if (qrBranch && matched.branchId !== qrBranch) {
          return `Mã QR không khớp bàn "${matched.name}" với chi nhánh đã chọn. Vui lòng quét lại mã QR tại bàn!`;
        }
      }
      return null;
    } catch {
      return null;
    }
  });
  const [hasBoundTable, setHasBoundTable] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qrTable = params.get('table')?.trim();
      const qrBranch = params.get('branch')?.trim();
      if (qrTable) {
        const matched = tables.find(t => t.id === qrTable);
        if (matched && (!qrBranch || matched.branchId === qrBranch)) return true;
        return false;
      }
      return Boolean(activeTableId) && sessionStorage.getItem('df_qr_table_bound') === 'true';
    } catch {
      return false;
    }
  });
  const [showQrNudge, setShowQrNudge] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('table') || sessionStorage.getItem('df_qr_table_bound') === 'true') return false;
      return sessionStorage.getItem('df_show_qr_nudge') === 'true';
    } catch {
      return false;
    }
  });
  const [trackedOrderId, setTrackedOrderId] = useState<string>(() => {
    try {
      return sessionStorage.getItem('df_tracked_order_id') || '';
    } catch {
      return '';
    }
  });
  const menuSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const openScanner = () => setIsQrScannerOpen(true);
    const onSwitchView = (ev: Event) => {
      const target = (ev as CustomEvent<'home' | 'menu' | 'promos' | 'stores' | 'tracking'>).detail;
      if (target === 'home' || target === 'menu' || target === 'promos' || target === 'stores' || target === 'tracking') {
        setViewMode(target);
        setIsCartOpen(false);
        setIsMemberAuthOpen(false);
        setTableGateIntent(null);
        if (target === 'home') {
          setSelectedCategoryId('cat-all');
          setSearchQuery('');
          setPriceFilter('all');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    const syncQrState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const bound = Boolean(params.get('table')) || sessionStorage.getItem('df_qr_table_bound') === 'true';
        setHasBoundTable(bound);
        if (bound) setShowQrNudge(false);
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener('df:open-qr-scanner', openScanner);
    window.addEventListener('df:qr-table-updated', syncQrState);
    window.addEventListener('df:customer-view', onSwitchView);
    return () => {
      window.removeEventListener('df:open-qr-scanner', openScanner);
      window.removeEventListener('df:qr-table-updated', syncQrState);
      window.removeEventListener('df:customer-view', onSwitchView);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('df:customer-view-changed', { detail: viewMode }));
  }, [viewMode]);

  const dismissQrNudge = () => {
    setShowQrNudge(false);
    try {
      sessionStorage.removeItem('df_show_qr_nudge');
    } catch {
      // ignore
    }
  };

  const handleOpenNearestBranch = (autoRequest = true) => {
    setAutoRequestLocation(autoRequest);
    setIsLocationModalOpen(true);
  };

  const handleDismissLocationPrompt = () => {
    setShowLocationPrompt(false);
    try {
      sessionStorage.setItem('df_dismiss_location_prompt', '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectSuggestedBranch = (branchId: string) => {
    setActiveBranchId(branchId);
    handleDismissLocationPrompt();
  };

  // Lấy bàn hiện tại (chỉ gắn khi có activeTableId hợp lệ — không tự gán nhầm sang Bàn 01/08)
  const matchedTable = activeTableId ? tables.find(t => t.id === activeTableId) : undefined;
  const currentTable = matchedTable || tables[0];
  const displayTableName = hasBoundTable && matchedTable ? matchedTable.name : 'Chưa xác nhận bàn';
  const currentBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  // Tìm đơn hàng đang hoạt động của bàn này (bao gồm hóa đơn tổng khi gộp bàn VÀ đơn khách vừa đặt dù nhân viên đã chuyển bàn)
  const activeOrder = useMemo(() => {
    if (hasBoundTable && matchedTable) {
      const byTable = orders.find(
        o =>
          o.status !== 'paid' &&
          o.status !== 'cancelled' &&
          ((matchedTable.currentOrderId && o.id === matchedTable.currentOrderId) ||
            o.tableId === matchedTable.id ||
            Boolean(o.mergedTableIds?.includes(matchedTable.id))),
      );
      if (byTable) return byTable;
    }
    if (trackedOrderId) {
      return orders.find(
        o => o.id === trackedOrderId && o.status !== 'paid' && o.status !== 'cancelled',
      );
    }
    return undefined;
  }, [orders, hasBoundTable, matchedTable, trackedOrderId]);

  // Đồng bộ tự động trackedOrderId và cập nhật bàn hiển thị khi nhân viên chuyển bàn cho khách
  useEffect(() => {
    if (activeOrder) {
      if (activeOrder.id !== trackedOrderId) {
        setTrackedOrderId(activeOrder.id);
        try {
          sessionStorage.setItem('df_tracked_order_id', activeOrder.id);
        } catch {
          // ignore storage errors
        }
      }
      const isSameTableOrMerged =
        activeOrder.tableId === activeTableId ||
        Boolean(activeTableId && activeOrder.mergedTableIds?.includes(activeTableId));
      if (!isSameTableOrMerged && activeOrder.tableId) {
        syncTransferredTableId(activeOrder.tableId);
        setHasBoundTable(true);
        try {
          sessionStorage.setItem('df_qr_table_bound', 'true');
          const url = new URL(window.location.href);
          url.searchParams.set('branch', activeOrder.branchId);
          url.searchParams.set('table', activeOrder.tableId);
          window.history.replaceState(null, '', `${url.pathname}${url.search}`);
        } catch {
          // ignore URL errors
        }
      }
    } else if (trackedOrderId) {
      const finished = orders.find(
        o => o.id === trackedOrderId && (o.status === 'paid' || o.status === 'cancelled'),
      );
      if (finished) {
        // Nếu đơn vừa được nhân viên xác nhận ĐÃ THANH TOÁN -> lưu lại để khách đánh giá ngay và tự mở popup đánh giá 1 lần
        if (finished.status === 'paid') {
          setPaidOrderForReview(finished);
          try {
            sessionStorage.setItem('df_paid_order_for_review', JSON.stringify(finished));
          } catch {
            // ignore storage errors
          }
          if (promptedReviewOrderIdRef.current !== finished.id) {
            promptedReviewOrderIdRef.current = finished.id;
            setIsPaymentOpen(false);
            setPaymentModalOrder(null);
            setIsReviewOpen(true);
          }
        }
        setTrackedOrderId('');
        try {
          sessionStorage.removeItem('df_tracked_order_id');
        } catch {
          // ignore storage errors
        }
      }
    }
  }, [activeOrder, activeTableId, orders, trackedOrderId, syncTransferredTableId]);

// Lọc món ăn theo danh mục, tìm kiếm, mức giá
const filteredMenuItems = useMemo(() => {
  return menuItems.filter(item => {
    // Danh mục
    if (selectedCategoryId !== 'cat-all' && item.categoryId !== selectedCategoryId) {
      return false;
    }
    // Tìm kiếm tên hoặc nguyên liệu
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(query);
      const matchDesc = item.description.toLowerCase().includes(query);
      const matchIng = item.ingredients.some(ing => ing.toLowerCase().includes(query));
      if (!matchName && !matchDesc && !matchIng) return false;
    }
    // Mức giá
    if (priceFilter === 'under50' && item.price >= 50000) return false;
    if (priceFilter === '50to100' && (item.price < 50000 || item.price > 100000)) return false;
    if (priceFilter === 'above100' && item.price <= 100000) return false;

    return true;
  });
}, [menuItems, selectedCategoryId, searchQuery, priceFilter]);

// Thêm vào giỏ
const handleAddToCart = (newItem: Omit<OrderItem, 'id' | 'status'>) => {
  const itemWithId: OrderItem = {
    ...newItem,
    id: `cart-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    status: 'pending',
  };
  setCartItems(prev => [...prev, itemWithId]);
};

const handleUpdateCartQuantity = (index: number, newQty: number) => {
  if (newQty <= 0) {
    handleRemoveCartItem(index);
    return;
  }
  const safeQty = Math.min(50, Math.max(1, Math.floor(newQty)));
  setCartItems(prev =>
    prev.map((item, idx) => (idx === index ? { ...item, quantity: safeQty } : item))
  );
};

const handleRemoveCartItem = (index: number) => {
  setCartItems(prev => prev.filter((_, idx) => idx !== index));
};

// Tiến hành đặt món (kiểm tra lại tình trạng bàn và tồn kho còn hàng trước khi gửi bếp)
const handleCheckout = (voucherCode?: string, customerName?: string): string | void => {
  if (cartItems.length === 0) return;
  if (!hasBoundTable || !matchedTable) {
    setIsCartOpen(false);
    setTableGateIntent('cart');
    return 'Vui lòng quét mã QR tại bàn trước khi đặt món.';
  }
  try {
    const createdOrder = placeOrder(
      currentBranch.id,
      matchedTable.id,
      cartItems,
      voucherCode,
      customerName || (currentMember ? currentMember.name : undefined)
    );
    setTrackedOrderId(createdOrder.id);
    try {
      sessionStorage.setItem('df_tracked_order_id', createdOrder.id);
    } catch {
      // ignore storage errors
    }
    setCartItems([]);
    setIsCartOpen(false);
    setViewMode('tracking');
  } catch (err) {
    return err instanceof Error ? err.message : 'Không thể gửi đơn hàng. Vui lòng thử lại.';
  }
};

const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);
const totalCartPrice = cartItems.reduce((acc, i) => acc + i.price * i.quantity, 0);

return (
  <div
    className="df-customer-has-bottom-nav"
    style={{ minHeight: 'calc(100vh - var(--header-height))', paddingBottom: totalCartCount > 0 ? '156px' : '92px' }}
  >
    {/* Cảnh báo nếu đường dẫn QR chứa sai chi nhánh hoặc sai mã bàn (#9) */}
    {qrInvalidMessage && (
      <div
        role="alert"
        style={{
          position: 'fixed',
          top: 'calc(var(--header-offset, 64px) + 12px)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(460px, calc(100vw - 24px))',
          zIndex: 130,
          background: '#fff5f2',
          border: '1.5px solid #f0b6a8',
          borderRadius: '14px',
          padding: '12px 14px',
          boxShadow: '0 10px 26px rgba(185, 28, 28, 0.14)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#7f1d1d',
          fontSize: '0.82rem',
        }}
      >
        <div style={{ flex: 1, lineHeight: 1.45 }}>
          <strong style={{ display: 'block', marginBottom: '2px' }}>Mã QR bàn không hợp lệ</strong>
          <span>{qrInvalidMessage}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ borderRadius: '999px', whiteSpace: 'nowrap' }}
          onClick={() => {
            setQrInvalidMessage(null);
            setIsQrScannerOpen(true);
          }}
        >
          Quét lại
        </button>
        <button
          type="button"
          aria-label="Đóng cảnh báo mã QR"
          onClick={() => setQrInvalidMessage(null)}
          style={{ color: '#991b1b', padding: '4px' }}
        >
          <X size={16} />
        </button>
      </div>
    )}

    {/* Notification gợi ý khách quét mã QR ngay trên bàn khi vào từ "Khám phá thực đơn" */}
    {showQrNudge && !hasBoundTable && (
      <div
        role="status"
        style={{
          position: 'fixed',
          top: 'calc(var(--header-offset, 64px) + 14px)',
          right: '16px',
          left: 'auto',
          maxWidth: 'min(420px, calc(100vw - 32px))',
          zIndex: 110,
          background: '#fffdf7',
          border: '1.5px solid var(--primary)',
          borderRadius: '16px',
          padding: '14px 16px',
          boxShadow: '0 14px 34px rgba(61, 44, 30, 0.16)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '11px',
            background: 'rgba(219, 149, 88, 0.18)',
            color: '#b46a2c',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <QrCode size={20} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#3d2c1e', marginBottom: '3px' }}>
            Quét mã QR ngay trên bàn để đặt món nhanh gọn!
          </div>
          <div style={{ fontSize: '0.79rem', color: 'var(--text-muted)', lineHeight: 1.45, marginBottom: '10px' }}>
            Bạn đang ở chế độ xem thực đơn. Hãy bấm <strong>Quét mã QR</strong> để nhận diện đúng bàn và gọi món ngay tại chỗ.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ borderRadius: 'var(--radius-full)', padding: '6px 14px', fontSize: '0.78rem' }}
              onClick={() => {
                dismissQrNudge();
                setIsQrScannerOpen(true);
              }}
            >
              <QrCode size={14} />
              <span>Quét mã QR ngay</span>
            </button>
            <button
              type="button"
              onClick={dismissQrNudge}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-subtle)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '6px 8px',
              }}
            >
              Để sau
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissQrNudge}
          aria-label="Đóng gợi ý quét mã QR"
          style={{
            border: 'none',
            background: 'transparent',
            color: 'var(--text-subtle)',
            cursor: 'pointer',
            padding: '2px',
            flexShrink: 0,
          }}
        >
          <X size={16} />
        </button>
      </div>
    )}

    {/* Trang Chủ Văn Hóa & Ẩm Thực Việt (mẫu OTTO) */}
    {viewMode === 'home' && (
      <TrangChuKhachHang
        branches={branches}
        currentBranch={currentBranch}
        currentTable={currentTable}
        hasBoundTable={hasBoundTable}
        menuItems={menuItems}
        vouchers={vouchers}
        reviews={reviews}
        canWriteReview={Boolean(paidOrderForReview)}
        onOpenWriteReview={() => {
          if (paidOrderForReview) setIsReviewOpen(true);
        }}
        onExploreMenu={() => {
          setViewMode('menu');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenQr={() => setIsQrScannerOpen(true)}
        onOpenCallStaff={() => setIsCallStaffOpen(true)}
        onOpenNearestBranch={() => handleOpenNearestBranch(true)}
        onOpenMember={() => setIsMemberAuthOpen(true)}
        onSelectItem={setSelectedItemForDetail}
      />
    )}

    {/* Trang Ưu Đãi & Khuyến Mãi (tách biệt theo mẫu OTTO) */}
    {viewMode === 'promos' && (
      <TrangUuDai
        branches={branches}
        vouchers={vouchers}
        onExploreMenu={catId => {
          if (catId) setSelectedCategoryId(catId);
          setViewMode('menu');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenMember={() => setIsMemberAuthOpen(true)}
      />
    )}

    {/* Trang Cửa Hàng & Hệ thống Chi nhánh (tách biệt theo mẫu OTTO) */}
    {viewMode === 'stores' && (
      <TrangCuaHang
        branches={branches}
        activeBranchId={activeBranchId}
        onSelectBranch={branchId => {
          setActiveBranchId(branchId);
          setViewMode('menu');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenNearestBranch={() => handleOpenNearestBranch(true)}
      />
    )}

    {/* Dải thông tin chi nhánh & tiện ích nhanh (chỉ hiển thị ở chế độ Theo dõi đơn hàng) */}
    {viewMode === 'tracking' && (
      <div className="df-home-quick-strip">
        <div className="container">
          <div className="df-home-quick-strip-inner">
            <div className="df-home-branch-meta">
              {hasBoundTable ? (
                <span
                  style={{
                    background: 'var(--primary)',
                    color: '#ffffff',
                    padding: '4px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    boxShadow: '0 2px 6px var(--primary-glow)',
                  }}
                >
                  {currentTable.name} • {currentTable.zone}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsQrScannerOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '5px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px var(--primary-glow)',
                  }}
                >
                  <QrCode size={14} />
                  <span>Quét mã QR</span>
                </button>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: 'var(--text-main)' }}>
                <MapPin size={13} color="var(--primary)" /> {currentBranch.name}
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={13} /> {currentBranch.openHours}
              </span>
            </div>

            {/* Quick Actions Header */}
            <div className="df-home-quick-buttons">
              <button
                onClick={() => handleOpenNearestBranch(true)}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 'var(--radius-full)', color: 'var(--primary)', borderColor: 'rgba(219, 149, 88, 0.4)' }}
                title="Cấp quyền vị trí để tìm chi nhánh DineFlow gần bạn nhất"
              >
                <Navigation size={15} />
                <span>Gần nhất</span>
              </button>

              <button
                onClick={() => setIsCallStaffOpen(true)}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 'var(--radius-full)', color: '#DB9558' }}
                title="Gọi nhân viên phục vụ tới bàn"
              >
                <Bell size={15} />
                <span>Gọi nhân viên</span>
              </button>

              <button
                onClick={() => setIsMemberAuthOpen(true)}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 'var(--radius-full)' }}
              >
                <Award size={15} color="var(--primary)" />
                <span>{currentMember ? `${currentMember.name} (${currentMember.points}đ)` : 'Thành viên'}</span>
              </button>

              {currentMember && activeOrder && (
                <button
                  onClick={() => setViewMode('menu')}
                  className="btn btn-primary btn-sm"
                  style={{ borderRadius: 'var(--radius-full)' }}
                >
                  <Clock size={15} />
                  <span>Xem Thực Đơn</span>
                </button>
              )}
            </div>
          </div>

          {/* Banner mời cấp quyền vị trí để gợi ý chi nhánh gần nhất */}
          {showLocationPrompt && (
            <div
              style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, rgba(219,149,88,0.12), rgba(151,168,122,0.12))',
                border: '1px solid rgba(219,149,88,0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 220px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '10px',
                    background: 'rgba(219,149,88,0.18)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Navigation size={16} />
                </div>
                <div style={{ fontSize: '0.82rem', lineHeight: 1.4, color: 'var(--text-primary)' }}>
                  <strong>Gợi ý chi nhánh gần bạn nhất:</strong> Bật định vị để DineFlow tự động tìm nhà hàng gần vị trí của bạn.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => {
                    handleDismissLocationPrompt();
                    handleOpenNearestBranch(true);
                  }}
                  className="btn btn-primary btn-sm"
                  style={{ borderRadius: 'var(--radius-full)', fontSize: '0.78rem' }}
                >
                  <MapPin size={14} />
                  <span>Bật vị trí &amp; Tìm</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissLocationPrompt}
                  className="btn btn-ghost btn-icon btn-sm"
                  style={{ width: '30px', height: '30px' }}
                  aria-label="Ẩn gợi ý vị trí"
                  title="Để sau"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* Trợ lý Ẩm thực AI (Nút tròn logo luôn xuất hiện trên Trang chủ & Thực đơn) */}
    <TroLyAmThucAI
      menuItems={menuItems}
      cartItems={cartItems}
      tableName={currentTable.name}
      customerName={currentMember?.name}
      onSelectItem={setSelectedItemForDetail}
      onQuickAddToCart={(item, quantity, note) =>
        handleAddToCart({
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity,
          selectedSize: item.sizes[0],
          selectedToppings: [],
          removedIngredients: [],
          note: note || '',
        })
      }
      onOpenCart={() => {
        if (!hasBoundTable) {
          setTableGateIntent('cart');
        } else {
          setIsCartOpen(true);
        }
      }}
      onCallStaff={() => setIsCallStaffOpen(true)}
    />

    {/* Hiển thị chế độ Xem tiến độ Order hoặc Thực đơn */}
    {viewMode === 'tracking' && activeOrder ? (
      <TheoDoiDonHang
        order={activeOrder}
        onCallStaff={() => setIsCallStaffOpen(true)}
        onOpenPayment={() => {
          setPaymentModalOrder(activeOrder);
          setIsPaymentOpen(true);
        }}
        onOpenReview={() => {
          setPaidOrderForReview(activeOrder);
          setIsReviewOpen(true);
        }}
        onCancelOrder={(reason) => {
          cancelOrder(activeOrder.id, reason, 'customer_cancel');
          setViewMode('menu');
        }}
        onBackToMenu={() => setViewMode('menu')}
      />
    ) : viewMode === 'menu' ? (
      <div ref={menuSectionRef}>
        {/* Banner nếu bàn đã có order đang chuẩn bị */}
        {currentMember && activeOrder && (
          <div className="container" style={{ marginTop: '16px' }}>
            <div
              onClick={() => setViewMode('tracking')}
              style={{
                background: 'linear-gradient(135deg, #FCF9EA, rgba(151, 168, 122, 0.5))',
                border: '1.5px solid #A8BBA3',
                borderRadius: 'var(--radius-md)',
                padding: '12px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(219, 149, 88, 0.14)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  className="pulse-animation"
                >
                  <Clock size={18} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#533416' }}>
                    Đơn {formatSTT(activeOrder.sequenceNumber)} đang được xử lý ({activeOrder.items.length} món)
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#DB9558' }}>
                    Bấm vào đây để theo dõi tiến độ từng món và thanh toán
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem' }}>
                <span>Chi tiết</span>
                <ChevronRight size={16} />
              </div>
            </div>
          </div>
        )}

        {/* Trang Thực Đơn chuẩn mẫu OTTO tách biệt hoàn toàn với Trang Chủ */}
        <TrangThucDon
          branches={branches}
          categories={categories}
          menuItems={menuItems}
          hasBoundTable={hasBoundTable}
          tableName={currentTable.name}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          priceFilter={priceFilter}
          onPriceFilterChange={setPriceFilter}
          onSelectItem={setSelectedItemForDetail}
          onOpenQr={() => setIsQrScannerOpen(true)}
          onEditImage={canEditDishImage ? setEditingImageItem : undefined}
        />
      </div>
    ) : null}

    {/* Floating Giỏ hàng dưới đáy (Mobile/Desktop friendly) */}
    {totalCartCount > 0 && viewMode !== 'tracking' && (
      <div className="sticky-bottom-bar df-cart-floating-bar">
        <div className="container df-cart-bar-inner">
          <div className="df-cart-bar-summary">
            <div className="df-cart-bar-icon">
              <ShoppingBag size={19} />
              <span className="df-cart-bar-badge">
                {totalCartCount}
              </span>
            </div>
            <div className="df-cart-bar-meta">
              <div className="df-cart-bar-label">TẠM TÍNH ({totalCartCount} MÓN)</div>
              <div className="df-cart-bar-price">
                {formatVND(totalCartPrice)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!hasBoundTable) {
                setTableGateIntent('cart');
              } else {
                setIsCartOpen(true);
              }
            }}
            className="btn btn-primary df-cart-bar-cta"
          >
            <span>Xem giỏ &amp; Đặt món</span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    )}

    {/* Các Modals */}
    <TuyChonMonAnModal
      item={selectedItemForDetail}
      onClose={() => setSelectedItemForDetail(null)}
      onAddToCart={handleAddToCart}
    />

    <GioHangModal
      isOpen={isCartOpen}
      onClose={() => setIsCartOpen(false)}
      cartItems={cartItems}
      onUpdateQuantity={handleUpdateCartQuantity}
      onRemoveItem={handleRemoveCartItem}
      onCheckout={handleCheckout}
      tableName={displayTableName}
    />

    <GoiPhucVuModal
      isOpen={isCallStaffOpen}
      onClose={() => setIsCallStaffOpen(false)}
      branchId={currentBranch.id}
      tableId={matchedTable ? matchedTable.id : ''}
      tableName={displayTableName}
    />

    {(paymentModalOrder || activeOrder) && (
      <ThanhToanDonHangModal
        isOpen={isPaymentOpen}
        onClose={() => {
          setIsPaymentOpen(false);
          setPaymentModalOrder(null);
        }}
        order={(paymentModalOrder || activeOrder)!}
        onPaymentSuccess={(paidOrder) => {
          setPaidOrderForReview(paidOrder);
          setViewMode('home');
        }}
        onOpenReview={(paidOrder) => {
          setPaidOrderForReview(paidOrder);
          setIsPaymentOpen(false);
          setPaymentModalOrder(null);
          setIsReviewOpen(true);
        }}
      />
    )}

    {(paidOrderForReview || activeOrder) && (
      <DanhGiaDichVuModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        order={(paidOrderForReview || activeOrder)!}
      />
    )}

    <HoiVienModal
      isOpen={isMemberAuthOpen}
      onClose={() => setIsMemberAuthOpen(false)}
    />

    <GoiYChiNhanhGanNhatModal
      isOpen={isLocationModalOpen}
      onClose={() => setIsLocationModalOpen(false)}
      branches={branches}
      activeBranchId={activeBranchId}
      onSelectBranch={handleSelectSuggestedBranch}
      autoRequestOnOpen={autoRequestLocation}
    />

    {canEditDishImage && (
      <ChinhSuaAnhMonModal
        item={editingImageItem}
        onClose={() => setEditingImageItem(null)}
        onSaveImage={(itemId, newImageUrl) => updateMenuItem(itemId, { image: newImageUrl })}
      />
    )}
    <QuetMaQrModal
      isOpen={isQrScannerOpen}
      onClose={() => {
        setIsQrScannerOpen(false);
        setPendingAfterQr(null);
      }}
      branches={branches}
      tables={tables}
      onSelectTable={setActiveTableId}
      onSuccess={() => {
        setIsQrScannerOpen(false);
        setHasBoundTable(true);
        setShowQrNudge(false);
        if (pendingAfterQr === 'cart') {
          setIsCartOpen(true);
        } else if (pendingAfterQr === 'orders') {
          if (activeOrder) setViewMode('tracking');
          else setIsCartOpen(true);
        }
        setPendingAfterQr(null);
      }}
    />

    {/* Hộp thoại yêu cầu quét mã QR hoặc gọi nhân viên xác nhận bàn khi chưa gắn bàn */}
    {tableGateIntent && (
      <div
        className="modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-gate-title"
        onClick={() => setTableGateIntent(null)}
      >
        <div
          className="modal-content"
          onClick={e => e.stopPropagation()}
          style={{
            maxWidth: '420px',
            width: 'calc(100vw - 32px)',
            borderRadius: '20px',
            padding: '24px 22px',
            background: '#ffffff',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'rgba(219, 149, 88, 0.16)',
              color: '#b46a2c',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <QrCode size={28} />
          </div>

          <h3 id="table-gate-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#3d2c1e' }}>
            Chưa xác nhận bàn đang ngồi
          </h3>

          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            {tableGateIntent === 'cart'
              ? 'Để mở giỏ hàng và gọi món lên bếp, bạn vui lòng quét mã QR đặt trên bàn hoặc gọi nhân viên đến xác nhận bàn đang ngồi nhé!'
              : 'Để theo dõi tiến độ đơn hàng tại bàn, bạn vui lòng quét mã QR đặt trên bàn hoặc gọi nhân viên đến xác nhận bàn đang ngồi nhé!'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '6px' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', borderRadius: '999px', padding: '11px 16px', justifyContent: 'center' }}
              onClick={() => {
                const intent = tableGateIntent;
                setTableGateIntent(null);
                setPendingAfterQr(intent);
                setIsQrScannerOpen(true);
              }}
            >
              <QrCode size={16} />
              <span>Quét mã QR tại bàn</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              style={{
                width: '100%',
                borderRadius: '999px',
                padding: '11px 16px',
                justifyContent: 'center',
                borderColor: 'rgba(219, 149, 88, 0.5)',
                color: '#b46a2c',
              }}
              onClick={() => {
                setTableGateIntent(null);
                setIsCallStaffOpen(true);
              }}
            >
              <Bell size={16} />
              <span>Gọi nhân viên xác nhận bàn</span>
            </button>

            <button
              type="button"
              onClick={() => setTableGateIntent(null)}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-subtle)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '6px',
              }}
            >
              Để sau
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Thanh công cụ menu dưới đáy (giống bố cục OTTO, giữ màu sắc DineFlow) */}
    <nav className="df-customer-bottom-nav" aria-label="Thanh điều hướng nhanh khách hàng">
      <div className="df-customer-bottom-nav-inner">
        <button
          type="button"
          className={`df-bottom-nav-item ${viewMode === 'home' && !isCartOpen && !isMemberAuthOpen ? 'df-bottom-nav-item-active' : ''}`}
          onClick={() => {
            setViewMode('home');
            setIsCartOpen(false);
            setIsMemberAuthOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="df-bottom-nav-icon-wrap">
            <Home size={20} strokeWidth={1.9} />
          </span>
          <span className="df-bottom-nav-label">Trang chủ</span>
        </button>

        <button
          type="button"
          className={`df-bottom-nav-item ${viewMode === 'menu' && !isCartOpen && !isMemberAuthOpen ? 'df-bottom-nav-item-active' : ''}`}
          onClick={() => {
            setViewMode('menu');
            setIsCartOpen(false);
            setIsMemberAuthOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="df-bottom-nav-icon-wrap">
            <UtensilsCrossed size={20} strokeWidth={1.9} />
          </span>
          <span className="df-bottom-nav-label">Thực đơn</span>
        </button>

        <button
          type="button"
          className={`df-bottom-nav-item ${isCartOpen ? 'df-bottom-nav-item-active' : ''}`}
          onClick={() => {
            setIsMemberAuthOpen(false);
            if (!hasBoundTable) {
              setTableGateIntent('cart');
            } else {
              setIsCartOpen(true);
            }
          }}
        >
          <span className="df-bottom-nav-icon-wrap">
            <ShoppingBag size={20} strokeWidth={1.9} />
            {totalCartCount > 0 && (
              <span className="df-bottom-nav-badge">{totalCartCount}</span>
            )}
          </span>
          <span className="df-bottom-nav-label">Giỏ hàng</span>
        </button>

        <button
          type="button"
          className={`df-bottom-nav-item ${viewMode === 'tracking' && !isCartOpen && !isMemberAuthOpen ? 'df-bottom-nav-item-active' : ''}`}
          onClick={() => {
            setIsCartOpen(false);
            setIsMemberAuthOpen(false);
            if (!hasBoundTable) {
              setTableGateIntent('orders');
              return;
            }
            if (activeOrder) {
              setViewMode('tracking');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              setIsCartOpen(true);
            }
          }}
        >
          <span className="df-bottom-nav-icon-wrap">
            <Package size={20} strokeWidth={1.9} />
            {activeOrder && <span className="df-bottom-nav-dot" />}
          </span>
          <span className="df-bottom-nav-label">Đơn hàng</span>
        </button>

        <button
          type="button"
          className={`df-bottom-nav-item ${isMemberAuthOpen ? 'df-bottom-nav-item-active' : ''}`}
          onClick={() => {
            setIsCartOpen(false);
            setIsMemberAuthOpen(true);
          }}
        >
          <span className="df-bottom-nav-icon-wrap">
            <User size={20} strokeWidth={1.9} />
          </span>
          <span className="df-bottom-nav-label">Tài khoản</span>
        </button>
      </div>
    </nav>
  </div>
);
};
