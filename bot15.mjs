import {botAction} from './homes.mjs';
async function post(url, body, headers = {}) {
  const r = await fetch(url, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error('HTTP ' + r.status);
  return r.json();
}
const site=(e,b)=>botAction({DB:e.MAIN},b);
const tg = async (e, method, b = {}) => {
  const x = await post(
    'https://api.telegram.org/bot' + (e.BOT_TOKEN || e.UlushHisobBot) + '/' + method,
    b,
  );
  if (!x.ok) throw Error('Telegram');
  return x.result;
};
async function secret(e) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode('ulush-hook-' + e.TG_BRIDGE_SECRET + '-' + e.ULUSH_RELAY_KEY),
  );
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function send(e, j) {
  if (!j?.text) return;
  const keyboard=j.keyboard||[['🛒 Umumiy xarid','🔒 Shaxsiy'],['📊 Balans','🤝 Qarzlar'],['📋 Hisobot','📖 Tarix'],['⚙️ Sozlamalar','❓ Yordam']];
  if(j.group&&!j.keyboard)keyboard.push(['Guruhga yuborish']);
  const chars = Array.from(j.text);
  for (let i = 0; i < chars.length; i += 1900){
    await tg(e, 'sendMessage', {
      chat_id: j.id,
      text: chars.slice(i, i + 1900).join(''),
      reply_markup: j.linked
        ? { keyboard, resize_keyboard: true }
        : j.linked === false
          ? { remove_keyboard: true }
          : undefined,
      link_preview_options: { is_disabled: true },
    });
    if(j.key && i+1900<chars.length)
      await site(e,{op:'progress',key:j.key,lease:j.lease,remaining:chars.slice(i+1900).join('')});
  }
}
async function drain(e) {
  for (let n = 0; n < 12; n++) {
    const { job, skip } = await site(e, { op: 'claim' });
    if (skip) continue;
    if (!job) break;
    try {
      await send(e, job);
      await site(e, { op: 'ack', key: job.key, lease: job.lease });
    } catch {
      await site(e,{op:'retry',key:job.key,lease:job.lease});
      console.warn('Hisobot qayta yuboriladi.');
    }
  }
}
export default {
  async scheduled(event, e) {
    await drain(e);
  },
  async fetch(req, e, ctx) {
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/')
      return new Response(e.MAIN?'Ulush 16.1 · Telegramda /start yuboring.':'MAIN ulanmagan');
    if (
      req.method !== 'POST' ||
      !e.ULUSH_RELAY_KEY ||
      !e.TG_BRIDGE_SECRET ||
      !(e.BOT_TOKEN || e.UlushHisobBot)
    )
      return new Response(null, { status: 403 });
    try {
      if(path==='/notify'){
        const k=await e.MAIN.prepare('SELECT token FROM ulush_site_key WHERE id=1').first();
        if(!k?.token||req.headers.get('x-ulush-notify')!==k.token)return new Response(null,{status:403});
        ctx.waitUntil(drain(e));return new Response('OK');
      }
      if (
        path !== '/telegram' ||
        req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await secret(e))
      )
        return new Response(null, { status: 403 });
      const update = await req.json(),
        m = update.message;
      if (!m?.text || m.from?.is_bot) return new Response('OK');
      
      let groupAdmin = false;
      if (m.chat.type !== 'private') {
        if (!/^\/uy(?:@ulushhisobbot)?\s/i.test(m.text)) return new Response('OK');
        const info = await tg(e, 'getChatMember', { chat_id: m.chat.id, user_id: m.from.id });
        groupAdmin = ['creator', 'administrator'].includes(info.status);
      }
      await send(e, await site(e, { op: 'message', update, groupAdmin }));
      ctx.waitUntil(drain(e));
      return new Response('OK');
    } catch (err) {
      console.error('Ulush 16.1', /^HTTP \d+$/.test(err.message) ? err.message : 'Ulanish xatosi');
      return new Response('Qayta urining', { status: 503 });
    }
  },
};
