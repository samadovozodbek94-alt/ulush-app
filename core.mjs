export const key = 'ulush.uy.v1';
export const products = [
  'Tuxum',
  'Masla',
  'Non',
  'Sut',
  'Guruch',
  'Kartoshka',
  'Piyoz',
  'Go‘sht',
  'Shakar',
  'Choy',
];
export const fresh = (now = Date.now()) => ({
  version: 2,
  profiles: [0, 1, 2, 3].map((i) => ({ name: i + 1 + '-sherik', color: i, pin: null, photo: null })),
  start: now,
  expenses: [],
  archive: [],
  products: [...products],
});
export const active = (db) => db.profiles.flatMap((p, i) => (p.removed ? [] : [i]));
export const today = (time = Date.now()) => new Date(time + 18000000).toISOString().slice(0, 10);
export function split({ amount, people }) {
  const shares = Array(Math.max(4, ...people.map((i) => i + 1))).fill(0);
  people.forEach(
    (id, i) => (shares[id] = Math.floor(amount / people.length) + Number(i < amount % people.length)),
  );
  return shares;
}
// The largest number of disjoint zero-sum groups gives the shortest possible settlement.
// Fix one entry, pair opposite signs, and memoize the best remaining partition.
export function settle(amounts) {
  const memo = new Map();
  function solve(v) {
    const from = v.findIndex((x) => x < 0);
    if (from < 0) return [];
    const key = v.join(',');
    if (memo.has(key)) return memo.get(key);
    let best = null;
    const seen = new Set(),
      toList = v.flatMap((x, i) => (x > 0 ? [i] : []));
    toList.sort((a, b) => Math.abs(v[a] + v[from]) - Math.abs(v[b] + v[from]));
    const lower = Math.max(v.filter((x) => x < 0).length, toList.length);
    for (const to of toList) {
      if (seen.has(v[to])) continue;
      seen.add(v[to]);
      const value = Math.min(-v[from], v[to]),
        rest = v.slice();
      rest[from] += value;
      rest[to] -= value;
      const path = [{ from, to, value }, ...solve(rest)];
      if (!best || path.length < best.length) best = path;
      if (best.length === lower || v[to] === -v[from]) break;
    }
    memo.set(key, best);
    return best;
  }
  return solve(amounts);
}
export function calculate(expenses, n = 4, payments = []) {
  const rows = Array.from({ length: n }, () => ({ paid: 0, share: 0, net: 0 }));
  let total = 0;
  for (const e of expenses) {
    total += e.amount;
    rows[e.payer].paid += e.amount;
    const shares = split(e);
    for (const i of e.people) rows[i].share += shares[i];
  }
  rows.forEach((r) => (r.net = r.paid - r.share));
  for (const {from,to,value} of payments) {
    check(rows[from] && rows[to] && from !== to && isAmount(value));
    rows[from].net += value;
    rows[to].net -= value;
    check(Number.isSafeInteger(rows[from].net) && Number.isSafeInteger(rows[to].net));
  }
  return { total, rows, transfers: [...settle(rows.map(r => r.net)), ...payments] };
}
export function closeWeek(db, end = Date.now()) {
  const { profiles, start, expenses, archive } = db;
  const week = {
    start,
    end,
    payments: db.payments || [],
    expenses,
    profiles: profiles.map(({ name, color, removed }) => ({ name, color, removed })),
    ...calculate(expenses, profiles.length, db.payments),
  };
  return { ...db, start: end, payments: [], expenses: [], archive: [week, ...archive] };
}
export const isAmount = (n) => Number.isSafeInteger(n) && n > 0 && n <= 999999999999999;
export function check(valid, message = 'Kiritilgan ma’lumotlarni tekshiring.') {
  if (!valid) throw Error(message);
}
export const textOk = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
export const emailOk = (s) =>
  typeof s === 'string' && s.length < 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isTime = (t) => Number.isSafeInteger(t) && t > 0 && t < 8640000000000000;
