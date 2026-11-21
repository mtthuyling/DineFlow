import { useAuth } from './AuthContext';
import { canUpdateOrderStatus, canUpdateOrderItemStatus } from '../lib/authProfile';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Branch,
  Category,
  MenuItem,
  Table,
  Order,
  OrderStatus,
  OrderItemStatus,
  StaffCallRequest,
  StaffCallType,
  Voucher,
  Review,
  AuditLog,
  TableStatus,
  PaymentMethod,
} from '../types';
import {
  initialBranches,
  initialCategories,
  initialMenuItems,
  initialTables,
  initialOrders,
  initialVouchers,
  initialReviews,
  initialAuditLogs,
} from '../data/duLieuKhoiTao';
import { soundEffects } from '../utils/hieuUngAmThanh';
import {
  deleteAllOrdersCloud,
  deleteAllStaffCallsCloud,
  deleteMenuItemCloud,
  deleteTableCloud,
  fetchAllCloudDataOnce,
  isCloudSyncAvailable,
  isFirebaseSignedIn,
  saveMenuItemCloud,
  saveOrderCloud,
  saveStaffCallCloud,
  saveStateDocCloud,
  saveTableCloud,
  subscribeMenuItemsCloud,
  subscribeOrdersCloud,
  subscribeStaffCallsCloud,
  subscribeStateDocCloud,
  subscribeTablesCloud,
  syncAllMenuItemsCloud,
  syncAllTablesCloud,
  updateMenuItemAvailabilityCloud,
} from '../lib/firestoreSync';

interface RestaurantContextType {
  branches: Branch[];
  categories: Category[];
  menuItems: MenuItem[];
  tables: Table[];
  orders: Order[];
  staffCalls: StaffCallRequest[];
  vouchers: Voucher[];
  reviews: Review[];
  auditLogs: AuditLog[];

  // Quản lý Bàn
  activeTableId: string;
  setActiveTableId: (id: string) => void;
  updateTableStatus: (tableId: string, status: TableStatus) => void;
  transferTable: (fromTableId: string, toTableId: string) => boolean;
  mergeTables: (sourceTableId: string, targetTableId: string) => boolean;
  addTable: (table: Omit<Table, 'id'>) => void;
  updateTable: (id: string, table: Partial<Table>) => void;
  deleteTable: (id: string) => void;

  // Quản lý Chi nhánh
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  updateBranch: (id: string, branch: Partial<Branch>) => void;
  deleteBranch: (id: string) => void;

