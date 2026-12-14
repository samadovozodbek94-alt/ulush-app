// Only handle failed launches. Never store private pages, credentials or account data.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== '/') return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ulush</title>
    <style>body{min-height:90vh;display:grid;place-items:center;background:#f6f7fc;color:#20213b;font:16px/1.6 system-ui;text-align:center}main{padding:24px;max-width:350px}b{color:#674fe5;font-size:22px}h1{font-size:24px}a{display:inline-block;padding:12px 24px;margin-top:10px;color:white;background:#674fe5;border-radius:14px;text-decoration:none}</style>
    <main><b>Ulush</b><h1>Ulanib bo‘lmadi</h1><p>Umumiy hisobni ko‘rish uchun internet aloqasini tekshiring.</p><a href="/">Qayta urinish</a></main></html>`,
          {
            status: 503,
            headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
          },
        ),
    ),
  );
});
