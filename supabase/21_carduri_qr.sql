-- =====================================================================
-- Carduri cadou fizice cu cod QR unic (lyrasdelivery.ro/carduri)
--  * recepția scanează cardul și îl încarcă (50 / 100 / 150 / 200 / 500 lei sau altă sumă), cu numele, telefonul,
--    emailul clientului și valabilitatea; poate și reîncărca, prelungi sau bloca un card
--  * ospătarul scanează cardul, vede dacă e activ și soldul, și scade consumația (restul rămâne pe card)
--  * fiecare mișcare rămâne în istoric (încărcare, consum, blocare), cu cine și când
-- Conturile ospătarilor NU sunt în tabela staff, ca să nu primească acces la recepție.
-- =====================================================================

create table if not exists public.qr_card_users (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  name     text not null,
  role     text not null check (role in ('reception', 'waiter'))
);
alter table public.qr_card_users enable row level security;   -- fără politici: doar funcțiile de mai jos

-- conturile de ospătar, dacă au fost create în Authentication (rularea din nou le adaugă pe cele noi)
insert into public.qr_card_users(user_id, name, role)
select u.id, n.name, 'waiter'
  from auth.users u join (values ('ospatar@lyrasdelivery.ro', 'Ospătar'), ('ospatar1@lyrasdelivery.ro', 'Ospătar 1'),
                                 ('ospatar2@lyrasdelivery.ro', 'Ospătar 2'), ('ospatar3@lyrasdelivery.ro', 'Ospătar 3')) n(email, name)
    on lower(u.email) = n.email
on conflict (user_id) do nothing;

create table if not exists public.qr_cards (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,              -- conținutul QR-ului de pe card
  holder_name  text not null default '',
  phone        text not null default '',
  email        text,
  balance      numeric(10,2) not null default 0 check (balance >= 0),
  loaded_total numeric(10,2) not null default 0,  -- tot ce s-a încărcat vreodată
  spent_total  numeric(10,2) not null default 0,  -- tot ce s-a consumat
  expires_on   date,                              -- null = fără termen
  blocked      boolean not null default false,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  loaded_at    timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.qr_cards enable row level security;

create table if not exists public.qr_card_tx (
  id            bigint generated always as identity primary key,
  card_id       uuid not null references public.qr_cards(id) on delete cascade,
  kind          text not null check (kind in ('load', 'spend', 'block', 'unblock', 'edit')),
  amount        numeric(10,2) not null default 0,
  balance_after numeric(10,2) not null default 0,
  note          text not null default '',
  by_name       text,
  created_at    timestamptz not null default now()
);
alter table public.qr_card_tx enable row level security;
create index if not exists qr_card_tx_card on public.qr_card_tx(card_id, created_at desc);

-- cine sunt: 'reception' (recepție, admin sau cont de recepție pentru carduri), 'waiter' (ospătar) sau null
create or replace function public.qr_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select 'reception' from public.staff where user_id = auth.uid() and role in ('admin', 'reception')),
    (select role from public.qr_card_users where user_id = auth.uid()));
$$;
create or replace function public.qr_me() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.qr_role() is null then null else jsonb_build_object('role', public.qr_role(), 'admin', public.is_admin(),
    'name', coalesce((select name from public.qr_card_users where user_id = auth.uid()), (select name from public.staff where user_id = auth.uid()),
                     (select split_part(email, '@', 1) from auth.users where id = auth.uid()))) end;
$$;
grant execute on function public.qr_role(), public.qr_me() to authenticated;

-- codul scanat: spațiile de la capete nu contează
create or replace function public.qr_norm(p_code text) returns text language sql immutable as $$ select nullif(trim(coalesce(p_code, '')), '') $$;

-- =====================================================================
-- Carduri preluate din CardApp: păstrează codul lor (nr_card) și ID-ul lor (unique_id).
-- Codul scanat se potrivește exact; dacă nu, se caută ID-ul CardApp sau un cod cuprins în textul scanat (ex. un link).
-- =====================================================================
alter table public.qr_cards add column if not exists source text not null default 'lyra';   -- 'lyra' | 'cardapp'
alter table public.qr_cards add column if not exists ext_id text;                          -- unique_id din CardApp
create index if not exists qr_cards_ext on public.qr_cards(ext_id) where ext_id is not null;

