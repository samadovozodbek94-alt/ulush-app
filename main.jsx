import Bank from "./bank.jsx";
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Home,
  Wallet,
  ChartColumn,
  Settings,
  Archive,
  Plus,
  Copy,
  LogOut,
  LockKeyhole,
  Users,
  ChevronRight,
  CalendarDays,
  ChevronLeft,
  ArrowUpRight,
  Send,
  X,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  App,
  ExpenseForm,
  Expenses,
  Dashboard,
  History,
  Dialog,
  Catalog,
  ProfileForm,
  FinishReview,
  Face,
  period,
  money,
  download,
} from './app.jsx';
import { InstallGuide, InstallCard } from './install.jsx';
import { Brand, House } from './art.jsx';
import { today, active, calculate } from './core.mjs';
import { dates, stats } from './stats.mjs';

function CopyBox({ text, label }) {
  const [done, set] = useState(false),
    ref = useRef();
  return (
    <label className="field">
      {label}
      <div className="flex gap-2">
        <input className="min-w-0" readOnly ref={ref} value={text} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              set(true);
            } catch {
              ref.current.select();
            }
          }}
        >
          <Copy />
          {done ? 'Nusxalandi' : 'Nusxa'}
        </button>
      </div>
    </label>
  );
}
const modes = {
  create: 'Uy yaratish',
  join: 'Uyga qo‘shilish',
  login: 'Profilga kirish',
  recover:'Kalitni tiklash',
};
const params = new URLSearchParams(location.hash.slice(1));
const saved = () => {
  try {
    const k=localStorage.getItem('ulush-device') || '';
    return /^[a-f0-9]{64}$/.test(k)?k:'';
  } catch {
    return '';
  }
};
function Welcome({ act, error, busy }) {
  const [mode, pick] = useState(
    params.has('uy')
      ? 'join'
      : 'login');
  const [device,rememberDevice]=useState(saved);
  const [key,set]=useState('');
  const [manual,change]=useState(false);
  const known=mode==='login' && device && !manual;
  function forget(){
    if(!confirm('Kirish kaliti yoki tiklash kodi sizda bormi? Bu qurilmadan kalit o‘chiriladi.'))return;
    try{localStorage.removeItem('ulush-device');rememberDevice('');set('');change(false)}
    catch{alert('Kalitni o‘chirib bo‘lmadi. Brauzer sozlamalarini tekshiring.')}
  }
  return (
    <div className="lobby">
      <div className="entry">
        <div className="intro">
          <Brand />
          <House />
          <h1>
            Bir uy, <br />
            aniq hisob.
          </h1>
          <p>Uy xarajatlarini sheriklar bilan bo‘ling. Shaxsiy xarajatlaringizni alohida kuzating.</p>
        </div>
        <div className="entryform">
          <div className="entrytabs">
            {Object.entries(modes)
              .slice(0, 3)
              .map(([k, v]) => (
                <button key={k} aria-pressed={k === mode} onClick={() => pick(k)}>
                  {v}
                </button>
              ))}
          </div>
          <form
            key={mode+String(!!known)+String(!!device)} autoComplete="off"
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              act({ op: mode, ...data }, mode==='login'?(known?device:key.trim()):'');
            }}
          >
            <h2>{modes[mode]}</h2>
            {mode === 'create' && (
              <label className="field">
                Uy nomi
                <input required name="title" maxLength={48} placeholder="Masalan, Chilonzor 12" />
              </label>
            )}
            {mode === 'join' && (
              <label className="field">
                Uy kodi
                <input
                  name="invite"
                  required
                  defaultValue={params.get('uy') || ''}
                  placeholder="Admin bergan kod"
                />
              </label>
            )}
            {['join', 'create'].includes(mode) && (
              <label className="field">
                Ismingiz
                <input required name="name" maxLength={28} placeholder="Ism va familiya" />
              </label>
            )}
            {mode==='login' && device && <div className="stack">
              <strong>{known?'✓ Kirish kaliti saqlangan':'Boshqa profilga kirish'}</strong>
              {known && <p className="muted">PIN o‘rnatgan bo‘lsangiz, faqat 4 ta raqamni kiriting.</p>}
              <button type="button" disabled={busy} className="link" onClick={()=>{set('');change(!manual)}}>{known?'Boshqa profilga kirish':'Saqlangan profilga qaytish'}</button>
              <button type="button" disabled={busy} className="link" onClick={forget}>Bu qurilmada kalitni unutish</button>
            </div>}
            {mode === 'login' && !known && (
              <label className="field">
                Shaxsiy kirish kaliti
                <input
                  type="password"
                  required
                  autoComplete="off" value={key}
                  onChange={(e) => set(e.target.value)}
                  placeholder="Profil kalitini joylang"
                />
              </label>
            )}
            {mode==='recover'&&<>
              <label className="field">Bir martalik tiklash kodi
                <input name="recovery" autoComplete="off" type="password" required placeholder="U16-…" />
              </label>
              <p className="muted">Oldindan saqlangan tiklash kodi kerak. Yangi kalit yaratiladi, avvalgi kalit va saytdagi eski ulanishlar bekor bo‘ladi. PIN o‘zgarmaydi.</p>
            </>}
            <label className="field">
              PIN-kod{' '}
              <small>
                {['login','recover'].includes(mode) ? '(o‘rnatilgan bo‘lsa)' : '(ixtiyoriy)'}
              </small>
              <input
                type="password"
                name="pin" autoComplete="off" autoFocus={!!known}
                inputMode="numeric"
                maxLength={4}
                pattern="[0-9]{4}"
                placeholder="4 ta raqam"
              />
            </label>
            <label className="inlinecheck">
              <input type="checkbox" name="remember" defaultChecked={!!known} />
              Bu qurilmada kalitni saqlash
            </label>
            <small className="muted">Faqat shaxsiy qurilmangizda belgilang. PIN bo‘lmasa, saqlangan kalit bilan darhol kirish mumkin.</small>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="btn primary">
              {busy ? 'Kuting…' : modes[mode]} <ArrowRight />
            </button>
          </form>
          {['login','recover'].includes(mode) && <button type="button" className="link mt-4" disabled={busy} onClick={()=>pick(mode==='login'?'recover':'login')}>
            {mode==='login'?'Kalit yo‘qoldimi? Profilni tiklash':'Kirishga qaytish'}
          </button>}
          <p className="muted text-xs mt-4">Ulush 16.2.1</p>
        </div>
      </div>
    </div>
  );
}
const toDay = (s) => s.split('-').reverse().join('.');
function Rank({ title, list, total }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {list.length === 0 && <p className="muted">Bu davrda xarid yo‘q.</p>}
      {list.map(([name, n]) => (
        <div className="rank" key={name}>
          <div className="between">
            <b>{name}</b>
            <strong>{money(n)}</strong>
          </div>
          <div>
            <i style={{ width: (n / total) * 100 + '%' }} />
          </div>
        </div>
      ))}
    </section>
  );
}
function Reports({ db, mine }) {
  const [own, set] = useState(false),
    [mode, period] = useState('week'),
    [d, day] = useState(today()),
    [end, until] = useState(today());
  const range = dates(mode, d, end),
    [from, to, prev, last] = range;
  const entries = own ? mine : [...db.expenses, ...db.archive.flatMap((w) => w.expenses)];
  const a = stats(entries, from, to),
    b = stats(entries, prev, last),
    diff = a.total - b.total;
  return (
    <main className="wrap">
      <div className="pageheading between">
        <h1>Hisobotlar</h1>
        <div className="toggle">
          <button aria-pressed={!own} onClick={() => set(false)}>
            Umumiy
          </button>
          <button aria-pressed={own} onClick={() => set(true)}>
            Shaxsiy
          </button>
        </div>
      </div>
      <p className="muted mb-3">Kalendar haftasi dushanbadan yakshanbagacha. Hisobotga tanlangan sanadagi arxiv xaridlari ham kiradi.</p>
      <section className="card filters">
        <div className="chips">
          {Object.entries({
            week: 'Kalendar haftasi',
            month: 'Oylik',
            year: 'Yillik',
            custom: 'Sana oralig‘i',
          }).map(([k, v]) => (
            <button className={k === mode ? 'selected' : ''} key={k} onClick={() => period(k)}>
              {v}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="field">
            {mode === 'custom' ? 'Boshlanishi' : 'Davrdagi sana'}
            <input type="date" value={d} onChange={(e) => e.target.value && day(e.target.value)} />
          </label>
          {mode === 'custom' && (
            <label className="field">
              Tugashi
              <input
                type="date"
                value={end}
                onChange={(e) => e.target.value && until(e.target.value)}
              />
            </label>
          )}
        </div>
      </section>
      {from > to ? (
        <p role="alert">Tugash sanasini to‘g‘rilang.</p>
      ) : (
        <>
          <div className="metrics">
            <section>
              <span>
                {toDay(from)} – {toDay(to)}
              </span>
              <strong>{money(a.total)}</strong>
              <span>{a.count} ta xarid</span>
            </section>
            <section>
              <span>
                Oldingi davr · {toDay(prev)} – {toDay(last)}
              </span>
              <strong>{money(b.total)}</strong>
              <span>{b.count} ta xarid</span>
            </section>
            <section>
              <span>Xarajat farqi</span>
              <strong>
                {diff > 0 ? '+' : ''}
                {money(diff)}
              </strong>
              <span>
                {b.total ? ((diff / b.total) * 100).toFixed(1) + '%' : 'Oldingi davrda xarajat yo‘q'} ·{' '}
                {a.count - b.count > 0 ? '+' : ''}
                {a.count - b.count} ta xarid
              </span>
            </section>
          </div>
          <div className="summaryGrid">
            <Rank title="Mahsulotlar bo‘yicha" list={a.goods} total={a.total} />
            <Rank
              title="Kunlar bo‘yicha"
              list={a.days.map(([d, n]) => [toDay(d), n])}
              total={a.total}
            />
          </div>
          <p className="muted mt-4">
            Hisob xarid sanasi bo‘yicha tuzilgan. Mahsulotlari yozilmagan xaridlar «Umumiy / Boshqa
            xarid» qatorida jamlanadi.
          </p>
        </>
      )}
    </main>
  );
}
function Setup({ v, act, open, logout, credential }) {
  const { db, me } = v,
    admin = me === 0,
    ref = useRef();
  return (
    <main className="wrap slim">
      <h1>Sozlamalar</h1><p className="muted mb-3">Ulush 16.2.1</p>
      <section className="card stack">
        <div className="between">
          <h2>{v.title}</h2>
          <small>{admin ? 'Admin' : 'Sherik'}</small>
        </div>
        <button className="btn secondary" onClick={() => open({ type: 'profile' })}>
          Rasm, ism va PIN-kod
        </button>
        <button className="link" onClick={() => open({ type: 'key' })}>
          <LockKeyhole />
          Shaxsiy kirish kaliti
        </button>
        <button className="btn secondary" onClick={() => open({ type: 'telegram' })}>
          <Send />
          {v.linked ? 'Telegram ulangan' : 'Telegram bilan bog‘lash'}
        </button>
        <button className="btn secondary" onClick={()=>open({type:'recovery'})}>
          {v.recoveryReady?'Tiklash kodini yangilash':'Tiklash kodini olish'}
        </button>
        <p className="muted">Telefon yo‘qolsa, bu kod profilingizga qayta kirishga yordam beradi. Uni xavfsiz joyda saqlang. PIN o‘zgarsa, yangi tiklash kodi oling.</p>
        <button className="link" onClick={logout}>
          <LogOut />
          Chiqish va profil almashtirish
        </button>
      </section>
      <section className="card stack">
        <h2>
          <Users />
          Sheriklar · {active(db).length}
        </h2>
        {active(db).map((k) => (
          <div className="line between" key={k}>
            <div className="flex gap-2 items-center">
              <Face id={k} p={db.profiles[k]} size={40} />
              <b>
                {db.profiles[k].name}
                {k === 0 ? ' · Admin' : ''}
                {me === k ? ' (siz)' : ''}
              </b>
            </div>
            {admin && k !== 0 && (
              <button
                className="link red"
                onClick={() =>
                  confirm('Sherikning kirish huquqi bekor qilinadi. Chiqarilsinmi?') &&
                  act({ op: 'remove', id: k })
                }
              >
                Chiqarish
              </button>
            )}
          </div>
        ))}
        {admin && (
          <>
            <h2>Sherik qo‘shish</h2>
            {v.invite && (
              <>
                <CopyBox label="Uy kodi" text={v.invite} />
                <CopyBox label="Taklif havolasi" text={location.origin + '/#uy=' + v.invite} />
                <p className="muted">
                  Havolani faqat sheriklarga yuboring. Kod bilan kirgan odam umumiy arxivni ham ko‘radi.
                </p>
              </>
            )}
            <div className="flex gap-3 flex-wrap">
              <button className="btn secondary" onClick={() => act({ op: 'invite' })}>
                Yangi kod olish
              </button>
              {v.invite && (
                <button className="link red" onClick={() => act({ op: 'pause' })}>
                  Taklifni to‘xtatish
                </button>
              )}
            </div>
          </>
        )}
      </section>
      {admin && (
        <section className="card stack">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              act({ op: 'title', title: e.target.elements.house.value });
            }}
          >
            <label className="field">
              Uy nomi
              <input name="house" required maxLength={48} defaultValue={v.title} />
            </label>
            <button className="btn secondary">Nomni saqlash</button>
          </form>
          <button className="btn secondary" onClick={() => open({ type: 'products' })}>
            Doimiy mahsulotlar
          </button>
          <h2>Umumiy hisob zaxirasi</h2>
          <p className="muted">
            Umumiy xaridlar, to‘lovlar, arxiv va mahsulotlar. Shaxsiy hisoblar va kirish kalitlari
            kiritilmaydi.
          </p>
          <button className="link" onClick={() => download({ version:16, house: v.house, db })}>
            JSON nusxasini olish
          </button>
          <input
            ref={ref}
            type="file"
            hidden
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files[0];
              e.target.value = '';
              if (!file) return;
              try {
                const data = JSON.parse(await file.text());
                if(data.house!==v.house||!Array.isArray(data.db?.expenses)||!Array.isArray(data.db?.archive))throw Error();
                if (confirm('Hozir '+db.expenses.length+' ta xarid, '+db.archive.length+' ta arxiv bor. Nusxada '+data.db.expenses.length+' ta xarid, '+data.db.archive.length+' ta arxiv bor. Umumiy xaridlar, to‘lovlar, mahsulotlar va arxiv almashtiriladi. Avval hozirgi nusxani yuklab oling. Davom etasizmi?'))
                  act({ op: 'restore', file: data, confirm: true });
              } catch {
                alert('JSON faylini tekshiring.');
              }
            }}
          />
          <button className="link" onClick={() => ref.current.click()}>
            JSON faylidan tiklash
          </button>
          <h2>Telegram hisobotlari</h2>
          <p className="muted">Oxirgi 30 kundagi 24 tagacha yuborish. «Yuborildi» — Telegram xabarni qabul qilgan.</p>
          {!v.deliveryLog?.length && <p>Hozircha hisobot yo‘q.</p>}
          {v.deliveryLog?.map((x,n)=><div key={n} className="line between flex-wrap gap-2">
            <span>{x.target}<small className="block muted">{new Date(x.time).toLocaleString('uz-UZ',{timeZone:'Asia/Tashkent'})}</small></span>
            <b className={x.status==='sent'?'green':x.status==='queued'?'muted':'red'}>{{sent:'Yuborildi',queued:'Navbatda',cancelled:'Bekor qilindi',retry:'Qayta uriniladi',expired:'Yetkazilmadi'}[x.status]}</b>
          </div>)}
          {v.pending > 0 && <p>Hisobotlar navbatda · {v.pending}</p>}
        </section>
      )}
      <InstallCard open={open} />
    </main>
  );
}
function Telegram({ v, act, modal }) {
  return (
    <div className="stack">
      <p>Telegramdagi xabarlarni faqat o‘z profilingizga bog‘lang. Kod 10 daqiqa amal qiladi.</p>
      {v.linked ? (
        <>
          <b className="green">Telegram ulangan</b>
          <p>«Non 12000» yozing va umumiy xaridni tasdiqlang. «shaxsiy taksi 25000» faqat shaxsiy hisobga yoziladi.</p>
          <button className="btn secondary" onClick={() => (!v.group || confirm('Profil bilan birga uy guruhi ham uziladi. Davom etasizmi?')) && act({ op: 'unlink' })}>
            Telegramni uzish
          </button>
        </>
      ) : modal.code ? (
        <>
          <CopyBox label="Bir martalik kod" text={modal.code} />
          <a
            target="_blank"
            rel="noreferrer"
            className="btn primary"
            href={'https://t.me/' + v.bot + '?start=' + modal.code}
          >
            Telegramda ochish
          </a>
        </>
      ) : (
        <button className="btn primary" onClick={() => act({ op: 'link' })}>
          Bir martalik kod olish
        </button>
      )}
      {v.me === 0 && (v.linked || v.group) && (
        <>
          <h2>Uy guruhi</h2>
          {v.group ? (
            <button className="link red" onClick={() => act({ op: 'ungroup' })}>
              Guruhni uzish
            </button>
          ) : modal.kind === 'group' && modal.code ? (
            <>
              <p>
                Botni o‘zingiz boshqaradigan uy guruhiga qo‘shing. Keyin ushbu buyruqni guruhga
                yuboring. Yakuniy hisob hammaga ko‘rinadi.
              </p>
              <CopyBox label="Guruh buyrug‘i" text={'/uy@' + v.bot + ' ' + modal.code} />
            </>
          ) : (
            <button className="btn secondary" onClick={() => act({ op: 'group' })}>
              Guruhni bog‘lash
            </button>
          )}
        </>
      )}
    </div>
  );
}
const headings = {
  add: 'Xarajat qo‘shish',
  edit: 'Xarajatni tahrirlash',
  delete: 'Xarajatni o‘chirish',
  telegram: 'Telegram bilan bog‘lash',
  finish: 'Haftani yakunlash',
  key: 'Shaxsiy kirish kaliti',
  recovery:'Tiklash kodi',
  products: 'Doimiy mahsulotlar',
  profile: 'Mening profilim',
  install: 'Ilovani o‘rnatish',
};
const roster=db=>JSON.stringify(db.profiles.map(p=>p.removed?null:[p.uid,p.name]));
function mergeHistory(r,v){
  if(r.mine===undefined && v?.house===r.house && v.personalTag===r.personalTag)r.mine=v.mine;
  if(r.db && !r.db.archive && v?.house===r.house && v.historyTag===r.historyTag)r.db.archive=v.db.archive;
  return r;
}
function balanceWarning(db,entry,op){
  if(!db.payments?.length)return true;
  const next=db.expenses.filter(e=>e.id!==entry.id);
  if(op==='edit')next.push(entry);
  if(op==='add')next.push(entry);
  const net=xs=>calculate(xs,db.profiles.length,db.payments).rows;
  const before=net(db.expenses);
  const changes=net(next).flatMap((r,i)=>r.net===before[i].net?[]:
    [db.profiles[i].name+'   '+money(before[i].net)+' → '+money(r.net)]);
  return !changes.length || confirm('Qaytarilgan pullar hisobda qoladi. Sof balans o‘zgaradi.\n'+changes.join('\n')+'\nDavom etasizmi?');
}
function Main() {
  const [v, view] = useState(null),
    [page, go] = useState('shared'),
    [idx, week] = useState(null),
    [modal, show] = useState(null),
    [err, error] = useState(''),
    [busy, wait] = useState(false),
    [offline, lost] = useState(false);
  const latest=useRef(null);
  latest.current=v;
  const auth = useRef({}),
    lock = useRef(false),
    gen = useRef(0);
  const open = (m) => {
    error('');
    show(m ? { ...m, rev: v.rev,start:v.db.start,roster:roster(v.db) } : null);
  };
  function logout() {
    if(!saved()&&!confirm('Kalit saqlanmagan. Kirish kaliti yoki tiklash kodini nusxaladingizmi?'))return;
    location.replace('/');
  }
  async function request(a, credential = auth.current.key) {
    const r = await fetch('/api/v14', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Ulush': '14',
        'X-Profile': credential || '',
        'X-Session': auth.current.session || '',
      },
      body: JSON.stringify(a),
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
    });
    const data = await r.json();
    if (!r.ok)
      throw Object.assign(new Error(data.error || 'Qayta urinib ko‘ring.'), { status: r.status });
    return data;
  }
  async function act(a, credential) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    error('');
    gen.current++;
    try {
      const r = mergeHistory(await request({ rev: modal?.rev ?? v?.rev,historyTag:v?.historyTag,personalTag:v?.personalTag, ...a }, credential),v);
      if (r.key) {
        auth.current.key = r.key;
        try {
          if (a.remember) localStorage.setItem('ulush-device', r.key);
          else if(saved()===r.key || a.op==='recover')localStorage.removeItem('ulush-device');
          if(a.remember&&saved()!==r.key)throw Error();
        } catch {alert('Kalitni saqlash sozlamasini o‘zgartirib bo‘lmadi. Brauzerda sayt ma’lumotlarini saqlashga ruxsat bering. Kalitni Sozlamalar orqali nusxalab oling.')}
        history.replaceState(null, '', '/');
        params.delete('uy');
      }
      if (r.session) auth.current.session = r.session;
      if(a.op==='importPrivate')alert('Qo‘shilgan yozuvlar soni '+(r.mine.length-v.mine.length)+'. Takroriy yozuvlar o‘tkazib yuborildi.');
      if(a.op==='restore')alert('Umumiy hisob tiklandi.');
      view(r);
      lost(false);
      show(
        r.recoveryCode ? {type:'recovery',secret:r.recoveryCode,rev:r.rev} : r.code
          ? { type: 'telegram', code: r.code, kind: a.op, rev: r.rev }
          : r.key && a.op !== 'login'
            ? { type: 'key', rev: r.rev }
            : null,
      );
    } catch (e) {
      if(e.status===409 && v && ['add','edit'].includes(a.op)){
        try{
          const n=await request({op:'read'});
          view(n);
          const now=(a.scope==='private'?n.mine:n.db.expenses).find(x=>x.id===a.entry.id);
          if(n.db.start===modal.start && roster(n.db)===modal.roster && (a.op==='add'?!now:now && now.stamp===a.entry.stamp)){
            show({...modal,rev:n.rev});
            error('Hisob yangilandi. Yozganlaringiz saqlandi. Tekshirib, yana «Saqlash»ni bosing.');
          }else error('Davr, sheriklar yoki xarid o‘zgardi. Yozganlaringiz oynada qoldi. Nusxalang va yangi holatni tekshiring.');
          return;
        }catch{}
      }
      if (e.status === 401 && v && !['profile','recoveryCode'].includes(a.op)) {
        view(null);
        show(null);
      }
      error(e.status ? e.message : 'Server bilan aloqa uzildi. Qayta urinib ko‘ring.');
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (!v) return;
    let live = true,
      pending = false;
    const poll = async () => {
      if (document.hidden || pending || lock.current) return;
      pending = true;
      const n = gen.current;
      try {
        const last=latest.current;
        const next = await request({op:'read',poll:true,rev:last.rev,watch:last.watch,pending:last.pending,historyTag:last.historyTag,personalTag:last.personalTag});
        if (live && gen.current === n) {
          if(!next.unchanged)view(mergeHistory(next,last));
          else if(next.deliveryLog)view({...last,pending:next.pending,deliveryLog:next.deliveryLog.map(x=>({...x,
            target:typeof x.target==='number'?last.db.profiles[x.target]?.name||'Uzilgan profil':x.target}))});
          lost(false);
        }
      } catch (e) {
        if (live && gen.current === n) {
          lost(true);
          if (e.status === 401) {
            show(null);
            view(null);
            error(e.message);
          }
        }
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(poll, 6000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [v?.house]);
  if (!v) return <Welcome act={act} error={err} busy={busy} />;
  const { db, me } = v,
    personal = page === 'own',
    w = page === 'archive' ? db.archive.find((x) => x.end === idx) : null;
  const type = modal?.type,
    close = () => open(null),
    expense = modal?.expense;
  const change = (entry) => {
    if(!personal && type!=='add' && !balanceWarning(db,entry,type))return;
    return act({op:type,entry,scope:personal?'private':'shared',start:modal.start,roster:modal.roster});
  };
  const errorPanel = err && (
    <p className="warn14" role="alert">
      {err}
    </p>
  );
  return (
    <div className="app v14">
      <header>
        <div className="bar between">
          <Brand />
          <nav>
            {[
              ['shared', 'Umumiy', Home],
              ['own', 'Shaxsiy', Wallet],
              ['reports', 'Hisobot', ChartColumn],
              ['archive', 'Arxiv', Archive],
              ['settings', 'Sozlamalar', Settings],
            ].map(([k, n, I]) => (
              <button
                key={k}
                aria-current={k === page ? 'page' : undefined}
                onClick={() => {
                  week(null);
                  go(k);
                  error('');
                  scrollTo(0, 0);
                }}
              >
                <I />
                {n}
              </button>
            ))}
          </nav>
          <button className="who flex items-center gap-2 min-w-0" onClick={() => go('settings')}>
            <Face id={me} p={db.profiles[me]} size={38} />
            <span className="truncate text-left">
              <b>{db.profiles[me].name}</b>
              <small className="block muted">
                {v.title} · {me === 0 ? 'Admin' : 'Sherik'}
              </small>
            </span>
          </button>
        </div>
      </header>
      {offline && <p className="warn14">Aloqa uzildi. Qayta ulanmoqda…</p>}
      {!modal && errorPanel}
      {page === 'settings' ? (
        <Setup v={v} act={act} open={open} logout={logout} />
      ) : page === 'reports' ? (
        <Reports db={db} mine={v.mine} />
      ) : personal ? (
        <main className="wrap slim">
          <div className="pageheading between">
            <h1>Shaxsiy hisob</h1>
            <button className="btn primary" onClick={() => open({ type: 'add' })}>
              <Plus /> Xarajat qo‘shish
            </button>
          </div>
          <div className="banner private14">
            <div>
              <p>Barcha shaxsiy xarajatlar</p>
              <strong>{money(stats(v.mine).total)}</strong>
              <span className="flex items-center gap-2">
                <LockKeyhole size={16} />
                Faqat sizga ko‘rinadi
              </span>
            </div>
          </div>
          <Bank v={v} act={act} busy={busy} />
          <Expenses personal week={{ ...db, expenses: v.mine }} user={me} open={open} />
          <button className="link mt-5" onClick={() => download({ version:16,house:v.house,uid:db.profiles[me].uid,personal:v.mine })}>
            Shaxsiy JSON nusxasini olish
          </button>
          <label className="btn secondary mt-4 cursor-pointer">Shaxsiy JSON faylini tiklash
            <input type="file" hidden accept=".json" onChange={async e=>{
              const f=e.target.files[0]; e.target.value=''; if(!f)return;
              try{
                const file=JSON.parse(await f.text());
                if(file.house!==v.house||file.uid!==db.profiles[me].uid||!Array.isArray(file.personal))throw Error();
                if(confirm(file.personal.length+' ta shaxsiy yozuv tekshiriladi. Faqat yetishmayotganlari qo‘shiladi. Davom etasizmi?'))act({op:'importPrivate',file,confirm:true});
              }catch{alert('Shu profilga tegishli shaxsiy nusxani tanlang.')}
            }}/>
          </label>
        </main>
      ) : page === 'archive' && !w ? (
        <History archive={db.archive} show={(i) => week(db.archive[i].end)} />
      ) : (
        <Dashboard
          week={w || db}
          archived={!!w}
          user={me}
          open={open}
          network={offline}
          busy={busy}
          back={() => week(null)}
          pay={(t) => act({ op: 'payment', ...t })}
        />
      )}
      {modal && (
        <Dialog
          title={(personal && ['add', 'edit'].includes(type) ? 'Shaxsiy · ' : '') + headings[type]}
          close={close}
        >
          {errorPanel}
          <fieldset disabled={busy} className="min-w-0">
            {type==='recovery' ? modal.secret ? <div className="stack">
              <p>Bir martalik kodni hozir xavfsiz joyga ko‘chiring. Yopilgach qayta ko‘rinmaydi. Uni boshqalarga yubormang.</p>
              <CopyBox label="Tiklash kodi" text={modal.secret}/>
              <button className="btn primary" onClick={close}>Saqladim</button>
            </div> : <form className="stack" onSubmit={e=>{
              e.preventDefault();
              act({op:'recoveryCode',pin:new FormData(e.currentTarget).get('pin')});
            }}>
              <p>Yangi kod avvalgi tiklash kodini bekor qiladi. Kirish kaliti o‘zgarmaydi.</p>
              {db.profiles[me].pin && <label className="field">Amaldagi PIN-kod<input required name="pin" type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}"/></label>}
              <button className="btn primary">Kod yaratish</button>
            </form> : type === 'key' ? (
              <div className="stack">
                <p>
                  Bu kalit profilingizga boshqa qurilmadan kirish uchun kerak. Uni xavfsiz joyga
                  saqlang. Sheriklarga faqat uy kodini bering.
                </p>
                <CopyBox text={auth.current.key} label="Maxfiy kalit" />
                <button
                  className="btn primary"
                  onClick={() => {
                    close();
                    go('settings');
                  }}
                >
                  Sozlamalarga o‘tish
                </button>
              </div>
            ) : type === 'install' ? (
              <InstallGuide close={close} />
            ) : type === 'products' ? (
              <Catalog initial={db.products} save={(a) => act({ op: 'products', ...a })} />
            ) : type === 'telegram' ? (
              <Telegram v={v} act={act} modal={modal} />
            ) : type === 'profile' ? (
              <ProfileForm db={db} id={me} user={me} save={(a) => act({ op: 'profile', ...a })} />
            ) : type === 'finish' ? (
              <FinishReview
                db={db}
                tg={v}
                automatic
                close={close}
                changed={modal.rev !== v.rev}
                submit={() => act({ op: 'finish', start: db.start, confirm: true })}
              />
            ) : type === 'delete' ? (
              <div className="stack">
                <p>«{expense.title}» o‘chirilsinmi?</p>
                <button className="btn primary" onClick={() => change(expense)}>
                  O‘chirish
                </button>
                <button className="link" onClick={close}>
                  Bekor qilish
                </button>
              </div>
            ) : (
              <><ExpenseForm
                db={db}
                user={me}
                expense={expense}
                personal={personal}
                save={(e) => change({ ...e, stamp: expense?.stamp })}
              />
              {expense && !personal && expense.author===me && expense.payer===me && <button className="btn secondary w-full mt-4" onClick={()=>confirm('Xarid umumiy hisobdan chiqarilib, shaxsiy hisobingizga ko‘chirilsinmi? Balanslar qayta hisoblanadi.') && balanceWarning(db,expense,'delete') && act({op:'movePrivate',id:expense.id,stamp:expense.stamp})}>Shaxsiyga ko‘chirish</button>}</>
            )}
          </fieldset>
        </Dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Main />);
