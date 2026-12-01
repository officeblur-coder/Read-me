-- =====================================================================
-- Pachete de ciorbă și supă pentru 4–5 persoane (fără reduceri de livrare / ridicare sau coduri; prețul vechi apare tăiat)
-- Poza, descrierea și alergenii vin de la ciorba originală din meniu.
-- =====================================================================
insert into public.categories(id, name_ro, name_hu, note_ro, note_hu, sort, active)
select 'pachete-supe', 'Pachete ciorbă & supă · 4/5 persoane', 'Leves csomagok · 4/5 fő', 'Preț de pachet, pentru toată familia', null,
       coalesce((select sort from public.categories where id = 'supe'), 80) - 1, true
on conflict (id) do nothing;

insert into public.items(id, category_id, name_ro, name_hu, desc_ro, desc_hu, price, old_price, no_discount, grams, image, allergens, tags, packaging, sgr, kind, active, available, sort)
select v.id, 'pachete-supe', 'Pachet ' || v.name, coalesce('Csomag · ' || s.name_hu, null), s.desc_ro, s.desc_hu, v.price, v.old, true, '4/5 persoane',
       coalesce(s.image, v.img), coalesce(s.allergens, '{}'), '{}', coalesce(s.packaging, 2), 0, 'dish', true, true, v.sort
from (values
  ('pachet-burta', 'burta', 'Ciorbă de burtă', 102, 136, 'burta.jpg', 1),
  ('pachet-fasole-pita', 'ciorba-pita-ciolan', 'Ciorbă de fasole în pită prăjită', 119, 158, 'ciorba-pita-ciolan.jpg', 2),
  ('pachet-gulas', 'gulas', 'Supă gulaș', 117, 156, 'gulas.jpg', 3),
  ('pachet-supa-salata', 'supa-salata', 'Supă de salată verde cu mămăliguță', 162, 216, 'supa-salata.jpg', 4),
  ('pachet-lascute', 'lascute', 'Ciorbă de lășcuțe cu ciolan', 81, 108, 'lascute.jpg', 5),
  ('pachet-fasole', 'ciorba-fasole-ciolan', 'Ciorbă de fasole', 96, 128, 'ciorba-fasole-ciolan.jpg', 6),
  ('pachet-vita', 'ciorba-vita', 'Ciorbă de legume și carne de vită', 102, 136, 'ciorba-vita.jpg', 7),
  ('pachet-supa-pui', 'supa-pui', 'Supă de pui cu tăiței', 87, 116, 'supa-pui.jpg', 8),
  ('pachet-supa-crema', 'supa-crema', 'Supă cremă de legume', 87, 116, 'supa-crema.jpg', 9),
  ('pachet-legume', 'ciorba-legume-supe', 'Ciorbă de legume', 87, 116, 'ciorba-legume-supe.jpg', 10)
) as v(id, src, name, price, old, img, sort)
left join public.items s on s.id = v.src
on conflict (id) do update set no_discount = true, category_id = 'pachete-supe';