  // Quản lý Thực đơn
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (id: string, item: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleItemAvailability: (id: string) => void;
  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, cat: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  // Đặt món & Tiến độ Order
  placeOrder: (
    branchId: string,
    tableId: string,
    items: Order['items'],
    voucherCode?: string,
    customerName?: string
  ) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateOrderItemStatus: (orderId: string, orderItemId: string, status: OrderItemStatus) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  payOrder: (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => void;

  // Gọi nhân viên phục vụ
  callStaff: (branchId: string, tableId: string, type: StaffCallType, note?: string) => void;
  fulfillStaffCall: (callId: string) => void;

  // Voucher & Khuyến mãi
  validateVoucher: (code: string, subtotal: number) => { valid: boolean; discount: number; message: string; voucher?: Voucher };
  addVoucher: (voucher: Omit<Voucher, 'id' | 'usedCount'>) => void;
  toggleVoucherStatus: (id: string) => void;

  // Đánh giá
  addReview: (review: Omit<Review, 'id' | 'createdAt'>) => void;

  // Nhật ký
  addAuditLog: (action: string, details: string, branchId?: string) => void;

  // Đồng bộ Realtime tự động 8 giây/lần cho toàn bộ các role & Reset dữ liệu sạch
  lastSyncedAt: number;
  syncIntervalSeconds: number;
  syncNow: () => void;
  resetRealtimeData: () => void;
  cloudSyncStatus: 'connected' | 'local_only' | 'permission_denied';
  pushAllDataToCloud: () => Promise<{ ok: boolean; message: string }>;
}

const REALTIME_DATA_EPOCH = '2026-11-21-fresh-v1';

// Tự động xóa sạch dữ liệu vận hành mẫu cũ trong LocalStorage 1 lần duy nhất để lấy dữ liệu realtime mới từ bây giờ
function ensureFreshRealtimeEpoch() {
  try {
    if (localStorage.getItem('df_realtime_epoch') !== REALTIME_DATA_EPOCH) {
      ['df_orders', 'df_tables', 'df_staff_calls', 'df_reviews', 'df_audit_logs', 'df_vouchers'].forEach(k =>
        localStorage.removeItem(k)
      );
      localStorage.setItem('df_realtime_epoch', REALTIME_DATA_EPOCH);
    }
  } catch {
    // ignore
  }
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  ensureFreshRealtimeEpoch();
  const { currentUser, currentRole, activeBranchId } = useAuth();
  // 1. Quản lý State với LocalStorage
  const [branches, setBranches] = useState<Branch[]>(() => {
    const s = localStorage.getItem('df_branches');
    return s ? JSON.parse(s) : initialBranches;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const s = localStorage.getItem('df_categories');
    return s ? JSON.parse(s) : initialCategories;
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const s = localStorage.getItem('df_menu_items');
    return s ? JSON.parse(s) : initialMenuItems;
  });

  const [tables, setTables] = useState<Table[]>(() => {
    const s = localStorage.getItem('df_tables');
    return s ? JSON.parse(s) : initialTables;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const s = localStorage.getItem('df_orders');
    return s ? JSON.parse(s) : initialOrders;
  });

  const [staffCalls, setStaffCalls] = useState<StaffCallRequest[]>(() => {
    const s = localStorage.getItem('df_staff_calls');
    return s ? JSON.parse(s) : [];
  });

  const [vouchers, setVouchers] = useState<Voucher[]>(() => {
    const s = localStorage.getItem('df_vouchers');
    return s ? JSON.parse(s) : initialVouchers;
  });

  const [reviews, setReviews] = useState<Review[]>(() => {
    const s = localStorage.getItem('df_reviews');
    return s ? JSON.parse(s) : initialReviews;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const s = localStorage.getItem('df_audit_logs');
    return s ? JSON.parse(s) : initialAuditLogs;
  });

  // Bàn đang tương tác (tự động nhận diện từ mã QR ?table=... khi khách quét trên điện thoại)
  const [activeTableId, setActiveTableId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const qrTable = params.get('table');
    if (qrTable && qrTable.trim()) return qrTable.trim();
    return 't-08';
  });

  // Lưu trữ LocalStorage
  useEffect(() => {
    localStorage.setItem('df_branches', JSON.stringify(branches));
  }, [branches]);
  useEffect(() => {
    localStorage.setItem('df_categories', JSON.stringify(categories));
  }, [categories]);
  useEffect(() => {
    localStorage.setItem('df_menu_items', JSON.stringify(menuItems));
  }, [menuItems]);
  useEffect(() => {
    localStorage.setItem('df_tables', JSON.stringify(tables));
  }, [tables]);
  useEffect(() => {
    localStorage.setItem('df_orders', JSON.stringify(orders));
  }, [orders]);
  useEffect(() => {
    localStorage.setItem('df_staff_calls', JSON.stringify(staffCalls));
  }, [staffCalls]);
  useEffect(() => {
    localStorage.setItem('df_vouchers', JSON.stringify(vouchers));
  }, [vouchers]);
  useEffect(() => {
    localStorage.setItem('df_reviews', JSON.stringify(reviews));
  }, [reviews]);
  useEffect(() => {
    localStorage.setItem('df_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  // Định danh duy nhất cho tab để tránh phản hồi vòng lặp (echo)
  const tabClientId = useRef(Math.random().toString(36).substring(2, 9)).current;
  const isRemoteSyncRef = useRef(false);
  const cloudReadyRef = useRef(false);
  const menuItemsRef = useRef(menuItems);
  const categoriesRef = useRef(categories);
  const branchesRef = useRef(branches);
  const vouchersRef = useRef(vouchers);
  const ordersRef = useRef(orders);
  const tablesRef = useRef(tables);
  menuItemsRef.current = menuItems;
  categoriesRef.current = categories;
  branchesRef.current = branches;
  vouchersRef.current = vouchers;
  ordersRef.current = orders;
  tablesRef.current = tables;

  const [realtimeBanner, setRealtimeBanner] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(() => Date.now());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'connected' | 'local_only' | 'permission_denied'>(() =>
    isCloudSyncAvailable() ? 'connected' : 'local_only',
  );
  const syncIntervalSeconds = 8;

  const isAdminOrManagerUser =
    currentUser?.role === 'admin' || currentUser?.role === 'manager';
  const isRestaurantStaffUser =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'manager' ||
    currentUser?.role === 'staff' ||
    currentUser?.role === 'kitchen';

  const showRealtimeBanner = useCallback((msg: string) => {
    setRealtimeBanner(msg);
  }, []);

  useEffect(() => {
    if (!realtimeBanner) return;
    const timer = setTimeout(() => setRealtimeBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [realtimeBanner]);

  const cloudSyncStatusRef = useRef(cloudSyncStatus);
  cloudSyncStatusRef.current = cloudSyncStatus;
  const knownOrderIdsRef = useRef<Set<string>>(new Set(orders.map(o => o.id)));

  // Hàm kéo dữ liệu mới nhất trực tiếp từ Cloud Firestore (và fallback LocalStorage khi offline)
  const syncNow = useCallback(() => {
    const applyIfChanged = <T,>(
      nextVal: T | undefined,
      setter: React.Dispatch<React.SetStateAction<T>>
    ) => {
      if (nextVal === undefined) return;
      const serialized = JSON.stringify(nextVal);
      setter(prev => {
        if (JSON.stringify(prev) === serialized) return prev;
        isRemoteSyncRef.current = true;
        return nextVal;
      });
    };

    if (isCloudSyncAvailable()) {
      fetchAllCloudDataOnce(isRestaurantStaffUser)
        .then(bundle => {
          if (!bundle) return;
          applyIfChanged(bundle.menuItems, setMenuItems);
          applyIfChanged(bundle.orders, setOrders);
          applyIfChanged(bundle.tables, setTables);
          applyIfChanged(bundle.staffCalls, setStaffCalls);
          applyIfChanged(bundle.branches, setBranches);
          applyIfChanged(bundle.categories, setCategories);
          applyIfChanged(bundle.vouchers, setVouchers);
          applyIfChanged(bundle.reviews, setReviews);
          applyIfChanged(bundle.auditLogs, setAuditLogs);
          setCloudSyncStatus('connected');
          setLastSyncedAt(Date.now());
        })
        .catch(() => {
          // Fallback đọc LocalStorage nếu tạm mất mạng
        });
      return;
    }

    try {
      const readAndApply = <T,>(
        key: string,
        setter: React.Dispatch<React.SetStateAction<T>>
      ) => {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        setter(prev => {
          if (JSON.stringify(prev) === raw) return prev;
          isRemoteSyncRef.current = true;
          try {
            return JSON.parse(raw) as T;
          } catch {
            return prev;
          }
        });
      };

      readAndApply('df_branches', setBranches);
      readAndApply('df_categories', setCategories);
      readAndApply('df_menu_items', setMenuItems);
      readAndApply('df_tables', setTables);
      readAndApply('df_orders', setOrders);
      readAndApply('df_staff_calls', setStaffCalls);
      readAndApply('df_vouchers', setVouchers);
      readAndApply('df_reviews', setReviews);
      readAndApply('df_audit_logs', setAuditLogs);
      setLastSyncedAt(Date.now());
    } catch {
      // ignore
    }
  }, [isRestaurantStaffUser]);

  // Tự động đồng bộ Realtime định kỳ mỗi 8 giây, khi chuyển phân quyền/chi nhánh, khi quay lại tab hoặc khi có mạng lại
  useEffect(() => {
    syncNow();
  }, [currentRole, activeBranchId, syncNow]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      syncNow();
    }, syncIntervalSeconds * 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    const handleFocusOrOnline = () => {
      syncNow();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocusOrOnline);
    window.addEventListener('online', handleFocusOrOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocusOrOnline);
      window.removeEventListener('online', handleFocusOrOnline);
    };
  }, [syncNow, syncIntervalSeconds]);

  // Phát sóng đồng bộ ngay khi dữ liệu thay đổi (sau khi đã ghi vào LocalStorage)
  const emitRealtimeSync = useCallback((notice?: string) => {
    if (isRemoteSyncRef.current) return;
    const payload = {
      type: 'SYNC_ALL',
      senderId: tabClientId,
      timestamp: Date.now(),
      notice,
      orders: localStorage.getItem('df_orders'),
      tables: localStorage.getItem('df_tables'),
      menuItems: localStorage.getItem('df_menu_items'),
      categories: localStorage.getItem('df_categories'),
      staffCalls: localStorage.getItem('df_staff_calls'),
      vouchers: localStorage.getItem('df_vouchers'),
      reviews: localStorage.getItem('df_reviews'),
      auditLogs: localStorage.getItem('df_audit_logs'),
    };

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('dineflow_realtime_sync');
        channel.postMessage(payload);
        channel.close();
      } catch {
        // ignore
      }
    }

    if (import.meta.hot) {
      try {
        import.meta.hot.send('dineflow:sync', payload);
      } catch {
        // ignore
      }
    }
  }, [tabClientId]);

  // Đồng bộ Cloud Firestore Realtime (giúp localhost, Vercel và mọi thiết bị dùng chung 1 nguồn dữ liệu)
  useEffect(() => {
    if (!isCloudSyncAvailable()) {
      setCloudSyncStatus('local_only');
      return;
    }

    const handleCloudErr = (err: unknown) => {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code.includes('permission-denied')) {
        setCloudSyncStatus('permission_denied');
      } else {
        setCloudSyncStatus('local_only');
      }
    };

    const unsubs: Array<() => void> = [];

    // 1. Lắng nghe toàn bộ thực đơn (mỗi món 1 document trong `menuItems/{id}`)
    unsubs.push(
      subscribeMenuItemsCloud(
        (cloudItems, isEmpty) => {
          setCloudSyncStatus('connected');
          setLastSyncedAt(Date.now());
          if (isEmpty) {
            // Lần đầu tiên Firestore chưa có món -> nếu là Admin/Manager thì tự động đẩy thực đơn hiện tại lên Cloud
            if (isAdminOrManagerUser && menuItemsRef.current.length > 0) {
              syncAllMenuItemsCloud(menuItemsRef.current).catch(handleCloudErr);
            }
            cloudReadyRef.current = true;
            return;
          }
          setMenuItems(prev => {
            if (JSON.stringify(prev) === JSON.stringify(cloudItems)) return prev;
            isRemoteSyncRef.current = true;
            return cloudItems;
          });
          cloudReadyRef.current = true;
        },
        handleCloudErr,
      ),
    );

    // 2. Lắng nghe các danh sách chia sẻ khác trong `restaurantState/{key}`
    const bindState = <T,>(
      key: 'branches' | 'categories' | 'tables' | 'orders' | 'staffCalls' | 'vouchers' | 'reviews' | 'auditLogs',
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      seedRef?: React.MutableRefObject<T[]>,
      allowAutoSeed?: boolean,
    ) => {
      unsubs.push(
        subscribeStateDocCloud<T>(
          key,
          (items, senderId) => {
            setCloudSyncStatus('connected');
            setLastSyncedAt(Date.now());
            if (senderId === tabClientId) return;
            setter(prev => {
              if (JSON.stringify(prev) === JSON.stringify(items)) return prev;
              isRemoteSyncRef.current = true;
              return items;
            });
          },
          () => {
            if (allowAutoSeed && seedRef && seedRef.current.length > 0) {
              saveStateDocCloud(key, seedRef.current, tabClientId).catch(handleCloudErr);
            }
          },
          handleCloudErr,
        ),
      );
    };

    bindState('branches', setBranches, branchesRef, isAdminOrManagerUser);
    bindState('categories', setCategories, categoriesRef, isAdminOrManagerUser);
    bindState('vouchers', setVouchers, vouchersRef, isAdminOrManagerUser);
    bindState('reviews', setReviews);
    if (isRestaurantStaffUser) {
      bindState('auditLogs', setAuditLogs);
    }

    // 3. Lắng nghe theo từng document riêng lẻ cho `orders`, `tables`, `staffCalls`
    // -> Cho phép 10+ bàn đặt món, cập nhật bàn và gọi phục vụ CÙNG LÚC mà không bao giờ ghi đè nhau!
    unsubs.push(
      subscribeOrdersCloud(
        (cloudOrders) => {
          setCloudSyncStatus('connected');
          setLastSyncedAt(Date.now());
          // Phát thông báo realtime nếu có đơn hàng mới từ thiết bị/bàn khác gửi tới Bếp hoặc Phục vụ
          if (cloudReadyRef.current) {
            const newlyArrived = cloudOrders.filter(
              o => !knownOrderIdsRef.current.has(o.id) && o.status !== 'paid' && o.status !== 'cancelled'
            );
            if (newlyArrived.length > 0 && isRestaurantStaffUser) {
              soundEffects.playOrderPlaced();
              const first = newlyArrived[0];
              showRealtimeBanner(
                newlyArrived.length === 1
                  ? `🔔 [Realtime] Đơn mới từ ${first.tableName} (${first.items.length} món)`
                  : `🔔 [Realtime] Có ${newlyArrived.length} đơn mới từ các bàn vừa gửi tới!`
              );
            }
          }
          knownOrderIdsRef.current = new Set(cloudOrders.map(o => o.id));
          setOrders(prev => {
            if (JSON.stringify(prev) === JSON.stringify(cloudOrders)) return prev;
            isRemoteSyncRef.current = true;
            return cloudOrders;
          });
        },
        handleCloudErr,
      ),
    );

    unsubs.push(
      subscribeTablesCloud(
        (cloudTables, isEmpty) => {
          setCloudSyncStatus('connected');
          setLastSyncedAt(Date.now());
          if (isEmpty) {
            if (tablesRef.current.length > 0) {
              syncAllTablesCloud(tablesRef.current).catch(handleCloudErr);
            }
            return;
          }
          setTables(prev => {
            if (JSON.stringify(prev) === JSON.stringify(cloudTables)) return prev;
            isRemoteSyncRef.current = true;
            return cloudTables;
          });
        },
        handleCloudErr,
      ),
    );

    unsubs.push(
      subscribeStaffCallsCloud(
        (cloudCalls) => {
          setCloudSyncStatus('connected');
          setLastSyncedAt(Date.now());
          setStaffCalls(prev => {
            if (JSON.stringify(prev) === JSON.stringify(cloudCalls)) return prev;
            isRemoteSyncRef.current = true;
            return cloudCalls;
          });
        },
        handleCloudErr,
      ),
    );

    return () => {
      unsubs.forEach(u => u());
    };
  }, [tabClientId, isAdminOrManagerUser, isRestaurantStaffUser]);

