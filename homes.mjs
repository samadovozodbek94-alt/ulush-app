import {
  randomId as id,
  pinHash,
  fresh,
  today,
  calculate, split,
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
  const members=parse(r.members);
  return {
    id: k,
    title: r.title,
    invite: r.invite,
    group: members[0].tg ? r.group_id : null,
    rev: r.rev,
    db: parse(r.state),
    previous: r.state, tag:r.tag,
    ms: members,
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
  // Removed members must stay settled. Older inconsistent balances may only improve.
  if(h.previous && h.db.profiles.some(p=>p.removed)){
    const prev=parse(h.previous);
    const before=calculate(prev.expenses,prev.profiles.length,prev.payments).rows;
    const after=calculate(h.db.expenses,h.db.profiles.length,h.db.payments).rows;
    h.db.profiles.forEach((p,i)=>{
      if(p.removed && after[i].net && after[i].net!==before[i]?.net)
        fail('Bu amal uydan chiqqan sherik balansini o‘zgartiradi. Avval hisobni tekshiring.',400);
    });
  }
  if(replace || weeks.length){
    h.ms[0].historyTag=id();
    for(const m of h.ms)delete m.draft;
  }
  if(personal)h.ms.find(m=>m.uid===personal.uid).personalTag=id();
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
  if(personal){
    const {uid,e,op,entries}=personal;
    if(op==='merge'){
      for(let i=0;i<entries.length;i+=50)
        add(`INSERT OR IGNORE INTO personal
          SELECT ?,?,json_extract(value,'$.id'),value,json_extract(value,'$.stamp') FROM json_each(?) WHERE`,
          h.id,uid,json(entries.slice(i,i+50)));
    } else {
      if(op==='edit'||op==='delete')
        add('DELETE FROM personal WHERE household_id=? AND uid=? AND expense_id=? AND',h.id,uid,e.id);
      if(op!=='delete')add('INSERT INTO personal SELECT ?,?,?,?,? WHERE',h.id,uid,e.id,json(e),e.stamp);
    }
  }
  add('DELETE FROM routes WHERE household_id=? AND', h.id);
  const indexes = [];
  h.ms.forEach((m, i) => {
    if (!m.removed)
      for (const k of ['login', 'tg', 'code', 'groupCode', 'recovery']) if (m[k]) indexes.push([k, m[k], i]);
  });
  add(
    "INSERT INTO routes SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,json_extract(value,'$[2]') FROM json_each(?) WHERE",
    h.id,
    json(indexes),
  );
  if(h.rev){
    const valid=h.ms.filter(m=>!m.removed&&m.tg).map(m=>m.tg);
    if(h.group)valid.push(h.group);
    add("UPDATE deliveries SET message='',lease='cancelled',next_try=?,until_ms=? WHERE household_id=? AND message<>'' AND recipient NOT IN (SELECT value FROM json_each(?)) AND",
      9000000000000000,Date.now()+30*86400000,h.id,json(valid));
  }
  if (replace) add('DELETE FROM weeks WHERE household_id=? AND', h.id);
  for(let index=0;index<weeks.length;index+=20){
    const batch=weeks.slice(index,index+20).map(archiveBody);
    if(json(batch).length>700000){
      for(const w of batch)add('INSERT INTO weeks SELECT ?,?,? WHERE',h.id,w.end,json(w));
    }else add("INSERT INTO weeks SELECT ?,json_extract(value,'$.end'),value FROM json_each(?) WHERE",h.id,json(batch));
  }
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
  h.previous=body; h.tag=token;
}
const archive = async (D, h) =>
  (await rows(D, 'SELECT body FROM weeks WHERE household_id=? ORDER BY closed DESC', h.id)).map((x) =>
    parse(x.body),
  );
// Completed entries retain only delivery metadata for 30 days.
async function deliveryLog(D,h){
  const list=await rows(D,`SELECT recipient,lease,next_try,until_ms FROM deliveries
    WHERE household_id=? ORDER BY rowid DESC LIMIT 24`,h.id);
  return deliveryRows(list,h);
}
function deliveryRows(list,h,indexOnly=false){
  return list.map(x=>{
    const k=h.ms.findIndex(m=>m.tg===x.recipient);
    const done=['sent','expired','cancelled'].includes(x.lease);
    return {
      target:String(x.recipient).startsWith('-')?'Uy guruhi':(indexOnly&&k>=0?k:h.db.profiles[k]?.name||'Uzilgan profil'),
      status:done?x.lease:x.until_ms<=Date.now()?'expired':x.lease==='retry'?'retry':'queued',
      time: x.until_ms-(done?30:1)*86400000
    };
  });
}
async function response(env, h, i, extra = {}) {
  const D = env.DB,
    m = h.ms[i];
  const mine = m.personalTag && m.personalTag===env.cachedMine ? undefined : (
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
    archive:env.cachedHistory && env.cachedHistory === (h.ms[0].historyTag || 'legacy') ? undefined : await archive(D,h),
  };
  return {
    house: h.id,
    historyTag:h.ms[0].historyTag || 'legacy',
    personalTag:m.personalTag,
    recoveryReady:!!m.recovery,
    watch:await secret(env,json([h.tag,m.login,await session(env,h,m)])),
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
          deliveryLog: await deliveryLog(D,h),
          pending: (
            await one(
              D,
              'SELECT count(*) n FROM deliveries WHERE household_id=? AND length(message)>0 AND until_ms>?',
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
export async function api14(req, env, ctx, input) {
  const D = env.DB;
  if (
    req.method !== 'POST' ||
    req.headers.get('x-ulush') !== '14' ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    fail();
  if (req.headers.get('origin') && new URL(req.url).origin !== req.headers.get('origin')) fail();
  const a = input ?? await req.json(),
    op = a.op;
  if (['create', 'join', 'login', 'legacy','recover'].includes(op))
    await throttle(D, 'access:' + (await digest(req.headers.get('cf-connecting-ip') || 'local')), 60);
  if(op==='recover'){
    const code=String(a.recovery||'').trim();
    need(/^U16-[a-f0-9]{64}$/.test(code),'Tiklash kodini tekshiring.');
    const [house,index,member]=await find(D,'recovery',await digest(code));
    if(!house)fail('Tiklash kodi xato yoki ishlatilgan.',401);
    await verify(D,member,a.pin);
    delete member.recovery;
    delete member.code;
    delete member.groupCode;
    member.salt=id();
    member.login=await digest(await keyFor(env,member));
    await save(D,house);
    return access(env,house,index);
  }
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
    const m = { uid: id(), salt: id(), hash: await makePin(a.pin), personalTag:id() };
    m.login = await digest(await keyFor(env, m));
    h.ms.push(m);
    h.db.profiles.push({ name: validName(a.name), color: i % 8 });
    await save(D, h);
    return access(env, h, i);
  }
  const login=await digest(String(req.headers.get('x-profile')||''));
  // A matching version is only a hint. Authorize before returning any actual data.
  if(op==='read' && a.poll && a.watch){
    const ref=await one(D,`SELECT h.rev,h.tag,h.household_id,r.member_no FROM routes r JOIN homes h ON h.household_id=r.household_id
      WHERE r.kind='login' AND r.value=?`,login);
    if(ref && ref.rev===a.rev && await secret(env,json([ref.tag,login,req.headers.get('x-session')]))===a.watch)
    {
      if(a.pending && ref.member_no===0){
        const list=await one(D,"SELECT members FROM homes WHERE household_id=?",ref.household_id);
        const h={id:ref.household_id,ms:parse(list.members),db:{profiles:[]}};
        const changes=await rows(D,`SELECT recipient,lease,until_ms FROM deliveries WHERE household_id=? ORDER BY rowid DESC LIMIT 24`,ref.household_id);
        const pending=await one(D,"SELECT count(*) n FROM deliveries WHERE household_id=? AND message<>'' AND until_ms>?",h.id,Date.now());
        return {unchanged:true,pending:pending.n,deliveryLog:deliveryRows(changes,h,true)};
      }
      return {unchanged:true};
    }
  }
  const [h, i, m] = await find(D, 'login', login);
  if (!h) fail('Shaxsiy kalit topilmadi. Qayta kiring.', 401);
  if (op === 'login') {
    await verify(D, m, a.pin);
    return response(env,h,i,{key:req.headers.get('x-profile'),session:await session(env,h,m)});
  }
  if (req.headers.get('x-session') !== (await session(env, h, m))) fail('Profilga qayta kiring.', 401);
  env={...env,cachedHistory:a.historyTag,cachedMine:a.personalTag};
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
  if(op==='add' && a.start!==undefined && a.start!==db.start)stale();
  if(a.rev!==h.rev && !(op==='add' && a.start===db.start && a.roster===json(h.db.profiles.map((p,k)=>p.removed?null:[h.ms[k].uid,p.name])))) stale();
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
      await save(D,h,{personal:{uid:m.uid,e:item,op}});
      return response(env,h,i);
    }
    if (op === 'add') db.expenses.unshift(item);
    else db.expenses.splice(db.expenses.indexOf(prev), 1, ...(op === 'delete' ? [] : [item]));
  } else if(op==='recoveryCode'){
    await verify(D,m,a.pin);
    const code='U16-'+id()+id();
    m.recovery=await digest(code);
    extra.recoveryCode=code;
  } else if(op==='importPrivate'){
    const f=a.file;
    need(a.confirm===true && f?.house===h.id && f.uid===m.uid && Array.isArray(f.personal),'O‘z profilingizga tegishli shaxsiy JSON faylni tanlang.');
    const ids=new Set();
    const entries=f.personal.map(x=>{
      need(x && !ids.has(x.id) && x.author===i && x.payer===i && x.people?.length===1 && x.people[0]===i && Array.isArray(x.items) && x.items.every(t=>t&&typeof t==='object'),'Shaxsiy yozuv mos emas.');
      ids.add(x.id);
      return cleanExpense({...x,stamp:id()});
    });
    checkDB({...db,expenses:entries,payments:[]});
    opts.personal={op:'merge',entries,uid:m.uid};
  } else if (op === 'movePrivate') {
    const e=db.expenses.find(x=>x.id===a.id);
    if(!e||e.author!==i||e.payer!==i||e.stamp!==a.stamp)fail();
    db.expenses.splice(db.expenses.indexOf(e),1);
    opts.personal={uid:m.uid,e:{...e,id:id(),stamp:id(),people:[i]}};
  } else if (op === 'profile') {
    await verify(D, m, a.old);
    Object.assign(db.profiles[i], { name: validName(a.name), color: a.color, photo: a.photo || null });
    if (a.pin !== undefined) {m.hash = await makePin(a.pin); delete m.recovery;}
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
    if(h.invite)h.invite = invite();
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
    if(admin)h.group=null;
    delete m.draft; delete m.waitPersonal;delete m.pick;delete m.saved;delete m.receipt; delete m.tg;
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
    need(a.confirm === true && (db.expenses.length || db.payments?.length) && db.start === a.start, 'Haftani qayta tekshiring.');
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
        Array.isArray(file.db?.profiles) && file.db.profiles.length>0 &&
        file.db.profiles[0].uid===h.ms[0].uid && Array.isArray(file.db.archive) &&
        new Set(file.db.profiles.map(p=>p.uid)).size===file.db.profiles.length &&
        file.db.profiles.every(p=>h.ms.some(m=>m.uid===p.uid)),
      'Shu uyga tegishli zaxira nusxasini tanlang.',
    );
    try {
    const d = file.db;
    const clean = (w) => ({
      start: w.start,
      end: w.end,
      profiles: w.profiles.map(({ name, color, removed }) => ({ name, color, removed: !!removed })),
      expenses: w.expenses.map(cleanExpense),
      payments: w.payments || [],
    });
    const archive = d.archive.map(clean);
    const map=d.profiles.map(p=>h.ms.findIndex(m=>m.uid===p.uid));
    const remap=n=>{need(Number.isInteger(n)&&map[n]!==undefined,'Sherik topilmadi.');return map[n]};
    const current=clean(d);
    delete current.end;
    need(current.start<=Date.now() && archive.every(w=>w.end<=current.start) && new Set(archive.map(w=>w.end)).size===archive.length,'Arxiv sanalarini tekshiring.');
    current.expenses=current.expenses.map(e=>({...e,author:remap(e.author),payer:remap(e.payer),people:e.people.map(remap)}));
    current.payments=current.payments.map(p=>({...p,from:remap(p.from),to:remap(p.to),by:remap(p.by)}));
    const freshDB = { ...current, profiles: db.profiles, products: d.products, version: 2, archive };
    checkDB(freshDB);
    for (const w of archive) reconcile(w, true);
    h.db = { ...freshDB, archive: [] };
    opts.weeks = archive;
    opts.replace = true;
    } catch(e){if(e.status)throw e;fail('Nusxa tarkibi noto‘g‘ri. Hisob o‘zgarmadi.',400)}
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

    from = String(msg?.from?.id);
  let t=msg?.text?.trim()||'';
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
  const menu=(text,keyboard)=>({...reply(text),linked:true,keyboard,group:i===0&&!!h.group});
  const pairs=a=>a.reduce((r,x,k)=>{if(k%2===0)r.push([]);r.at(-1).push(x);return r},[]);
  const map={'🛒 Umumiy xarid':'Xarajat qo‘shish','🔒 Shaxsiy':'Shaxsiy','📊 Balans':'Balans','🤝 Qarzlar':'Qarz to‘ladim','📋 Hisobot':'Hisobot','📖 Tarix':'/tarix','❓ Yordam':'Yordam','❌ Bekor qilish':'/bekor','⚙️ Sozlamalar':'/sozlama'};
  if(Object.hasOwn(map,t))t=map[t];
  const key=/^✅ Saqlash · ([a-f0-9]{8})$/.exec(t);
  if(key){
    if(m.saved?.some(x=>x.token.startsWith(key[1])))return menu('Avval saqlangan. /hisobot');
    if(!m.draft?.token.startsWith(key[1]))return menu('Bu tugma eskirgan. /tarix');
    t='/umumiy_'+m.draft.token;
  }
  if(m.saved?.some(x=>x.update===u.update_id||x.source===u.update_id||t==='/umumiy_'+x.token))
    return menu('✅ Bu xarid avval saqlangan. /tarix');
  if(m.receipt?.update===u.update_id)return menu(m.receipt.text);
  const nav=['Balans','To‘lovlar','Hisobot','Yordam','Qarz to‘ladim','Guruhga yuborish','Xarajat qo‘shish','Shaxsiy'].includes(t)||/^\/(balans|tolovlar|hisobot|yordam|qarz|tarix|sozlama|xarajat|start|guruh)(\s|$)/.test(t);
  if(!start&&nav&&(m.waitPersonal||m.pick||m.draft)){
    delete m.waitPersonal;delete m.pick;delete m.draft;await save(D,h);
  }
  if(t==='/sozlama')return menu(h.title+' · '+h.db.profiles[i].name+'\n'+(i?'Sherik':'Admin')+' · Telegram ulangan.\nPIN, rasm va profilni Ulush → Sozlamalar orqali boshqaring.\n/bekor — kiritishni to‘xtatish\n/uzish — Telegramni uzish'+(i===0?' (uy guruhi ham uziladi)':''));
  if(t==='/tarix'){
    const mine=await rows(D,'SELECT body FROM personal WHERE household_id=? AND uid=? ORDER BY rowid DESC LIMIT 5',h.id,m.uid);
    const list=a=>a.map(e=>e.day+' · '+e.title+' · '+cash(e.amount)).join('\n')||'Xarid yo‘q';
    return menu('🏠 Joriy davr · oxirgi 5 xarid\n'+list(h.db.expenses.slice(0,5))+'\n\n🔒 Shaxsiy · oxirgi 5 xarid\n'+list(mine.map(x=>parse(x.body))));
  }
  if(t==='Xarajat qo‘shish')return menu('🏠 Mahsulotni tanlang yoki yozing. Masalan, Non 12k, Sut 15 ming.\nShaxsiy xarid uchun avval «Shaxsiy»ni bosing.',[...pairs(h.db.products.slice(0,20).map(x=>'🧺 '+x)),['🔒 Shaxsiy','❌ Bekor qilish']]);
  if(t.startsWith('🧺 ')||t.startsWith('🔐 ')){
    const own=t.startsWith('🔐 '),name=t.slice(3);
    if(!(own?['Taksi','Ovqat','Kiyim','Aloqa']:h.db.products).includes(name)||/[,|\n]/.test(name))return menu('Nomni summa bilan yozing.');
    delete m.draft;delete m.waitPersonal;
    m.pick={own,name,until:Date.now()+300000,from};await save(D,h);
    return menu((own?'🔒 Shaxsiy':'🏠 Umumiy')+' · '+name+'\nSummani yozing yoki tanlang.',[['12 000','25 000'],['45 000','60 000'],['❌ Bekor qilish']]);
  }
  if(!start&&m.pick&&!t.startsWith('/')){
    const p=m.pick;delete m.pick;
    if(p.from!==from||p.until<Date.now()){await save(D,h);return menu('Vaqt tugadi. Mahsulotni qayta tanlang.')}
    if(!/^\d[\d\s.,]*(?:k|ming|mln)?$/i.test(t)){await save(D,h);return menu('Tanlov bekor qilindi. Xaridni nomi va summasi bilan yozing.')}
    t=(p.own?'shaxsiy ':'')+p.name+' '+t;
  }
  const keyboard=d=>[['✅ Saqlash · '+d.token.slice(0,8)],...pairs(h.db.profiles.flatMap((p,k)=>p.removed?[]:[(d.entry.people.includes(k)?'☑':'☐')+' '+(k+1)+' · '+p.name])),['✏️ Qayta yozish','❌ Bekor qilish']];
  if(t==='✏️ Qayta yozish'){delete m.draft;await save(D,h);return menu('Nom va summani qayta yozing. Masalan, Tuxum 25 ming.')}
  const toggle=/^([☐☑]) (\d+) · (.+)$/.exec(t);
  if(toggle){
    const d=m.draft,k=Number(toggle[2])-1;
    if(!d||d.expires<Date.now()||d.tg!==from||d.roster!==json(h.db.profiles.map((p,k)=>p.removed?null:[h.ms[k].uid,p.name]))||h.db.profiles[k]?.name!==toggle[3]||h.db.profiles[k].removed)return menu('Ro‘yxat eskirgan. Xaridni qayta yozing.');
    const e=d.entry,set=new Set(e.people);
    toggle[1]==='☑'?set.delete(k):set.add(k);
    if(set.size<2)return menu('Kamida ikki kishi kerak. Avval boshqa sherikni qo‘shing.',keyboard(d));
    e.people=[...set].sort((a,b)=>a-b);const parts=split(e);
    d.token=id().slice(0,16);
    d.summary=[h.title+' · '+e.title+' · '+cash(e.amount),'To‘lovchi · '+h.db.profiles[i].name,...e.people.map(n=>h.db.profiles[n].name+' · '+cash(parts[n]))].join('\n');
    d.prompt=(d.prompt.startsWith('⚠️')?'⚠️ Yaqinda shunday xarid yozilgan.\n':'')+d.summary+'\nHali saqlanmadi. /umumiy_'+d.token+' yoki /bekor';
    await save(D,h);return menu(d.prompt,keyboard(d));
  }
  msg.text=t;
  if(t==='/uzish' && !start){
    if(i===0)h.group=null;
    for(const k of ['pick','saved','receipt','tg','groupCode','code','waitPersonal','draft'])delete m[k];
    await save(D,h);
    return {...reply(i===0?'Profil va uy guruhi uzildi.':'Profil uzildi.'),linked:false};
  }
  if(t==='/bekor'){delete m.pick;
    delete m.draft;delete m.waitPersonal;await save(D,h);
    return menu('Kiritish bekor qilindi.');
  }
  if(m.privateSeen?.some(x=>x[0]===u.update_id))return reply('Bu shaxsiy xarajat avval saqlangan.');
  const personal=/^\/?shaxsiy(?:@ulushhisobbot)?(?:\s|$)/iu;
  const explicit=personal.test(t);
  if(m.waitPersonal && (t==='Xarajat qo‘shish'||/^\/(xarajat|bekor|uzish)(\s|$)/.test(t))){
    delete m.waitPersonal;await save(D,h);
    if(t==='/bekor')return reply('Shaxsiy kiritish bekor qilindi.');
  }
  if(m.waitPersonal && !(m.until>Date.now())&&!explicit&&!t.startsWith("/")){delete m.waitPersonal;await save(D,h);return menu("Shaxsiy rejim tugadi. Shaxsiy xaridni shaxsiy deb boshlang.")}
  const pending=m.waitPersonal===from && !t.startsWith('/') && !['Balans','To‘lovlar','Hisobot','Yordam','Qarz to‘ladim','Guruhga yuborish'].includes(t);
  if (explicit || pending) {
    const line = explicit?t.replace(personal,'').trim():t;
    if (!line) {
      delete m.draft; m.waitPersonal=from;m.until=Date.now()+300000;await save(D,h);
      return menu('🔒 5 daqiqa ichida keyingi xarid shaxsiy hisobga yoziladi. Masalan, taksi 25000. Boshqa bo‘limga o‘tsangiz rejim tugaydi.',[['🔐 Taksi','🔐 Ovqat'],['🔐 Kiyim','🔐 Aloqa'],['❌ Bekor qilish']]);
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
    delete m.waitPersonal;delete m.draft;
    m.privateSeen=[...(m.privateSeen||[]).filter(x=>x[1]>Date.now()-86400000),[u.update_id,Date.now()]];
    await save(D,h,{personal:{uid:m.uid,e}});
    return menu(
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
  // Never post unqualified free text directly to a shared household.
  if(m.draft && m.draft.expires<Date.now())delete m.draft;
  const confirmation=/^\/umumiy_([a-f0-9]{16})$/.exec(t);
  const button=['Balans','To‘lovlar','Hisobot','Yordam','Qarz to‘ladim','Xarajat qo‘shish'].includes(t);
  if(!start && !button && (!t.startsWith('/')||confirmation)){
    if(!Number.isSafeInteger(msg.date)||Math.abs(Date.now()-1000*msg.date)>86400000)return reply('Xabar eskirgan.');
    const roster=json(h.db.profiles.map((p,k)=>p.removed?null:[h.ms[k].uid,p.name]));
    if(confirmation){
      const draft=m.draft;
      if(!draft || draft.token!==confirmation[1] || draft.expires<Date.now() ||
        draft.tg!==from || draft.start!==h.db.start || draft.roster!==roster)
        return reply('Tasdiq eskirgan yoki ro‘yxat o‘zgargan. Xaridni qayta yuboring.');
      m.saved=[...(m.saved||[]).slice(-39),{update:u.update_id,source:draft.update,token:draft.token}];
      m.lastApproved=draft.update;
      h.db.expenses.unshift(draft.entry);
      delete m.draft;
      await save(D,h);
      return menu('✅ Umumiy hisobga saqlandi.\n'+draft.summary);
    }
    if(m.draft?.update===u.update_id)return menu(m.draft.prompt,keyboard(m.draft));
    if(m.lastApproved===u.update_id)return reply('Bu xarid avval tasdiqlangan.');
    let entry;try{entry=parseExpense(t,h.db,i)}catch(err){return reply(err.message)}
    if(entry.people.length<2)return reply('Umumiy xarid uchun ikki sherik kerak. Shaxsiy xaridni «shaxsiy» bilan boshlang.');
    const token=id().slice(0,16), parts=split(entry);
    const summary=[h.title+' · '+entry.title+' · '+cash(entry.amount),
      ...entry.items.map(x=>x.name+' · '+cash(x.amount)),
      'To‘lovchi · '+h.db.profiles[i].name,
      ...entry.people.map(n=>h.db.profiles[n].name+' · '+cash(parts[n]))].join('\n');
    const duplicate=h.db.expenses.some(e=>e.payer===i&&e.title===entry.title&&e.amount===entry.amount&&Date.now()-e.time<300000);
    const prompt=(duplicate?'⚠️ Oxirgi 5 daqiqada shunday xarid yozilgan. Tekshirib oling.\n':'')+summary+'\n\nHali saqlanmadi. Umumiy hisobga yozish uchun bosing\n/umumiy_'+token+
      '\nBekor qilish /bekor\nFaqat o‘zingiz uchun «shaxsiy» deb boshlab qayta yuboring.';
    m.draft={entry,token,tg:from,summary,prompt,roster,start:h.db.start,update:u.update_id,expires:Date.now()+600000};
    await save(D,h);
    return menu(prompt,keyboard(m.draft));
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
  if (a.op === 'message'){
    try{return await incoming(env, a.update, a.groupAdmin)}
    catch(e){
      if(e.status===400 && a.update?.message?.chat.type==='private')
        return {id:String(a.update.message.chat.id),text:e.message};
      throw e;
    }
  }
  if (a.op === 'claim') {
    const now = Date.now(),
      lease = id();
    await SQL(D, "DELETE FROM deliveries WHERE until_ms<=? AND message=''", now).run();
    await SQL(D, "UPDATE deliveries SET lease='expired',message='',next_try=?,until_ms=? WHERE until_ms<=? AND message<>''",9000000000000000,now+30*86400000,now).run();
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
      await finishDelivery(D,j.id,lease,'cancelled');
      return { skip: true };
    }
    return { job: { key: j.id, lease, id: j.recipient, text: j.message } };
  }
  if(a.op==='retry'){
    await SQL(D,"UPDATE deliveries SET lease='retry',next_try=? WHERE id=? AND lease=?",Date.now()+300000,a.key,a.lease).run();
    return {ok:true};
  }
  if(a.op==='progress'){
    await SQL(D,"UPDATE deliveries SET message=?,next_try=? WHERE id=? AND lease=?",a.remaining,Date.now()+90000,a.key,a.lease).run();
    return {ok:true};
  }
  if (a.op === 'ack') {
    await finishDelivery(D,a.key,a.lease,'sent');
    return { ok: true };
  }
  fail();
}

async function finishDelivery(D,key,lease,status){
  await SQL(D,"UPDATE deliveries SET message='',lease=?,next_try=?,until_ms=? WHERE id=? AND lease=?",
    status,9000000000000000,Date.now()+30*86400000,key,lease).run();
}
