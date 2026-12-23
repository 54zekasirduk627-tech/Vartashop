// ───────── Шар даних ─────────
// Каталог товарів приходить файлом data/catalog.json (його оновлює scripts/sync_buyme_feed.py з фіду BuyMe).
// У LocalStorage лежать лише зміни власника (productEdits: правки, нові та видалені товари) і таблиці
// customers, orders, waitlist, reviews.
// Щоб перейти на Supabase: виконайте supabase/schema.sql і замініть localAdapter
// на supabaseAdapter із src/lib/supabaseAdapter.js (API однаковий: loadAll / saveTable).

import { seedCustomers, seedOrders, seedReviews, seedWaitlist, defaultSettings } from './seed.js';

export const TABLES = ['productEdits', 'customers', 'orders', 'waitlist', 'reviews'];
export const emptyEdits = () => ({ edits: {}, deleted: [] });
const PREFIX = 'opora_db_';
const VERSION = '6';

const ls = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('LocalStorage недоступний або переповнений', e);
      return false;
    }
  },
  del(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  },
};

// Демо-дані (клієнти, замовлення, відгуки) будуються з реальних товарів каталогу
export function seedFrom(products) {
  const customers = seedCustomers();
  return {
    productEdits: emptyEdits(),
    customers,
    orders: seedOrders(products, customers),
    waitlist: seedWaitlist(products),
    reviews: seedReviews(products),
  };
}

export const localAdapter = {
  // Повертає збережені таблиці або { needsSeed: true }, якщо демо-даних ще немає
  loadAll() {
    const settings = { ...defaultSettings(), ...ls.get(PREFIX + 'settings', {}) };
    if (ls.get(PREFIX + 'version') !== VERSION) return { needsSeed: true, settings, productEdits: emptyEdits(), customers: [], orders: [], waitlist: [], reviews: [] };
    const data = { settings };
    TABLES.forEach((t) => (data[t] = ls.get(PREFIX + t, t === 'productEdits' ? emptyEdits() : [])));
    return data;
  },
  saveSeed(data) {
    Object.entries(data).forEach(([t, rows]) => ls.set(PREFIX + t, rows));
    ls.set(PREFIX + 'version', VERSION);
  },
  saveTable(table, rows) {
    return ls.set(PREFIX + table, rows);
  },
  reset() {
    [...TABLES, 'settings', 'version', 'products'].forEach((t) => ls.del(PREFIX + t));
    return this.loadAll();
  },
};

const catalogUrl = 'data/catalog.json';
export async function loadCatalog() {
  const r = await fetch(catalogUrl, { cache: 'no-cache' });
  if (!r.ok) throw new Error('catalog ' + r.status);
  return r.json();
}
const detailsCache = {};
export function loadDetails(id) {
  return (detailsCache[id] ||= fetch(`data/d/${id}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
}

// Дані конкретного пристрою (кошик, улюблені, «хто я»)
export const device = {
  get: (k, f) => ls.get('opora_dev_' + k, f),
  set: (k, v) => ls.set('opora_dev_' + k, v),
};
