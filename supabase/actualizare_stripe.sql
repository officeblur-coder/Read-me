-- Lyra: plata online cu cardul (Stripe). Nu atinge meniul, comenzile sau clienții. Opțiunea rămâne oprită până o pornești din admin.
-- Supabase → SQL Editor → New query → lipiți tot fișierul → Run. Se poate rula de mai multe ori.

-- =====================================================================
-- Rapoarte pentru admin: cine a deschis recepția și cât timp, când s-a oprit
-- preluarea comenzilor, comenzi ratate, timp de acceptare, timp promis vs. livrare reală.
-- =====================================================================
create table if not exists public.console_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete set null,
  name         text,
  started_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),   -- consola trimite un semnal la fiecare minut
  ended_at     timestamptz,                           -- „Ieși”; altfel se folosește last_seen_at
  device       text
);
create index if not exists console_sessions_started_idx on public.console_sessions(started_at desc);

create table if not exists public.staff_events (
  id      bigint generated always as identity primary key,
  user_id uuid,
  name    text,
  kind    text not null,          -- console_open, console_close, accepting_on, accepting_off
  detail  text,
  at      timestamptz not null default now()
);
create index if not exists staff_events_at_idx on public.staff_events(at desc);

alter table public.orders add column if not exists accepted_by uuid;
alter table public.orders add column if not exists accepted_by_name text;
alter table public.orders add column if not exists rejected_by_name text;
alter table public.orders add column if not exists eta_first int;     -- timpul promis la acceptare (eta_min se poate schimba ulterior)

alter table public.console_sessions enable row level security;
alter table public.staff_events     enable row level security;
do $$ begin
  drop policy if exists "sessions admin" on public.console_sessions;
  drop policy if exists "events admin" on public.staff_events;
end $$;
create policy "sessions admin" on public.console_sessions for select using (public.is_admin());
create policy "events admin"   on public.staff_events for select using (public.is_admin());
grant select on public.console_sessions, public.staff_events to authenticated;

create or replace function public.staff_name() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(s.name, ''), split_part(u.email, '@', 1))
  from auth.users u left join public.staff s on s.user_id = u.id where u.id = auth.uid();
$$;

-- cine a acceptat / refuzat și timpul promis inițial
create or replace function public.orders_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'new' and new.status = 'prep' then
    new.accepted_by := coalesce(new.accepted_by, auth.uid());
    new.accepted_by_name := coalesce(new.accepted_by_name, public.staff_name());
    new.eta_first := coalesce(old.eta_first, new.eta_min);
  end if;
  if new.status = 'rejected' and old.status <> 'rejected' then
    new.rejected_by_name := coalesce(public.staff_name(), new.rejected_by_name, 'sistem');
  end if;
  return new;
end $$;
drop trigger if exists orders_audit on public.orders;
create trigger orders_audit before update of status on public.orders for each row execute function public.orders_audit();

-- oprirea / pornirea preluării comenzilor online
create or replace function public.settings_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.accepting_orders is distinct from old.accepting_orders then
    insert into public.staff_events(user_id, name, kind) values (auth.uid(), coalesce(public.staff_name(), 'sistem'),
      case when new.accepting_orders then 'accepting_on' else 'accepting_off' end);
  end if;
  return new;
end $$;
drop trigger if exists settings_audit on public.settings;
create trigger settings_audit after update of accepting_orders on public.settings for each row execute function public.settings_audit();

