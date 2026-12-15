import { InstallCard, InstallGuide } from './install.jsx';
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Settings,
  MailPlus,
  Copy,
  ShieldCheck,
  LogOut,
  House as Home,
  Archive,
  Plus,
  Check,
  Trash2,
  Pencil,
  X,
  CalendarDays,
  ReceiptText,
  Wallet,
  ArrowRight,
  ArrowLeftRight,
  FileDown,
  FileUp,
  Users,
  ChevronDown,
  ChevronRight,
  CalendarCheck2,
  CheckCircle2,
  Crown,
  Camera,
  CloudCheck,
  CloudOff,
  UserPlus,
  UserMinus,
  ShoppingBag,
  RefreshCw,
  ShoppingBasket,
} from 'lucide-react';
import { Brand, Avatar, House, palette } from './art.jsx';
import { paidFor, active, today, emailOk, key, calculate, split, isAmount, randomId } from './core.mjs';

const digits = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const money = (n) => digits(n) + ' so‘m';
const months = 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr'.split(' ');
function date(t, year = false) {
  const d = new Date(today(t) + 'T12:00:00');
  return d.getDate() + '-' + months[d.getMonth()] + (year ? ' ' + d.getFullYear() : '');
}
const clock = (t) => new Date(t + 18000000).toISOString().slice(11, 16);
const period = (a, b) =>
  date(a, true) === date(b, true)
    ? date(a, true)
    : date(a, new Date(a).getFullYear() !== new Date(b).getFullYear()) + ' – ' + date(b, true);
