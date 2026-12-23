import { DEFAULT_MARKUP } from './utils.js';
// ───────── Стартові тестові дані ─────────
// Ціни в гривнях. dropPrice та supplier бачить лише адмін.

const DAY = 86400000;
const ago = (d, h = 12) => Date.now() - d * DAY + (h - 12) * 3600000;

// Детерміновано обираємо товари для демо-замовлень
function picker(products) {
  const used = new Set();
  return (cat, art, k = 0) => {
    const list = products.filter((p) => p.category === cat && (!art || p.art === art) && p.stock !== 'out' && !used.has(p.id) && (!p.sizes?.length || p.outSizes?.length < p.sizes.length));
    const p = list[k % Math.max(1, list.length)] || products.find((x) => x.stock !== 'out');
    used.add(p.id);
    return p;
  };
}
const sizeOf = (p, pref) => {
  const ok = (p.sizes || []).filter((s) => !p.outSizes?.includes(s));
  return ok.includes(pref) ? pref : ok[Math.floor(ok.length / 2)] || '';
};

export const seedCustomers = () => [
  { phone: '+380991112233', firstName: 'Олександр', lastName: 'Коваленко', city: 'Київ', delivery: 'np', branch: 'Відділення №25, вул. Хрещатик, 22', createdAt: ago(58) },
  { phone: '+380672223344', firstName: 'Ірина', lastName: 'Шевчук', city: 'Львів', delivery: 'np', branch: 'Відділення №12, вул. Городоцька, 87', createdAt: ago(44) },
  { phone: '+380503334455', firstName: 'Дмитро', lastName: 'Мельник', city: 'Дніпро', delivery: 'ukr', branch: 'Укрпошта 49000', createdAt: ago(33) },
  { phone: '+380934445566', firstName: 'Марія', lastName: 'Бондар', city: 'Одеса', delivery: 'np', branch: 'Поштомат №5521, вул. Дерибасівська, 10', createdAt: ago(4) },
  { phone: '+380631234567', firstName: 'Віктор', lastName: 'Сидоренко', city: 'Харків', delivery: 'np', branch: 'Відділення №41', createdAt: ago(26) },
];

const item = (p, size, color, qty, extra = {}) => ({
  productId: p.id, title: p.title, sku: p.sku, supplier: p.supplier, category: p.category,
  size, color, qty, price: p.salePrice || p.price, fullPrice: p.price, dropPrice: p.dropPrice, ...extra,
});

export function seedOrders(products, customers) {
  const pick = picker(products);
  const P = {
    a: pick('military', 'jacket'), b: pick('military', 'pants'), c: pick('military', 'tshirt'), d: pick('women', 'boots'),
    e: pick('women', null, 1), f: pick('men', 'jacket'), g: pick('military', 'hoodie'), h: pick('men', 'boots'),
    i: pick('men', 'tshirt'), j: pick('home'), k: pick('military', 'tshirt', 3), l: pick('women', 'tshirt'),
  };
  const it = (p, pref, qty, extra) => item(p, sizeOf(p, pref), p.colors?.[0] || '', qty, extra);
  const C = Object.fromEntries(customers.map((c) => [c.phone, c]));
  const mk = (no, daysAgo, phone, items, status, payment, ttn = '', extra = {}) => {
    const c = C[phone];
    const goodsFull = items.reduce((s, i) => s + i.fullPrice * i.qty, 0);
    const goods = items.reduce((s, i) => s + i.price * i.qty, 0);
    const bundleSaving = Math.round(items.filter((i) => i.bundle).reduce((s, i) => s + i.price * i.qty * 0.1, 0));
    const promoSaving = extra.promoPercent ? Math.round(((goods - bundleSaving) * extra.promoPercent) / 100) : 0;
    const after = goods - bundleSaving - promoSaving;
    const delivery = after >= 3000 ? 0 : 90;
    return {
      id: 'o' + no, number: no, createdAt: ago(daysAgo, 10 + (no % 8)), phone,
      customer: { firstName: c.firstName, lastName: c.lastName, city: c.city, delivery: c.delivery, branch: c.branch },
      items, saleSaving: goodsFull - goods, bundleSaving, promoCode: extra.promoCode || '', promoSaving,
      goodsTotal: after, delivery, total: after + delivery,
      dropCost: items.reduce((s, i) => s + i.dropPrice * i.qty, 0),
      payment, prepay: payment === 'cod' ? extra.prepay ?? 200 : 0, status, ttn, comment: extra.comment || '',
      ...(extra.returnCost ? { returnCost: extra.returnCost } : {}),
    };
  };
  return [
    mk(1001, 52, '+380991112233', [it(P.a, 'L', 1), it(P.b, 'L', 1)], 'done', 'online', '20450891234567'),
    mk(1002, 41, '+380672223344', [it(P.d, '38', 1), it(P.l, 'S', 2)], 'done', 'cod', '20450892345678'),
    mk(1003, 33, '+380991112233', [it(P.g, 'L', 1, { bundle: 'b1' }), it(P.c, 'L', 1, { bundle: 'b1' })], 'done', 'online', '20450893456789'),
    mk(1004, 27, '+380503334455', [it(P.f, 'XL', 1), it(P.i, 'XL', 2)], 'done', 'cod', '20450894567890'),
    mk(1005, 19, '+380991112233', [it(P.k, 'L', 3), it(P.h, '43', 1)], 'done', 'online', '20450895678901', { promoCode: 'ЗСУ5', promoPercent: 5 }),
    mk(1006, 13, '+380672223344', [it(P.j, '', 1), it(P.e, 'M', 1)], 'done', 'online', '20450896789012'),
    mk(1007, 7, '+380991112233', [it(P.a, 'XL', 1), it(P.c, 'XL', 2)], 'shipped', 'online', '20450897890123'),
    mk(1008, 5, '+380503334455', [it(P.b, 'XL', 1), it(P.i, 'L', 1)], 'shipped', 'cod', '20450898901234'),
    mk(1009, 2, '+380672223344', [it(P.l, 'M', 1)], 'paid', 'online'),
    mk(1010, 0.2, '+380934445566', [it(P.d, '37', 1)], 'new', 'cod', '', { comment: 'Подзвоніть перед відправкою, будь ласка' }),
    // Клієнт, який не забрав посилку, — і його нове замовлення (покаже високий ризик)
    mk(1011, 24, '+380631234567', [it(P.f, 'L', 1)], 'refused', 'cod', '20450899012345', { prepay: 0, returnCost: 180 }),
    mk(1012, 0.1, '+380631234567', [it(P.a, 'M', 1), it(P.a, 'L', 1)], 'new', 'cod', '', { prepay: 0 }),
  ];
}