create or replace function public.qr_resolve(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select code from public.qr_cards where code = public.qr_norm(p_code)),
    (select code from public.qr_cards where ext_id = public.qr_norm(p_code) limit 1),
    (select code from public.qr_cards where source = 'cardapp' and length(code) >= 9 and position(code in public.qr_norm(p_code)) > 0 order by length(code) desc limit 1),
    (select code from public.qr_cards where source = 'cardapp' and ext_id is not null and position(ext_id in public.qr_norm(p_code)) > 0 limit 1),
    public.qr_norm(p_code));
$$;
revoke execute on function public.qr_resolve(text) from public, anon, authenticated;

-- starea unui card, cu ultimele mișcări
create or replace function public.qr_card_info(c public.qr_cards) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(c) || jsonb_build_object(
    'exists', true,
    'status', case when c.blocked then 'blocked' when c.expires_on is not null and c.expires_on < (now() at time zone 'Europe/Bucharest')::date then 'expired'
                   when c.balance <= 0 then 'empty' else 'active' end,
    'tx', coalesce((select jsonb_agg(to_jsonb(t) - 'id' order by t.id desc) from
             (select id, kind, amount, balance_after, note, by_name, created_at from public.qr_card_tx where card_id = c.id order by id desc limit 30) t), '[]'));
$$;
revoke execute on function public.qr_card_info(public.qr_cards) from public, anon, authenticated;

