import assert from 'node:assert/strict';
import { calculate, settle, closeWeek, fresh, validate, split, pinHash } from './core.mjs';
const db = fresh();
const add = (amount, payer, people, items = []) =>
  db.expenses.push({
    id: String(db.expenses.length),
    title: 'Bozorlik',
    time: Date.now(),
    author: 0,
    amount,
    payer,
    people,
    items,
  });
add(320000, 0, [0, 1, 2, 3]);
assert.deepEqual(
  calculate(db.expenses).rows.map((r) => r.net),
  [240000, -80000, -80000, -80000],
);
add(
  81000,
  1,
  [1, 2],
  [
    { name: 'Non', amount: 12000 },
    { name: 'Tuxum', amount: 24000 },
    { name: 'Yog‘', amount: 45000 },
  ],
);
add(100000, 2, [0, 1, 2]);
assert.deepEqual(split(db.expenses[2]), [33334, 33333, 33333, 0]);
add(23000, 3, [3]);
const stats = calculate(db.expenses);
assert.equal(stats.total, 524000);
assert.deepEqual(
  stats.rows.map((r) => r.net),
  [206666, -72833, -53833, -80000],
);
const closed = validate(JSON.parse(JSON.stringify(closeWeek(db))));
assert.equal(closed.archive[0].total, 524000);
assert.deepEqual(closed.archive[0].transfers, stats.transfers);
assert.equal(calculate(closed.expenses).total, 0);
closed.profiles[0].name = 'Ali';
assert.equal(closed.archive[0].profiles[0].name, '1-sherik');
assert.throws(() => validate({ ...db, expenses: [{ ...db.expenses[1], amount: 55 }] }));
const hashed = await pinHash('0123');
assert.equal(await pinHash('0123', hashed.split(':')[0]), hashed);
assert.notEqual(await pinHash('9999', hashed.split(':')[0]), hashed);
let n = 0;
for (let a = -10; a <= 10; a++)
  for (let b = -10; b <= 10; b++)
    for (let c = -10; c <= 10; c++) {
      const v = [a, b, c, -a - b - c],
        transfers = settle(v),
        m = v.filter(Boolean).length;
      const optimum = m === 0 ? 0 : m === 4 && v.slice(1).includes(-a) ? 2 : m - 1;
      assert.equal(transfers.length, optimum);
      for (const { from, to, value } of transfers) {
        v[from] += value;
        v[to] -= value;
      }
      assert(v.every((x) => x === 0));
      n++;
    }
console.log('Passed', n, 'balance combinations, expenses, archive, backup validation and PIN checks');
const sample = [{amount:108000,payer:0,people:[0,1,2,3]}];
const done = [{from:2,to:0,value:27000,by:2,at:Date.now()}];
const after = calculate(sample,4,done);
assert.deepEqual(after.rows.map(x=>x.net),[54000,-27000,0,-27000]);
assert.equal(after.total,108000);
assert.equal(after.transfers.filter(t=>!t.at).length,2);
assert.deepEqual(calculate(sample,4,[]).rows.map(x=>x.net),[81000,-27000,-27000,-27000]);
