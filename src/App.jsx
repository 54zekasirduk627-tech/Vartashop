import React, { useEffect, useState } from 'react';
import { Header, BottomNav, Logo } from './components/Header.jsx';
import { Catalog } from './components/Catalog.jsx';
import { ProductModal } from './components/ProductModal.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { Cabinet } from './components/Cabinet.jsx';
import { Admin } from './admin/Admin.jsx';
import { Toasts, ConfirmDialog } from './components/ui.jsx';
import { useStore } from './lib/store.jsx';
import { CATEGORIES } from './lib/utils.js';

// Простий роутинг на hash: #cabinet, #admin, #favs, #sale, #military …
const VIEWS = ['cabinet', 'admin', 'favs'];
function readHash() {
  const h = (location.hash || '').slice(1);
  if (VIEWS.includes(h)) return { view: h, category: 'all' };
  if (CATEGORIES.some((c) => c.id === h)) return { view: 'shop', category: h };
  return { view: 'shop', category: 'all' };
}

export default function App() {
  const { settings } = useStore();
  const [{ view, category }, setRoute] = useState(readHash);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const on = () => setRoute(readHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  const setHash = (h) => {
    const want = h === 'all' || h === 'shop' ? '' : '#' + h;
    try {
      if (location.hash !== want) history.replaceState(null, '', location.pathname + location.search + want);
    } catch { /* sandbox */ }
  };
  const go = (v) => {
    setRoute((r) => ({ view: v, category: v === 'shop' ? r.category : 'all' }));
    setHash(v === 'shop' ? category : v);
    window.scrollTo({ top: 0 });
  };
  const setCategory = (c) => {
    setRoute({ view: 'shop', category: c });
    setHash(c);
  };

  return (
    <div className="min-h-dvh">
      <Header view={view} go={go} search={search} setSearch={setSearch} setCategory={setCategory} />
      <main>
        {view === 'shop' && <Catalog category={category} setCategory={setCategory} search={search} />}
        {view === 'favs' && <Catalog category="all" setCategory={setCategory} search="" onlyFavs />}
        {view === 'cabinet' && <Cabinet />}
        {view === 'admin' && <Admin />}
      </main>
      <footer className="hidden border-t border-line bg-white md:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-ink-soft">
          <Logo onClick={() => setCategory('all')} />
          <span>Telegram: @{settings.telegram} · Viber: {settings.viber}</span>
          <span>Пн–Сб 9:00–19:00 · Відправка щодня до 17:00</span>
        </div>
      </footer>
      <BottomNav view={view} go={go} category={category} setCategory={setCategory} />
      <ProductModal />
      <CartDrawer go={go} />
      <ConfirmDialog />
      <Toasts />
    </div>
  );
}
