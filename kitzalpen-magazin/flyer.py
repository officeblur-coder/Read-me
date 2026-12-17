"""KitzAlpen flyer A5, front & back (DE/EN): front = restaurant, back = more dishes, restaurant & bar,
and a band for the guesthouse with directions and useful info. Uses the magazine helpers, styles and QR codes.
Facts only from the site: hours (diningPage.ts / restaurant.ts), arrival (arrivalPage.ts)."""
src = open('build.py').read()
exec(src[:src.index('# 1 cover')])

front = f'''{img('gallery/r-heart.webp', '', 'position:absolute;left:0;right:0;top:0;height:96mm')}<div class="fl-shade"></div>
<div class="fl-head"><div class="klogo-wrap sm">{KLOGO}</div><span class="cv-tag">Restaurant & Bar</span></div>
{panel(84, f"""<p class="kick">Hollersbach im Pinzgau · Restaurant & Bar</p><h1 class="fl-big">Restaurant</h1>
<p class="fl-km"><b>nur 2 km</b> von der Panoramabahn <i>· only 2 km from the Panoramabahn</i></p>
<p class="fl-sub it">Hausgemachte Gerichte <span class="gold">· Home-made dishes</span></p>
<div class="fl-hours"><div><p>Frühstücksbuffet · Breakfast</p><b>täglich 8 – 10 Uhr</b></div><div><p>Abendessen · Dinner</p><b>Di – So 17 – 21 Uhr</b></div><div><p>Montag · Monday</p><b>Ruhetag</b></div></div>""", seed=2)}
<div class="fl-dishes">{dish('schnitzel-kitz', 'big')}{dish('wiener')}{dish('kaiserschmarrn')}{dish('rindsgulasch')}{dish('spaetzle')}</div>'''

NEAR_F = (('pin', 'Reitlehen 42 · 5731 Hollersbach', 'Pinzgau · Land Salzburg'), ('ski', '2 km zur Panoramabahn', 'KitzSki · Kitzbüheler Alpen'),
          ('bus', 'Bus 670 · Hollersbach Bahnhof', '15 Min. zu Fuß · walk'), ('car', 'Mittersill 5 km · Kitzbühel 34 km', 'Zell am See 32 km · Salzburg 132 km'))
VEN = (('real/terrace-evening.webp', 'a', 'Terrasse · terrace'), ('real/terrace.webp', 'b', ''), ('gallery/r-wide.webp', 'c', 'Gaststube · dining room'),
       ('gallery/b-stube.webp', 'd', 'Bar & Stube'), ('gallery/r-lake.webp', 'e', ''), ('gallery/b-counter.webp', 'f', ''), ('gallery/b-window.webp', 'g', 'Fensterbar'), ('gallery/r-table.webp', 'h', ''))
back = f'''{topo(5)}<div class="pad" style="top:12mm"><div class="fl-row"><div><p class="kick">Terrasse · Restaurant · Bar</p><h2 class="it h2">Draußen, drinnen, <span class="gold">an der Bar.</span></h2></div>
{qr('menu', 'Speisekarte', 'Preise & Allergene · menu')}</div></div>
<div class="fl-mosaic">{''.join(f'<figure class="{c}">{img(p, "r")}{f"<figcaption>{t}</figcaption>" if t else ""}</figure>' for p, c, t in VEN)}</div>
<div class="fl-pension">{WAVE}{topo(6, 'ice')}<div class="fp-in">
<div class="fp-photo">{img('hero/summer-d.jpg', 'r')}</div>
<div class="fp-txt"><p class="kick">Pension & Chalet KitzAlpen</p><h3 class="it">Übernachten im Haus.</h3>
<p class="fp-l">17 Zimmer mit eigenem Bad · Frühstücksbuffet · WLAN · Skiraum · Chalet bis 4 Gäste</p>
<div class="near fp-near">{''.join(f'<div>{ic(k, 12)}<b>{t}</b><span>{s}</span></div>' for k, t, s in NEAR_F)}</div>
<p class="fp-c">+43 664 2376571 · www.kitzalpen.at</p></div>
<div class="fp-qr">{qr('maps', 'Route', 'Google Maps')}{qr('book', 'Buchen', 'Book a room')}</div></div></div>'''

CSS = open('style.css').read() + open('style2.css').read() + open('style3.css').read() + open('flyer.css').read()
body = f'<section class="page blue fl-front">{front}</section><section class="page paper fl-back">{back}</section>'
open('flyer.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Flyer A5</title><style>{CSS}</style></head><body>{body}<script>{open("snow.js").read()}</script></body></html>')
print('flyer ok')
