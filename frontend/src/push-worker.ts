/// <reference lib="webworker" />
import { initializeApp } from 'firebase/app';
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw';
declare const self: ServiceWorkerGlobalScope;
const raw = new URL(self.location.href).searchParams.get('firebase');
if (raw) {
  const messaging = getMessaging(initializeApp(JSON.parse(raw)));
  // Firebase displays notification payloads itself. Only wake visible clients here.
  onBackgroundMessage(messaging, async () => {
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      client.postMessage({ type: 'dineflow:data-updated' });
  });
}
