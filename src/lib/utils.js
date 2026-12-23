// ───────── Довідники та допоміжні функції ─────────

export const CATEGORIES = [
  { id: 'all', label: 'Усі товари' },
  { id: 'sale', label: 'Акції 🔥' },
  { id: 'military', label: 'Військова амуніція' },
  { id: 'men', label: 'Чоловічий одяг' },
  { id: 'women', label: 'Жіночий одяг' },
  { id: 'bags', label: 'Сумки та рюкзаки' },
  { id: 'home', label: 'Товари для дому' },
];
export const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => !['all', 'sale'].includes(c.id));
export const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;

export const ORDER_STATUSES = [
  { id: 'new', label: 'Нове', cls: 'bg-sky-100 text-sky-800' },
  { id: 'supplier', label: 'Передано постачальнику', cls: 'bg-violet-100 text-violet-800' },
  { id: 'paid', label: 'Оплачено', cls: 'bg-amber-100 text-amber-800' },
  { id: 'shipped', label: 'Відправлено', cls: 'bg-brand-100 text-brand-800' },
  { id: 'done', label: 'Виконано', cls: 'bg-emerald-100 text-emerald-800' },
];
export const statusOf = (id) => ORDER_STATUSES.find((s) => s.id === id) || ORDER_STATUSES[0];

export const STOCK = {
  in: { label: 'В наявності', cls: 'text-emerald-700' },
  low: { label: 'Залишилось мало', cls: 'text-warn' },
  out: { label: 'Немає в наявності', cls: 'text-sale' },
};

export const DELIVERY = { np: 'Нова Пошта', ukr: 'Укрпошта' };

// Кольори за назвою — щоб адміну не треба було вводити HEX
export const COLOR_HEX = {
  'олива': '#5d6630', 'хакі': '#8a8458', 'койот': '#a8875a', 'мультикам': '#8d8463', 'піксель': '#6a7048',
  'чорний': '#1f2023', 'графіт': '#3d4047', 'сірий': '#8f9399', 'білий': '#f4f4f2', 'молочний': '#efe8d8',
  'пісочний': '#d2bf94', 'бежевий': '#d9c7a7', 'пудра': '#e7c3bd', 'синій': '#2c4a7a', 'темно-синій': '#1e2b45',
  'червоний': '#b3261e', 'бордо': '#6e1f2a', 'зелений': '#3f6b3a', 'коричневий': '#6b4a2f', 'шоколад': '#4a3324',
};
export const colorHex = (name) => COLOR_HEX[(name || '').trim().toLowerCase()] || '#9aa0a6';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const money = (n) => new Intl.NumberFormat('uk-UA').format(Math.round(n || 0)) + ' грн';

export const effPrice = (p) => (p.salePrice && p.salePrice < p.price ? p.salePrice : p.price);
export const isOnSale = (p) => !!(p.salePrice && p.salePrice < p.price);
export const salePct = (p) => (isOnSale(p) ? Math.round((1 - p.salePrice / p.price) * 100) : 0);
export const profitOf = (p) => effPrice(p) - (p.dropPrice || 0);
export const marginPct = (p) => {
  const e = effPrice(p);
  return e ? Math.round((profitOf(p) / e) * 100) : 0;
};

// Телефон → завжди формат +380XXXXXXXXX
export function normPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('380')) d = d.slice(3);
  else if (d.startsWith('80')) d = d.slice(2);
  else if (d.startsWith('0')) d = d.slice(1);
  return '+380' + d.slice(0, 9);
}
export const isPhone = (p) => /^\+380\d{9}$/.test(p || '');
export const prettyPhone = (p) =>
  isPhone(p) ? `+380 ${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9, 11)} ${p.slice(11, 13)}` : p || '';

export const fmtDate = (ts, withTime = true) =>
  new Date(ts).toLocaleString('uk-UA', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });

// Автотеги CRM
export function customerTag(ordersCount, ltv) {
  if (ltv >= 10000 || ordersCount >= 5) return 'VIP';
  if (ordersCount >= 2) return 'Постійний';
  return 'Новий';
}
export const TAG_CLS = {
  VIP: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
  'Постійний': 'bg-brand-100 text-brand-800',
  'Новий': 'bg-sky-100 text-sky-800',
};

