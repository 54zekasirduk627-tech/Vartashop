import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, ShoppingBag, Bell, Flame, Truck, ShieldCheck, RotateCcw, SearchX, ArrowUpDown, SlidersHorizontal, X, LayoutGrid, Shield, Shirt, Sparkles, Home as HomeIcon, Check, Backpack, Images, RefreshCw } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { ProductImage, Price, Stars, Btn, inputCls } from './ui.jsx';
import { CATEGORIES, isOnSale, salePct, effPrice, colorHex, shippingNote, CLOTH_ORDER } from '../lib/utils.js';

export function ProductCard({ p }) {
  const { addToCart, toast, favs, toggleFav, openProduct, ratings } = useStore();
  const [size, setSize] = useState('');
  const [color, setColor] = useState(p.colors?.[0] || '');
  const [needSize, setNeedSize] = useState(false);
  const fav = favs.includes(p.id);
  const out = p.stock === 'out';
  const r = ratings[p.id];
  const okSizes = (p.sizes || []).filter((s) => !p.outSizes?.includes(s));
  const sizeOut = size && p.outSizes?.includes(size);

  const add = () => {
    if (out || sizeOut) return openProduct(p.id);
    if (p.sizes?.length && !size) {
      setNeedSize(true);
      toast('Оберіть розмір', 'info');
      return;
    }
    addToCart(p, { size, color });
    toast('Додано в кошик');
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-line transition hover:shadow-lg">
      <div className="relative">
        <button type="button" onClick={() => openProduct(p.id)} className="block aspect-[4/5] w-full overflow-hidden" aria-label={'Відкрити ' + p.title}>
          <ProductImage size="sm" product={p} color={color} className={`transition duration-300 group-hover:scale-[1.03] ${out ? 'opacity-50 grayscale' : ''}`} />
        </button>
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {[
            isOnSale(p) && <span key="s" className="rounded-full bg-sale px-2 py-0.5 text-xs font-bold text-white">-{salePct(p)}%</span>,
            p.isNew && <span key="n" className="rounded-full bg-sun px-2 py-0.5 text-xs font-bold text-brand-800">Новинка</span>,
            p.hit && <span key="h" className="rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-white">Хіт</span>,
            out && <span key="o" className="rounded-full bg-zinc-600 px-2 py-0.5 text-xs font-bold text-white">Немає в наявності</span>,
          ].filter(Boolean).slice(0, 2)}
        </div>
        {p.images?.length > 1 && (
          <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
            <Images size={12} /> {p.images.length}
          </span>
        )}
        <button
          type="button"
          onClick={() => toggleFav(p.id)}
          aria-label={fav ? 'Прибрати з улюблених' : 'В улюблене'}
          aria-pressed={fav}
          className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur"
        >
          <Heart size={19} className={fav ? 'fill-sale text-sale' : 'text-ink'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <button type="button" onClick={() => openProduct(p.id)} className="text-left">
          <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug sm:text-[15px]">{p.title}</h3>
        </button>
        {r && (
          <div className="flex items-center gap-1 text-xs text-ink-soft">
            <Stars value={r.avg} size={12} /> {r.n}
          </div>
        )}
        <Price product={p} />
        {p.stock === 'low' && !out && <div className="-mt-1 text-xs font-semibold text-warn">Залишилось мало</div>}

        {p.colors?.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Колір">
            {p.colors.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                title={c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full ring-offset-2 transition ${color === c ? 'ring-2 ring-brand-600' : 'ring-1 ring-black/15'}`}
                style={{ background: colorHex(c) }}
              />
            ))}
          </div>
        )}
        {okSizes.length > 0 && !out && (
          <div className={`flex flex-wrap gap-1 rounded-xl ${needSize && !size ? 'animate-pulse ring-2 ring-sale/50' : ''}`} role="radiogroup" aria-label="Розмір">
            {okSizes.slice(0, 6).map((s) => {
              const na = false;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={size === s}
                  onClick={() => { setSize(s); setNeedSize(false); }}
                  className={`h-8 min-w-8 rounded-lg px-1.5 text-xs font-semibold transition ${
                    size === s ? 'bg-ink text-white' : na ? 'bg-zinc-100 text-zinc-400 line-through' : 'bg-paper hover:bg-brand-50'
                  }`}
                >
                  {s}
                </button>
              );
            })}
            {okSizes.length > 6 && (
              <button type="button" onClick={() => openProduct(p.id)} className="h-8 rounded-lg px-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">+{okSizes.length - 6}</button>
            )}
          </div>
        )}

        <div className="mt-auto pt-1">
          {out || sizeOut ? (
            <Btn variant="ghost" className="w-full !text-sm" onClick={() => openProduct(p.id)}>
              <Bell size={17} /> Повідомити про наявність
            </Btn>
          ) : (
            <Btn className="w-full !text-sm" onClick={add}>
              <ShoppingBag size={17} /> В кошик
            </Btn>
          )}
        </div>
      </div>
    </article>
  );
}

const SORTS = [
  { id: 'pop', label: 'Популярні' },
  { id: 'cheap', label: 'Спочатку дешевші' },
  { id: 'exp', label: 'Спочатку дорожчі' },
  { id: 'disc', label: 'Найбільша знижка' },
  { id: 'new', label: 'Новинки' },
];
const CAT_ICONS = { all: LayoutGrid, sale: Flame, military: Shield, men: Shirt, women: Sparkles, bags: Backpack, home: HomeIcon };
const PAGE = 20;

// Автопідвантаження наступної сторінки при прокрутці
function LoadMore({ onMore, left }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && onMore(), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [onMore]);
  return (
    <div ref={ref} className="mt-6 text-center">
      <Btn variant="ghost" onClick={onMore}>Показати ще · {left}</Btn>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" aria-label="Завантаження каталогу">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
          <div className="aspect-[4/5] animate-pulse bg-zinc-100" />
          <div className="space-y-2 p-4"><div className="h-3.5 w-4/5 animate-pulse rounded bg-zinc-100" /><div className="h-5 w-1/2 animate-pulse rounded bg-zinc-100" /></div>
        </div>
      ))}
    </div>
  );
}
const emptyFilters = { min: '', max: '', sizes: [], colors: [], types: [], inStock: false, sale: false };

export function Catalog({ category, setCategory, search, onlyFavs }) {
  const { products, favs, orders, catalog, catalogError, fetchCatalog } = useStore();
  const [sort, setSort] = useState('pop');
  const [f, setF] = useState(emptyFilters);
  const [sheet, setSheet] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [category, search, f, sort]);
  const more = useCallback(() => setLimit((l) => l + PAGE), []);
  useEffect(() => setF(emptyFilters), [category]);

  const popularity = useMemo(() => {
    const m = {};
    orders.forEach((o) => o.items.forEach((i) => (m[i.productId] = (m[i.productId] || 0) + i.qty)));
    return m;
  }, [orders]);

  // База: категорія + пошук (від неї рахуємо доступні фільтри)
  const base = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyFavs) return favs.includes(p.id);
      if (category === 'sale' && !isOnSale(p)) return false;
      if (!['all', 'sale'].includes(category) && p.category !== category) return false;
      if (q && !(p.title + ' ' + p.sku + ' ' + p.description).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, category, search, favs, onlyFavs]);

  const facets = useMemo(() => {
    const order = CLOTH_ORDER;
    const sizes = [...new Set(base.flatMap((p) => p.sizes || []))].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (!isNaN(a) && !isNaN(b)) return a - b;
      return ia >= 0 ? -1 : ib >= 0 ? 1 : a.localeCompare(b);
    });
    const colors = [...new Set(base.flatMap((p) => p.colors || []))];
    const typeCount = {};
    base.forEach((p) => p.subcategory && (typeCount[p.subcategory] = (typeCount[p.subcategory] || 0) + 1));
    const types = Object.entries(typeCount).sort((a, b) => b[1] - a[1]);
    const prices = base.map(effPrice);
    return { sizes, colors, types, min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 };
  }, [base]);

  const list = useMemo(() => {
    const l = base.filter((p) => {
      const e = effPrice(p);
      if (f.min && e < +f.min) return false;
      if (f.max && e > +f.max) return false;
      if (f.inStock && p.stock === 'out') return false;
      if (f.sale && !isOnSale(p)) return false;
      if (f.sizes.length && !f.sizes.some((s) => p.sizes?.includes(s) && !p.outSizes?.includes(s))) return false;
      if (f.colors.length && !f.colors.some((c) => p.colors?.includes(c))) return false;
      if (f.types.length && !f.types.includes(p.subcategory)) return false;
      return true;
    });
    const stockRank = (p) => (p.stock === 'out' ? 1 : 0);
    const by = {
      pop: (a, b) => (b.hit - a.hit) || (popularity[b.id] || 0) - (popularity[a.id] || 0),
      cheap: (a, b) => effPrice(a) - effPrice(b),
      exp: (a, b) => effPrice(b) - effPrice(a),
      disc: (a, b) => salePct(b) - salePct(a),
      new: (a, b) => b.createdAt - a.createdAt,
    }[sort];
    return [...l].sort((a, b) => stockRank(a) - stockRank(b) || by(a, b));
  }, [base, f, sort, popularity]);

  const catCount = (id) =>
    id === 'all' ? products.length : id === 'sale' ? products.filter(isOnSale).length : products.filter((p) => p.category === id).length;
  const visibleCats = CATEGORIES.filter((c) => c.id === 'all' || catCount(c.id) > 0);
  const activeCount = f.sizes.length + f.colors.length + f.types.length + (f.min ? 1 : 0) + (f.max ? 1 : 0) + (f.inStock ? 1 : 0) + (f.sale ? 1 : 0);
  const saleCount = products.filter(isOnSale).length;
  const title = onlyFavs ? 'Улюблене' : search ? `Пошук: «${search}»` : CATEGORIES.find((c) => c.id === category)?.label;
  const toggle = (k, v) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const chips = [
    ...(f.sale ? [['Зі знижкою', () => setF((x) => ({ ...x, sale: false }))]] : []),
    ...(f.inStock ? [['В наявності', () => setF((x) => ({ ...x, inStock: false }))]] : []),
    ...(f.min || f.max ? [[`${f.min || facets.min}–${f.max || facets.max} ₴`, () => setF((x) => ({ ...x, min: '', max: '' }))]] : []),
    ...f.types.map((t) => [t, () => toggle('types', t)]),
    ...f.sizes.map((s) => [`Розмір ${s}`, () => toggle('sizes', s)]),
    ...f.colors.map((c) => [c, () => toggle('colors', c)]),
  ];

  const filtersPanel = (
    <FiltersPanel f={f} setF={setF} facets={facets} toggle={toggle} category={category} setCategory={setCategory} catCount={catCount} onlyFavs={onlyFavs} visibleCats={visibleCats} />
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-4 md:pb-16">
      {!onlyFavs && category === 'all' && !search && <Hero saleCount={saleCount} onSale={() => setCategory('sale')} />}
      {!onlyFavs && category === 'all' && !search && (
        <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:flex">
          {visibleCats.map((c) => {
            const I = CAT_ICONS[c.id];
            return (
              <button key={c.id} type="button" onClick={() => setCategory(c.id)}
                className={`flex flex-col items-center gap-2 rounded-3xl p-3 text-center transition hover:-translate-y-0.5 hover:shadow-md lg:flex-1 ${c.id === 'sale' ? 'bg-sale-soft text-sale' : 'bg-white ring-1 ring-line'}`}>
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ${c.id === 'sale' ? 'bg-sale text-white' : 'bg-brand-50 text-brand-700'}`}><I size={24} /></span>
                <span className="text-[13px] font-semibold leading-tight">{c.label.replace(' 🔥', '')}</span>
                <span className="text-[11px] opacity-60">{catCount(c.id)} товарів</span>
              </button>
            );
          })}
        </div>
      )}
      {category === 'sale' && !search && !onlyFavs && (
        <div className="mb-4 flex items-center gap-3 rounded-3xl bg-sale px-5 py-4 text-white">
          <Flame size={30} className="shrink-0" />
          <div>
            <div className="text-xl font-extrabold">Акції тижня</div>
            <div className="text-sm opacity-90">Знижки до {Math.max(0, ...products.map(salePct))}% — поки товар є на складі постачальника</div>
          </div>
        </div>
      )}

      {!onlyFavs && (
        <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 lg:hidden">
          {visibleCats.map((c) => (
            <button key={c.id} type="button" onClick={() => setCategory(c.id)}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                category === c.id ? (c.id === 'sale' ? 'bg-sale text-white' : 'bg-brand-700 text-white')
                : c.id === 'sale' ? 'bg-sale-soft text-sale' : 'bg-white ring-1 ring-line'}`}>
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-3xl bg-white p-4 ring-1 ring-line">{filtersPanel}</div>
        </aside>

        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h1 className="w-full text-xl font-extrabold sm:mr-auto sm:w-auto sm:text-2xl">
              {title} <span className="text-base font-medium text-ink-soft">· {list.length}</span>
            </h1>
            <button type="button" onClick={() => setSheet(true)} className="relative inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-line sm:flex-none lg:hidden">
              <SlidersHorizontal size={16} /> Фільтри
              {activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-700 px-1 text-[11px] text-white">{activeCount}</span>}
            </button>
            <label className="relative flex flex-1 items-center sm:flex-none">
              <ArrowUpDown size={15} className="pointer-events-none absolute left-3 text-ink-soft" />
              <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортування"
                className="h-10 w-full appearance-none rounded-xl bg-white pl-8 pr-3 text-sm font-semibold ring-1 ring-line outline-none">
                {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {chips.map(([l, off]) => (
                <button key={l} type="button" onClick={off} className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-50 pl-3 pr-2 text-xs font-semibold text-brand-800 hover:bg-brand-100">
                  {l} <X size={14} />
                </button>
              ))}
              <button type="button" onClick={() => setF(emptyFilters)} className="h-8 px-2 text-xs font-semibold text-ink-soft underline">Скинути все</button>
            </div>
          )}

          {!catalog && !catalogError ? <SkeletonGrid /> : catalogError ? (
            <div className="grid place-items-center gap-3 rounded-3xl bg-white py-16 text-center ring-1 ring-line">
              <p className="font-semibold">{catalogError}</p>
              <Btn variant="soft" onClick={fetchCatalog}><RefreshCw size={17} /> Спробувати ще раз</Btn>
            </div>
          ) : list.length ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {list.slice(0, limit).map((p) => <ProductCard key={p.id} p={p} />)}
              </div>
              {list.length > limit && <LoadMore onMore={more} left={list.length - limit} />}
            </>
          ) : (
            <div className="grid place-items-center gap-2 rounded-3xl bg-white py-16 text-center ring-1 ring-line">
              <SearchX size={40} className="text-ink-soft" />
              <p className="font-semibold">{onlyFavs ? 'Тут поки порожньо' : 'Нічого не знайдено'}</p>
              <p className="text-sm text-ink-soft">{onlyFavs ? 'Натисніть ♡ на товарі, щоб зберегти його' : 'Спробуйте змінити фільтри або категорію'}</p>
              {activeCount > 0 && <Btn variant="soft" className="mt-2" onClick={() => setF(emptyFilters)}>Скинути фільтри</Btn>}
            </div>
          )}
        </div>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/45 anim-fade lg:hidden" onClick={() => setSheet(false)}>
          <div role="dialog" aria-modal="true" aria-label="Фільтри" onClick={(e) => e.stopPropagation()} className="anim-sheet flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-white">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="text-lg font-bold">Фільтри</h2>
              <button type="button" aria-label="Закрити" onClick={() => setSheet(false)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5"><X size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filtersPanel}</div>
            <div className="flex gap-2 border-t border-line p-4">
              <Btn variant="ghost" onClick={() => setF(emptyFilters)}>Скинути</Btn>
              <Btn className="flex-1" onClick={() => setSheet(false)}>Показати {list.length} товарів</Btn>
            </div>
          </div>
        </div>
      )}

      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        {[
          [Truck, 'Відправка в день замовлення', 'Напряму зі складу постачальника'],
          [ShieldCheck, 'Оплата при отриманні', 'Огляд товару на пошті перед оплатою'],
          [RotateCcw, 'Обмін і повернення 14 днів', 'Не підійшов розмір — замінимо'],
        ].map(([I, t, s]) => (
          <div key={t} className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-line">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><I size={22} /></span>
            <div>
              <div className="text-sm font-bold">{t}</div>
              <div className="text-xs text-ink-soft">{s}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const Sec = ({ title, children }) => (
  <section className="border-b border-line py-4 first:pt-0 last:border-0 last:pb-0">
    <h3 className="mb-2.5 text-sm font-bold">{title}</h3>
    {children}
  </section>
);
const Check2 = ({ on, label, onClick }) => (
  <button type="button" onClick={onClick} aria-pressed={on} className="flex min-h-10 w-full items-center gap-2.5 text-left text-sm">
    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 ${on ? 'bg-brand-700 ring-brand-700 text-white' : 'ring-zinc-300'}`}>{on && <Check size={14} />}</span>
    {label}
  </button>
);

function FiltersPanel({ f, setF, facets, toggle, category, setCategory, catCount, onlyFavs, visibleCats }) {
  return (
    <div>
      {!onlyFavs && (
        <Sec title="Категорії">
          <ul className="space-y-0.5">
            {visibleCats.map((c) => {
              const I = CAT_ICONS[c.id];
              const on = category === c.id;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setCategory(c.id)}
                    className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-semibold transition ${on ? (c.id === 'sale' ? 'bg-sale text-white' : 'bg-brand-700 text-white') : c.id === 'sale' ? 'text-sale hover:bg-sale-soft' : 'hover:bg-brand-50'}`}>
                    <I size={17} /> <span className="flex-1 text-left">{c.label.replace(' 🔥', '')}</span>
                    <span className={`text-xs ${on ? 'opacity-80' : 'text-ink-soft'}`}>{catCount(c.id)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Sec>
      )}
      {facets.types.length > 1 && (
        <Sec title="Тип товару">
          <ul className="space-y-0.5">
            {facets.types.slice(0, 14).map(([t, n]) => (
              <li key={t}><Check2 on={f.types.includes(t)} label={<span className="flex flex-1 justify-between gap-2"><span>{t}</span><span className="text-xs text-ink-soft">{n}</span></span>} onClick={() => toggle('types', t)} /></li>
            ))}
          </ul>
        </Sec>
      )}
      <Sec title="Ціна, ₴">
        <div className="flex items-center gap-2">
          <input id="f-min" type="number" inputMode="numeric" value={f.min} onChange={(e) => setF((x) => ({ ...x, min: e.target.value }))} placeholder={String(facets.min)} className={inputCls + ' !py-2'} aria-label="Ціна від" />
          <span className="text-ink-soft">—</span>
          <input id="f-max" type="number" inputMode="numeric" value={f.max} onChange={(e) => setF((x) => ({ ...x, max: e.target.value }))} placeholder={String(facets.max)} className={inputCls + ' !py-2'} aria-label="Ціна до" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[[0, 500], [500, 1000], [1000, 2000], [2000, '']].map(([a, b]) => (
            <button key={a} type="button" onClick={() => setF((x) => ({ ...x, min: a ? String(a) : '', max: b ? String(b) : '' }))}
              className="h-8 rounded-lg bg-paper px-2.5 text-xs font-semibold hover:bg-brand-50">{b ? `${a}–${b}` : `від ${a}`}</button>
          ))}
        </div>
      </Sec>
      <Sec title="Наявність та знижки">
        <Check2 on={f.inStock} label="Тільки в наявності" onClick={() => setF((x) => ({ ...x, inStock: !x.inStock }))} />
        <Check2 on={f.sale} label="Тільки зі знижкою" onClick={() => setF((x) => ({ ...x, sale: !x.sale }))} />
      </Sec>
      {facets.sizes.length > 0 && (
        <Sec title="Розмір">
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((s) => (
              <button key={s} type="button" onClick={() => toggle('sizes', s)} aria-pressed={f.sizes.includes(s)}
                className={`h-9 min-w-10 rounded-lg px-2 text-xs font-semibold transition ${f.sizes.includes(s) ? 'bg-ink text-white' : 'bg-paper hover:bg-brand-50'}`}>{s}</button>
            ))}
          </div>
        </Sec>
      )}
      {facets.colors.length > 0 && (
        <Sec title="Колір">
          <div className="flex flex-wrap gap-1.5">
            {facets.colors.map((c) => (
              <button key={c} type="button" onClick={() => toggle('colors', c)} aria-pressed={f.colors.includes(c)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold ring-1 transition ${f.colors.includes(c) ? 'ring-2 ring-brand-600 bg-brand-50' : 'ring-line'}`}>
                <span className="h-4 w-4 rounded-full ring-1 ring-black/15" style={{ background: colorHex(c) }} /> {c}
              </button>
            ))}
          </div>
        </Sec>
      )}
    </div>
  );
}

