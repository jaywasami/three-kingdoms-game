// 離線遊玩小幫手（由 tools/build-sw.js 自動產生，請勿直接修改 sw.js）
// 第一次打開遊戲時，把遊戲檔案與武將頭像存進手機；之後沒有網路也能玩。
// 有網路時一律先抓最新的程式，所以遊戲更新後，玩家下次打開就是新版。
const CORE_CACHE = 'sanguo-core-__CORE_VERSION__';
const PORTRAIT_CACHE = 'sanguo-portraits-__PORTRAIT_VERSION__';
const CORE_FILES = __CORE__;
const PORTRAIT_FILES = __PORTRAITS__;
const NETWORK_TIMEOUT_MS = 5000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const core = await caches.open(CORE_CACHE);
    await core.addAll(CORE_FILES.map(u => new Request(u, { cache: 'reload' })));
    // 頭像盡量先存；個別失敗不影響安裝，之後看到時會再補存
    const pc = await caches.open(PORTRAIT_CACHE);
    await Promise.allSettled(PORTRAIT_FILES.map(async (u) => {
      if (await pc.match(u)) return;
      const res = await fetch(u);
      if (res.ok) await pc.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [CORE_CACHE, PORTRAIT_CACHE];
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('sanguo-') && !keep.includes(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isCodeRequest(req, url) {
  return req.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith('/');
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

async function networkFirst(req) {
  const cache = await caches.open(CORE_CACHE);
  try {
    const res = await withTimeout(fetch(req), NETWORK_TIMEOUT_MS);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const page = await cache.match('index.html');
      if (page) return page;
    }
    throw e;
  }
}

async function cacheFirst(req, url) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const name = url.pathname.includes('/assets/portraits/') ? PORTRAIT_CACHE : CORE_CACHE;
    const cache = await caches.open(name);
    cache.put(req, res.clone());
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(isCodeRequest(req, url) ? networkFirst(req) : cacheFirst(req, url));
});
