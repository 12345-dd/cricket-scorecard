// Keeps a copy of the app on the device, so it opens without a connection.
// offlinePlugin.js fills in the version and the files when the app is built.
const CACHE = 'app-__VERSION__';
const FILES = __FILES__;
const SLOW_MS = 3000;

// Many hosts mark files as varying by origin. They are the same file, so that is ignored.
const savedCopy = (path) => caches.match(path, { ignoreVary: true });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('app-') && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// The newest page when the connection is good, or the copy when it is slow or missing.
async function openPage(request) {
  const copy = await savedCopy('/');
  const slow = new Promise((resolve) => {
    setTimeout(() => resolve(copy), SLOW_MS);
  });
  const fresh = fetch(request).then((response) => (response.status >= 500 && copy ? copy : response));
  return copy ? Promise.race([fresh.catch(() => copy), slow]) : fresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Scores and accounts always come from the server.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (FILES.includes(url.pathname)) event.respondWith(savedCopy(url.pathname).then((copy) => copy ?? fetch(request)));
});
