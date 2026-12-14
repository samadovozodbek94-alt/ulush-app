import {
  randomId as id,
  pinHash,
  fresh,
  today,
  calculate,
  changePayment,
  sameTransfer,
  closeWeek,
  validate,
  reconcile,
  textOk,
  isAmount,
} from './core.mjs';
import { processBot, digest, parseExpense, report } from './bot.mjs';
import { stats, cash } from './stats.mjs';

const SQL = (D, q, ...p) => (p.length ? D.prepare(q).bind(...p) : D.prepare(q));
const one = (...p) => SQL(...p).first();
const rows = async (...p) => (await SQL(...p).all()).results;
const json = JSON.stringify,
  parse = JSON.parse;
const fail = (message = 'Ruxsat yo‘q.', status = 403) => {
  throw Object.assign(new Error(message), { status });
};
function need(x, msg = 'Ma’lumotni tekshiring.') {
  if (!x) fail(msg, 400);
}
const stale = () => fail('Hisob yangilandi. Qayta ochib tekshiring.', 409);
const validName = (name, n = 28) => {
  need(textOk(name, n) && !/[\r\n]/.test(name), 'Nomni tekshiring.');
  return name.trim();
};
const checkDB = (db) => {
  try {
    validate(db);
    reconcile(db);
  } catch {
    fail('Xarajatlar, sana yoki takrorlangan ismni tekshiring.', 400);
  }
};
const makePin = async (p) => {
  if (!p) return null;
  need(typeof p === 'string' && /^\d{4}$/.test(p), 'PIN 4 ta raqamdan iborat.');
  return pinHash(p);
};
const secret = (env, s) => digest(env.ULUSH_RELAY_KEY + ':v14:' + s);
const session = (env, h, m) => secret(env, json([h.id, m.uid, m.login, m.hash]));
const keyFor = (env, m) => secret(env, 'login:' + m.uid + ':' + m.salt);
const invite = () => id().slice(0, 16);
async function throttle(D, bucket, max) {
  const now = Date.now(),
    cut = now - 600000;
  const r = await one(
    D,
    'INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN starts<? THEN 1 ELSE hits+1 END,starts=CASE WHEN starts<? THEN excluded.starts ELSE starts END RETURNING hits',
    bucket,
    now,
    cut,
    cut,
  );
  if (r.hits > max) fail('Urinishlar ko‘paydi. 10 daqiqadan so‘ng qayta urining.', 429);
  if (Math.random() < 0.02) await SQL(D, 'DELETE FROM attempts WHERE starts<?', cut).run();
}
async function verify(D, m, pin) {
  if (!m.hash) return;
  await throttle(D, 'pin:' + m.uid, 10);
  if (!/^\d{4}$/.test(pin) || (await pinHash(pin, m.hash.split(':')[0])) !== m.hash)
    fail('PIN noto‘g‘ri.', 401);
  await SQL(D, 'DELETE FROM attempts WHERE bucket=?', 'pin:' + m.uid).run();
}
async function load(D, k) {
  const r = await one(D, 'SELECT * FROM homes WHERE household_id=?', k);
  if (!r) return null;
  return {
    id: k,
    title: r.title,
    invite: r.invite,
    group: r.group_id,
    rev: r.rev,
    db: parse(r.state),
    ms: parse(r.members),
  };
}
async function find(D, kind, value) {
  const a = await one(
    D,
    'SELECT household_id,member_no FROM routes WHERE kind=? AND value=?',
    kind,
    value,
  );
  if (!a) return [];
  const h = await load(D, a.household_id),
    m = h?.ms[a.member_no];
  if (!m || m.removed || m[kind] !== value) return [];
  return [h, a.member_no, m];
}
function archiveBody(w) {
  return {
    start: w.start,
    end: w.end,
    profiles: w.profiles.map(({ name, color, removed }) => ({ name, color, removed: !!removed })),
    expenses: w.expenses.map(cleanExpense),
    payments: w.payments || [],
    total: calculate(w.expenses, w.profiles.length).total,
  };
}
function cleanExpense(e) {
  const { id, title, time, day, amount, payer, author, people, items, stamp } = e;
  return {
    id,
    title,
    time,
    day,
    amount,
    payer,
    author,
    people,
    items: items.map(({ name, amount }) => ({ name, amount })),
    stamp,
  };
}
async function save(D, h, { weeks = [], replace = false, jobs = [], personal } = {}) {
  checkDB(h.db);
  const token = id(),
    body = json(h.db),
    members = json(h.ms);
  need(new TextEncoder().encode(body).length < 1800000, 'Davr juda katta. Haftani yoping.');
  const a = [
    h.rev
      ? SQL(
          D,
          'UPDATE homes SET rev=rev+1,tag=?,title=?,invite=?,group_id=?,state=?,members=? WHERE household_id=? AND rev=?',
          token,
          h.title,
          h.invite,
          h.group,
          body,
          members,
          h.id,
          h.rev,
        )
      : SQL(
          D,
          'INSERT OR IGNORE INTO homes VALUES(?,1,?,?,?,?,?,?)',
          h.id,
          token,
          h.title,
          h.invite,
          h.group,
          body,
          members,
        ),
  ];
  const guard = ' EXISTS(SELECT 1 FROM homes WHERE household_id=? AND tag=?)';
  const add = (q, ...vals) => a.push(SQL(D, q + guard, ...vals, h.id, token));
  if(personal) add('INSERT INTO personal SELECT ?,?,?,?,? WHERE',h.id,personal.uid,personal.e.id,json(personal.e),personal.e.stamp);
  add('DELETE FROM routes WHERE household_id=? AND', h.id);
  const indexes = [];
  h.ms.forEach((m, i) => {
    if (!m.removed)
      for (const k of ['login', 'tg', 'code', 'groupCode']) if (m[k]) indexes.push([k, m[k], i]);
  });
  add(
    "INSERT INTO routes SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,json_extract(value,'$[2]') FROM json_each(?) WHERE",
    h.id,
    json(indexes),
  );
  if (replace) add('DELETE FROM weeks WHERE household_id=? AND', h.id);
  for (const w of weeks) add('INSERT INTO weeks SELECT ?,?,? WHERE', h.id, w.end, json(archiveBody(w)));
  for (const j of jobs)
    add(
      'INSERT INTO deliveries SELECT ?,?,?,?,0,NULL,? WHERE',
      id(),
      h.id,
      j.to,
      j.text,
      Date.now() + 86400000,
    );
  const r = await D.batch(a);
  if (!r[0].meta.changes) stale();
  h.rev++;
}
const archive = async (D, h) =>
  (await rows(D, 'SELECT body FROM weeks WHERE household_id=? ORDER BY closed DESC', h.id)).map((x) =>
    parse(x.body),
  );