function download(data) {
  const url = URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Ulush-' + (data?.personal?'shaxsiy-':'umumiy-') + today() + '-' + Date.now() + '.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000)?.unref?.();
}
function Face({ id, p, size }) {
  return p.photo ? (
    <img className="face" alt="" src={p.photo} style={{ width: size, height: size }} />
  ) : (
    <Avatar id={id % 4} color={p.color} size={size} />
  );
}
async function resize(file) {
  if (!file || file.size > 25 * 1024 * 1024 || !file.type.startsWith('image/')) throw Error();
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const width = img.naturalWidth,
      height = img.naturalHeight,
      n = Math.min(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 192, 192);
    ctx.drawImage(img, (width - n) / 2, (height - n) / 2, n, n, 0, 0, 192, 192);
    const url = canvas.toDataURL('image/jpeg', 0.8);
    return url.length > 48000 ? canvas.toDataURL('image/jpeg', 0.56) : url;
  } finally {
    URL.revokeObjectURL(src);
  }
}
function Dialog({ title, close, children, wide = false }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector('[data-focus]')?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="dialogtop between">
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="icon" aria-label="Yopish" onClick={close}>
            <X />
          </button>
        </div>
        <div className="dialogbody">{children}</div>
      </div>
    </dialog>
  );
}
const Person = ({ profiles, id, size = 36 }) => (
  <span className="person">
    <Face id={id} p={profiles[id]} size={size} />
    <span>
      {profiles[id].name}
      {profiles[id].removed && <small className="block">Guruhdan chiqqan</small>}
    </span>
  </span>
);
function PinInput({ label, value, set, focus }) {
  return (
    <label className="field">
      {label}
      <input
        data-focus={focus || undefined}
        type="password"
        inputMode="numeric"
        autoComplete="new-password"
        value={value}
        placeholder="• • • •"
        maxLength={4}
        onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  );
}
function ProfileForm({ db, id, user, save }) {
  const own = id === user;
  const p = db.profiles[id];
  const [photo, setPhoto] = useState(p.photo),
    [email, setEmail] = useState(p.email || ''),
    [clearPin, clear] = useState(false);
  const picker = useRef();
  async function chooseFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    wait(true);
    err('');
    try {
      setPhoto(await resize(file));
    } catch {
      err('Rasm ochilmadi. 25 MB dan kichik JPG yoki PNG rasm tanlang.');
    } finally {
      wait(false);
    }
  }
  const [name, setName] = useState(p.name),
    [color, setColor] = useState(p.color),
    [pin, setPin] = useState(''),
    [old, setOld] = useState(''),
    [again, setAgain] = useState(''),
    [remove, setRemove] = useState(false),
    [error, err] = useState(''),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    {
      if (!name.trim()) return err('Ismni kiriting.');
      if (
        db.profiles.some(
          (q, i) => id !== i && !q.removed && q.name.toLowerCase() === name.trim().toLowerCase(),
        )
      )
        return err('Bu ism boshqa sherikda bor.');
      if (!remove && (pin || again) && (pin.length !== 4 || pin !== again))
        return err('Yangi PIN to‘rtta raqamdan iborat bo‘lsin. Ikkala kod bir xil bo‘lishi kerak.');
    }
    if (own && p.pin && old.length !== 4) return err('Amaldagi 4 xonali PIN-kodni kiriting.');
    if (!own && email && !emailOk(email.trim())) return err('Emailni tekshiring.');
    await save({
      id,
      name: name.trim(),
      color,
      photo,
      email,
      old,
      pin: remove ? null : pin || undefined,
      clearPin,
    });
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="flex flex-col items-center gap-2">
        <Face id={id} p={{ color, photo }} size={88} />
        <input hidden ref={picker} type="file" accept="image/*" onChange={chooseFile} />
        <button className="link" type="button" disabled={busy} onClick={() => picker.current.click()}>
          <Camera />
          {busy ? 'Yuklanmoqda…' : 'Galereyadan tanlash'}
        </button>
        {photo && (
          <button type="button" className="link red" onClick={() => setPhoto(null)}>
            Rasmni olib tashlash
          </button>
        )}
      </div>
      {
        <>
          <label className="field">
            Sherik ismi
            <input data-focus maxLength={28} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset>
            <legend>Avatar rangi</legend>
            <div className="flex gap-2 flex-wrap">
              {palette.map((a, i) => (
                <button
                  key={i}
                  type="button"
                  className="swatch"
                  style={{ background: a[1] }}
                  aria-label={
                    [
                      'Binafsha',
                      'Yashil',
                      'To‘q sariq',
                      'Pushti',
                      'Ko‘k',
                      'Och yashil',
                      'Jigarrang',
                      'Siyohrang',
                    ][i]
                  }
                  aria-pressed={color === i}
                  onClick={() => setColor(i)}
                >
                  {color === i && <Check />}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      }
      {!own && (
        <>
          <label className="field">
            Elektron pochta
            <input
              type="email"
              value={email}
              placeholder="ism@example.com"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <p className="muted">
            Email o‘zgarsa, avvalgi hisob bu profilga kira olmaydi. Yangi manzilga «Taklif qilish» orqali
            ruxsat bering.
          </p>
          {p.pin && (
            <label className="inlinecheck">
              <input type="checkbox" checked={clearPin} onChange={(e) => clear(e.target.checked)} />
              PIN-kodni tiklash uchun o‘chirish
            </label>
          )}
        </>
      )}
      {own && p.pin && <PinInput focus={false} label="Amaldagi PIN-kod" value={old} set={setOld} />}
      {own && (
        <>
          {p.pin && (
            <label className="inlinecheck">
              <input type="checkbox" checked={remove} onChange={(e) => setRemove(e.target.checked)} />
              PIN-kodni olib tashlash
            </label>
          )}
          {!remove && (
            <div className="grid grid-cols-2 gap-3">
              <PinInput label="Yangi PIN-kod" value={pin} set={setPin} />
              <PinInput label="PIN-ni takrorlang" value={again} set={setAgain} />
            </div>
          )}
          <p className="muted">
            {remove
              ? 'Saqlangach, profilga PIN-kodsiz kirish mumkin.'
              : 'PIN ixtiyoriy. Kodni o‘zgartirmaslik uchun yangi PIN maydonlarini bo‘sh qoldiring.'}
          </p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="btn primary">
        Saqlash
      </button>
    </form>
  );
}
function AmountInput({ value, change, label, focus = false }) {
  return (
    <span className="amountInput">
      <input
        aria-label={label}
        data-focus={focus || undefined}
        inputMode="numeric"
        placeholder="0"
        value={value ? digits(value) : ''}
        onChange={(e) => {
          const raw = e.target.value.replace(/[\s\u00a0]/g, '');
          if (/^\d{0,15}$/.test(raw)) change(Number(raw));
        }}
      />
      <span>so‘m</span>
    </span>
  );
}
function ExpenseForm({ db, user, expense, save, personal=false }) {
  const ids = db.profiles.flatMap((p, i) => (!p.removed || expense?.people.includes(i) ? [i] : []));
  const [day, setDay] = useState(expense?.day || today(expense?.time));
  const [requestId] = useState(() => expense?.id || randomId());
  const blank = () => ({ name: '', amount: 0 });
  const [list, mode] = useState(!!expense?.items.length),
    [items, update] = useState(expense?.items.length ? expense.items : [blank(), blank()]),
    [amount, change] = useState(expense?.amount || 0);
  const [payer, pay] = useState(expense?.payer ?? user),
    [people, select] = useState(expense?.people || (personal?[user]:active(db))),
    [title, rename] = useState(expense?.title || ''),
    [error, err] = useState('');
  const total = list ? items.reduce((s, x) => s + x.amount, 0) : amount;
  const parts = split({ amount: total, people });
  function edit(i, patch) {
    update(items.map((x, j) => (i === j ? { ...x, ...patch } : x)));
  }
  function submit(e) {
    e.preventDefault();
    const products = list
      ? items.filter((x) => x.name.trim() || x.amount).map((x) => ({ ...x, name: x.name.trim() }))
      : [];
    if (list && (!products.length || products.some((x) => !x.name || !isAmount(x.amount))))
      return err('Har bir mahsulotning nomi va narxini kiriting.');
    if (!isAmount(total)) return err('Musbat summani kiriting (ko‘pi bilan 15 ta raqam).');
    if (!personal && people.length<2) return err('Umumiy xarajatga kamida ikki sherik kerak. Yakka xarid uchun Shaxsiy bo‘limini oching.');
    save({
      id: requestId,
      day,
      time: expense?.time || Date.now(),
      author: expense?.author ?? user,
      title:
        title.trim() ||
        (list
          ? products
              .map((x) => x.name)
              .join(', ')
              .slice(0, 100)
          : 'Xarajat'),
      items: !list && db.products.some(x=>x.trim().toLowerCase()===title.trim().toLowerCase())
        ? [{name:title.trim(),amount:total}] : products,
      amount: total,
      payer,
      people,
    });
  }
  return (
    <form onSubmit={submit} className="stack">
      <div className="toggle">
        {['Oddiy', 'Chek'].map((t, i) => (
          <button
            key={t}
            type="button"
            aria-pressed={list === !!i}
            onClick={() => {
              mode(!!i);
              err('');
            }}
          >
            {i ? <ReceiptText /> : <Wallet />}
            {t}
          </button>
        ))}
      </div>
      {!!db.products.length && (
        <div className="suggest">
          <strong>Tez tanlash</strong>
          <div className="chips">
            {db.products.map((x) => (
              <button
                type="button"
                key={x}
                onClick={() => {
                  if (!list) {
                    rename(x);
                    return;
                  }
                  const idx = items.findIndex((row) => !row.name.trim());
                  if (idx < 0) update([...items, { name: x, amount: 0 }]);
                  else edit(idx, { name: x });
                }}
              >
                {list && <Plus size={14} />}
                {x}
              </button>
            ))}
          </div>
        </div>
      )}
      <label className="field">
        Izoh
        <input
          data-focus
          placeholder="Masalan, bozorlik"
          maxLength={100}
          value={title}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      {list ? (
        <div className="stack gap-3">
          <div className="between text-sm font-bold">
            <span>Mahsulotlar</span>
            <span className="priceHeading">Narxi, so‘m</span>
          </div>
          {items.map((x, i) => (
            <div className="product" key={i}>
              <input
                aria-label={i + 1 + '-mahsulot'}
                maxLength={72}
                placeholder="Nomi"
                value={x.name}
                onChange={(e) => edit(i, { name: e.target.value })}
              />
              <AmountInput
                label={i + 1 + '-narx'}
                value={x.amount}
                change={(amount) => edit(i, { amount })}
              />
              <button
                type="button"
                aria-label="Qatorni o‘chirish"
                className="icon"
                onClick={() => update(items.length === 1 ? [blank()] : items.filter((_, j) => i !== j))}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
          <button type="button" className="link" onClick={() => update([...items, blank()])}>
            <Plus />
            Qator qo‘shish
          </button>
          <div className="between subtotal">
            Jami <strong>{money(total)}</strong>
          </div>
        </div>
      ) : (
        <label className="field">
          Summa
          <AmountInput label="Summa" value={amount} change={change} />
        </label>
      )}
      <label className="field">
        Xarid sanasi
        <input required type="date" max={today()} value={day} onChange={(e) => setDay(e.target.value)} />
        {day && day < today(db.start) && (
          <small className="muted">
            Xarid tanlangan sana bilan joriy hisobga qo‘shiladi. Yopilgan haftalar o‘zgarmaydi.
          </small>
        )}
      </label>
      {!personal && <> <label className="field">
        Kim to‘ladi?
        <span className="relative">
          <select value={payer} onChange={(e) => pay(Number(e.target.value))}>
            {db.profiles.map(
              (p, i) =>
                (!p.removed || expense?.payer === i) && (
                  <option key={i} value={i}>
                    {p.name}
                    {i === user ? ' (siz)' : ''}
                  </option>
                ),
            )}
          </select>
          <ChevronDown className="down" />
        </span>
      </label>
      <fieldset>
        <legend>Kimlar o‘rtasida bo‘linadi?</legend>
        <div className="choices">
          {ids.map((i) => (
            <label key={i} className={people.includes(i) ? 'chosen' : ''}>
              <input
                type="checkbox"
                checked={people.includes(i)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...people, i].sort((a, b) => a - b)
                      : people.filter((x) => x !== i),
                  )
                }
              />
              <span className="min-w-0">
                <span className="block break-words">{db.profiles[i].name}</span>
                {parts[i] > 0 && <small>{money(parts[i])}</small>}
              </span>
            </label>
          ))}
        </div>
      </fieldset></>}
      {error && <p role="alert">{error}</p>}
      <button className="btn primary">
        <Check />
        {expense ? 'O‘zgarishlarni saqlash' : 'Saqlash'}
      </button>
    </form>
  );
}
function Transfers({ week, transfers, user, archived, pay, busy }) {
  const { profiles } = week;
  return (
    <section className="card transfers">
      <h2>
        <ArrowLeftRight />
        Kim kimga to‘laydi?
      </h2>
      {!transfers.length ? (
        <div className="empty">
          <CheckCircle2 />
          <strong>Qarzlar yo‘q</strong>
          <p>Barcha balanslar teng.</p>
        </div>
      ) : (
        <>
          <p className="muted mb-3">
            «To‘landi» ikkala sherikning sof balansini yangilaydi. Bank o‘tkazmasi tekshirilmaydi.
          </p>
          {transfers.map((t) => {
            const { from, to, value } = t,
              p = paidFor(week, t);
            return (
              <div key={[from, to, value, t.paymentId, t.at].join('-')} className={'payRow ' + (p ? 'settled' : '')}>
                <div className="flex items-center gap-2 text-sm">
                  <Person profiles={profiles} id={from} size={27} />
                  <ArrowRight size={17} aria-label="to‘laydi" />
                  <Person profiles={profiles} id={to} size={27} />
                </div>
                <div className="between mt-3 flex-wrap">
                  <strong>{money(value)}</strong>
                  {p ? (
                    <b className="flex items-center gap-1 text-sm">
                      <CheckCircle2 size={16} />
                      To‘landi
                    </b>
                  ) : (
                    <span className="muted">Ochiq</span>
                  )}
                </div>
                {p && (
                  <p className="mt-2 text-sm">
                    {profiles[p.by].name} belgiladi · {date(p.at, true)}, {clock(p.at)}
                  </p>
                )}
                {!archived && [0, from, to].includes(user) && (
                  <button
                    className="btn secondary mt-3 w-full"
                    disabled={busy}
                    onClick={() => pay({ ...t, paid: !p })}
                  >
                    {p ? (
                      'Bekor qilish'
                    ) : (
                      <>
                        <Check />
                        To‘landi
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
          {!archived && (
            <p className="muted mt-3">
              To‘lovni ikki tomon yoki admin bekor qilishi mumkin. Yangi xaridlar avvalgi to‘lovlarni o‘chirmaydi.
            </p>
          )}
        </>
      )}
    </section>
  );
}
function FinishReview({ db, tg, submit, close, changed, automatic=false }) {
  const [notify, set] = useState('none');
  const { total, transfers } = calculate(db.expenses, db.profiles.length, db.payments);
  const due = transfers.filter((t) => !paidFor(db, t));
  const entered = db.expenses.filter((e) => today(e.time) === today()).length;
  const bought = db.expenses.filter((e) => e.day === today()).length;
  return (
    <div className="stack">
      <div className="review">
        <p>
          {period(db.start, Date.now())} · {db.expenses.length} ta xarid
        </p>
        <strong className="block text-2xl mt-1">{money(total)}</strong>
      </div>
      {due.length ? (
        <section className="review caution">
          <strong>Ochiq o‘tkazmalar · {due.length} ta</strong>
          {due.map((t) => (
            <div className="mt-3" key={t.from + '-' + t.to}>
              {db.profiles[t.from].name} → {db.profiles[t.to].name}
              <b className="block">{money(t.value)}</b>
            </div>
          ))}
          <p className="mt-3">Ochiq qarzlar yangi davrga ko‘chmaydi.</p>
        </section>
      ) : (
        <b className="green">Ochiq o‘tkazma yo‘q.</b>
      )}
      {!!(entered || bought) && (
        <p>
          Bugun {entered} ta yozuv kiritildi. Xarid sanasi bugun bo‘lgan yozuvlar soni — {bought} ta.
          Ularni tekshirib oling.
        </p>
      )}
      {automatic ? <p className="review">Yakuniy hisobot {tg.linkedCount} ta ulangan profilga{tg.group?" va uy guruhiga":""} avtomatik yuboriladi. Shaxsiy xarajatlar kiritilmaydi.</p> : tg?.ready && (tg.linkedCount > 0 || tg.group) ? (
        <label className="field">
          Telegramga yakuniy hisobot
          <select value={notify} onChange={(e) => set(e.target.value)}>
            <option value="none">Yubormaslik</option>
            {tg.linkedCount > 0 && (
              <option value="members">Ulangan profillarga ({tg.linkedCount})</option>
            )}
            {tg.group && <option value="group">Uy guruhiga</option>}
          </select>
        </label>
      ) : (
        <p className="muted">Telegramga yuborish uchun bot va qabul qiluvchilarni ulang.</p>
      )}
      <p>
        Bu amal joriy davrni yakunlaydi va balanslarni nolga tushiradi. Eski davr to‘lov belgilari bilan
        arxivda saqlanadi.
      </p>
      {changed && <p role="alert">Hisob o‘zgardi. Oynani yopib, hisobni qayta tekshiring.</p>}
      <button
        className="btn primary"
        disabled={changed}
        onClick={() => submit({ confirm: true, notify })}
      >
        Ha, haftani yopish
      </button>
      <button className="btn secondary" onClick={close}>
        Bekor qilish
      </button>
    </div>
  );
}
function TelegramPanel({ tg, modal, sync, rev, connection }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const valid = modal.code && modal.expires > now;
  return (
    <div className="stack">
      <p>
        Bot shaxsiy chatda profilingiz nomidan xarajat kiritadi va umumiy hisobni ko‘rsatadi. Telegramda
        sayt PIN-kodi so‘ralmaydi.
      </p>
      <div className="review">
        <strong>{connection}</strong>
        <p className="mt-2 text-sm">
          {connection === 'Telegram 24/7 faol' ? 'Bot sayt yopiq bo‘lganda ham ishlaydi. Ilova ochilganda hisoblar yangilanadi.' : '24/7 rejimi tasdiqlanguncha Ulushni ochiq tuting.'}
        </p>
      </div>
      {tg.pending > 0 && <p className="muted">Yuborish navbatida {tg.pending} ta xabar bor.</p>}
      {tg.linked ? (
        <>
          <strong className="green">Telegram ulangan</strong>
          <p>Botda /yordam yoki /hisobot buyrug‘ini yuboring.</p>
        </>
      ) : !tg.ready ? (
        <div className="review">
          Bot hali sozlanmagan. Admin botni ulaganidan keyin bu yerda bir martalik kod olish mumkin.
        </div>
      ) : valid ? (
        <>
          <p>Kodni faqat @{tg.name} botiga yuboring. Boshqalarga bermang.</p>
          <code className="review select-all break-all">{modal.code}</code>
          <p role="timer">Kod yana {Math.ceil((modal.expires - now) / 1000)} soniya amal qiladi.</p>
          <a
            className="btn primary"
            rel="noreferrer"
            target="_blank"
            href={'https://t.me/' + tg.name + '?start=' + modal.code}
          >
            Telegramda ochish
          </a>
          <p className="muted">
            Bot oynasida «Start»ni bosing. Yoki yuqoridagi kodni nusxalab yuboring.
          </p>
        </>
      ) : (
        <button className="btn primary" onClick={() => sync({ op: 'tgCode', rev })}>
          Bir martalik kod olish
        </button>
      )}
      {(tg.linked || valid) && (
        <button className="btn secondary" onClick={() => sync({ op: 'tgUnlink', rev })}>
          {tg.linked ? 'Telegramni uzish' : 'Kodni bekor qilish'}
        </button>
      )}
    </div>
  );
}
function Expenses({ week, archived, open, user, personal=false }) {
  const { expenses, profiles } = week;
  return (
    <section className="card purchases">
      <h2>
        <ReceiptText />
        Xarajatlar <span className="count">{expenses.length}</span>
      </h2>
      {!expenses.length ? (
        <div className="empty">
          <ShoppingBasket />
          <strong>Hozircha xarajatlar yo‘q</strong>
          <p>Birinchi xarajatingizni qo‘shing.</p>
        </div>
      ) : (
        expenses.map((e) => (
          <article key={e.id} className="line">
            <div className="details">
              <div className="between">
                <strong>{e.title}</strong>
                <b>{money(e.amount)}</b>
              </div>
              <p>
                <b>Xarid</b> · {date(Date.parse(e.day || today(e.time)), true)}
                <br />
                {profiles[e.author].name} qo‘shdi · {date(e.time)}, {clock(e.time)}
              </p>
              {!personal && <> <p>
                <b>To‘lagan</b> · {profiles[e.payer].name}
              </p>
              <p>
                <b>Ulushlar</b> ·{' '}
                {e.people.map((i) => profiles[i].name + ' (' + money(split(e)[i]) + ')').join(', ')}
              </p>
              </>}
              {!!e.items.length && (
                <details>
                  <summary>Chek · {e.items.length} ta mahsulot</summary>
                  {e.items.map((x, i) => (
                    <div className="between" key={i}>
                      <span>{x.name}</span>
                      <b>{money(x.amount)}</b>
                    </div>
                  ))}
                </details>
              )}
            </div>
            {!archived && (user === 0 || user === e.author) && (
              <div className="flex gap-1">
                <button
                  className="icon"
                  aria-label="Tahrirlash"
                  title="Tahrirlash"
                  onClick={() => open({ type: 'edit', expense: e })}
                >
                  <Pencil size={17} />
                </button>
                <button
                  aria-label="O‘chirish"
                  title="O‘chirish"
                  className="icon delete"
                  onClick={() => open({ type: 'delete', expense: e })}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}
function Dashboard({ pay, busy, week, archived, open, back, user, network, legacy }) {
  const { profiles, expenses, start, end } = week;
  const { total, rows, transfers } = calculate(expenses, profiles.length, week.payments);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <main className="wrap">
      {archived && (
        <button className="link mb-4" onClick={back}>
          <Archive />
          Arxivga qaytish
        </button>
      )}
      <div className="pageheading between">
        <div>
          <h1>{archived ? 'Hafta hisoboti' : 'Joriy hisob davri'}</h1>
          <p className="muted flex items-center gap-2 mt-2">
            <CalendarDays size={17} />
            {period(start, end || now)}
            {archived &&
              date(start, true) === date(end, true) &&
              ' · ' + clock(start) + ' – ' + clock(end)}
          </p>
        </div>
        {!archived && (
          <button className="btn primary" onClick={() => open({ type: 'add' })}>
            <Plus />
            Xarajat qo‘shish
          </button>
        )}
      </div>
      {legacy}
      {!archived && <p className="muted mb-3">Oxirgi yopilishdan beri kiritilgan xaridlar. Kalendar haftasi uchun «Hisobot»ni oching.</p>}
      <div className="banner">
        <div>
          <p>Davrdagi jami xarajat</p>
          <strong>{money(total)}</strong>
          <div className="flex flex-wrap gap-2">
            <span>{expenses.length} ta xarajat</span>
            {!archived && (
              <span className="cloud">
                {network ? (
                  <>
                    <CloudOff size={15} /> Qayta ulanmoqda
                  </>
                ) : (
                  <>
                    <CloudCheck size={15} /> Sinxronlangan
                  </>
                )}
              </span>
            )}
          </div>
        </div>
        <House />
      </div>
      {!archived && <InstallCard open={open} dismissible />}
      <div className="summaryGrid">
        <section className="card balances">
          <h2>
            <Wallet />
            Sheriklar balansi
          </h2>
          <p className="muted mb-3">Sof balansda qaytarilgan va olingan qarzlar ham hisoblangan.</p>
          <div className="balance header">
            <span>Sherik</span>
            <span>To‘lagan</span>
            <span>Ulushi</span>
            <span>Sof balans</span>
          </div>
          {rows.map((r, i) =>
            !profiles[i].removed || r.paid || r.share || r.net ? (
              <div className="balance" key={i}>
                <Person profiles={profiles} id={i} />
                <span>
                  <small>To‘lagan</small>
                  {money(r.paid)}
                </span>
                <span>
                  <small>Ulushi</small>
                  {money(r.share)}
                </span>
                <b className={r.net > 0 ? 'green' : r.net < 0 ? 'red' : ''}>
                  <small>Sof balans</small>
                  {r.net > 0 ? '+' : ''}
                  {money(r.net)}
                </b>
              </div>
            ) : null,
          )}
        </section>
        <Transfers {...{ week, transfers, user, archived, pay, busy }} />
      </div>
      <Expenses week={week} open={open} archived={archived} user={user} />
      {!archived && user === 0 && (
        <button
          className="btn secondary finish"
          disabled={!expenses.length && !week.payments?.length}
          onClick={() => open({ type: 'finish' })}
        >
          <CalendarCheck2 />
          Haftani yopish va hisobni yakunlash
        </button>
      )}
    </main>
  );
}
function History({ archive, show }) {
  return (
    <main className="wrap slim">
      <h1>Arxiv</h1>
      <section className="card">
        {archive.length === 0 ? (
          <div className="empty">
            <Archive />
            <strong>Arxiv hozircha bo‘sh</strong>
            <p>Haftani yopganingizdan so‘ng hisobotingiz shu yerda ko‘rinadi.</p>
          </div>
        ) : (
          archive.map((w, i) => (
            <button key={i} onClick={() => show(i)} className="line archive between w-full">
              <div>
                <b>{period(w.start, w.end)}</b>
                <p className="muted">
                  {w.expenses.length} ta xarajat · {clock(w.end)} da yopildi
                </p>
              </div>
              <div className="flex gap-2 items-center">
                <strong>{money(w.total)}</strong>
                <ChevronRight />
              </div>
            </button>
          ))
        )}
      </section>
    </main>
  );
}
const inviteLabels = {
  active: 'Kirish huquqi bor',
  pending: 'Qabul qilish kutilmoqda',
  none: 'Hali taklif qilinmagan',
  unknown: 'Tekshirish kerak',
  failed: 'Taklif yuborilmadi',
};
function Invite({ db, id, unlock, refresh, onState, previousState, lock, close, saveOnly }) {
  const p = db.profiles[id];
  const [email, edit] = useState(p.email || ''),
    [busy, setBusy] = useState(''),
    [result, show] = useState(previousState),
    [copied, copy] = useState(false),
    [now, tick] = useState(Date.now);
  const running = useRef(false);
  const address = email.trim().toLowerCase(),
    valid = emailOk(address) && !/[<>,;:]/.test(address);
  const duplicate = db.profiles.some(
    (profile, i) => i !== id && !profile.removed && profile.email === address,
  );
  const wait = Math.ceil(((result?.retryAt || 0) - now) / 1000);
  useEffect(() => {
    if (!result?.retryAt) return;
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [result]);
  const done = result && ['pending', 'active'].includes(result.state);
  async function operate(send) {
    if (!valid || duplicate || running.current || wait > 0) return;
    running.current = true;
    lock.current = true;
    setBusy(send ? 'send' : 'read');
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 55000);
    try {
      const response = await fetch('/api/house', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Ulush': '1', 'X-Unlock': unlock.current },
        body: JSON.stringify({
          op: send ? 'invite' : 'inviteStatus',
          id,
          uid: p.uid,
          previous: p.email,
          email: address,
          nonce: randomId(),
        }),
      });
      const data = await response.json();
      if (data.locked) {
        refresh();
        return;
      }
      if (!response.ok || !data.report) {
        show({ state: 'failed', message: data.error || 'Profilni qayta oching.' });
        refresh();
        return;
      }
      const report = { ...data.report, email: address };
      show(report);
      onState(report);
      if (report.saved) refresh();
    } catch {
      show({
        state: 'unknown',
        message: send
          ? 'Natija tasdiqlanmadi. Qayta yuborishdan avval holatni tekshiring.'
          : 'Tekshirib bo‘lmadi. Internet aloqasini tekshiring.',
      });
      refresh();
    } finally {
      clearTimeout(timeout);
      lock.current = false;
      running.current = false;
      setBusy('');
    }
  }
  return (
    <form
      className="stack invitation"
      onSubmit={(e) => {
        e.preventDefault();
        if (!done) operate(true);
      }}
    >
      <Person profiles={db.profiles} id={id} size={50} />
      <label className="field">
        Sherikning Elektron pochta
        <input
          data-focus
          required
          type="email"
          maxLength={254}
          autoComplete="off"
          inputMode="email"
          value={email}
          disabled={!!busy}
          onChange={(e) => {
            edit(e.target.value);
            show(null);
            copy(false);
          }}
          placeholder="ism@example.com"
        />
      </label>
      {duplicate && <p role="alert">Bu email boshqa profilga biriktirilgan.</p>}
      {p.email && p.email !== address && !result?.saved && (
        <p className="muted warning">
          Manzil almashtirilsa, eski hisob bu profilga kira olmaydi va profilning PIN-kodi o‘chadi.
        </p>
      )}
      {!done && (
        <p className="muted">
          Sherik shu email orqali Ulushga kirib, umumiy xarajatlar va arxivni ko‘ra oladi. Unga admin
          huquqi berilmaydi.
        </p>
      )}
      {result && (
        <div role="status" className={'report ' + (done ? 'accepted' : '')}>
          <strong>{inviteLabels[result.state]}</strong>
          <p>
            {result.message ||
              (result.state === 'pending'
                ? 'Sherik taklifni qabul qilib, shu email bilan kirishi kerak.'
                : result.state === 'active'
                  ? 'Sherik sayt havolasi orqali o‘z profiliga kirishi mumkin.'
                  : 'Taklif yuborish uchun quyidagi tugmani bosing.')}
          </p>
          {result.saved && !done && <p>Email profilga saqlandi.</p>}
          {result.connect && (
            <a className="btn secondary mt-3" href={result.connect} target="_top">
              ChatGPT orqali ulash
            </a>
          )}
          {wait > 0 && <p>{wait} soniya kuting.</p>}
        </div>
      )}
      {done ? (
        <>
          <button
            type="button"
            className="btn secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + '/');
                copy(true);
              } catch {
                copy('manual');
              }
            }}
          >
            <Copy />
            {copied === true ? 'Havola nusxalandi' : 'Sayt havolasini nusxalash'}
          </button>
          {copied === 'manual' && (
            <input readOnly onFocus={(e) => e.target.select()} value={location.origin + '/'} />
          )}
          <button type="button" className="btn primary" onClick={close}>
            Tayyor
          </button>
        </>
      ) : (
        <button className="btn primary" disabled={!!busy || !valid || duplicate || wait > 0}>
          <MailPlus />
          {busy === 'send' ? 'Yuborilmoqda…' : 'Taklif yuborish'}
        </button>
      )}
      {!done && address !== p.email && (
        <button
          className="link"
          type="button"
          disabled={!!busy || !valid || duplicate}
          onClick={() => saveOnly(address)}
        >
          Faqat emailni saqlash
        </button>
      )}
      {p.email && address === p.email && (
        <button
          className="link"
          type="button"
          disabled={!!busy || wait > 0}
          onClick={() => operate(false)}
        >
          <RefreshCw />
          {busy === 'read' ? 'Tekshirilmoqda…' : 'Holatni tekshirish'}
        </button>
      )}
    </form>
  );
}
function Manage({ db, user, open, backup, restore, legacy, states }) {
  const admin = user === 0;
  return (
    <main className="wrap slim">
      <h1>{admin ? 'Admin paneli' : 'Sozlamalar'}</h1>
      {legacy}
      <InstallCard open={open} />
      <button className="btn secondary mt-4 w-full" onClick={() => open({ type: 'telegram' })}>
        Telegram bilan bog‘lash
      </button>
      <section className="card">
        <div className="between managehead">
          <h2>
            <Users />
            Sheriklar <span className="count">{active(db).length}</span>
          </h2>
          {admin && (
            <button className="btn primary" onClick={() => open({ type: 'member' })}>
              <UserPlus />
              Sherik qo‘shish
            </button>
          )}
        </div>
        {active(db).map((id) => {
          const p = db.profiles[id],
            edit = admin || user === id,
            invitation = admin ? states?.[p.uid] : null,
            state = invitation && invitation.email === p.email ? invitation.state : null;
          return (
            <div className="line between memberline" key={id}>
              <div className="flex items-center gap-3 min-w-0">
                <Face id={id} p={p} size={46} />
                <div className="min-w-0">
                  <div className="membername">
                    <strong>{p.name}</strong>
                    {user === id && <span> (siz)</span>}
                    {!id && (
                      <span className="role">
                        <Crown size={14} />
                        Admin
                      </span>
                    )}
                  </div>
                  {admin ? (
                    <p className={'email ' + (!p.email ? 'missing' : '')}>
                      {p.email || 'Email biriktirilmagan'}
                    </p>
                  ) : (
                    user === id && (
                      <p className="email">{p.pin ? 'PIN o‘rnatilgan' : 'PIN o‘rnatilmagan'}</p>
                    )
                  )}
                </div>
              </div>
              {admin && id !== 0 && (
                <button
                  className={'invitebtn ' + (state === 'pending' || state === 'active' ? 'done' : '')}
                  aria-label={p.name + ' · Taklif qilish'}
                  onClick={() => open({ type: 'invite', id })}
                >
                  {state === 'active' ? <CheckCircle2 /> : <MailPlus />}
                  {state === 'active' ? 'Ulangan' : state === 'pending' ? 'Kutilmoqda' : 'Taklif qilish'}
                </button>
              )}
              {edit && (
                <div className="flex tools">
                  <button
                    className="icon"
                    aria-label={p.name + ' profilini tahrirlash'}
                    onClick={() => open({ type: 'profile', id })}
                  >
                    <Pencil size={17} />
                  </button>
                  {id !== 0 && admin && (
                    <button
                      className="icon delete"
                      aria-label={p.name + 'ni chiqarish'}
                      onClick={() => open({ type: 'remove', id })}
                    >
                      <UserMinus size={18} />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {admin && (
          <p className="muted note">
            Sherik yonidagi «Taklif qilish» tugmasini bosib, uning Elektron pochtani kiriting. Sayt yopiq
            qoladi.
          </p>
        )}
      </section>
      <section className="card">
        <div className="between managehead">
          <h2>
            <ShoppingBag />
            Doimiy mahsulotlar
          </h2>
          {admin && (
            <button className="link" onClick={() => open({ type: 'catalog' })}>
              <Pencil />
              Tahrirlash
            </button>
          )}
        </div>
        <div className="chips">
          {db.products.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <p className="muted mt-3">
          Xarajat qo‘shayotganda mahsulotni bir bosish bilan tanlang. Chekda har bir mahsulot alohida
          qatorga tushadi.
        </p>
      </section>
      {admin && (
        <section className="card">
          <h2>
            <ShieldCheck />
            Zaxira nusxa
          </h2>
          <p className="muted">
            Nusxada xarajatlar, arxiv, profillar va mahsulotlar saqlanadi. PIN-kod va kirish huquqlari
            o‘zgarmaydi.
          </p>
          <div className="actions mt-5">
            <button className="btn secondary" onClick={backup}>
              <FileDown />
              JSON yuklab olish
            </button>
            <button className="btn secondary" onClick={restore}>
              <FileUp />
              Fayldan tiklash
            </button>
          </div>
        </section>
      )}
      <a className="btn secondary mt-5" href="/signout-with-chatgpt?return_to=/" target="_top">
        <LogOut />
        Hisobdan chiqish
      </a>
    </main>
  );
}
function Catalog({ initial, save }) {
  const [products, set] = useState(initial),
    [name, change] = useState(''),
    [index, edit] = useState(-1),
    [error, err] = useState('');
  function apply(e) {
    e.preventDefault();
    const s = name.trim();
    if (!s || products.some((x, i) => i !== index && x.toLowerCase() === s.toLowerCase()))
      return err('Boshqa mahsulot nomini kiriting.');
    set(index === -1 ? [...products, s] : products.map((x, i) => (i === index ? s : x)));
    edit(-1);
    change('');
    err('');
  }
  return (
    <div className="stack">
      <form className="flex gap-2" onSubmit={apply}>
        <input
          data-focus
          aria-label="Mahsulot nomi"
          value={name}
          onChange={(e) => change(e.target.value)}
          maxLength={72}
          placeholder="Mahsulot nomi"
        />
        <button className="btn secondary">{index === -1 ? 'Qo‘shish' : 'Yangilash'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div>
        {products.map((x, i) => (
          <div key={i} className="between line catalogrow">
            <b>{x}</b>
            <div className="flex">
              <button
                className="icon"
                aria-label={x + 'ni tahrirlash'}
                onClick={() => {
                  change(x);
                  edit(i);
                }}
              >
                <Pencil size={17} />
              </button>
              <button
                className="icon delete"
                aria-label={x + 'ni olib tashlash'}
                onClick={() => {
                  set(products.filter((_, k) => i !== k));
                  edit(-1);
                  change('');
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {name.trim() && (
        <p className="muted">Saqlashdan oldin nomni ro‘yxatga kiriting yoki maydonni bo‘shating.</p>
      )}
      <button className="btn primary" disabled={!!name.trim()} onClick={() => save({ products })}>
        Ro‘yxatni saqlash
      </button>
    </div>
  );
}
function NewMember({ save }) {
  const [name, setName] = useState(''),
    [email, setEmail] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        save({ name, email });
      }}
    >
      <label className="field">
        Ism va familiya
        <input
          data-focus
          required
          maxLength={28}
          placeholder="Sherik ismi"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="field">
        Elektron pochta (ixtiyoriy)
        <input
          type="email"
          placeholder="ism@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <p className="muted">
        Sherik keyingi xarajatlarga qo‘shiladi. Taklifni keyingi oynada yoki istalgan payt admin
        panelidan yuboring.
      </p>
      <button className="btn primary">
        <UserPlus />
        Sherik qo‘shish
      </button>
    </form>
  );
}
const labels = {
  install: ['Ulushni o‘rnatish', ''],
  invite: ['Sherikni taklif qilish', ''],
  profile: ['Profilni tahrirlash', 'Profil saqlandi'],
  member: ['Sherik qo‘shish', 'Sherik qo‘shildi'],
  catalog: ['Doimiy mahsulotlar', 'Mahsulotlar saqlandi'],
  remove: ['Sherikni chiqarasizmi?', 'Sherik guruhdan chiqarildi'],
  add: ['Xarajat qo‘shish', 'Xarajat qo‘shildi'],
  edit: ['Xarajatni tahrirlash', 'Xarajat yangilandi'],
  delete: ['Xarajat o‘chirilsinmi?', 'Xarajat o‘chirildi'],
  telegram: ['Telegram bilan bog‘lash', ''],
  tgUnlink: ['Telegram', 'Bog‘lanish yoki kod bekor qilindi'],
  finish: ['Haftani yakunlash', 'Hafta arxivga saqlandi'],
  restore: ['Zaxiradan tiklash', 'Ma’lumotlar tiklandi'],
};
function Gate({ message, locked, submit, busy }) {
  const [pin, set] = useState('');
  return (
    <div className="app landing">
      <header>
        <div className="bar">
          <Brand />
        </div>
      </header>
      <main className="welcome gate">
        <House />
        <h1>{locked ? 'Profilga kirish' : message ? 'Guruhga kirish' : 'Hisob yuklanmoqda…'}</h1>
        {locked && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              submit({ op: 'unlock', pin });
              set('');
            }}
          >
            <PinInput label="4 xonali PIN-kodni kiriting" value={pin} set={set} focus />
            <button disabled={busy || pin.length !== 4} className="btn primary">
              Kirish
            </button>
          </form>
        )}
        {message && <p className="my-4">{message}</p>}
        {!locked && message && (
          <button className="btn primary" onClick={() => location.reload()}>
            <RefreshCw />
            Qayta urinish
          </button>
        )}
        {(message || locked) && (
          <a href="/signout-with-chatgpt?return_to=/" target="_top" className="link mt-5">
            Boshqa hisob bilan kirish
          </a>
        )}
      </main>
    </div>
  );
}
function legacyFile() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (
      data?.version === 1 &&
      (data.expenses.length || data.archive.length) &&
      localStorage.getItem('ulush.old.done') !== '1'
    )
      return data;
  } catch {}
  return null;
}
function App() {
  const [states, setStates] = useState({}),
    inviteLock = useRef(false);
  const [view, setView] = useState(null),
    [page, setPage] = useState(() =>
      new URLSearchParams(location.search).get('admin') === '1' ? 'settings' : 'home',
    ),
    [week, show] = useState(null),
    [modal, setModal] = useState(null);
  const [error, err] = useState(''),
    [network, offline] = useState(false),
    [busy, wait] = useState(false),
    [notice, tell] = useState(''),
    [legacy, old] = useState(legacyFile);
  const latest = useRef(null),
    saving = useRef(false),
    poll = useRef(false),
    timer = useRef(),
    upload = useRef(),
    unlock = useRef(''),
    epoch = useRef(0);
  function toast(s) {
    tell(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(''), 3500);
  }
  function close() {
    setModal(null);
    err('');
  }
  function go(to) {
    setPage(to);
    show(null);
    close();
    window.scrollTo(0, 0);
  }
  function open(data) {
    err('');
    tell('');
    setModal({ ...data, rev: view.rev, start: view.db.start });
  }
  function hideLegacy() {
    old(null);
    try {
      localStorage.setItem('ulush.old.done', '1');
    } catch {}
  }
  async function sync(action) {
    const write = !!action;
    if (saving.current || (!write && (poll.current || document.hidden))) return;
    if (write) {
      saving.current = true;
      wait(true);
      err('');
      epoch.current++;
    } else poll.current = true;
    const seq = epoch.current;
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(
        '/api/house' +
          (write ? '' : '?rev=' + (latest.current?.rev || 0) + '&me=' + (latest.current?.me ?? '')),
        {
          method: write ? 'POST' : 'GET',
          cache: 'no-store',
          signal: controller.signal,
          redirect: 'error',
          headers: {
            'X-Ulush': '1',
            'X-Unlock': unlock.current,
            ...(write ? { 'Content-Type': 'application/json' } : {}),
          },
          body: write ? JSON.stringify(action) : undefined,
        },
      );
      const next = await res.json();
      if (seq !== epoch.current) return;
      offline(false);
      if (res.status === 401 || (res.status === 403 && !write)) {
        latest.current = null;
        setView(null);
        setModal(null);
        err(next.error);
        return;
      }
      if (!res.ok) {
        if (action?.op === 'payment') toast(next.error || 'Belgi saqlanmadi.');
        if (!write) offline(true);
        if (write || !latest.current) err(next.error || 'Amal bajarilmadi.');
        if (res.status === 409) {
          setModal(null);
          toast(next.error);
          latest.current = null;
        }
        return;
      }
      if (next.same) return;
      if (next.locked) {
        unlock.current = '';
        latest.current = null;
        setView(next);
        setModal(null);
        if (write) err('Profilni qayta oching.');
        return;
      }
      if (next.unlock !== undefined) unlock.current = next.unlock;
      if (latest.current?.rev > next.rev) return;
      if (
        !write &&
        latest.current &&
        (latest.current.db.start !== next.db.start || latest.current.me !== next.me)
      ) {
        setModal(null);
        show(null);
        toast('Hisob yangilandi. Joriy haftani tekshiring.');
      }
      if (!latest.current) err('');
      latest.current = next;
      setView(next);
      if (write) {
        close();
        if (action.op === 'tgCode') {
          setModal({ type: 'telegram', code: next.telegram.code, expires: next.telegram.expires });
          return;
        }
        if (action.op === 'payment') {
          toast(action.paid ? 'To‘landi deb belgilandi' : 'To‘lov belgisi bekor qilindi');
          return;
        }
        if (action.op === 'finish' && action.notify && action.notify !== 'none') {
          go('home');
          toast('Hafta yopildi. Hisobot navbatga qo‘shildi.');
          return;
        }
        if (action.op === 'finish' || action.op === 'restore') go('home');
        if (action.op === 'restore') hideLegacy();
        if (action.op === 'member' && next.me === 0 && action.email?.trim()) {
          setModal({ type: 'invite', id: next.db.profiles.length - 1 });
          return;
        }
        if (action.op !== 'unlock')
          toast(labels[action.op === 'products' ? 'catalog' : action.op]?.[1] || 'Saqlandi');
      }
    } catch {
      if (seq !== epoch.current) return;
      offline(true);
      if (action?.op === 'payment') toast('Saqlash tasdiqlanmadi. Aloqani tekshiring.');
      if (write || !latest.current)
        err(
          write
            ? 'Saqlash tasdiqlanmadi. Internetni tekshiring va qayta urinib ko‘ring.'
            : 'Ulanib bo‘lmadi. Internetni tekshiring yoki hisobga qayta kiring.',
        );
    } finally {
      clearTimeout(timeout);
      if (write) {
        saving.current = false;
        wait(false);
        if (!latest.current && action.op !== 'unlock') sync();
      } else poll.current = false;
    }
  }
  useEffect(() => {
    const refresh = () => sync();
    refresh();
    const t = setInterval(refresh, 4000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const signedIn = !!view?.db;
  useEffect(() => {
    if (!signedIn) return;
    const here = new URL(location.href);
    if (here.searchParams.get('install') !== '1') return;
    setModal({ type: 'install' });
    here.searchParams.delete('install');
    history.replaceState(history.state, '', here);
  }, [signedIn]);
  const [connection, setConnection] = useState('Telegram tekshirilmoqda…');
  useEffect(() => {
    if (!signedIn || !view?.telegram?.ready) return;
    let live = true,
      running = false;
    async function refreshBot() {
      if (running || document.hidden) return;
      running = true;
      try {
        const res = await fetch('/api/house', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Ulush': '1', 'X-Unlock': unlock.current },
          body: JSON.stringify({ op: 'tgRefresh' }),
          redirect: 'error',
          signal: AbortSignal.timeout(30000),
        });
        const data = await res.json();
        if (live && data.status)
          setConnection((old) =>
            data.status.startsWith('Boshqa') && old.endsWith('faol') ? old : data.status,
          );
      } catch {
        if (live) setConnection('Telegramga ulanib bo‘lmadi');
      } finally {
        running = false;
      }
    }
    refreshBot();
    const timer = setInterval(refreshBot, 5000);
    document.addEventListener('visibilitychange', refreshBot);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshBot);
    };
  }, [signedIn, view?.telegram?.ready]);
  if (!view?.db) return <Gate message={error} locked={view?.locked} submit={sync} busy={busy} />;
  const { db, me: user } = view,
    admin = user === 0,
    type = modal?.type;
  const current = db.archive.find((x) => x.end === week);
  const backup = () =>
    download(JSON.stringify({ ...db, profiles: db.profiles.map(({ email, pin, ...p }) => p) }));
  async function importFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 15500000) throw Error();
      const data = JSON.parse(await file.text());
      if (
        ![1, 2].includes(data.version) ||
        !Array.isArray(data.expenses) ||
        !Array.isArray(data.archive) ||
        !Array.isArray(data.profiles)
      )
        throw Error();
      open({ type: 'restore', data });
    } catch {
      toast('Ulush ilovasidan olingan JSON faylini tanlang.');
    }
  }
  function submit(values = {}) {
    const prev = modal.expense;
    sync({
      op: type === 'catalog' ? 'products' : type,
      rev: modal.rev,
      start: modal.start,
      id: prev?.id ?? modal.id,
      stamp: prev?.stamp || prev?.time,
      ...values,
    });
  }
  const migration =
    admin && legacy ? (
      <div className="migration">
        <div>
          <strong>Avvalgi hisob topildi</strong>
          <p className="muted">
            Bu brauzerda {legacy.expenses.length} ta xarajat va {legacy.archive.length} ta yopilgan hafta
            bor.
          </p>
        </div>
        <div className="flex gap-3">
          <button className="link" onClick={() => open({ type: 'restore', data: legacy })}>
            Ko‘chirish
          </button>
          <button className="icon" aria-label="Yashirish" onClick={hideLegacy}>
            <X />
          </button>
        </div>
      </div>
    ) : null;
  return (
    <div className="app">
      <header>
        <div className="bar between">
          <button aria-label="Ulush bosh sahifasi" onClick={() => go('home')}>
            <Brand />
          </button>
          <nav>
            {[
              ['home', 'Asosiy', Home],
              ['archive', 'Arxiv', Archive],
              ['settings', admin ? 'Admin paneli' : 'Sozlamalar', admin ? Crown : Settings],
            ].map(([to, label, Icon]) => (
              <button key={to} onClick={() => go(to)} aria-current={to === page ? 'page' : undefined}>
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="account">
            <button
              className="who"
              title="Mening profilim"
              onClick={() => open({ type: 'profile', id: user })}
            >
              <Person profiles={db.profiles} id={user} />
              {admin && <Crown size={16} />}
            </button>
            <a
              className="icon"
              title="Hisobdan chiqish"
              aria-label="Hisobdan chiqish"
              href="/signout-with-chatgpt?return_to=/"
              target="_top"
            >
              <LogOut />
            </a>
          </div>
        </div>
      </header>
      {network && (
        <div className="offline">
          Aloqa uzildi. Ma’lumotlar eskirgan bo‘lishi mumkin. Qayta ulanmoqda…
        </div>
      )}
      <input type="file" hidden accept=".json,application/json" ref={upload} onChange={importFile} />
      {page === 'settings' ? (
        <Manage
          db={db}
          user={user}
          open={open}
          backup={backup}
          restore={() => upload.current.click()}
          legacy={migration}
          states={states}
        />
      ) : page === 'archive' && !current ? (
        <History
          archive={db.archive}
          show={(i) => {
            show(db.archive[i].end);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Dashboard
          pay={(t) => sync({ op: 'payment', ...t, rev: view.rev, start: db.start })}
          busy={busy}
          week={current || db}
          archived={!!current}
          open={open}
          back={() => go('archive')}
          user={user}
          network={network}
          legacy={!current && migration}
        />
      )}
      {modal && (
        <Dialog
          title={labels[type][0]}
          close={() => !busy && !inviteLock.current && close()}
          wide={type === 'edit' || type === 'add'}
        >
          <div inert={busy || undefined}>
            {type === 'install' ? (
              <InstallGuide close={close} />
            ) : type === 'invite' && admin && db.profiles[modal.id] && !db.profiles[modal.id].removed ? (
              <Invite
                db={db}
                id={modal.id}
                refresh={() => sync()}
                unlock={unlock}
                lock={inviteLock}
                close={close}
                saveOnly={(address) => {
                  const p = db.profiles[modal.id];
                  sync({
                    op: 'profile',
                    id: modal.id,
                    name: p.name,
                    photo: p.photo,
                    color: p.color,
                    email: address,
                    rev: modal.rev,
                  });
                }}
                previousState={
                  states[db.profiles[modal.id].uid]?.email === db.profiles[modal.id].email
                    ? states[db.profiles[modal.id].uid]
                    : null
                }
                onState={(state) =>
                  setStates((prev) => ({ ...prev, [db.profiles[modal.id].uid]: state }))
                }
              />
            ) : type === 'invite' ? (
              <p>Profil o‘zgardi. Oynani qayta oching.</p>
            ) : type === 'member' ? (
              <NewMember save={submit} />
            ) : type === 'catalog' ? (
              <Catalog initial={db.products} save={submit} />
            ) : type === 'profile' ? (
              <>
                <ProfileForm db={db} user={user} id={modal.id} save={submit} />
                {modal.id === user && (
                  <button
                    className="btn secondary mt-3 w-full"
                    onClick={() => open({ type: 'telegram' })}
                  >
                    Telegram · {view.telegram?.linked ? 'Ulangan' : 'Bog‘lash'}
                  </button>
                )}
              </>
            ) : type === 'telegram' ? (
              <TelegramPanel
                connection={connection}
                tg={view.telegram}
                modal={modal}
                sync={sync}
                rev={view.rev}
              />
            ) : type === 'finish' && admin ? (
              <FinishReview
                db={db}
                tg={view.telegram}
                submit={submit}
                close={close}
                changed={modal.rev !== view.rev}
              />
            ) : type === 'edit' || type === 'add' ? (
              <ExpenseForm
                db={db}
                user={user}
                expense={modal.expense}
                save={(expense) => submit({ expense, id: expense.id })}
              />
            ) : (
              <div className="stack">
                {type === 'remove' ? (
                  <>
                    <strong>{db.profiles[modal.id]?.name}</strong>
                    <p>
                      Bu sherik umumiy hisobga kira olmaydi. Avvalgi xarajatlari, ulushlari va qarzlari
                      saqlanadi.
                    </p>
                  </>
                ) : type === 'delete' ? (
                  <>
                    <strong>
                      {modal.expense.title} · {money(modal.expense.amount)}
                    </strong>
                    <p>Xarajat barcha telefonlarda o‘chadi va balanslar qayta hisoblanadi.</p>
                  </>
                ) : (
                  <>
                    <p>
                      {modal.data.expenses.length} ta xarajat va {modal.data.archive.length} ta yopilgan
                      hafta yuklanadi.
                    </p>
                    <p>
                      Hozirgi umumiy xarajatlar va arxiv barcha sheriklar uchun almashtiriladi. Kirish
                      huquqlari va PIN-kodlar o‘zgarmaydi.
                    </p>
                    {modal.data.version === 1 && (
                      <p>Eski hisobdagi sheriklar 1–4 tartibida hozirgi profillarga biriktiriladi.</p>
                    )}
                    <button className="link" onClick={backup}>
                      <FileDown />
                      Avval hozirgi nusxani olish
                    </button>
                  </>
                )}
                <div className="actions">
                  <button className="btn secondary" onClick={close}>
                    Bekor qilish
                  </button>
                  <button
                    className={'btn ' + (['remove', 'delete'].includes(type) ? 'danger' : 'primary')}
                    onClick={() => submit(type === 'restore' ? { data: modal.data } : {})}
                  >
                    {
                      {
                        remove: 'Chiqarish',
                        delete: 'O‘chirish',

                        restore: 'Tiklash',
                      }[type]
                    }
                  </button>
                </div>
              </div>
            )}
          </div>
          {(error || busy) && (
            <div className="dialognotice" role="status">
              {busy ? 'Saqlanmoqda…' : error}
            </div>
          )}
        </Dialog>
      )}
      {!modal && notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
export { App, ExpenseForm, Expenses, Dashboard, History, Dialog, Catalog, ProfileForm, FinishReview, Face, resize, clock, date, money, period, download };
