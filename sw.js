/* Mahfazti V2.0.65 — fast parallel update-first PWA app shell with progress reporting. */
const CACHE_NAME = 'mahfazti-app-shell-v2.0.65';
const UPDATE_MARKER = new URL('__mahfazti_sw_update_marker__', self.registration.scope).toString();
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=2.0.65',
  './styles-home.css?v=2.0.65',
  './styles-log.css?v=2.0.65',
  './styles-reports.css?v=2.0.65',
  './styles-wallet.css?v=2.0.65',
  './styles-more.css?v=2.0.65',
  './styles-plan.css?v=2.0.65',
  './core.js?v=2.0.65',
  './security.js?v=2.0.65',
  './storage.js?v=2.0.65',
  './backup.js?v=2.0.65',
  './financial-engine.js?v=2.0.65',
  './brand-logos.js?v=2.0.65',
  './components.js?v=2.0.65',
  './i18n-en.js?v=2.0.65',
  './settings.js?v=2.0.65',
  './dashboard.js?v=2.0.65',
  './transactions.js?v=2.0.65',
  './migration.js?v=2.0.65',
  './mmbak.js?v=2.0.65',
  './accounts.js?v=2.0.65',
  './installments.js?v=2.0.65',
  './cards.js?v=2.0.65',
  './reports.js?v=2.0.65',
  './payroll.js?v=2.0.65',
  './analytics.js?v=2.0.65',
  './quick-entry.js?v=2.0.65',
  './sync.js?v=2.0.65',
  './management.js?v=2.0.65',
  './cloud-backup.js?v=2.0.65',
  './google-drive.js?v=2.0.65',
  './financial-tools.js?v=2.0.65',
  './plan.js?v=2.0.65',
  './single-currency.js?v=2.0.65',
  './home.js?v=2.0.65',
  './v200.js?v=2.0.65',
  './app.js?v=2.0.65',
  './version.json',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './vendor/sql-wasm.js?v=1.10.3',
  './vendor/sql-wasm.wasm.b64'
];

async function broadcastUpdateProgress(loaded, total, stage) {
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    for (const c of clients) {
      c.postMessage({ type: 'SW_UPDATE_PROGRESS', loaded, total, pct, stage: stage || 'downloading' });
    }
  } catch (_) {}
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const existing = await caches.keys();
    const hasPreviousAppShell = existing.some(name => name.startsWith('mahfazti-app-shell-') && name !== CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    const total = ASSETS.length;
    let loaded = 0;
    await broadcastUpdateProgress(0, total, 'downloading');

    /* 2.0.27: one missing/failed asset must not fail the whole
       update. Each asset is cached on its own; failures are
       skipped (the fetch handler will load them from the network
       on demand) and the update still activates. */
    const BATCH_SIZE = 6;
    const failedAssets = [];
    for (let i = 0; i < ASSETS.length; i += BATCH_SIZE) {
      const batch = ASSETS.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(batch.map(async asset => {
        const response = await fetch(asset, { cache: 'reload' });
        if (!response || (!response.ok && response.type !== 'opaque')) {
          throw new Error(`Mahfazti update asset failed: ${asset}`);
        }
        await cache.put(asset, response);
      }));
      results.forEach((r, k) => {
        if (r.status === 'rejected') failedAssets.push(batch[k]);
        loaded++;
      });
      await broadcastUpdateProgress(loaded, total, 'downloading');
    }
    if (failedAssets.length) {
      console.warn('Mahfazti update: skipped assets', failedAssets);
    }

    if (hasPreviousAppShell) {
      await cache.put(UPDATE_MARKER, new Response('refresh-existing-clients', {
        headers: { 'Content-Type': 'text/plain' }
      }));
    }
    await broadcastUpdateProgress(total, total, 'activating');
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const shouldRefreshClients = !!(await cache.match(UPDATE_MARKER));
    if (shouldRefreshClients) await cache.delete(UPDATE_MARKER);

    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith('mahfazti-app-shell-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));

    await self.clients.claim();

    if (shouldRefreshClients) {
      await broadcastUpdateProgress(ASSETS.length, ASSETS.length, 'reloading');
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const scope = new URL(self.registration.scope);
      await Promise.allSettled(windows.map(client => {
        const current = new URL(client.url);
        if (current.origin !== scope.origin || !current.pathname.startsWith(scope.pathname)) return Promise.resolve();
        current.searchParams.set('_xw_sw_update', CACHE_NAME);
        return client.navigate(current.toString());
      }));
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (url.pathname.endsWith('version.json')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }).catch(() => caches.match(event.request)));
    return;
  }

  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com') || url.hostname.includes('cdnjs.cloudflare.com')) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        const netFetch = fetch(event.request).then(res => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          }
          return res;
        }).catch(() => cached);
        return cached || netFetch;
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        return cached || fetch(event.request).then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          }
          return res;
        }).catch(() => caches.match('./index.html'));
      })
    );
  }
});
