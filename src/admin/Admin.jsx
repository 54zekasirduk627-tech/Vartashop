import React, { useState } from 'react';
import { Package, ClipboardList, Users, BarChart3, Settings, Lock, LogOut, Plus, Trash2, RotateCcw, Upload } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Field, Modal, inputCls } from '../components/ui.jsx';
import { ProductsTab } from './ProductsTab.jsx';
import { OrdersTab } from './OrdersTab.jsx';
import { CustomersTab } from './CustomersTab.jsx';
import { AnalyticsTab } from './AnalyticsTab.jsx';
import { device } from '../lib/db.js';
import { fileToDataUrl, DEFAULT_MARKUP, priceByRule, money, DEFAULT_CHECKS } from '../lib/utils.js';
import { DEFAULT_LOGO } from '../components/Header.jsx';

const TABS = [
  { id: 'products', label: 'Товари', icon: Package },
  { id: 'orders', label: 'Замовлення', icon: ClipboardList },
  { id: 'crm', label: 'Покупці', icon: Users },
  { id: 'stats', label: 'Аналітика', icon: BarChart3 },
];

export function Admin() {
  const { settings, orders, toast } = useStore();
  const [authed, setAuthed] = useState(() => device.get('admin', false));
  const [pin, setPin] = useState('');
  const [tab, setTab] = useState(() => device.get('adminTab', 'orders'));
  const [showSettings, setShowSettings] = useState(false);
  const newCount = orders.filter((o) => o.status === 'new').length;

  if (!authed)
    return (
      <div className="mx-auto max-w-sm px-4 pb-28 pt-10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pin === settings.adminPin) { setAuthed(true); device.set('admin', true); }
            else toast('Невірний PIN', 'err');
          }}
          className="rounded-3xl bg-white p-6 ring-1 ring-line"
        >
          <div className="hero-grad mb-4 grid h-14 w-14 place-items-center rounded-2xl text-white"><Lock size={24} /></div>
          <h1 className="text-2xl font-extrabold">Адмін-панель</h1>
          <p className="mt-1 text-sm text-ink-soft">Доступ лише для власника магазину.</p>
          <input id="admin-pin" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="PIN-код" className={inputCls + ' mt-4 text-center text-xl tracking-[.4em]'} aria-label="PIN-код" />
          <Btn type="submit" className="mt-3 w-full">Увійти</Btn>
          <p className="mt-3 text-center text-xs text-ink-soft">Демо PIN: <b>1234</b> · у продакшені — Supabase Auth з роллю admin</p>
        </form>
      </div>
    );

  const pick = (id) => { setTab(id); device.set('adminTab', id); };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-extrabold">Кабінет дропшипера</h1>
        <Btn variant="ghost" onClick={() => setShowSettings(true)}><Settings size={17} /> Налаштування</Btn>
        <Btn variant="ghost" onClick={() => { setAuthed(false); device.set('admin', false); }}><LogOut size={17} /> Вийти</Btn>
      </div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto px-4">
        <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-line">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => pick(t.id)}
              className={`relative flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${tab === t.id ? 'bg-brand-700 text-white' : 'hover:bg-brand-50'}`}>
              <t.icon size={18} /> {t.label}
              {t.id === 'orders' && newCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[11px] font-bold text-white">{newCount}</span>}
            </button>
          ))}
        </div>
      </div>
      {tab === 'products' && <ProductsTab />}
      {tab === 'orders' && <OrdersTab />}
      {tab === 'crm' && <CustomersTab />}
      {tab === 'stats' && <AnalyticsTab />}
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}

