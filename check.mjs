import assert from 'node:assert/strict';
import worker from './dist/server/index.js';
import relay from './dist/bot.js';
import { mockDb } from './local-db.mjs';
import { digest } from './bot.mjs';
import { today, fresh, randomId } from './core.mjs';
import { dates, stats } from './stats.mjs';
const key = randomId() + randomId(),
  bridge = randomId() + randomId();
const site = {
  DB: mockDb(),
  TG_BRIDGE_SHA256: await digest(bridge),
  ULUSH_RELAY_KEY: key,
  ULUSH_OWNER: 'old@example.test',
  TG_BOT_NAME: 'UlushHisobBot',
};
const remote = { DB: mockDb(), ULUSH_RELAY_KEY: key, TG_BRIDGE_SECRET: bridge, UlushHisobBot: 'fake' };
const tasks = [],
  ctx = {
    waitUntil(p) {
      tasks.push(p);
    },
  };
const finish = async () => {
  while (tasks.length) await tasks.shift();
};
const e = { op: 'create', title: 'Uy', name: 'Ali', pin: '1234' };
async function call(who, a, status = 200, extra = {}) {
  const resp = await worker.fetch(
    new Request('https://example.test/api/v14', {
      method: 'POST',
      headers: {
        'X-Ulush': '14',
        'Content-Type': 'application/json',
        'X-Profile': who?.key || '',
        'X-Session': who?.session || '',
        ...extra,
      },
      body: JSON.stringify({ rev: who?.rev, ...a }),
    }),
    site,
    ctx,
  );
  const data = await resp.json();
  assert.equal(resp.status, status, JSON.stringify([a.op, data.error]));
  if (who && status === 200) Object.assign(who, data);
  return data;
}
remote.MAIN=site.DB;
site.BOT={fetch:(u,o)=>relay.fetch(new Request(u,o),remote,ctx)};
const {api14}=await import('./homes.mjs');
const A=await api14(new Request('https://example.test/api/v14',{method:'POST',headers:{'X-Ulush':'14','content-type':'application/json'},body:JSON.stringify(e)}),site,ctx);
const old=A.key;
await call(A,{op:'login',pin:'1234'});
assert.equal(A.key,old);
assert.equal((await worker.fetch(new Request('https://example.test/migration/v1'),site,ctx)).status,404);
const 
  B = await call(null, e);
const C = await call(null, { op: 'join', name: 'Vali', invite: A.invite });
assert(!C.invite);
assert.notEqual(A.house, B.house);
await call(A, { op: 'login', pin: '1234' });
await call(B, { op: 'login', pin: '1111' }, 401);
await call({ ...A, session: B.session }, { op: 'read' }, 401);
await call(C, { op: 'invite' }, 403);
const entry = {
  title: 'Taksi',
  payer: 0,
  people: [0, 1],
  id: randomId(),
  amount: 25000,
  items: [],
  day: today(),
};
await call(C, { op: 'add', scope: 'private', entry });
await call(A, { op: 'read' });
assert.equal(A.mine.length, 0);
assert.equal(A.db.expenses.length, 0);
await call(A, {
  op: 'add',
  scope: 'shared',
  entry: {
    ...entry,
    title: 'Bozor',
    items: [
      { name: 'tuxum', amount: 12000 },
      { name: 'Tuxum ', amount: 13000 },
    ],
  },
});
await call(B, { op: 'read' });
assert.equal(B.db.expenses.length, 0);
assert.deepEqual(stats(A.db.expenses).goods, [['Tuxum', 25000]]);
const sent = [];
globalThis.fetch = async (u, o) => {
  const url = new URL(u);
  if (url.hostname.endsWith('chatgpt.site')) return worker.fetch(new Request(u, o), site, ctx);
  if (url.hostname.endsWith('workers.dev')) return relay.fetch(new Request(u, o), remote, ctx);
  assert.equal(url.hostname, 'api.telegram.org');
  if (url.pathname.endsWith('sendMessage')) sent.push(JSON.parse(o.body));
  return Response.json({ ok: true, result: { status: 'administrator', username: 'UlushHisobBot' } });
};
let seq = 0;
const msg = async (text, n = 88, group = false, update_id = ++seq) => {
  const res = await relay.fetch(
    new Request('https://example.test/telegram', {
      method: 'POST',
      headers: { 'X-Telegram-Bot-Api-Secret-Token': await digest('ulush-hook-' + bridge + '-' + key) },
      body: JSON.stringify({
        update_id,
        message: {
          text,
          date: Math.floor(Date.now() / 1000),
          from: { id: n },
          chat: { id: group ? -123 : n, type: group ? 'group' : 'private' },
        },
      }),
    }),
    remote,
    ctx,
  );
  assert.equal(res.status, 200);
  await finish();
};
await call(A, { op: 'link' });
await msg('/start ' + A.code);
assert.match(sent.at(-1).text, /Ulandi/);
await msg('shaxsiy taksi 25000');
await msg('shaxsiy taksi 25000', 88, false, seq);
await msg('/shaxsiy');
await msg('taksi 25000');
await msg('taksi 25000',88,false,seq);
await msg('Non 12000');await msg(sent.at(-1).text.match(/\/umumiy_\w+/)[0]);
await call(A,{op:'read'});
const item=A.db.expenses[0];
await call(A,{op:'movePrivate',id:item.id,stamp:item.stamp});
await msg('Non 12000');await msg(sent.at(-1).text.match(/\/umumiy_\w+/)[0]);
await call(A, { op: 'read' });
assert.equal(A.mine.length, 3);
assert.equal(A.db.expenses.length, 2);
await call(C, { op: 'read' });
assert.equal(C.mine.length, 1);
await call(A, { op: 'group' });
await msg('/uy@UlushHisobBot ' + A.code, 88, true);
await call(A, { op: 'read' });
assert.equal(A.group, true);
await call(A, { op: 'finish', confirm: true, start: A.db.start });
await finish();
assert.equal(A.db.archive.length, 1);
assert.equal(A.mine.length, 3);
const reports = sent.filter((j) => j.text.includes('Hafta yopildi'));
assert.equal(reports.length, 2);
assert(reports.every((j) => j.text.includes('Tuxum') && !j.text.toLowerCase().includes('taksi')));
assert.equal((await call(B, { op: 'read' })).db.archive.length, 0);
await call(A, { op: 'restore', file: { house: A.house, db: A.db }, confirm: true });
await call(A, { op: 'remove', id: 1 });
await call(C, { op: 'read' }, 401);
console.log(
  'PASS multi-house, old key preserved, login, roles, date reports, private ledger, webhook, replay, automatic DM + group, restore, removal',
);