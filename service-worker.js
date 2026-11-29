/* Chortkeh PWA Service Worker */
const CACHE_NAME = 'chortkeh-shell-v1.9.44';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

// نصب نسخه جدید
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      await cache.addAll(CORE_ASSETS);
    } catch (error) {
      console.warn('Some cache assets could not be loaded:', error);
    }

    await self.skipWaiting();
  })());
});

// فعال‌سازی و حذف کش‌های قدیمی
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys.map((key) => {
        if (
          key.startsWith('chortkeh-shell-') &&
          key !== CACHE_NAME
        ) {
          return caches.delete(key);
        }
      })
    );

    await self.clients.claim();
  })());
});

// مدیریت درخواست‌ها
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // صفحات اصلی: ابتدا دریافت نسخه جدید از اینترنت
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {
          cache: 'no-store'
        });

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            './index.html',
            response.clone()
          );
        }

        return response;

      } catch (error) {
        const cached = await caches.match('./index.html');

        if (cached) return cached;

        return new Response(
          'چرتکه در حالت آفلاین در دسترس نیست. اتصال اینترنت را بررسی کنید.',
          {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );
      }
    })());

    return;
  }

  // فایل‌های ثابت: ابتدا کش، سپس اینترنت
  event.respondWith((async () => {
    const cached = await caches.match(request);

    if (cached) return cached;

    const response = await fetch(request);

    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);

      await cache.put(
        request,
        response.clone()
      );
    }

    return response;
  })());
});
