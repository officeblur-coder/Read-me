-- Teste registrul de platouri (pe o copie a bazei; totul se anulează). psql -v ON_ERROR_STOP=1 -f supabase/tests/platouri_test.sql
begin;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'TEST EȘUAT: %', msg; end if; raise notice 'ok  %', msg; end $$;
create function pg_temp.as_user(id text) returns void language sql as $$ select set_config('request.jwt.claim.sub', id, true) $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$
begin execute sql; return null; exception when sqlstate 'P0001' then return sqlerrm; end $$;

insert into auth.users(id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'platouri@lyrasdelivery.ro'),
  ('00000000-0000-4000-8000-0000000000e2', 'simona@lyrasdelivery.ro'),
  ('00000000-0000-4000-8000-0000000000e3', 'client@t.ro'),
  ('00000000-0000-4000-8000-0000000000e4', 'rx@t.ro');
insert into public.staff(user_id, name, role) values ('00000000-0000-4000-8000-0000000000e4', 'Rx', 'reception');
-- conturile se leagă singure la rularea scriptului
insert into public.platter_users(user_id, name, role)
select u.id, n.name, n.role from auth.users u join (values ('platouri@lyrasdelivery.ro', 'Recepție platouri', 'editor'), ('simona@lyrasdelivery.ro', 'Simona', 'checker')) n(email, name, role)
  on lower(u.email) = n.email on conflict (user_id) do nothing;
delete from vault.decrypted_secrets where name = 'resend_api_key';
insert into vault.decrypted_secrets values ('resend_api_key', 're_test');

