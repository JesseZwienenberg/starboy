// Keeps the whole game on the phone. `plugin.ts` fills in the list of files at build time.
// Files are stored under their own hash, so an update only fetches what changed and a
// half-finished update never touches the version that is being played.
const FILES = new Map(Object.entries(__FILES__));
const CACHE = 'starboy';
const scope = self.registration.scope;
const keyOf = (path) => `${scope}${path}?hash=${FILES.get(path)}`;

async function fingerprint(body) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...digest.subarray(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function store(cache, path) {
  if (await cache.match(keyOf(path))) return;
  const response = await fetch(scope + path, { cache: 'reload' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // Right after publishing a server can still hand out an old file. Then try again another time.
  const body = await response.clone().arrayBuffer();
  if (await fingerprint(body) !== FILES.get(path)) throw new Error(`${path}: not this version`);
  await cache.put(keyOf(path), new Response(body, { headers: { 'content-type': response.headers.get('content-type') ?? '' } }));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all([...FILES.keys()].map((path) => store(cache, path)));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const wanted = new Set([...FILES.keys()].map(keyOf));
    for (const request of await cache.keys()) if (!wanted.has(request.url)) await cache.delete(request);
    await self.clients.claim();
  })());
});

// The page asks for this at a quiet moment, never during an attempt.
self.addEventListener('message', (event) => {
  if (event.data === 'take-over') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const asked = request.url.slice(scope.length).replace(/[?#].*$/, '');
  const path = asked === '' ? 'index.html' : asked;
  if (!FILES.has(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(keyOf(path))) ?? fetch(request);
  })());
});
