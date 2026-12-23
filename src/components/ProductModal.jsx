import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, Heart, ShoppingBag, Bell, Ruler, Truck, Send, MessageCircle, ChevronLeft, ChevronRight, Minus, Plus, Package, Check, Copy,
} from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { loadDetails } from '../lib/db.js';
import { Modal, ProductImage, Price, Stars, Btn, IconBtn, Field, inputCls } from './ui.jsx';
import {
  colorHex, shippingNote, STOCK, isOnSale, salePct, effPrice, money, normPhone, isPhone, copyText,
  recommendClothes, recommendShoes, nearestSize, fmtDate,
} from '../lib/utils.js';

export function ProductModal() {
  const { productId, openProduct, products } = useStore();
  const p = products.find((x) => x.id === productId);
  return (
    <Modal open={!!p} onClose={() => openProduct(null)} wide>
      {p && <ProductView key={p.id} p={p} />}
    </Modal>
  );
}

// Опис і характеристики товарів каталогу підвантажуються лише при відкритті (швидший старт на телефоні)
function useDetails(p) {
  const [det, setDet] = useState(null);
  useEffect(() => {
    let live = true;
    if (p.fromCatalog && !p.description) loadDetails(p.id).then((d) => live && setDet(d));
    return () => { live = false; };
  }, [p.id, p.fromCatalog, p.description]);
  return {
    description: p.description || det?.description || (p.fromCatalog && !det ? '' : p.title),
    specs: p.specs?.length ? p.specs : det?.specs || [],
    loading: p.fromCatalog && !p.description && !det,
  };
}

