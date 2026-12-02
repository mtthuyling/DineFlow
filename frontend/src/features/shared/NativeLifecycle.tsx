import { useEffect } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { parseTableLocator } from '../../lib/tableLocator';
export function NativeLifecycle() {
  useEffect(() => {
    const message = (event: MessageEvent) => {
      if (event.data?.type === 'dineflow:data-updated')
        window.dispatchEvent(new Event('dineflow:data-updated'));
    };
    navigator.serviceWorker?.addEventListener('message', message);
    if (!Capacitor.isNativePlatform())
      return () => navigator.serviceWorker?.removeEventListener('message', message);
    let disposed = false;
    const listeners: PluginListenerHandle[] = [];
    const keep = (promise: Promise<PluginListenerHandle>) =>
      promise.then((handle) => {
        if (disposed) return handle.remove();
        listeners.push(handle);
      });
    void (async () => {
      const [{ App }, { Network }, { Keyboard }, { SplashScreen }] = await Promise.all([
        import('@capacitor/app'),
        import('@capacitor/network'),
        import('@capacitor/keyboard'),
        import('@capacitor/splash-screen'),
      ]);
      if (disposed) return;
      await keep(
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) window.dispatchEvent(new Event('dineflow:permissions-invalidated'));
        }),
      );
      await keep(
        App.addListener('appUrlOpen', ({ url }) => {
          const locator = parseTableLocator(url);
          if (locator) {
            window.history.pushState(
              null,
              '',
              '/table?' + new URLSearchParams({ branch: locator.branch, session: locator.code }),
            );
            window.dispatchEvent(new Event('dineflow:table-link'));
          }
        }),
      );
      const launch = await App.getLaunchUrl();
      if (launch?.url) {
        const locator = parseTableLocator(launch.url);
        if (locator) {
          window.history.replaceState(
            null,
            '',
            '/table?' + new URLSearchParams({ branch: locator.branch, session: locator.code }),
          );
          window.dispatchEvent(new Event('dineflow:table-link'));
        }
      }
      await keep(
        App.addListener('backButton', () => {
          const dialog = Array.from(
            document.querySelectorAll<HTMLDialogElement>('dialog[open]'),
          ).at(-1);
          if (dialog) {
            const event = new Event('cancel', { cancelable: true });
            if (dialog.dispatchEvent(event) && dialog.open) dialog.close();
            return;
          }
          const handled = !window.dispatchEvent(new Event('dineflow:back', { cancelable: true }));
          if (!handled) void App.minimizeApp();
        }),
      );
      await keep(
        Network.addListener('networkStatusChange', (status) => {
          document.documentElement.dataset.offline = String(!status.connected);
          window.dispatchEvent(new Event('dineflow:network'));
        }),
      );
      const initial = await Network.getStatus();
      document.documentElement.dataset.offline = String(!initial.connected);
      window.dispatchEvent(new Event('dineflow:network'));
      await keep(
        Keyboard.addListener('keyboardWillShow', () =>
          document.documentElement.classList.add('df-keyboard-open'),
        ),
      );
      await keep(
        Keyboard.addListener('keyboardWillHide', () =>
          document.documentElement.classList.remove('df-keyboard-open'),
        ),
      );
      await SplashScreen.hide();
    })().catch(() => {
      window.dispatchEvent(
        new CustomEvent('dineflow:toast', {
          detail:
            'Một tính năng thiết bị chưa sẵn sàng. Bạn vẫn có thể dùng thao tác trên giao diện.',
        }),
      );
    });
    return () => {
      disposed = true;
      navigator.serviceWorker?.removeEventListener('message', message);
      listeners.forEach((handle) => void handle.remove());
    };
  }, []);
  return null;
}