function Hero({ saleCount, onSale }) {
  const { products, openProduct } = useStore();
  const feat = products.find((p) => p.hit && p.stock !== 'out') || products[0];
  return (
    <section className="hero-grad relative mb-5 grid overflow-hidden rounded-[28px] text-white sm:grid-cols-[1.2fr_1fr]">
      <div className="relative z-10 flex flex-col justify-center gap-2.5 p-5 sm:gap-3 sm:p-10">
        <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">{shippingNote()}</span>
        <h2 className="text-[28px] font-extrabold leading-[1.05] sm:text-5xl">Спорядження, яке не підведе</h2>
        <p className="hidden max-w-md text-[15px] text-white/85 sm:block">
          Тактична амуніція, одяг і речі для дому від перевірених українських постачальників. Ціни без переплат — відправка напряму зі складу.
        </p>
        <div className="mt-1 flex flex-wrap gap-2">
          <Btn variant="sale" onClick={onSale}><Flame size={18} /> Акції · {saleCount}</Btn>
          {feat && <Btn variant="ghost" className="!bg-white/95" onClick={() => openProduct(feat.id)}>Хіт сезону</Btn>}
        </div>
      </div>
      {feat && (
        <button type="button" onClick={() => openProduct(feat.id)} className="relative hidden min-h-64 sm:block" aria-label={feat.title}>
          <div className="absolute inset-y-6 right-8 aspect-square overflow-hidden rounded-3xl shadow-2xl ring-4 ring-white/20">
            <ProductImage product={feat} eager />
          </div>
        </button>
      )}
    </section>
  );
}