const REVIEW_TEXTS = [
  ['Олександр', 5, 'Брав L на 182/84 — сіло ідеально. Якість як на фото, відправили в той же день.'],
  ['Віталій', 4, 'Хороша річ за свої гроші, але рукави трохи задовгі.'],
  ['Андрій', 5, 'Розмір відповідає сітці, тканина щільна. Рекомендую.'],
  ['Сергій', 5, 'Шви рівні, нічого не тягне. Замовляв уже вдруге.'],
  ['Ірина', 5, 'Дуже приємна до тіла, колір як на фото. Замовлятиму ще.'],
  ['Наталія', 4, 'Все сподобалось, тільки доставка зайняла 3 дні.'],
  ['Дмитро', 5, 'Сидить добре, після прання не сіла. Дякую!'],
];
export const seedReviews = (products) => {
  const hits = products.filter((p) => p.hit).slice(0, 7);
  return hits.map((p, i) => {
    const [name, rating, text] = REVIEW_TEXTS[i % REVIEW_TEXTS.length];
    return { id: 'r' + (i + 1), productId: p.id, name, rating, text, createdAt: ago(30 - i * 3) };
  });
};

export const seedWaitlist = (products) => {
  const out = products.filter((p) => p.stock === 'out').slice(0, 2);
  const partial = products.filter((p) => p.stock !== 'out' && p.outSizes?.length && p.hit).slice(0, 2);
  const phones = ['+380991112233', '+380631234567', '+380975551122', '+380672223344', '+380662229988', '+380507778899'];
  const rows = [];
  out.forEach((p, i) => [0, 1, 2].slice(0, 3 - i).forEach((k) => rows.push({ p, size: '', phone: phones[(i * 3 + k) % 6], d: 9 - k * 3 })));
  partial.forEach((p, i) => rows.push({ p, size: p.outSizes[0], phone: phones[(i + 3) % 6], d: 4 - i }));
  return rows.map((r, i) => ({ id: 'w' + (i + 1), productId: r.p.id, productTitle: r.p.title, size: r.size, phone: r.phone, createdAt: ago(r.d), notified: false }));
};

export const defaultSettings = () => ({
  shopName: 'VartaShop',
  shopSlogan: 'спорядження · одяг · дім',
  logo: '', // data URL логотипу (завантажується в адмінці → Налаштування)
  freeShippingFrom: 3000,
  deliveryCost: 90,
  promoEnabled: true,
  promoCodes: [
    { code: 'ЗСУ5', percent: 5, active: true },
    { code: 'ВЕСНА10', percent: 10, active: false },
  ],
  codEnabled: true,
  codPrepay: 200,
  telegram: 'vartashop_ua',
  viber: '+380991234567',
  ownerTelegramChat: '@vartashop_owner',
  adminPin: '1234',
  nextOrderNo: 1013,
  markup: { ...DEFAULT_MARKUP },
  hideBrands: true, // не показувати товари з назвами відомих брендів (ризик підробок)
});
