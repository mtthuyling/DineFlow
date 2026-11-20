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
import { firebaseDb, isFirebaseConfigured } from './firebase';
import type { MenuItem } from '../types';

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
  const docRef = doc(firebaseDb, 'menuItems', item.id);
  await setDoc(docRef, stripUndefined({ ...item, updatedAt: Date.now() }));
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
    const docRef = doc(firebaseDb, 'menuItems', item.id);
    batch.set(docRef, stripUndefined({ ...item, updatedAt: now }));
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

