import React, { useMemo, useState } from 'react';
import { Wallet, TrendingUp, ShoppingCart, Receipt, Repeat, Bell, Download, ClipboardCopy, Check, Trash2, Flame, PackageX } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, ProductImage } from '../components/ui.jsx';
import { money, catLabel, PRODUCT_CATEGORIES, fmtDate, copyText, prettyPhone } from '../lib/utils.js';
import { useCrmRows, exportCsv } from './CustomersTab.jsx';

const PERIODS = [
  { id: 7, label: '7 днів' },
  { id: 30, label: '30 днів' },
  { id: 0, label: 'Весь час' },
];

export function AnalyticsTab() {
  const { orders, products, waitlist, updateWaitlist, deleteWaitlist, toast } = useStore();
  const crm = useCrmRows();
  const [period, setPeriod] = useState(30);

  const data = useMemo(() => {
    const from = period ? Date.now() - period * 86400000 : 0;
    const all = orders.filter((o) => o.createdAt >= from);
    const os = all.filter((o) => !['cancelled', 'refused'].includes(o.status));
    const refusedOs = all.filter((o) => o.status === 'refused');
    const closed = all.filter((o) => ['done', 'refused'].includes(o.status)).length;
    const losses = refusedOs.reduce((s, o) => s + (o.returnCost || 0), 0);
    const revenue = os.reduce((s, o) => s + o.goodsTotal, 0);
    const profit = os.reduce((s, o) => s + o.goodsTotal - o.dropCost, 0) - losses;
    const buyers = {};
    orders.forEach((o) => (buyers[o.phone] = (buyers[o.phone] || 0) + 1));
    const phonesInPeriod = [...new Set(os.map((o) => o.phone))];
    const repeat = phonesInPeriod.filter((p) => buyers[p] > 1).length;

    const byCat = {}, bySup = {}, byProd = {};
    let saleRev = 0, saleUnits = 0, saleDisc = 0, promoDisc = 0, bundleDisc = 0;
    os.forEach((o) => {
      const gross = o.items.reduce((s, i) => s + i.price * i.qty, 0) || 1;
      const k = o.goodsTotal / gross; // розподіл промо/комплект знижок пропорційно
      o.items.forEach((i) => {
        const rev = i.price * i.qty * k;
        const pr = rev - i.dropPrice * i.qty;
        const c = (byCat[i.category] ||= { rev: 0, profit: 0 });
        c.rev += rev; c.profit += pr;
        const s = (bySup[i.supplier] ||= { rev: 0, profit: 0, n: 0 });
        s.rev += rev; s.profit += pr; s.n += i.qty;
        const p = (byProd[i.productId] ||= { title: i.title, qty: 0, rev: 0, profit: 0, id: i.productId });
        p.qty += i.qty; p.rev += rev; p.profit += pr;
        if (i.fullPrice > i.price) { saleRev += rev; saleUnits += i.qty; saleDisc += (i.fullPrice - i.price) * i.qty; }
      });
      promoDisc += o.promoSaving || 0;
      bundleDisc += o.bundleSaving || 0;
    });

    // Продажі по днях (14 днів)
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (13 - i));
      return { t: d.getTime(), rev: 0, n: 0 };
    });
    orders.forEach((o) => {
      const day = days.find((d) => o.createdAt >= d.t && o.createdAt < d.t + 86400000);
      if (day) { day.rev += o.goodsTotal; day.n += 1; }
    });

    return {
      os, revenue, profit, count: os.length, losses, refusedN: refusedOs.length, cancelledN: all.filter((o) => o.status === 'cancelled').length,
      refusePct: closed ? Math.round((refusedOs.length / closed) * 100) : 0, avg: os.length ? revenue / os.length : 0,
      repeatPct: phonesInPeriod.length ? Math.round((repeat / phonesInPeriod.length) * 100) : 0,
      byCat: PRODUCT_CATEGORIES.map((c) => ({ label: c.label, ...(byCat[c.id] || { rev: 0, profit: 0 }) })).sort((a, b) => b.rev - a.rev),
      bySup: Object.entries(bySup).map(([label, v]) => ({ label, ...v })).sort((a, b) => b.rev - a.rev),
      top: Object.values(byProd).sort((a, b) => b.qty - a.qty || b.rev - a.rev).slice(0, 5),
      sale: { rev: saleRev, units: saleUnits, disc: saleDisc, promoDisc, bundleDisc, share: revenue ? Math.round((saleRev / revenue) * 100) : 0 },
      days,
    };
  }, [orders, period]);

  const wl = useMemo(() => {
    const m = {};
    waitlist.forEach((w) => {
      const key = w.productId + '|' + w.size;
      (m[key] ||= { key, productId: w.productId, title: w.productTitle, size: w.size, rows: [] }).rows.push(w);
    });
    return Object.values(m).sort((a, b) => b.rows.filter((r) => !r.notified).length - a.rows.filter((r) => !r.notified).length);
  }, [waitlist]);

  const maxDay = Math.max(1, ...data.days.map((d) => d.rev));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-line">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPeriod(p.id)} className={`h-9 rounded-xl px-3 text-sm font-semibold ${period === p.id ? 'bg-ink text-white' : ''}`}>{p.label}</button>
          ))}
        </div>
        <Btn variant="ghost" className="ml-auto" onClick={() => exportCsv(crm, toast)}><Download size={17} /> Експорт клієнтів CSV</Btn>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard icon={Wallet} label="Загальна виручка" value={money(data.revenue)} sub="без вартості доставки" />
        <KpiCard icon={TrendingUp} label="Чистий прибуток" value={money(data.profit)} sub={`маржа ${data.revenue ? Math.round((data.profit / data.revenue) * 100) : 0}% · виручка − дроп − повернення`} accent />
        <KpiCard icon={ShoppingCart} label="Замовлень" value={data.count} sub={`${data.os.filter((o) => o.status === 'new').length} нових`} />
        <KpiCard icon={Receipt} label="Середній чек" value={money(data.avg)} sub={`прибуток ${money(data.count ? data.profit / data.count : 0)} з чеку`} />
        <KpiCard icon={Repeat} label="Повторні покупки" value={data.repeatPct + '%'} sub="покупців з 2+ замовленнями" />
        <KpiCard icon={PackageX} label="Не забрали" value={data.refusePct + '%'} sub={`${data.refusedN} відмов · збитки ${money(data.losses)} · скасовано ${data.cancelledN}`} />
      </div>

      <Card title="Виручка за 14 днів">
        <div className="flex h-40 items-end gap-1 sm:gap-2">
          {data.days.map((d) => (
            <div key={d.t} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${fmtDate(d.t, false)}: ${money(d.rev)}, замовлень ${d.n}`}>
              <span className="hidden text-[10px] font-semibold text-ink-soft group-hover:block">{d.rev ? Math.round(d.rev / 100) / 10 + 'k' : ''}</span>
              <div className={`w-full rounded-t-md ${d.rev ? 'bg-brand-600 group-hover:bg-brand-800' : 'bg-zinc-200'}`} style={{ height: Math.max(3, (d.rev / maxDay) * 100) + '%' }} />
              <span className="text-[10px] text-ink-soft">{new Date(d.t).getDate()}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Продажі по категоріях"><Bars rows={data.byCat} /></Card>
        <Card title="Продажі по постачальниках"><Bars rows={data.bySup} extra={(r) => `${r.n} шт.`} /></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Топ-5 товарів">
          <ol className="space-y-2">
            {data.top.map((t, i) => {
              const p = products.find((x) => x.id === t.id);
              return (
                <li key={t.id} className="flex items-center gap-3">
                  <span className="w-5 text-center text-lg font-extrabold text-brand-700">{i + 1}</span>
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-paper">{p && <ProductImage size="sm" product={p} />}</span>
                  <span className="flex-1 text-sm"><span className="line-clamp-1 font-medium">{t.title}</span><span className="text-xs text-ink-soft">{t.qty} шт. · {money(t.rev)}</span></span>
                  <span className="text-sm font-bold text-brand-700">+{money(t.profit)}</span>
                </li>
              );
            })}
            {!data.top.length && <p className="text-sm text-ink-soft">Немає продажів за період</p>}
          </ol>
        </Card>
        <Card title={<span className="flex items-center gap-2"><Flame size={18} className="text-sale" /> Статистика акцій</span>}>
          <div className="grid grid-cols-2 gap-2">
            <Mini label="Виручка з акційних" value={money(data.sale.rev)} />
            <Mini label="Частка у виручці" value={data.sale.share + '%'} />
            <Mini label="Продано акційних" value={data.sale.units + ' шт.'} />
            <Mini label="Знижки по акціях" value={money(data.sale.disc)} red />
            <Mini label="Знижки промокодів" value={money(data.sale.promoDisc)} red />
            <Mini label="Знижки комплектів" value={money(data.sale.bundleDisc)} red />
          </div>
          <div className="mt-3 text-xs text-ink-soft">Зараз в акціях: {products.filter((p) => p.salePrice && p.salePrice < p.price).length} товарів</div>
        </Card>
      </div>

      <Card title={<span className="flex items-center gap-2"><Bell size={18} className="text-brand-700" /> Лист очікування — що просять завезти</span>}>
        {wl.length ? (
          <ul className="divide-y divide-line">
            {wl.map((g) => {
              const waiting = g.rows.filter((r) => !r.notified);
              return (
                <li key={g.key} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-9 min-w-9 place-items-center rounded-xl bg-sale-soft px-2 text-sm font-extrabold text-sale">{waiting.length}</span>
                    <span className="flex-1 text-sm font-semibold">{g.title}{g.size && <span className="ml-1 rounded-md bg-paper px-1.5 py-0.5 text-xs">розмір {g.size}</span>}</span>
                    <Btn variant="ghost" className="!min-h-9 !px-3 !text-sm" disabled={!waiting.length}
                      onClick={async () => toast((await copyText(waiting.map((r) => r.phone).join('\n'))) ? 'Номери скопійовано для розсилки' : 'Не вдалося скопіювати', 'info')}>
                      <ClipboardCopy size={15} /> Номери
                    </Btn>
                    <Btn variant="soft" className="!min-h-9 !px-3 !text-sm" disabled={!waiting.length}
                      onClick={() => { waiting.forEach((r) => updateWaitlist(r.id, { notified: true })); toast('Позначено як повідомлені'); }}>
                      <Check size={15} /> Повідомлено
                    </Btn>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {g.rows.map((r) => (
                      <span key={r.id} className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs ${r.notified ? 'bg-zinc-100 text-zinc-400 line-through' : 'bg-paper'}`}>
                        {prettyPhone(r.phone)} · {fmtDate(r.createdAt, false)}
                        <button type="button" aria-label="Видалити запит" onClick={() => deleteWaitlist(r.id)} className="grid h-6 w-6 place-items-center rounded-full hover:bg-black/10"><Trash2 size={11} /></button>
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-ink-soft">Запитів поки немає</p>}
      </Card>
    </div>
  );
}

