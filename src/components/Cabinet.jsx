import React, { useMemo, useState } from 'react';
import { Phone, LogOut, Copy, RotateCcw, Package, Truck, Check, MapPin, Pencil, Heart, Lock } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Field, inputCls, ProductImage } from './ui.jsx';
import { normPhone, isPhone, prettyPhone, money, fmtDate, CUSTOMER_FLOW, flowIndex, statusOf, copyText, DELIVERY, TAG_CLS } from '../lib/utils.js';


export function Cabinet() {
  const { me, setMe, customers, orders, toast } = useStore();
  const [phone, setPhone] = useState('+380');
  const customer = customers.find((c) => c.phone === me);
  const myOrders = useMemo(() => orders.filter((o) => o.phone === me).sort((a, b) => b.createdAt - a.createdAt), [orders, me]);

  if (!me) {
    const login = (e) => {
      e.preventDefault();
      const n = normPhone(phone);
      if (!isPhone(n)) return toast('Введіть номер у форматі +380XXXXXXXXX', 'err');
      setMe(n);
      const known = customers.some((c) => c.phone === n);
      toast(known ? 'Вітаємо! Ваші замовлення підтягнуто' : 'Кабінет створено — оформіть перше замовлення', known ? 'ok' : 'info');
    };
    return (
      <div className="mx-auto max-w-md px-4 pb-28 pt-8">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-line">
          <div className="hero-grad mb-4 grid h-14 w-14 place-items-center rounded-2xl text-white"><Phone size={26} /></div>
          <h1 className="text-2xl font-extrabold">Мій кабінет</h1>
          <p className="mt-1 text-sm text-ink-soft">Без паролів: введіть номер телефону, з яким оформлювали замовлення, — покажемо статус доставки та ТТН.</p>
          <form onSubmit={login} className="mt-5 space-y-3">
            <input id="cab-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls + ' h-13 text-lg font-semibold tracking-wide'} aria-label="Номер телефону" />
            <Btn type="submit" className="h-13 w-full text-base">Увійти</Btn>
          </form>
          <p className="mt-4 flex items-start gap-2 text-xs text-ink-soft">
            <Lock size={14} className="mt-0.5 shrink-0" /> Демо: вхід без коду. Після підключення Supabase Auth тут буде підтвердження одноразовим SMS-кодом.
          </p>
          <div className="mt-4 rounded-2xl bg-paper p-3 text-xs text-ink-soft">
            Тестові номери: {['+380991112233', '+380672223344'].map((n) => (
              <button key={n} type="button" onClick={() => setPhone(n)} className="mr-2 font-semibold text-brand-700 underline">{n}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{customer ? `Вітаємо, ${customer.firstName}!` : 'Мій кабінет'}</h1>
          <p className="text-sm text-ink-soft">{prettyPhone(me)}</p>
        </div>
        <Btn variant="ghost" onClick={() => setMe('')}><LogOut size={17} /> Вийти</Btn>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="mb-3 text-lg font-bold">Мої замовлення · {myOrders.length}</h2>
          {myOrders.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-line">
              <Package size={40} className="mx-auto text-brand-200" />
              <p className="mt-2 font-semibold">Замовлень ще немає</p>
              <p className="text-sm text-ink-soft">Оформіть перше — і тут з'явиться статус доставки.</p>
            </div>
          ) : (
            <div className="space-y-3">{myOrders.map((o) => <OrderCard key={o.id} o={o} />)}</div>
          )}
        </section>
        <aside className="space-y-4">
          <Profile customer={customer} me={me} />
          <FavMini />
        </aside>
      </div>
    </div>
  );
}

function OrderCard({ o }) {
  const { products, addToCart, setCartOpen, toast } = useStore();
  const st = statusOf(o.status);
  const idx = flowIndex(o.status);
  const repeat = () => {
    let added = 0, missing = 0;
    o.items.forEach((i) => {
      const p = products.find((x) => x.id === i.productId);
      if (!p || p.stock === 'out' || p.outSizes?.includes(i.size)) { missing++; return; }
      addToCart(p, { size: i.size, color: i.color, qty: i.qty });
      added++;
    });
    if (added) { setCartOpen(true); toast(missing ? `Додано ${added}, ${missing} немає в наявності` : 'Замовлення додано в кошик'); }
    else toast('На жаль, цих товарів зараз немає', 'err');
  };
  return (
    <article className="rounded-3xl bg-white p-4 ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold">Замовлення №{o.number}</div>
          <div className="text-xs text-ink-soft">{fmtDate(o.createdAt)} · {o.payment === 'online' ? 'Оплачено онлайн' : 'Накладений платіж'}</div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
      </div>
      {/* Таймлайн статусу */}
      {idx >= 0 ? (
        <ol className="mt-4 grid grid-cols-5 gap-1">
          {CUSTOMER_FLOW.map((s, i) => (
            <li key={s.id} className="flex flex-col items-center gap-1 text-center">
              <span className={`h-1.5 w-full rounded-full ${i <= idx ? 'bg-brand-600' : 'bg-zinc-200'}`} />
              <span className={`text-[10px] leading-tight sm:text-[11px] ${i <= idx ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{s.label}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 rounded-xl bg-paper p-2.5 text-xs text-ink-soft">{o.status === 'cancelled' ? 'Замовлення скасовано.' : 'Посилку не було отримано, її повернуто відправнику.'}</p>
      )}
      <ul className="mt-4 space-y-2">
        {o.items.map((i, k) => {
          const p = products.find((x) => x.id === i.productId);
          return (
            <li key={k} className="flex items-center gap-3">
              <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-paper">{p && <ProductImage size="sm" product={p} color={i.color} />}</span>
              <span className="flex-1 text-sm">
                <span className="line-clamp-1 font-medium">{i.title}</span>
                <span className="text-xs text-ink-soft">{[i.size, i.color, `${i.qty} шт.`].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="text-sm font-semibold">{money(i.price * i.qty)}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
        <MapPin size={14} /> {DELIVERY[o.customer.delivery]}: {o.customer.city}, {o.customer.branch}
      </div>
      {o.ttn ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-brand-50 p-2.5 pl-3.5">
          <Truck size={18} className="shrink-0 text-brand-700" />
          <div className="flex-1">
            <div className="text-[11px] text-ink-soft">ТТН {DELIVERY[o.customer.delivery]}</div>
            <div className="font-mono text-[15px] font-bold tracking-wide">{o.ttn}</div>
          </div>
          <Btn variant="ghost" className="!min-h-10 !px-3 !text-sm" onClick={async () => toast((await copyText(o.ttn)) ? 'ТТН скопійовано' : 'Не вдалося скопіювати', 'info')}>
            <Copy size={15} /> Копіювати
          </Btn>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl bg-paper p-3 text-xs text-ink-soft">ТТН з'явиться тут після відправки зі складу.</div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="text-lg font-extrabold">{money(o.total)}</div>
        <Btn variant="soft" onClick={repeat}><RotateCcw size={17} /> Повторити замовлення</Btn>
      </div>
    </article>
  );
}

function Profile({ customer, me }) {
  const { upsertCustomer, toast, customerStats } = useStore();
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(customer || { firstName: '', lastName: '', city: '', delivery: 'np', branch: '' });
  const stats = customerStats[me];
  const save = (e) => {
    e.preventDefault();
    upsertCustomer({ ...f, phone: me });
    setEdit(false);
    toast('Дані збережено — підставимо їх при наступному замовленні');
  };
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-line">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold">Мої дані для доставки</h2>
        {!edit && <button type="button" onClick={() => setEdit(true)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-black/5" aria-label="Редагувати"><Pencil size={17} /></button>}
      </div>
      {stats && <span className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${TAG_CLS[stats.tag]}`}>{stats.tag} покупець</span>}
      {edit ? (
        <form onSubmit={save} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Ім'я"><input id="pf-first" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} className={inputCls} /></Field>
            <Field label="Прізвище"><input id="pf-last" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Місто"><input id="pf-city" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className={inputCls} /></Field>
          <Field label="Служба">
            <select id="pf-del" value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value })} className={inputCls}>
              {Object.entries(DELIVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Улюблене відділення"><input id="pf-branch" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} className={inputCls} /></Field>
          <Btn type="submit" className="w-full"><Check size={17} /> Зберегти</Btn>
        </form>
      ) : customer ? (
        <dl className="space-y-1 text-sm">
          <div><dt className="inline text-ink-soft">ПІБ: </dt><dd className="inline font-medium">{customer.lastName} {customer.firstName}</dd></div>
          <div><dt className="inline text-ink-soft">Місто: </dt><dd className="inline font-medium">{customer.city}</dd></div>
          <div><dt className="inline text-ink-soft">{DELIVERY[customer.delivery]}: </dt><dd className="inline font-medium">{customer.branch}</dd></div>
        </dl>
      ) : (
        <p className="text-sm text-ink-soft">Дані заповняться після першого замовлення або натисніть ✎.</p>
      )}
    </div>
  );
}

function FavMini() {
  const { favs, products, openProduct } = useStore();
  const list = products.filter((p) => favs.includes(p.id));
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-line">
      <h2 className="mb-2 flex items-center gap-2 font-bold"><Heart size={17} className="text-sale" /> Улюблене · {list.length}</h2>
      {list.length ? (
        <div className="grid grid-cols-4 gap-2">
          {list.map((p) => (
            <button key={p.id} type="button" onClick={() => openProduct(p.id)} className="aspect-square overflow-hidden rounded-xl" aria-label={p.title}><ProductImage size="sm" product={p} /></button>
          ))}
        </div>
      ) : <p className="text-sm text-ink-soft">Зберігайте товари сердечком — вони не зникнуть.</p>}
    </div>
  );
}