  // Đẩy thay đổi của các state cấu hình nhẹ lên Firestore khi người dùng thao tác cục bộ
  // (LƯU Ý: `orders`, `tables`, `staffCalls` được ghi riêng từng document trong từng action để 10+ bàn đặt cùng lúc không ghi đè nhau)
  useEffect(() => {
    if (!cloudReadyRef.current || isRemoteSyncRef.current || !isCloudSyncAvailable() || !isAdminOrManagerUser) return;
    saveStateDocCloud('branches', branches, tabClientId).catch(() => { });
  }, [branches, tabClientId, isAdminOrManagerUser]);

  useEffect(() => {
    if (!cloudReadyRef.current || isRemoteSyncRef.current || !isCloudSyncAvailable() || !isAdminOrManagerUser) return;
    saveStateDocCloud('categories', categories, tabClientId).catch(() => { });
  }, [categories, tabClientId, isAdminOrManagerUser]);

  useEffect(() => {
    if (!cloudReadyRef.current || isRemoteSyncRef.current || !isCloudSyncAvailable() || !isAdminOrManagerUser) return;
    saveStateDocCloud('vouchers', vouchers, tabClientId).catch(() => { });
  }, [vouchers, tabClientId, isAdminOrManagerUser]);

  useEffect(() => {
    if (!cloudReadyRef.current || isRemoteSyncRef.current || !isCloudSyncAvailable()) return;
    saveStateDocCloud('reviews', reviews, tabClientId).catch(() => { });
  }, [reviews, tabClientId]);

  useEffect(() => {
    if (!cloudReadyRef.current || isRemoteSyncRef.current || !isCloudSyncAvailable() || !isRestaurantStaffUser) return;
    saveStateDocCloud('auditLogs', auditLogs, tabClientId).catch(() => { });
  }, [auditLogs, tabClientId, isRestaurantStaffUser]);

