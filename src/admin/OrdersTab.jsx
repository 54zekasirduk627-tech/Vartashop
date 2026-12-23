import React, { useMemo, useState } from 'react';
import { Search, ClipboardCopy, Send, Truck, Check, Phone, MapPin, MessageSquare, ChevronDown, Bot } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Modal, inputCls } from '../components/ui.jsx';
import { ORDER_STATUSES, statusOf, money, fmtDate, prettyPhone, copyText, DELIVERY, TAG_CLS } from '../lib/utils.js';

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
  const { orders } = useStore();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [tg, setTg] = useState(null);

  const counts = useMemo(() => {
    const m = { all: orders.length };
    orders.forEach((o) => (m[o.status] = (m[o.status] || 0) + 1));
    return m;
  }, [orders]);

  const list = useMemo(() => {
    const s = q.replace(/\s/g, '').toLowerCase();
    return orders
      .filter((o) => status === 'all' || o.status === status)
      .filter((o) => !s || (o.number + o.phone + o.ttn + o.customer.lastName + o.customer.firstName).toLowerCase().includes(s))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, status, q]);

  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4">
        {[{ id: 'all', label: 'Усі' }, ...ORDER_STATUSES].map((s) => (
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

function AdminOrder({ o, onTg }) {
  const { updateOrder, toast, customerStats } = useStore();
  const [open, setOpen] = useState(o.status === 'new');
  const [ttn, setTtn] = useState(o.ttn);
  const st = statusOf(o.status);
  const profit = o.goodsTotal - o.dropCost;
  const suppliers = [...new Set(o.items.map((i) => i.supplier))];
  const tag = customerStats[o.phone]?.tag;

  const copySupplier = async (sup) => {
    const ok = await copyText(supplierText(o, suppliers.length > 1 ? sup : null));
    if (ok) {
      toast(`Скопійовано для «${sup}» — вставте в Telegram/Viber`);
      if (o.status === 'new' || o.status === 'paid') updateOrder(o.id, { status: 'supplier' });
    } else toast('Не вдалося скопіювати', 'err');
  };
  const saveTtn = () => {
    const v = ttn.replace(/\s/g, '');
    if (v && !/^\d{11,14}$/.test(v)) return toast('ТТН — 11–14 цифр', 'err');
    updateOrder(o.id, { ttn: v, ...(v && ['new', 'supplier', 'paid'].includes(o.status) ? { status: 'shipped' } : {}) });
    toast(v ? 'ТТН збережено, статус «Відправлено»' : 'ТТН очищено');
  };

  return (
    <article className={`overflow-hidden rounded-3xl bg-white ring-1 ${o.status === 'new' ? 'ring-2 ring-sky-300' : 'ring-line'}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left">
        <span className="font-extrabold">№{o.number}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>{st.label}</span>
        <span className="text-sm">{o.customer.lastName} {o.customer.firstName}</span>
        {tag && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TAG_CLS[tag]}`}>{tag}</span>}
        <span className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-ink-soft">{fmtDate(o.createdAt)}</span>
          <b>{money(o.total)}</b>
          <span className="font-semibold text-brand-700">+{money(profit)}</span>
          <ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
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
              <div className="flex items-center gap-2"><Phone size={15} className="text-ink-soft" /> <a href={`tel:${o.phone}`} className="font-semibold">{prettyPhone(o.phone)}</a></div>
              <div className="flex items-center gap-2"><MapPin size={15} className="text-ink-soft" /> {o.customer.city}, {DELIVERY[o.customer.delivery]} — {o.customer.branch}</div>
              {o.comment && <div className="flex items-center gap-2 sm:col-span-2"><MessageSquare size={15} className="text-ink-soft" /> {o.comment}</div>}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-2xl bg-paper p-3 text-sm">
              <span>Оплата: <b>{o.payment === 'online' ? 'онлайн ✅' : `наложка${o.prepay ? `, передоплата ${money(o.prepay)}` : ''}`}</b></span>
              {o.promoCode && <span>Промокод: <b>{o.promoCode}</b></span>}
              <span>Знижки: <b>{money(o.saleSaving + o.bundleSaving + o.promoSaving)}</b></span>
              <span>Доставка: <b>{o.delivery ? money(o.delivery) : '0'}</b></span>
              <span>Дроп: <b>{money(o.dropCost)}</b></span>
              <span className="text-brand-700">Прибуток: <b>{money(profit)}</b></span>
            </div>
          </div>
          <div className="space-y-2.5">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink-soft">Статус</span>
              <select value={o.status} onChange={(e) => { updateOrder(o.id, { status: e.target.value }); toast('Статус оновлено'); }} className={inputCls + ' font-semibold'}>
                {ORDER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            {suppliers.map((s) => (
              <Btn key={s} className="w-full" onClick={() => copySupplier(s)}>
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
