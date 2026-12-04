import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from './firebase';
import type { AuditLog, Branch, Category, MenuItem, Order, Review, StaffCallRequest, Table, Voucher } from '../types';

export function isFirebaseSignedIn(): boolean {
  return Boolean(firebaseAuth?.currentUser);
}

let pendingAnonSignIn: Promise<boolean> | null = null;

/**
 * Đảm bảo phiên khách vãng lai quét QR có Firebase Auth (ẩn danh) trước khi đọc/ghi Firestore.
 * Cần bật phương thức "Anonymous" trong Firebase Console -> Authentication -> Sign-in method.
 */
export async function ensureFirebaseAuthForGuest(): Promise<boolean> {
  if (!firebaseAuth) return false;
  if (firebaseAuth.currentUser) return true;
  if (!pendingAnonSignIn) {
    pendingAnonSignIn = signInAnonymously(firebaseAuth)
      .then(() => true)
      .catch(err => {
        console.error(
          '[FirestoreSync] Không thể đăng nhập ẩn danh Firebase. Hãy bật "Anonymous" trong Firebase Console -> Authentication -> Sign-in method.',
          err,
        );
        return false;
      })
      .finally(() => {
        pendingAnonSignIn = null;
      });
  }
  return pendingAnonSignIn;
}

/**
 * Chuẩn hóa đối tượng MenuItem đúng schema được phép trong firestore.rules
 * (loại bỏ các trường lạ từ localStorage cũ và đảm bảo đúng kiểu dữ liệu).
 */
export function sanitizeMenuItemForCloud(item: MenuItem, now = Date.now()): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(item.id || `item-${now}`).slice(0, 128),
    categoryId: String(item.categoryId || 'cat-main').slice(0, 128),
    name: String(item.name || 'Món ăn').slice(0, 200),
    price: Math.max(0, Math.min(100000000, Number(item.price) || 0)),
    isAvailable: Boolean(item.isAvailable),
    updatedAt: now,
  };

  if (typeof item.description === 'string') payload.description = item.description.slice(0, 2000);
  if (typeof item.image === 'string') payload.image = item.image.slice(0, 500000);
  if (Array.isArray(item.ingredients)) payload.ingredients = item.ingredients.slice(0, 100);
  if (Array.isArray(item.sizes)) payload.sizes = item.sizes.slice(0, 30);
  if (Array.isArray(item.toppings)) payload.toppings = item.toppings.slice(0, 50);
  if (typeof item.isBestSeller === 'boolean') payload.isBestSeller = item.isBestSeller;
  if (typeof item.isNew === 'boolean') payload.isNew = item.isNew;
  if (typeof item.discountPercent === 'number' && !Number.isNaN(item.discountPercent)) {
    payload.discountPercent = Math.max(0, Math.min(100, item.discountPercent));
  }
  if (Array.isArray(item.allergens)) payload.allergens = item.allergens.slice(0, 50);
  if (typeof item.allergyNote === 'string' && item.allergyNote.trim() !== '') {
    payload.allergyNote = item.allergyNote.slice(0, 500);
  }
  if (typeof item.isCombo === 'boolean') payload.isCombo = item.isCombo;
  if (Array.isArray(item.comboItems)) payload.comboItems = item.comboItems.slice(0, 50);

  return stripUndefined(payload);
}

export type RestaurantStateKey =
  | 'branches'
  | 'categories'
  | 'tables'
  | 'orders'
  | 'staffCalls'
  | 'vouchers'
  | 'reviews'
  | 'auditLogs';

/**
 * Loại bỏ các trường có giá trị undefined vì Firestore không chấp nhận undefined.
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

export function isCloudSyncAvailable(): boolean {
  return Boolean(isFirebaseConfigured && firebaseDb);
}

/**
 * Lắng nghe realtime toàn bộ danh sách món ăn từ collection `menuItems`.
 */
