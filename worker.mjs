import {api14} from './homes.mjs';
const headers = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer','content-security-policy':"frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
};
const reply = (data, status = 200) => Response.json(data, { status, headers });
let cached;
async function localKey(db){
 if(cached?.db===db)return cached.key;

 await db.prepare('CREATE TABLE IF NOT EXISTS ulush_site_key(id INTEGER PRIMARY KEY,token TEXT NOT NULL)').run();
 await db.prepare('INSERT OR IGNORE INTO ulush_site_key VALUES(1,?)').bind(Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')).run();
 const {token:key}=await db.prepare('SELECT token FROM ulush_site_key WHERE id=1').first();
 if(!/^[a-f0-9]{64}$/.test(key))throw Error();
 cached={db,key};return key;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      const asset = (body, type, options = {}) =>
        new Response(request.method === 'HEAD' ? null : body, {
          headers: { ...headers, 'content-type': type, ...options },
        });
      if(url.pathname==='/bank-pdf.mjs'||url.pathname==='/bank-worker.mjs')return asset(url.pathname==='/bank-pdf.mjs'?BANK_PDF:BANK_WORKER,'text/javascript;charset=utf-8');
      if (url.pathname === '/manifest.webmanifest')
        return asset(PWA_MANIFEST, 'application/manifest+json; charset=utf-8');
      if (url.pathname === '/sw.js')
        return asset(PWA_SW, 'application/javascript; charset=utf-8', { 'service-worker-allowed': '/' });
      if (Object.hasOwn(PWA_ICONS, url.pathname))
        return asset(
          Uint8Array.from(atob(PWA_ICONS[url.pathname]), (c) => c.charCodeAt(0)),
          'image/png',
          { 'cache-control': 'private, max-age=86400' },
        );
    }
    if(url.pathname==='/api/v14'){
      try{
        if(request.method!=='POST')return reply({},405);
        const db=env.DB;
        if(!db)return reply({error:'DB ulanmagan.'},503);
        const key=await localKey(db);
        const raw = await request.text();
        let action;
        try { action = JSON.parse(raw) } catch { return reply({error:'So‘rov formati xato.'},400) }
        if(!action?.op) return reply({error:'Amal tanlanmadi.'},400);
        let result;
        for(let i=0; i<3; i++){
          try {
            result = await api14(request,{DB:db,ULUSH_RELAY_KEY:key,BOT:env.BOT},ctx,action);
            break;
          } catch(e) {
            if(e.status!==409 || action.op!=='add' || !action.start || i===2) throw e;
          }
        }
        return reply(result);
      }catch(err){
        if(err.status && [400,401,403,409,429].includes(err.status))return reply({error:err.message},err.status);
        if(String(err.message).includes('UNIQUE constraint'))return reply({error:'Bog‘lanish allaqachon mavjud. Avval uni uzing.'},409);
        return reply({error:'So‘rov bajarilmadi. Ma’lumotlarni tekshiring.'},503);
      }
    }
    if(url.pathname==='/')
      return new Response(APP_HTML, {
        headers: { ...headers, 'content-type': 'text/html;charset=UTF-8' },
      });
    return new Response(null, { status: 404 });
  },
};
