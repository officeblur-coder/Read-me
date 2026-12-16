-- Teste carduri cadou cu QR (pe o copie a bazei; totul se anulează)
begin;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'TEST EȘUAT: %', msg; end if; raise notice 'ok  %', msg; end $$;
create function pg_temp.as_(id text) returns void language sql as $$ select set_config('request.jwt.claim.sub', id, true) $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when sqlstate 'P0001' then return sqlerrm; end $$;
insert into auth.users(id, email) values ('00000000-0000-4000-8000-0000000000c1', 'rx@t.ro'), ('00000000-0000-4000-8000-0000000000c2', 'ospatar@lyrasdelivery.ro'),
  ('00000000-0000-4000-8000-0000000000c3', 'client@t.ro'), ('00000000-0000-4000-8000-0000000000c4', 'contabilitatecarduri@lyrasdelivery.ro'),
  ('00000000-0000-4000-8000-0000000000c5', 'simona@lyrasdelivery.ro');
insert into public.staff(user_id, name, role) values ('00000000-0000-4000-8000-0000000000c1', 'Recepție', 'reception');
insert into public.qr_card_users(user_id, name, role) values ('00000000-0000-4000-8000-0000000000c2', 'Ospătar', 'waiter');
do $$
declare r jsonb; e text;
begin
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c3');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_lookup('LYRA-0001')$q$) like 'Fără acces%', 'clientul nu vede cardurile');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  perform pg_temp.ok(not public.is_staff(), 'ospătarul nu are acces la recepție');
  perform pg_temp.ok((public.qr_lookup('LYRA-0001'))->>'exists' = 'false', 'card neîncărcat: necunoscut');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_load('LYRA-0001', 100, 'Ana', '07', null, null)$q$) like 'Doar recepția%', 'ospătarul nu încarcă');
  -- recepția încarcă
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  r := public.qr_load(' LYRA-0001 ', 150, 'Ana Pop', '0745 111 222', 'Ana@T.ro', ((now() at time zone 'Europe/Bucharest')::date + 365), 'cadou Crăciun');
  perform pg_temp.ok(r->>'code' = 'LYRA-0001' and (r->>'balance')::numeric = 150 and r->>'status' = 'active' and r->>'email' = 'ana@t.ro', 'încărcat 150 lei, activ');
  r := public.qr_load('LYRA-0001', 50, 'Ana Pop', '0745 111 222', 'ana@t.ro', ((now() at time zone 'Europe/Bucharest')::date + 365));
  perform pg_temp.ok((r->>'balance')::numeric = 200 and (r->>'loaded_total')::numeric = 200, 'reîncărcat +50: sold 200');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_load('X-2', 0, 'B', '07', null, null)$q$) like 'Alege suma%', 'card nou fără sumă: refuzat');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_load('X-2', 100, 'B', '07', null, current_date - 3)$q$) like 'Valabilitatea nu poate fi în trecut%', 'valabilitate în trecut: refuzată');
  -- ospătarul scade consumația
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  r := public.qr_spend('LYRA-0001', 73.5, 'masa 4');
  perform pg_temp.ok((r->>'balance')::numeric = 126.5 and (r->>'spent_total')::numeric = 73.5 and r->'tx'->0->>'by_name' = 'Ospătar', 'consum 73,50: rămân 126,50');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_spend('LYRA-0001', 500)$q$) like 'Soldul cardului e doar 126.50%', 'consum peste sold: refuzat');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_spend('NU-EXISTA', 10)$q$) like 'Cardul nu e încărcat%', 'card neîncărcat: refuzat');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_overview()$q$) like 'Doar recepția%', 'ospătarul nu vede gestiunea');
  -- blocat / expirat
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  perform public.qr_block('LYRA-0001', true, 'pierdut');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_spend('LYRA-0001', 10)$q$) like 'Cardul e blocat%', 'card blocat: consum refuzat');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  perform public.qr_block('LYRA-0001', false);
  update public.qr_cards set expires_on = current_date - 1 where code = 'LYRA-0001';
  perform pg_temp.ok((public.qr_lookup('LYRA-0001'))->>'status' = 'expired', 'card expirat: status expirat');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_spend('LYRA-0001', 10)$q$) like 'Cardul a expirat%', 'card expirat: consum refuzat');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  r := public.qr_overview();
  perform pg_temp.ok(jsonb_array_length(r->'cards') = 1 and jsonb_array_length(r->'waiters') = 1, 'gestiune: cardurile și ospătarii');
  -- card preluat din CardApp: se găsește după cod, după ID-ul CardApp sau dintr-un link care conține codul
  insert into public.qr_cards(code, holder_name, balance, loaded_total, source, ext_id) values ('YGU_6931a77ee2ee9', 'Bogdan', 100, 100, 'cardapp', '6931a7b9666238cf2e7c');
  perform pg_temp.ok((public.qr_lookup('YGU_6931a77ee2ee9'))->>'balance' = '100.00', 'CardApp: găsit după cod');
  perform pg_temp.ok((public.qr_lookup('https://cardapp.ro/verifica?card=YGU_6931a77ee2ee9&x=1'))->>'code' = 'YGU_6931a77ee2ee9', 'CardApp: găsit dintr-un link');
  perform pg_temp.ok((public.qr_lookup('6931a7b9666238cf2e7c'))->>'code' = 'YGU_6931a77ee2ee9', 'CardApp: găsit după ID-ul lor');
  perform pg_temp.ok((public.qr_lookup('ALT-COD-123'))->>'exists' = 'false', 'cod necunoscut: rămâne card nou');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  perform pg_temp.ok((public.qr_spend('https://cardapp.ro/c/YGU_6931a77ee2ee9', 40))->>'balance' = '60.00', 'CardApp: ospătarul scade consumația');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  -- Simona: gestiune completă; contabilitatea: doar lista
  insert into public.qr_card_users(user_id, name, role)
  select u.id, n.name, n.role from auth.users u join (values ('simona@lyrasdelivery.ro', 'Simona', 'reception'), ('contabilitatecarduri@lyrasdelivery.ro', 'Contabilitate', 'accounting')) n(email, name, role)
    on lower(u.email) = n.email on conflict (user_id) do update set role = excluded.role, name = excluded.name;
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c5');
  perform pg_temp.ok((public.qr_me())->>'role' = 'reception' and not public.is_staff(), 'Simona: gestiune carduri, fără acces la recepție');
  perform pg_temp.ok(jsonb_array_length((public.qr_overview())->'waiters') >= 1, 'Simona vede gestiunea');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c4');
  perform pg_temp.ok((public.qr_me())->>'role' = 'accounting', 'contabilitate: rol propriu');
  r := public.qr_overview();
  perform pg_temp.ok(jsonb_array_length(r->'cards') >= 1 and jsonb_array_length(r->'waiters') = 0, 'contabilitate: vede cardurile, nu și ospătarii');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_lookup('LYRA-0001')$q$) like 'Fără acces%', 'contabilitate: nu scanează');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_spend('YGU_6931a77ee2ee9', 1)$q$) like 'Fără acces%', 'contabilitate: nu scade consumația');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_load('X-9', 50, 'A', '07', null, null)$q$) like 'Doar recepția%', 'contabilitate: nu încarcă');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_issue(50, 'A', '07', null, null)$q$) like 'Doar recepția%', 'contabilitate: nu emite');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_block('YGU_6931a77ee2ee9', true)$q$) like 'Doar recepția%', 'contabilitate: nu blochează');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c1');
  -- card virtual: cod nou la fiecare emitere
  r := public.qr_issue(200, 'Ion Pop', '0722', null, null, '', 'Maria', 'La mulți ani!');
  perform pg_temp.ok(r->>'code' ~ '^LYRA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$' and (r->>'balance')::numeric = 200 and r->>'virtual' = 'true'
    and r->>'gift_to' = 'Maria' and r->>'message' = 'La mulți ani!' and r->'tx'->0->>'note' = 'card cadou virtual', 'card virtual emis cu 200 lei și cod nou');
  e := (public.qr_issue(50, 'Ion Pop', '0722', null, null))->>'code';
  perform pg_temp.ok(e <> r->>'code', 'a doua emitere: alt cod');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_issue(0, 'A', '07', null, null)$q$) like 'Alege valoarea%', 'card virtual fără sumă: refuzat');
  perform pg_temp.ok((public.qr_set_text(e, 'Dana', 'Poftă bună'))->>'gift_to' = 'Dana', 'textul de pe card se poate schimba');
  perform pg_temp.as_('00000000-0000-4000-8000-0000000000c2');
  perform pg_temp.ok(pg_temp.err($q$select public.qr_issue(100, 'A', '07', null, null)$q$) like 'Doar recepția%', 'ospătarul nu emite carduri');
  perform pg_temp.ok((public.qr_spend(e, 20))->>'balance' = '30.00', 'ospătarul scanează cardul virtual și scade consumația');
end $$;
rollback;
