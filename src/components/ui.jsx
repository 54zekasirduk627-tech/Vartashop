import React, { useEffect } from 'react';
import { X, Star, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { colorHex } from '../lib/utils.js';

// ── Ілюстрації товарів (працюють офлайн, коли фото ще не додано)
const ART = {
  jacket: (
    <path d="M38 22 50 16l12 6 16 8 8 34-10 3-4-17v51H38V50l-4 17-10-3 8-34zM50 16v20M50 36v52M43 52h4M53 52h4" />
  ),
  thermal: (
    <>
      <path d="M36 18h28l12 10 6 30-8 3-6-20v25H36V41l-6 20-8-3 6-30z" />
      <path d="M38 70h24l2 24h-9l-3-15-3 15h-9z" />
    </>
  ),
  vest: (
    <path d="M34 16h10l6 8 6-8h10l2 18 8 6v42c0 6-4 10-10 10H34c-6 0-10-4-10-10V40l8-6zM34 52h32M34 62h32M34 72h32M42 40h16" />
  ),
  boots: (
    <path d="M30 14h22v40l26 12c6 3 8 7 8 12v8H22v-8l4-4zM30 26h22M30 38h22M22 78h64" />
  ),
  backpack: (
    <>
      <path d="M36 24c0-8 6-12 14-12s14 4 14 12" />
      <rect x="26" y="24" width="48" height="64" rx="12" />
      <path d="M34 54h32v22H34zM34 62h32M42 36h16" />
    </>
  ),
  flashlight: (
    <>
      <path d="M22 50c0-16 12-26 28-26s28 10 28 26" />
      <rect x="38" y="40" width="24" height="20" rx="5" />
      <circle cx="50" cy="50" r="5" />
      <path d="M50 66v18M38 80l-8 8M62 80l8 8" />
    </>
  ),
  hoodie: (
    <path d="M40 14c4 6 16 6 20 0l18 10 10 36-10 4-6-18v46H28V46l-6 18-10-4 10-36zM40 14c-2 14 6 24 10 24s12-10 10-24M44 38v12M56 38v12M38 70h24" />
  ),
  pants: <path d="M32 12h36l4 78H56L50 40l-6 50H28zM32 22h36M50 22v18" />,
  tshirt: <path d="M38 16c4 6 20 6 24 0l20 10-8 16-10-4v52H36V38l-10 4-8-16z" />,
  dress: <path d="M42 12h16l-2 16 6 14-4 6 16 40H26l16-40-4-6 6-14zM40 48h20" />,
  blanket: (
    <>
      <path d="M18 34c10-8 54-8 64 0v40c-10 8-54 8-64 0z" />
      <path d="M18 34c10 8 54 8 64 0M30 44v30M42 46v30M54 46v30M66 44v30" />
    </>
  ),
  mug: (
    <>
      <path d="M32 26h36v56c0 4-3 6-6 6H38c-3 0-6-2-6-6z" />
      <path d="M30 18h40v8H30zM32 44h36M32 64h36" />
    </>
  ),
  box: <path d="M50 14 84 30v40L50 86 16 70V30zM16 30l34 16 34-16M50 46v40" />,
};
export const ART_KEYS = Object.keys(ART);
const TONES = [
  ['#eef3f3', '#dde8e8'],
  ['#f3efe8', '#e7dfd2'],
  ['#eef0f4', '#dfe3ea'],
  ['#f1f3ee', '#e2e7dc'],
];

// size="sm" — легка мініатюра (каталог, кошик, списки); за замовчуванням — велике фото
export function ProductImage({ product, index = 0, color, className = '', size, eager }) {
  const big = product.images?.[index];
  const img = (size === 'sm' && product.thumbs?.[index]) || big;
  const [broken, setBroken] = React.useState(false);
  React.useEffect(() => setBroken(false), [img]);
  if (img && !broken) {
    return (
      <img src={img} alt={product.title} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBroken(true)}
        className={'h-full w-full bg-white object-cover ' + className} />
    );
  }
  const tone = TONES[(index + product.title.length) % TONES.length];
  const stroke = colorHex(color || product.colors?.[0]);
  const light = ['#f4f4f2', '#efe8d8', '#d2bf94', '#d9c7a7', '#e7c3bd'].includes(stroke);
  const rot = [0, -8, 8][index % 3];
  const scale = [1, 0.82, 1.12][index % 3];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={'h-full w-full ' + className} role="img" aria-label={product.title}>
      <defs>
        <linearGradient id={'g' + product.id + index} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone[0]} />
          <stop offset="1" stopColor={tone[1]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#g${product.id}${index})`} />
      <ellipse cx="50" cy="92" rx="30" ry="3.5" fill="#000" opacity=".08" />
      <g
        transform={`rotate(${rot} 50 50) translate(50 50) scale(${scale}) translate(-50 -50)`}
        fill={stroke}
        fillOpacity={light ? 1 : 0.92}
        stroke={light ? '#8f8a7c' : '#1d1f1a'}
        strokeOpacity=".55"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {ART[product.art] || ART.box}
      </g>
    </svg>
  );
}

