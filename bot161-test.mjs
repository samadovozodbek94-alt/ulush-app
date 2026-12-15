import {mockDb} from './local-db.mjs';
import web from './dist/server/index.js';
import bot from './dist/bot.js';
import {today,calculate,randomId} from './core.mjs';
import {digest,parseExpense} from './bot.mjs';
import {stats,dates} from './stats.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';

const db=mockDb(),env={DB:db},jobs=[];
const ctx={waitUntil:p=>jobs.push(p)};
const drain=async()=>{while(jobs.length)await jobs.shift()};
const remote={MAIN:db,UlushHisobBot:'fake',TG_BRIDGE_SECRET:randomId(),ULUSH_RELAY_KEY:randomId()};
const hook=await digest('ulush-hook-'+remote.TG_BRIDGE_SECRET+'-'+remote.ULUSH_RELAY_KEY);
let offline=false,seq=0;
const sent=[];
globalThis.fetch=async(url,options)=>{
  assert.equal(new URL(url).hostname,'api.telegram.org');
  if(offline)return new Response('',{status:503});
  if(url.endsWith('sendMessage'))sent.push(JSON.parse(options.body));
  return Response.json({ok:true,result:{status:'administrator'}});
};
env.BOT={fetch:(u,o)=>bot.fetch(new Request(u,o),remote,ctx)};
async function msg(text,update_id=++seq,group=false){
 const r=await bot.fetch(new Request('https://test.local/telegram',{method:'POST',
 headers:{'X-Telegram-Bot-Api-Secret-Token':hook},body:JSON.stringify({update_id,message:{
 from:{id:5},chat:{id:group?-123:5,type:group?'group':'private'},date:Math.floor(Date.now()/1000),text}})}),remote,ctx);
 assert.equal(r.status,200);await drain();return sent.at(-1)?.text;
}
async function api(user,a,status=200){
 const r=await web.fetch(new Request('https://test.local/api/v14',{method:'POST',headers:{
 'Content-Type':'application/json','X-Ulush':'14','X-Profile':user?.key||'','X-Session':user?.session||''},
 body:JSON.stringify({rev:user?.rev,...a})}),env,ctx);
 const data=await r.json();
 assert.equal(r.status,status,JSON.stringify([a.op,r.status,data.error]));
 if(user && data.db && !a.historyTag)Object.assign(user,data);
 return data;
}
const create={op:'create',title:'Demo',name:'Ali',pin:'0123'};
const a=await api(null,create);
const read=async()=>api(a,{op:'read'});
for(const name of ['Karimov Islom','Xolmurodov Asilbek','Jumaboyev Asilbek'])await api(null,{op:'join',name,invite:a.invite});
await read();await api(a,{op:'link'});await msg('/start '+a.code);
for(const [s,n] of [['Non 12k',12000],['Sut 15,000',15000],['Tuxum 25 ming',25000],['Bozorlik 1.5 mln',1500000]])assert.equal(parseExpense(s,a.db,0).amount,n)
assert.throws(()=>parseExpense('Non 12 5000',a.db,0))
const keys=()=>sent.at(-1).reply_markup.keyboard.flat()
await msg('🛒 Umumiy xarid');assert(keys().includes('🧺 Tuxum'))
await msg('🧺 Tuxum'); await msg('45 000')
const old=keys()[0];await msg(keys().find(x=>x.includes('Jumaboyev')))
const b=keys()[0];assert.notEqual(old,b)
await msg(old);await msg(b);await msg(b)
await read();assert.equal(a.db.expenses.length,1);assert.deepEqual(a.db.expenses[0].people,[0,1,2])
await msg('🔒 Shaxsiy');await msg('🔐 Taksi');await msg('25 000')
await read();assert.equal(a.mine[0].amount,25000);assert.equal(a.db.expenses.length,1)
assert.match(await msg('📖 Tarix'),/Taksi/)
await msg('🔒 Shaxsiy');await msg('📊 Balans');const c=await msg('Non 12000');assert.match(c,/umumiy_/)
await msg('/xarajat Non 12000');await msg(c.match(/\/umumiy_\w+/)[0]);await read();assert.equal(a.db.expenses.length,2)
const pay=(await msg('🤝 Qarzlar')).match(/\/tolandi_\w+/)[0]
await msg('shaxsiy sut 15k');assert.match(await msg(pay),/✅ To‘landi/)
console.log('PASS 16.1')
