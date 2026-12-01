-- Schema PostgreSQL / Supabase pentru migrarea de la stocarea pe fișier (src/lib/server/db.ts).
-- Fiecare tabel corespunde unei colecții din DB; coloanele jsonb păstrează exact tipurile din src/lib/types.ts.
create table settings (id int primary key default 1 check (id = 1), data jsonb not null, updated_at timestamptz not null default now());
create table customers (
  id text primary key, token text unique not null, name text not null, phone text unique not null, email text,
  points int not null default 0, lifetime_points int not null default 0, orders int not null default 0,
  spent numeric(10,2) not null default 0, last_order_at timestamptz, marketing_consent boolean not null default false
);
create sequence order_number start 1001;
create table orders (
  id text primary key, number int unique not null default nextval('order_number'), token text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  status text not null check (status in ('received','confirmed','preparing','ready','delivering','done','rejected','cancelled')),
  events jsonb not null, mode text not null check (mode in ('delivery','pickup')),
  customer jsonb not null, address jsonb, "when" jsonb not null, payment jsonb not null,
  lines jsonb not null, totals jsonb not null, kitchen_note text, promo_code text, reward_id text, group_code text,
  eta_minutes int, reject_reason text, customer_id text references customers(id), points_earned int, marketing_consent boolean
);
create index orders_updated on orders (updated_at desc);
create index orders_open on orders (status) where status not in ('done','rejected','cancelled');
create table groups (code text primary key, host_id text not null, created_at timestamptz not null default now(), status text not null default 'open', members jsonb not null, order_id text);
create table abandoned_carts (id text primary key, phone text, email text, items jsonb not null, total numeric(10,2), updated_at timestamptz not null default now(), consent boolean not null);

-- Acces doar prin API-ul aplicației (cheia service_role); clienții nu citesc direct tabelele.
alter table settings enable row level security; alter table customers enable row level security; alter table orders enable row level security;
alter table groups enable row level security; alter table abandoned_carts enable row level security;
-- Realtime: înlocuiește interogarea periodică din Tracker / administrare cu abonare la modificările din `orders`.
alter publication supabase_realtime add table orders;