export function subscribeMenuItemsCloud(
  onItems: (items: MenuItem[], isEmpty: boolean) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!firebaseDb) return () => {};
  const colRef = collection(firebaseDb, 'menuItems');
  return onSnapshot(
    colRef,
    snapshot => {
      if (snapshot.empty) {
        onItems([], true);
        return;
      }
      const items = snapshot.docs.map(d => {
        const data = d.data() as MenuItem & { updatedAt?: number };
        return { ...data, id: data.id || d.id } as MenuItem;
      });
      onItems(items, false);
    },
    err => {
      if (onError) onError(err);
    },
  );
}

export async function saveMenuItemCloud(item: MenuItem): Promise<void> {
  if (!firebaseDb) return;
  const clean = sanitizeMenuItemForCloud(item);
  const docRef = doc(firebaseDb, 'menuItems', String(clean.id));
  await setDoc(docRef, clean);
}

export async function updateMenuItemAvailabilityCloud(
  id: string,
  isAvailable: boolean,
): Promise<void> {
  if (!firebaseDb) return;
  const docRef = doc(firebaseDb, 'menuItems', id);
  await updateDoc(docRef, { isAvailable, updatedAt: Date.now() });
}

export async function deleteMenuItemCloud(id: string): Promise<void> {
  if (!firebaseDb) return;
  const docRef = doc(firebaseDb, 'menuItems', id);
  await deleteDoc(docRef);
}

/**
 * Đẩy toàn bộ danh sách món ăn hiện tại lên Firestore (dùng cho lần seed đầu tiên hoặc đồng bộ từ localhost).
 */
export async function syncAllMenuItemsCloud(items: MenuItem[]): Promise<void> {
  if (!firebaseDb) return;
  const batch = writeBatch(firebaseDb);
  const now = Date.now();
  for (const item of items) {
    const clean = sanitizeMenuItemForCloud(item, now);
    const docRef = doc(firebaseDb, 'menuItems', String(clean.id));
    batch.set(docRef, clean);
  }
  await batch.commit();
}

export async function fetchMenuItemsOnceCloud(): Promise<MenuItem[] | null> {
  if (!firebaseDb) return null;
  const snap = await getDocs(collection(firebaseDb, 'menuItems'));
  if (snap.empty) return [];
  return snap.docs.map(d => {
    const data = d.data() as MenuItem;
    return { ...data, id: data.id || d.id };
  });
}

/**
 * Lắng nghe realtime 1 tài liệu trạng thái trong collection `restaurantState/{key}`.
 */
export function subscribeStateDocCloud<T>(
  key: RestaurantStateKey,
  onData: (items: T[], senderId?: string) => void,
  onMissing?: () => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!firebaseDb) return () => {};
  const docRef = doc(firebaseDb, 'restaurantState', key);
  return onSnapshot(
    docRef,
    snapshot => {
      if (!snapshot.exists()) {
        if (onMissing) onMissing();
        return;
      }
      const data = snapshot.data() as { items?: T[]; senderId?: string };
      if (Array.isArray(data?.items)) {
        onData(data.items, data.senderId);
      }
    },
    err => {
      if (onError) onError(err);
    },
  );
}

export async function saveStateDocCloud<T>(
  key: RestaurantStateKey,
  items: T[],
  senderId: string,
): Promise<void> {
  if (!firebaseDb) return;
  const docRef = doc(firebaseDb, 'restaurantState', key);
  await setDoc(
    docRef,
    stripUndefined({
      items,
      updatedAt: Date.now(),
      senderId,
    }),
  );
}

// ============================================================================
// ĐỒNG BỘ THEO TỪNG DOCUMENT RIÊNG LẺ (Hỗ trợ 10+ bàn đặt món đồng thời không ghi đè nhau)
// ============================================================================

