import React, { useEffect, useMemo, useState } from 'react';
import {
  X, Minus, Plus, Trash2, Truck, Tag, Package, ChevronLeft, CreditCard, Wallet, Check, Loader2, Receipt, ShoppingBag, Sparkles, Smartphone, ShieldCheck,
} from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { ProductImage, Btn, IconBtn, Field, inputCls } from './ui.jsx';
import { calcCart, money, normPhone, isPhone, prettyPhone, effPrice, DELIVERY, fmtDate, clientHistory, isRiskyClient, codPrepayFor, DEFAULT_CHECKS } from '../lib/utils.js';
import { device } from '../lib/db.js';

export function CartDrawer({ go }) {
  const { cartOpen, setCartOpen } = useStore();
  const [step, setStep] = useState('cart');
  const [order, setOrder] = useState(null);
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e) => e.key === 'Escape' && setCartOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [cartOpen, setCartOpen]);
  useEffect(() => {
    if (!cartOpen && step === 'done') { setStep('cart'); setOrder(null); }
  }, [cartOpen, step]);
  if (!cartOpen) return null;

  const titles = { cart: 'Кошик', checkout: 'Оформлення замовлення', pay: 'Оплата', done: 'Замовлення прийнято' };
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 anim-fade" onClick={() => setCartOpen(false)}>
      <aside role="dialog" aria-modal="true" aria-label={titles[step]} onClick={(e) => e.stopPropagation()}
        className="anim-drawer flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center gap-1 border-b border-line px-3 py-2">
          {(step === 'checkout' || step === 'pay') && (
            <IconBtn label="Назад" onClick={() => setStep(step === 'pay' ? 'checkout' : 'cart')}><ChevronLeft size={22} /></IconBtn>
          )}
          <h2 className="flex-1 px-2 text-lg font-bold">{titles[step]}</h2>
          <IconBtn label="Закрити" onClick={() => setCartOpen(false)}><X size={22} /></IconBtn>
        </div>
        {step === 'cart' && <CartStep onNext={() => setStep('checkout')} />}
        {(step === 'checkout' || step === 'pay') && (
          <CheckoutStep step={step} setStep={setStep} onDone={(o) => { setOrder(o); setStep('done'); }} />
        )}
        {step === 'done' && order && <DoneStep order={order} go={go} />}
      </aside>
    </div>
  );
}

function FreeShipBar({ t, settings }) {
  const pct = Math.min(100, (t.afterDiscounts / settings.freeShippingFrom) * 100);
  return (
    <div className="rounded-2xl bg-brand-50 p-3.5">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand-800">
        <Truck size={18} />
        {t.freeShip ? 'Доставка безкоштовна! 🎉' : <>До безкоштовної доставки ще <span className="text-sale">{money(settings.freeShippingFrom - t.afterDiscounts)}</span></>}
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-brand-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: pct + '%' }} />
      </div>
    </div>
  );
}

function Summary({ t, settings }) {
  const Row = ({ l, v, cls = '' }) => (
    <div className={`flex justify-between text-sm ${cls}`}><span>{l}</span><span className="font-semibold">{v}</span></div>
  );
  return (
    <div className="space-y-1.5">
      <Row l={`Товари (${t.count})`} v={money(t.fullSum)} />
      {t.saleSaving > 0 && <Row l="Знижка по акціях" v={'−' + money(t.saleSaving)} cls="text-sale" />}
      {t.bundleSaving > 0 && <Row l="Комплект −10%" v={'−' + money(t.bundleSaving)} cls="text-sale" />}
      {t.promoSaving > 0 && <Row l="Промокод" v={'−' + money(t.promoSaving)} cls="text-sale" />}
      <Row l="Доставка" v={t.delivery ? money(t.delivery) : 'безкоштовно'} cls={t.delivery ? '' : 'text-brand-700'} />
      {t.saleSaving + t.bundleSaving + t.promoSaving > 0 && (
        <div className="flex items-center gap-1.5 rounded-xl bg-sale-soft px-3 py-2 text-sm font-semibold text-sale">
          <Sparkles size={16} /> Ваша економія: {money(t.saleSaving + t.bundleSaving + t.promoSaving)}
        </div>
      )}
      <div className="flex items-baseline justify-between pt-1">
        <span className="font-bold">До сплати</span>
        <span className="text-2xl font-extrabold">{money(t.total)}</span>
      </div>
    </div>
  );
}

