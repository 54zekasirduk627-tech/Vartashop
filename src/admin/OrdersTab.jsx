import React, { useMemo, useState } from 'react';
import { Search, ClipboardCopy, Send, Truck, Check, Phone, MapPin, MessageSquare, ChevronDown, Bot, ShieldAlert, ShieldCheck, AlertTriangle, PhoneCall, PhoneOff, MessageCircle, X, Bell, PackageCheck, PackageX, Ban } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Modal, inputCls } from '../components/ui.jsx';
import { ORDER_STATUSES, statusOf, money, fmtDate, prettyPhone, copyText, DELIVERY, TAG_CLS, orderRisk, RISK, DEFAULT_CHECKS, fillTemplate } from '../lib/utils.js';

// Шаблон для постачальника — Telegram/Viber
export function supplierText(o, supplier) {
  const items = o.items.filter((i) => !supplier || i.supplier === supplier);
  const goods = items.reduce((s, i) => s + i.price * i.qty, 0);
  const all = o.items.reduce((s, i) => s + i.price * i.qty, 0);
  // Частка наложки, якщо в замовленні кілька постачальників
  const share = all ? goods / all : 1;
  const cod = Math.round((o.total - (o.paidAmount || o.prepay || 0)) * share);
  const lines = [
    `🛒 Дроп-замовлення №${o.number}`,
    '',
    ...items.flatMap((i, k) => [
      `${k + 1}) Артикул: ${i.sku}`,
      `   Назва: ${i.title}`,
      `   Розмір/Колір: ${i.size || '—'} / ${i.color || '—'}`,
      `   Кількість: ${i.qty} шт.`,
    ]),
    '',
    `👤 ПІБ: ${o.customer.lastName} ${o.customer.firstName}`,
    `📞 Телефон: ${o.phone}`,
    `🏙 Місто: ${o.customer.city}`,
    `📦 ${DELIVERY[o.customer.delivery]}: ${o.customer.branch}`,
    o.payment === 'online'
      ? '💳 Оплачено ✅ — відправка БЕЗ наложки'
      : `💰 Наложка: ${cod} грн${o.prepay ? ` (передоплату ${o.prepay} грн отримано)` : ''}`,
    o.comment ? `💬 Коментар: ${o.comment}` : '',
  ];
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').trim();
}

function ownerText(o) {
  const profit = o.goodsTotal - o.dropCost;
  return [
    `🔔 Нове замовлення №${o.number}`,
    `${o.customer.lastName} ${o.customer.firstName}, ${o.phone}`,
    `${o.customer.city} · ${DELIVERY[o.customer.delivery]} ${o.customer.branch}`,
    ...o.items.map((i) => `• ${i.title} ${i.size ? `(${i.size})` : ''} ×${i.qty} — ${i.price * i.qty} грн`),
    `Сума: ${o.total} грн · ${o.payment === 'online' ? 'оплачено онлайн' : 'наложка'}`,
    `Чистий прибуток: ${profit} грн`,
    `Статус: ${statusOf(o.status).label}${o.ttn ? ` · ТТН ${o.ttn}` : ''}`,
  ].join('\n');
}

