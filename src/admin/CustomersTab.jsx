import React, { useMemo, useState } from 'react';
import { Search, Download, ClipboardCopy, ChevronDown } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, inputCls } from '../components/ui.jsx';
import { money, fmtDate, prettyPhone, TAG_CLS, DELIVERY, statusOf, toCSV, copyText } from '../lib/utils.js';

export function useCrmRows() {
  const { customers, customerStats } = useStore();
  return useMemo(
    () =>
      customers
        .map((c) => {
          const s = customerStats[c.phone] || { count: 0, ltv: 0, last: 0, refused: 0, cancelled: 0, tag: 'Новий' };
          return { ...c, ...s };
        })
        .sort((a, b) => b.ltv - a.ltv),
    [customers, customerStats]
  );
}

export function crmCsv(rows) {
  return toCSV([
    ["Ім'я", 'Прізвище', 'Телефон', 'Місто', 'Служба', 'Відділення', 'Замовлень', 'LTV, грн', 'Тег', 'Останнє замовлення'],
    ...rows.map((r) => [r.firstName, r.lastName, r.phone, r.city, DELIVERY[r.delivery], r.branch, r.count, r.ltv, r.tag, r.last ? fmtDate(r.last, false) : '']),
  ]);
}

export async function exportCsv(rows, toast) {
  const csv = crmCsv(rows);
  const filename = `customers_${new Date().toLocaleDateString('uk-UA').replace(/\./g, '-')}.csv`;
  // У вбудованому прев'ю (claude.ai) файл зберігається через платформу, у звичайному браузері — через Blob
  try {
    const dl = window.claude?.use ? await window.claude.use('downloads') : null;
    if (dl) {
      await dl.save({ filename, data: csv });
      toast('CSV збережено');
      return;
    }
  } catch {
    toast('Збереження скасовано — можна скористатися «Копіювати CSV»', 'info');
    return;
  }
  try {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('CSV завантажено');
  } catch {
    toast('Завантаження недоступне — скопіюйте CSV', 'err');
  }
}

export function CustomersTab() {
  const { orders, toast, upsertCustomer } = useStore();
  const rows = useCrmRows();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('all');
  const [open, setOpen] = useState(null);

  const list = rows.filter((r) => {
    const d = q.replace(/\D/g, '');
    const t = q.trim().toLowerCase();
    if (tag !== 'all' && r.tag !== tag) return false;
    if (!q) return true;
    return (d && r.phone.includes(d)) || (r.firstName + ' ' + r.lastName + ' ' + r.city).toLowerCase().includes(t);
  });

  const tags = ['all', 'VIP', 'Постійний', 'Новий', 'Ризик'];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input id="crm-search" type="search" inputMode="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Пошук за номером телефону або ім'ям" className={inputCls + ' pl-9'} />
        </div>
        <Btn variant="ghost" onClick={() => exportCsv(rows, toast)}><Download size={17} /> Експорт CSV</Btn>
        <Btn variant="ghost" onClick={async () => toast((await copyText(crmCsv(rows))) ? 'CSV скопійовано — вставте в Google Таблиці' : 'Не вдалося скопіювати', 'info')}><ClipboardCopy size={17} /> Копіювати CSV</Btn>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <button key={t} type="button" onClick={() => setTag(t)} className={`h-9 rounded-full px-3 text-sm font-semibold ${tag === t ? 'bg-ink text-white' : 'bg-white ring-1 ring-line'}`}>
            {t === 'all' ? 'Усі' : t} <span className="opacity-60">{t === 'all' ? rows.length : rows.filter((r) => r.tag === t).length}</span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
        <div className="hidden grid-cols-[1.4fr_1.2fr_1.6fr_.7fr_1fr_.8fr_24px] gap-3 border-b border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink-soft md:grid">
          <span>Ім'я</span><span>Телефон</span><span>Місто / відділення</span><span>Замовлень</span><span>LTV</span><span>Тег</span><span />
        </div>
        <ul className="divide-y divide-line">
          {list.map((r) => {
            const my = orders.filter((o) => o.phone === r.phone).sort((a, b) => b.createdAt - a.createdAt);
            const isOpen = open === r.phone;
            return (
              <li key={r.phone}>
                <button type="button" onClick={() => setOpen(isOpen ? null : r.phone)}
                  className="grid w-full grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-4 py-3 text-left text-sm hover:bg-brand-50/50 md:grid-cols-[1.4fr_1.2fr_1.6fr_.7fr_1fr_.8fr_24px] md:items-center">
                  <span className="font-semibold">{r.firstName} {r.lastName}</span>
                  <span className="justify-self-end md:hidden"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TAG_CLS[r.tag]}`}>{r.tag}</span></span>
                  <span className="font-mono text-[13px]">{prettyPhone(r.phone)}</span>
                  <span className="col-span-2 truncate text-ink-soft md:col-span-1">{r.city} · {DELIVERY[r.delivery]} {r.branch}</span>
                  <span className="md:text-center"><span className="text-ink-soft md:hidden">Замовлень: </span>{r.count}</span>
                  <span className="font-bold md:font-semibold"><span className="font-normal text-ink-soft md:hidden">LTV: </span>{money(r.ltv)}</span>
                  <span className="hidden md:block"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TAG_CLS[r.tag]}`}>{r.tag}</span></span>
                  <ChevronDown size={16} className={`hidden transition md:block ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="bg-paper px-4 py-3">
                    {my.length ? (
                      <ul className="space-y-1.5">
                        {my.map((o) => (
                          <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
                            <b>№{o.number}</b>
                            <span className="text-ink-soft">{fmtDate(o.createdAt, false)}</span>
                            <span className="flex-1 truncate">{o.items.map((i) => i.title).join(', ')}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusOf(o.status).cls}`}>{statusOf(o.status).label}</span>
                            <b>{money(o.total)}</b>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="text-sm text-ink-soft">Замовлень ще немає</p>}
                    <p className="mt-2 text-xs text-ink-soft">
                      Клієнт з {fmtDate(r.createdAt, false)} · не забрав: <b className={r.refused ? 'text-red-700' : ''}>{r.refused || 0}</b> · скасував: {r.cancelled || 0}
                      {r.blacklisted && <b className="ml-2 text-red-700">У чорному списку</b>}
                    </p>
                    <button type="button" onClick={() => { upsertCustomer({ phone: r.phone, blacklisted: !r.blacklisted }); toast(r.blacklisted ? 'Прибрано з чорного списку' : 'Додано в чорний список — наложка недоступна', 'info'); }}
                      className={`mt-2 inline-flex min-h-9 items-center rounded-xl px-3 text-xs font-semibold ${r.blacklisted ? 'bg-red-600 text-white' : 'bg-white ring-1 ring-line'}`}>
                      {r.blacklisted ? 'Прибрати з чорного списку' : 'Додати в чорний список'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
          {!list.length && <li className="p-8 text-center text-sm text-ink-soft">Клієнтів не знайдено</li>}
        </ul>
      </div>
    </div>
  );
}