function CartStep({ onNext }) {
  const { cart, products, settings, promo, setPromo, setQty, removeFromCart, addToCart, toast, openProduct, setCartOpen } = useStore();
  const t = calcCart(cart, products, settings, promo);
  const [code, setCode] = useState(promo);

  const upsell = useMemo(() => {
    const inCart = new Set(cart.map((i) => i.productId));
    const cats = new Set(t.lines.map((l) => l.p.category));
    const linked = t.lines.map((l) => l.p.bundleWith).filter(Boolean);
    return products
      .filter((p) => !inCart.has(p.id) && p.stock !== 'out')
      .map((p) => ({ p, score: (linked.includes(p.id) ? 10 : 0) + (cats.has(p.category) ? 3 : 0) + (p.hit ? 2 : 0) + (p.sizes?.length ? 0 : 1) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.p);
  }, [cart, products, t.lines]);

  if (!t.lines.length)
    return (
      <div className="grid flex-1 place-items-center p-8 text-center">
        <div>
          <ShoppingBag size={52} className="mx-auto text-brand-200" />
          <p className="mt-3 text-lg font-bold">Кошик порожній</p>
          <p className="mt-1 text-sm text-ink-soft">Додайте товари з каталогу — вони збережуться навіть після закриття сайту.</p>
          <Btn className="mt-5" onClick={() => setCartOpen(false)}>До покупок</Btn>
        </div>
      </div>
    );

  const applyPromo = () => {
    const c = code.trim();
    if (!c) { setPromo(''); return; }
    const found = settings.promoCodes.find((x) => x.active && x.code.toUpperCase() === c.toUpperCase());
    if (found) { setPromo(found.code); toast(`Промокод ${found.code} застосовано: −${found.percent}%`); }
    else { setPromo(''); toast('Промокод недійсний', 'err'); }
  };

  return (
    <>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <FreeShipBar t={t} settings={settings} />
        <ul className="divide-y divide-line">
          {t.lines.map((l) => (
            <li key={l.key} className="flex gap-3 py-3">
              <button type="button" onClick={() => { openProduct(l.p.id); }} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                <ProductImage size="sm" product={l.p} color={l.color} />
              </button>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex gap-2">
                  <div className="line-clamp-2 flex-1 text-sm font-semibold">{l.p.title}</div>
                  <button type="button" aria-label="Видалити" onClick={() => removeFromCart(l.key)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-black/5"><Trash2 size={16} /></button>
                </div>
                <div className="text-xs text-ink-soft">{[l.size && `Розмір ${l.size}`, l.color].filter(Boolean).join(' · ')}</div>
                {l.bundle && <span className="mt-0.5 w-fit rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-800">Комплект −10%</span>}
                <div className="mt-auto flex items-center justify-between pt-1">
                  <div className="flex items-center rounded-xl ring-1 ring-line">
                    <button type="button" aria-label="Менше" onClick={() => setQty(l.key, l.qty - 1)} className="grid h-9 w-9 place-items-center"><Minus size={15} /></button>
                    <span className="w-6 text-center text-sm font-bold">{l.qty}</span>
                    <button type="button" aria-label="Більше" onClick={() => setQty(l.key, l.qty + 1)} className="grid h-9 w-9 place-items-center"><Plus size={15} /></button>
                  </div>
                  <div className="text-right">
                    {l.full > l.unit && <div className="text-xs text-ink-soft line-through">{money(l.full * l.qty)}</div>}
                    <div className={`font-bold ${l.full > l.unit ? 'text-sale' : ''}`}>{money(l.sum)}</div>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {upsell.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-bold">З цим часто беруть</h3>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {upsell.map((p) => (
                <div key={p.id} className="w-36 shrink-0 rounded-2xl p-2 ring-1 ring-line">
                  <button type="button" onClick={() => openProduct(p.id)} className="block aspect-square w-full overflow-hidden rounded-xl"><ProductImage size="sm" product={p} /></button>
                  <div className="mt-1.5 line-clamp-2 h-8 text-xs font-medium leading-4">{p.title}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-sm font-bold">{money(effPrice(p))}</span>
                    <button type="button" aria-label={'Додати ' + p.title}
                      onClick={() => {
                        if (p.sizes?.length) return openProduct(p.id);
                        addToCart(p, { color: p.colors?.[0] || '' });
                        toast('Додано в кошик');
                      }}
                      className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white"><Plus size={17} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {settings.promoEnabled && (
          <div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
                <input id="promo" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyPromo()} placeholder="Промокод" className={inputCls + ' pl-9 uppercase'} aria-label="Промокод" />
              </div>
              <Btn variant="ghost" onClick={applyPromo}>Застосувати</Btn>
            </div>
            {t.promoValid && <p className="mt-1 text-xs font-semibold text-brand-700">✓ Промокод {promo} діє</p>}
          </div>
        )}
      </div>
      <div className="space-y-3 border-t border-line p-4">
        <Summary t={t} settings={settings} />
        <Btn className="h-13 w-full text-base" onClick={onNext}>Оформити замовлення</Btn>
      </div>
    </>
  );
}

const emptyForm = { phone: '+380', firstName: '', lastName: '', city: '', delivery: 'np', branch: '', payment: 'online', comment: '' };

function CheckoutStep({ step, setStep, onDone }) {
  const { cart, products, settings, promo, customers, orders, createOrder, clearCart, setPromo, me, setMe, toast } = useStore();
  const t = calcCart(cart, products, settings, promo);
  const [f, setF] = useState(() => ({ ...emptyForm, ...device.get('checkout', {}), ...(me ? { phone: me } : {}) }));
  const [known, setKnown] = useState(null);
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => { device.set('checkout', { ...f, comment: '' }); }, [f]);

  // Впізнавання клієнта за номером
  useEffect(() => {
    const n = normPhone(f.phone);
    if (!isPhone(n)) { setKnown(null); return; }
    const c = customers.find((x) => x.phone === n);
    if (c && known?.phone !== c.phone) {
      setKnown(c);
      setF((x) => ({ ...x, firstName: c.firstName, lastName: c.lastName, city: c.city, delivery: c.delivery, branch: c.branch }));
    }
    if (!c) setKnown(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.phone, customers]);


  // Наложка недоступна номерам з відмовами / у чорному списку (якщо так налаштовано)
  const checks = { ...DEFAULT_CHECKS, ...(settings.checks || {}) };
  const phoneN = normPhone(f.phone);
  const codBlocked = checks.blockCodForRisky && isPhone(phoneN) && isRiskyClient(clientHistory(phoneN, orders, customers));
  const codPrepay = codPrepayFor(t.total, settings);
  useEffect(() => { if (codBlocked && f.payment === 'cod') set('payment', 'online'); }, [codBlocked]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t.lines.length) return <div className="p-6 text-center text-ink-soft">Кошик порожній</div>;
  const payNow = f.payment === 'online' ? t.total : codPrepay;

  const validate = () => {
    const e = {};
    if (!isPhone(normPhone(f.phone))) e.phone = 'Формат +380XXXXXXXXX';
    if (!f.firstName.trim()) e.firstName = "Вкажіть ім'я";
    if (!f.lastName.trim()) e.lastName = 'Вкажіть прізвище';
    if (!f.city.trim()) e.city = 'Вкажіть місто';
    if (!f.branch.trim()) e.branch = f.delivery === 'np' ? 'Номер відділення або поштомата' : 'Поштовий індекс';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const finalize = (paid) => {
    const phone = normPhone(f.phone);
    const order = createOrder({
      phone,
      customer: { firstName: f.firstName.trim(), lastName: f.lastName.trim(), city: f.city.trim(), delivery: f.delivery, branch: f.branch.trim() },
      items: t.lines.map((l) => ({
        productId: l.p.id, title: l.p.title, sku: l.p.sku, supplier: l.p.supplier, category: l.p.category,
        size: l.size, color: l.color, qty: l.qty, price: l.unit, fullPrice: l.full, dropPrice: l.p.dropPrice, bundle: l.bundle || '',
      })),
      saleSaving: t.saleSaving, bundleSaving: t.bundleSaving, promoCode: t.promoValid ? promo : '', promoSaving: t.promoSaving,
      goodsTotal: t.afterDiscounts, delivery: t.delivery, total: t.total, dropCost: t.dropCost,
      payment: f.payment, prepay: f.payment === 'cod' ? paid : 0, paidAmount: paid,
      status: f.payment === 'online' ? 'paid' : 'new', comment: f.comment.trim(),
    });
    setMe(phone);
    clearCart();
    setPromo('');
    onDone(order);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!validate()) return toast('Перевірте поля форми', 'err');
    if (payNow > 0) setStep('pay');
    else finalize(0);
  };

  if (step === 'pay') return <PayStep amount={payNow} prepay={f.payment === 'cod'} total={t.total} onPaid={() => finalize(payNow)} />;

  const err = (k) => errors[k] && <span className="mt-1 block text-xs font-medium text-sale">{errors[k]}</span>;
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <section className="space-y-3">
          <Field label="Телефон">
            <input id="co-phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone}
              onChange={(e) => set('phone', e.target.value)} onBlur={() => isPhone(normPhone(f.phone)) && set('phone', normPhone(f.phone))}
              className={inputCls + ' text-lg font-semibold tracking-wide'} />
            {err('phone')}
          </Field>
          {known && (
            <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
              <Check size={16} /> Раді бачити знову, {known.firstName}! Дані підставлено автоматично.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ім'я"><input id="co-first" autoComplete="given-name" value={f.firstName} onChange={(e) => set('firstName', e.target.value)} className={inputCls} />{err('firstName')}</Field>
            <Field label="Прізвище"><input id="co-last" autoComplete="family-name" value={f.lastName} onChange={(e) => set('lastName', e.target.value)} className={inputCls} />{err('lastName')}</Field>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold">Доставка</h3>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(DELIVERY).map(([id, label]) => (
              <button key={id} type="button" onClick={() => set('delivery', id)} aria-pressed={f.delivery === id}
                className={`min-h-12 rounded-2xl px-3 text-sm font-semibold ring-1 transition ${f.delivery === id ? (id === 'np' ? 'bg-[#fdeceb] text-[#c4161c] ring-2 ring-[#e3262c]' : 'bg-amber-50 text-amber-900 ring-2 ring-amber-400') : 'ring-line'}`}>
                {label}
                <span className="block text-[11px] font-medium opacity-70">{id === 'np' ? '1–2 дні' : '2–4 дні, дешевше'}</span>
              </button>
            ))}
          </div>
          <Field label="Місто"><input id="co-city" autoComplete="address-level2" value={f.city} onChange={(e) => set('city', e.target.value)} placeholder="Київ" className={inputCls} />{err('city')}</Field>
          <Field label={f.delivery === 'np' ? 'Відділення / поштомат НП' : 'Індекс відділення Укрпошти'}>
            <input id="co-branch" value={f.branch} onChange={(e) => set('branch', e.target.value)} placeholder={f.delivery === 'np' ? 'Відділення №25' : '01001'} className={inputCls} />
            {err('branch')}
          </Field>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-bold">Оплата</h3>
          <PayOption active={f.payment === 'online'} onClick={() => set('payment', 'online')} icon={CreditCard}
            title="Онлайн-оплата на сайті" sub="Картка, Apple Pay, Google Pay · Monobank / LiqPay" />
          {settings.codEnabled && !codBlocked && (
            <PayOption active={f.payment === 'cod'} onClick={() => set('payment', 'cod')} icon={Wallet}
              title="Накладений платіж"
              sub={codPrepay > 0 ? `Передоплата ${money(codPrepay)} зараз, решта — на пошті (+ комісія перевізника)` : 'Оплата при отриманні (+ комісія перевізника)'} />
          )}
          {settings.codEnabled && codBlocked && (
            <p className="rounded-xl bg-paper p-3 text-xs text-ink-soft">Для цього номера доступна лише онлайн-оплата. Якщо є питання — напишіть нам у Telegram чи Viber.</p>
          )}
        </section>

        <Field label="Коментар (необов'язково)">
          <textarea id="co-comment" rows={2} value={f.comment} onChange={(e) => set('comment', e.target.value)} className={inputCls} placeholder="Наприклад: зателефонуйте перед відправкою" />
        </Field>
      </div>
      <div className="space-y-3 border-t border-line p-4">
        <Summary t={t} settings={settings} />
        <Btn type="submit" className="w-full text-base">
          {payNow > 0 ? `${f.payment === 'cod' ? 'Внести передоплату' : 'Сплатити'} ${money(payNow)}` : 'Підтвердити замовлення'}
        </Btn>
      </div>
    </form>
  );
}

const PayOption = ({ active, onClick, icon: Icon, title, sub }) => (
  <button type="button" onClick={onClick} aria-pressed={active}
    className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left ring-1 transition ${active ? 'bg-brand-50 ring-2 ring-brand-600' : 'ring-line'}`}>
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? 'bg-brand-700 text-white' : 'bg-paper'}`}><Icon size={20} /></span>
    <span className="flex-1">
      <span className="block text-sm font-bold">{title}</span>
      <span className="block text-xs text-ink-soft">{sub}</span>
    </span>
    <span className={`grid h-5 w-5 place-items-center rounded-full ring-2 ${active ? 'bg-brand-700 ring-brand-700' : 'ring-zinc-300'}`}>{active && <Check size={13} className="text-white" />}</span>
  </button>
);

// Інтерфейс еквайрингу (імітація; у продакшені — віджет/редірект Monobank Acquiring або LiqPay Checkout)
function PayStep({ amount, prepay, total, onPaid }) {
  const { settings } = useStore();
  const [provider, setProvider] = useState('mono');
  const [busy, setBusy] = useState('');
  const pay = (method) => {
    setBusy(method);
    setTimeout(onPaid, 1400);
  };
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="mx-auto max-w-sm space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper p-1">
          {[['mono', 'Monobank'], ['liqpay', 'LiqPay']].map(([id, l]) => (
            <button key={id} type="button" onClick={() => setProvider(id)}
              className={`h-10 rounded-xl text-sm font-semibold ${provider === id ? 'bg-white shadow' : 'text-ink-soft'}`}>{l}</button>
          ))}
        </div>
        <div className={`rounded-3xl p-5 text-white shadow-xl ${provider === 'mono' ? 'bg-gradient-to-br from-zinc-900 to-zinc-700' : 'bg-gradient-to-br from-[#77b72a] to-[#3f7d16]'}`}>
          <div className="text-sm opacity-80">{provider === 'mono' ? 'monobank acquiring' : 'LiqPay checkout'} · {settings.shopName}</div>
          <div className="mt-4 text-sm opacity-80">{prepay ? 'Передоплата за замовлення' : 'Сума до сплати'}</div>
          <div className="text-4xl font-extrabold">{money(amount)}</div>
          {prepay && <div className="mt-1 text-sm opacity-90">Решта {money(total - amount)} — при отриманні на пошті</div>}
        </div>
        <button type="button" disabled={!!busy} onClick={() => pay('apple')} className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-black text-base font-semibold text-white disabled:opacity-60">
          {busy === 'apple' ? <Loader2 className="animate-spin" size={20} /> : <Smartphone size={20} />} Pay з Apple Pay
        </button>
        <button type="button" disabled={!!busy} onClick={() => pay('google')} className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-white text-base font-semibold ring-1 ring-zinc-300 disabled:opacity-60">
          {busy === 'google' ? <Loader2 className="animate-spin" size={20} /> : <span className="font-extrabold"><span className="text-[#4285F4]">G</span></span>} Pay з Google Pay
        </button>
        <Btn variant="dark" className="h-13 w-full text-base" disabled={!!busy} onClick={() => pay('card')}>
          {busy === 'card' ? <Loader2 className="animate-spin" size={20} /> : <CreditCard size={20} />} Оплатити карткою
        </Btn>
        <p className="flex items-start gap-2 text-xs text-ink-soft">
          <ShieldCheck size={16} className="shrink-0 text-brand-700" />
          Демо-режим: кошти не списуються, дані картки тут не вводяться. Після підключення API {provider === 'mono' ? 'Monobank' : 'LiqPay'} кнопки відкриватимуть захищену платіжну сторінку банку.
        </p>
      </div>
    </div>
  );
}

