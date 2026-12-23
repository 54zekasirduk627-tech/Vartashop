// ───────── Адаптер Supabase (заготовка для переходу з LocalStorage) ─────────
// 1) npm i @supabase/supabase-js
// 2) .env:  VITE_SUPABASE_URL=...  VITE_SUPABASE_ANON_KEY=...
// 3) Виконайте supabase/schema.sql
// 4) У src/lib/store.jsx замініть `const adapter = localAdapter` на роботу з цим адаптером
//    (loadAll — асинхронний, тож стан ініціалізуйте порожнім і заповніть у useEffect).
//
// Файл не імпортується в демо-збірку, тому залежність не потрібна, поки ви не перейдете на Supabase.

import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

const snake = (s) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const mapKeys = (o, fn) =>
  Array.isArray(o) ? o.map((x) => mapKeys(x, fn))
  : o && typeof o === 'object' && !(o instanceof Date)
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [fn(k), mapKeys(v, fn)]))
    : o;
const toDb = (o) => mapKeys(o, snake);
const fromDb = (o) => mapKeys(o, camel);

// Ключі таблиць
const PK = { products: 'id', customers: 'phone', orders: 'id', waitlist: 'id', reviews: 'id' };

export const supabaseAdapter = {
  async loadAll({ admin = false } = {}) {
    const q = (t) => supabase.from(t).select('*').then(({ data, error }) => { if (error) throw error; return fromDb(data); });
    const [products, reviews, settingsRows] = await Promise.all([
      q(admin ? 'products' : 'products_public'),
      q('reviews'),
      q('settings'),
    ]);
    const [customers, orders, waitlist] = admin
      ? await Promise.all([q('customers'), q('orders'), q('waitlist')])
      : [[], [], []];
    return { products, reviews, customers, orders, waitlist, settings: settingsRows[0] };
  },

  async upsert(table, row) {
    const { data, error } = await supabase.from(table).upsert(toDb(row), { onConflict: PK[table] }).select().single();
    if (error) throw error;
    return fromDb(data);
  },

  async remove(table, id) {
    const { error } = await supabase.from(table).delete().eq(PK[table], id);
    if (error) throw error;
  },

  async updateSettings(patch) {
    const { error } = await supabase.from('settings').update(toDb(patch)).eq('id', 1);
    if (error) throw error;
  },

  // Гостьове оформлення: ціни рахує сервер (функція place_order у schema.sql)
  async placeOrder({ phone, customer, items, payment, promoCode, comment }) {
    const { data, error } = await supabase.rpc('place_order', {
      p_phone: phone,
      p_customer: toDb(customer),
      p_items: items.map((i) => ({ product_id: i.productId, size: i.size, color: i.color, qty: i.qty, bundle: i.bundle || '' })),
      p_payment: payment,
      p_promo: promoCode || '',
      p_comment: comment || '',
    });
    if (error) throw error;
    return data[0]; // { order_number, order_total }
  },

  async lookupCustomer(phone) {
    const { data } = await supabase.rpc('lookup_customer', { p_phone: phone });
    return data?.[0] ? fromDb(data[0]) : null;
  },

  async addWaitlist(w) {
    const { error } = await supabase.from('waitlist').insert(toDb(w));
    if (error && error.code !== '23505') throw error; // дубль — ігноруємо
  },

  async addReview(r) {
    const { error } = await supabase.from('reviews').insert(toDb(r));
    if (error) throw error;
  },

  // Вхід покупця за номером (SMS OTP) та адміна (email + пароль)
  sendOtp: (phone) => supabase.auth.signInWithOtp({ phone }),
  verifyOtp: (phone, token) => supabase.auth.verifyOtp({ phone, token, type: 'sms' }),
  adminLogin: (email, password) => supabase.auth.signInWithPassword({ email, password }),
};
