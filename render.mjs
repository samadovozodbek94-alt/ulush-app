import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { fresh } from './core.mjs';
const src =
  readFileSync('main.jsx', 'utf8').split('createRoot(document.getElementById')[0] +
  'export {Welcome, Setup, Reports, ExpenseForm, Dashboard, FinishReview, History, ProfileForm, Telegram};';
const out = buildSync({
  stdin: { contents: src, resolveDir: process.cwd(), loader: 'jsx' },
  jsx: 'automatic',
  define: { INSTALL_QR: '"qr"' },
  bundle: true,
  platform: 'node',
  external: ['/bank-pdf.mjs'],
  packages: 'external',
  write: false,
});
const mod = { exports: {} };
globalThis.location = { origin: 'https://example.test', hash: '', search: '' };
globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
new Function('module', 'require', out.outputFiles[0].text)(mod, createRequire(import.meta.url));
const show = (k, p) => render(createElement(mod.exports[k], p));
const db = fresh();
assert.match(show('Welcome', {}), /Uyga qo‘shilish/);
assert.match(show('Reports', { db, mine: [] }), /Mahsulotlar/);
assert.doesNotMatch(show('ExpenseForm', { db, personal: true, user: 1 }), /Kim to‘ladi/);
assert.match(show('ExpenseForm', { db, user: 1 }), /Kim to‘ladi/);
for (let me = 0; me < 4; me++) {
  const v = { me, db, title: 'Uy', invite: 'code' };
  assert.equal(show('Setup', { v }).includes('Sherik qo‘shish'), !me);
  assert.match(show('Telegram', { v, modal: {} }), /Bir martalik/);
}
console.log('PASS public entry, admin, partner, private purchase, reports, Telegram UI');
import {closeWeek,today} from './core.mjs';
db.expenses=[{id:'x',author:1,payer:0,people:[0,1],title:'Sut',items:[],day:today(),time:Date.now(),amount:54000}];
for(let user=0;user<4;user++){
for(let k of ['ProfileForm','Dashboard','FinishReview','ExpenseForm','History']){
 let s=show(k,{user,db,week:db,id:user,tg:{linkedCount:1},automatic:true,archive:closeWeek(db).archive})
 assert(s.length>20)
 if(k==='Dashboard')assert.equal(s.includes('Haftani yopish'),user===0)
}
}
console.log('PASS 4 roles x 5 views')

assert.match(show('Setup',{v:{me:0,db,title:'Demo',invite:'test'}}),/Tiklash kodini olish/);
assert.match(show('Telegram',{v:{me:0,group:true,linked:false},modal:{}}),/Guruhni uzish/);
assert.match(show('Reports',{db,mine:[]}),/Kalendar haftasi/);
assert.match(show('Dashboard',{week:db,user:0}),/Joriy hisob davri/);
console.log('PASS recovery, group control and period labels');