create or replace function public.qr_lookup(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.qr_cards; v_code text := public.qr_resolve(p_code);
begin
  if coalesce(public.qr_role(), '') not in ('reception', 'waiter') then raise exception 'Fără acces la carduri.' using errcode = 'P0001'; end if;
  if v_code is null then raise exception 'Scanează sau scrie codul cardului.' using errcode = 'P0001'; end if;
  select * into c from public.qr_cards where qr_cards.code = v_code;
  if not found then return jsonb_build_object('exists', false, 'code', v_code); end if;
  return public.qr_card_info(c);
end $$;

-- recepția: încarcă (sau reîncarcă) un card; la prima încărcare cardul se înregistrează
create or replace function public.qr_load(p_code text, p_amount numeric, p_name text, p_phone text, p_email text, p_expires date, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.qr_cards; v_code text := public.qr_resolve(p_code); who text := (public.qr_me())->>'name'; amt numeric := round(coalesce(p_amount, 0), 2);
begin
  if public.qr_role() is distinct from 'reception' then raise exception 'Doar recepția încarcă cardurile.' using errcode = 'P0001'; end if;
  if v_code is null then raise exception 'Scanează sau scrie codul cardului.' using errcode = 'P0001'; end if;
  if amt < 0 or amt > 10000 then raise exception 'Suma trebuie să fie între 0 și 10.000 lei.' using errcode = 'P0001'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' then raise exception 'Completează numele și telefonul clientului.' using errcode = 'P0001'; end if;
  if coalesce(trim(p_email), '') <> '' and trim(p_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Emailul nu pare corect.' using errcode = 'P0001'; end if;
  if p_expires is not null and p_expires < (now() at time zone 'Europe/Bucharest')::date then raise exception 'Valabilitatea nu poate fi în trecut.' using errcode = 'P0001'; end if;
  select * into c from public.qr_cards where qr_cards.code = v_code for update;
  if not found then
    if amt <= 0 then raise exception 'Alege suma cu care încarci cardul.' using errcode = 'P0001'; end if;
    insert into public.qr_cards(code, holder_name, phone, email, balance, loaded_total, expires_on, note, loaded_at)
      values (v_code, trim(p_name), trim(p_phone), nullif(lower(trim(p_email)), ''), amt, amt, p_expires, coalesce(trim(p_note), ''), now())
      returning * into c;
  else
    if c.blocked then raise exception 'Cardul e blocat. Deblochează-l întâi din gestiune.' using errcode = 'P0001'; end if;
    update public.qr_cards set holder_name = trim(p_name), phone = trim(p_phone), email = nullif(lower(trim(p_email)), ''),
      balance = balance + amt, loaded_total = loaded_total + amt, expires_on = p_expires,
      loaded_at = case when amt > 0 then now() else loaded_at end, updated_at = now()
      where id = c.id returning * into c;
  end if;
  insert into public.qr_card_tx(card_id, kind, amount, balance_after, note, by_name)
    values (c.id, case when amt > 0 then 'load' else 'edit' end, amt, c.balance,
            coalesce(nullif(trim(p_note), ''), case when amt > 0 then '' else 'date client / valabilitate actualizate' end), who);
  return public.qr_card_info(c);
end $$;

-- ospătar (sau recepție): scade consumația; restul rămâne pe card
create or replace function public.qr_spend(p_code text, p_amount numeric, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.qr_cards; v_code text := public.qr_resolve(p_code); who text := (public.qr_me())->>'name'; amt numeric := round(coalesce(p_amount, 0), 2);
begin
  if coalesce(public.qr_role(), '') not in ('reception', 'waiter') then raise exception 'Fără acces la carduri.' using errcode = 'P0001'; end if;
  select * into c from public.qr_cards where qr_cards.code = v_code for update;
  if not found then raise exception 'Cardul nu e încărcat. Trimite clientul la recepție.' using errcode = 'P0001'; end if;
  if c.blocked then raise exception 'Cardul e blocat.' using errcode = 'P0001'; end if;
  if c.expires_on is not null and c.expires_on < (now() at time zone 'Europe/Bucharest')::date then
    raise exception 'Cardul a expirat pe %.', to_char(c.expires_on, 'DD.MM.YYYY') using errcode = 'P0001'; end if;
  if amt <= 0 then raise exception 'Scrie suma consumată.' using errcode = 'P0001'; end if;
  if amt > c.balance then raise exception 'Soldul cardului e doar % lei. Diferența se plătește separat.', to_char(c.balance, 'FM999990.00') using errcode = 'P0001'; end if;
  update public.qr_cards set balance = balance - amt, spent_total = spent_total + amt, updated_at = now() where id = c.id returning * into c;
  insert into public.qr_card_tx(card_id, kind, amount, balance_after, note, by_name) values (c.id, 'spend', amt, c.balance, coalesce(trim(p_note), ''), who);
  return public.qr_card_info(c);
end $$;

-- recepția: blochează / deblochează (card pierdut, furat)
create or replace function public.qr_block(p_code text, p_block boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.qr_cards; who text := (public.qr_me())->>'name';
begin
  if public.qr_role() is distinct from 'reception' then raise exception 'Doar recepția blochează cardurile.' using errcode = 'P0001'; end if;
  update public.qr_cards set blocked = p_block, updated_at = now() where code = public.qr_resolve(p_code) returning * into c;
  if not found then raise exception 'Cardul nu există.' using errcode = 'P0001'; end if;
  insert into public.qr_card_tx(card_id, kind, amount, balance_after, note, by_name)
    values (c.id, case when p_block then 'block' else 'unblock' end, 0, c.balance, coalesce(trim(p_note), ''), who);
  return public.qr_card_info(c);
end $$;

-- gestiune (recepție): toate cardurile și totalurile
create or replace function public.qr_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Bucharest')::date;
begin
  if coalesce(public.qr_role(), '') not in ('reception', 'accounting') then raise exception 'Doar recepția și contabilitatea văd lista cardurilor.' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'cards', coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('status',
        case when c.blocked then 'blocked' when c.expires_on is not null and c.expires_on < today then 'expired' when c.balance <= 0 then 'empty' else 'active' end)
        order by c.updated_at desc) from public.qr_cards c), '[]'),
    'waiters', case when public.qr_role() = 'reception' then coalesce((select jsonb_agg(jsonb_build_object('email', u.email, 'name', w.name, 'role', w.role) order by w.name)
        from public.qr_card_users w join auth.users u on u.id = w.user_id), '[]') else '[]' end);
end $$;

-- admin: adaugă / scoate un cont de ospătar (contul se creează întâi în Supabase → Authentication)
create or replace function public.qr_set_user(p_email text, p_name text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Doar administratorul adaugă ospătari.' using errcode = 'P0001'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Nu există cont cu emailul %. Creează-l întâi în Supabase → Authentication → Add user.', p_email using errcode = 'P0001'; end if;
  if p_role = 'none' then delete from public.qr_card_users where user_id = uid; return; end if;
  if p_role not in ('reception', 'waiter', 'accounting') then raise exception 'Rol necunoscut.' using errcode = 'P0001'; end if;
  insert into public.qr_card_users(user_id, name, role) values (uid, coalesce(nullif(trim(p_name), ''), split_part(p_email, '@', 1)), p_role)
    on conflict (user_id) do update set name = excluded.name, role = excluded.role;
end $$;

grant execute on function public.qr_lookup(text), public.qr_load(text, numeric, text, text, text, date, text), public.qr_spend(text, numeric, text),
  public.qr_block(text, boolean, text), public.qr_overview(), public.qr_set_user(text, text, text) to authenticated;

-- =====================================================================
-- Card cadou virtual (rubrica /carduri, calculatorul cu imprimantă): la fiecare emitere se generează un cod nou,
-- cardul se încarcă cu suma aleasă și se printează / descarcă în format 9:16, cu QR-ul, suma și valabilitatea.
-- =====================================================================
alter table public.qr_cards add column if not exists gift_to text not null default '';   -- „Pentru …” (numele scris pe card)
alter table public.qr_cards add column if not exists message text not null default '';   -- urarea de pe card
alter table public.qr_cards add column if not exists virtual boolean not null default false;

-- cod nou, ușor de citit (fără 0/O, 1/I): LYRA-XXXX-XXXX
create or replace function public.qr_new_code() returns text
language plpgsql volatile set search_path = public as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v text;
begin
  loop
    v := 'LYRA-' || (select string_agg(substr(a, 1 + floor(random() * 32)::int, 1), '' order by g) from generate_series(1, 4) g)
         || '-' || (select string_agg(substr(a, 1 + floor(random() * 32)::int, 1), '' order by g) from generate_series(1, 4) g);
    exit when not exists (select 1 from public.qr_cards where code = v);
  end loop;
  return v;
end $$;
revoke execute on function public.qr_new_code() from public, anon, authenticated;

create or replace function public.qr_issue(p_amount numeric, p_name text, p_phone text, p_email text, p_expires date, p_note text default '',
                                          p_to text default '', p_message text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.qr_cards; v_code text;
begin
  if public.qr_role() is distinct from 'reception' then raise exception 'Doar recepția emite carduri cadou.' using errcode = 'P0001'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Alege valoarea cardului.' using errcode = 'P0001'; end if;
  if length(coalesce(p_message, '')) > 160 then raise exception 'Urarea poate avea cel mult 160 de caractere.' using errcode = 'P0001'; end if;
  v_code := public.qr_new_code();
  perform public.qr_load(v_code, p_amount, p_name, p_phone, p_email, p_expires, coalesce(nullif(trim(p_note), ''), 'card cadou virtual'));
  update public.qr_cards set gift_to = coalesce(trim(p_to), ''), message = coalesce(trim(p_message), ''), virtual = true
   where code = v_code returning * into c;
  return public.qr_card_info(c);
end $$;

-- schimbă doar textul de pe card (pentru retipărire)
create or replace function public.qr_set_text(p_code text, p_to text, p_message text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.qr_cards;
begin
  if public.qr_role() is distinct from 'reception' then raise exception 'Doar recepția modifică textul cardului.' using errcode = 'P0001'; end if;
  if length(coalesce(p_message, '')) > 160 then raise exception 'Urarea poate avea cel mult 160 de caractere.' using errcode = 'P0001'; end if;
  update public.qr_cards set gift_to = coalesce(trim(p_to), ''), message = coalesce(trim(p_message), ''), updated_at = now()
   where code = public.qr_resolve(p_code) returning * into c;
  if not found then raise exception 'Cardul nu există.' using errcode = 'P0001'; end if;
  return public.qr_card_info(c);
end $$;
grant execute on function public.qr_issue(numeric, text, text, text, date, text, text, text), public.qr_set_text(text, text, text) to authenticated;

-- =====================================================================
-- Roluri în plus:
--  * simona@ → gestiune completă a cardurilor (ca recepția, doar pentru carduri; nu primește acces la recepție)
--  * contabilitatecarduri@ → acces moderat: vede doar lista cardurilor emise și soldul rămas, cu descărcare (fără scanare, încărcare, consum)
-- Conturile se creează întâi în Supabase → Authentication; rularea din nou a scriptului le adaugă pe cele noi.
-- =====================================================================
alter table public.qr_card_users drop constraint if exists qr_card_users_role_check;
alter table public.qr_card_users add constraint qr_card_users_role_check check (role in ('reception', 'waiter', 'accounting'));
insert into public.qr_card_users(user_id, name, role)
select u.id, n.name, n.role
  from auth.users u join (values ('simona@lyrasdelivery.ro', 'Simona', 'reception'), ('contabilitatecarduri@lyrasdelivery.ro', 'Contabilitate', 'accounting')) n(email, name, role)
    on lower(u.email) = n.email
on conflict (user_id) do update set role = excluded.role, name = excluded.name;

