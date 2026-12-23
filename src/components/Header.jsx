import React, { useMemo, useRef, useState } from 'react';
import { Search, Flame, User, LayoutDashboard, ShoppingBag, Heart, X, Home, Truck } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { ProductImage, IconBtn } from './ui.jsx';
import { money, effPrice, calcCart } from '../lib/utils.js';

export const DEFAULT_LOGO = 'brand/vartashop-logo.jpg';

// Знак (щит) — для квадратних місць: адмінка, вхід
export function LogoMark({ size = 40 }) {
  const { settings } = useStore();
  if (settings.logo)
    return <img src={settings.logo} alt={settings.shopName} style={{ height: size, maxWidth: size * 3.2 }} className="w-auto shrink-0 rounded-xl object-contain" />;
  return (
    <span className="grid shrink-0 place-items-center rounded-xl bg-sun text-brand-700" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 2.5 4.5 5.3v5.9c0 4.7 3.1 8.8 7.5 10.3 4.4-1.5 7.5-5.6 7.5-10.3V5.3z" />
        <path d="M12 7.5v8M8 11.5h8" strokeWidth="3.2" />
      </svg>
    </span>
  );
}

// Повний логотип у шапці: власний (з налаштувань) або фірмовий VartaShop
export function Logo({ onClick }) {
  const { settings } = useStore();
  const [broken, setBroken] = useState(false);
  const src = settings.logo || DEFAULT_LOGO;
  return (
    <button type="button" onClick={onClick} className="flex shrink-0 items-center" aria-label={`${settings.shopName} — на головну`}>
      {!broken ? (
        <img src={src} alt={settings.shopName} onError={() => setBroken(true)} className="h-10 w-auto rounded-xl object-contain sm:h-11" />
      ) : (
        <span className="flex items-center gap-2.5">
          <LogoMark />
          <span className="text-xl font-extrabold tracking-tight text-brand-700">{settings.shopName}</span>
        </span>
      )}
    </button>
  );
}

export function Header({ view, go, search, setSearch, setCategory }) {
  const { products, cart, setCartOpen, openProduct, favs, settings, promo } = useStore();
  const [focus, setFocus] = useState(false);
  const inputRef = useRef(null);
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const totals = calcCart(cart, products, settings, promo);

  const hits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return products.filter((p) => (p.title + ' ' + p.sku).toLowerCase().includes(q)).slice(0, 5);
  }, [search, products]);

  const searchBox = (
    <div className="relative w-full">
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
      <input
        ref={inputRef}
        id="search"
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          if (view !== 'shop') go('shop');
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 150)}
        placeholder="Пошук: куртка, берці, худі…"
        className="h-11 w-full rounded-2xl border border-line bg-paper pl-10 pr-10 text-base outline-none transition focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100"
        aria-label="Живий пошук товарів"
      />
      {search && (
        <button
          type="button"
          aria-label="Очистити пошук"
          onClick={() => { setSearch(''); inputRef.current?.focus(); }}
          className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-black/5"
        >
          <X size={16} />
        </button>
      )}
      {focus && hits.length > 0 && (
        <div className="absolute inset-x-0 top-12 z-40 overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
          {hits.map((p) => (
            <button
              key={p.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { openProduct(p.id); setFocus(false); }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-brand-50"
            >
              <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg"><ProductImage size="sm" product={p} /></span>
              <span className="flex-1 truncate text-sm">{p.title}</span>
              <span className="text-sm font-bold">{money(effPrice(p))}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const NavBtn = ({ icon: Icon, label, onClick, active, accent, badge }) => (
    <button
      type="button"
      onClick={onClick}
      className={`relative hidden h-11 items-center gap-2 rounded-2xl px-3.5 text-sm font-semibold transition md:inline-flex ${
        accent ? 'bg-sale-soft text-sale hover:bg-sale/15' : active ? 'bg-brand-50 text-brand-800' : 'hover:bg-black/5'
      }`}
    >
      <Icon size={19} />
      <span className="hidden lg:inline">{label}</span>
      {badge > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[11px] font-bold text-white">
          {badge}
        </span>
      )}
    </button>
  );

  return (
    <>
      <div className="sun-bar">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-center text-[13px] font-semibold">
          <Truck size={15} className="shrink-0" />
          Безкоштовна доставка від {money(settings.freeShippingFrom)}<span className="hidden sm:inline"> · відправка в день замовлення</span>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2.5 md:gap-3">
          <Logo onClick={() => { go('shop'); setCategory('all'); setSearch(''); }} />
          <div className="mx-2 hidden flex-1 md:block">{searchBox}</div>
          <div className="ml-auto flex items-center gap-1">
            <NavBtn icon={Flame} label="Акції" accent onClick={() => { go('shop'); setCategory('sale'); }} />
            <NavBtn icon={Heart} label="Улюблене" active={view === 'favs'} badge={favs.length} onClick={() => go('favs')} />
            <NavBtn icon={User} label="Мій кабінет" active={view === 'cabinet'} onClick={() => go('cabinet')} />
            <IconBtn label="Адмін-панель" onClick={() => go('admin')} className={view === 'admin' ? 'bg-brand-50 text-brand-800' : ''}>
              <LayoutDashboard size={20} />
            </IconBtn>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex h-11 items-center gap-2 rounded-2xl bg-ink px-3.5 text-sm font-semibold text-white transition hover:bg-black"
              aria-label={`Кошик, товарів: ${count}`}
            >
              <ShoppingBag size={19} />
              <span className="hidden sm:inline">{count ? money(totals.total) : 'Кошик'}</span>
              {count > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[11px] font-bold">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="px-4 pb-2.5 md:hidden">{searchBox}</div>
      </header>
    </>
  );
}

// Нижня навігація як у мобільному додатку
export function BottomNav({ view, go, category, setCategory }) {
  const { cart, setCartOpen, favs } = useStore();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const items = [
    { id: 'home', label: 'Головна', icon: Home, active: view === 'shop' && category !== 'sale', on: () => { go('shop'); setCategory('all'); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
    { id: 'sale', label: 'Акції', icon: Flame, active: view === 'shop' && category === 'sale', on: () => { go('shop'); setCategory('sale'); window.scrollTo({ top: 0 }); } },
    { id: 'favs', label: 'Улюблене', icon: Heart, active: view === 'favs', on: () => go('favs'), badge: favs.length },
    { id: 'me', label: 'Кабінет', icon: User, active: view === 'cabinet', on: () => go('cabinet') },
    { id: 'cart', label: 'Кошик', icon: ShoppingBag, on: () => setCartOpen(true), badge: count },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="grid grid-cols-5">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={it.on}
            className={`relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              it.active ? 'text-brand-700' : it.id === 'sale' ? 'text-sale' : 'text-ink-soft'
            }`}
          >
            <it.icon size={22} strokeWidth={it.active ? 2.4 : 2} />
            {it.label}
            {it.badge > 0 && (
              <span className="absolute left-1/2 top-2 ml-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-white">
                {it.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </nav>
  );
}
