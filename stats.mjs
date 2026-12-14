import { today } from './core.mjs';
export const cash = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';
const shift = (day, n) => new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
export function dates(mode, day = today(), end = day) {
  const y = +day.slice(0, 4),
    m = +day.slice(5, 7);
  const first = (n) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
  if (mode === 'year') return [y + '-01-01', y + '-12-31', y - 1 + '-01-01', y - 1 + '-12-31'];
  if (mode === 'month') return [first(0), shift(first(1), -1), first(-1), shift(first(0), -1)];
  if (mode === 'week') {
    day = shift(day, -((new Date(day).getUTCDay() + 6) % 7));
    end = shift(day, 6);
  }
  return [day, end, shift(day, -1 - (Date.parse(end) - Date.parse(day)) / 86400000), shift(day, -1)];
}
export function stats(expenses, from = '', to = '9999-12-31') {
  const goods = new Map(),
    days = new Map();
  const add = (map, k, n) => map.set(k, (map.get(k) || 0) + n);
  let count = 0,
    total = 0;
  for (const e of expenses) {
    const d = e.day || today(e.time);
    if (d < from || d > to) continue;
    count++;
    total += e.amount;
    add(days, d, e.amount);
    if (!e.items?.length) add(goods, 'Umumiy / Boshqa xarid', e.amount);
    else
      for (const x of e.items) {
        const n = x.name
          .normalize('NFKC')
          .trim()
          .replace(/\s+/gu, ' ')
          .toLowerCase()
          .replace(/['’‘ʻʼ`]/gu, '‘');
        add(goods, n[0].toUpperCase() + n.slice(1), x.amount);
      }
  }
  const sort = (m) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { total, count, goods: sort(goods), days: sort(days) };
}
