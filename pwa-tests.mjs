import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from './dist/server/index.js';
const origin = 'https://example.test';
const get = (path, method = 'GET') => worker.fetch(new Request(origin + path, { method }), {});
const html = await (await get('/?install=1')).text();
assert.match(html, /rel="manifest" href="\/manifest.webmanifest" crossorigin="use-credentials"/);
assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\/ulush-180.png"/);
assert.ok(html.includes('data:image/png;base64,'));
const res = await get('/manifest.webmanifest');
assert.match(res.headers.get('content-type'), /application\/manifest\+json/);
const config = await res.json();
assert.equal(config.display, 'standalone');
assert.equal(config.short_name, 'Ulush');
assert.equal(config.start_url, '/');
assert.equal(config.scope, '/');
assert.equal(config.icons.length, 3);
for (const { src, sizes } of [
  ...config.icons,
  { src: '/ulush-32.png', sizes: '32x32' },
  { src: '/ulush-180.png', sizes: '180x180' },
]) {
  const r = await get(src);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  const b = Buffer.from(await r.arrayBuffer());
  assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), sizes);
  assert.equal((await (await get(src, 'HEAD')).arrayBuffer()).byteLength, 0);
}
const sw = await get('/sw.js');
assert.equal(sw.headers.get('service-worker-allowed'), '/');
assert.match(sw.headers.get('content-type'), /javascript/);
let handler;
vm.runInNewContext(await sw.text(), {
  self: {
    location: { origin },
    addEventListener: (key, fn) => {
      if (key === 'fetch') handler = fn;
    },
  },
  fetch: async () => {
    throw Error('offline');
  },
  Response,
  URL,
});
function run(url, mode = 'navigate', method = 'GET') {
  let response;
  handler({
    request: { url, mode, method },
    respondWith: (p) => {
      response = p;
    },
  });
  return response;
}
assert.equal(run(origin + '/api/house'), undefined);
assert.equal(run(origin + '/', 'cors'), undefined);
assert.equal(run(origin + '/', 'navigate', 'POST'), undefined);
assert.equal(run('https://elsewhere.test/'), undefined);
const offline = await run(origin + '/');
assert.equal(offline.status, 503);
assert.match(await offline.text(), /Qayta urinish/);
console.log('PASS standalone launch, icons, signed-in manifest link, offline fallback and API bypass');
