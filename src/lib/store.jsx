import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { localAdapter, device, TABLES, seedFrom, loadCatalog, emptyEdits } from './db.js';
import { uid, customerTag, priceByRule, expandPics, NEW_DAYS } from './utils.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const adapter = localAdapter;

export function StoreProvider({ children }) {
  const [db, setDb] = useState(() => adapter.loadAll());
  const [catalog, setCatalog] = useState(null); // { products, generatedAt, ... } з data/catalog.json
  const [catalogError, setCatalogError] = useState('');
  const [cart, setCart] = useState(() => device.get('cart', []));
  const [favs, setFavs] = useState(() => device.get('favs', []));
  const [me, setMeState] = useState(() => device.get('me', ''));
  const [promo, setPromo] = useState(() => device.get('promo', ''));
  const [cartOpen, setCartOpen] = useState(false);
  const [productId, setProductId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const prev = useRef(db);

  const fetchCatalog = useCallback(() => {
    setCatalogError('');
    loadCatalog().then(setCatalog).catch(() => setCatalogError('Не вдалося завантажити каталог. Перевірте інтернет і спробуйте ще раз.'));
  }, []);
  useEffect(fetchCatalog, [fetchCatalog]);

  const markup = db.settings.markup;
  const { edits, deleted } = db.productEdits || emptyEdits();

  // Каталог постачальника + ціни за правилом + правки власника
  const products = useMemo(() => {
    if (!catalog) return [];
    const base = catalog.picBase || '';
    const del = new Set(deleted);
    const now = Date.now();
    const firstSync = catalog.firstSync || 0;
    const hideBrands = db.settings.hideBrands !== false;
    const fromCatalog = catalog.products
      .filter((p) => !del.has(p.id) && !(hideBrands && p.brand && !edits[p.id]))
      .map((p) => {
        const q = expandPics(p, base);
        const e = edits[p.id];
        if (e) {
          // правки власника + свіжі залишки й дроп-ціна з фіду
          const live = { ...e, dropPrice: q.dropPrice, supplierOld: q.supplierOld, stock: q.stock, qty: q.qty, sizes: q.sizes, outSizes: q.outSizes, fromCatalog: true };
          return e.manualPrice ? live : { ...live, ...priceByRule(live, markup) };
        }
        const isNew = q.firstSeen > firstSync + 3600000 && now - q.firstSeen < NEW_DAYS * 86400000;
        return { ...q, ...priceByRule(q, markup), isNew, fromCatalog: true, createdAt: q.firstSeen };
      });
    const ids = new Set(catalog.products.map((p) => p.id));
    const custom = Object.values(edits).filter((p) => !ids.has(p.id) && !del.has(p.id));
    return [...custom.sort((a, b) => b.createdAt - a.createdAt), ...fromCatalog];
  }, [catalog, edits, deleted, markup, db.settings.hideBrands]);

  // Перший запуск: будуємо демо-замовлення й клієнтів із реальних товарів каталогу
  useEffect(() => {
    if (!db.needsSeed || !products.length) return;
    const seeded = seedFrom(products.filter((p) => p.fromCatalog));
    const nextNo = Math.max(0, ...seeded.orders.map((o) => o.number)) + 1;
    const settings = { ...db.settings, nextOrderNo: Math.max(db.settings.nextOrderNo || 0, nextNo) };
    adapter.saveSeed({ ...seeded, settings });
    prev.current = { ...db, ...seeded, settings, needsSeed: false };
    setDb(prev.current);
  }, [db.needsSeed, products.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Зберігаємо лише змінені таблиці
  useEffect(() => {
    if (db.needsSeed) return;
    [...TABLES, 'settings'].forEach((t) => {
      if (prev.current[t] !== db[t]) adapter.saveTable(t, db[t]);
    });
    prev.current = db;
  }, [db]);
  useEffect(() => { device.set('cart', cart); }, [cart]);
  useEffect(() => { device.set('favs', favs); }, [favs]);
  useEffect(() => { device.set('me', me); }, [me]);
  useEffect(() => { device.set('promo', promo); }, [promo]);

  const toast = useCallback((text, type = 'ok') => {
    const id = uid();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const confirm = useCallback(
    (text, okLabel = 'Так') => new Promise((resolve) => setConfirmState({ text, okLabel, resolve })),
    []
  );

  const patch = (table, fn) => setDb((d) => ({ ...d, [table]: fn(d[table]) }));
  const patchEdits = (fn) => patch('productEdits', (pe) => fn({ edits: { ...(pe?.edits || {}) }, deleted: [...(pe?.deleted || [])] }));

  // ── Товари (каталог не змінюємо — зберігаємо правки поверх нього)
  const saveProduct = (p) =>
    patchEdits((pe) => {
      const id = p.id || 'p' + uid();
      const { isNew, fromCatalog, ...clean } = p;
      pe.edits[id] = { ...clean, id, createdAt: p.createdAt || Date.now(), manualPrice: true };
      pe.deleted = pe.deleted.filter((x) => x !== id);
      return pe;
    });
  const deleteProduct = (id) => {
    patchEdits((pe) => {
      delete pe.edits[id];
      if (catalog?.products.some((p) => p.id === id)) pe.deleted.push(id);
      return pe;
    });
    setCart((c) => c.filter((i) => i.productId !== id));
  };
  const duplicateProduct = (id) => {
    const src = products.find((r) => r.id === id);
    if (!src) return;
    const { isNew, fromCatalog, ...clean } = src;
    const copy = { ...clean, id: 'p' + uid(), title: src.title + ' (копія)', sku: src.sku + '-C', createdAt: Date.now() };
    patchEdits((pe) => ((pe.edits[copy.id] = copy), pe));
  };
  // Скинути ручні ціни: товари постачальника знову рахуються за правилом націнки
  const repriceAll = () => {
    const ids = new Set(catalog?.products.map((p) => p.id) || []);
    let n = 0;
    patchEdits((pe) => {
      Object.keys(pe.edits).forEach((id) => {
        if (ids.has(id) && pe.edits[id].manualPrice) {
          const { price, salePrice, manualPrice, ...rest } = pe.edits[id];
          pe.edits[id] = rest;
          n++;
        }
      });
      // правка без ручної ціни → ціну рахує правило
      Object.keys(pe.edits).forEach((id) => {
        if (ids.has(id)) pe.edits[id] = { ...pe.edits[id], ...priceByRule(pe.edits[id], markup) };
      });
      return pe;
    });
    return n;
  };

  // ── Покупці (ключ — телефон)
  const upsertCustomer = (c) =>
    patch('customers', (rows) => {
      const ex = rows.find((r) => r.phone === c.phone);
      return ex ? rows.map((r) => (r.phone === c.phone ? { ...r, ...c } : r)) : [{ ...c, createdAt: Date.now() }, ...rows];
    });

  // ── Замовлення
  const createOrder = (draft) => {
    const number = db.settings.nextOrderNo;
    const order = { ...draft, id: 'o' + number, number, createdAt: Date.now(), ttn: '' };
    setDb((d) => ({
      ...d,
      orders: [order, ...d.orders],
      settings: { ...d.settings, nextOrderNo: number + 1 },
    }));
    upsertCustomer({ phone: draft.phone, ...draft.customer });
    return order;
  };
  const updateOrder = (id, p) => patch('orders', (rows) => rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const deleteOrder = (id) => patch('orders', (rows) => rows.filter((r) => r.id !== id));

  // ── Лист очікування та відгуки
  const addWaitlist = (w) => patch('waitlist', (rows) => [{ ...w, id: 'w' + uid(), createdAt: Date.now(), notified: false }, ...rows]);
  const updateWaitlist = (id, p) => patch('waitlist', (rows) => rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const deleteWaitlist = (id) => patch('waitlist', (rows) => rows.filter((r) => r.id !== id));
  const addReview = (r) => patch('reviews', (rows) => [{ ...r, id: 'r' + uid(), createdAt: Date.now() }, ...rows]);

  const updateSettings = (p) => setDb((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  const resetDemo = () => {
    const fresh = adapter.reset();
    prev.current = fresh;
    setDb(fresh); // needsSeed → демо-дані збудуються заново з каталогу
    setCart([]);
    setFavs([]);
    setPromo('');
  };

  // ── Кошик
  const addToCart = (product, { size = '', color = '', qty = 1, bundle = '' } = {}) => {
    const key = [product.id, size, color, bundle].join('|');
    setCart((c) => {
      const ex = c.find((i) => i.key === key);
      if (ex) return c.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i));
      return [...c, { key, productId: product.id, size, color, qty, bundle }];
    });
  };
  const setQty = (key, qty) =>
    setCart((c) => (qty <= 0 ? c.filter((i) => i.key !== key) : c.map((i) => (i.key === key ? { ...i, qty } : i))));
  const removeFromCart = (key) => setCart((c) => c.filter((i) => i.key !== key));
  const clearCart = () => setCart([]);
  const toggleFav = (id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  // Статистика клієнтів (CRM)
  const customerStats = useMemo(() => {
    const map = {};
    db.orders.forEach((o) => {
      const s = (map[o.phone] ||= { count: 0, ltv: 0, last: 0, refused: 0, cancelled: 0 });
      s.last = Math.max(s.last, o.createdAt);
      if (o.status === 'refused') { s.refused += 1; return; }
      if (o.status === 'cancelled') { s.cancelled += 1; return; }
      s.count += 1;
      s.ltv += o.total;
    });
    const black = new Set(db.customers.filter((c) => c.blacklisted).map((c) => c.phone));
    black.forEach((ph) => (map[ph] ||= { count: 0, ltv: 0, last: 0, refused: 0, cancelled: 0 }));
    Object.entries(map).forEach(([ph, s]) => (s.tag = black.has(ph) || s.refused ? 'Ризик' : customerTag(s.count, s.ltv)));
    return map;
  }, [db.orders, db.customers]);

  const ratings = useMemo(() => {
    const m = {};
    db.reviews.forEach((r) => {
      const x = (m[r.productId] ||= { sum: 0, n: 0 });
      x.sum += r.rating;
      x.n += 1;
    });
    Object.values(m).forEach((x) => (x.avg = x.sum / x.n));
    return m;
  }, [db.reviews]);

  const value = {
    ...db, db, products, catalog, catalogError, fetchCatalog, customerStats, ratings,
    saveProduct, deleteProduct, duplicateProduct, upsertCustomer, createOrder, updateOrder, deleteOrder,
    addWaitlist, updateWaitlist, deleteWaitlist, addReview, updateSettings, resetDemo, repriceAll,
    cart, addToCart, setQty, removeFromCart, clearCart, setCart,
    favs, toggleFav, me, setMe: setMeState, promo, setPromo,
    cartOpen, setCartOpen, productId, openProduct: setProductId,
    toast, toasts, confirm, confirmState, setConfirmState,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