function DoneStep({ order, go }) {
  const { setCartOpen } = useStore();
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-700 text-white"><Check size={34} /></div>
        <h3 className="mt-3 text-2xl font-extrabold">Дякуємо, {order.customer.firstName}!</h3>
        <p className="text-sm text-ink-soft">Замовлення №{order.number} прийнято. Найближчим часом ми напишемо у Viber/Telegram або зателефонуємо, щоб підтвердити його, — і одразу відправимо. ТТН з'явиться в кабінеті.</p>
      </div>
      {/* Візуальний чек */}
      <div className="relative mx-auto mt-5 max-w-sm rounded-2xl bg-paper p-4 font-mono text-[13px] ring-1 ring-line">
        <div className="mb-2 flex items-center justify-between font-sans text-sm font-bold"><span className="flex items-center gap-1.5"><Receipt size={16} /> Чек</span><span>№{order.number}</span></div>
        <div className="text-ink-soft">{fmtDate(order.createdAt)}</div>
        <div className="my-2 border-t border-dashed border-zinc-400" />
        {order.items.map((i, k) => (
          <div key={k} className="flex justify-between gap-3 py-0.5">
            <span className="truncate">{i.qty}× {i.title}{i.size ? ` (${i.size})` : ''}</span>
            <span className="shrink-0">{money(i.price * i.qty)}</span>
          </div>
        ))}
        <div className="my-2 border-t border-dashed border-zinc-400" />
        {order.saleSaving + order.bundleSaving + order.promoSaving > 0 && (
          <div className="flex justify-between text-sale"><span>Економія</span><span>−{money(order.saleSaving + order.bundleSaving + order.promoSaving)}</span></div>
        )}
        <div className="flex justify-between"><span>Доставка</span><span>{order.delivery ? money(order.delivery) : '0 грн'}</span></div>
        <div className="flex justify-between text-base font-bold"><span>Разом</span><span>{money(order.total)}</span></div>
        {order.paidAmount > 0 && <div className="flex justify-between text-brand-700"><span>Сплачено онлайн</span><span>{money(order.paidAmount)}</span></div>}
        {order.payment === 'cod' && <div className="flex justify-between"><span>При отриманні</span><span>{money(order.total - (order.paidAmount || 0))}</span></div>}
        <div className="my-2 border-t border-dashed border-zinc-400" />
        <div className="font-sans text-xs text-ink-soft">
          {order.customer.lastName} {order.customer.firstName} · {prettyPhone(order.phone)}<br />
          {DELIVERY[order.customer.delivery]}: {order.customer.city}, {order.customer.branch}
        </div>
      </div>
      <div className="mx-auto mt-5 grid max-w-sm gap-2">
        <Btn onClick={() => { setCartOpen(false); go('cabinet'); }}><Package size={18} /> Відстежити в кабінеті</Btn>
        <Btn variant="ghost" onClick={() => setCartOpen(false)}>Продовжити покупки</Btn>
      </div>
    </div>
  );
}
