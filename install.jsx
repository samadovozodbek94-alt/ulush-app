import { useState, useSyncExternalStore } from 'react';
import { X, Download, ChevronRight, Share, EllipsisVertical, CheckCircle2 } from 'lucide-react';
const standalone = window.matchMedia('(display-mode: standalone)');
const ios =
  /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
  (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const android = /Android/i.test(navigator.userAgent);
let installed = false,
  promptEvent = null;
const listeners = new Set();
function update() {
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function state() {
  if (installed || navigator.standalone || standalone.matches) return 'installed';
  return promptEvent ? 'ready' : 'manual';
}
standalone.addEventListener?.('change', update);
window.addEventListener('beforeinstallprompt', (event) => {
  if (!android) return;
  event.preventDefault();
  promptEvent = event;
  update();
});
window.addEventListener('appinstalled', () => {
  installed = true;
  promptEvent = null;
  update();
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
    /* Browser menu instructions work without worker support. */
  });
}
const key = 'ulush.install.hidden';
export function InstallCard({ open, dismissible = false }) {
  const mode = useSyncExternalStore(subscribe, state, state);
  const [hidden, hide] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  if (mode === 'installed' || (dismissible && hidden)) return null;
  return (
    <div className="installCard">
      <button className="installOpen" onClick={() => open({ type: 'install' })}>
        <img width="40" height="40" src="/ulush-192.png" alt="" />
        <span>
          <strong>Ulushni telefonga o‘rnatish</strong>
          <small>
            {ios || android ? 'Bosh ekrandan bir bosishda oching' : 'QR-kod va o‘rnatish yo‘riqnomasi'}
          </small>
        </span>
        <ChevronRight size={20} />
      </button>
      {dismissible && (
        <button
          aria-label="O‘rnatish tavsiyasini yashirish"
          className="icon"
          onClick={() => {
            hide(true);
            try {
              localStorage.setItem(key, '1');
            } catch {}
          }}
        >
          <X />
        </button>
      )}
    </div>
  );
}
export function InstallGuide({ close }) {
  const mode = useSyncExternalStore(subscribe, state, state);
  const [apple, setApple] = useState(ios);
  const [hint, setHint] = useState('');
  async function install() {
    const event = promptEvent;
    if (!event) return;
    promptEvent = null;
    update();
    try {
      await event.prompt();
      const result = await event.userChoice;
      if (result.outcome === 'accepted') setHint('So‘rov qabul qilindi. Bosh ekranni tekshiring.');
      else setHint('Keyinroq brauzer menyusidan o‘rnatishingiz mumkin.');
    } catch {
      setHint('Brauzer menyusi orqali quyidagi amallarni bajaring.');
    }
  }
  if (mode === 'installed')
    return (
      <div className="stack text-center">
        <CheckCircle2 className="mx-auto text-green-600" size={42} />
        <strong>Ulush o‘rnatilgan</strong>
        <button className="btn primary" onClick={close}>
          Tushunarli
        </button>
      </div>
    );
  return (
    <div className="installGuide stack">
      {!ios && !android && (
        <div className="qrBlock">
          <img alt="Ulushni telefonda ochish uchun QR-kod" src={INSTALL_QR} width="184" height="184" />
          <p>Kamerani QR-kodga qarating va havolani telefon brauzerida oching.</p>
        </div>
      )}
      <div className="toggle" role="group" aria-label="Telefon turi">
        <button aria-pressed={!apple} onClick={() => setApple(false)}>
          Android
        </button>
        <button aria-pressed={apple} onClick={() => setApple(true)}>
          iPhone
        </button>
      </div>
      {!apple && mode === 'ready' && (
        <button className="btn primary" onClick={install}>
          <Download />
          Ulushni o‘rnatish
        </button>
      )}
      {hint && (
        <p role="status" className="muted">
          {hint}
        </p>
      )}
      {apple ? (
        <ol key="ios">
          <li>
            <span>
              Havolani <b>Safari</b> brauzerida oching.
            </span>
          </li>
          <li>
            <span>
              <Share aria-hidden="true" /> <b>Ulashish</b> menyusini oching. Tugma ko‘rinmasa, avval{' '}
              <b>•••</b> ni bosing.
            </span>
          </li>
          <li>
            <span>
              <b>Bosh ekranga qo‘shish</b> (Add to Home Screen) bandini tanlang.
            </span>
          </li>
          <li>
            <span>
              <b>Open as Web App</b> chiqsa, uni yoqing va <b>Qo‘shish</b> (Add) tugmasini bosing.
            </span>
          </li>
        </ol>
      ) : (
        <ol key="android">
          <li>
            <span>
              Havolani <b>Chrome</b> brauzerida oching.
            </span>
          </li>
          <li>
            <span>
              Yuqoridagi <EllipsisVertical aria-hidden="true" /> menyudan <b>Bosh ekranga qo‘shish</b>{' '}
              (Add to Home screen) bandini tanlang.
            </span>
          </li>
          <li>
            <span>
              <b>O‘rnatish</b> (Install) yoki <b>Yorliq yaratish</b> (Create shortcut) tugmasini bosib
              tasdiqlang.
            </span>
          </li>
        </ol>
      )}
      <p className="muted">
        Ulushni ochganda internet kerak bo‘ladi. Kirish so‘ralsa, shaxsiy kirish kalitingizdan foydalaning.
      </p>
    </div>
  );
}