-- consola de recepție: deschidere, semnal, închidere
create or replace function public.console_open(p_device text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if not public.is_staff() then raise exception 'Acces interzis.' using errcode = 'P0001'; end if;
  insert into public.console_sessions(user_id, name, device) values (auth.uid(), public.staff_name(), left(p_device, 120)) returning id into sid;
  insert into public.staff_events(user_id, name, kind) values (auth.uid(), public.staff_name(), 'console_open');
  return sid;
end $$;
create or replace function public.console_ping(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.console_sessions set last_seen_at = now() where id = p_id and user_id = auth.uid() and ended_at is null;
$$;
create or replace function public.console_close(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.console_sessions set ended_at = now(), last_seen_at = now() where id = p_id and user_id = auth.uid() and ended_at is null;
  if found then insert into public.staff_events(user_id, name, kind) values (auth.uid(), public.staff_name(), 'console_close'); end if;
end $$;
grant execute on function public.console_open(text), public.console_ping(uuid), public.console_close(uuid) to authenticated;

-- raportul pentru o perioadă
create or replace function public.admin_report(p_from timestamptz, p_to timestamptz, p_slow_min int default 5) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'Doar administratorul vede rapoartele.' using errcode = 'P0001'; end if;
  with o as (
    select x.*,
      case when coalesce(x.offered_at, x.accepted_at) >= x.created_at then extract(epoch from (coalesce(x.offered_at, x.accepted_at) - x.created_at)) / 60.0 end as accept_min,   -- până la răspunsul recepției
      case when x.status = 'done' and x.done_at >= x.accepted_at then extract(epoch from (x.done_at - x.accepted_at)) / 60.0 end as actual_min,
      coalesce(x.eta_first, x.eta_min) as promised_min,
      (x.status = 'new' and x.offered_at is null and x.created_at < now() - interval '10 minutes'
        and (x.scheduled_for is null or x.scheduled_for < now() + interval '30 minutes')) as unanswered   -- o precomandă e ratată abia aproape de ora ei
    from public.orders x where x.created_at >= p_from and x.created_at < p_to
      and coalesce(x.pay_status, 'none') not in ('pending', 'failed')   -- plățile online neterminate nu sunt comenzi
      and x.reject_reason is distinct from 'Plata online nu a fost finalizată'
  )
  select jsonb_build_object(
    'summary', (select jsonb_build_object(
        'orders', count(*),
        'done', count(*) filter (where status = 'done'),
        'rejected', count(*) filter (where status = 'rejected'),
        'refunded', count(*) filter (where status = 'refunded'),
        'unanswered', count(*) filter (where unanswered),
        'slow_accept', count(*) filter (where accept_min > p_slow_min),
        'missed', count(*) filter (where status = 'rejected' or unanswered),
        'client_cancelled', count(*) filter (where status = 'rejected' and cancelled_by is not null),
        'revenue', coalesce(sum(total) filter (where status = 'done'), 0),
        'lost_revenue', coalesce(sum(total) filter (where status = 'rejected' or unanswered), 0),
        'avg_accept_min', round(avg(accept_min)::numeric, 1),
        'avg_promised_min', round(avg(promised_min) filter (where status = 'done')::numeric, 1),
        'avg_actual_min', round(avg(actual_min) filter (where status = 'done')::numeric, 1),
        'on_time', count(*) filter (where status = 'done' and actual_min <= promised_min + 5),
        'late', count(*) filter (where status = 'done' and actual_min > promised_min + 5),
        'avg_late_min', round(avg(actual_min - promised_min) filter (where status = 'done' and actual_min > promised_min + 5)::numeric, 1))
      from o),
    'orders', coalesce((select jsonb_agg(jsonb_build_object(
        'number', number, 'created_at', created_at, 'name', name, 'mode', mode, 'zone', zone_name, 'total', total,
        'status', case when unanswered then 'unanswered' else status end, 'reject_reason', reject_reason,
        'accepted_by', accepted_by_name, 'rejected_by', rejected_by_name, 'courier', courier_name,
        'accept_min', round(accept_min::numeric, 1), 'promised_min', promised_min, 'final_eta', eta_min,
        'actual_min', round(actual_min::numeric, 1), 'rating', rating) order by created_at desc) from o), '[]'),
    'staff', coalesce((select jsonb_agg(t order by t.accepted desc) from (
        select accepted_by_name as name, count(*) as accepted, round(avg(accept_min)::numeric, 1) as avg_accept_min
        from o where accepted_by_name is not null group by accepted_by_name) t), '[]'),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object(
        'name', s.name, 'started_at', s.started_at, 'ended_at', coalesce(s.ended_at, s.last_seen_at),
        'open', s.ended_at is null and s.last_seen_at > now() - interval '3 minutes',
        'lost', s.ended_at is null and s.last_seen_at <= now() - interval '3 minutes',
        'device', s.device,
        'minutes', round(extract(epoch from (coalesce(s.ended_at, s.last_seen_at) - s.started_at)) / 60.0)) order by s.started_at desc)
      from public.console_sessions s where s.started_at < p_to and coalesce(s.ended_at, s.last_seen_at) >= p_from), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'kind', e.kind, 'at', e.at) order by e.at desc)
      from public.staff_events e where e.at >= p_from and e.at < p_to), '[]')
  ) into r;
  return r;