export function OrdersTab() {
  const { orders, customers } = useStore();
  const [status, setStatus] = useState('all');
  const riskyIds = useMemo(() => new Set(orders.filter((o) => ['new', 'confirmed', 'paid', 'supplier', 'shipped'].includes(o.status) && orderRisk(o, orders, customers).level === 'high').map((o) => o.id)), [orders, customers]);
  const [q, setQ] = useState('');
  const [tg, setTg] = useState(null);

  const counts = useMemo(() => {
    const m = { all: orders.length, risky: riskyIds.size };
    orders.forEach((o) => (m[o.status] = (m[o.status] || 0) + 1));
    return m;
  }, [orders, riskyIds]);

  const list = useMemo(() => {
    const s = q.replace(/\s/g, '').toLowerCase();
    return orders
      .filter((o) => status === 'all' || (status === 'risky' ? riskyIds.has(o.id) : o.status === status))
      .filter((o) => !s || (o.number + o.phone + o.ttn + o.customer.lastName + o.customer.firstName).toLowerCase().includes(s))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, status, q, riskyIds]);

  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4">
        {[{ id: 'all', label: 'Усі' }, { id: 'risky', label: '⚠ Ризикові' }, ...ORDER_STATUSES].map((s) => (
          <button key={s.id} type="button" onClick={() => setStatus(s.id)}
            className={`h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold ${status === s.id ? 'bg-ink text-white' : 'bg-white ring-1 ring-line'}`}>
            {s.label} <span className="opacity-60">{counts[s.id] || 0}</span>
          </button>
        ))}
      </div>
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input id="ao-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="№ замовлення, телефон, ТТН або прізвище" className={inputCls + ' pl-9'} />
      </div>
      <div className="space-y-3">
        {list.map((o) => <AdminOrder key={o.id} o={o} onTg={() => setTg(o)} />)}
        {!list.length && <div className="rounded-3xl bg-white p-8 text-center text-sm text-ink-soft ring-1 ring-line">Замовлень не знайдено</div>}
      </div>
      <TelegramModal o={tg} onClose={() => setTg(null)} />
    </div>
  );
}

const msgLinks = (phone) => {
  const d = phone.replace(/\D/g, '');
  return { tel: `tel:+${d}`, viber: `viber://chat?number=%2B${d}`, telegram: `https://t.me/+${d}` };
};