do $$
declare r jsonb; pid uuid; tok uuid; e text;
begin
  -- acces
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e3');
  perform pg_temp.ok(public.platter_list() is null, 'clientul obișnuit nu vede registrul');
  perform pg_temp.ok(not public.is_staff(), 'contul de platouri nu e personal de recepție');
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e1');
  perform pg_temp.ok(not public.is_staff(), 'contul platouri nu are acces la recepție');
  perform pg_temp.ok(public.platter_me()->>'role' = 'editor', 'contul platouri introduce');

  -- introducere
  r := public.platter_save(jsonb_build_object('name', 'Ana Pop', 'phone', '0745 111 222', 'address', 'Str. Lungă 3', 'email', 'Ana@T.ro',
        'dispatcher', 'Maria', 'delivery_date', ((now() at time zone 'Europe/Bucharest')::date + 1)::text, 'delivery_time', '12:00',
        'lines', jsonb_build_array(jsonb_build_object('name', 'Platou rece', 'qty', 2, 'price', 250), jsonb_build_object('name', 'Platou cald', 'qty', 1, 'price', 180.5),
                                   jsonb_build_object('name', '', 'qty', 1, 'price', 1))));
  pid := (r->>'id')::uuid;
  perform pg_temp.ok((r->>'total')::numeric = 680.5 and (r->>'qty')::int = 3 and r->>'email' = 'ana@t.ro' and r->>'created_by' = 'Recepție platouri', 'totalul și bucățile se calculează din rânduri');
  perform pg_temp.ok(not (r ? 'token'), 'tokenul de plată nu ajunge în registru');
  e := pg_temp.err($q$select public.platter_save('{"name":"X","phone":"07","delivery_date":"2026-12-20","lines":[]}')$q$);
  perform pg_temp.ok(e like 'Adaugă cel puțin un produs%', 'fără produse: refuzat');
  e := pg_temp.err($q$select public.platter_save('{"name":"X","phone":"07","lines":[{"name":"A","qty":1,"price":1}]}')$q$);
  perform pg_temp.ok(e like 'Alege data livrării%', 'fără data livrării: refuzat');

  -- Simona: vede și verifică, nu introduce
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e2');
  perform pg_temp.ok(jsonb_array_length(public.platter_list()->'orders') = 1, 'Simona vede registrul');
  e := pg_temp.err(format($q$select public.platter_save('{"id":"%s","name":"X","phone":"07","delivery_date":"2026-12-20","lines":[{"name":"A","qty":1,"price":1}]}')$q$, pid));
  perform pg_temp.ok(e like 'Doar recepția%', 'Simona nu modifică');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_send_pay(%L)', pid)) like 'Doar recepția%', 'Simona nu trimite plata');
  perform public.platter_verify(pid, true);
  perform pg_temp.ok((select verified_by = 'Simona' and verified_at is not null from public.platter_orders where platter_orders.id = pid), 'Simona bifează verificat');

  -- cererea de plată pe email
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e4');   -- și recepția obișnuită poate introduce
  r := public.platter_send_pay(pid);
  perform pg_temp.ok(r->>'email' = 'ana@t.ro' and (select pay_status = 'sent' and pay_sent_count = 1 from public.platter_orders where platter_orders.id = pid), 'cererea de plată trimisă, status „trimis”');
  tok := (select token from public.platter_orders where platter_orders.id = pid);
  perform pg_temp.ok((select convert_from(body, 'utf8') like '%/platouri/plata/' || tok || '%' and convert_from(body, 'utf8') like '%680.50 lei%'
                      from net.http_request_queue where url = 'https://api.resend.com/emails' order by id desc limit 1), 'emailul are linkul de plată și suma integrală');
  perform pg_temp.ok((public.platter_public(tok))->>'total' = '680.50' and not (public.platter_public(tok) ? 'phone'), 'pagina de plată arată suma, fără date personale');

  perform pg_temp.ok((select count(*) = 4 and bool_or(name like 'Platou Festiv%' and price = 255) from public.platter_products where active), 'cele 4 produse de sărbători, Platoul Festiv 255 lei');
  perform pg_temp.ok(public.platter_wine('[{"name":"Platou Festiv Signature Lyra (1,8 kg)","qty":3},{"name":"Ciorbă de burtă","qty":2}]') = 3, 'o sticlă de vin la fiecare Platou Festiv');
  -- schimbarea produselor după verificare cere verificare din nou
  r := public.platter_save(jsonb_build_object('id', pid, 'name', 'Ana Pop', 'phone', '0745 111 222', 'email', 'ana@t.ro', 'delivery_date', ((now() at time zone 'Europe/Bucharest')::date + 1)::text,
        'lines', jsonb_build_array(jsonb_build_object('name', 'Platou rece', 'qty', 3, 'price', 250))));
  perform pg_temp.ok((r->>'total')::numeric = 750 and r->>'verified_at' is null, 'modificat după verificare: verificarea se anulează');

  -- plata confirmată de Stripe (funcția Edge)
  perform public.platter_mark_paid(pid, 'cs_1', 'pi_1');
  perform pg_temp.ok((select pay_status = 'paid' and paid_at is not null from public.platter_orders where platter_orders.id = pid), 'plata confirmată apare în registru');
  e := pg_temp.err(format($q$select public.platter_save('{"id":"%s","name":"Ana","phone":"07","delivery_date":"2026-12-20","lines":[{"name":"A","qty":1,"price":1}]}')$q$, pid));
  perform pg_temp.ok(e like 'Comanda e deja plătită%', 'plătită: suma nu se mai schimbă');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_send_pay(%L)', pid)) like '%deja plătită%', 'plătită: nu se mai trimite cerere');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_cancel(%L, true)', pid)) like '%plătită%', 'plătită: nu se anulează de aici');
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e3');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_verify(%L, false)', pid)) like 'Fără acces%', 'clientul nu atinge registrul');
  -- cash / tichete de vacanță: recepția bifează achitat
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e1');
  perform pg_temp.ok(pg_temp.err($q$select public.platter_save('{"name":"X","phone":"07","pay_method":"tichete","delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":1}]}')$q$) like '%tichete de vacanță nu mai este disponibilă%', 'comandă nouă cu tichete: refuzată');
  insert into public.platter_orders(id, name, phone, pay_method, delivery_date, lines, qty, total) values ('00000000-0000-4000-8000-00000000d001', 'Dan', '0700', 'tichete', '2026-12-24', '[{"name":"Platou Festiv Signature Lyra (1,8 kg)","qty":1,"price":255}]', 1, 255);
  r := public.platter_save(jsonb_build_object('id', '00000000-0000-4000-8000-00000000d001', 'name', 'Dan', 'phone', '0700', 'pay_method', 'tichete', 'delivery_date', '2026-12-24',
        'lines', jsonb_build_array(jsonb_build_object('name', 'Platou Festiv Signature Lyra (1,8 kg)', 'qty', 1, 'price', 255))));
  pid := (r->>'id')::uuid;
  perform pg_temp.ok(r->>'pay_method' = 'tichete' and r->>'pay_status' = 'none', 'comandă veche cu tichete: rămâne cu tichete, neachitată');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_send_pay(%L)', pid)) like '%tichete de vacanță%', 'la tichete nu se trimite link de plată');
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e2');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_mark_manual(%L, true)', pid)) like 'Doar recepția%', 'Simona nu bifează plata');
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e1');
  perform public.platter_mark_manual(pid, true);
  perform pg_temp.ok((select pay_status = 'paid' and paid_by = 'Recepție platouri' from public.platter_orders where platter_orders.id = pid), 'recepția bifează achitat');
  e := pg_temp.err(format($q$select public.platter_save('{"id":"%s","name":"Dan","phone":"07","pay_method":"cash","delivery_date":"2026-12-24","lines":[{"name":"Platou Festiv Signature Lyra (1,8 kg)","qty":1,"price":255}]}')$q$, pid));
  perform pg_temp.ok(e like '%modul de plată nu se mai schimbă%', 'achitată: modul de plată nu se schimbă');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_cancel(%L, true)', pid)) like '%debifează%', 'achitată cash/tichete: întâi se debifează, apoi se anulează');
  perform public.platter_mark_manual(pid, false);
  perform pg_temp.ok((select pay_status = 'none' and paid_at is null from public.platter_orders where platter_orders.id = pid), 'bifa se poate scoate');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_mark_manual(%L, true)', (select id from public.platter_orders where pay_method = 'online' limit 1))) like 'Plata online se confirmă singură%', 'online nu se bifează de mână');
  -- cash + card: sumele trebuie să dea totalul
  e := pg_temp.err($q$select public.platter_save('{"name":"Mix","phone":"07","pay_method":"mixt","delivery_date":"2026-12-24","lines":[{"name":"A","qty":2,"price":100}]}')$q$);
  perform pg_temp.ok(e like 'Completează cât se plătește cash%', 'cash + card: fără sume, refuzat');
  e := pg_temp.err($q$select public.platter_save('{"name":"Mix","phone":"07","pay_method":"mixt","pay_cash":50,"pay_card":100,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":2,"price":100}]}')$q$);
  perform pg_temp.ok(e like '%trebuie să dea totalul de 200.00 lei%', 'cash + card: suma greșită, refuzat');
  r := public.platter_save('{"name":"Mix","phone":"07","pay_method":"mixt","pay_cash":80.5,"pay_card":119.5,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":2,"price":100}]}');
  perform pg_temp.ok(r->>'pay_method' = 'mixt' and (r->>'pay_cash')::numeric = 80.5 and (r->>'pay_card')::numeric = 119.5, 'cash + card: se salvează sumele');
  pid := (r->>'id')::uuid;
  perform public.platter_mark_manual(pid, true);
  perform pg_temp.ok((select pay_status = 'paid' from public.platter_orders where platter_orders.id = pid), 'cash + card: se bifează achitat');
  e := pg_temp.err(format($q$select public.platter_save('{"id":"%s","name":"Mix","phone":"07","pay_method":"mixt","pay_cash":100,"pay_card":100,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":2,"price":100}]}')$q$, pid));
  perform pg_temp.ok(e like '%debifează întâi%', 'cash + card achitat: împărțirea nu se mai schimbă');
  r := public.platter_save(jsonb_build_object('id', pid, 'name', 'Mix', 'phone', '07', 'pay_method', 'mixt', 'pay_cash', 80.5, 'pay_card', 119.5, 'delivery_date', '2026-12-24', 'note', 'ok',
        'lines', '[{"name":"A","qty":2,"price":100}]'::jsonb));
  perform pg_temp.ok(r->>'note' = 'ok', 'cash + card achitat: restul se poate edita');
  perform public.platter_mark_manual(pid, false);
  r := public.platter_save(jsonb_build_object('id', pid, 'name', 'Mix', 'phone', '07', 'pay_method', 'cash', 'delivery_date', '2026-12-24', 'lines', '[{"name":"A","qty":2,"price":100}]'::jsonb));
  perform pg_temp.ok(r->>'pay_cash' is null and r->>'pay_card' is null, 'trecut pe cash: sumele cash/card se golesc');
  -- card cadou Lyra: plată manuală (bifezi „achitat”), soldul cardului nu se atinge
  insert into public.qr_cards(code, holder_name, balance, loaded_total) values ('LYRA-TEST-0001', 'Ana', 300, 300);
  r := public.platter_save('{"name":"G","phone":"07","pay_method":"giftcard","gift_code":" LYRA-TEST-0001 ","tip":"20,5","delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":255}]}');
  pid := (r->>'id')::uuid;
  perform pg_temp.ok(r->>'pay_method' = 'giftcard' and r->>'gift_code' = 'LYRA-TEST-0001' and (r->>'tip')::numeric = 20.5 and (r->>'total')::numeric = 255, 'card cadou Lyra + cod + tips 20,50 (tips-ul nu intră în total)');
  perform public.platter_mark_manual(pid, true);
  perform pg_temp.ok((select pay_status = 'paid' from public.platter_orders where platter_orders.id = pid), 'card cadou: se bifează achitat manual');
  perform pg_temp.ok((select balance = 300 from public.qr_cards where code = 'LYRA-TEST-0001'), 'soldul cardului cadou nu se modifică din registru');
  r := public.platter_save('{"name":"G2","phone":"07","pay_method":"giftcard","delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":10}]}');
  perform pg_temp.ok(r->>'gift_code' is null, 'card cadou: codul e opțional');
  r := public.platter_save(jsonb_build_object('id', pid, 'name', 'G', 'phone', '07', 'pay_method', 'giftcard', 'gift_code', 'LYRA-TEST-0001', 'tip', 30, 'delivery_date', '2026-12-24', 'lines', '[{"name":"A","qty":1,"price":255}]'::jsonb));
  perform pg_temp.ok((r->>'tip')::numeric = 30, 'tips-ul se poate schimba și după plată');
  r := public.platter_save('{"name":"O","phone":"07","pay_method":"online","tip":15,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":10}]}');
  perform pg_temp.ok((r->>'tip')::numeric = 0, 'plata online: fără tips');
  r := public.platter_save('{"name":"C","phone":"07","pay_method":"cash","tip":15,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":10}]}');
  perform pg_temp.ok((r->>'tip')::numeric = 15, 'cash: tips salvat');
  perform pg_temp.ok(pg_temp.err($q$select public.platter_save('{"name":"C","phone":"07","pay_method":"cash","tip":-1,"delivery_date":"2026-12-24","lines":[{"name":"A","qty":1,"price":10}]}')$q$) like 'Tips-ul trebuie%', 'tips negativ: refuzat');
  pid := (select id from public.platter_orders where name = 'Mix' limit 1);
  -- card la POS și protocol
  r := public.platter_save(jsonb_build_object('name', 'Firma X', 'phone', '0700', 'pay_method', 'protocol', 'delivery_date', '2026-12-24',
        'lines', jsonb_build_array(jsonb_build_object('name', 'Platou Festiv Signature Lyra (1,8 kg)', 'qty', 2, 'price', 255))));
  perform pg_temp.ok(r->>'pay_method' = 'protocol', 'comandă de protocol salvată');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_mark_manual(%L, true)', (r->>'id')::uuid)) like '%protocol%', 'protocolul nu se bifează achitat');
  r := public.platter_save(jsonb_build_object('name', 'Ion', 'phone', '0701', 'pay_method', 'card', 'delivery_date', '2026-12-24',
        'lines', jsonb_build_array(jsonb_build_object('name', 'Ciolan', 'qty', 1, 'price', 72))));
  perform public.platter_mark_manual((r->>'id')::uuid, true);
  perform pg_temp.ok((select pay_status = 'paid' from public.platter_orders where platter_orders.id = (r->>'id')::uuid), 'card la POS: bifat achitat');
  -- livrat: recepția marchează, Simona nu
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e2');
  perform pg_temp.ok(pg_temp.err(format('select public.platter_deliver(%L, true)', pid)) like 'Doar recepția%', 'Simona nu marchează livrarea');
  perform pg_temp.as_user('00000000-0000-4000-8000-0000000000e1');
  perform public.platter_deliver(pid, true);
  perform pg_temp.ok((select delivered_at is not null and delivered_by = 'Recepție platouri' from public.platter_orders where platter_orders.id = pid), 'recepția marchează „livrat”');
  perform public.platter_deliver(pid, false);
  perform pg_temp.ok((select delivered_at is null from public.platter_orders where platter_orders.id = pid), 'livrarea se poate anula');
end $$;
rollback;
\echo 'Toate testele pentru registrul de platouri au trecut.'
