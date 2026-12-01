-- Teste pachete de ciorbă (fără reduceri) și bacșiș (pe o copie a bazei; totul se anulează)
begin;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'TEST EȘUAT: %', msg; end if; raise notice 'ok  %', msg; end $$;
create function pg_temp.place(p jsonb) returns public.orders language plpgsql as $$
declare r jsonb; o public.orders;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  r := public.place_order(jsonb_build_object('name','Ana','phone','0745','mode','ridicare','payment','card') || p);
  select * into o from public.orders where id = (r->>'id')::uuid; return o;
end $$;
create function pg_temp.err(p jsonb) returns text language plpgsql as $$
begin perform pg_temp.place(p); return null; exception when sqlstate 'P0001' then return sqlerrm; end $$;
update public.settings set accepting_orders = true, min_order = 0, open_days = '{1,2,3,4,5,6,7}', open_time = '00:00', close_time = '23:59:59' where id = 1;
update public.items set available = true, active = true where id in ('smash', 'pachet-burta', 'pachet-gulas');
delete from public.item_discounts;
insert into public.item_discounts(name, percent, all_items, mode) values ('Ridicare', 15, true, 'ridicare'), ('Livrare', 10, true, 'livrare');
delete from public.delivery_zones;
insert into public.promo_codes(code, percent, label, active) values ('TEST20', 20, 'Cod test', true) on conflict do nothing;

do $$
declare o public.orders;
begin
  perform pg_temp.ok((select count(*) = 10 from public.items where category_id = 'pachete-supe' and no_discount and grams = '4/5 persoane'), '10 pachete de ciorbă, pentru 4/5 persoane');
  perform pg_temp.ok((select price = 102 and old_price = 136 and image = 'burta.jpg' from public.items where id = 'pachet-burta'), 'pachetul de burtă: 102 lei (în loc de 136), cu poza originală');
  perform pg_temp.ok((select c.sort < s.sort from public.categories c, public.categories s where c.id = 'pachete-supe' and s.id = 'supe'), 'pachetele apar înaintea secțiunii de ciorbe');
  -- ridicare (−15% la restul meniului): pachetul rămâne la preț întreg, chiar și cu cod
  o := pg_temp.place('{"items":[{"id":"pachet-burta","qty":1}],"code":"TEST20"}');
  perform pg_temp.ok((select (l->>'unit')::numeric from jsonb_array_elements(o.items) l where l->>'id' = 'pachet-burta') = 102 and coalesce(o.discount, 0) = 0, 'pachet: fără −15% și fără cod promoțional');
  o := pg_temp.place('{"items":[{"id":"smash","qty":1}]}');
  perform pg_temp.ok((select (l->>'disc_pct')::numeric from jsonb_array_elements(o.items) l where l->>'id' = 'smash') = 15, 'restul meniului își păstrează −15%');

  -- bacșiș
  o := pg_temp.place('{"items":[{"id":"pachet-gulas","qty":1}]}');
  perform pg_temp.ok(o.tip = 0 and o.tip_pct = 0, 'fără bacșiș implicit (0%)');
  o := pg_temp.place('{"items":[{"id":"pachet-gulas","qty":1}],"tip_pct":10}');
  perform pg_temp.ok(o.tip = 11.70 and o.tip_pct = 10 and o.total = 117 + o.packaging + 11.70, 'bacșiș 10% din produse: 11,70 lei, adăugat la total');
  perform pg_temp.ok(pg_temp.err('{"items":[{"id":"pachet-gulas","qty":1}],"tip_pct":12}') like 'Tips-ul poate fi%', 'doar 0/5/10/15/20%');
  o := pg_temp.place('{"items":[{"id":"pachet-gulas","qty":1}],"tip_lei":"7.5"}');
  perform pg_temp.ok(o.tip = 7.50 and o.tip_pct = 0 and o.total = 117 + o.packaging + 7.50, 'tips cu sumă scrisă de client: 7,50 lei');
  perform pg_temp.ok(pg_temp.err('{"items":[{"id":"pachet-gulas","qty":1}],"tip_lei":"-3"}') like 'Tips-ul poate fi între%', 'sumă negativă refuzată');
end $$;
rollback;