  // Nút đẩy toàn bộ thực đơn, danh mục, chi nhánh, voucher, bàn từ máy hiện tại (VD: localhost) lên Cloud Firestore
  const pushAllDataToCloud = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!isCloudSyncAvailable()) {
      return { ok: false, message: 'Chưa cấu hình Firebase Firestore.' };
    }
    if (!isAdminOrManagerUser) {
      return { ok: false, message: 'Vui lòng đăng nhập tài khoản Admin hoặc Quản lý để đồng bộ lên Cloud.' };
    }
    if (!isFirebaseSignedIn()) {
      return {
        ok: false,
        message: 'Bạn đang đăng nhập bằng tài khoản demo cục bộ (chưa xác thực Firebase Auth). Hãy đăng xuất rồi đăng nhập lại bằng tài khoản Admin đã tạo trên Firebase Authentication!',
      };
    }
    try {
      await syncAllMenuItemsCloud(menuItemsRef.current);
      await syncAllTablesCloud(tablesRef.current);
      await Promise.all([
        saveStateDocCloud('categories', categoriesRef.current, tabClientId),
        saveStateDocCloud('branches', branchesRef.current, tabClientId),
        saveStateDocCloud('vouchers', vouchersRef.current, tabClientId),
      ]);
      setCloudSyncStatus('connected');
      setLastSyncedAt(Date.now());
      showRealtimeBanner(`☁️ Đã đồng bộ ${menuItemsRef.current.length} món ăn và ${categoriesRef.current.length} danh mục lên Firebase Cloud!`);
      return {
        ok: true,
        message: `Đã đồng bộ thành công ${menuItemsRef.current.length} món ăn lên Cloud.`,
      };
    } catch (err) {
      console.error('Firestore pushAllDataToCloud error:', err);
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code.includes('permission-denied')) {
        setCloudSyncStatus('permission_denied');
        return {
          ok: false,
          message: 'Firestore từ chối quyền ghi (permission-denied). Hãy kiểm tra lại: (1) Đã bấm Publish firestore.rules ở tab Firestore → Rules chưa; (2) Tài khoản đang đăng nhập đã có document users/{UID} với role: "admin" và status: "active" chưa.',
        };
      }
      return { ok: false, message: 'Không thể kết nối Firebase Firestore. Vui lòng thử lại.' };
    }
  }, [isAdminOrManagerUser, tabClientId, showRealtimeBanner]);

  // Tự động phát sóng đồng bộ sau khi state đã commit vào LocalStorage
  useEffect(() => {
    if (isRemoteSyncRef.current) {
      isRemoteSyncRef.current = false;
      return;
    }
    emitRealtimeSync();
  }, [orders, tables, menuItems, categories, staffCalls, vouchers, reviews, emitRealtimeSync]);

  // Đồng bộ thời gian thực: Giữa các tab/cửa sổ cùng trình duyệt (BroadcastChannel + storage event) và giữa các thiết bị trong mạng LAN (Vite WebSocket)
  useEffect(() => {
    const applyIncomingSync = (payload: any) => {
      if (!payload || payload.senderId === tabClientId) return;
      // Khi đang kết nối Cloud Firestore, chỉ hiển thị banner (tránh localStorage cũ ghi đè dữ liệu Cloud mới hơn)
      if (cloudSyncStatusRef.current === 'connected') {
        if (payload.notice) {
          showRealtimeBanner(payload.notice);
        }
        return;
      }
      isRemoteSyncRef.current = true;
      try {
        const o = payload.orders ?? localStorage.getItem('df_orders');
        if (o) {
          localStorage.setItem('df_orders', o);
          setOrders(JSON.parse(o));
        }
        const t = payload.tables ?? localStorage.getItem('df_tables');
        if (t) {
          localStorage.setItem('df_tables', t);
          setTables(JSON.parse(t));
        }
        const m = payload.menuItems ?? localStorage.getItem('df_menu_items');
        if (m) {
          localStorage.setItem('df_menu_items', m);
          setMenuItems(JSON.parse(m));
        }
        const cat = payload.categories ?? localStorage.getItem('df_categories');
        if (cat) {
          localStorage.setItem('df_categories', cat);
          setCategories(JSON.parse(cat));
        }
        const c = payload.staffCalls ?? localStorage.getItem('df_staff_calls');
        if (c) {
          localStorage.setItem('df_staff_calls', c);
          setStaffCalls(JSON.parse(c));
        }
        const v = payload.vouchers ?? localStorage.getItem('df_vouchers');
        if (v) {
          localStorage.setItem('df_vouchers', v);
          setVouchers(JSON.parse(v));
        }
        const r = payload.reviews ?? localStorage.getItem('df_reviews');
        if (r) {
          localStorage.setItem('df_reviews', r);
          setReviews(JSON.parse(r));
        }
        if (payload.notice) {
          showRealtimeBanner(payload.notice);
        }
      } catch {
        // ignore JSON parse error
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('dineflow_realtime_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'SYNC_ALL') {
          applyIncomingSync(event.data);
        }
      };
    }

    const handleStorageEvent = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      // Khi Cloud Firestore đang hoạt động, bỏ qua storage event cục bộ để tránh xung đột trạng thái cũ
      if (cloudSyncStatusRef.current === 'connected') return;
      if (['df_orders', 'df_tables', 'df_menu_items', 'df_categories', 'df_staff_calls', 'df_vouchers', 'df_reviews'].includes(e.key)) {
        isRemoteSyncRef.current = true;
        try {
          if (e.key === 'df_orders') setOrders(JSON.parse(e.newValue));
          if (e.key === 'df_tables') setTables(JSON.parse(e.newValue));
          if (e.key === 'df_menu_items') setMenuItems(JSON.parse(e.newValue));
          if (e.key === 'df_categories') setCategories(JSON.parse(e.newValue));
          if (e.key === 'df_staff_calls') setStaffCalls(JSON.parse(e.newValue));
          if (e.key === 'df_vouchers') setVouchers(JSON.parse(e.newValue));
          if (e.key === 'df_reviews') setReviews(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    if (import.meta.hot) {
      import.meta.hot.on('dineflow:sync', (payload: any) => {
        applyIncomingSync(payload);
      });
    }

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [tabClientId, showRealtimeBanner]);

  const broadcastSync = (notice?: string) => {
    if (notice) showRealtimeBanner(notice);
    setTimeout(() => emitRealtimeSync(notice), 0);
  };

  // Reset toàn bộ dữ liệu vận hành realtime (đơn hàng, trạng thái bàn, cuộc gọi phục vụ, đánh giá, nhật ký) về sạch 0
  const resetRealtimeData = useCallback(() => {
    const cleanTables = initialTables.map(t => ({ ...t, status: 'available' as TableStatus, currentOrderId: undefined }));
    const cleanVouchers = initialVouchers.map(v => ({ ...v, usedCount: 0 }));

    setOrders([]);
    setTables(cleanTables);
    setStaffCalls([]);
    setReviews([]);
    setAuditLogs([]);
    setVouchers(cleanVouchers);

    localStorage.setItem('df_orders', JSON.stringify([]));
    localStorage.setItem('df_tables', JSON.stringify(cleanTables));
    localStorage.setItem('df_staff_calls', JSON.stringify([]));
    localStorage.setItem('df_reviews', JSON.stringify([]));
    localStorage.setItem('df_audit_logs', JSON.stringify([]));
    localStorage.setItem('df_vouchers', JSON.stringify(cleanVouchers));
    setLastSyncedAt(Date.now());

    // Xóa sạch orders & staffCalls cũ trên Firestore và đặt toàn bộ bàn về trạng thái trống
    deleteAllOrdersCloud().catch(() => { });
    deleteAllStaffCallsCloud().catch(() => { });
    syncAllTablesCloud(cleanTables).catch(() => { });

    showRealtimeBanner('🔄 Đã reset toàn bộ dữ liệu vận hành realtime về 0 — Bắt đầu ghi nhận mới từ bây giờ!');
    setTimeout(() => emitRealtimeSync('🔄 Hệ thống vừa reset dữ liệu realtime về trạng thái mới!'), 0);
  }, [emitRealtimeSync, showRealtimeBanner]);

  const addAuditLog = useCallback((action: string, details: string, branchId: string = 'b-q1') => {
    const u = currentUser;
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      branchId,
      userId: u ? u.id : 'system',
      userName: u ? u.name : 'Khách hàng / Hệ thống',
      role: u ? u.role : 'Guest',
      action,
      details,
      timestamp: Date.now(),
    };
    setAuditLogs(prev => [newLog, ...prev]);
  }, [currentUser]);

  // --- Quản lý Bàn ---
  const updateTableStatus = (tableId: string, status: TableStatus) => {
    const existing = tables.find(t => t.id === tableId);
    setTables(prev =>
      prev.map(t => (t.id === tableId ? { ...t, status } : t))
    );
    if (existing) {
      saveTableCloud({ ...existing, status }).catch(() => { });
    }
    addAuditLog('Cập nhật trạng thái bàn', `Bàn ${tableId} đổi trạng thái thành ${status}`);
    broadcastSync();
  };

  const transferTable = (fromTableId: string, toTableId: string): boolean => {
    const fromTable = tables.find(t => t.id === fromTableId);
    const toTable = tables.find(t => t.id === toTableId);
    if (!fromTable || !toTable || toTable.status !== 'available') return false;

    const updatedFrom: Table = { ...fromTable, status: 'available', currentOrderId: undefined };
    const updatedTo: Table = { ...toTable, status: fromTable.status, currentOrderId: fromTable.currentOrderId };

    setTables(prev =>
      prev.map(t => {
        if (t.id === fromTableId) return updatedFrom;
        if (t.id === toTableId) return updatedTo;
        return t;
      })
    );
    saveTableCloud(updatedFrom).catch(() => { });
    saveTableCloud(updatedTo).catch(() => { });

    // Cập nhật tableName trong Order
    if (fromTable.currentOrderId) {
      const targetOrd = orders.find(o => o.id === fromTable.currentOrderId);
      setOrders(prev =>
        prev.map(ord =>
          ord.id === fromTable.currentOrderId
            ? { ...ord, tableId: toTableId, tableName: toTable.name, updatedAt: Date.now() }
            : ord
        )
      );
      if (targetOrd) {
        saveOrderCloud({ ...targetOrd, tableId: toTableId, tableName: toTable.name, updatedAt: Date.now() }).catch(() => { });
      }
    }

    addAuditLog('Chuyển bàn', `Chuyển từ ${fromTable.name} sang ${toTable.name}`);
    broadcastSync();
    return true;
  };

  const mergeTables = (sourceTableId: string, targetTableId: string): boolean => {
    const sourceTable = tables.find(t => t.id === sourceTableId);
    const targetTable = tables.find(t => t.id === targetTableId);
    if (!sourceTable || !targetTable) return false;

    // Gộp đơn hàng nếu cả 2 đều có
    if (sourceTable.currentOrderId && targetTable.currentOrderId && sourceTable.currentOrderId !== targetTable.currentOrderId) {
      const sourceOrder = orders.find(o => o.id === sourceTable.currentOrderId);
      const targetOrder = orders.find(o => o.id === targetTable.currentOrderId);
      if (sourceOrder && targetOrder) {
        const mergedTarget: Order = {
          ...targetOrder,
          items: [...targetOrder.items, ...sourceOrder.items],
          subtotal: targetOrder.subtotal + sourceOrder.subtotal,
          total: targetOrder.total + sourceOrder.total,
          updatedAt: Date.now(),
        };
        const cancelledSource: Order = { ...sourceOrder, status: 'cancelled', updatedAt: Date.now() };
        setOrders(prev =>
          prev.map(o => {
            if (o.id === targetOrder.id) return mergedTarget;
            if (o.id === sourceOrder.id) return cancelledSource;
            return o;
          })
        );
        saveOrderCloud(mergedTarget).catch(() => { });
        saveOrderCloud(cancelledSource).catch(() => { });
      }
    }

    const clearedSource: Table = { ...sourceTable, status: 'available', currentOrderId: undefined };
    setTables(prev =>
      prev.map(t => (t.id === sourceTableId ? clearedSource : t))
    );
    saveTableCloud(clearedSource).catch(() => { });

    addAuditLog('Gộp bàn', `Gộp bàn ${sourceTable.name} vào ${targetTable.name}`);
    broadcastSync();
    return true;
  };

  const addTable = (tableData: Omit<Table, 'id'>) => {
    const newT: Table = {
      ...tableData,
      id: `t-${Date.now()}`,
    };
    setTables(prev => [...prev, newT]);
    saveTableCloud(newT).catch(() => { });
    addAuditLog('Thêm bàn mới', `Thêm ${newT.name} (${newT.capacity} chỗ)`);
  };

  const updateTable = (id: string, data: Partial<Table>) => {
    const existing = tables.find(t => t.id === id);
    setTables(prev => prev.map(t => (t.id === id ? { ...t, ...data } : t)));
    if (existing) {
      saveTableCloud({ ...existing, ...data }).catch(() => { });
    }
    addAuditLog('Chỉnh sửa bàn', `Cập nhật thông tin bàn ${id}`);
  };

  const deleteTable = (id: string) => {
    const t = tables.find(item => item.id === id);
    setTables(prev => prev.filter(item => item.id !== id));
    deleteTableCloud(id).catch(() => { });
    if (t) addAuditLog('Xóa bàn', `Đã xóa bàn ${t.name}`);
  };

  // --- Quản lý Chi nhánh ---
  const addBranch = (branchData: Omit<Branch, 'id'>) => {
    const newB: Branch = {
      ...branchData,
      id: `b-${Date.now()}`,
    };
    setBranches(prev => [...prev, newB]);
    addAuditLog('Thêm chi nhánh', `Thêm chi nhánh ${newB.name}`);
  };

  const updateBranch = (id: string, data: Partial<Branch>) => {
    setBranches(prev => prev.map(b => (b.id === id ? { ...b, ...data } : b)));
    addAuditLog('Cập nhật chi nhánh', `Cập nhật thông tin chi nhánh ${id}`);
  };

  const deleteBranch = (id: string) => {
    setBranches(prev => prev.filter(b => b.id !== id));
    addAuditLog('Xóa chi nhánh', `Đã xóa chi nhánh ${id}`);
  };

  // --- Quản lý Thực đơn (Chỉ Admin & Quản lý mới có quyền thêm/sửa/đổi ảnh/xóa món) ---
  const canManageMenu = currentUser?.role === 'admin' || currentUser?.role === 'manager' || currentRole === 'admin' || currentRole === 'manager';

  const addMenuItem = (itemData: Omit<MenuItem, 'id'>) => {
    if (!canManageMenu) return;
    const newItem: MenuItem = {
      ...itemData,
      id: `item-${Date.now()}`,
    };
    setMenuItems(prev => [newItem, ...prev]);
    saveMenuItemCloud(newItem).catch(() => { });
    addAuditLog('Thêm món mới', `Thêm món "${newItem.name}" - ${newItem.price}₫`);
    broadcastSync();
  };

  const updateMenuItem = (id: string, data: Partial<MenuItem>) => {
    if (!canManageMenu) return;
    const target = menuItems.find(m => m.id === id);
    const updatedItem = target ? { ...target, ...data } : null;
    setMenuItems(prev => prev.map(m => (m.id === id ? { ...m, ...data } : m)));
    if (updatedItem) {
      saveMenuItemCloud(updatedItem).catch(() => { });
    }
    addAuditLog('Cập nhật món', `Chỉnh sửa món "${target?.name || id}"`);
    broadcastSync(`📸 Đã cập nhật thông tin/hình ảnh món "${target?.name || id}"`);
  };

  const deleteMenuItem = (id: string) => {
    if (!canManageMenu) return;
    const m = menuItems.find(i => i.id === id);
    setMenuItems(prev => prev.filter(i => i.id !== id));
    deleteMenuItemCloud(id).catch(() => { });
    if (m) addAuditLog('Xóa món', `Đã xóa món "${m.name}" khỏi thực đơn`);
    broadcastSync();
  };

  const toggleItemAvailability = (id: string) => {
    const target = menuItems.find(m => m.id === id);
    const nextAvailable = target ? !target.isAvailable : false;
    setMenuItems(prev =>
      prev.map(m => {
        if (m.id === id) {
          const updated = !m.isAvailable;
          addAuditLog('Cập nhật tồn kho món', `Đổi món "${m.name}" sang ${updated ? 'CÒN HÀNG' : 'HẾT HÀNG'}`);
          return { ...m, isAvailable: updated };
        }
        return m;
      })
    );
    if (target) {
      updateMenuItemAvailabilityCloud(id, nextAvailable).catch(() => { });
    }
    broadcastSync();
  };

  const addCategory = (catData: Omit<Category, 'id'>) => {
    if (!canManageMenu) return;
    const newCat: Category = {
      ...catData,
      id: `cat-${Date.now()}`,
    };
    setCategories(prev => [...prev, newCat]);
    addAuditLog('Thêm danh mục', `Thêm danh mục "${newCat.name}"`);
    broadcastSync();
  };

  const updateCategory = (id: string, data: Partial<Category>) => {
    if (!canManageMenu) return;
    setCategories(prev => prev.map(c => (c.id === id ? { ...c, ...data } : c)));
    addAuditLog('Cập nhật danh mục', `Chỉnh sửa danh mục "${data.name || id}"`);
    broadcastSync();
  };

  const deleteCategory = (id: string) => {
    if (!canManageMenu || id === 'cat-all') return;
    const target = categories.find(c => c.id === id);
    setCategories(prev => prev.filter(c => c.id !== id));
    if (target) addAuditLog('Xóa danh mục', `Đã xóa danh mục "${target.name}"`);
    broadcastSync();
  };

  // --- Voucher ---
  const validateVoucher = (code: string, subtotal: number) => {
    const v = vouchers.find(item => item.code.toUpperCase() === code.trim().toUpperCase() && item.isActive);
    if (!v) {
      return { valid: false, discount: 0, message: 'Mã giảm giá không tồn tại hoặc đã hết hạn.' };
    }
    if (subtotal < v.minOrderValue) {
      return {
        valid: false,
        discount: 0,
        message: `Đơn hàng tối thiểu phải đạt ${v.minOrderValue.toLocaleString('vi-VN')}₫ để áp dụng mã này.`,
      };
    }
    let discount = 0;
    if (v.discountType === 'percent') {
      discount = (subtotal * v.discountValue) / 100;
      if (v.maxDiscount && discount > v.maxDiscount) {
        discount = v.maxDiscount;
      }
    } else {
      discount = v.discountValue;
    }
    return {
      valid: true,
      discount: Math.min(discount, subtotal),
      message: `Áp dụng thành công mã "${v.code}"!`,
      voucher: v,
    };
  };

  const addVoucher = (voucherData: Omit<Voucher, 'id' | 'usedCount'>) => {
    const newV: Voucher = {
      ...voucherData,
      id: `v-${Date.now()}`,
      usedCount: 0,
    };
    setVouchers(prev => [newV, ...prev]);
    addAuditLog('Tạo mã voucher', `Tạo voucher ${newV.code} (${newV.discountValue}${newV.discountType === 'percent' ? '%' : '₫'})`);
  };

  const toggleVoucherStatus = (id: string) => {
    setVouchers(prev =>
      prev.map(v => (v.id === id ? { ...v, isActive: !v.isActive } : v))
    );
  };

  // --- Đặt Món & Quản lý Order ---
  const placeOrder = (
    branchId: string,
    tableId: string,
    items: Order['items'],
    voucherCode?: string,
    customerName?: string
  ): Order => {
    const table = tables.find(t => t.id === tableId);
    const tableName = table ? table.name : 'Bàn mang về';

    // Nếu bàn này đang có đơn hàng chưa thanh toán, gộp thêm món mới vào đơn hiện tại để Bếp & Phục vụ nhận real-time
    const existingActiveOrder = orders.find(
      o => o.tableId === tableId && o.branchId === branchId && o.status !== 'paid' && o.status !== 'cancelled'
    );

    const preparedNewItems: Order['items'] = items.map(item => ({
      ...item,
      status: 'pending' as OrderItemStatus,
    }));

    if (existingActiveOrder) {
      const mergedItems = [...existingActiveOrder.items, ...preparedNewItems];
      const mergedSubtotal = mergedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      let mergedDiscount = existingActiveOrder.discountAmount;
      const effectiveVoucher = voucherCode || existingActiveOrder.voucherCode;
      if (effectiveVoucher) {
        const vResult = validateVoucher(effectiveVoucher, mergedSubtotal);
        if (vResult.valid) mergedDiscount = vResult.discount;
      }
      const mergedTotal = Math.max(0, mergedSubtotal - mergedDiscount);
      const nextStatus: OrderStatus =
        existingActiveOrder.status === 'item_completed' ||
          existingActiveOrder.status === 'serving' ||
          existingActiveOrder.status === 'served'
          ? 'preparing'
          : existingActiveOrder.status;

      const updatedOrder: Order = {
        ...existingActiveOrder,
        items: mergedItems,
        subtotal: mergedSubtotal,
        discountAmount: mergedDiscount,
        voucherCode: effectiveVoucher,
        total: mergedTotal,
        status: nextStatus,
        updatedAt: Date.now(),
      };

      setOrders(prev => prev.map(o => (o.id === existingActiveOrder.id ? updatedOrder : o)));
      setTables(prev =>
        prev.map(t => (t.id === tableId ? { ...t, status: 'occupied', currentOrderId: existingActiveOrder.id } : t))
      );
      saveOrderCloud(updatedOrder).catch(() => { });
      if (table) {
        saveTableCloud({ ...table, status: 'occupied', currentOrderId: existingActiveOrder.id }).catch(() => { });
      }
      soundEffects.playOrderPlaced();
      addAuditLog(
        'Gọi thêm món',
        `${tableName} gọi thêm ${items.length} món vào Đơn #${existingActiveOrder.sequenceNumber.toString().padStart(3, '0')}`
      );
      broadcastSync(`🔔 [Real-time] ${tableName} vừa gọi thêm ${items.length} món (Đơn #${existingActiveOrder.sequenceNumber.toString().padStart(3, '0')})`);
      return updatedOrder;
    }

    // Tạo mã đơn hàng duy nhất theo từng bàn + thời gian + chuỗi ngẫu nhiên để 10+ bàn đặt cùng 1 giây KHÔNG BAO GIỜ trùng ID hay ghi đè nhau
    const nextSeq = (orders.length > 0 ? Math.max(...orders.map(o => o.sequenceNumber)) : 0) + 1;
    const orderId = `ord-${tableId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discountAmount = 0;

    if (voucherCode) {
      const vResult = validateVoucher(voucherCode, subtotal);
      if (vResult.valid) {
        discountAmount = vResult.discount;
        // Tăng lượt dùng voucher
        setVouchers(prev =>
          prev.map(v => (v.code.toUpperCase() === voucherCode.toUpperCase() ? { ...v, usedCount: v.usedCount + 1 } : v))
        );
      }
    }

    const total = Math.max(0, subtotal - discountAmount);

    const newOrder: Order = {
      id: orderId,
      sequenceNumber: nextSeq,
      branchId,
      tableId,
      tableName,
      customerName: customerName || 'Khách tại bàn',
      items: preparedNewItems,
      subtotal,
      discountAmount,
      voucherCode,
      surcharge: 0,
      total,
      status: 'received',
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setOrders(prev => [newOrder, ...prev]);

    // Cập nhật trạng thái bàn sang 'occupied'
    setTables(prev =>
      prev.map(t =>
        t.id === tableId ? { ...t, status: 'occupied', currentOrderId: orderId } : t
      )
    );

    // Ghi trực tiếp từng document riêng lẻ lên Cloud Firestore (an toàn 100% khi 10+ bàn đặt đồng thời)
    saveOrderCloud(newOrder).catch(() => { });
    if (table) {
      saveTableCloud({ ...table, status: 'occupied', currentOrderId: orderId }).catch(() => { });
    }

    // Phát âm thanh báo đặt món
    soundEffects.playOrderPlaced();

    addAuditLog('Khách đặt món', `Đơn #${newOrder.sequenceNumber.toString().padStart(3, '0')} tại ${tableName} (${items.length} món, tổng ${total.toLocaleString('vi-VN')}₫)`);
    broadcastSync(`🔔 [Real-time] Đơn mới #${newOrder.sequenceNumber.toString().padStart(3, '0')} từ ${tableName} (${items.length} món)`);

    return newOrder;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find(o => o.id === orderId);
    const effectiveRole = currentUser?.role || currentRole;
    if (!targetOrder) return;
    if (effectiveRole !== 'admin' && targetOrder.branchId !== activeBranchId) return;
    if (!canUpdateOrderStatus(effectiveRole, status) && !canUpdateOrderStatus(currentRole, status)) return;

    const isFinished = status === 'paid' || status === 'cancelled';
    const updatedItemsForStatus =
      status === 'served'
        ? targetOrder.items.map(i => ({ ...i, status: 'served' as OrderItemStatus }))
        : status === 'item_completed'
          ? targetOrder.items.map(i => (i.status === 'served' ? i : { ...i, status: 'ready' as OrderItemStatus, readyAt: Date.now() }))
          : targetOrder.items;
    const nextOrderObj: Order = {
      ...targetOrder,
      items: updatedItemsForStatus,
      status,
      updatedAt: Date.now(),
      completedAt: isFinished ? Date.now() : targetOrder.completedAt,
    };

    setOrders(prev =>
      prev.map(ord => (ord.id === orderId ? nextOrderObj : ord))
    );
    saveOrderCloud(nextOrderObj).catch(() => { });

    // Cập nhật trạng thái bàn tương ứng
    if (status === 'preparing' || status === 'received') {
      updateTableStatus(targetOrder.tableId, 'occupied');
    } else if (status === 'serving' || status === 'item_completed' || status === 'served') {
      updateTableStatus(targetOrder.tableId, 'serving');
    } else if (status === 'pending_payment') {
      updateTableStatus(targetOrder.tableId, 'pending_payment');
    } else if (status === 'paid') {
      const targetTableObj = tables.find(t => t.id === targetOrder.tableId);
      setTables(prev =>
        prev.map(t => (t.id === targetOrder.tableId ? { ...t, status: 'available', currentOrderId: undefined } : t))
      );
      if (targetTableObj) {
        saveTableCloud({ ...targetTableObj, status: 'available', currentOrderId: undefined }).catch(() => { });
      }
    }

    if (status === 'item_completed' || status === 'serving') {
      soundEffects.playKitchenAlert();
    }

    addAuditLog('Cập nhật tiến độ đơn', `Đơn ${orderId} (${targetOrder.tableName}) chuyển sang "${status}"`);
    broadcastSync(`⚡ [Real-time] Đơn #${targetOrder.sequenceNumber.toString().padStart(3, '0')} (${targetOrder.tableName}) → ${status}`);
  };

  const updateOrderItemStatus = (orderId: string, orderItemId: string, itemStatus: OrderItemStatus) => {
    const targetOrder = orders.find(o => o.id === orderId);
    const effectiveRole = currentUser?.role || currentRole;
    if (!targetOrder) return;
    if (effectiveRole !== 'admin' && targetOrder.branchId !== activeBranchId) return;
    if (!canUpdateOrderItemStatus(effectiveRole, itemStatus) && !canUpdateOrderItemStatus(currentRole, itemStatus)) return;

    const targetItem = targetOrder.items.find(i => i.id === orderItemId);
    const updatedItems = targetOrder.items.map(item => {
      if (item.id === orderItemId) {
        return {
          ...item,
          status: itemStatus,
          prepStartedAt: itemStatus === 'preparing' ? Date.now() : item.prepStartedAt,
          readyAt: itemStatus === 'ready' ? Date.now() : item.readyAt,
        };
      }
      return item;
    });

    // Tự động kiểm tra trạng thái toàn bộ order
    const allReadyOrServed = updatedItems.every(i => i.status === 'ready' || i.status === 'served');
    const allServed = updatedItems.every(i => i.status === 'served');
    let nextOrderStatus = targetOrder.status;

    if (allServed) {
      nextOrderStatus = 'served';
    } else if (allReadyOrServed) {
      nextOrderStatus = 'item_completed';
    } else if (updatedItems.some(i => i.status === 'preparing' || i.status === 'ready')) {
      nextOrderStatus = 'preparing';
    }

    const updatedOrderObj: Order = {
      ...targetOrder,
      items: updatedItems,
      status: nextOrderStatus,
      updatedAt: Date.now(),
    };

    setOrders(prev => prev.map(ord => (ord.id === orderId ? updatedOrderObj : ord)));
    saveOrderCloud(updatedOrderObj).catch(() => { });

    if (itemStatus === 'ready') {
      soundEffects.playKitchenAlert();
    }

    addAuditLog('Cập nhật món trong đơn', `Món "${targetItem?.name || orderItemId}" (${targetOrder.tableName}) chuyển sang "${itemStatus}"`);
    broadcastSync(`🍳 [Real-time] ${targetOrder.tableName}: Món "${targetItem?.name || ''}" → ${itemStatus === 'preparing' ? 'Đang nấu' : itemStatus === 'ready' ? 'Đã xong món' : 'Đã phục vụ'}`);
  };

  const cancelOrder = (orderId: string, reason?: string) => {
    const targetOrder = orders.find(o => o.id === orderId);
    const cancelledOrder = targetOrder ? { ...targetOrder, status: 'cancelled' as OrderStatus, updatedAt: Date.now() } : null;
    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status: 'cancelled', updatedAt: Date.now() } : o))
    );
    if (cancelledOrder) {
      saveOrderCloud(cancelledOrder).catch(() => { });
    }

    if (targetOrder) {
      const targetTableObj = tables.find(t => t.id === targetOrder.tableId);
      setTables(prev =>
        prev.map(t => (t.id === targetOrder.tableId ? { ...t, status: 'available', currentOrderId: undefined } : t))
      );
      if (targetTableObj) {
        saveTableCloud({ ...targetTableObj, status: 'available', currentOrderId: undefined }).catch(() => { });
      }
      addAuditLog('Hủy đơn hàng', `Đơn ${orderId} đã bị hủy. Lý do: ${reason || 'Không nêu'}`);
    }
    broadcastSync();
  };

  const payOrder = (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => {
    const now = Date.now();
    const currentOrdersList = ordersRef.current;
    const currentTablesList = tablesRef.current;

    const currentOrder = currentOrdersList.find(o => o.id === orderId);
    const resolvedTableId = explicitTableId || currentOrder?.tableId;
    const orderTableName = currentOrder?.tableName || currentTablesList.find(t => t.id === resolvedTableId)?.name || 'Bàn khách';
    const orderTotal = currentOrder?.total || 0;

    const paidOrderObj: Order | null = currentOrder
      ? {
          ...currentOrder,
          status: 'paid',
          paymentStatus: 'paid',
          paymentMethod,
          completedAt: now,
          updatedAt: now,
        }
      : null;

    // 1. Cập nhật trạng thái đơn hàng sang paid (và các đơn chưa thanh toán khác của cùng bàn nếu có)
    const otherActiveTableOrders = resolvedTableId
      ? currentOrdersList.filter(
          o => o.id !== orderId && o.tableId === resolvedTableId && o.status !== 'paid' && o.status !== 'cancelled'
        )
      : [];

    setOrders(prev =>
      prev.map(o => {
        if (o.id === orderId) {
          return {
            ...o,
            status: 'paid',
            paymentStatus: 'paid',
            paymentMethod,
            completedAt: now,
            updatedAt: now,
          };
        }
        return o;
      })
    );
    if (paidOrderObj) {
      saveOrderCloud(paidOrderObj).catch(err => console.warn('[payOrder] saveOrderCloud error:', err));
    }

    // 2. TỰ ĐỘNG CẬP NHẬT TRẠNG THÁI BÀN THÀNH TRỐNG (AVAILABLE) REALTIME LÊN FIRESTORE (khi không còn đơn mở khác)
    const shouldFreeTable = otherActiveTableOrders.length === 0;
    if (shouldFreeTable) {
      const affectedTables = currentTablesList.filter(
        t => (resolvedTableId && t.id === resolvedTableId) || t.currentOrderId === orderId
      );
      setTables(prev =>
        prev.map(t => {
          const isTargetTable = (resolvedTableId && t.id === resolvedTableId) || t.currentOrderId === orderId;
          if (isTargetTable) {
            return {
              ...t,
              status: 'available',
              currentOrderId: undefined,
            };
          }
          return t;
        })
      );
      affectedTables.forEach(t => {
        saveTableCloud({ ...t, status: 'available', currentOrderId: undefined }).catch(err =>
          console.warn('[payOrder] saveTableCloud error:', err)
        );
      });
    }

    addAuditLog(
      'Thanh toán hoàn tất',
      `Đơn ${orderId} (${orderTableName}) thanh toán thành công qua ${paymentMethod} (${orderTotal.toLocaleString('vi-VN')}₫). Bàn đã tự động cập nhật sang trạng thái TRỐNG.`
    );

    soundEffects.playPaymentSuccess();
    broadcastSync(`✅ [Realtime] ${orderTableName} đã thanh toán xong — Bàn đã chuyển sang TRỐNG!`);
  };

  // --- Gọi Nhân Viên ---
  const callStaff = (branchId: string, tableId: string, type: StaffCallType, note?: string) => {
    const table = tables.find(t => t.id === tableId);
    const tableName = table ? table.name : 'Bàn khách';

    const newCall: StaffCallRequest = {
      id: `call-${tableId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      branchId,
      tableId,
      tableName,
      type,
      note,
      createdAt: Date.now(),
      status: 'pending',
    };

    setStaffCalls(prev => [newCall, ...prev]);
    saveStaffCallCloud(newCall).catch(() => { });
    soundEffects.playCallStaff();
    addAuditLog('Khách gọi phục vụ', `${tableName} gửi yêu cầu: ${type}`);
    broadcastSync();
  };

  const fulfillStaffCall = (callId: string) => {
    const existing = staffCalls.find(c => c.id === callId);
    setStaffCalls(prev =>
      prev.map(c => (c.id === callId ? { ...c, status: 'fulfilled' } : c))
    );
    if (existing) {
      saveStaffCallCloud({ ...existing, status: 'fulfilled' }).catch(() => { });
    }
    broadcastSync();
  };

  // --- Đánh Giá ---
  const addReview = (reviewData: Omit<Review, 'id' | 'createdAt'>) => {
    const newRev: Review = {
      ...reviewData,
      id: `rev-${Date.now()}`,
      createdAt: Date.now(),
    };
    setReviews(prev => [newRev, ...prev]);
    addAuditLog('Khách gửi đánh giá', `Đánh giá ${newRev.overallRating} sao cho đơn ${newRev.orderId}`);
  };

  return (
    <RestaurantContext.Provider
      value={{
        branches,
        categories,
        menuItems,
        tables,
        orders,
        staffCalls,
        vouchers,
        reviews,
        auditLogs,
        activeTableId,
        setActiveTableId,
        updateTableStatus,
        transferTable,
        mergeTables,
        addTable,
        updateTable,
        deleteTable,
        addBranch,
        updateBranch,
        deleteBranch,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleItemAvailability,
        addCategory,
        updateCategory,
        deleteCategory,
        placeOrder,
        updateOrderStatus,
        updateOrderItemStatus,
        cancelOrder,
        payOrder,
        callStaff,
        fulfillStaffCall,
        validateVoucher,
        addVoucher,
        toggleVoucherStatus,
        addReview,
        addAuditLog,
        lastSyncedAt,
        syncIntervalSeconds,
        syncNow,
        resetRealtimeData,
        cloudSyncStatus,
        pushAllDataToCloud,
      }}
    >
      {realtimeBanner && (
        <div
          style={{
            position: 'fixed',
            bottom: '22px',
            right: '22px',
            zIndex: 9999,
            background: 'linear-gradient(135deg, #533416, #DB9558)',
            color: '#ffffff',
            border: '1.5px solid #FCF9EA',
            borderRadius: '12px',
            padding: '10px 16px',
            boxShadow: '0 10px 25px rgba(83, 52, 22, 0.35)',
            fontSize: '0.82rem',
            fontWeight: 700,
            maxWidth: '380px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
          role="status"
        >
          <span style={{ flex: 1 }}>{realtimeBanner}</span>
          <button
            type="button"
            onClick={() => setRealtimeBanner(null)}
            style={{ color: '#FCF9EA', fontWeight: 800, fontSize: '0.85rem' }}
          >
            ✕
          </button>
        </div>
      )}
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (!context) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};
