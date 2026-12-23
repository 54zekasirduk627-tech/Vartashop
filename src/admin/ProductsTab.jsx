import React, { useEffect, useMemo, useState } from 'react';
import { loadDetails } from '../lib/db.js';
import { Plus, Pencil, CopyPlus, Trash2, Search, Upload, Link2, X, Zap, Percent, TrendingUp, RefreshCw } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Field, Modal, inputCls, ProductImage, ART_KEYS } from '../components/ui.jsx';
import { PRODUCT_CATEGORIES, catLabel, money, effPrice, profitOf, marginPct, salePct, isOnSale, STOCK, fileToDataUrl, colorHex, uid, fmtDate } from '../lib/utils.js';

const Stat = ({ label, value }) => (
  <div className="text-center"><div className="text-lg font-extrabold leading-none">{value}</div><div className="text-[11px] text-ink-soft">{label}</div></div>
);

const blank = () => ({
  id: '', title: '', sku: '', supplier: '', category: 'military', dropPrice: '', price: '', salePrice: '',
  sizes: [], outSizes: [], colors: [], stock: 'in', hit: false, sizeType: null, bundleWith: null,
  description: '', specs: [], images: [], art: 'box',
});

const SIZE_PRESETS = [
  ['S–XXL', ['S', 'M', 'L', 'XL', 'XXL']],
  ['XS–XL', ['XS', 'S', 'M', 'L', 'XL']],
  ['39–46', ['39', '40', '41', '42', '43', '44', '45', '46']],
  ['36–41', ['36', '37', '38', '39', '40', '41']],
  ['Без розміру', []],
];