// Відправка «сьогодні до 17:00»
export function shippingNote(now = new Date()) {
  const day = now.getDay();
  const h = now.getHours();
  if (day === 0) return 'Відправка зі складу постачальника в понеділок';
  if (h < 17 && day !== 6) return 'Відправка напряму зі складу сьогодні — замовте до 17:00';
  if (day === 6 && h < 14) return 'Відправка напряму зі складу сьогодні — замовте до 14:00';
  return 'Відправка напряму зі складу завтра зранку';
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// Ціни кошика: акційна економія, комплект -10%, промокод, доставка
export function calcCart(cart, products, settings, promo) {
  const lines = cart
    .map((it) => {
      const p = products.find((x) => x.id === it.productId);
      if (!p) return null;
      const unit = effPrice(p);
      return { ...it, p, unit, full: p.price, sum: unit * it.qty };
    })
    .filter(Boolean);
  const fullSum = lines.reduce((s, l) => s + l.full * l.qty, 0);
  const goods = lines.reduce((s, l) => s + l.sum, 0);
  const saleSaving = fullSum - goods;
  const bundleSaving = Math.round(lines.filter((l) => l.bundle).reduce((s, l) => s + l.sum * 0.1, 0));
  let promoSaving = 0;
  let promoValid = false;
  if (promo && settings.promoEnabled) {
    const code = settings.promoCodes.find((c) => c.active && c.code.toUpperCase() === promo.toUpperCase());
    if (code) {
      promoValid = true;
      promoSaving = Math.round(((goods - bundleSaving) * code.percent) / 100);
    }
  }
  const afterDiscounts = goods - bundleSaving - promoSaving;
  const freeShip = afterDiscounts >= settings.freeShippingFrom;
  const delivery = lines.length === 0 || freeShip ? 0 : settings.deliveryCost;
  const dropCost = lines.reduce((s, l) => s + (l.p.dropPrice || 0) * l.qty, 0);
  return {
    lines, fullSum, goods, saleSaving, bundleSaving, promoSaving, promoValid,
    afterDiscounts, delivery, freeShip, total: afterDiscounts + delivery, dropCost,
    count: lines.reduce((s, l) => s + l.qty, 0),
  };
}

// Рекомендація розміру
export const CLOTH_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL', '7XL'];
export function recommendClothes(height, weight, gender = 'men') {
  const h = +height, w = +weight;
  if (!h || !w) return null;
  const steps = gender === 'women' ? [50, 57, 65, 73, 82, 92, 104] : [55, 65, 75, 85, 95, 108, 120];
  let i = steps.findIndex((s) => w < s);
  if (i === -1) i = steps.length;
  const bmi = w / (h / 100) ** 2;
  if (h >= 188 && i < CLOTH_ORDER.length - 1 && bmi < 27) i += 1; // високим — довший крій
  if (h <= 162 && i > 0 && bmi < 25) i -= 1;
  return CLOTH_ORDER[i];
}
export function recommendShoes(footCm) {
  const f = +footCm;
  if (!f || f < 20 || f > 33) return null;
  return String(Math.round(f * 1.5 + 1.5));
}
export function nearestSize(rec, sizes) {
  if (!rec || !sizes?.length) return rec;
  if (sizes.includes(rec)) return rec;
  const n = +rec;
  if (!isNaN(n)) {
    const nums = sizes.map(Number).filter((x) => !isNaN(x));
    if (nums.length) return String(nums.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)));
  }
  const idx = CLOTH_ORDER.indexOf(rec);
  const avail = sizes.filter((s) => CLOTH_ORDER.includes(s));
  if (idx >= 0 && avail.length)
    return avail.reduce((a, b) => (Math.abs(CLOTH_ORDER.indexOf(b) - idx) < Math.abs(CLOTH_ORDER.indexOf(a) - idx) ? b : a));
  return rec;
}

export function toCSV(rows) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + rows.map((r) => r.map(esc).join(';')).join('\n');
}

// Стискання фото з пристрою, щоб LocalStorage не переповнювався
export function fileToDataUrl(file, max = 900, type = 'image/jpeg') {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(type, 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ───────── Правило націнки на товари постачальника ─────────
// Націнка = більше з двох: відсоток від закупки або мінімум у гривнях
export const DEFAULT_MARKUP = {
  cheapBelow: 500, // закупка дешевше — «дешевий» товар
  cheapPct: 50, cheapAdd: 250, // дешевий: 50%, але не менше 250 грн
  midPct: 40, midAdd: 500, // середній: 40%, але не менше 500 грн
  expensiveFrom: 1500, // закупка від цієї суми — «дорогий» товар
  expensivePct: 30, // дорогий: 30%, але не менше midAdd
  demandPct: 45, demandAdd: 700, // дорогий у попиті: 45%, але не менше 700 грн
};
// «У попиті»: залишилось мало, хіт або розкуплено половину розмірів
export const inDemand = (p) =>
  p.stock === 'low' || !!p.hit || (p.sizes?.length > 0 && (p.outSizes?.length || 0) / p.sizes.length >= 0.5);
export function markupFor(drop, demand, rules = DEFAULT_MARKUP) {
  const r = { ...DEFAULT_MARKUP, ...rules };
  const d = +drop || 0;
  if (d < r.cheapBelow) return Math.max(r.cheapAdd, (d * r.cheapPct) / 100);
  if (d < r.expensiveFrom) return Math.max(r.midAdd, (d * r.midPct) / 100);
  return demand ? Math.max(r.demandAdd, (d * r.demandPct) / 100) : Math.max(r.midAdd, (d * r.expensivePct) / 100);
}
const to9 = (n) => Math.ceil((n + 1) / 10) * 10 - 1; // 1 234 → 1 239
// Ціна продажу за правилом. Якщо у постачальника знижка (supplierOld > dropPrice) —
// показуємо закреслену «стару» ціну, порахувану за тим самим правилом від старої дроп-ціни.
export function priceByRule(p, rules = DEFAULT_MARKUP) {
  const demand = inDemand(p);
  const drop = +p.dropPrice || 0;
  const final = to9(drop + markupFor(drop, demand, rules));
  const oldDrop = +p.supplierOld || 0;
  if (oldDrop > drop) {
    const old = to9(oldDrop + markupFor(oldDrop, demand, rules));
    if (final < old * 0.97) return { price: old, salePrice: final };
  }
  const retail = +p.supplierRetail || 0;
  if (retail && final < retail * 0.95) return { price: retail, salePrice: final };
  return { price: final, salePrice: null };
}

// Фото з CDN постачальника: у каталозі лежить лише «основа» імені, розмір додаємо тут
export const PIC_SMALL = '-simple-product-small.jpg';
export const PIC_LARGE = '-simple-product-large.jpg';
export function expandPics(p, base) {
  if (!p.pics?.length) return p;
  const full = p.pics.map((x) => (/^https?:/.test(x) ? x : base + x));
  return { ...p, images: [...full.map((x) => x + PIC_LARGE), ...(p.images || [])], thumbs: full.map((x) => x + PIC_SMALL), pics: undefined };
}
export const NEW_DAYS = 14;