async function response(env, h, i, extra = {}) {
  const D = env.DB,
    m = h.ms[i];
  const mine = (
    await rows(
      D,
      'SELECT body FROM personal WHERE household_id=? AND uid=? ORDER BY rowid DESC',
      h.id,
      m.uid,
    )
  ).map((x) => parse(x.body));
  const db = {
    ...h.db,
    profiles: h.db.profiles.map((p, k) => ({ ...p, uid: h.ms[k].uid, pin: i === k && !!m.hash })),
    archive: await archive(D, h),
  };
  return {
    house: h.id,
    title: h.title,
    me: i,
    rev: h.rev,
    db,
    mine,
    linked: !!m.tg,
    bot: env.TG_BOT_NAME || 'UlushHisobBot',
    ...(i === 0
      ? {
          invite: h.invite,
          group: !!h.group,
          linkedCount: h.ms.filter((x) => x.tg && !x.removed).length,
          pending: (
            await one(
              D,
              'SELECT count(*) n FROM deliveries WHERE household_id=? AND until_ms>?',
              h.id,
              Date.now(),
            )
          ).n,
        }
      : {}),
    ...extra,
  };
}
async function access(env, h, i) {
  const m = h.ms[i],
    key = await keyFor(env, m);
  return response(env, h, i, { key, session: await session(env, h, m) });
}
function makeExpense(raw, db, i, personal, prev) {
  need(raw && Array.isArray(raw.items) && raw.items.length <= 200 && textOk(raw.id, 80));
  const e = cleanExpense({
    ...raw,
    author: prev?.author ?? i,
    time: prev?.time ?? Date.now(),
    stamp: id(),
    payer: personal ? i : raw.payer,
    people: personal ? [i] : raw.people,
  });
  need(
    e.day && Array.isArray(e.people) && e.people.length >= (personal ? 1 : 2),
    'Umumiy xarajat uchun kamida ikki sherikni tanlang.',
  );
  need(
    [e.payer, ...e.people].every(
      (k) => Number.isInteger(k) && db.profiles[k] && !db.profiles[k].removed,
    ),
    'Faol sherikni tanlang.',
  );
  checkDB({ ...db, expenses: [e], payments: [] });
  return e;
}
async function mine(D, h, i, e, op, stamp) {
  const uid = h.ms[i].uid;
  const g = ' AND EXISTS(SELECT 1 FROM homes WHERE household_id=? AND rev=?)';
  const q =
    op === 'add'
      ? SQL(
          D,
          'INSERT OR IGNORE INTO personal SELECT ?,?,?,?,? WHERE 1' + g,
          h.id,
          uid,
          e.id,
          json(e),
          e.stamp,
          h.id,
          h.rev,
        )
      : SQL(
          D,
          (op === 'delete' ? 'DELETE FROM personal' : 'UPDATE personal SET body=?,stamp=?') +
            ' WHERE household_id=? AND uid=? AND expense_id=? AND stamp=?' +
            g,
          ...(op === 'delete' ? [] : [json(e), e.stamp]),
          h.id,
          uid,
          e.id,
          stamp,
          h.id,
          h.rev,
        );
  return (await q.run()).meta.changes > 0;
}
function summary(h, w) {
  const a = stats(w.expenses);
  return [
    '🏠 ' + h.title + ' · Hafta yopildi',
    report(w),
    'Asosiy xaridlar',
    ...w.expenses
      .slice()
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3)
      .map((e) => e.title + ' · ' + cash(e.amount)),
    'Mahsulotlar',
    ...a.goods.slice(0, 5).map(([n, v]) => n + ' · ' + cash(v)),
  ].join('\n');
}
export async function api14(req, env, ctx) {
  const D = env.DB;
  if (
    req.method !== 'POST' ||
    req.headers.get('x-ulush') !== '14' ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    fail();
  if (req.headers.get('origin') && new URL(req.url).origin !== req.headers.get('origin')) fail();
  const a = await req.json(),
    op = a.op;
  if (['create', 'join', 'login', 'legacy'].includes(op))
    await throttle(D, 'access:' + (await digest(req.headers.get('cf-connecting-ip') || 'local')), 60);
  if (op === 'create' || op === 'join') {
    const isNew = op === 'create';
    if (isNew)
      await throttle(D, 'create:' + (await digest(req.headers.get('cf-connecting-ip') || 'local')), 12);
    const ref = isNew
      ? null
      : await one(
          D,
          'SELECT household_id FROM homes WHERE invite=?',
          String(a.invite).toLowerCase().trim(),
        );
    const h = isNew
      ? {
          id: id(),
          rev: 0,
          title: validName(a.title, 48),
          invite: invite(),
          group: null,
          db: { ...fresh(), profiles: [] },
          ms: [],
        }
      : ref && (await load(D, ref.household_id));
    need(
      h && h.invite && (isNew || h.invite === String(a.invite).toLowerCase().trim()),
      'Uy kodi eskirgan yoki xato.',
    );
    const i = h.ms.length;
    const m = { uid: id(), salt: id(), hash: await makePin(a.pin) };
    m.login = await digest(await keyFor(env, m));
    h.ms.push(m);
    h.db.profiles.push({ name: validName(a.name), color: i % 8 });
    await save(D, h);
    return access(env, h, i);
  }
  const [h, i, m] = await find(D, 'login', await digest(String(req.headers.get('x-profile') || '')));
  if (!h) fail('Shaxsiy kalit topilmadi. Qayta kiring.', 401);
  if (op === 'login') {
    await verify(D, m, a.pin);
    return response(env,h,i,{key:req.headers.get('x-profile'),session:await session(env,h,m)});
  }
  if (req.headers.get('x-session') !== (await session(env, h, m))) fail('Profilga qayta kiring.', 401);
  const db = h.db,
    admin = i === 0;
  if (op === 'read') {
    const r = await response(env, h, i);
    if (
      r.pending &&
      (await one(D, 'SELECT 1 FROM deliveries WHERE household_id=? AND next_try<=?', h.id, Date.now()))
    )
      ctx.waitUntil(kick(env).catch(() => {}));
    return r;
  }
  if (
    !admin &&
    [
      'invite',
      'pause',
      'remove',
      'products',
      'finish',
      'restore',
      'group',
      'ungroup',
      'title',
    ].includes(op)
  )
    fail();
  if (a.rev !== h.rev) stale();
  const extra = {},
    opts = {};
  if (['add', 'edit', 'delete'].includes(op)) {
    const priv = a.scope === 'private';
    need(priv || a.scope === 'shared');
    const k = a.entry?.id;
    need(textOk(k, 80));
    const stored = priv
      ? await one(
          D,
          'SELECT body FROM personal WHERE household_id=? AND uid=? AND expense_id=?',
          h.id,
          m.uid,
          k,
        )
      : null;
    const prev = priv ? stored && parse(stored.body) : db.expenses.find((x) => x.id === k);
    if (op === 'add' ? !!prev : !prev || prev.stamp !== a.entry.stamp) stale();
    if (prev && !admin && prev.author !== i) fail();
    const item = op === 'delete' ? prev : makeExpense(a.entry, db, i, priv, prev);
    if (priv) {
      if (!(await mine(D, h, i, item, op, prev?.stamp))) stale();
      return response(env, h, i);
    }
    if (op === 'add') db.expenses.unshift(item);
    else db.expenses.splice(db.expenses.indexOf(prev), 1, ...(op === 'delete' ? [] : [item]));
  } else if (op === 'movePrivate') {
    const e=db.expenses.find(x=>x.id===a.id);
    if(!e||e.author!==i||e.payer!==i||e.stamp!==a.stamp)fail();
    db.expenses.splice(db.expenses.indexOf(e),1);
    opts.personal={uid:m.uid,e:{...e,id:id(),stamp:id(),people:[i]}};
  } else if (op === 'profile') {
    await verify(D, m, a.old);
    Object.assign(db.profiles[i], { name: validName(a.name), color: a.color, photo: a.photo || null });
    if (a.pin !== undefined) m.hash = await makePin(a.pin);
    extra.session = await session(env, h, m);
  } else if (op === 'title') h.title = validName(a.title, 48);
  else if (op === 'invite') h.invite = invite();
  else if (op === 'pause') h.invite = null;
  else if (op === 'remove') {
    need(Number.isInteger(a.id) && a.id > 0 && h.ms[a.id] && !h.ms[a.id].removed);
    need(
      !calculate(db.expenses, h.ms.length, db.payments).rows[a.id].net,
      'Avval sherik bilan qarzni yoping.',
    );
    db.profiles[a.id].removed = true;
    h.ms[a.id] = { uid: h.ms[a.id].uid, removed: true };
    h.invite = invite();
  } else if (op === 'products') {
    need(Array.isArray(a.products) && a.products.every((x) => textOk(x, 72)));
    db.products = a.products;
  } else if (op === 'link' || op === 'group') {
    const code = id();
    extra.code = code;
    if (op === 'group') {
      need(m.tg, 'Avval Telegram profilingizni ulang.');
      m.groupCode = await digest(code);
      m.groupExpires = Date.now() + 600000;
    } else {
      need(!m.tg);
      m.code = await digest(code);
      m.expires = Date.now() + 600000;
    }
  } else if (op === 'unlink') {
    delete m.tg;
    delete m.code;
    delete m.groupCode;
  } else if (op === 'ungroup') {
    h.group = null;
    delete m.groupCode;
  } else if (op === 'payment') {
    const t = calculate(db.expenses, h.ms.length, db.payments).transfers.find(
      (x) => sameTransfer(x, a) && !!x.at !== a.paid && (!x.at || x.paymentId === a.paymentId),
    );
    need(t && typeof a.paid === 'boolean');
    if (![0, t.from, t.to].includes(i)) fail();
    changePayment(db, t, i);
  } else if (op === 'finish') {
    need(a.confirm === true && db.expenses.length && db.start === a.start, 'Haftani qayta tekshiring.');
    const closed = closeWeek(db);
    const w = closed.archive[0];
    opts.weeks = [w];
    h.db = { ...closed, archive: [] };
    const recipients = h.ms.filter((x) => !x.removed && x.tg).map((x) => x.tg);
    if (h.group) recipients.push(h.group);
    const text = summary(h, w);
    opts.jobs = [...new Set(recipients)].map((to) => ({ to, text }));
  } else if (op === 'restore') {
    const file = a.file;
    need(
      a.confirm &&
        file?.house === h.id &&
        file.db?.profiles?.length === h.ms.length &&
        file.db.profiles.every((p, n) => p.uid === h.ms[n].uid),
      'Shu uyga tegishli zaxira nusxasini tanlang.',
    );
    const d = file.db;
    const clean = (w) => ({
      start: w.start,
      end: w.end,
      profiles: w.profiles.map(({ name, color, removed }) => ({ name, color, removed: !!removed })),
      expenses: w.expenses.map(cleanExpense),
      payments: w.payments || [],
    });
    const archive = d.archive.map(clean);
    const freshDB = { ...clean(d), profiles: db.profiles, products: d.products, version: 2, archive };
    checkDB(freshDB);
    for (const w of archive) reconcile(w, true);
    h.db = { ...freshDB, archive: [] };
    opts.weeks = archive;
    opts.replace = true;
  } else fail('Buyruq topilmadi.', 400);
  await save(D, h, opts);
  if (opts.jobs?.length) ctx.waitUntil(kick(env).catch(() => {}));
  return response(env, h, i, extra);
}
async function kick(env) {
 if(env.BOT)await env.BOT.fetch('https://internal/notify',{method:'POST',headers:{'x-ulush-notify':env.ULUSH_RELAY_KEY}});
}
async function incoming(env, u, groupAdmin) {
  const D = env.DB,
    msg = u?.message,
    t = msg?.text?.trim() || '',
    from = String(msg?.from?.id);
  if (
    !t ||
    msg.from?.is_bot ||
    !Number.isSafeInteger(u.update_id) ||
    !Number.isSafeInteger(msg.from?.id)
  )
    return {};
  const reply = (text) => ({ id: String(msg.chat.id), text });
  if (['group', 'supergroup'].includes(msg.chat.type)) {
    const c = /^\/uy(?:@ulushhisobbot)?\s+([a-f0-9]{32})$/i.exec(t);
    if (!c) return {};
    const [h, i, m] = await find(D, 'groupCode', await digest(c[1]));
    if (!h || i !== 0 || m.tg !== from || !groupAdmin || m.groupExpires < Date.now())
      return reply('Ulash uchun ikkala joyda ham admin bo‘lish va yangi kod kerak.');
    h.group = String(msg.chat.id);
    delete m.groupCode;
    await save(D, h);
    return reply(h.title + ' · Haftalik hisobotlar shu guruhga yuboriladi.');
  }
  if (msg.chat.type !== 'private' || msg.chat.id !== msg.from.id) return {};
  const start = /^(?:\/start\s+)?([a-f0-9]{32})$/.exec(t);
  const linked = await find(D, 'tg', from);
  if (start && linked.length)
    return reply('Profil ulangan. Boshqa profil uchun avval /uzish buyrug‘ini yuboring.');
  const [h, i, m] = start ? await find(D, 'code', await digest(start[1])) : linked;
  if (!h) return reply('Ulush → Sozlamalar → Telegram bo‘limidan bir martalik kod oling.');
  if(m.privateSeen?.some(x=>x[0]===u.update_id))return reply('Bu shaxsiy xarajat avval saqlangan.');
  const personal=/^\/?shaxsiy(?:@ulushhisobbot)?(?:\s|$)/iu;
  const explicit=personal.test(t);
  if(m.waitPersonal && (t==='Xarajat qo‘shish'||/^\/(xarajat|bekor|uzish)(\s|$)/.test(t))){
    delete m.waitPersonal;await save(D,h);
    if(t==='/bekor')return reply('Shaxsiy kiritish bekor qilindi.');
  }
  const pending=m.waitPersonal===from && !t.startsWith('/') && !['Balans','To‘lovlar','Hisobot','Yordam','Qarz to‘ladim','Guruhga yuborish'].includes(t);
  if (explicit || pending) {
    const line = explicit?t.replace(personal,'').trim():t;
    if (!line) {
      m.waitPersonal=from;await save(D,h);
      return reply('🔒 Keyingi xarajat faqat shaxsiy hisobga yoziladi. Masalan, taksi 25000. Bekor qilish uchun /bekor');
    }
    if (line.includes('|')) return reply('Shaxsiy xarajatga sherik qo‘shilmaydi.');
    if (!Number.isSafeInteger(msg.date) || Math.abs(Date.now() - 1000 * msg.date) > 86400000)
      return reply('Xabar eskirgan.');
    let e;
    try {
      e = parseExpense(line, h.db, i);
    } catch {
      return reply('Masalan, shaxsiy taksi 25000');
    }
    e.id = 'tg-' + u.update_id;
    e.payer = i;
    e.people = [i];
    delete m.waitPersonal;
    m.privateSeen=[...(m.privateSeen||[]).filter(x=>x[1]>Date.now()-86400000),[u.update_id,Date.now()]];
    await save(D,h,{personal:{uid:m.uid,e}});
    return reply(
      '🔒 Shaxsiy hisob · ' + e.title + ' · ' + cash(e.amount) + '\nUmumiy balansga qo‘shilmadi.',
    );
  }
  if (/(?:^|[,\n])\s*\/?shaxsiy/iu.test(t.replace(/^\/xarajat\s+/i, '')))
    return reply('Shaxsiy va umumiy xaridlarni alohida xabarlarda yuboring.');
  if (t === '/guruh' || t === 'Guruhga yuborish') {
    if (i !== 0 || !h.group) return reply('Ulangan guruhga faqat uy admini yuboradi.');
    if (h.ms[0].lastGroup !== u.update_id) {
      h.ms[0].lastGroup = u.update_id;
      await save(D, h, { jobs: [{ to: h.group, text: h.title + '\n' + report(h.db) }] });
    }
    return reply('Hisobot navbatga qo‘shildi.');
  }
  const r = await processBot(
    { update: u },
    { DB: D, TG_GROUP_ID: h.group, multi: true },
    async (_, rev, db, ms) => {
      h.ms = ms;
      h.db = db;
      await save(D, h);
      return true;
    },
    { rev: h.rev, state: { db: h.db, members: h.ms } },
  );
  if (!r.ok) stale();
  const result = await r.json();
  if (result.text) result.text = h.title + '\n' + result.text;
  return result;
}
export async function botAction(env,a){const D=env.DB;
  if (a.op === 'message') return incoming(env, a.update, a.groupAdmin);
  if (a.op === 'claim') {
    const now = Date.now(),
      lease = id();
    await SQL(D, 'DELETE FROM deliveries WHERE until_ms<=?', now).run();
    const j = await one(
      D,
      'UPDATE deliveries SET lease=?,next_try=? WHERE id=(SELECT id FROM deliveries WHERE next_try<=? ORDER BY rowid LIMIT 1) RETURNING *',
      lease,
      now + 90000,
      now,
    );
    if (!j) return {};
    const h = await load(D, j.household_id);
    if (j.recipient !== h.group && !h.ms.some((m) => m.tg === j.recipient && !m.removed)) {
      await SQL(D, 'DELETE FROM deliveries WHERE id=? AND lease=?', j.id, lease).run();
      return { skip: true };
    }
    return { job: { key: j.id, lease, id: j.recipient, text: j.message } };
  }
  if (a.op === 'ack') {
    await SQL(D, 'DELETE FROM deliveries WHERE id=? AND lease=?', a.key, a.lease).run();
    return { ok: true };
  }
  fail();
}