export function sanitizeOrderForCloud(order: Order): Record<string, unknown> {
  const now = Date.now();
  const payload: Record<string, unknown> = {
    id: String(order.id).slice(0, 128),
    sequenceNumber: Math.max(1, Number(order.sequenceNumber) || 1),
    branchId: String(order.branchId || 'b-q1').slice(0, 128),
    tableId: String(order.tableId || 't-01').slice(0, 128),
    tableName: String(order.tableName || 'Bàn khách').slice(0, 128),
    items: Array.isArray(order.items) ? order.items.slice(0, 200) : [],
    subtotal: Math.max(0, Number(order.subtotal) || 0),
    discountAmount: Math.max(0, Number(order.discountAmount) || 0),
    surcharge: Math.max(0, Number(order.surcharge) || 0),
    total: Math.max(0, Number(order.total) || 0),
    status: order.status || 'received',
    paymentStatus: order.paymentStatus || 'unpaid',
    createdAt: Number(order.createdAt) || now,
    updatedAt: Number(order.updatedAt) || now,
  };
  if (typeof order.customerId === 'string' && order.customerId) payload.customerId = order.customerId.slice(0, 128);
  if (typeof order.customerName === 'string' && order.customerName) payload.customerName = order.customerName.slice(0, 128);
  if (typeof order.voucherCode === 'string' && order.voucherCode) payload.voucherCode = order.voucherCode.slice(0, 64);
  if (typeof order.paymentMethod === 'string' && order.paymentMethod) payload.paymentMethod = order.paymentMethod;
  if (typeof order.completedAt === 'number') payload.completedAt = order.completedAt;
  if (Array.isArray(order.mergedTableIds) && order.mergedTableIds.length > 0) {
    payload.mergedTableIds = order.mergedTableIds.slice(0, 20);
  }
  if (typeof order.cancelReason === 'string') payload.cancelReason = order.cancelReason.slice(0, 300);
  if (typeof order.cancelType === 'string') payload.cancelType = order.cancelType;
  if (typeof order.lossAmount === 'number' && !Number.isNaN(order.lossAmount)) {
    payload.lossAmount = Math.max(0, Math.min(1000000000, order.lossAmount));
  }
  return stripUndefined(payload);
}

export function sanitizeTableForCloud(table: Table): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(table.id).slice(0, 128),
    branchId: String(table.branchId || 'b-q1').slice(0, 128),
    name: String(table.name || 'Bàn').slice(0, 128),
    zone: String(table.zone || 'Tầng 1').slice(0, 128),
    capacity: Math.max(1, Math.min(100, Number(table.capacity) || 4)),
    status: table.status || 'available',
    currentOrderId: typeof table.currentOrderId === 'string' ? table.currentOrderId.slice(0, 128) : '',
    mergedWithTableIds: Array.isArray(table.mergedWithTableIds)
      ? table.mergedWithTableIds.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 20)
      : [],
    updatedAt: Date.now(),
  };
  if (typeof table.qrCodeUrl === 'string') {
    payload.qrCodeUrl = table.qrCodeUrl.slice(0, 512);
  }
  return stripUndefined(payload);
}

export function sanitizeStaffCallForCloud(call: StaffCallRequest): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(call.id).slice(0, 128),
    branchId: String(call.branchId || 'b-q1').slice(0, 128),
    tableId: String(call.tableId || 't-01').slice(0, 128),
    tableName: String(call.tableName || 'Bàn khách').slice(0, 128),
    type: call.type || 'call_waiter',
    status: call.status || 'pending',
    createdAt: Number(call.createdAt) || Date.now(),
    updatedAt: Date.now(),
  };
  if (typeof call.note === 'string' && call.note.trim() !== '') {
    payload.note = call.note.slice(0, 500);
  }
  return stripUndefined(payload);
}

export function subscribeOrdersCloud(
  onOrders: (orders: Order[], isEmpty: boolean) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!firebaseDb) return () => {};
  return onSnapshot(
    collection(firebaseDb, 'orders'),
    snapshot => {
      if (snapshot.empty) {
        onOrders([], true);
        return;
      }
      const list = snapshot.docs
        .map(d => {
          const data = d.data() as Order;
          return { ...data, id: data.id || d.id } as Order;
        })
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onOrders(list, false);
    },
    err => {
      if (onError) onError(err);
    },
  );
}

