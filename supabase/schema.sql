-- ════════════════════════════════════════════════════════════════
--  ОПОРА — схема бази даних для Supabase (PostgreSQL)
--  Таблиці: products, customers, orders, waitlist, reviews (+ settings)
--  Виконайте у Supabase → SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ───────── Товари ─────────
create table if not exists public.products (
  id           text primary key default ('p' || substr(gen_random_uuid()::text, 1, 8)),
  title        text        not null,
  sku          text        not null,
  supplier     text        not null default '',          -- бачить тільки адмін (див. view нижче)
  category     text        not null check (category in ('military','men','women','home')),
  drop_price   numeric(10,2) not null default 0,          -- закупівельна ціна (лише адмін)
  price        numeric(10,2) not null check (price > 0),
  sale_price   numeric(10,2) check (sale_price is null or sale_price < price),
  sizes        text[]      not null default '{}',
  out_sizes    text[]      not null default '{}',
  colors       text[]      not null default '{}',
  stock        text        not null default 'in' check (stock in ('in','low','out')),
  hit          boolean     not null default false,
  size_type    text        check (size_type in ('clothes','shoes')),
  bundle_with  text        references public.products(id) on delete set null,
  description  text        not null default '',
  specs        jsonb       not null default '[]',         -- [["Матеріал","Cordura"], ...]
  images       text[]      not null default '{}',         -- URL з Supabase Storage
  art          text        not null default 'box',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_sale_idx on public.products ((sale_price is not null));
create unique index if not exists products_sku_uidx on public.products (sku);

-- Публічна вітрина без дроп-ціни та постачальника
create or replace view public.products_public
with (security_invoker = false) as
select id, title, sku, category, price, sale_price, sizes, out_sizes, colors, stock, hit,
       size_type, bundle_with, description, specs, images, art, created_at,
       case when sale_price is not null then round((1 - sale_price / price) * 100) else 0 end as discount_pct
from public.products;

-- ───────── Покупці (ключ — телефон) ─────────
create table if not exists public.customers (
  phone       text primary key check (phone ~ '^\+380\d{9}$'),
  first_name  text not null default '',
  last_name   text not null default '',
  city        text not null default '',
  delivery    text not null default 'np' check (delivery in ('np','ukr')),
  branch      text not null default '',
  note        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ───────── Замовлення ─────────
create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  number        integer unique not null default nextval('public.order_number_seq'),
  phone         text not null references public.customers(phone) on update cascade,
  customer      jsonb not null,            -- знімок ПІБ/міста/відділення на момент замовлення
  items         jsonb not null,            -- [{product_id, title, sku, supplier, size, color, qty, price, full_price, drop_price, bundle}]
  sale_saving   numeric(10,2) not null default 0,
  bundle_saving numeric(10,2) not null default 0,
  promo_code    text not null default '',
  promo_saving  numeric(10,2) not null default 0,
  goods_total   numeric(10,2) not null,    -- товари після всіх знижок
  delivery      numeric(10,2) not null default 0,
  total         numeric(10,2) not null,
  drop_cost     numeric(10,2) not null default 0,
  profit        numeric(10,2) generated always as (goods_total - drop_cost) stored,
  payment       text not null check (payment in ('online','cod')),
  prepay        numeric(10,2) not null default 0,
  paid_amount   numeric(10,2) not null default 0,
  status        text not null default 'new' check (status in ('new','supplier','paid','shipped','done')),
  ttn           text not null default '',
  comment       text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists orders_phone_idx on public.orders (phone);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- ───────── Лист очікування ─────────
create table if not exists public.waitlist (
  id             uuid primary key default gen_random_uuid(),
  product_id     text references public.products(id) on delete cascade,
  product_title  text not null,
  size           text not null default '',
  phone          text not null check (phone ~ '^\+380\d{9}$'),
  notified       boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (product_id, size, phone)
);

-- ───────── Відгуки ─────────
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references public.products(id) on delete cascade,
  name        text not null,
  rating      smallint not null check (rating between 1 and 5),
  text        text not null,
  approved    boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists reviews_product_idx on public.reviews (product_id);

-- ───────── Налаштування магазину (1 рядок) ─────────
create table if not exists public.settings (
  id                   smallint primary key default 1 check (id = 1),
  free_shipping_from   numeric(10,2) not null default 3000,
  delivery_cost        numeric(10,2) not null default 90,
  promo_enabled        boolean not null default true,
  promo_codes          jsonb not null default '[{"code":"ЗСУ5","percent":5,"active":true}]',
  cod_enabled          boolean not null default true,
  cod_prepay           numeric(10,2) not null default 200,
  telegram             text not null default '',
  viber                text not null default ''
);
insert into public.settings (id) values (1) on conflict do nothing;

-- ───────── updated_at тригер ─────────
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists t_products_touch on public.products;
create trigger t_products_touch before update on public.products for each row execute function public.touch_updated_at();
drop trigger if exists t_customers_touch on public.customers;
create trigger t_customers_touch before update on public.customers for each row execute function public.touch_updated_at();
drop trigger if exists t_orders_touch on public.orders;
create trigger t_orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- ───────── CRM: клієнти зі статистикою та автотегами ─────────
create or replace view public.customers_crm as
select c.*,
       coalesce(s.orders_count, 0) as orders_count,
       coalesce(s.ltv, 0)          as ltv,
       s.last_order_at,
       case
         when coalesce(s.ltv,0) >= 10000 or coalesce(s.orders_count,0) >= 5 then 'VIP'
         when coalesce(s.orders_count,0) >= 2 then 'Постійний'
         else 'Новий'
       end as tag
from public.customers c
left join (
  select phone, count(*) as orders_count, sum(total) as ltv, max(created_at) as last_order_at
  from public.orders group by phone
) s using (phone);

-- ───────── Аналітика ─────────
create or replace view public.sales_by_supplier as
select i->>'supplier' as supplier,
       sum((i->>'qty')::int)                                   as units,
       sum((i->>'price')::numeric * (i->>'qty')::int)          as revenue,
       sum(((i->>'price')::numeric - (i->>'drop_price')::numeric) * (i->>'qty')::int) as profit
from public.orders o, jsonb_array_elements(o.items) i
group by 1 order by revenue desc;

create or replace view public.waitlist_demand as
select product_id, product_title, size, count(*) filter (where not notified) as waiting, max(created_at) as last_request
from public.waitlist group by 1,2,3 order by waiting desc;

-- ───────── Безпека (RLS) ─────────
-- Адмін — користувач Supabase Auth з app_metadata.role = 'admin'
create or replace function public.is_admin() returns boolean language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

alter table public.products  enable row level security;
alter table public.customers enable row level security;
alter table public.orders    enable row level security;
alter table public.waitlist  enable row level security;
alter table public.reviews   enable row level security;
alter table public.settings  enable row level security;

-- Товари: читає лише адмін (вітрина — через view products_public), пише лише адмін
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());
grant select on public.products_public to anon, authenticated;

-- Покупці / замовлення: повний доступ адміну.
-- Покупець бачить свої дані після входу за телефоном (Supabase Phone OTP): auth.jwt()->>'phone'
drop policy if exists customers_admin on public.customers;
create policy customers_admin on public.customers for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists customers_self on public.customers;
create policy customers_self on public.customers for select using ('+' || (auth.jwt() ->> 'phone') = phone);

drop policy if exists orders_admin on public.orders;
create policy orders_admin on public.orders for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists orders_self on public.orders;
create policy orders_self on public.orders for select using ('+' || (auth.jwt() ->> 'phone') = phone);

-- Відгуки: читають усі, пишуть усі, модерує адмін
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select using (approved or public.is_admin());
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert with check (rating between 1 and 5 and length(text) between 5 and 2000);
drop policy if exists reviews_admin on public.reviews;
create policy reviews_admin on public.reviews for update using (public.is_admin());

-- Лист очікування: будь-хто може залишити номер, бачить лише адмін
drop policy if exists waitlist_insert on public.waitlist;
create policy waitlist_insert on public.waitlist for insert with check (true);
drop policy if exists waitlist_admin on public.waitlist;
create policy waitlist_admin on public.waitlist for all using (public.is_admin()) with check (public.is_admin());

-- Налаштування: читають усі (поріг доставки, промо-прапорець), змінює адмін
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update using (public.is_admin());

-- ───────── Оформлення замовлення гостем (без логіну) ─────────
-- Ціни перераховуються на сервері з таблиці products — клієнт не може їх підмінити.
create or replace function public.place_order(
  p_phone text, p_customer jsonb, p_items jsonb, p_payment text, p_promo text default '', p_comment text default ''
) returns table(order_number int, order_total numeric)
language plpgsql security definer set search_path = public as $$
declare
  s settings; it jsonb; pr products; v_items jsonb := '[]'; v_full numeric := 0; v_goods numeric := 0;
  v_bundle numeric := 0; v_promo numeric := 0; v_pct numeric := 0; v_drop numeric := 0; v_after numeric; v_deliv numeric; v_unit numeric;
  v_prepay numeric := 0; v_no int; v_total numeric;
begin
  if p_phone !~ '^\+380\d{9}$' then raise exception 'bad phone'; end if;
  select * into s from settings where id = 1;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from products where id = it->>'product_id';
    if pr is null or pr.stock = 'out' then raise exception 'product unavailable: %', it->>'product_id'; end if;
    v_unit := coalesce(pr.sale_price, pr.price);
    v_full  := v_full  + pr.price * (it->>'qty')::int;
    v_goods := v_goods + v_unit * (it->>'qty')::int;
    v_drop  := v_drop  + pr.drop_price * (it->>'qty')::int;
    if coalesce(it->>'bundle','') <> '' then v_bundle := v_bundle + round(v_unit * (it->>'qty')::int * 0.1); end if;
    v_items := v_items || jsonb_build_object('product_id', pr.id, 'title', pr.title, 'sku', pr.sku, 'supplier', pr.supplier,
      'category', pr.category, 'size', it->>'size', 'color', it->>'color', 'qty', (it->>'qty')::int,
      'price', v_unit, 'full_price', pr.price, 'drop_price', pr.drop_price, 'bundle', coalesce(it->>'bundle',''));
  end loop;
  if s.promo_enabled and p_promo <> '' then
    select (c->>'percent')::numeric into v_pct from jsonb_array_elements(s.promo_codes) c
    where upper(c->>'code') = upper(p_promo) and (c->>'active')::boolean limit 1;
    v_promo := round((v_goods - v_bundle) * coalesce(v_pct,0) / 100);
  end if;
  v_after := v_goods - v_bundle - v_promo;
  v_deliv := case when v_after >= s.free_shipping_from then 0 else s.delivery_cost end;
  v_total := v_after + v_deliv;
  if p_payment = 'cod' then v_prepay := least(s.cod_prepay, v_total); end if;

  insert into customers (phone, first_name, last_name, city, delivery, branch)
  values (p_phone, p_customer->>'first_name', p_customer->>'last_name', p_customer->>'city', p_customer->>'delivery', p_customer->>'branch')
  on conflict (phone) do update set first_name = excluded.first_name, last_name = excluded.last_name,
    city = excluded.city, delivery = excluded.delivery, branch = excluded.branch;

  insert into orders (phone, customer, items, sale_saving, bundle_saving, promo_code, promo_saving, goods_total, delivery, total,
                      drop_cost, payment, prepay, status, comment)
  values (p_phone, p_customer, v_items, v_full - v_goods, v_bundle, case when v_pct > 0 then p_promo else '' end, v_promo,
          v_after, v_deliv, v_total, v_drop, p_payment, v_prepay, 'new', p_comment)
  returning number into v_no;
  -- status → 'paid' ставить вебхук Monobank/LiqPay (Edge Function) після успішної оплати
  return query select v_no, v_total;
end $$;
grant execute on function public.place_order to anon, authenticated;

-- Автозаповнення за телефоном у кошику (повертає лише дані доставки, без історії)
create or replace function public.lookup_customer(p_phone text)
returns table(first_name text, last_name text, city text, delivery text, branch text)
language sql security definer set search_path = public as $$
  select first_name, last_name, city, delivery, branch from customers where phone = p_phone
$$;
grant execute on function public.lookup_customer to anon, authenticated;