function Gallery({ p, color }) {
  const gal = useRef(null);
  const thumbsRef = useRef(null);
  const [slide, setSlide] = useState(0);
  const slides = Math.max(1, p.images?.length || 0);
  const go = (i) => {
    const n = (i + slides) % slides;
    const el = gal.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = (e) => setSlide(Math.round(e.target.scrollLeft / Math.max(1, e.target.clientWidth)));
  useEffect(() => {
    thumbsRef.current?.children[slide]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [slide]);
  return (
    <div className="relative bg-white md:sticky md:top-0 md:self-start">
      <div
        ref={gal}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Фото товару, гортайте"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(slide + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(slide - 1); } }}
        className="no-scrollbar snap-x-mand flex aspect-[4/5] max-h-[62dvh] w-full overflow-x-auto md:max-h-none"
      >
        {Array.from({ length: slides }).map((_, i) => (
          <div key={i} className="h-full w-full shrink-0 snap-start snap-always">
            <ProductImage product={p} index={i} color={color} eager={i === 0} />
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1">
        {isOnSale(p) && <span className="rounded-full bg-sale px-2.5 py-1 text-sm font-bold text-white">-{salePct(p)}%</span>}
        {p.isNew && <span className="rounded-full bg-sun px-2.5 py-1 text-sm font-bold text-brand-800">Новинка</span>}
        {p.hit && <span className="rounded-full bg-ink px-2.5 py-1 text-sm font-bold text-white">Хіт</span>}
      </div>
      {slides > 1 && (
        <>
          <button type="button" aria-label="Попереднє фото" onClick={() => go(slide - 1)} className="absolute left-2 top-[45%] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow md:grid"><ChevronLeft /></button>
          <button type="button" aria-label="Наступне фото" onClick={() => go(slide + 1)} className="absolute right-2 top-[45%] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow md:grid"><ChevronRight /></button>
          <div ref={thumbsRef} className="no-scrollbar flex gap-2 overflow-x-auto p-3">
            {Array.from({ length: slides }).map((_, i) => (
              <button key={i} type="button" aria-label={`Фото ${i + 1}`} aria-current={slide === i} onClick={() => go(i)}
                className={`h-16 w-14 shrink-0 overflow-hidden rounded-xl ring-2 transition md:h-20 md:w-16 ${slide === i ? 'ring-brand-600' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                <ProductImage product={p} index={i} size="sm" color={color} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ProductView({ p }) {
  const { addToCart, toast, favs, toggleFav, openProduct, setCartOpen, ratings, settings, products, addWaitlist, me } = useStore();
  const [size, setSize] = useState('');
  const [color, setColor] = useState(p.colors?.[0] || '');
  const [qty, setQty] = useState(1);
  const [calc, setCalc] = useState(false);
  const [askedSize, setAskedSize] = useState(false);
  const { description, specs, loading } = useDetails(p);
  const out = p.stock === 'out';
  const sizeOut = !!size && p.outSizes?.includes(size);
  const unavailable = out || sizeOut;
  const r = ratings[p.id];
  const bundle = products.find((x) => x.id === p.bundleWith);
  const sizesRef = useRef(null);

  const add = () => {
    if (p.sizes?.length && !size) {
      setAskedSize(true);
      sizesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('Оберіть розмір', 'info');
      return false;
    }
    addToCart(p, { size, color, qty });
    toast(`Додано в кошик: ${p.title}`);
    return true;
  };
  const buyNow = () => {
    if (!add()) return;
    openProduct(null);
    setCartOpen(true);
  };

  return (
    <div className="relative grid md:grid-cols-2">
      <div className="absolute right-3 top-3 z-20 flex gap-1">
        <IconBtn label={favs.includes(p.id) ? 'Прибрати з улюблених' : 'В улюблене'} className="bg-white/90 shadow" onClick={() => toggleFav(p.id)}>
          <Heart size={20} className={favs.includes(p.id) ? 'fill-sale text-sale' : ''} />
        </IconBtn>
        <IconBtn label="Закрити" className="bg-white/90 shadow" onClick={() => openProduct(null)}><X size={20} /></IconBtn>
      </div>

      <Gallery p={p} color={color} />

      {/* Інформація */}
      <div className="flex flex-col gap-4 p-5 pb-0 sm:p-6 md:pb-6">
        <div className="md:pr-24">
          <div className="text-xs font-medium text-ink-soft">Артикул: {p.sku}{p.subcategory ? ` · ${p.subcategory}` : ''}</div>
          <h2 className="mt-1 text-[22px] font-extrabold leading-tight sm:text-2xl">{p.title}</h2>
          {r && (
            <a href="#reviews" onClick={(e) => { e.preventDefault(); document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }); }} className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink-soft">
              <Stars value={r.avg} /> {r.avg.toFixed(1)} · {r.n} відгуків
            </a>
          )}
        </div>
        <div>
          <Price product={p} big />
          {isOnSale(p) && <div className="mt-0.5 text-sm font-semibold text-sale">Ви економите {money(p.price - p.salePrice)}</div>}
          <div className={`mt-1 text-sm font-semibold ${STOCK[p.stock].cls}`}>● {STOCK[p.stock].label}</div>
        </div>

        {p.colors?.length > 0 && (
          <div>
            <div className="mb-2 text-sm font-semibold">Колір: <span className="font-normal text-ink-soft">{color}</span></div>
            <div className="flex flex-wrap gap-2">
              {p.colors.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} className={`flex h-11 items-center gap-2 rounded-xl px-3 text-sm ring-1 transition ${color === c ? 'ring-2 ring-brand-600' : 'ring-line'}`}>
                  <span className="h-5 w-5 rounded-full ring-1 ring-black/15" style={{ background: colorHex(c) }} /> {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {p.sizes?.length > 0 && (
          <div ref={sizesRef} className="scroll-mt-24">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">Розмір: <span className={`font-normal ${askedSize && !size ? 'text-sale' : 'text-ink-soft'}`}>{size || 'оберіть'}</span></span>
              {p.sizeType && (
                <button type="button" onClick={() => setCalc((v) => !v)} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  <Ruler size={16} /> Підібрати розмір
                </button>
              )}
            </div>
            <div className={`flex flex-wrap gap-2 rounded-xl ${askedSize && !size ? 'ring-2 ring-sale/50 ring-offset-2' : ''}`}>
              {p.sizes.map((s) => {
                const na = p.outSizes?.includes(s);
                return (
                  <button key={s} type="button" onClick={() => setSize(s)} aria-pressed={size === s} title={na ? 'Немає в наявності — можна підписатися' : s}
                    className={`relative h-11 min-w-12 rounded-xl px-3 text-sm font-semibold transition ${size === s ? 'bg-ink text-white' : na ? 'bg-zinc-100 text-zinc-400' : 'bg-paper hover:bg-brand-50'}`}>
                    <span className={na ? 'line-through' : ''}>{s}</span>
                  </button>
                );
              })}
            </div>
            {calc && <SizeCalc p={p} onPick={(s) => { setSize(s); setCalc(false); }} />}
          </div>
        )}

        {/* Кнопки покупки: на телефоні — липка панель унизу */}
        {unavailable ? (
          <WaitlistForm p={p} size={size} defaultPhone={me} onDone={() => {}} addWaitlist={addWaitlist} toast={toast} />
        ) : (
          <div className="sticky bottom-0 z-10 -mx-5 flex gap-2 border-t border-line bg-white/95 px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6 md:static md:m-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
            <div className="flex h-12 items-center rounded-2xl bg-white ring-1 ring-line">
              <IconBtn label="Менше" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={18} /></IconBtn>
              <span className="w-6 text-center font-bold" aria-live="polite">{qty}</span>
              <IconBtn label="Більше" onClick={() => setQty((q) => q + 1)}><Plus size={18} /></IconBtn>
            </div>
            <Btn className="h-12 flex-1 whitespace-nowrap" onClick={add}><ShoppingBag size={19} /> В кошик<span className="font-medium opacity-80 md:hidden">· {money(effPrice(p) * qty)}</span></Btn>
            <Btn variant="dark" className="hidden h-12 lg:inline-flex" onClick={buyNow}>Купити зараз</Btn>
          </div>
        )}

        <div className="flex items-start gap-3 rounded-2xl bg-brand-50 p-3.5 text-sm">
          <Truck size={20} className="mt-0.5 shrink-0 text-brand-700" />
          <div>
            <div className="font-semibold text-brand-800">{shippingNote()}</div>
            <div className="text-ink-soft">Нова Пошта 1–2 дні, Укрпошта 2–4 дні. Безкоштовно від {money(settings.freeShippingFrom)}.</div>
          </div>
        </div>

        <AskMessenger p={p} size={size} color={color} />

        {bundle && <BundleBlock p={p} bundle={bundle} size={size} color={color} />}

        <section>
          <h3 className="mb-1.5 text-base font-bold">Опис</h3>
          {loading ? (
            <div className="space-y-2" aria-label="Завантаження опису">
              {[90, 75, 82].map((w) => <div key={w} className="h-3.5 animate-pulse rounded bg-zinc-200" style={{ width: w + '%' }} />)}
            </div>
          ) : (
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{description}</p>
          )}
        </section>
        {specs.length > 0 && (
          <section>
            <h3 className="mb-1.5 text-base font-bold">Характеристики</h3>
            <dl className="divide-y divide-line rounded-2xl ring-1 ring-line">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-3.5 py-2.5 text-sm">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <Reviews p={p} />
        <div className="h-4 md:hidden" />
      </div>
    </div>
  );
}

function SizeCalc({ p, onPick }) {
  const [h, setH] = useState('');
  const [w, setW] = useState('');
  const [foot, setFoot] = useState('');
  const shoes = p.sizeType === 'shoes';
  const raw = shoes ? recommendShoes(foot) : recommendClothes(h, w, p.category === 'women' ? 'women' : 'men');
  const rec = nearestSize(raw, p.sizes);
  return (
    <div className="mt-3 rounded-2xl bg-paper p-4 ring-1 ring-line">
      <div className="mb-3 flex items-center gap-2 font-semibold"><Ruler size={18} className="text-brand-700" /> Калькулятор розміру</div>
      {shoes ? (
        <Field label="Довжина стопи, см" hint="Поставте ногу на аркуш, обведіть і виміряйте від п'ятки до найдовшого пальця">
          <input id="calc-foot" type="number" inputMode="decimal" step="0.5" value={foot} onChange={(e) => setFoot(e.target.value)} placeholder="напр. 27" className={inputCls} />
        </Field>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Зріст, см"><input id="calc-h" type="number" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} placeholder="180" className={inputCls} /></Field>
          <Field label="Вага, кг"><input id="calc-w" type="number" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value)} placeholder="80" className={inputCls} /></Field>
        </div>
      )}
      {rec ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-brand-200">
          <div className="text-sm">
            Рекомендуємо: <b className="text-lg">{rec}</b>
            {p.outSizes?.includes(rec) && <span className="block text-xs text-sale">Цього розміру зараз немає — можна підписатися на наявність</span>}
            {raw !== rec && <span className="block text-xs text-ink-soft">Найближчий доступний до {raw}</span>}
          </div>
          <Btn variant="soft" onClick={() => onPick(rec)}><Check size={17} /> Обрати</Btn>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">Введіть дані — підкажемо розмір за таблицею постачальника.</p>
      )}
    </div>
  );
}

function WaitlistForm({ p, size, defaultPhone, addWaitlist, toast }) {
  const [phone, setPhone] = useState(defaultPhone || '+380');
  const [sent, setSent] = useState(false);
  useEffect(() => setSent(false), [size]);
  const submit = (e) => {
    e.preventDefault();
    const n = normPhone(phone);
    if (!isPhone(n)) return toast('Введіть номер у форматі +380XXXXXXXXX', 'err');
    addWaitlist({ productId: p.id, productTitle: p.title, size: size || '', phone: n });
    setSent(true);
    toast('Повідомимо, щойно товар з’явиться');
  };
  if (sent)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
        <Check size={20} /> Запит збережено. Надішлемо SMS/Viber, коли {size ? `розмір ${size}` : 'товар'} знову буде в наявності.
      </div>
    );
  return (
    <form onSubmit={submit} className="rounded-2xl bg-sale-soft p-4">
      <div className="mb-2 flex items-center gap-2 font-semibold text-sale">
        <Bell size={18} /> {p.stock === 'out' ? 'Товару немає в наявності' : `Розміру ${size} немає в наявності`}
      </div>
      <p className="mb-3 text-sm text-ink-soft">Залиште номер — повідомимо першим, коли постачальник завезе.</p>
      <div className="flex gap-2">
        <input id="waitlist-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} aria-label="Номер телефону" />
        <Btn type="submit" variant="sale" className="shrink-0">Повідомити</Btn>
      </div>
    </form>
  );
}

function AskMessenger({ p, size, color }) {
  const { settings, toast } = useStore();
  const msg = `Вітаю! Питання щодо товару «${p.title}» (арт. ${p.sku})${size ? `, розмір ${size}` : ''}${color ? `, колір ${color}` : ''}, ціна ${money(effPrice(p))}.`;
  const onAsk = async () => {
    const ok = await copyText(msg);
    toast(ok ? 'Текст питання скопійовано — вставте в чат' : 'Не вдалося скопіювати', ok ? 'info' : 'err');
  };
  const vNum = settings.viber.replace(/\D/g, '');
  return (
    <div className="grid grid-cols-2 gap-2">
      <a href={`https://t.me/${settings.telegram}`} target="_blank" rel="noreferrer" onClick={onAsk}
        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#229ED9] px-3 text-sm font-semibold text-white">
        <Send size={17} /> Запитати в Telegram
      </a>
      <a href={`viber://chat?number=%2B${vNum}`} onClick={onAsk}
        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#7360F2] px-3 text-sm font-semibold text-white">
        <MessageCircle size={17} /> Запитати у Viber
      </a>
      <p className="col-span-2 flex items-center gap-1.5 text-xs text-ink-soft">
        <Copy size={12} /> Питання з назвою й артикулом копіюється автоматично · Viber: {settings.viber}
      </p>
    </div>
  );
}

function BundleBlock({ p, bundle, size, color }) {
  const { addToCart, toast, setCartOpen, openProduct } = useStore();
  const [bSize, setBSize] = useState('');
  const total = effPrice(p) + effPrice(bundle);
  const bundlePrice = Math.round(total * 0.9);
  const bundleOut = bundle.stock === 'out' || p.stock === 'out';
  const add = () => {
    if (p.sizes?.length && !size) return toast(`Оберіть розмір для «${p.title}» вище`, 'info');
    if (bundle.sizes?.length && !bSize) return toast(`Оберіть розмір для «${bundle.title}»`, 'info');
    const b = 'b' + Date.now().toString(36);
    addToCart(p, { size, color, bundle: b });
    addToCart(bundle, { size: bSize, color: bundle.colors?.[0] || '', bundle: b });
    toast('Комплект додано зі знижкою 10%');
    openProduct(null);
    setCartOpen(true);
  };
  return (
    <section className="rounded-2xl p-4 ring-2 ring-brand-200">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold"><Package size={18} className="text-brand-700" /> Разом дешевше</h3>
        <span className="rounded-full bg-brand-700 px-2.5 py-0.5 text-xs font-bold text-white">-10%</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl"><ProductImage size="sm" product={p} color={color} /></div>
        <Plus size={18} className="shrink-0 text-ink-soft" />
        <button type="button" onClick={() => openProduct(bundle.id)} className="h-16 w-16 shrink-0 overflow-hidden rounded-xl"><ProductImage size="sm" product={bundle} /></button>
        <div className="ml-1 min-w-0">
          <div className="truncate text-sm font-medium">+ {bundle.title}</div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-brand-700">{money(bundlePrice)}</span>
            <span className="text-sm text-ink-soft line-through">{money(total)}</span>
          </div>
        </div>
      </div>
      {bundle.sizes?.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-ink-soft">Розмір 2-го товару:</span>
          {bundle.sizes.map((s) => (
            <button key={s} type="button" disabled={bundle.outSizes?.includes(s)} onClick={() => setBSize(s)}
              className={`h-9 min-w-9 rounded-lg px-2 text-xs font-semibold disabled:text-zinc-300 disabled:line-through ${bSize === s ? 'bg-ink text-white' : 'bg-paper'}`}>{s}</button>
          ))}
        </div>
      )}
      <Btn variant="soft" className="mt-3 w-full" disabled={bundleOut} onClick={add}>
        {bundleOut ? 'Комплект тимчасово недоступний' : `Додати комплект · економія ${money(total - bundlePrice)}`}
      </Btn>
    </section>
  );
}

function Reviews({ p }) {
  const { reviews, addReview, toast } = useStore();
  const list = useMemo(() => reviews.filter((r) => r.productId === p.id).sort((a, b) => b.createdAt - a.createdAt), [reviews, p.id]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [rating, setRating] = useState(5);
  const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim() || text.trim().length < 5) return toast("Вкажіть ім'я та кілька слів про товар", 'err');
    addReview({ productId: p.id, name: name.trim(), text: text.trim(), rating });
    setName(''); setText(''); setRating(5); setOpen(false);
    toast('Дякуємо за відгук!');
  };
  return (
    <section id="reviews" className="scroll-mt-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-base font-bold">Відгуки {list.length > 0 && <span className="font-medium text-ink-soft">· {avg.toFixed(1)} ★</span>}</h3>
        <Btn variant="ghost" className="!min-h-9 !px-3 !text-sm" onClick={() => setOpen((v) => !v)}>{open ? 'Скасувати' : 'Написати відгук'}</Btn>
      </div>
      {open && (
        <form onSubmit={submit} className="mb-3 space-y-3 rounded-2xl bg-paper p-4">
          <div className="flex items-center gap-2 text-sm">Оцінка: <Stars value={rating} onChange={setRating} /></div>
          <input id="review-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше ім'я" className={inputCls} />
          <textarea id="review-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Як вам товар? Чи підійшов розмір?" rows={3} className={inputCls} />
          <Btn type="submit" className="w-full">Опублікувати</Btn>
        </form>
      )}
      {list.length === 0 ? (
        <p className="text-sm text-ink-soft">Ще немає відгуків — будьте першим.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className="rounded-2xl bg-paper p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{r.name}</span>
                <span className="text-xs text-ink-soft">{fmtDate(r.createdAt, false)}</span>
              </div>
              <Stars value={r.rating} size={13} />
              <p className="mt-1 text-sm text-ink-soft">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