end $$;
grant execute on function public.admin_report(timestamptz, timestamptz, int) to authenticated;


-- =====================================================================
-- Clientul confirmă timpul de livrare
-- Recepția propune timpul („Propune · 45 min”). Comanda rămâne „new” până când clientul apasă
-- „Accept timpul” (devine „prep”, bucătăria începe) sau „Anulez comanda” (devine „rejected”, anulată de client).
-- Dacă clientul nu răspunde în offer_window_sec secunde, comanda se confirmă singură (sau se anulează, după setare).
-- Precomenzile (ora aleasă de client) nu trec prin acest pas.
-- =====================================================================

alter table public.settings add column if not exists confirm_eta boolean not null default true;
alter table public.settings add column if not exists offer_window_min int not null default 5 check (offer_window_min between 1 and 30);   -- vechi, înlocuit de offer_window_sec
-- timpul în care clientul confirmă (secunde; implicit 30)
alter table public.settings add column if not exists offer_window_sec int not null default 30 check (offer_window_sec between 15 and 1800);
create or replace function public.offer_window_txt(p_sec int) returns text language sql immutable as $$
  select case when p_sec < 60 then p_sec || ' de secunde'
              when p_sec % 60 = 0 then case when p_sec = 60 then 'un minut' else (p_sec / 60) || ' minute' end
              else (p_sec / 60) || ' min ' || (p_sec % 60) || ' s' end;
$$;
alter table public.settings add column if not exists offer_timeout text not null default 'accept' check (offer_timeout in ('accept', 'cancel'));

alter table public.orders add column if not exists offered_at timestamptz;          -- când a propus recepția timpul
alter table public.orders add column if not exists offer_eta int;                   -- minutele propuse
alter table public.orders add column if not exists offer_answer text check (offer_answer in ('accepted', 'cancelled', 'auto_accepted', 'auto_cancelled', 'phone'));
alter table public.orders add column if not exists offer_answered_at timestamptz;
alter table public.orders add column if not exists cancelled_by text;               -- 'client' când clientul a anulat

