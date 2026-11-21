import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from './firebase';
import type { MenuItem } from '../types';

export function isFirebaseSignedIn(): boolean {
  return Boolean(firebaseAuth?.currentUser);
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

