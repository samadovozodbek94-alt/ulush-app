import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
export function mockDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync('drizzle/0000_shared.sql', 'utf8'));
  sqlite.exec(fs.readFileSync("drizzle/0001_homes.sql","utf8"));
  function prepare(sql, args = []) {
    const query = sqlite.prepare(sql);
    return {
      bind: (...params) => prepare(sql, params),
      first: () => query.get(...args),
      all: () => ({ results: query.all(...args) }),
      run: () => ({meta:query.run(...args)}),
      exec: () => ({ meta: query.run(...args) }),
    };
  }
  return {
    prepare,
    batch(steps) {
      sqlite.exec('BEGIN');
      try {
        const out = steps.map((step) => step.exec());
        sqlite.exec('COMMIT');
        return out;
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