export function Stars({ value = 0, size = 14, onChange }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Оцінка ${value.toFixed?.(1) ?? value} з 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = i <= Math.round(value);
        const el = (
          <Star
            size={size}
            className={filled ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'}
            strokeWidth={1.8}
          />
        );
        return onChange ? (
          <button key={i} type="button" onClick={() => onChange(i)} className="p-1" aria-label={`${i} з 5`}>
            {React.cloneElement(el, { size: 26 })}
          </button>
        ) : (
          <span key={i}>{el}</span>
        );
      })}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = o;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 anim-fade sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`anim-sheet flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}
      >
        {title !== undefined && (
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <h2 className="text-lg font-bold">{title}</h2>
            <IconBtn onClick={onClose} label="Закрити"><X size={20} /></IconBtn>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-line bg-white p-4">{footer}</div>}
      </div>
    </div>
  );
}

export const IconBtn = ({ children, label, className = '', ...p }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={'inline-grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition hover:bg-black/5 ' + className}
    {...p}
  >
    {children}
  </button>
);

export const Btn = ({ children, variant = 'primary', className = '', ...p }) => {
  const v = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800 disabled:bg-zinc-300',
    dark: 'bg-ink text-white hover:bg-black',
    sale: 'bg-sale text-white hover:brightness-95',
    ghost: 'bg-white text-ink ring-1 ring-line hover:bg-zinc-50',
    soft: 'bg-brand-50 text-brand-800 hover:bg-brand-100',
  }[variant];
  return (
    <button
      type="button"
      className={`${/(^|\s)hidden(\s|$)/.test(className) ? '' : 'inline-flex'} min-h-11 items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-semibold transition active:scale-[.98] disabled:cursor-not-allowed ${v} ${className}`}
      {...p}
    >
      {children}
    </button>
  );
};

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={'block ' + className}>
    <span className="mb-1 block text-[13px] font-medium text-ink-soft">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
  </label>
);
export const inputCls =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none transition placeholder:text-zinc-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100';

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`anim-sheet pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            t.type === 'err' ? 'bg-sale' : t.type === 'info' ? 'bg-ink' : 'bg-brand-700'
          }`}
        >
          {t.type === 'err' ? <AlertTriangle size={18} /> : t.type === 'info' ? <Info size={18} /> : <CheckCircle2 size={18} />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog() {
  const { confirmState, setConfirmState } = useStore();
  if (!confirmState) return null;
  const done = (v) => {
    confirmState.resolve(v);
    setConfirmState(null);
  };
  return (
    <Modal open onClose={() => done(false)} title="Підтвердіть дію">
      <div className="p-5">
        <p className="text-[15px]">{confirmState.text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => done(false)}>Скасувати</Btn>
          <Btn variant="sale" onClick={() => done(true)}>{confirmState.okLabel}</Btn>
        </div>
      </div>
    </Modal>
  );
}

export const Price = ({ product, big }) => {
  const sale = product.salePrice && product.salePrice < product.price;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`${big ? 'text-3xl' : 'text-lg'} font-extrabold ${sale ? 'text-sale' : 'text-ink'}`}>
        {new Intl.NumberFormat('uk-UA').format(sale ? product.salePrice : product.price)} ₴
      </span>
      {sale && (
        <span className={`${big ? 'text-lg' : 'text-sm'} text-ink-soft line-through`}>
          {new Intl.NumberFormat('uk-UA').format(product.price)} ₴
        </span>
      )}
    </div>
  );
};