async function withRetry<T>(fn: () => Promise<T>, label: string): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[FirestoreSync] ${label} failed, retrying once...`, err);
    await new Promise(resolve => setTimeout(resolve, 600));
    return await fn();
  }
}

export async function saveOrderCloud(order: Order): Promise<void> {
  if (!firebaseDb) return;
  const authed = await ensureFirebaseAuthForGuest();
  if (!authed) {
    throw new Error('auth/anonymous-disabled');
  }
  const clean = sanitizeOrderForCloud(order);
  await withRetry(
    () => setDoc(doc(firebaseDb!, 'orders', String(clean.id)), clean),
    `saveOrder(${clean.id})`,
  );
}

export async function deleteAllOrdersCloud(): Promise<void> {
  if (!firebaseDb) return;
  const snap = await getDocs(collection(firebaseDb, 'orders'));
  if (snap.empty) return;
  const batch = writeBatch(firebaseDb);
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

export function subscribeTablesCloud(
  onTables: (tables: Table[], isEmpty: boolean) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!firebaseDb) return () => {};
  return onSnapshot(
    collection(firebaseDb, 'tables'),
    snapshot => {
      if (snapshot.empty) {
        onTables([], true);
        return;
      }
      const list = snapshot.docs
        .map(d => {
          const data = d.data() as Table;
          return { ...data, id: data.id || d.id } as Table;
        })
        .sort((a, b) => a.id.localeCompare(b.id));
      onTables(list, false);
    },
    err => {
      if (onError) onError(err);
    },
  );
}

export async function saveTableCloud(table: Table): Promise<void> {
  if (!firebaseDb) return;
  await ensureFirebaseAuthForGuest();
  const clean = sanitizeTableForCloud(table);
  await withRetry(
    () => setDoc(doc(firebaseDb!, 'tables', String(clean.id)), clean, { merge: true }),
    `saveTable(${clean.id})`,
  );
}

/**
 * Cập nhật riêng trạng thái bàn (khớp tuyệt đối firestore.rules cho cả khách quét QR ẩn danh lẫn nhân sự).
 * Tự động đăng nhập ẩn danh Firebase Auth nếu khách mở trực tiếp link QR chưa đăng nhập.
 */
export async function updateTableStatusCloud(
  tableId: string,
  status: Table['status'],
  currentOrderId?: string,
): Promise<boolean> {
  if (!firebaseDb || !tableId) return false;
  const authed = await ensureFirebaseAuthForGuest();
  if (!authed) return false;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: Date.now(),
  };
  if (typeof currentOrderId === 'string') {
    payload.currentOrderId = currentOrderId.slice(0, 128);
  }
  try {
    await withRetry(
      () => updateDoc(doc(firebaseDb!, 'tables', tableId), payload),
      `updateTableStatus(${tableId})`,
    );
    return true;
  } catch (err) {
    console.warn(`[updateTableStatusCloud] Không thể cập nhật bàn ${tableId}:`, err);
    return false;
  }
}

export async function deleteTableCloud(tableId: string): Promise<void> {
  if (!firebaseDb) return;
  await deleteDoc(doc(firebaseDb, 'tables', tableId));
}

export async function syncAllTablesCloud(tables: Table[]): Promise<void> {
  if (!firebaseDb) return;
  const batch = writeBatch(firebaseDb);
  for (const t of tables) {
    const clean = sanitizeTableForCloud(t);
    batch.set(doc(firebaseDb, 'tables', String(clean.id)), clean);
  }
  await batch.commit();
}

export function subscribeStaffCallsCloud(
  onCalls: (calls: StaffCallRequest[], isEmpty: boolean) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!firebaseDb) return () => {};
  return onSnapshot(
    collection(firebaseDb, 'staffCalls'),
    snapshot => {
      if (snapshot.empty) {
        onCalls([], true);
        return;
      }
      const list = snapshot.docs
        .map(d => {
          const data = d.data() as StaffCallRequest;
          return { ...data, id: data.id || d.id } as StaffCallRequest;
        })
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onCalls(list, false);
    },
    err => {
      if (onError) onError(err);
    },
  );
}

export async function saveStaffCallCloud(call: StaffCallRequest): Promise<void> {
  if (!firebaseDb) return;
  await ensureFirebaseAuthForGuest();
  const clean = sanitizeStaffCallForCloud(call);
  await withRetry(
    () => setDoc(doc(firebaseDb!, 'staffCalls', String(clean.id)), clean),
    `saveStaffCall(${clean.id})`,
  );
}

export async function deleteAllStaffCallsCloud(): Promise<void> {
  if (!firebaseDb) return;
  const snap = await getDocs(collection(firebaseDb, 'staffCalls'));
  if (snap.empty) return;
  const batch = writeBatch(firebaseDb);
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

export interface CloudSnapshotBundle {
  menuItems?: MenuItem[];
  orders?: Order[];
  tables?: Table[];
  staffCalls?: StaffCallRequest[];
  branches?: Branch[];
  categories?: Category[];
  vouchers?: Voucher[];
  reviews?: Review[];
  auditLogs?: AuditLog[];
}

/**
 * Kéo toàn bộ dữ liệu mới nhất trực tiếp từ Cloud Firestore (dùng cho heartbeat 8s, chuyển vai trò, focus tab, reconnect mạng).
 */
export async function fetchAllCloudDataOnce(includeAuditLogs: boolean): Promise<CloudSnapshotBundle | null> {
  if (!firebaseDb) return null;
  const db = firebaseDb;

  const readState = async <T,>(key: RestaurantStateKey): Promise<T[] | undefined> => {
    try {
      const snap = await getDoc(doc(db, 'restaurantState', key));
      if (!snap.exists()) return undefined;
      const data = snap.data() as { items?: T[] };
      return Array.isArray(data?.items) ? data.items : undefined;
    } catch {
      return undefined;
    }
  };

  const [
    menuRes,
    ordersRes,
    tablesRes,
    callsRes,
    branches,
    categories,
    vouchers,
    reviews,
    auditLogs,
  ] = await Promise.all([
    getDocs(collection(db, 'menuItems')).catch(() => null),
    getDocs(collection(db, 'orders')).catch(() => null),
    getDocs(collection(db, 'tables')).catch(() => null),
    getDocs(collection(db, 'staffCalls')).catch(() => null),
    readState<Branch>('branches'),
    readState<Category>('categories'),
    readState<Voucher>('vouchers'),
    readState<Review>('reviews'),
    includeAuditLogs ? readState<AuditLog>('auditLogs') : Promise.resolve(undefined),
  ]);

  const bundle: CloudSnapshotBundle = {};

  if (menuRes && !menuRes.empty) {
    bundle.menuItems = menuRes.docs.map(d => {
      const data = d.data() as MenuItem;
      return { ...data, id: data.id || d.id };
    });
  }
  if (ordersRes) {
    bundle.orders = ordersRes.docs
      .map(d => {
        const data = d.data() as Order;
        return { ...data, id: data.id || d.id };
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  if (tablesRes && !tablesRes.empty) {
    bundle.tables = tablesRes.docs
      .map(d => {
        const data = d.data() as Table;
        return { ...data, id: data.id || d.id };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  if (callsRes) {
    bundle.staffCalls = callsRes.docs
      .map(d => {
        const data = d.data() as StaffCallRequest;
        return { ...data, id: data.id || d.id };
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  if (branches) bundle.branches = branches;
  if (categories) bundle.categories = categories;
  if (vouchers) bundle.vouchers = vouchers;
  if (reviews) bundle.reviews = reviews;
  if (auditLogs) bundle.auditLogs = auditLogs;

  return bundle;
}