export function validate(db) {
  check([1, 2].includes(db.version) && Array.isArray(db.archive));
  if (db.version === 1) {
    db.products = [...products];
    db.version = 2;
  }
  check(
    Array.isArray(db.products) &&
      db.products.every((x) => textOk(x, 72)) &&
      new Set(db.products.map((x) => x.trim().toLowerCase())).size === db.products.length,
    'Mahsulot nomi takrorlangan yoki bo‘sh.',
  );
  for (const w of [db, ...db.archive]) {
    check(
      isTime(w.start) &&
        Array.isArray(w.profiles) &&
        w.profiles.length >= 1 &&
        !w.profiles[0].removed &&
        Array.isArray(w.expenses),
    );
    if (w !== db) check(isTime(w.end) && w.end >= w.start);
    const names = new Set();
    for (const p of w.profiles) {
      check(textOk(p.name, 28) && Number.isInteger(p.color) && p.color >= 0 && p.color < 8);
      if (p.photo)
        check(
          typeof p.photo === 'string' &&
            p.photo.length <= 48000 &&
            /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(p.photo),
          'Rasmni qayta tanlang.',
        );
      if (!p.removed) {
        const lower = p.name.trim().toLowerCase();
        check(!names.has(lower), 'Bu ism boshqa sherikda bor.');
        names.add(lower);
      }
    }
    const seen = new Set(),
      exists = (i) => Number.isInteger(i) && i >= 0 && i < w.profiles.length;
    let total = 0;
    for (const e of w.expenses) {
      check(
        textOk(e.id, 80) && !seen.has(e.id) && exists(e.payer) && exists(e.author) && isTime(e.time),
      );
      seen.add(e.id);
      if (e.day !== undefined)
        check(
          typeof e.day === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(e.day) &&
            Number.isFinite(Date.parse(e.day)) &&
            today(Date.parse(e.day)) === e.day &&
            e.day <= today(),
          'Xarid sanasi bugundan kech bo‘lmasin.',
        );
      check(
        textOk(e.title, 100) &&
          isAmount(e.amount) &&
          Array.isArray(e.people) &&
          e.people.length &&
          e.people.every(exists) &&
          new Set(e.people).size === e.people.length,
      );
      check(Array.isArray(e.items));
      if (e.items.length)
        check(
          e.items.every((x) => textOk(x.name, 72) && isAmount(x.amount)) &&
            e.items.reduce((s, x) => s + x.amount, 0) === e.amount,
        );
      total += e.amount;
    }
    check(Number.isSafeInteger(total), 'Haftalik summa juda katta.');
    if (w !== db && !w.rows) Object.assign(w, calculate(w.expenses, w.profiles.length, w.payments));
  }
  return db;
}
export const hex = (buffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
export const randomId = () => hex(crypto.getRandomValues(new Uint8Array(16)));
export async function pinHash(pin, salt = randomId()) {
  const enc = new TextEncoder();
  const secret = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 },
    secret,
    256,
  );
  return salt + ':' + hex(bits);
}

// Exact recommendations belong to one period. Never apply an old confirmation to a new amount.
export const sameTransfer = (a, b) => a.from === b.from && a.to === b.to && a.value === b.value;
export const paidFor = (week,t) => t.at ? t : null;
export function changePayment(db, t, me) {
  check([0,t.from,t.to].includes(me), 'Bu o‘tkazmani o‘zgartira olmaysiz.');
  db.payments ||= [];
  if (t.at) db.payments = db.payments.filter(p => p !== t);
  else db.payments.push({...t, by:me, at:Date.now(), paymentId:randomId()});
}
export function reconcile(week, strict = false) {
  const input = week.payments ?? [];
  check(Array.isArray(input), 'To‘lovlar noto‘g‘ri.');
  const ids = new Set();
  week.payments = input.map(p => {
    check(p && typeof p === 'object');
    const {from,to,value,at,by} = p;
    const paymentId = p.paymentId ?? [from,to,value,at].join('-');
    check([from,to,by].every(i=>Number.isInteger(i) && week.profiles[i]) &&
      from !== to && [0,from,to].includes(by) && isAmount(value) &&
      isTime(at) && at >= week.start && at <= (week.end || Date.now()) &&
      textOk(paymentId,100) && !ids.has(paymentId), 'To‘lov ma’lumoti noto‘g‘ri.');
    if(strict && !p.paymentId) check(calculate(week.expenses,week.profiles.length).transfers.some(t=>sameTransfer(t,p)));
    ids.add(paymentId);
    return {from,to,value,by,at,paymentId};
  });
}
