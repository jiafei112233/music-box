// 坤坤盒离线缓存：加速二次访问，避免弱网下反复等 GitHub 下载
const CACHE_NAME = 'kk-box-v6';
const CORE = [
  './',
  'index.html',
  'home2.html',
  'mid.html',
  'enter.html',
  'games.html',
  'stickers.html',
  'yjwj.html',
  'hero.html',
  'safe.html',
  'assets/style.css',
  'assets/enter.js',
  'assets/sounds.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 音频支持 Range 请求，走浏览器原生缓存 + 我们自己的缓存策略谨慎处理
  if (req.headers.has('range')) {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // 图片 / 音频 / 语音：缓存优先，命中即用，后台更新
  if (/\.(png|jpe?g|webp|mp3|m4a|wav|ogg)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => {
        const network = fetch(req).then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
          }
          return res;
        }).catch(() => hit);
        return hit || network;
      })
    );
    return;
  }

  // HTML 页面：网络优先（保证改版能刷新），失败退回缓存
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then(h => h || caches.match('./index.html')))
    );
  }
});