function RiskBadge({ risk, full }) {
  const r = RISK[risk.level];
  const Icon = risk.level === 'high' ? ShieldAlert : risk.level === 'mid' ? AlertTriangle : ShieldCheck;
  if (!full)
    return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${r.cls}`}><Icon size={12} /> {r.label}</span>;
  return (
    <div className={`rounded-2xl p-3 ring-1 ${r.cls}`}>
      <div className="flex items-center gap-2 text-sm font-bold"><Icon size={16} /> {r.label}</div>
      <ul className="mt-1 space-y-0.5 text-xs">
        {risk.reasons.map((x) => <li key={x.text}>• {x.text}</li>)}
        {risk.good.map((x) => <li key={x.text} className="opacity-70">✓ {x.text}</li>)}
      </ul>
    </div>
  );
}

function AdminOrder({ o, onTg }) {
  const { updateOrder, toast, customerStats, orders, customers, settings, confirm, upsertCustomer } = useStore();
  const [open, setOpen] = useState(o.status === 'new');
  const [ttn, setTtn] = useState(o.ttn);
  const st = statusOf(o.status);
  const profit = o.goodsTotal - o.dropCost;
  const suppliers = [...new Set(o.items.map((i) => i.supplier))];
  const tag = customerStats[o.phone]?.tag;
  const risk = useMemo(() => orderRisk(o, orders, customers), [o, orders, customers]);
  const checks = { ...DEFAULT_CHECKS, ...(settings.checks || {}) };
  const links = msgLinks(o.phone);
  const attempts = o.callAttempts || [];
  const customer = customers.find((c) => c.phone === o.phone);

  const copy = async (text, ok) => toast((await copyText(text)) ? ok : 'Не вдалося скопіювати', 'info');
  const log = (entry) => updateOrder(o.id, { history: [...(o.history || []), { at: Date.now(), ...entry }] });

  const copySupplier = async (sup) => {
    if (o.status === 'new' && !(await confirm('Клієнт ще не підтвердив замовлення. Передавати постачальнику до підтвердження ризиковано — можна отримати відмову. Все одно передати?', 'Передати'))) return;
    const ok = await copyText(supplierText(o, suppliers.length > 1 ? sup : null));
    if (ok) {
      toast(`Скопійовано для «${sup}» — вставте в Telegram/Viber`);
      if (['new', 'confirmed', 'paid'].includes(o.status)) updateOrder(o.id, { status: 'supplier' });
    } else toast('Не вдалося скопіювати', 'err');
  };
  const saveTtn = () => {
    const v = ttn.replace(/\s/g, '');
    if (v && !/^\d{11,14}$/.test(v)) return toast('ТТН — 11–14 цифр', 'err');
    updateOrder(o.id, { ttn: v, ...(v && ['new', 'confirmed', 'supplier', 'paid'].includes(o.status) ? { status: 'shipped' } : {}) });
    toast(v ? 'ТТН збережено, статус «Відправлено»' : 'ТТН очищено');
  };
  const confirmOrder = () => { updateOrder(o.id, { status: o.payment === 'online' ? 'paid' : 'confirmed', confirmedAt: Date.now() }); toast('Замовлення підтверджено — можна передавати постачальнику'); };
  const noAnswer = () => {
    const next = [...attempts, Date.now()];
    updateOrder(o.id, { callAttempts: next });
    toast(next.length >= checks.maxCallAttempts ? `Спроб: ${next.length}. Рекомендуємо скасувати замовлення` : `Спроба ${next.length} з ${checks.maxCallAttempts} — спробуйте пізніше або напишіть у месенджер`, 'info');
  };
  const cancel = async () => {
    if (await confirm(`Скасувати замовлення №${o.number}? Клієнт не підтвердив або відмовився до відправки.`, 'Скасувати')) {
      updateOrder(o.id, { status: 'cancelled', cancelledAt: Date.now() });
      toast('Замовлення скасовано', 'info');
    }
  };
  const refused = async () => {
    const loss = (o.delivery || settings.deliveryCost || 90) * 2;
    if (await confirm(`Позначити, що клієнт не забрав посилку? Номер отримає позначку «Ризик», а наступного разу наложка буде недоступна. Орієнтовні збитки на доставку туди-назад: ${money(loss)}.`, 'Не забрав')) {
      updateOrder(o.id, { status: 'refused', refusedAt: Date.now(), returnCost: loss });
      toast('Позначено: відмова / не забрав', 'info');
    }
  };
  const toggleBlacklist = () => {
    upsertCustomer({ phone: o.phone, ...o.customer, blacklisted: !customer?.blacklisted });
    toast(customer?.blacklisted ? 'Номер прибрано з чорного списку' : 'Номер у чорному списку — наложка для нього недоступна', 'info');
  };

  return (
    <article className={`overflow-hidden rounded-3xl bg-white ring-1 ${o.status === 'new' ? 'ring-2 ring-sky-300' : 'ring-line'}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-4 text-left">
        <span className="font-extrabold">№{o.number}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>{st.label}</span>
        {['new', 'confirmed', 'paid', 'supplier', 'shipped'].includes(o.status) && <RiskBadge risk={risk} />}
        <span className="text-sm">{o.customer.lastName} {o.customer.firstName}</span>
        {tag && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TAG_CLS[tag]}`}>{tag}</span>}
        {customer?.blacklisted && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">Чорний список</span>}
        <span className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-ink-soft">{fmtDate(o.createdAt)}</span>
          <b>{money(o.total)}</b>
          <span className="font-semibold text-brand-700">+{money(profit)}</span>
          <ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            {o.status === 'new' && (
              <section className="rounded-2xl bg-sky-50 p-3.5 ring-1 ring-sky-200">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-sky-900"><PhoneCall size={16} /> Підтвердіть замовлення перед передачею постачальнику</h4>
                  {attempts.length > 0 && <span className="text-xs font-semibold text-sky-900">Не додзвонився: {attempts.length}/{checks.maxCallAttempts}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={links.tel} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-sky-200"><Phone size={15} /> Подзвонити</a>
                  <a href={links.viber} onClick={() => copy(fillTemplate(checks.confirmTemplate, o, settings.shopName), 'Повідомлення скопійовано — вставте у Viber')} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#7360F2] px-3 text-sm font-semibold text-white"><MessageCircle size={15} /> Viber</a>
                  <a href={links.telegram} target="_blank" rel="noreferrer" onClick={() => copy(fillTemplate(checks.confirmTemplate, o, settings.shopName), 'Повідомлення скопійовано — вставте в Telegram')} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#229ED9] px-3 text-sm font-semibold text-white"><Send size={15} /> Telegram</a>
                  <button type="button" onClick={() => copy(fillTemplate(checks.confirmTemplate, o, settings.shopName), 'Текст для підтвердження скопійовано (SMS/месенджер)')} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-sky-200"><ClipboardCopy size={15} /> Текст</button>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <Btn className="!min-h-10 !px-2 !text-sm" onClick={confirmOrder}><Check size={16} /> Підтвердив</Btn>
                  <Btn variant="ghost" className="!min-h-10 !px-2 !text-sm" onClick={noAnswer}><PhoneOff size={16} /> Не відповів</Btn>
                  <Btn variant="ghost" className={`!min-h-10 !px-2 !text-sm ${attempts.length >= checks.maxCallAttempts ? '!bg-red-50 !text-red-700' : ''}`} onClick={cancel}><X size={16} /> Скасувати</Btn>
                </div>
              </section>
            )}
            {o.status === 'shipped' && (
              <section className="flex flex-wrap items-center gap-2 rounded-2xl bg-brand-50 p-3.5">
                <span className="mr-auto text-sm font-semibold text-brand-800">Посилка в дорозі / у відділенні</span>
                <Btn variant="ghost" className="!min-h-10 !text-sm" onClick={() => copy(fillTemplate(checks.pickupTemplate, o, settings.shopName), 'Нагадування скопійовано — надішліть клієнту')}><Bell size={15} /> Нагадати забрати</Btn>
                <Btn className="!min-h-10 !text-sm" onClick={() => { updateOrder(o.id, { status: 'done' }); toast('Клієнт отримав посилку'); }}><PackageCheck size={15} /> Отримано</Btn>
                <Btn variant="ghost" className="!min-h-10 !text-sm !text-red-700" onClick={refused}><PackageX size={15} /> Не забрав</Btn>
              </section>
            )}
            <ul className="divide-y divide-line rounded-2xl ring-1 ring-line">
              {o.items.map((i, k) => (
                <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                  <span className="font-mono text-xs text-ink-soft">{i.sku}</span>
                  <span className="min-w-40 flex-1 font-medium">{i.title}</span>
                  <span className="text-ink-soft">{[i.size, i.color].filter(Boolean).join(' / ')}</span>
                  <span>×{i.qty}</span>
                  <span className="w-24 text-right font-semibold">{money(i.price * i.qty)}</span>
                  <span className="w-full text-xs text-ink-soft">🔒 {i.supplier} · дроп {money(i.dropPrice * i.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2"><Phone size={15} className="text-ink-soft" /> <a href={links.tel} className="font-semibold">{prettyPhone(o.phone)}</a></div>
              <div className="flex items-center gap-2"><MapPin size={15} className="text-ink-soft" /> {o.customer.city}, {DELIVERY[o.customer.delivery]} — {o.customer.branch}</div>
              {o.comment && <div className="flex items-center gap-2 sm:col-span-2"><MessageSquare size={15} className="text-ink-soft" /> {o.comment}</div>}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-2xl bg-paper p-3 text-sm">
              <span>Оплата: <b>{o.payment === 'online' ? 'онлайн ✅' : `наложка${o.prepay ? `, передоплата ${money(o.prepay)}` : ', без передоплати'}`}</b></span>
              {o.promoCode && <span>Промокод: <b>{o.promoCode}</b></span>}
              <span>Знижки: <b>{money(o.saleSaving + o.bundleSaving + o.promoSaving)}</b></span>
              <span>Доставка: <b>{o.delivery ? money(o.delivery) : '0'}</b></span>
              <span>Дроп: <b>{money(o.dropCost)}</b></span>
              <span className="text-brand-700">Прибуток: <b>{money(profit)}</b></span>
              {o.returnCost > 0 && <span className="text-red-700">Збиток на поверненні: <b>{money(o.returnCost)}</b></span>}
            </div>
          </div>
          <div className="space-y-2.5">
            <RiskBadge risk={risk} full />
            <div className="flex items-center justify-between rounded-2xl bg-paper px-3 py-2 text-xs">
              <span>Історія номера: замовлень <b>{risk.history.total + 1}</b> · отримав <b>{risk.history.done}</b> · не забрав <b className={risk.history.refused ? 'text-red-700' : ''}>{risk.history.refused}</b></span>
              <button type="button" onClick={toggleBlacklist} className={`ml-2 rounded-lg px-2 py-1 font-semibold ${customer?.blacklisted ? 'bg-red-600 text-white' : 'ring-1 ring-line'}`}>
                <Ban size={12} className="mr-1 inline" />{customer?.blacklisted ? 'У чорному списку' : 'В чорний список'}
              </button>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink-soft">Статус</span>
              <select value={o.status} onChange={(e) => { updateOrder(o.id, { status: e.target.value }); toast('Статус оновлено'); }} className={inputCls + ' font-semibold'}>
                {ORDER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            {suppliers.map((s) => (
              <Btn key={s} variant={o.status === 'new' ? 'ghost' : 'primary'} className="w-full" onClick={() => copySupplier(s)}>
                <ClipboardCopy size={17} /> Скопіювати для постачальника{suppliers.length > 1 ? ` · ${s}` : ''}
              </Btn>
            ))}
            <div className="flex gap-2">
              <input aria-label="ТТН" inputMode="numeric" value={ttn} onChange={(e) => setTtn(e.target.value)} placeholder="ТТН Нової Пошти" className={inputCls + ' font-mono'} />
              <Btn variant="soft" onClick={saveTtn} aria-label="Зберегти ТТН"><Truck size={17} /></Btn>
            </div>
            <Btn variant="ghost" className="w-full" onClick={onTg}><Send size={17} className="text-[#229ED9]" /> Сповіщення в Telegram власнику</Btn>
          </div>
        </div>
      )}
    </article>
  );
}

function TelegramModal({ o, onClose }) {
  const { settings, toast } = useStore();
  const [sent, setSent] = useState(false);
  if (!o) return null;
  const text = ownerText(o);
  return (
    <Modal open onClose={() => { setSent(false); onClose(); }} title="Сповіщення в Telegram">
      <div className="space-y-4 bg-[#e6ebee] p-5">
        <div className="flex items-center gap-2 text-sm text-ink-soft"><Bot size={18} className="text-[#229ED9]" /> Бот магазину → {settings.ownerTelegramChat}</div>
        <div className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[#effdde] p-3.5 text-[14px] leading-relaxed shadow-sm">
          {text}
          <div className="mt-1 text-right text-[11px] text-emerald-700">{new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })} {sent && '✓✓'}</div>
        </div>
        <div className="flex gap-2">
          <Btn className="flex-1 !bg-[#229ED9]" disabled={sent} onClick={() => { setSent(true); toast('Імітація: повідомлення надіслано в Telegram'); }}>
            {sent ? <><Check size={17} /> Надіслано</> : <><Send size={17} /> Надіслати</>}
          </Btn>
          <Btn variant="ghost" onClick={async () => toast((await copyText(text)) ? 'Текст скопійовано' : 'Не вдалося скопіювати', 'info')}>Копіювати</Btn>
        </div>
        <p className="text-xs text-ink-soft">Демо-імітація. Для реальних сповіщень — Supabase Edge Function з Telegram Bot API (див. README).</p>
      </div>
    </Modal>
  );
}
