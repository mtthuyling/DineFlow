import React, { useState, useMemo } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { ThanhDanhMucMon } from './ThanhDanhMucMon';
import { TheMonAn } from './TheMonAn';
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
import { MenuItem, OrderItem } from '../../types';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import {
  ShoppingBag,
  Bell,
  Clock,
  MapPin,
  Award,
  ChevronRight,
  Search,
  Navigation,
  X,
} from 'lucide-react';

export const GiaoDienKhachHang: React.FC = () => {
  const {
    branches,
    categories,
    menuItems,
    tables,
    orders,
    activeTableId,
    placeOrder,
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
  const [viewMode, setViewMode] = useState<'menu' | 'tracking'>('menu');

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

  // Lấy bàn hiện tại
  const currentTable = tables.find(t => t.id === activeTableId) || tables[0];
  const currentBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  // Tìm đơn hàng đang hoạt động của bàn này
  const activeOrder = useMemo(() => {
    return orders.find(
      o => o.tableId === currentTable.id && o.status !== 'paid' && o.status !== 'cancelled'
    );
  }, [orders, currentTable.id]);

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
    setCartItems(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, quantity: newQty } : item))
    );
  };

  const handleRemoveCartItem = (index: number) => {
    setCartItems(prev => prev.filter((_, idx) => idx !== index));
  };

  // Tiến hành đặt món
  const handleCheckout = (voucherCode?: string, customerName?: string) => {
    if (cartItems.length === 0) return;
    placeOrder(
      currentBranch.id,
      currentTable.id,
      cartItems,
      voucherCode,
      customerName || (currentMember ? currentMember.name : undefined)
    );
    setCartItems([]);
    setIsCartOpen(false);
    setViewMode('tracking');
  };

  const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);
  const totalCartPrice = cartItems.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))', paddingBottom: totalCartCount > 0 ? '80px' : '40px' }}>
      {/* Hero Header Thông tin Bàn & QR */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #FCF9EA 65%, rgba(151, 168, 122, 0.4) 100%)',
          borderBottom: '1px solid var(--border-light)',
          padding: '16px 0',
        }}
      >
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    background: 'var(--primary)',
                    color: '#ffffff',
                    padding: '4px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    letterSpacing: '0.02em',
                    boxShadow: '0 2px 6px var(--primary-glow)',
                  }}
                >
                  {currentTable.name}
                </span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {currentTable.zone}
                </span>
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: '6px', color: '#533416' }}>
                DineFlow hân hạnh phục vụ quý thực khách !
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={13} color="var(--primary)" /> {currentBranch.name}
                </span>
                <span>•</span>
                <span style={{ display: 'center', alignItems: 'center', gap: '4px' }}>
                  <Clock size={13} /> {currentBranch.openHours}
                </span>
              </div>
            </div>

            {/* Quick Actions Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
                  onClick={() => setViewMode(viewMode === 'menu' ? 'tracking' : 'menu')}
                  className="btn btn-primary btn-sm"
                  style={{ borderRadius: 'var(--radius-full)' }}
                >
                  <Clock size={15} />
                  <span>{viewMode === 'menu' ? `Xem tiến độ đơn (${formatSTT(activeOrder.sequenceNumber)})` : 'Xem Thực Đơn'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Banner mời cấp quyền vị trí để gợi ý chi nhánh gần nhất */}
          {viewMode === 'menu' && showLocationPrompt && (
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

      {/* Hiển thị chế độ Xem tiến độ Order hoặc Thực đơn */}
      {viewMode === 'tracking' && activeOrder ? (
        <TheoDoiDonHang
          order={activeOrder}
          onCallStaff={() => setIsCallStaffOpen(true)}
          onOpenPayment={() => setIsPaymentOpen(true)}
          onOpenReview={() => setIsReviewOpen(true)}
          onBackToMenu={() => setViewMode('menu')}
        />
      ) : (
        <>
          {/* Thanh danh mục & Tìm kiếm */}
          <ThanhDanhMucMon
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            priceFilter={priceFilter}
            onPriceFilterChange={setPriceFilter}
          />

          {/* Trợ lý Ẩm thực AI gợi ý món ăn (Chỉ xuất hiện ở giao diện Khách hàng) */}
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
            onOpenCart={() => setIsCartOpen(true)}
            onCallStaff={() => setIsCallStaffOpen(true)}
          />

          {/* Lưới món ăn */}
          <div className="container" style={{ marginTop: '20px' }}>
            {/* Banner nếu bàn đã có order đang chuẩn bị (Chỉ hiển thị khi khách đã đăng nhập thành viên) */}
            {currentMember && activeOrder && (
              <div
                onClick={() => setViewMode('tracking')}
                style={{
                  background: 'linear-gradient(135deg, #FCF9EA, rgba(151, 168, 122, 0.5))',
                  border: '1.5px solid #A8BBA3',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px 18px',
                  marginBottom: '20px',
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
            )}

            {filteredMenuItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
                <Search size={40} style={{ margin: '0 auto 12px auto', opacity: 0.4 }} />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>
                  Không tìm thấy món ăn phù hợp
                </h3>
                <p style={{ fontSize: '0.85rem' }}>
                  Hãy thử tìm kiếm với từ khóa khác hoặc bỏ các bộ lọc danh mục/mức giá.
                </p>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(242px, 1fr))',
                  gap: '18px',
                }}
              >
                {filteredMenuItems.map(item => (
                  <TheMonAn
                    key={item.id}
                    item={item}
                    onSelectItem={setSelectedItemForDetail}
                    onEditImage={canEditDishImage ? setEditingImageItem : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Floating Giỏ hàng dưới đáy (Mobile/Desktop friendly) */}
      {totalCartCount > 0 && viewMode === 'menu' && (
        <div className="sticky-bottom-bar">
          <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'var(--primary)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  boxShadow: '0 4px 10px var(--primary-glow)',
                }}
              >
                <ShoppingBag size={20} />
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {totalCartCount}
                </span>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>TẠM TÍNH ({totalCartCount} MÓN)</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary)' }}>
                  {formatVND(totalCartPrice)}
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsCartOpen(true)}
              className="btn btn-primary btn-lg"
              style={{ borderRadius: 'var(--radius-full)', padding: '10px 22px' }}
            >
              <span>Xem giỏ & Đặt món</span>
              <ChevronRight size={17} />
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
        tableName={currentTable.name}
      />

      <GoiPhucVuModal
        isOpen={isCallStaffOpen}
        onClose={() => setIsCallStaffOpen(false)}
        branchId={currentBranch.id}
        tableId={currentTable.id}
        tableName={currentTable.name}
      />

      {activeOrder && (
        <>
          <ThanhToanDonHangModal
            isOpen={isPaymentOpen}
            onClose={() => setIsPaymentOpen(false)}
            order={activeOrder}
            onPaymentSuccess={() => setViewMode('menu')}
          />
          <DanhGiaDichVuModal
            isOpen={isReviewOpen}
            onClose={() => setIsReviewOpen(false)}
            order={activeOrder}
          />
        </>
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
    </div>
  );
};