function SettingsModal({ open, onClose }) {
  const { settings, updateSettings, resetDemo, confirm, toast, products, repriceAll } = useStore();
  const mk = { ...DEFAULT_MARKUP, ...(settings.markup || {}) };
  const setMk = (k) => (e) => updateSettings({ markup: { ...mk, [k]: Math.max(0, +e.target.value || 0) } });
  const { catalog } = useStore();
  const ck = { ...DEFAULT_CHECKS, ...(settings.checks || {}) };
  const setCk = (k, v) => updateSettings({ checks: { ...ck, [k]: v } });
  const brandCount = catalog?.products.filter((p) => p.brand).length || 0;
  const supplierCount = products.filter((p) => p.fromCatalog).length;
  const manualCount = products.filter((p) => p.fromCatalog && p.manualPrice).length;
  const example = (drop, extra = {}) => priceByRule({ dropPrice: drop, ...extra }, mk).price;
  const [newCode, setNewCode] = useState('');
  const [newPct, setNewPct] = useState(10);
  const num = (k) => (e) => updateSettings({ [k]: Math.max(0, +e.target.value || 0) });
  const setCode = (i, p) => updateSettings({ promoCodes: settings.promoCodes.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  return (
    <Modal open={open} onClose={onClose} title="Налаштування магазину">
      <div className="space-y-5 p-5">
        <section className="space-y-3">
          <h3 className="font-bold">Бренд</h3>
          <div className="flex items-center gap-3 rounded-2xl bg-paper p-3">
            <img src={settings.logo || DEFAULT_LOGO} alt="Логотип" className="h-12 w-auto max-w-40 rounded-xl object-contain" />
            <label className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold ring-1 ring-line hover:bg-brand-50">
              <Upload size={17} /> Замінити логотип
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { updateSettings({ logo: await fileToDataUrl(f, 400, 'image/png') }); toast('Логотип оновлено'); }
                catch { toast('Не вдалося прочитати файл', 'err'); }
                e.target.value = '';
              }} />
            </label>
            {settings.logo && <button type="button" aria-label="Повернути фірмовий логотип" onClick={() => updateSettings({ logo: '' })} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-black/5"><Trash2 size={16} /></button>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Назва магазину"><input id="st-name" value={settings.shopName} onChange={(e) => updateSettings({ shopName: e.target.value })} className={inputCls} /></Field>
            <Field label="Підпис під назвою"><input id="st-slogan" value={settings.shopSlogan || ''} onChange={(e) => updateSettings({ shopSlogan: e.target.value })} className={inputCls} /></Field>
          </div>
        </section>
        <section className="space-y-3">
          <h3 className="font-bold">Націнка на товари постачальника</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Дешевий товар: закупка до, грн"><input id="mk-cb" type="number" value={mk.cheapBelow} onChange={setMk('cheapBelow')} className={inputCls} /></Field>
            <Field label="Дорогий товар: закупка від, грн"><input id="mk-ef" type="number" value={mk.expensiveFrom} onChange={setMk('expensiveFrom')} className={inputCls} /></Field>
            <Field label="Дешевий: націнка, %"><input id="mk-cp" type="number" value={mk.cheapPct} onChange={setMk('cheapPct')} className={inputCls} /></Field>
            <Field label="Дешевий: мінімум, грн"><input id="mk-ca" type="number" value={mk.cheapAdd} onChange={setMk('cheapAdd')} className={inputCls} /></Field>
            <Field label="Середній: націнка, %"><input id="mk-mp" type="number" value={mk.midPct} onChange={setMk('midPct')} className={inputCls} /></Field>
            <Field label="Середній: мінімум, грн"><input id="mk-ma" type="number" value={mk.midAdd} onChange={setMk('midAdd')} className={inputCls} /></Field>
            <Field label="Дорогий: націнка, %"><input id="mk-ep" type="number" value={mk.expensivePct} onChange={setMk('expensivePct')} className={inputCls} /></Field>
            <Field label="Дорогий у попиті: %"><input id="mk-dp" type="number" value={mk.demandPct} onChange={setMk('demandPct')} className={inputCls} /></Field>
            <Field label="Дорогий у попиті: мін., грн" className="col-span-2"><input id="mk-da" type="number" value={mk.demandAdd} onChange={setMk('demandAdd')} className={inputCls} /></Field>
          </div>
          <p className="rounded-xl bg-paper p-3 text-xs leading-relaxed text-ink-soft">
            Ціни всіх товарів BuyMe рахуються автоматично за цим правилом, також для нових товарів після кожної синхронізації.
            Націнка — більше з двох: відсоток або мінімум у гривнях. «У попиті» — залишилось мало, хіт або розкуплено половину розмірів.
            Приклади: закупка 300 → {money(example(300))};
            {' '}900 → {money(example(900))}; 2000 → {money(example(2000))}, у попиті → {money(example(2000, { stock: 'low' }))}.
          </p>
          <Btn variant="ghost" className="w-full" disabled={!manualCount} onClick={async () => {
            if (await confirm(`Скинути ручні ціни у ${manualCount} товарів і рахувати їх за правилом?`, 'Скинути')) {
              repriceAll();
              toast(`Ціни ${manualCount} товарів знову за правилом`);
            }
          }}>{manualCount ? `Скинути ручні ціни · ${manualCount}` : `Усі ${supplierCount} товарів BuyMe — за правилом`}</Btn>
        </section>
        <section className="space-y-3">
          <h3 className="font-bold">Перевірка замовлень</h3>
          <p className="text-xs text-ink-soft">Кожне нове замовлення спершу має статус «Нове — перевірити». Підтвердіть його дзвінком або повідомленням, і лише потім передавайте постачальнику. Біля замовлення видно оцінку ризику.</p>
          <label className="flex items-start gap-3 rounded-2xl bg-paper p-3">
            <input id="ck-block" type="checkbox" checked={ck.blockCodForRisky} onChange={(e) => setCk('blockCodForRisky', e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" />
            <span className="text-sm"><b>Лише онлайн-оплата для ризикових номерів</b>
              <span className="block text-xs text-ink-soft">Хто вже не забирав посилку або в чорному списку — наложка на сайті не показується.</span></span>
          </label>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Велике замовлення від, грн"><input id="ck-big" type="number" value={ck.bigOrderFrom} onChange={(e) => setCk('bigOrderFrom', Math.max(0, +e.target.value || 0))} className={inputCls} /></Field>
            <Field label="Його передоплата, %"><input id="ck-pct" type="number" value={ck.bigOrderPrepayPct} onChange={(e) => setCk('bigOrderPrepayPct', Math.min(100, Math.max(0, +e.target.value || 0)))} className={inputCls} /></Field>
            <Field label="Спроб дзвінка"><input id="ck-calls" type="number" value={ck.maxCallAttempts} onChange={(e) => setCk('maxCallAttempts', Math.max(1, +e.target.value || 1))} className={inputCls} /></Field>
          </div>
          <Field label="Повідомлення для підтвердження" hint="Змінні: {name} {number} {total} {items} {delivery} {shop}">
            <textarea id="ck-confirm" rows={3} value={ck.confirmTemplate} onChange={(e) => setCk('confirmTemplate', e.target.value)} className={inputCls + ' text-sm'} />
          </Field>
          <Field label="Нагадування забрати посилку" hint="Додатково: {ttn}">
            <textarea id="ck-pickup" rows={3} value={ck.pickupTemplate} onChange={(e) => setCk('pickupTemplate', e.target.value)} className={inputCls + ' text-sm'} />
          </Field>
        </section>
        <section className="space-y-2">
          <h3 className="font-bold">Каталог</h3>
          <label className="flex items-start gap-3 rounded-2xl bg-paper p-3">
            <input id="st-brands" type="checkbox" checked={settings.hideBrands !== false} onChange={(e) => updateSettings({ hideBrands: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" />
            <span className="text-sm">
              <b>Приховувати товари з назвами відомих брендів</b> ({brandCount})
              <span className="block text-xs text-ink-soft">Nike, Louis Vuitton, Prada, Stone Island тощо. Продаж реплік без дозволу правовласника — порушення закону про торговельні марки, а Prom і платіжні системи блокують за це магазини. Вимикайте, лише якщо постачальник підтверджує оригінальність.</span>
            </span>
          </label>
        </section>
        <section className="space-y-3">
          <h3 className="font-bold">Доставка та оплата</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Безкоштовна доставка від, грн"><input id="st-free" type="number" value={settings.freeShippingFrom} onChange={num('freeShippingFrom')} className={inputCls} /></Field>
            <Field label="Вартість доставки, грн"><input id="st-dcost" type="number" value={settings.deliveryCost} onChange={num('deliveryCost')} className={inputCls} /></Field>
          </div>
          <label className="flex items-center gap-3">
            <input id="st-cod" type="checkbox" checked={settings.codEnabled} onChange={(e) => updateSettings({ codEnabled: e.target.checked })} className="h-5 w-5 accent-brand-700" />
            <span className="text-sm font-medium">Дозволити накладений платіж</span>
          </label>
          <Field label="Мінімальна передоплата для наложки, грн" hint="0 — без передоплати. Рекомендовано 150–200 грн, щоб зменшити відмови.">
            <input id="st-prepay" type="number" value={settings.codPrepay} onChange={num('codPrepay')} className={inputCls} />
          </Field>
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Промокоди</h3>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input id="st-promo" type="checkbox" checked={settings.promoEnabled} onChange={(e) => updateSettings({ promoEnabled: e.target.checked })} className="h-5 w-5 accent-brand-700" />
              Поле в кошику
            </label>
          </div>
          {settings.promoCodes.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="checkbox" aria-label={'Активний ' + c.code} checked={c.active} onChange={(e) => setCode(i, { active: e.target.checked })} className="h-5 w-5 accent-brand-700" />
              <span className="flex-1 font-mono font-bold">{c.code}</span>
              <input type="number" aria-label="Відсоток" value={c.percent} onChange={(e) => setCode(i, { percent: Math.min(90, Math.max(1, +e.target.value || 1)) })} className={inputCls + ' !w-20'} />
              <span className="text-sm">%</span>
              <button type="button" aria-label="Видалити код" onClick={() => updateSettings({ promoCodes: settings.promoCodes.filter((_, k) => k !== i) })} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-black/5"><Trash2 size={16} /></button>
            </div>
          ))}
          <div className="flex gap-2">
            <input id="st-newcode" value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} placeholder="НОВИЙКОД" className={inputCls + ' uppercase'} />
            <input id="st-newpct" type="number" value={newPct} onChange={(e) => setNewPct(+e.target.value)} className={inputCls + ' !w-20'} aria-label="Відсоток" />
            <Btn variant="soft" onClick={() => {
              if (!newCode.trim()) return;
              updateSettings({ promoCodes: [...settings.promoCodes, { code: newCode.trim(), percent: newPct || 5, active: true }] });
              setNewCode('');
            }}><Plus size={17} /></Btn>
          </div>
        </section>
        <section className="space-y-3">
          <h3 className="font-bold">Контакти та безпека</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Telegram магазину (без @)"><input id="st-tg" value={settings.telegram} onChange={(e) => updateSettings({ telegram: e.target.value.replace('@', '') })} className={inputCls} /></Field>
            <Field label="Viber (телефон)"><input id="st-viber" value={settings.viber} onChange={(e) => updateSettings({ viber: e.target.value })} className={inputCls} /></Field>
            <Field label="Telegram власника для сповіщень"><input id="st-owner" value={settings.ownerTelegramChat} onChange={(e) => updateSettings({ ownerTelegramChat: e.target.value })} className={inputCls} /></Field>
            <Field label="PIN адмінки"><input id="st-pin" value={settings.adminPin} onChange={(e) => updateSettings({ adminPin: e.target.value })} className={inputCls} /></Field>
          </div>
        </section>
        <Btn variant="ghost" className="w-full !text-sale" onClick={async () => {
          if (await confirm('Скинути всі дані до стартових тестових? Нові товари, замовлення й клієнти будуть видалені.', 'Скинути')) {
            resetDemo();
            toast('Дані скинуто до демо');
            onClose();
          }
        }}><RotateCcw size={17} /> Скинути демо-дані</Btn>
      </div>
    </Modal>
  );
}