-- recepția propune timpul (sau îl schimbă cât timp clientul n-a răspuns)
create or replace function public.offer_eta(p_id uuid, p_eta int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders; s public.settings;
begin
  if not public.is_staff() then raise exception 'Doar recepția propune timpul.' using errcode = 'P0001'; end if;
  if p_eta is null or p_eta < 5 or p_eta > 240 then raise exception 'Timpul trebuie să fie între 5 și 240 de minute.' using errcode = 'P0001'; end if;
  select * into s from public.settings where id = 1;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Comanda nu există.' using errcode = 'P0001'; end if;
  if o.status <> 'new' then raise exception 'Comanda #% a primit deja răspuns.', o.number using errcode = 'P0001'; end if;
  update public.orders set offered_at = now(), offer_eta = p_eta, eta_min = p_eta, offer_answer = null, offer_answered_at = null,
         accepted_by = auth.uid(), accepted_by_name = public.staff_name()
   where id = p_id returning * into o;
  insert into public.order_messages(order_id, body) values (o.id, format(
    'Putem %s comanda în %s minute, la %s. Confirmă timpul sau anulează comanda în %s.',
    case when o.mode = 'livrare' then 'livra' else 'pregăti' end, p_eta,
    to_char((now() + make_interval(mins => p_eta)) at time zone s.tz, 'HH24:MI'), public.offer_window_txt(s.offer_window_sec)));
  return jsonb_build_object('offered_at', o.offered_at, 'offer_eta', o.offer_eta);
end $$;

-- intern: închide oferta unei comenzi (răspunsul clientului, telefon sau expirare)
create or replace function public.close_offer(p_id uuid, p_answer text) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders; s public.settings; msg text;
begin
  select * into s from public.settings where id = 1;
  select * into o from public.orders where id = p_id for update;
  if o.status <> 'new' or o.offered_at is null then return o; end if;
  if p_answer in ('accepted', 'auto_accepted', 'phone') then
    perform set_config('lyra.offer_close', '1', true);   -- trecerea în bucătărie vine din răspuns, nu din recepție
    update public.orders set status = 'prep', accepted_at = now(), eta_min = o.offer_eta,
           offer_answer = p_answer, offer_answered_at = now()
     where id = p_id returning * into o;
    perform set_config('lyra.offer_close', '', true);
    msg := format('%s Comanda e în bucătărie, %s la %s.',
      case p_answer when 'accepted' then 'Mulțumim, ai confirmat timpul.' when 'phone' then 'Timpul a fost confirmat telefonic.'
                    else 'Timpul a fost confirmat automat.' end,
      case when o.mode = 'livrare' then 'sosește' else 'e gata de ridicare' end,
      to_char((now() + make_interval(mins => o.offer_eta)) at time zone s.tz, 'HH24:MI'));
  else
    update public.orders set status = 'rejected', offer_answer = p_answer, offer_answered_at = now(),
           cancelled_by = case when p_answer = 'cancelled' then 'client' else 'sistem' end,
           rejected_by_name = case when p_answer = 'cancelled' then 'client' else 'sistem' end,
           reject_reason = case when p_answer = 'cancelled' then 'Anulată de client: timpul de livrare nu convine'
                                else 'Anulată: clientul nu a confirmat timpul' end
     where id = p_id returning * into o;
    msg := case when p_answer = 'cancelled' and o.pay_status in ('paid', 'refunding') then 'Ai anulat comanda.'
                when p_answer = 'cancelled' then 'Ai anulat comanda. Nu ți-a fost reținută nicio sumă.'
                else 'Comanda a fost anulată pentru că timpul nu a fost confirmat.' end;
  end if;
  insert into public.order_messages(order_id, body) values (o.id, msg);
  return o;
end $$;
revoke execute on function public.close_offer(uuid, text) from public, anon, authenticated;

-- ofertele fără răspuns în timpul stabilit se închid după setarea offer_timeout
create or replace function public.settle_offers() returns int
language plpgsql security definer set search_path = public as $$
declare s public.settings; r record; n int := 0;
begin
  select * into s from public.settings where id = 1;
  for r in select id from public.orders
            where status = 'new' and offered_at is not null and offered_at < now() - make_interval(secs => s.offer_window_sec)
  loop
    perform public.close_offer(r.id, case when s.offer_timeout = 'cancel' then 'auto_cancelled' else 'auto_accepted' end);
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function public.settle_offers() to authenticated;

-- răspunsul clientului, din pagina comenzii (linkul secret)
create or replace function public.answer_offer(p_token uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  perform public.settle_offers();
  select * into o from public.orders where token = p_token;
  if not found then raise exception 'Comanda nu a fost găsită.' using errcode = 'P0001'; end if;
  if o.status <> 'new' or o.offered_at is null then
    raise exception '%', case
      when o.offer_answer in ('auto_accepted', 'phone') then 'Timpul a fost deja confirmat. Pentru anulare, sună-ne.'
      when o.offer_answer = 'auto_cancelled' then 'Comanda a fost deja anulată.'
      when o.offered_at is null then 'Restaurantul nu a propus încă un timp.'
      else 'Ai răspuns deja.' end using errcode = 'P0001';
  end if;
  o := public.close_offer(o.id, case when p_accept then 'accepted' else 'cancelled' end);
  return jsonb_build_object('status', o.status);
end $$;
grant execute on function public.offer_eta(uuid, int) to authenticated;
grant execute on function public.answer_offer(uuid, boolean) to anon, authenticated;

-- recepția: clientul a confirmat la telefon
create or replace function public.confirm_offer_phone(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Doar recepția.' using errcode = 'P0001'; end if;
  perform public.close_offer(p_id, 'phone');
end $$;
grant execute on function public.confirm_offer_phone(uuid) to authenticated;

-- urmărirea comenzii: include oferta de timp și închide oferta expirată înainte de afișare
drop function if exists public.get_order(uuid);
create function public.get_order(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare oid uuid; s public.settings;
begin
  select o.id into oid from public.orders o where o.token = p_token;
  if oid is null then return null; end if;
  select * into s from public.settings where id = 1;
  if exists (select 1 from public.orders where id = oid and status = 'new' and offered_at < now() - make_interval(secs => s.offer_window_sec)) then
    perform public.close_offer(oid, case when s.offer_timeout = 'cancel' then 'auto_cancelled' else 'auto_accepted' end);
  end if;
  return (select to_jsonb(x) from (
    select o.number, o.status, o.mode, o.address, o.items, o.subtotal, o.discount, o.discount_label,
           o.points_value, o.delivery_fee, o.packaging, o.sgr, o.total, o.points_earned, o.eta_min, o.created_at,
           o.accepted_at, o.road_at, o.done_at, o.reject_reason, o.rating, o.scheduled_for, o.welcome_value, o.tip, o.tip_pct,
           o.offered_at, o.offer_eta, o.offer_answer, o.cancelled_by, o.payment, o.pay_status, s.offer_window_min as offer_window, s.offer_window_sec, s.offer_timeout, now() as server_now,
           coalesce((select jsonb_agg(jsonb_build_object('body', m.body, 'at', m.created_at) order by m.created_at)
                     from public.order_messages m where m.order_id = o.id), '[]') as messages
    from public.orders o where o.id = oid
  ) x);
end $$;
grant execute on function public.get_order(uuid) to anon, authenticated;

-- rulează la fiecare minut (pg_cron), ca ofertele să se închidă și când nimeni nu are pagina deschisă
do $$ begin
  begin create extension if not exists pg_cron; exception when others then null; end;
  begin perform cron.unschedule('lyra-offers'); exception when others then null; end;
  begin perform cron.schedule('lyra-offers', '* * * * *', 'select public.settle_offers()');
  exception when others then raise notice 'pg_cron indisponibil: ofertele se închid când recepția sau clientul au pagina deschisă.'; end;
end $$;

-- Siguranță: orice „Acceptă” trimis direct (de exemplu de pe un ecran de recepție cu versiunea veche a site-ului)
-- devine propunere către client cât timp confirmarea e pornită. Precomenzile se acceptă direct, ca înainte.
-- Numele începe cu „orders_a_” ca să ruleze înaintea celorlalte triggere ale comenzii.
create or replace function public.orders_a_offer() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.settings;
begin
  if old.status <> 'new' or new.status <> 'prep' or old.scheduled_for is not null then return new; end if;
  if coalesce(current_setting('lyra.offer_close', true), '') = '1' then return new; end if;
  select * into s from public.settings where id = 1;
  if not s.confirm_eta then return new; end if;
  new.status := 'new'; new.accepted_at := null; new.offer_answer := null; new.offer_answered_at := null;
  new.offer_eta := greatest(5, least(240, coalesce(new.eta_min, old.offer_eta, 30)));
  new.eta_min := new.offer_eta;
  if old.offered_at is not null and old.offer_eta = new.offer_eta then
    new.offered_at := old.offered_at;   -- același timp apăsat din nou: nu repornim numărătoarea și nu repetăm mesajul
    return new;
  end if;
  new.offered_at := now();
  new.accepted_by := coalesce(auth.uid(), old.accepted_by); new.accepted_by_name := coalesce(public.staff_name(), old.accepted_by_name);
  insert into public.order_messages(order_id, body) values (new.id, format(
    'Putem %s comanda în %s minute, la %s. Confirmă timpul sau anulează comanda în %s.',
    case when new.mode = 'livrare' then 'livra' else 'pregăti' end, new.offer_eta,
    to_char((now() + make_interval(mins => new.offer_eta)) at time zone s.tz, 'HH24:MI'), public.offer_window_txt(s.offer_window_sec)));
  return new;
end $$;
drop trigger if exists orders_a_offer on public.orders;
create trigger orders_a_offer before update of status on public.orders for each row execute function public.orders_a_offer();

-- mesajul „Comanda a fost acceptată…” trimis de ecranul vechi nu ajunge la client cât timp așteptăm răspunsul lui
create or replace function public.messages_skip_old_accept() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.body like 'Comanda a fost acceptată.%' and exists (select 1 from public.orders where id = new.order_id and status = 'new' and offered_at is not null) then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists messages_skip_old_accept on public.order_messages;
create trigger messages_skip_old_accept before insert on public.order_messages for each row execute function public.messages_skip_old_accept();



-- =====================================================================
-- Plata online cu cardul (Stripe Checkout)
-- Clientul alege „Card online”, comanda se salvează cu pay_status = 'pending' și NU apare la recepție.
-- Funcția Edge `pay` deschide pagina de plată Stripe; webhook-ul `stripe-webhook` marchează comanda plătită,
-- iar abia atunci recepția o vede (și primește notificarea). Plata neterminată în 30 de minute anulează comanda.
-- Comanda plătită și apoi refuzată / anulată se rambursează automat pe card.
-- Configurare: supabase/functions/pay/README.md. Până atunci opțiunea nu apare pe site (online_pay_on = false).
-- =====================================================================

alter table public.settings add column if not exists online_pay_on boolean not null default false;

alter table public.orders add column if not exists pay_status text not null default 'none'
  check (pay_status in ('none', 'pending', 'paid', 'failed', 'refunding', 'refunded'));
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists stripe_session text;
alter table public.orders add column if not exists stripe_payment text;      -- payment_intent
alter table public.orders add column if not exists stripe_refund text;
create index if not exists orders_pay_pending_idx on public.orders(created_at) where pay_status = 'pending';

-- la plasare: „online” doar când plata e pornită; comanda așteaptă plata
create or replace function public.orders_pay_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.scheduled_for is not null and new.payment is distinct from 'online' then
    raise exception 'Precomenzile se plătesc online, cu cardul.' using errcode = 'P0001';
  end if;
  -- zone de livrare cu „doar plată online” (admin → Zone livrare)
  if new.mode = 'livrare' and new.payment is distinct from 'online' then
    declare zn text; begin
      select name into zn from public.zone_for(new.lat, new.lng) where online_only;
      if zn is not null then
        raise exception 'În zona % plata se face doar online, cu cardul.', zn using errcode = 'P0001';
      end if;
    end;
  end if;
  if new.payment = 'online' then
    if not coalesce((select online_pay_on from public.settings where id = 1), false) then
      raise exception 'Plata online nu este disponibilă acum. Alege plata la livrare.' using errcode = 'P0001';
    end if;
    new.pay_status := 'pending';
  else
    new.pay_status := 'none';
  end if;
  return new;
end $$;
drop trigger if exists orders_pay_insert on public.orders;
create trigger orders_pay_insert before insert on public.orders for each row execute function public.orders_pay_insert();

-- recepția nu vede comenzile neplătite (nici prin citire directă)
drop policy if exists "orders own read" on public.orders;
create policy "orders own read" on public.orders for select
  using (customer_id = auth.uid() or (public.is_staff() and pay_status not in ('pending', 'failed')));

-- apelate doar de funcțiile Edge (cheia service_role)
create or replace function public.pay_order_info(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', o.id, 'number', o.number, 'total', o.total, 'email', o.email, 'pay_status', o.pay_status,
    'payment', o.payment, 'status', o.status, 'created_at', o.created_at, 'site_url', s.site_url, 'stripe_session', o.stripe_session)
  from public.orders o, public.settings s where s.id = 1 and o.token = p_token;
$$;
create or replace function public.pay_set_session(p_order uuid, p_session text) returns void
language sql security definer set search_path = public as $$
  update public.orders set stripe_session = p_session where id = p_order and pay_status = 'pending';
$$;
create or replace function public.pay_mark_paid(p_order uuid, p_session text, p_payment text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  update public.orders set pay_status = 'paid', paid_at = now(), stripe_session = coalesce(p_session, stripe_session), stripe_payment = p_payment
   where id = p_order and pay_status in ('pending', 'failed') returning * into o;
  if not found then return false; end if;
  -- plata a venit după ce comanda expirase: o rambursăm imediat
  if o.status = 'rejected' then
    update public.orders set pay_status = 'refunding' where id = o.id;
    perform public.pay_request_refund(o.id);
  else
    insert into public.order_messages(order_id, body) values (o.id, 'Plata cu cardul a fost primită. Mulțumim!');
  end if;
  return true;
end $$;
create or replace function public.pay_mark_failed(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.orders set pay_status = 'failed', status = 'rejected', cancelled_by = 'sistem', rejected_by_name = 'sistem',
         reject_reason = 'Plata online nu a fost finalizată'
   where id = p_order and pay_status = 'pending' and status = 'new';
end $$;
create or replace function public.pay_mark_refunded(p_order uuid, p_refund text) returns void
language sql security definer set search_path = public as $$
  update public.orders set pay_status = 'refunded', stripe_refund = p_refund where id = p_order and pay_status in ('paid', 'refunding');
$$;
revoke execute on function public.pay_order_info(uuid), public.pay_set_session(uuid, text), public.pay_mark_paid(uuid, text, text),
  public.pay_mark_failed(uuid), public.pay_mark_refunded(uuid, text) from public, anon, authenticated;
grant execute on function public.pay_order_info(uuid), public.pay_set_session(uuid, text), public.pay_mark_paid(uuid, text, text),
  public.pay_mark_failed(uuid), public.pay_mark_refunded(uuid, text) to service_role;

-- cere funcției `pay` rambursarea (pg_net); secretele: vault 'pay_url', 'push_secret' (același secret ca la notificări)
create or replace function public.pay_request_refund(p_order uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare url text; secret text;
begin
  begin
    select decrypted_secret into url from vault.decrypted_secrets where name = 'pay_url' limit 1;
    select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_secret' limit 1;
  exception when others then url := null; end;
  if url is null or secret is null then
    raise warning 'Rambursarea comenzii % trebuie făcută manual din Stripe (lipsește pay_url / push_secret).', p_order;
    return false;
  end if;
  perform net.http_post(url := url, body := jsonb_build_object('action', 'refund', 'order_id', p_order),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-pay-secret', secret));
  return true;
end $$;
revoke execute on function public.pay_request_refund(uuid) from public, anon, authenticated;

-- comanda plătită devine refuzată / anulată / rambursată din admin: banii se întorc pe card
create or replace function public.orders_pay_refund() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pay_status = 'paid' and new.status in ('rejected', 'refunded') and old.status is distinct from new.status then
    update public.orders set pay_status = 'refunding' where id = new.id;
    perform public.pay_request_refund(new.id);
    insert into public.order_messages(order_id, body) values (new.id, 'Plata cu cardul îți va fi returnată automat (de obicei în 3–5 zile lucrătoare).');
  end if;
  return new;
end $$;
drop trigger if exists orders_pay_refund on public.orders;
create trigger orders_pay_refund after update of status on public.orders for each row execute function public.orders_pay_refund();

-- plățile neterminate în 30 de minute anulează comanda (punctele și bonusul revin clientului)
create or replace function public.expire_unpaid() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.orders where pay_status = 'pending' and status = 'new' and created_at < now() - interval '30 minutes' loop
    perform public.pay_mark_failed(r.id); n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function public.expire_unpaid() to authenticated;
do $$ begin
  begin perform cron.unschedule('lyra-unpaid'); exception when others then null; end;
  begin perform cron.schedule('lyra-unpaid', '*/5 * * * *', 'select public.expire_unpaid()');
  exception when others then null; end;
end $$;

