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
  ensureFirebaseAuthForGuest,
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
  updateTableStatusCloud,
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
  syncTransferredTableId: (id: string) => void;
  updateTableStatus: (tableId: string, status: TableStatus) => void;
  transferTable: (fromTableId: string, toTableId: string) => boolean;
  mergeTables: (sourceTableId: string, targetTableId: string, reason?: string) => boolean;
  unmergeTable: (tableId: string) => boolean;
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
  cancelOrder: (orderId: string, reason?: string, cancelType?: 'customer_cancel' | 'staff_cancel') => void;
  payOrder: (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => void;

  // Gọi nhân viên phục vụ
  callStaff: (branchId: string, tableId: string, type: StaffCallType, note?: string) => void;
  fulfillStaffCall: (callId: string) => void;

  // Voucher & Khuyến mãi
  validateVoucher: (code: string, subtotal: number) => { valid: boolean; discount: number; message: string; voucher?: Voucher };
  savedVoucherCodes: string[];
  saveMemberVoucher: (code: string) => void;
  isVoucherUsedByMember: (code: string) => boolean;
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
  const { currentUser, currentMember, currentRole, activeBranchId } = useAuth();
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

  const [savedVoucherCodes, setSavedVoucherCodes] = useState<string[]>([]);

  useEffect(() => {
    if (!currentMember?.id) {
      setSavedVoucherCodes([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`df_member_saved_vouchers:${currentMember.id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      setSavedVoucherCodes(Array.isArray(parsed) ? parsed.map(c => String(c).toUpperCase()) : []);
    } catch {
      setSavedVoucherCodes([]);
    }
  }, [currentMember?.id]);

  const [reviews, setReviews] = useState<Review[]>(() => {
    const s = localStorage.getItem('df_reviews');
    return s ? JSON.parse(s) : initialReviews;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const s = localStorage.getItem('df_audit_logs');
    return s ? JSON.parse(s) : initialAuditLogs;
  });

  // Bàn đang tương tác: chỉ nhận diện khi URL có mã QR hợp lệ (?table=...), tuyệt đối không tự gán mặc định vào "Bàn 08"
  const [activeTableId, setActiveTableIdState] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const qrTable = params.get('table')?.trim();
    const qrBranch = params.get('branch')?.trim();
    if (!qrTable) return '';
    const matchedTable = initialTables.find(t => t.id === qrTable);
    if (!matchedTable) return '';
    if (qrBranch && matchedTable.branchId !== qrBranch) return '';
    return matchedTable.id;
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

  // Ẩn ô thông báo nổi realtime toàn hệ thống ở mọi phân quyền (dữ liệu vẫn đồng bộ realtime ngầm)
  const showRealtimeBanner = useCallback((_msg: string) => { }, []);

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

    // Nếu khách vãng lai chưa có phiên Firebase Auth -> tự động đăng nhập ẩn danh trước khi mở listener
    // (tránh việc Firestore hủy onSnapshot do permission-denied lúc trang vừa tải)
    if (!isFirebaseSignedIn()) {
      ensureFirebaseAuthForGuest().then(ok => {
        if (!ok) setCloudSyncStatus('permission_denied');
      });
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
    // -> Chỉ mở listener khi đã có phiên Firebase Auth (thành viên, nhân sự, hoặc ẩn danh QR) để không bị Firestore hủy listener vì permission-denied!
    if (isFirebaseSignedIn()) {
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
              if (tablesRef.current.length > 0 && isAdminOrManagerUser) {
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
    }

    return () => {
      unsubs.forEach(u => u());
    };
  }, [tabClientId, currentUser?.id, isAdminOrManagerUser, isRestaurantStaffUser]);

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

  const broadcastSync = (_notice?: string) => {
    setTimeout(() => emitRealtimeSync(), 0);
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
    const currentTables = tablesRef.current;
    const existing = currentTables.find(t => t.id === tableId);
    if (!existing) return;
    const nextTables = currentTables.map(t => (t.id === tableId ? { ...t, status } : t));
    try {
      localStorage.setItem('df_tables', JSON.stringify(nextTables));
    } catch {
      // ignore storage errors
    }
    setTables(nextTables);
    saveTableCloud({ ...existing, status }).catch(() => { });
    addAuditLog('Cập nhật trạng thái bàn', `${existing.name} đổi trạng thái thành ${status}`);
    broadcastSync();
  };

  // Khi khách hàng chọn bàn hoặc quét mã QR bàn -> tự động chuyển trạng thái bàn sang "occupied" (Có khách) đồng bộ toàn bộ các phân quyền
  const occupyTableForCustomer = useCallback(
    (nextTableId: string, prevTableId?: string) => {
      if (!nextTableId) return;
      const currentTables = tablesRef.current;
      const currentOrders = ordersRef.current;
      const nextTable = currentTables.find(t => t.id === nextTableId);
      if (!nextTable) return;

      const prevTable =
        prevTableId && prevTableId !== nextTableId
          ? currentTables.find(t => t.id === prevTableId)
          : undefined;
      const prevHasActiveOrder = prevTable
        ? currentOrders.some(
          o =>
            o.status !== 'paid' &&
            o.status !== 'cancelled' &&
            ((prevTable.currentOrderId && o.id === prevTable.currentOrderId) ||
              o.tableId === prevTable.id ||
              Boolean(o.mergedTableIds?.includes(prevTable.id)))
        )
        : true;

      const shouldOccupyNext = nextTable.status === 'available';
      const shouldReleasePrev = Boolean(prevTable && prevTable.status === 'occupied' && !prevHasActiveOrder);
      if (!shouldOccupyNext && !shouldReleasePrev) return;

      const changedTables: Table[] = [];
      const updatedTables = currentTables.map(t => {
        if (shouldOccupyNext && t.id === nextTableId) {
          const occupied: Table = { ...t, status: 'occupied' };
          changedTables.push(occupied);
          return occupied;
        }
        if (shouldReleasePrev && prevTable && t.id === prevTable.id) {
          const freed: Table = { ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined };
          changedTables.push(freed);
          return freed;
        }
        return t;
      });

      try {
        localStorage.setItem('df_tables', JSON.stringify(updatedTables));
      } catch {
        // ignore storage errors
      }
      setTables(updatedTables);
      changedTables.forEach(t => {
        updateTableStatusCloud(t.id, t.status, t.currentOrderId).then(ok => {
          if (ok && shouldOccupyNext && t.id === nextTableId) {
            syncedOccupiedTableRef.current = nextTableId;
          }
        });
      });

      if (shouldOccupyNext) {
        addAuditLog('Khách nhận bàn QR', `Khách đã quét QR / chọn ${nextTable.name} — Chuyển trạng thái sang Có khách`);
      }
      broadcastSync();
    },
    [addAuditLog],
  );

  // Lưu mã bàn đã đồng bộ thành công trạng thái 'occupied' lên Firestore trong phiên quét QR hiện tại
  const syncedOccupiedTableRef = useRef<string | null>(null);

  const syncTransferredTableId = useCallback((nextTableId: string) => {
    if (!nextTableId || !tablesRef.current.some(t => t.id === nextTableId)) return;
    syncedOccupiedTableRef.current = nextTableId;
    setActiveTableIdState(nextTableId);
  }, []);

  const setActiveTableId = useCallback(
    (nextTableId: string) => {
      // Nếu khách hàng đã scan QR cố định một bàn thì không cho tự đổi sang bàn khác (chỉ team nhà hàng mới được chuyển/gộp bàn)
      if (
        currentRole === 'customer' &&
        activeTableId &&
        activeTableId !== nextTableId &&
        tablesRef.current.some(t => t.id === activeTableId)
      ) {
        return;
      }
      setActiveTableIdState(nextTableId);
      if (currentRole === 'customer' && nextTableId) {
        occupyTableForCustomer(nextTableId);
      }
    },
    [activeTableId, currentRole, occupyTableForCustomer],
  );

  // Tự động cập nhật & đồng bộ cloud trạng thái bàn 'occupied' khi khách mở trực tiếp link QR (?table=...) hoặc sau khi cloud vừa kết nối xong
  const activeTableStatus = activeTableId ? tables.find(t => t.id === activeTableId)?.status : undefined;
  useEffect(() => {
    if (currentRole !== 'customer' || !activeTableId) return;
    if (syncedOccupiedTableRef.current === activeTableId) return;

    const targetTable = tablesRef.current.find(t => t.id === activeTableId);
    if (!targetTable) return;

    if (targetTable.status === 'available') {
      occupyTableForCustomer(activeTableId);
    } else if (targetTable.status === 'occupied') {
      // Local đã là 'occupied' nhưng cloud có thể chưa nhận được (ví dụ khi mở trực tiếp link QR trước khi signInAnonymously xong) -> đẩy lên Firestore ngay
      updateTableStatusCloud(activeTableId, 'occupied', targetTable.currentOrderId).then(ok => {
        if (ok) syncedOccupiedTableRef.current = activeTableId;
      });
    }
  }, [activeTableId, activeTableStatus, currentRole, cloudSyncStatus, currentUser?.id, occupyTableForCustomer]);

  const findActiveOrderForTable = (
    tableId: string,
    ordersList: Order[] = orders,
    tablesList: Table[] = tables,
  ): Order | undefined => {
    const tableObj = tablesList.find(t => t.id === tableId);
    return ordersList.find(
      o =>
        o.status !== 'paid' &&
        o.status !== 'cancelled' &&
        ((tableObj?.currentOrderId && o.id === tableObj.currentOrderId) ||
          o.tableId === tableId ||
          Boolean(o.mergedTableIds?.includes(tableId))),
    );
  };

  const formatMergedTableNames = (tableIds: string[], tablesList: Table[] = tables): string => {
    const names = Array.from(new Set(tableIds))
      .map(id => tablesList.find(t => t.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    return names.join(' + ');
  };

  const getOrderTableIds = (order: Order): string[] => {
    if (order.mergedTableIds && order.mergedTableIds.length > 0) {
      return Array.from(new Set([order.tableId, ...order.mergedTableIds]));
    }
    return [order.tableId];
  };

  const transferTable = (fromTableId: string, toTableId: string): boolean => {
    const fromTable = tables.find(t => t.id === fromTableId);
    const toTable = tables.find(t => t.id === toTableId);
    if (!fromTable || !toTable || fromTableId === toTableId || toTable.status !== 'available') return false;

    // Chuyển toàn bộ các hóa đơn chưa thanh toán đang gắn với bàn cũ sang bàn mới (vd: khách đông hơn muốn đổi sang bàn rộng hơn)
    const activeOrdersForFromTable = orders.filter(
      o =>
        o.status !== 'paid' &&
        o.status !== 'cancelled' &&
        o.paymentStatus !== 'paid' &&
        ((fromTable.currentOrderId && o.id === fromTable.currentOrderId) ||
          o.tableId === fromTableId ||
          Boolean(o.mergedTableIds?.includes(fromTableId))),
    );
    if (activeOrdersForFromTable.length === 0) return false;

    const primaryOrder = activeOrdersForFromTable[0];
    const now = Date.now();
    const nextStatus: TableStatus = fromTable.status === 'available' ? 'occupied' : fromTable.status;

    const updatedOrdersMap = new Map<string, Order>();
    let primaryNextMergedIds: string[] | undefined = undefined;

    for (const ord of activeOrdersForFromTable) {
      const isMergedGroup = Boolean(ord.mergedTableIds && ord.mergedTableIds.length > 1);
      const nextMergedIds = isMergedGroup
        ? Array.from(new Set(ord.mergedTableIds!.map(id => (id === fromTableId ? toTableId : id))))
        : undefined;
      if (ord.id === primaryOrder.id) {
        primaryNextMergedIds = nextMergedIds;
      }
      const nextTableId = ord.tableId === fromTableId ? toTableId : ord.tableId;
      const nextTableName = nextMergedIds ? formatMergedTableNames(nextMergedIds) : toTable.name;
      updatedOrdersMap.set(ord.id, {
        ...ord,
        tableId: nextTableId,
        tableName: nextTableName,
        mergedTableIds: nextMergedIds,
        updatedAt: now,
      });
    }

    const updatedTablesToSave: Table[] = [];
    setTables(prev =>
      prev.map(t => {
        if (t.id === fromTableId) {
          const cleared: Table = { ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined };
          updatedTablesToSave.push(cleared);
          return cleared;
        }
        if (t.id === toTableId) {
          const moved: Table = {
            ...t,
            status: nextStatus,
            currentOrderId: primaryOrder.id,
            mergedWithTableIds: primaryNextMergedIds,
          };
          updatedTablesToSave.push(moved);
          return moved;
        }
        if (primaryNextMergedIds?.includes(t.id)) {
          const synced: Table = { ...t, currentOrderId: primaryOrder.id, mergedWithTableIds: primaryNextMergedIds };
          updatedTablesToSave.push(synced);
          return synced;
        }
        return t;
      })
    );
    updatedTablesToSave.forEach(t => {
      saveTableCloud(t).catch(() => { });
    });

    setOrders(prev => prev.map(ord => updatedOrdersMap.get(ord.id) || ord));
    updatedOrdersMap.forEach(updatedOrd => {
      saveOrderCloud(updatedOrd).catch(() => { });
    });

    // Chuyển luôn các yêu cầu gọi phục vụ đang chờ của bàn cũ sang bàn mới để nhân viên phục vụ đúng bàn
    const pendingCallsToMove = staffCalls.filter(c => c.status === 'pending' && c.tableId === fromTableId);
    if (pendingCallsToMove.length > 0) {
      setStaffCalls(prev =>
        prev.map(c =>
          c.status === 'pending' && c.tableId === fromTableId
            ? { ...c, tableId: toTableId, tableName: toTable.name }
            : c,
        ),
      );
      pendingCallsToMove.forEach(c => {
        saveStaffCallCloud({ ...c, tableId: toTableId, tableName: toTable.name }).catch(() => { });
      });
    }

    addAuditLog(
      'Chuyển bàn kèm hóa đơn',
      `Chuyển ${activeOrdersForFromTable.length} hóa đơn (#${primaryOrder.sequenceNumber.toString().padStart(3, '0')}) từ ${fromTable.name} (${fromTable.capacity} chỗ) sang ${toTable.name} (${toTable.capacity} chỗ)`
    );
    broadcastSync(`🔄 [Real-time] Đã chuyển bàn & hóa đơn từ ${fromTable.name} sang ${toTable.name}`);
    return true;
  };

  const mergeTables = (sourceTableId: string, targetTableId: string, reason?: string): boolean => {
    const sourceTable = tables.find(t => t.id === sourceTableId);
    const targetTable = tables.find(t => t.id === targetTableId);
    if (!sourceTable || !targetTable || sourceTableId === targetTableId) return false;

    const sourceOrder = findActiveOrderForTable(sourceTableId);
    const targetOrder = findActiveOrderForTable(targetTableId);

    // Gộp bàn có tác dụng khi ít nhất 1 trong 2 bàn đang có hóa đơn chưa thanh toán
    if (!sourceOrder && !targetOrder) return false;
    // Nếu 2 bàn đã nằm trong cùng 1 hóa đơn gộp rồi thì không gộp lại nữa
    if (sourceOrder && targetOrder && sourceOrder.id === targetOrder.id) return false;

    const now = Date.now();
    const cleanReason = (reason || 'Khách yêu cầu gộp bàn').trim().slice(0, 200);
    const primaryOrder = sourceOrder || targetOrder!;
    const secondaryOrder = sourceOrder && targetOrder && sourceOrder.id !== targetOrder.id ? targetOrder : undefined;

    const allMergedTableIds = Array.from(
      new Set([
        ...(sourceOrder?.mergedTableIds || [sourceTableId]),
        ...(targetOrder?.mergedTableIds || [targetTableId]),
        sourceTableId,
        targetTableId,
      ])
    );
    const mergedTableName = formatMergedTableNames(allMergedTableIds);

    const combinedItems = secondaryOrder
      ? [...primaryOrder.items, ...secondaryOrder.items]
      : [...primaryOrder.items];
    const combinedSubtotal = combinedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const combinedSurcharge = primaryOrder.surcharge + (secondaryOrder?.surcharge || 0);
    const rawDiscount = primaryOrder.discountAmount + (secondaryOrder?.discountAmount || 0);
    const combinedDiscount = Math.min(combinedSubtotal, rawDiscount);
    const combinedTotal = Math.max(0, combinedSubtotal - combinedDiscount + combinedSurcharge);

    const mergedOrder: Order = {
      ...primaryOrder,
      tableName: mergedTableName,
      mergedTableIds: allMergedTableIds,
      items: combinedItems,
      subtotal: combinedSubtotal,
      discountAmount: combinedDiscount,
      surcharge: combinedSurcharge,
      total: combinedTotal,
      updatedAt: now,
    };

    // Đơn phụ đóng lại để gộp vào hóa đơn tổng -> gắn cancelType = 'merged_table', lossAmount = 0 (KHÔNG tính là thiệt hại/lỗ)
    const cancelledSecondary: Order | null = secondaryOrder
      ? {
        ...secondaryOrder,
        status: 'cancelled',
        cancelType: 'merged_table',
        cancelReason: cleanReason,
        lossAmount: 0,
        updatedAt: now,
      }
      : null;

    setOrders(prev =>
      prev.map(o => {
        if (o.id === mergedOrder.id) return mergedOrder;
        if (cancelledSecondary && o.id === cancelledSecondary.id) return cancelledSecondary;
        return o;
      })
    );
    saveOrderCloud(mergedOrder).catch(() => { });
    if (cancelledSecondary) {
      saveOrderCloud(cancelledSecondary).catch(() => { });
    }

    // Gắn TẤT CẢ các bàn trong nhóm gộp vào chung 1 hóa đơn tổng để khi bàn nào gọi thêm món đều cộng dồn vào hóa đơn tổng
    const groupStatus: TableStatus =
      primaryOrder.status === 'pending_payment'
        ? 'pending_payment'
        : primaryOrder.status === 'serving' || primaryOrder.status === 'item_completed' || primaryOrder.status === 'served'
          ? 'serving'
          : 'occupied';

    const updatedTablesToSave: Table[] = [];
    setTables(prev =>
      prev.map(t => {
        if (allMergedTableIds.includes(t.id)) {
          const updated: Table = {
            ...t,
            status: groupStatus,
            currentOrderId: mergedOrder.id,
            mergedWithTableIds: allMergedTableIds,
          };
          updatedTablesToSave.push(updated);
          return updated;
        }
        return t;
      })
    );
    updatedTablesToSave.forEach(t => {
      saveTableCloud(t).catch(() => { });
    });

    addAuditLog(
      'Gộp bàn',
      `Gộp ${sourceTable.name} & ${targetTable.name} vào hóa đơn tổng #${mergedOrder.sequenceNumber.toString().padStart(3, '0')} (${mergedTableName}) — Lý do: ${cleanReason} (Không tính thiệt hại)`
    );
    broadcastSync(`🔗 [Real-time] Đã gộp ${mergedTableName} chung hóa đơn #${mergedOrder.sequenceNumber.toString().padStart(3, '0')}`);
    return true;
  };

  const unmergeTable = (tableId: string): boolean => {
    const targetTable = tables.find(t => t.id === tableId);
    if (!targetTable) return false;

    const activeOrder = findActiveOrderForTable(tableId);
    const groupIds = activeOrder?.mergedTableIds && activeOrder.mergedTableIds.length > 1
      ? Array.from(new Set(activeOrder.mergedTableIds))
      : targetTable.mergedWithTableIds && targetTable.mergedWithTableIds.length > 1
        ? Array.from(new Set(targetTable.mergedWithTableIds))
        : [];

    if (groupIds.length < 2 || !groupIds.includes(tableId)) return false;

    const remainingIds = groupIds.filter(id => id !== tableId);
    if (remainingIds.length === 0) return false;

    const now = Date.now();
    const nextMergedIds = remainingIds.length > 1 ? remainingIds : undefined;
    const nextPrimaryTableId = activeOrder && activeOrder.tableId !== tableId ? activeOrder.tableId : remainingIds[0];
    const nextTableName = nextMergedIds
      ? formatMergedTableNames(nextMergedIds)
      : tables.find(t => t.id === nextPrimaryTableId)?.name || 'Bàn khách';

    if (activeOrder) {
      const updatedOrder: Order = {
        ...activeOrder,
        tableId: nextPrimaryTableId,
        tableName: nextTableName,
        mergedTableIds: nextMergedIds,
        updatedAt: now,
      };
      setOrders(prev => prev.map(o => (o.id === activeOrder.id ? updatedOrder : o)));
      saveOrderCloud(updatedOrder).catch(() => { });
    }

    const updatedTablesToSave: Table[] = [];
    setTables(prev =>
      prev.map(t => {
        if (t.id === tableId) {
          const freed: Table = {
            ...t,
            status: 'available',
            currentOrderId: undefined,
            mergedWithTableIds: undefined,
          };
          updatedTablesToSave.push(freed);
          return freed;
        }
        if (remainingIds.includes(t.id)) {
          const synced: Table = {
            ...t,
            currentOrderId: activeOrder ? activeOrder.id : t.currentOrderId,
            mergedWithTableIds: nextMergedIds,
          };
          updatedTablesToSave.push(synced);
          return synced;
        }
        return t;
      }),
    );

    updatedTablesToSave.forEach(t => {
      saveTableCloud(t).catch(() => { });
    });

    addAuditLog(
      'Hủy gộp bàn',
      `Đã tách ${targetTable.name} khỏi nhóm gộp (trả về Trống) — Hóa đơn giữ lại tại ${nextTableName}`,
    );
    broadcastSync(`🔓 [Real-time] Đã hủy gộp ${targetTable.name} — Hóa đơn giữ tại ${nextTableName}`);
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
    const currentItems = menuItemsRef.current;
    const target = currentItems.find(m => m.id === id);
    if (!target) return;
    const nextAvailable = !target.isAvailable;
    const nextItems = currentItems.map(m => (m.id === id ? { ...m, isAvailable: nextAvailable } : m));

    // Đồng bộ ngay xuống localStorage trước khi broadcastSync để các tab khách hàng đang mở cập nhật tức thì
    try {
      localStorage.setItem('df_menu_items', JSON.stringify(nextItems));
    } catch {
      // ignore storage quota errors
    }
    setMenuItems(nextItems);
    addAuditLog('Cập nhật tồn kho món', `Đổi món "${target.name}" sang ${nextAvailable ? 'CÒN HÀNG' : 'HẾT HÀNG'}`);
    updateMenuItemAvailabilityCloud(id, nextAvailable).catch(() => {
      saveMenuItemCloud({ ...target, isAvailable: nextAvailable }).catch(() => { });
    });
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

  // --- Voucher (chỉ dành cho thành viên đã đăng ký, mỗi mã giới hạn dùng 1 lần duy nhất) ---
  const getMemberUsedVouchers = (memberId: string): string[] => {
    if (!memberId) return [];
    try {
      const raw = localStorage.getItem(`df_member_used_vouchers:${memberId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(c => String(c).toUpperCase()) : [];
    } catch {
      return [];
    }
  };

  const markMemberVoucherUsed = (memberId: string, code: string) => {
    if (!memberId || !code.trim()) return;
    const clean = code.trim().toUpperCase();
    const existing = getMemberUsedVouchers(memberId);
    if (existing.includes(clean)) return;
    try {
      localStorage.setItem(`df_member_used_vouchers:${memberId}`, JSON.stringify([...existing, clean]));
    } catch {
      // ignore storage errors
    }
  };

  const hasMemberUsedVoucher = (memberId: string, cleanCode: string): boolean => {
    if (getMemberUsedVouchers(memberId).includes(cleanCode)) return true;
    return ordersRef.current.some(
      o =>
        o.customerId === memberId &&
        o.status !== 'cancelled' &&
        o.voucherCode?.toUpperCase() === cleanCode,
    );
  };

  const saveMemberVoucher = (code: string) => {
    if (!currentMember?.id || !code.trim()) return;
    const clean = code.trim().toUpperCase();
    setSavedVoucherCodes(prev => {
      if (prev.includes(clean)) return prev;
      const next = [clean, ...prev];
      try {
        localStorage.setItem(`df_member_saved_vouchers:${currentMember.id}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isVoucherUsedByMember = (code: string): boolean => {
    if (!currentMember?.id || !code.trim()) return false;
    return hasMemberUsedVoucher(currentMember.id, code.trim().toUpperCase());
  };

  const validateVoucher = (code: string, subtotal: number) => {
    // Bắt buộc khách hàng phải đăng ký / đăng nhập thành viên mới được sử dụng voucher
    if (!currentMember) {
      return {
        valid: false,
        discount: 0,
        message: 'Chỉ khách hàng đã đăng ký Thành viên DineFlow Club mới được sử dụng voucher.',
      };
    }

    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { valid: false, discount: 0, message: 'Vui lòng nhập mã giảm giá trước khi áp dụng.' };
    }
    const v = vouchers.find(item => item.code.toUpperCase() === cleanCode);
    if (!v || !v.isActive) {
      return { valid: false, discount: 0, message: 'Mã giảm giá không tồn tại hoặc đã bị vô hiệu hóa.' };
    }

    // Mỗi tài khoản thành viên chỉ được sử dụng mỗi mã voucher 1 lần duy nhất
    if (hasMemberUsedVoucher(currentMember.id, cleanCode)) {
      return {
        valid: false,
        discount: 0,
        message: `Bạn đã sử dụng mã "${v.code}" trước đó rồi. Mỗi mã voucher chỉ được áp dụng 1 lần duy nhất!`,
      };
    }

    // Kiểm tra thời hạn hiệu lực (validFrom / validTo theo ngày hiện tại YYYY-MM-DD)
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (v.validFrom && todayStr < v.validFrom) {
      return {
        valid: false,
        discount: 0,
        message: `Mã "${v.code}" chưa đến thời gian áp dụng (bắt đầu từ ${v.validFrom}).`,
      };
    }
    if (v.validTo && todayStr > v.validTo) {
      return {
        valid: false,
        discount: 0,
        message: `Mã giảm giá "${v.code}" đã hết hạn vào ngày ${v.validTo}.`,
      };
    }

    // Kiểm tra giới hạn lượt sử dụng
    if (typeof v.usageLimit === 'number' && v.usageLimit > 0 && v.usedCount >= v.usageLimit) {
      return {
        valid: false,
        discount: 0,
        message: `Mã giảm giá "${v.code}" đã hết lượt sử dụng.`,
      };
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
      discount = Math.round((subtotal * v.discountValue) / 100);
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
    // Kiểm tra lại tình trạng còn hàng thời gian thực trước khi tạo đơn (#11)
    const latestMenu = menuItemsRef.current;
    const unavailableNames = items
      .filter(it => {
        const menuDish = latestMenu.find(m => m.id === it.menuItemId);
        return menuDish && !menuDish.isAvailable;
      })
      .map(it => it.name);
    if (unavailableNames.length > 0) {
      throw new Error(`Không thể đặt đơn vì các món sau vừa hết hàng: ${Array.from(new Set(unavailableNames)).join(', ')}.`);
    }

    const sanitizedCustomerName = (customerName || 'Khách tại bàn').trim().slice(0, 80) || 'Khách tại bàn';
    const table = tables.find(t => t.id === tableId);
    const tableName = table ? table.name : 'Bàn mang về';

    // Nếu bàn này (hoặc nhóm bàn đã gộp chứa bàn này) đang có đơn hàng chưa thanh toán, cộng dồn món mới vào hóa đơn tổng chung
    const existingActiveOrder = ordersRef.current.find(
      o =>
        o.branchId === branchId &&
        o.status !== 'paid' &&
        o.status !== 'cancelled' &&
        ((table?.currentOrderId && o.id === table.currentOrderId) ||
          o.tableId === tableId ||
          Boolean(o.mergedTableIds?.includes(tableId)))
    );

    const preparedNewItems: Order['items'] = items.map(item => ({
      ...item,
      quantity: Math.min(50, Math.max(1, Math.floor(item.quantity))),
      note: (item.note || '').trim().slice(0, 200),
      status: 'pending' as OrderItemStatus,
    }));

    if (existingActiveOrder) {
      const mergedItems = [...existingActiveOrder.items, ...preparedNewItems];
      const mergedSubtotal = mergedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      let mergedDiscount = existingActiveOrder.discountAmount;
      let effectiveVoucher = existingActiveOrder.voucherCode;
      if (voucherCode && voucherCode.trim().toUpperCase() !== existingActiveOrder.voucherCode?.toUpperCase()) {
        // Nếu khách nhập mã mới trên đơn đang mở -> kiểm tra điều kiện thành viên & chưa dùng trước đó
        const vResult = validateVoucher(voucherCode, mergedSubtotal);
        if (vResult.valid && currentMember) {
          effectiveVoucher = voucherCode.trim().toUpperCase();
          mergedDiscount = vResult.discount;
          markMemberVoucherUsed(currentMember.id, effectiveVoucher);
          setVouchers(prev =>
            prev.map(v => (v.code.toUpperCase() === effectiveVoucher ? { ...v, usedCount: v.usedCount + 1 } : v))
          );
        }
      } else if (existingActiveOrder.voucherCode) {
        // Giữ lại voucher đã áp dụng hợp lệ trên chính hóa đơn hiện tại và tính lại mức giảm theo tạm tính mới
        const vObj = vouchers.find(v => v.code.toUpperCase() === existingActiveOrder.voucherCode?.toUpperCase());
        if (vObj && mergedSubtotal >= vObj.minOrderValue) {
          let recalc = vObj.discountType === 'percent' ? Math.round((mergedSubtotal * vObj.discountValue) / 100) : vObj.discountValue;
          if (vObj.discountType === 'percent' && vObj.maxDiscount && recalc > vObj.maxDiscount) {
            recalc = vObj.maxDiscount;
          }
          mergedDiscount = Math.min(recalc, mergedSubtotal);
        }
      }
      const mergedTotal = Math.max(0, mergedSubtotal - mergedDiscount + (existingActiveOrder.surcharge || 0));
      const nextStatus: OrderStatus =
        existingActiveOrder.status === 'item_completed' ||
          existingActiveOrder.status === 'serving' ||
          existingActiveOrder.status === 'served'
          ? 'preparing'
          : existingActiveOrder.status;

      const groupTableIds = getOrderTableIds(existingActiveOrder);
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
      const tablesToSave: Table[] = [];
      setTables(prev =>
        prev.map(t => {
          if (groupTableIds.includes(t.id) || t.id === tableId) {
            const nextT: Table = {
              ...t,
              status: 'occupied',
              currentOrderId: existingActiveOrder.id,
              mergedWithTableIds: existingActiveOrder.mergedTableIds,
            };
            tablesToSave.push(nextT);
            return nextT;
          }
          return t;
        })
      );
      saveOrderCloud(updatedOrder).catch(err => {
        console.error('[placeOrder] Lỗi đồng bộ đơn hàng gộp lên Firestore:', err);
        setCloudSyncStatus('permission_denied');
      });
      tablesToSave.forEach(t => {
        updateTableStatusCloud(t.id, 'occupied', existingActiveOrder.id);
      });
      soundEffects.playOrderPlaced();
      const billLabel = existingActiveOrder.mergedTableIds && existingActiveOrder.mergedTableIds.length > 1
        ? `hóa đơn tổng ${existingActiveOrder.tableName}`
        : `Đơn #${existingActiveOrder.sequenceNumber.toString().padStart(3, '0')}`;
      addAuditLog(
        'Gọi thêm món',
        `${tableName} gọi thêm ${items.length} món vào ${billLabel}`
      );
      broadcastSync(`🔔 [Real-time] ${tableName} vừa gọi thêm ${items.length} món (${billLabel})`);
      return updatedOrder;
    }

    // Tạo mã đơn hàng duy nhất + số thứ tự đơn tăng đơn điệu (tránh trùng STT giữa các tab/lần tải lại)
    const currentOrdersSnapshot = ordersRef.current;
    const maxExistingSeq = currentOrdersSnapshot.length > 0 ? Math.max(...currentOrdersSnapshot.map(o => o.sequenceNumber)) : 0;
    const storedSeq = Number(localStorage.getItem('df_last_order_seq') || '0') || 0;
    const nextSeq = Math.max(maxExistingSeq, storedSeq) + 1;
    try {
      localStorage.setItem('df_last_order_seq', String(nextSeq));
    } catch {
      // ignore storage errors
    }
    const orderId = `ord-${tableId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const subtotal = preparedNewItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discountAmount = 0;
    let appliedVoucherCode: string | undefined = undefined;

    if (voucherCode && currentMember) {
      const vResult = validateVoucher(voucherCode, subtotal);
      if (vResult.valid) {
        discountAmount = vResult.discount;
        appliedVoucherCode = voucherCode.trim().toUpperCase();
        // Đánh dấu thành viên đã sử dụng mã này (giới hạn 1 lần duy nhất -> các hóa đơn sau không áp dụng lại được)
        markMemberVoucherUsed(currentMember.id, appliedVoucherCode);
        // Tăng lượt dùng voucher
        setVouchers(prev =>
          prev.map(v => (v.code.toUpperCase() === appliedVoucherCode ? { ...v, usedCount: v.usedCount + 1 } : v))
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
      customerId: currentMember?.id,
      customerName: sanitizedCustomerName,
      items: preparedNewItems,
      subtotal,
      discountAmount,
      voucherCode: appliedVoucherCode,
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
    saveOrderCloud(newOrder).catch(err => {
      console.error('[placeOrder] Lỗi đồng bộ đơn hàng mới lên Firestore:', err);
      setCloudSyncStatus('permission_denied');
    });
    if (table) {
      updateTableStatusCloud(table.id, 'occupied', orderId);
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
    const now = Date.now();
    const updatedItemsForStatus =
      status === 'preparing'
        ? targetOrder.items.map(i =>
          i.status === 'pending' ||
            targetOrder.status === 'item_completed' ||
            targetOrder.status === 'serving' ||
            targetOrder.status === 'served'
            ? { ...i, status: 'preparing' as OrderItemStatus, prepStartedAt: i.prepStartedAt || now }
            : i
        )
        : status === 'served'
          ? targetOrder.items.map(i => ({ ...i, status: 'served' as OrderItemStatus }))
          : status === 'item_completed'
            ? targetOrder.items.map(i => (i.status === 'served' ? i : { ...i, status: 'ready' as OrderItemStatus, readyAt: now }))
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

    // Cập nhật trạng thái tất cả các bàn thuộc đơn (bao gồm các bàn đã gộp)
    const groupTableIds = getOrderTableIds(targetOrder);
    if (status === 'preparing' || status === 'received') {
      groupTableIds.forEach(tId => updateTableStatus(tId, 'occupied'));
    } else if (status === 'serving' || status === 'item_completed' || status === 'served') {
      groupTableIds.forEach(tId => updateTableStatus(tId, 'serving'));
    } else if (status === 'pending_payment') {
      groupTableIds.forEach(tId => updateTableStatus(tId, 'pending_payment'));
    } else if (status === 'paid') {
      const affectedTables = tables.filter(t => groupTableIds.includes(t.id) || t.currentOrderId === orderId);
      setTables(prev =>
        prev.map(t =>
          groupTableIds.includes(t.id) || t.currentOrderId === orderId
            ? { ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined }
            : t
        )
      );
      affectedTables.forEach(t => {
        saveTableCloud({ ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined }).catch(() => { });
      });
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

  const cancelOrder = (orderId: string, reason?: string, cancelType: 'customer_cancel' | 'staff_cancel' = 'staff_cancel') => {
    const targetOrder = ordersRef.current.find(o => o.id === orderId);
    if (!targetOrder || targetOrder.status === 'paid' || targetOrder.status === 'cancelled') return;

    // Khi bếp đã bắt đầu nấu món (hoặc đã xong/đang phục vụ) thì khách hàng không có quyền tự hủy đơn
    const kitchenStarted =
      (targetOrder.status !== 'pending_confirm' && targetOrder.status !== 'received') ||
      targetOrder.items.some(i => i.status === 'preparing' || i.status === 'ready' || i.status === 'served');
    if (cancelType === 'customer_cancel' && kitchenStarted) {
      return;
    }

    // Quy tắc tính lỗ: chỉ cộng vào lỗ các món ĐÃ HOÀN THÀNH (ready / served); món chưa hoàn thành = 0₫ lỗ
    const completedLoss = targetOrder.items
      .filter(i => i.status === 'ready' || i.status === 'served')
      .reduce((sum, i) => sum + i.price * i.quantity, 0);

    const cleanReason = (reason || 'Không nêu lý do').trim().slice(0, 300);
    const now = Date.now();
    const cancelledOrder: Order = {
      ...targetOrder,
      status: 'cancelled',
      cancelReason: cleanReason,
      cancelType,
      lossAmount: completedLoss,
      completedAt: now,
      updatedAt: now,
    };

    setOrders(prev => prev.map(o => (o.id === orderId ? cancelledOrder : o)));
    saveOrderCloud(cancelledOrder).catch(() => { });

    const groupTableIds = getOrderTableIds(targetOrder);
    const affectedTables = tablesRef.current.filter(t => groupTableIds.includes(t.id) || t.currentOrderId === orderId);
    setTables(prev =>
      prev.map(t =>
        groupTableIds.includes(t.id) || t.currentOrderId === orderId
          ? { ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined }
          : t
      )
    );
    affectedTables.forEach(t => {
      saveTableCloud({ ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined }).catch(() => { });
    });
    addAuditLog(
      cancelType === 'customer_cancel' ? 'Khách hủy đơn hàng' : 'Hủy đơn hàng',
      `Đơn #${targetOrder.sequenceNumber.toString().padStart(3, '0')} (${targetOrder.tableName}) — Lý do: ${cleanReason} — Thiệt hại món đã xong: ${completedLoss.toLocaleString('vi-VN')}₫`
    );
    broadcastSync();
  };

  const payOrder = (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => {
    const now = Date.now();
    const currentOrdersList = ordersRef.current;
    const currentTablesList = tablesRef.current;

    const currentOrder = currentOrdersList.find(o => o.id === orderId);
    const resolvedTableId = explicitTableId || currentOrder?.tableId;

    // Bảo vệ doanh thu: khách hàng tuyệt đối không được tự xác nhận đã thanh toán ('paid') -> chỉ chuyển sang Chờ thanh toán & gọi nhân viên xác nhận
    if (currentRole === 'customer' && currentOrder) {
      updateOrderStatus(orderId, 'pending_payment');
      if (resolvedTableId) {
        updateTableStatusCloud(resolvedTableId, 'pending_payment', orderId);
      }
      callStaff(
        currentOrder.branchId,
        resolvedTableId || currentOrder.tableId,
        'request_bill',
        `Khách báo thanh toán (${paymentMethod}) — Tổng ${currentOrder.total.toLocaleString('vi-VN')}₫`,
      );
      return;
    }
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

    // 2. TỰ ĐỘNG CẬP NHẬT TRẠNG THÁI TẤT CẢ CÁC BÀN THUỘC HÓA ĐƠN (BAO GỒM BÀN ĐÃ GỘP) THÀNH TRỐNG (AVAILABLE)
    const shouldFreeTable = otherActiveTableOrders.length === 0;
    if (shouldFreeTable) {
      const groupTableIds = currentOrder ? getOrderTableIds(currentOrder) : resolvedTableId ? [resolvedTableId] : [];
      const affectedTables = currentTablesList.filter(
        t => groupTableIds.includes(t.id) || t.currentOrderId === orderId
      );
      setTables(prev =>
        prev.map(t => {
          const isTargetTable = groupTableIds.includes(t.id) || t.currentOrderId === orderId;
          if (isTargetTable) {
            return {
              ...t,
              status: 'available',
              currentOrderId: undefined,
              mergedWithTableIds: undefined,
            };
          }
          return t;
        })
      );
      affectedTables.forEach(t => {
        saveTableCloud({ ...t, status: 'available', currentOrderId: undefined, mergedWithTableIds: undefined }).catch(err =>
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
    const cleanNote = (note || '').trim().slice(0, 200);

    // Chống gửi trùng lặp yêu cầu gọi nhân viên đang chờ xử lý cùng bàn + cùng loại (#12)
    const duplicatePending = staffCalls.find(
      c => c.branchId === branchId && c.tableId === tableId && c.type === type && c.status === 'pending'
    );
    if (duplicatePending) {
      if (cleanNote && cleanNote !== duplicatePending.note) {
        const updatedCall: StaffCallRequest = { ...duplicatePending, note: cleanNote };
        setStaffCalls(prev => prev.map(c => (c.id === duplicatePending.id ? updatedCall : c)));
        saveStaffCallCloud(updatedCall).catch(() => { });
      }
      broadcastSync();
      return;
    }

    const newCall: StaffCallRequest = {
      id: `call-${tableId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      branchId,
      tableId,
      tableName,
      type,
      note: cleanNote || undefined,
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
      customerName: (reviewData.customerName || 'Khách tại bàn').trim().slice(0, 80),
      comment: (reviewData.comment || '').trim().slice(0, 400),
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: Date.now(),
    };
    setReviews(prev => {
      const next = [newRev, ...prev];
      try {
        localStorage.setItem('df_reviews', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    addAuditLog('Khách gửi đánh giá', `Đánh giá ${newRev.overallRating} sao cho đơn ${newRev.orderId} (${newRev.tableName})`);
    broadcastSync();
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
        syncTransferredTableId,
        updateTableStatus,
        transferTable,
        mergeTables,
        unmergeTable,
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
        savedVoucherCodes,
        saveMemberVoucher,
        isVoucherUsedByMember,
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
