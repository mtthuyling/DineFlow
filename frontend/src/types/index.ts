export type UserRole = 'admin' | 'manager' | 'staff' | 'kitchen' | 'customer';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  branchId?: string;
  status: 'active' | 'locked';
  avatar?: string;
  roles?: UserRole[];
  accountId?: number;
  roleBranchIds?: Partial<Record<UserRole, string[]>>;
  assignedRoles?: UserRole[];
  assignments?: {role: UserRole; branch_ids: string[]; starts_at: string | null; expires_at: string | null}[];
  workspacePermissions?: Partial<Record<UserRole, string[]>>;
}

export interface CustomerMember {
  id: string;
  name: string;
  phone: string;
  email: string;
  points: number;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Diamond';
  favoriteItemIds: string[];
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  openHours: string;
  status: 'open' | 'closed' | 'maintenance';
  latitude?: number;
  longitude?: number;
}

export type TableStatus =
  | 'available'       // 🟢 Trống
  | 'occupied'        // 🟡 Có khách
  | 'ordering'        // 🔵 Đang chọn món
  | 'serving'         // 🟠 Đang phục vụ
  | 'pending_payment' // 🔴 Chờ thanh toán
  | 'maintenance';    // ⚫ Bảo trì

export interface Table {
  id: string;
  branchId: string;
  name: string;
  capacity: number;
  status: TableStatus;
  currentOrderId?: string;
  qrCodeUrl?: string;
  zone: 'Tầng 1 - Sảnh chính' | 'Tầng 2 - Ban công' | 'Phòng VIP';
}

export interface Category {
  id: string;
  name: string;
  iconName: string;
  displayOrder: number;
  active: boolean;
}

export interface SizeOption {
  id: string;
  name: string;
  price: number;
}

export interface ToppingOption {
  id: string;
  name: string;
  price: number;
}

export interface ComboItem {
  id: string;
  menuItemId?: string;
  name: string;
  quantity: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  description: string;
  image: string;
  ingredients: string[];
  sizes: SizeOption[];
  toppings: ToppingOption[];
  isAvailable: boolean;
  isBestSeller?: boolean;
  isNew?: boolean;
  discountPercent?: number;
  allergens?: string[];
  allergyNote?: string;
  isCombo?: boolean;
  comboItems?: ComboItem[];
}

export type OrderItemStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  selectedSize?: SizeOption;
  selectedToppings: ToppingOption[];
  removedIngredients: string[];
  note: string;
  status: OrderItemStatus;
  prepStartedAt?: number;
  readyAt?: number;
}

export type OrderStatus =
  | 'pending_confirm'   // Chờ xác nhận
  | 'received'          // Đã tiếp nhận
  | 'preparing'         // Đang chuẩn bị món
  | 'item_completed'    // Đã xong món
  | 'serving'           // Đang đem ra bàn
  | 'served'            // Đã phục vụ đủ
  | 'pending_payment'   // Chờ thanh toán
  | 'paid'              // Đã thanh toán
  | 'cancelled';        // Đã hủy

export type PaymentMethod = 'cash' | 'vietqr' | 'banking';

export interface Order {
  id: string;
  sequenceNumber: number; // Số thứ tự STT (ví dụ 025)
  branchId: string;
  tableId: string;
  tableName: string;
  customerId?: string;
  customerName?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  voucherCode?: string;
  surcharge: number;
  total: number;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus: 'unpaid' | 'paid';
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export type StaffCallType =
  | 'call_waiter'
  | 'request_water'
  | 'request_utensils'
  | 'request_bill'
  | 'other';

export interface StaffCallRequest {
  id: string;
  branchId: string;
  tableId: string;
  tableName: string;
  type: StaffCallType;
  note?: string;
  createdAt: number;
  status: 'pending' | 'fulfilled';
}

export interface Voucher {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
}

export interface Review {
  id: string;
  orderId: string;
  tableName: string;
  customerName: string;
  overallRating: number;
  serviceRating: number;
  foodRating: number;
  comment: string;
  createdAt: number;
}

export interface AuditLog {
  id: string;
  branchId: string;
  userId: string;
  userName: string;
  role: string;
  action: string;
  details: string;
  timestamp: number;
}