const KpiCard = ({ icon: Icon, label, value, sub, accent }) => (
  <div className={`rounded-3xl p-4 ${accent ? 'hero-grad text-white' : 'bg-white ring-1 ring-line'}`}>
    <div className={`flex items-center gap-1.5 text-xs font-semibold ${accent ? 'text-white/80' : 'text-ink-soft'}`}><Icon size={15} /> {label}</div>
    <div className="mt-1 text-2xl font-extrabold tracking-tight sm:text-[26px]">{value}</div>
    <div className={`text-xs ${accent ? 'text-white/75' : 'text-ink-soft'}`}>{sub}</div>
  </div>
);

const Card = ({ title, children }) => (
  <section className="rounded-3xl bg-white p-4 ring-1 ring-line sm:p-5">
    <h3 className="mb-3 font-bold">{title}</h3>
    {children}
  </section>
);

const Mini = ({ label, value, red }) => (
  <div className="rounded-2xl bg-paper p-3">
    <div className="text-[11px] text-ink-soft">{label}</div>
    <div className={`text-base font-extrabold ${red ? 'text-sale' : ''}`}>{value}</div>
  </div>
);

// Горизонтальні смуги: виручка (світла) і прибуток (темна) на одній шкалі
function Bars({ rows, extra }) {
  const max = Math.max(1, ...rows.map((r) => r.rev));
  return (
    <div>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{r.label}</span>
              <span className="shrink-0 text-ink-soft">{extra && <span className="mr-2 text-xs">{extra(r)}</span>}<b className="text-ink">{money(r.rev)}</b></span>
            </div>
            <div className="relative h-3 overflow-hidden rounded-full bg-paper">
              <div className="absolute inset-y-0 left-0 rounded-full bg-brand-200" style={{ width: (r.rev / max) * 100 + '%' }} />
              <div className="absolute inset-y-0 left-0 rounded-full bg-brand-700" style={{ width: (Math.max(0, r.profit) / max) * 100 + '%' }} />
            </div>
            <div className="mt-0.5 text-xs text-brand-700">прибуток {money(r.profit)}</div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-4 text-xs text-ink-soft">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-200" /> Виручка</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-700" /> Чистий прибуток</span>
      </div>
    </div>
  );
}
