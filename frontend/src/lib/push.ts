import { Capacitor } from '@capacitor/core';
import type { ApiClient } from './apiClient';
import workerUrl from '../push-worker?worker&url';
let token: string | null = null;
let unregister: (() => Promise<void>) | null = null;
export async function enablePush(api: ApiClient): Promise<string> {
  if (import.meta.env.VITE_PUSH_ENABLED !== 'true')
    throw new Error(
      'Thông báo đẩy chưa được cấu hình. Dữ liệu vẫn tự cập nhật khi ứng dụng đang mở.',
    );
  if (!token) {
    const platform = Capacitor.getPlatform();
    if (platform === 'ios')
      throw new Error('Thông báo iOS cần cấu hình FCM native trên macOS. Chưa bật cho bản này.');
    if (platform === 'android') {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      let permission = await PushNotifications.checkPermissions();
      if (permission.receive === 'prompt')
        permission = await PushNotifications.requestPermissions();
      if (permission.receive !== 'granted')
        throw new Error('Bạn chưa cho phép thông báo. Có thể bật lại trong cài đặt thiết bị.');
      token = await new Promise<string>((resolve, reject) => {
        const handles: { remove: () => Promise<void> }[] = [];
        let settled = false;
        const finish = (value?: string, error?: unknown) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          handles.forEach((h) => void h.remove());
          if (value) resolve(value);
          else reject(error);
        };
        const timer = setTimeout(
          () =>
            finish(
              undefined,
              new Error(
                'Chưa lấy được FCM token. Kiểm tra google-services.json đúng application ID.',
              ),
            ),
          20000,
        );
        void (async () => {
          const success = await PushNotifications.addListener('registration', (t) =>
            finish(t.value),
          );
          if (settled) await success.remove();
          else handles.push(success);
          const failure = await PushNotifications.addListener('registrationError', () =>
            finish(undefined, new Error('Không đăng ký được thông báo thiết bị.')),
          );
          if (settled) await failure.remove();
          else handles.push(failure);
          if (!settled) await PushNotifications.register();
        })().catch((e) => finish(undefined, e));
      });
      const wake = await PushNotifications.addListener('pushNotificationReceived', () => {
        window.dispatchEvent(new Event('dineflow:data-updated'));
        window.dispatchEvent(
          new CustomEvent('dineflow:toast', {
            detail: 'DineFlow có cập nhật mới. Hãy kiểm tra đơn và yêu cầu khách.',
          }),
        );
      });
      const tap = await PushNotifications.addListener('pushNotificationActionPerformed', () =>
        window.dispatchEvent(new Event('dineflow:data-updated')),
      );
      unregister = async () => {
        await wake.remove();
        await tap.remove();
        await PushNotifications.unregister();
      };
    } else {
      const { getMessaging, getToken, isSupported, onMessage, deleteToken } =
        await import('firebase/messaging');
      const { firebaseApp } = await import('./firebase');
      if (!firebaseApp || !(await isSupported()) || !import.meta.env.VITE_FIREBASE_VAPID_KEY)
        throw new Error('Trình duyệt hoặc khóa VAPID chưa hỗ trợ thông báo.');
      if ((await Notification.requestPermission()) !== 'granted')
        throw new Error('Bạn chưa cho phép thông báo trình duyệt.');
      const url = new URL(workerUrl, window.location.href);
      url.searchParams.set('firebase', JSON.stringify(firebaseApp.options));
      const registration = await navigator.serviceWorker.register(url.href);
      const messaging = getMessaging(firebaseApp);
      token = await getToken(messaging, {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: registration,
      });
      const off = onMessage(messaging, () => {
        window.dispatchEvent(new Event('dineflow:data-updated'));
        window.dispatchEvent(
          new CustomEvent('dineflow:toast', { detail: 'DineFlow có cập nhật mới về đơn hàng.' }),
        );
      });
      unregister = async () => {
        off();
        await deleteToken(messaging);
      };
    }
  }
  if (!token) throw new Error('Chưa nhận được mã đăng ký thông báo.');
  await api.request('devices', {
    method: 'POST',
    identityOnly: true,
    body: { token, platform: Capacitor.getPlatform() === 'web' ? 'web' : 'android' },
  });
  return token;
}
export async function disablePush(api: ApiClient | null) {
  const value = token;
  token = null;
  try {
    if (value && api)
      await api.request('devices/unregister', {
        method: 'POST',
        identityOnly: true,
        body: { token: value },
      });
  } finally {
    const cleanup = unregister;
    unregister = null;
    if (cleanup) await cleanup();
    else if (import.meta.env.VITE_PUSH_ENABLED === 'true') {
      if (Capacitor.getPlatform() === 'android')
        await (await import('@capacitor/push-notifications')).PushNotifications.unregister();
      else if (Capacitor.getPlatform() === 'web') {
        const { firebaseApp } = await import('./firebase');
        const m = await import('firebase/messaging');
        if (firebaseApp && (await m.isSupported()))
          await m.deleteToken(m.getMessaging(firebaseApp));
      }
    }
  }
}
