import {
  active,
  calculate,
  check,
  hex,
  isAmount,
  paidFor,
  changePayment,
  randomId,
  reconcile,
  split,
  today,
  validate,
} from './core.mjs';
const sum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';
const clean = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[‘’ʻʼ`]/g, "'")
    .replace(/\s+/g, ' ');
const userError = (msg) => {
  throw new Error(msg);
};
const date = (t) => today(t).split('-').reverse().join('.');
export async function digest(s) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
export function enabled(env) {
  return (
    /^[a-z0-9_]{5,32}$/i.test(env.TG_BOT_NAME || '') && /^[a-f0-9]{64}$/.test(env.TG_BRIDGE_SHA256 || env.TG_BRIDGE_SECRET || '')
  );
}
export const groupId = (env) => (/^-\d+$/.test(env.TG_GROUP_ID || '') ? String(env.TG_GROUP_ID) : null);
export function parseExpense(text, db, me) {
  const pieces = text.split('|').map((x) => x.trim()),
    [body, target] = pieces,
    ids = active(db);
  if (!body || pieces.length > 2 || (pieces.length === 2 && !target))
    userError('Masalan, Non 12000 | 3 kishi');
  let people = ids;
  if (target) {
    const count = /^(\d+)\s*kishi$/i.exec(target);
    if (count) {
      const n = Number(count[1]);
      if (n < 1 || n > ids.length) userError('Kishi soni 1 dan ' + ids.length + ' gacha bo‘lsin.');
      people = [me, ...ids.filter((i) => i !== me)].slice(0, n);
    } else {
      people = target.split(',').map((name) => {
        let key = clean(name);
        if (key === 'men') return me;
        const exact = ids.filter((i) => clean(db.profiles[i].name) === key);
        const matches = exact.length
          ? exact
          : ids.filter((i) => clean(db.profiles[i].name).split(' ').includes(key));
        if (matches.length !== 1)
          userError(
            'Ismni aniqlab bo‘lmadi. To‘liq ismni yozing. Faol sheriklar: ' +
              ids.map((i) => db.profiles[i].name).join(', '),
          );
        return matches[0];
      });
      if (new Set(people).size !== people.length) userError('Bitta sherik ikki marta tanlangan.');
    }
  }
  people.sort((a, b) => a - b);
  const lines = body.replace(/[\u202f\u00a0]/g,' ').replace(/(\d),(?=\d{3}(?:,|\s|$))/g,'$1').replace(/\s(\d+)(?:[.,](\d{1,3}))?\s*(k|ming|mln)(?=\s*(?:,|\n|$))/gi,(_,a,b='',unit)=>' '+a+b.padEnd(unit.toLowerCase()==='mln'?6:3,'0')).split(/[,\n]/).map((row) => {
    const m = /^(.+?)\s+(\d{1,3}(?: \d{3})+|\d+)(?:\s*so['‘’ʻʼ]?m)?$/i.exec(row.trim());
    if (!m || !m[1].trim() || /(?:^|\s)\d+[.,]?$/u.test(m[1]) || m[1].length > 72 || !isAmount(Number(m[2].replaceAll(' ', ''))))
      userError('Nom va musbat summani yozing. Masalan, Non 12000, Tuxum 24000');
    return { name: m[1].trim(), amount: Number(m[2].replaceAll(' ', '')) };
  });
  const amount = lines.reduce((s, x) => s + x.amount, 0);
  if (!isAmount(amount)) userError('Jami summa juda katta.');
  const time = Date.now();
  return {
    id: randomId(),
    stamp: randomId(),
    time,
    day: today(time),
    payer: me,
    author: me,
    amount,
    people,
    items: lines.length > 1 || db.products?.some(x=>clean(x)===clean(lines[0].name)) ? lines : [],
    title: lines
      .map((x) => x.name)
      .join(', ')
      .slice(0, 100),
  };
}
export function report(w, mode = '/hisobot') {
  const { rows, transfers, total } = calculate(w.expenses, w.profiles.length, w.payments),
    name = (i) => w.profiles[i].name;
  const lines = [
    w.end ? '🏠 Ulush · Yakuniy hisobot' : '🏠 Ulush · Joriy hisob',
    date(w.start) + ' – ' + date(w.end || Date.now()),
    w.expenses.length + ' ta xarid · ' + sum(total),
  ];
  if (mode !== '/tolovlar') {
    lines.push('', '📊 Balanslar');
    rows.forEach((r, i) => {
      if (!w.profiles[i].removed || r.paid || r.share || r.net)
        lines.push(
          name(i) + ' · ' + (r.net > 0 ? '+' : '') + sum(r.net),
          'To‘ladi ' + sum(r.paid) + ' · Ulushi ' + sum(r.share),
        );
    });
  }
  if (mode !== '/balans') {
    lines.push('', '🤝 Kim kimga to‘laydi?');
    for (const t of transfers)
      lines.push(
        (paidFor(w, t) ? '✅ To‘landi' : '⏳ Ochiq') +
          ' · ' +
          name(t.from) +
          ' → ' +
          name(t.to) +
          ' · ' +
          sum(t.value),
      );
    lines.push(
      transfers.length ? 'Belgilar qo‘lda qo‘yiladi. Bank to‘lovlari tekshirilmaydi.' : 'Qarzlar yo‘q.',
    );
  }
  return lines.join('\n');
}
const help = [
  'Ulush 16.1 · Buyruqlar',
  '/shaxsiy — faqat o‘zim uchun, masalan shaxsiy taksi 25000',
  '/xarajat Non 12000 — umumiyga darhol yozish',
  'Oddiy xabarni umumiyga yozishdan oldin tasdiqlang. /bekor — bekor qilish.',
  '/tarix — oxirgi xaridlar',
  '12k, 25 ming, 1.5 mln yozish mumkin. ☑ tugmasi bilan sherikni olib tashlang.',
  '/qarz — to‘lovni belgilash yoki bekor qilish',
  '/balans — sheriklar balansi',
  '/tolovlar — ochiq va yopilgan to‘lovlar',
  '/hisobot — nusxalash uchun hisobot',
  '/yordam — shu qo‘llanma',
  '/uzish — profilni uzish',
  '',
  'Bozorlik 320000',
  'Non 12000, Tuxum 24000, Sut 15000',
  'Non 12000 | 3 kishi',
  'Sut 15000 | men, Karimov Islom',
  '',
  'To‘lovchi siz bo‘lasiz. Soni yozilsa, siz va ro‘yxat boshidan qolgan faol sheriklar tanlanadi. Ismlarni vergul bilan ajrating. Xatoni saytda tuzating.',
].join('\n');
const commands = {
  'Xarajat qo‘shish': '/xarajat',
  'Qarz to‘ladim': '/qarz',
  Balans: '/balans',
  'To‘lovlar': '/tolovlar',
  Hisobot: '/hisobot',
  Yordam: '/yordam',
  'Guruhga yuborish': '/guruh',
};
export function enqueue(members, w, env, target) {
  const a = members[0],
    text = report(w);
  const ids =
    target === 'group' ? [groupId(env)] : members.filter((m) => !m.removed && m.tg).map((m) => m.tg);
  check(enabled(env) && ids.length && ids.every(Boolean), 'Telegram manzili sozlanmagan.');
  a.queue ??= [];
  check(
    a.queue.length + ids.length <= 100,
    'Telegram navbati to‘la. Xabarsiz yoping yoki keyinroq urining.',
  );
  for (const id of ids) {
    const uid = members.find((m) => m.tg === id)?.uid;
    a.queue.push({ key: randomId(), uid, id, text, until: Date.now() + 86400000 });
  }
}
function valid(job, members, env) {
  return (
    job.until > Date.now() &&
    (job.id.startsWith('-')
      ? job.id === groupId(env)
      : members.some((m) => m.tg === job.id && m.uid === job.uid && !m.removed))
  );
}
export async function routeBot(request, env, commit) {
  if (
    !enabled(env) ||
    request.method !== 'POST' ||
    !/^[a-f0-9]{64}$/.test(request.headers.get('x-ulush-bridge') || '') ||
    (await digest(request.headers.get('x-ulush-bridge'))) !==
      (env.TG_BRIDGE_SHA256 || (await digest(env.TG_BRIDGE_SECRET)))
  )
    return Response.json({ error: 'Ruxsat yo‘q' }, { status: 403 });
  return processBot(await request.json(),env,commit);
}
export async function processBot(body,env,commit,replica=null){
  const DB=env.DB;
  for (let a = 0; a < 5; a++) {
    const meta = replica ? {rev:replica.rev,members:JSON.stringify(replica.state.members)} : await DB.prepare('SELECT rev,members FROM household WHERE id=1').first();
    if (!meta) return Response.json({ error: 'Avval saytga kiring.' }, { status: 503 });
    const { rev } = meta,
      members = JSON.parse(meta.members),
      owner = members[0];
    if (body.op === 'ping') return Response.json({ name: env.TG_BOT_NAME });
    if (body.op === 'claim' && !owner.queue?.length) return Response.json({ job: null });
    const r = replica ? null : await DB.prepare(
      'SELECT body FROM ledger WHERE EXISTS(SELECT 1 FROM household WHERE id=1 AND rev=?) ORDER BY part',
    )
      .bind(rev)
      .all();
    if (r && !r.results.length) continue;
    const db = replica ? replica.state.db : JSON.parse(r.results.map((v) => v.body).join(''));
    const save = async () => {
      const ok=await commit(DB,rev,db,members);
      if(replica && !ok) throw Error('retry');
      return ok;
    };
    if (body.op === 'claim' || body.op === 'ack') {
      const q = owner.queue || [];
      owner.queue = q.filter(
        (j) =>
          valid(j, members, env) && !(body.op === 'ack' && j.key === body.key && j.lease === body.lease),
      );
      const job = body.op === 'claim' && owner.queue.find((j) => !(j.busy > Date.now()));
      if (job) Object.assign(job, { busy: Date.now() + 120000, lease: randomId() });
      if ((job || q.length !== owner.queue.length) && !(await save())) continue;
      return Response.json({ job: job || null });
    }
    const u = body.update,
      m = u?.message;
    if (
      !Number.isSafeInteger(u?.update_id) ||
      !m?.text ||
      m.from?.is_bot ||
      m.chat?.type !== 'private' ||
      !Number.isSafeInteger(m.from?.id) ||
      m.chat.id !== m.from.id
    )
      return Response.json({});
    const id = String(m.from.id),
      t = m.text.trim(),
      cmd = Object.hasOwn(commands, t) ? commands[t] : t;
    const me = members.findIndex((p) => !p.removed && p.tg === id);
    const send = (text, who = me) =>
      Response.json({ id, text, linked: who >= 0, group: who === 0 && !!groupId(env) });
    const start = /^(?:\/start\s+)?([a-f0-9]{32})$/.exec(t);
    if (start) {
      const hash = await digest(start[1]),
        i = members.findIndex((p) => !p.removed && p.code === hash && p.expires > Date.now());
      if (i < 0) return send('Kod yaroqsiz yoki eskirgan. Profildan yangi kod oling.');
      if (me >= 0 || members[i].tg) return send('Oldingi bog‘lanishni avval uzing.');
      const p = members[i];
      p.tg = id;
      delete p.code;
      delete p.expires;
      if (!(await save())) continue;
      return send(
        'Ulandi · ' + db.profiles[i].name + ' (' + (i === 0 ? 'Admin' : 'Sherik') + ').\n' + help,
        i,
      );
    }
    if (me < 0)
      return send(
        'Saytda o‘z profilingizdan Telegram bo‘limini oching. Bir martalik kodni shu yerga yuboring.',
      );
    const self = members[me];
    if (cmd === '/uzish') {
      delete self.tg;
      delete self.code;
      delete self.expires;
      owner.queue = owner.queue?.filter((j) => j.id !== id);
      if (!(await save())) continue;
      return send('Profil uzildi.', -1);
    }
    if (cmd === '/xarajat') return send([
      'Xarid nomi va summasini bitta xabarda yuboring. Masalan,',
      'Non 12000',
      'Non 12000, Tuxum 24000',
      'Non 12000 | 3 kishi',
      'To‘lovchi sizsiz. Ishtirokchilar yozilmasa, barcha faol sheriklar tanlanadi. Umumiyga yozish uchun tasdiqni bosing. /xarajat Non 12000 darhol saqlanadi.',
      'Qarz qaytargan bo‘lsangiz, /qarz ni bosing.'
    ].join('\n'));
    const action = /^\/(tolandi|bekor)_([a-f0-9]{16})$/.exec(cmd);
    const purchase = /^\/xarajat\s+(.+)$/s.exec(cmd);
    if (['/balans','/hisobot'].includes(cmd)) return send(report(db, cmd));
    let selected;
    if (action || cmd === '/qarz' || cmd === '/tolovlar') {
      const lines = [cmd === '/tolovlar' ? report(db, cmd) : 'Qarz to‘lovlari',
        'Faqat to‘liq to‘langan summani belgilang. Bank tekshirilmaydi. Bu belgi yangi xarajat yaratmaydi.'];
      let count = 0;
      for (const t of calculate(db.expenses, db.profiles.length, db.payments).transfers) {
        if (![0,t.from,t.to].includes(me)) continue;
        const paid = paidFor(db,t);
        const label = db.profiles[t.from].name+' → '+db.profiles[t.to].name+' · '+sum(t.value);
        const token = (await digest(JSON.stringify([id,me,owner.payNonce,db.expenses.map(e=>e.stamp),db.payments,db.start,t.from,t.to,t.value,!!paid,t.paymentId,t.at]))).slice(0,16);
        const button = (paid ? '/bekor_' : '/tolandi_') + token;
        if (cmd === button) selected = {t,paid,label};
        lines.push('',label,paid ? '✅ To‘landi · '+db.profiles[paid.by].name+' · '+date(paid.at)+'\nBekor qilish uchun bosing' : (t.to===me?'Pulni oldim':t.from===me?'Pulni berdim':'To‘lovni belgilash')+' · tasdiqlash uchun bosing', button);
        count++;
      }
      if (!action) {
        if (!count) lines.push('Siz belgilashingiz mumkin bo‘lgan o‘tkazma yo‘q.');
        return send(lines.join('\n'));
      }
      if (!selected) return send('Ro‘yxat yangilangan yoki bu buyruq sizga tegishli emas. /qarz ni qayta bosing.');
    }
    if (!action && !purchase && cmd !== '/guruh' && cmd.startsWith('/'))
      return send(help + (me === 0 && groupId(env) ? '\n/guruh — guruhga yuborish' : ''));
    if (!Number.isSafeInteger(m.date) || Math.abs(m.date * 1000 - Date.now()) > 86400000)
      return send('Xabar eskirgan. Qayta yozing.');
    owner.seen = (owner.seen || []).filter((x) => x[1] >= Date.now() - 86400000);
    if (owner.seen.some((x) => x[0] === u.update_id)) return send('Bu xabar avval saqlangan. /hisobot');
    let message;
    try {
      if (selected) {
        const { t, paid, label } = selected;
        const before=calculate(db.expenses,db.profiles.length,db.payments).rows;
        changePayment(db,t,me);
        const after=calculate(db.expenses,db.profiles.length,db.payments).rows;
        message = (paid ? 'To‘lov belgisi bekor qilindi' : '✅ To‘landi deb belgilandi') +
          '\n' + label + '\nBelgilagan: ' + db.profiles[me].name + '\nTo‘lovlarni boshqarish: /qarz';
        message+='\n'+[t.from,t.to].map(n=>db.profiles[n].name+' · '+sum(before[n].net)+' → '+sum(after[n].net)).join('\n');
        owner.payNonce=randomId();members[me].receipt={update:u.update_id,text:message};
      } else if (cmd === '/guruh') {
        if (me !== 0 || !groupId(env)) return send('Faqat admin sozlangan guruhga yubora oladi.');
        enqueue(members, db, env, 'group');
        message = 'Hisobot guruhga yuborish navbatiga qo‘shildi.';
      } else {
        const e = parseExpense(purchase ? purchase[1] : t, db, me);
        if(env.multi && e.people.length<2)return send('Umumiy xarajat uchun kamida ikki kishi kerak. Faqat o‘zingiz uchun shaxsiy deb boshlang.');
        db.expenses.unshift(e);
        validate(db);
        reconcile(db);
        const shares = split(e);
        message = [
          '✅ ' + (e.items.length ? 'Chek' : 'Oddiy xarajat') + ' saqlandi',
          ...(e.items.length ? e.items : [e]).map((x) => (x.name || x.title) + ' · ' + sum(x.amount)),
          'Jami ' + sum(e.amount),
          'To‘lovchi · ' + db.profiles[me].name,
          'Ulushlar',
          ...e.people.map((i) => db.profiles[i].name + ' · ' + sum(shares[i])),
        ].join('\n');
      }
    } catch (e) {
      return send(e.message);
    }
    owner.seen.push([u.update_id, m.date * 1000]);
    if (!(await save())) continue;
    return send(message);
  }
  return Response.json({ error: 'Qayta urining' }, { status: 503 });
}