export function ProductsTab() {
  const { products, deleteProduct, duplicateProduct, saveProduct, confirm, toast, catalog, productEdits } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [editing, setEditing] = useState(null);
  const [limit, setLimit] = useState(30);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter(
      (p) => (cat === 'all' || p.category === cat) && (!s || (p.title + p.sku + p.supplier).toLowerCase().includes(s))
    );
  }, [products, q, cat]);

  const quick = (p, patch) => saveProduct({ ...p, ...patch });

  return (
    <div>
      {catalog && (
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-3xl bg-white p-4 ring-1 ring-line">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sun text-brand-800"><RefreshCw size={20} /></span>
          <div className="mr-auto">
            <div className="font-bold">Синхронізація з BuyMe</div>
            <div className="text-xs text-ink-soft">Оновлено {fmtDate(catalog.generatedAt)}{catalog.preview ? ' · у прев\'ю показано частину каталогу' : ''}</div>
          </div>
          <Stat label="товарів у наявності" value={catalog.count} />
          <Stat label="новинок за 14 днів" value={products.filter((p) => p.isNew).length} />
          <Stat label="ваших правок" value={Object.keys(productEdits?.edits || {}).length} />
          <Stat label="прихованих" value={productEdits?.deleted?.length || 0} />
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Btn onClick={() => setEditing(blank())}><Plus size={18} /> Додати товар</Btn>
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input id="ap-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Назва, артикул, постачальник" className={inputCls + ' pl-9'} />
        </div>
        <select id="ap-cat" value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls + ' !w-auto'} aria-label="Категорія">
          <option value="all">Усі категорії</option>
          {PRODUCT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
        <div className="hidden grid-cols-[minmax(0,2.4fr)_1fr_1fr_1fr_1.1fr_1.2fr_auto] gap-3 border-b border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink-soft lg:grid">
          <span>Товар</span><span>Дроп-ціна</span><span>Продаж</span><span>Прибуток</span><span>Постачальник</span><span>Наявність</span><span className="w-[132px]" />
        </div>
        <ul className="divide-y divide-line">
          {list.slice(0, limit).map((p) => (
            <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-3 lg:grid-cols-[minmax(0,2.4fr)_1fr_1fr_1fr_1.1fr_1.2fr_auto] lg:items-center">
              <div className="flex items-center gap-3 lg:col-span-1 lg:min-w-0">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl"><ProductImage size="sm" product={p} /></span>
                <div className="hidden min-w-0 lg:block">
                  <div className="truncate text-sm font-semibold">{p.title}</div>
                  <div className="text-xs text-ink-soft">{p.sku} · {catLabel(p.category)}</div>
                </div>
              </div>
              <div className="min-w-0 lg:contents">
                <div className="lg:hidden">
                  <div className="text-sm font-semibold">{p.title}</div>
                  <div className="text-xs text-ink-soft">{p.sku} · {p.supplier}</div>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm lg:contents">
                  <span className="lg:block"><span className="text-ink-soft lg:hidden">Дроп: </span>{money(p.dropPrice)}</span>
                  <span className="lg:block">
                    <span className="text-ink-soft lg:hidden">Продаж: </span>
                    {isOnSale(p) ? <><b className="text-sale">{money(p.salePrice)}</b> <s className="text-xs text-ink-soft">{money(p.price)}</s></> : money(p.price)}
                  </span>
                  <span className={`font-bold lg:block ${profitOf(p) > 0 ? 'text-brand-700' : 'text-sale'}`}>
                    <span className="font-normal text-ink-soft lg:hidden">Прибуток: </span>+{money(profitOf(p))} <span className="text-xs font-medium">({marginPct(p)}%)</span>
                  </span>
                  <span className="hidden truncate text-ink-soft lg:block">{p.supplier}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 lg:contents">
                  <select aria-label="Наявність" value={p.stock} onChange={(e) => quick(p, { stock: e.target.value })}
                    className={`h-10 rounded-xl border border-line bg-white px-2 text-sm font-semibold ${STOCK[p.stock].cls}`}>
                    {Object.entries(STOCK).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <div className="flex gap-1 lg:w-[132px] lg:justify-end">
                    <IconAct label="Редагувати" onClick={() => setEditing({ ...p, salePrice: p.salePrice || '' })}><Pencil size={17} /></IconAct>
                    <IconAct label="Копіювати картку" onClick={() => { duplicateProduct(p.id); toast('Картку скопійовано'); }}><CopyPlus size={17} /></IconAct>
                    <IconAct label="Видалити" danger onClick={async () => {
                      if (await confirm(`Видалити «${p.title}»? Історія замовлень збережеться.`, 'Видалити')) { deleteProduct(p.id); toast('Товар видалено', 'info'); }
                    }}><Trash2 size={17} /></IconAct>
                  </div>
                </div>
              </div>
            </li>
          ))}
          {!list.length && <li className="p-8 text-center text-sm text-ink-soft">Нічого не знайдено</li>}
        </ul>
        {list.length > limit && (
          <div className="border-t border-line p-3 text-center">
            <Btn variant="ghost" onClick={() => setLimit((l) => l + 50)}>Показати ще · {list.length - limit}</Btn>
          </div>
        )}
      </div>
      {editing && <ProductEditor initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const IconAct = ({ children, label, danger, ...p }) => (
  <button type="button" aria-label={label} title={label} {...p}
    className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ring-line transition ${danger ? 'text-sale hover:bg-sale-soft' : 'hover:bg-brand-50'}`}>{children}</button>
);

function ProductEditor({ initial, onClose }) {
  const { saveProduct, products, toast } = useStore();
  const [f, setF] = useState(() => ({
    ...initial,
    description: initial.description || '',
    sizesText: (initial.sizes || []).join(', '),
    colorsText: (initial.colors || []).join(', '),
    specsText: (initial.specs || []).map(([k, v]) => `${k}: ${v}`).join('\n'),
  }));
  const [imgUrl, setImgUrl] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  // Товари з каталогу BuyMe: опис і характеристики підвантажуємо в редактор
  useEffect(() => {
    if (!initial.fromCatalog || initial.description) return;
    loadDetails(initial.id).then((d) => setF((x) => ({
      ...x,
      description: x.description || d.description || '',
      specsText: x.specsText || (d.specs || []).map(([k, v]) => `${k}: ${v}`).join('\n'),
      sourceUrl: x.sourceUrl || d.sourceUrl,
    })));
  }, [initial.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const isNew = !initial.id;

  const drop = +f.dropPrice || 0, price = +f.price || 0, sale = +f.salePrice || 0;
  const eff = sale && sale < price ? sale : price;
  const profit = eff - drop;
  const margin = eff ? Math.round((profit / eff) * 100) : 0;
  const disc = sale && sale < price ? Math.round((1 - sale / price) * 100) : 0;
  const sizes = f.sizesText.split(',').map((s) => s.trim()).filter(Boolean);
  const colors = f.colorsText.split(',').map((s) => s.trim()).filter(Boolean);

  const onFiles = async (e) => {
    const files = [...e.target.files].slice(0, 6);
    try {
      const urls = await Promise.all(files.map((file) => fileToDataUrl(file)));
      set('images', [...f.images, ...urls]);
    } catch {
      toast('Не вдалося прочитати фото', 'err');
    }
    e.target.value = '';
  };

  const submit = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return toast('Вкажіть назву', 'err');
    if (!price) return toast('Вкажіть ціну продажу', 'err');
    if (sale && sale >= price) return toast('Акційна ціна має бути меншою за звичайну', 'err');
    const { sizesText, colorsText, specsText, ...rest } = f;
    const product = {
      ...rest,
      id: f.id || 'p' + uid(),
      title: f.title.trim(),
      sku: f.sku.trim() || 'SKU-' + Date.now().toString().slice(-6),
      supplier: f.supplier.trim() || 'Без постачальника',
      dropPrice: drop, price, salePrice: sale && sale < price ? sale : null,
      sizes, outSizes: (f.outSizes || []).filter((s) => sizes.includes(s)), colors,
      sizeType: f.sizeType || (sizes.some((s) => /^\d{2}$/.test(s)) ? 'shoes' : sizes.length && sizes.some((s) => /[SML]/.test(s)) ? 'clothes' : null),
      specs: specsText.split('\n').map((l) => l.split(':')).filter((a) => a.length > 1 && a[0].trim()).map(([k, ...v]) => [k.trim(), v.join(':').trim()]),
      createdAt: f.createdAt || Date.now(),
    };
    saveProduct(product);
    toast(isNew ? 'Товар додано в каталог' : 'Зміни збережено');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={isNew ? 'Новий товар' : 'Редагування товару'} wide>
      <form onSubmit={submit} className="grid gap-5 p-5 md:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <Field label="Назва товару *"><input id="pe-title" autoFocus value={f.title} onChange={(e) => set('title', e.target.value)} className={inputCls} placeholder="Куртка тактична Softshell" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Артикул / код постачальника"><input id="pe-sku" value={f.sku} onChange={(e) => set('sku', e.target.value)} className={inputCls} /></Field>
            <Field label="Постачальник 🔒" hint="Бачить тільки адмін"><input id="pe-supplier" list="suppliers" value={f.supplier} onChange={(e) => set('supplier', e.target.value)} className={inputCls} />
              <datalist id="suppliers">{[...new Set(products.map((p) => p.supplier))].map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
          </div>
          <Field label="Категорія">
            <div className="flex flex-wrap gap-1.5">
              {PRODUCT_CATEGORIES.map((c) => (
                <button key={c.id} type="button" onClick={() => set('category', c.id)} className={`h-10 rounded-xl px-3 text-sm font-semibold ${f.category === c.id ? 'bg-brand-700 text-white' : 'bg-paper'}`}>{c.label}</button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Дроп-ціна 🔒"><input id="pe-drop" type="number" inputMode="numeric" value={f.dropPrice} onChange={(e) => set('dropPrice', e.target.value)} className={inputCls} placeholder="0" /></Field>
            <Field label="Ціна продажу *"><input id="pe-price" type="number" inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} className={inputCls} placeholder="0" /></Field>
            <Field label="Акційна ціна"><input id="pe-sale" type="number" inputMode="numeric" value={f.salePrice} onChange={(e) => set('salePrice', e.target.value)} className={inputCls} placeholder="—" /></Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Kpi icon={TrendingUp} label="Чистий прибуток" value={money(profit)} tone={profit > 0 ? 'ok' : 'bad'} />
            <Kpi icon={Zap} label="Маржа" value={margin + '%'} tone={margin >= 25 ? 'ok' : margin > 0 ? 'warn' : 'bad'} />
            <Kpi icon={Percent} label="Знижка" value={disc ? `−${disc}% · в «Акціях»` : 'немає'} tone={disc ? 'sale' : 'mute'} />
          </div>

          <Field label="Розміри (через кому)">
            <input id="pe-sizes" value={f.sizesText} onChange={(e) => set('sizesText', e.target.value)} className={inputCls} placeholder="S, M, L, XL" />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SIZE_PRESETS.map(([l, arr]) => (
                <button key={l} type="button" onClick={() => set('sizesText', arr.join(', '))} className="h-8 rounded-lg bg-paper px-2.5 text-xs font-semibold hover:bg-brand-50">{l}</button>
              ))}
            </div>
          </Field>
          {sizes.length > 0 && (
            <Field label="Яких розмірів немає (клік — позначити)">
              <div className="flex flex-wrap gap-1.5">
                {sizes.map((s) => {
                  const off = f.outSizes?.includes(s);
                  return (
                    <button key={s} type="button" onClick={() => set('outSizes', off ? f.outSizes.filter((x) => x !== s) : [...(f.outSizes || []), s])}
                      className={`h-9 min-w-9 rounded-lg px-2 text-xs font-bold ${off ? 'bg-sale-soft text-sale line-through' : 'bg-brand-50 text-brand-800'}`}>{s}</button>
                  );
                })}
              </div>
            </Field>
          )}
          <Field label="Кольори (через кому)" hint="Олива, Койот, Чорний, Мультикам, Графіт, Пісочний… — колір підставиться автоматично">
            <input id="pe-colors" value={f.colorsText} onChange={(e) => set('colorsText', e.target.value)} className={inputCls} />
            <div className="mt-1.5 flex gap-1.5">{colors.map((c) => <span key={c} title={c} className="h-6 w-6 rounded-full ring-1 ring-black/15" style={{ background: colorHex(c) }} />)}</div>
          </Field>
          <Field label="Опис"><textarea id="pe-desc" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} className={inputCls} /></Field>
          <Field label="Характеристики" hint="Кожна з нового рядка у форматі «Назва: значення»"><textarea id="pe-specs" rows={3} value={f.specsText} onChange={(e) => set('specsText', e.target.value)} className={inputCls} placeholder={'Матеріал: Cordura 500D\nВага: 1,4 кг'} /></Field>
        </div>

        <div className="space-y-3">
          <div className="aspect-square overflow-hidden rounded-2xl ring-1 ring-line">
            <ProductImage product={{ ...f, id: f.id || 'new', title: f.title || 'Новий товар', colors }} />
          </div>
          {f.images.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5">
              {f.images.map((src, i) => (
                <div key={i} className="relative aspect-square overflow-hidden rounded-lg">
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button type="button" aria-label="Прибрати фото" onClick={() => setF((x) => ({ ...x, images: x.images.filter((_, k) => k !== i), thumbs: (x.thumbs || []).filter((_, k) => k !== i) }))} className="absolute right-0.5 top-0.5 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"><X size={13} /></button>
                </div>
              ))}
            </div>
          )}
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-paper text-sm font-semibold ring-1 ring-line hover:bg-brand-50">
            <Upload size={17} /> Фото з пристрою
            <input type="file" accept="image/*" multiple onChange={onFiles} className="sr-only" />
          </label>
          <div className="flex gap-1.5">
            <input id="pe-imgurl" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="https://…/photo.jpg" className={inputCls + ' !py-2 text-sm'} aria-label="URL фото" />
            <Btn variant="ghost" className="!px-3" onClick={() => { if (imgUrl.trim()) { set('images', [...f.images, imgUrl.trim()]); setImgUrl(''); } }}><Link2 size={16} /></Btn>
          </div>
          {!f.images.length && (
            <Field label="Ілюстрація, поки немає фото">
              <select id="pe-art" value={f.art} onChange={(e) => set('art', e.target.value)} className={inputCls}>
                {ART_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </Field>
          )}
          {f.sourceUrl && (
            <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-brand-50 text-sm font-semibold text-brand-800">
              <Link2 size={16} /> Товар у постачальника 🔒
            </a>
          )}
          <Field label="Статус наявності">
            <select id="pe-stock" value={f.stock} onChange={(e) => set('stock', e.target.value)} className={inputCls}>
              {Object.entries(STOCK).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Тип розмірної сітки (для калькулятора)">
            <select id="pe-sizetype" value={f.sizeType || ''} onChange={(e) => set('sizeType', e.target.value || null)} className={inputCls}>
              <option value="">Авто / немає</option><option value="clothes">Одяг (зріст + вага)</option><option value="shoes">Взуття (довжина стопи)</option>
            </select>
          </Field>
          <Field label="Комплект «Разом дешевше» з…">
            <select id="pe-bundle" value={f.bundleWith || ''} onChange={(e) => set('bundleWith', e.target.value || null)} className={inputCls}>
              <option value="">— без комплекту —</option>
              {products.filter((p) => p.id !== f.id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-3 rounded-2xl bg-paper p-3">
            <input id="pe-hit" type="checkbox" checked={f.hit} onChange={(e) => set('hit', e.target.checked)} className="h-5 w-5 accent-brand-700" />
            <span className="text-sm font-semibold">Бейдж «Хіт»</span>
          </label>
        </div>
        <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-2 border-t border-line bg-white p-4 md:col-span-2">
          <Btn variant="ghost" onClick={onClose}>Скасувати</Btn>
          <Btn type="submit" className="flex-1">{isNew ? 'Додати в каталог' : 'Зберегти зміни'}</Btn>
        </div>
      </form>
    </Modal>
  );
}

const Kpi = ({ icon: Icon, label, value, tone }) => {
  const c = { ok: 'bg-brand-50 text-brand-800', warn: 'bg-amber-50 text-amber-800', bad: 'bg-sale-soft text-sale', sale: 'bg-sale-soft text-sale', mute: 'bg-paper text-ink-soft' }[tone];
  return (
    <div className={`rounded-xl p-2.5 ${c}`}>
      <div className="flex items-center gap-1 text-[11px] font-medium opacity-80"><Icon size={12} /> {label}</div>
      <div className="text-sm font-extrabold">{value}</div>
    </div>
  );
};
