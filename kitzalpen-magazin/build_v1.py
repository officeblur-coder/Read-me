"""KitzAlpen magazine A5 (winter & summer), DE/EN. Builds magazin.html from the site's own content (data.json)
and photos (../kitzalpen-hero/public/images). Render to PDF with render.js. Facts: only what the site publishes."""
import json, html
D = json.load(open('data.json'))
IMG = '../kitzalpen-hero/public/images/'
E = html.escape

ROOM_TYPE = {'double': ('Doppelzimmer', 'Double room'), 'triple': ('Dreibettzimmer', 'Triple room'), 'quad': ('Vierbettzimmer', 'Four-bed room')}
GUESTS = {'double': 2, 'triple': 3, 'quad': 4}
FLOOR = {0: ('Erdgeschoss', 'Ground floor'), 1: ('1. Stock', '1st floor'), 2: ('2. Stock', '2nd floor'), 3: ('3. Stock', '3rd floor')}
NOTE = {  # what the photos show (two bedrooms / attic) – checked with the owner's photos
    '102': ('Zwei getrennte Schlafräume', 'Two separate bedrooms'),
    '202': ('Zweites Schlafzimmer mit Holzbett', 'Second bedroom with wooden bed'),
    '303': ('Mit Mansarde: 2 Einzelbetten', 'With attic: 2 single beds'),
    '305': ('Mit Mansarde: zweites Doppelbett', 'With attic: second double bed'),
}
ICONS = {
    'tv': '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
    'dryer': '<path d="M4 9a5 5 0 0 1 10 0 5 5 0 0 1-10 0Z"/><path d="M14 9h6M11 13l2 8h3l-2-7"/>',
    'wifi': '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    'shower': '<path d="M4 20V8a4 4 0 0 1 8 0"/><path d="M9 11h6M10 14v1M13 14v1M16 14v1M11 17v1M14 17v1"/>',
    'balcony': '<path d="M3 12h18M5 12v8M9 12v8M15 12v8M19 12v8M3 20h18"/><path d="M7 12V5h10v7"/>',
    'bus': '<path d="M6 4h12a2 2 0 0 1 2 2v10H4V6a2 2 0 0 1 2-2Z"/><path d="M4 11h16M7 16v3M17 16v3"/>',
    'ski': '<path d="M4 20 20 4M7 21l2-2M3 17l2-2M9 6l3 3"/>',
    'car': '<path d="M5 16h14l-1.5-5a2 2 0 0 0-1.9-1.4H8.4A2 2 0 0 0 6.5 11Z"/><path d="M4 16v3h3v-3M17 16v3h3v-3"/>',
    'cup': '<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/>',
    'card': '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
    'pin': '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
}
ic = lambda k, s=14: f'<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICONS[k]}</svg>'
PEAK = '<svg class="peak" viewBox="0 0 68 34"><path d="M2 32 L24 6 L33 17 L44 2 L66 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>'
CONT = '''<svg class="cont" viewBox="0 0 148 210" preserveAspectRatio="none"><path d="M-5 40 C 30 30, 60 52, 90 42 S 140 26, 160 40"/><path d="M-5 52 C 30 42, 60 64, 90 54 S 140 38, 160 52"/>
<path d="M-5 64 C 30 54, 60 76, 90 66 S 140 50, 160 64"/><ellipse cx="118" cy="40" rx="14" ry="8"/><ellipse cx="118" cy="40" rx="24" ry="14"/></svg>'''
qr = lambda k, t, s: f'<div class="qr"><img src="qr/{k}.png" alt=""><div><b>{t}</b><span>{s}</span></div></div>'
img = lambda p, cls='', style='': f'<div class="ph {cls}" style="{style}"><img src="{IMG}{p}" alt=""></div>'
pages = []
def page(body, cls='', num=True):
    pages.append((body, cls, num))

# ---------------------------------------------------------------- 1 cover
page(f'''{img('hero/winter-d.jpg', 'full')}<div class="shade-cover"></div>{CONT}
<div class="cover-top">{PEAK}<div><div class="brand">KITZALPEN</div><div class="brand-sub">PENSION · CHALET · RESTAURANT</div></div></div>
<div class="cover-bot"><p class="kick">Hollersbach im Pinzgau · Salzburger Land</p>
<h1 class="it" style="font-size:44pt;line-height:.92">Winter<br><span class="gold">& Sommer.</span></h1>
<p class="en" style="font-size:13pt;margin-top:2mm">Ihr Zuhause in den Alpen · Your home in the Alps</p>
<div class="gline" style="width:40mm;margin:4mm 0"></div>
<p class="pill">2 km zur Panoramabahn · KitzSki · Nationalpark Hohe Tauern</p></div>''', 'dark', False)

# ---------------------------------------------------------------- 2 welcome + contents
CONTENTS = '@@TOC@@'
CONTENTS_T = [('03', 'Die Pension', 'The guesthouse'), ('04', 'Unsere Zimmer', 'Our rooms'), ('13', 'Das Chalet', 'The chalet'), ('15', 'Restaurant & Bar', 'Restaurant & bar'),
            ('17', 'Winter', 'Winter'), ('19', 'Sommer', 'Summer'), ('21', 'Orte & Ausflüge', 'Places & trips'), ('23', 'Gut zu wissen', 'Good to know')]
page(f'''{CONT}<div class="pad">
<p class="kick">Willkommen · Welcome</p><h2 class="it h2">Schön, dass<br>Sie da sind.</h2>
<p class="lead">Pension mit Restaurant und eigenständiges Chalet in Hollersbach im Pinzgau – rund 2 km zur Panoramabahn ins Skigebiet KitzSki, mitten im Nationalpark Hohe Tauern.</p>
<p class="en lead2">A guesthouse with restaurant and a self-contained chalet in Hollersbach im Pinzgau – about 2 km to the Panoramabahn into the KitzSki ski area, in the Hohe Tauern National Park.</p>
<div class="gline" style="width:30mm;margin:5mm 0"></div>
<p class="kick">Inhalt · Contents</p>
<ul class="toc">@@TOC@@</ul>
<div class="facts">{''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in (('17', 'Zimmer · rooms'), ('1', 'Chalet · 4 Gäste'), ('2 km', 'zur Panoramabahn'), ('8–10', 'Frühstück · Uhr')))}</div>
</div>{img('real/terrace.webp', '', 'position:absolute;left:0;right:0;bottom:0;height:52mm')}''', 'paper')

# ---------------------------------------------------------------- 3 pension
page(f'''{img('hero/summer-d.jpg', '', 'position:absolute;left:0;right:0;top:0;height:92mm')}<div class="pad" style="top:98mm">
<p class="kick">Die Pension · The guesthouse</p><h2 class="it h2">Altholz, Herz<br>und Bergluft.</h2>
<p class="lead">17 Zimmer in vier Kategorien, jedes mit eigenem Bad mit Dusche, Frühstücksbuffet und Restaurant im Haus, Skiraum mit Schuhtrocknern, kostenloses WLAN und Parkplatz.</p>
<p class="en lead2">17 rooms in four categories, each with its own bathroom with shower; breakfast buffet and restaurant in the house, ski room with boot dryers, free Wi-Fi and parking.</p>
<div class="row3">{img('gallery/h-welcome.webp', 'r')}{img('gallery/h-arch.webp', 'r')}{img('gallery/h-ski.webp', 'r')}</div></div>''', 'paper')

# ---------------------------------------------------------------- house details
page(f'''<div class="grid6">{img('gallery/h-arch.webp', 'r g1')}{img('gallery/h-heart.webp', 'r g2')}{img('gallery/h-trees.webp', 'r g3')}{img('gallery/h-deer.webp', 'r g4')}{img('gallery/r-group.webp', 'r g5')}</div>
<div class="pad-bot"><p class="kick">Liebe zum Detail · Love of detail</p><h3 class="it h3">Kleine Dinge, die ankommen lassen.</h3>
<p class="en lead2">Little things that make you feel at home – reclaimed wood, old skis, hearts and candlelight.</p></div>''', 'paper')

# ---------------------------------------------------------------- 4-12 rooms (2 per page)
rooms = D['rooms']
def room_block(r):
    no = r['no']; de, en = ROOM_TYPE[r['type']]; fde, fen = FLOOR[r['floor']]
    pics = [p['name'] for p in r['pics']]
    path = lambda n: next(f'all-rooms/{p["name"]}-{p["sizes"][0]}.webp' for p in r['pics'] if p['name'] == n)
    a, b, bath = path(pics[0]), path(pics[1]), path(pics[-1])
    note = NOTE.get(no)
    return f'''<article class="room">
  <div class="room-photos">{img(a, 'r main')}{img(b, 'r second')}<div class="bath">{img(bath, 'r')}<span>Bad · Bath</span></div></div>
  <div class="room-txt"><div class="room-no">{no}</div>
    <div><p class="kick dark">{fde} · {fen}</p><h3 class="it">{de}</h3><p class="en sm">{en}</p>
    {f'<p class="note">{note[0]} · <i>{note[1]}</i></p>' if note else ''}
    <div class="chips"><span>{ic('pin', 11)} bis {GUESTS[r['type']]} Gäste · up to {GUESTS[r['type']]}</span><span>{r['m2']} m²</span>{'<span>+ Zustellbett · extra bed</span>' if r.get('extraBed') else ''}</div>
    <div class="eq">{ic('shower')} {ic('tv')} {ic('dryer')} {ic('wifi')} {ic('balcony')}</div></div></div>
</article>'''
page(f'''<div class="pad"><p class="kick">Unsere Zimmer · Our rooms</p><h2 class="it h2">18 Zimmer.<br>Jedes mit eigenem Bad.</h2>
<p class="lead">Neu renovierte Bäder mit Dusche, Holz und warmes Licht – vom Erdgeschoss bis unters Dach.</p>
<p class="en lead2">Newly renovated bathrooms with shower, wood and warm light – from the ground floor up to the attic.</p>
<div class="legend">{ic('shower')} Bad mit Dusche · bathroom with shower &nbsp; {ic('tv')} TV &nbsp; {ic('dryer')} Föhn · hair dryer &nbsp; {ic('wifi')} WLAN · Wi-Fi &nbsp; {ic('balcony')} Balkon · balcony</div>
</div><div style="position:absolute;left:10mm;right:10mm;top:78mm">{room_block(rooms[0])}</div>
<div style="position:absolute;left:10mm;right:10mm;bottom:12mm">{qr('rooms', 'Alle Zimmer online', 'All rooms · photos & booking')}</div>''', 'paper')
rest = rooms[1:]
for i in range(0, len(rest), 2):
    pair = rest[i:i + 2]
    if len(pair) == 2:
        page(f'<div class="rooms2">{"".join(room_block(r) for r in pair)}</div>', 'paper')
    else:  # last room + in-room details
        page(f'''<div class="rooms2">{room_block(pair[0])}<div class="amen"><p class="kick">In jedem Zimmer · In every room</p><h3 class="it h3">Alles, was Sie brauchen.</h3>
<div class="amen-row">{img('gallery/d-dryer.webp', 'r')}{img('gallery/d-cup.webp', 'r')}{img('gallery/d-soap.webp', 'r')}{img('gallery/d-menu.webp', 'r')}</div>
<p class="en lead2">Föhn, Duschgel & Seife, Bad mit Dusche, TV, WLAN – und die Speisekarte am Zimmer · hair dryer, shower gel & soap, shower, TV, Wi-Fi – and the menu in your room.</p></div></div>''', 'paper')

# ---------------------------------------------------------------- chalet (2 pages)
page(f'''{img('chalet-page/exterior-03.jpg', 'full')}<div class="shade-b"></div>
<div class="pad-bot"><p class="kick">Das Chalet · The chalet</p><h2 class="it h2 light">Ihr eigenes Haus<br><span class="gold">im Schnee.</span></h2>
<p class="lead light">Ein ganzes Haus nur für Sie, direkt neben der Pension – für bis zu 4 Gäste.</p><p class="en lead2 light">A whole house just for you, next to the guesthouse – for up to 4 guests.</p></div>''', 'dark')
page(f'''<div class="grid-ch">{img('chalet-page/interior-01.jpg', 'r a')}{img('chalet-page/interior-03.jpg', 'r b')}{img('chalet-page/baie-02.jpg', 'r c')}{img('chalet-page/exterior-01.jpg', 'r d')}</div>
<div class="pad" style="top:118mm"><p class="kick">Innen · Inside</p><h3 class="it h3">Holz, Wärme, viel Platz.</h3>
<div class="chips big"><span>bis 4 Gäste · up to 4</span><span>2 Schlafzimmer · bedrooms</span><span>Voll ausgestattete Küche · full kitchen</span><span>Bad mit WC · bathroom with WC</span></div>
<div class="qrs">{qr('chaletpage', 'Chalet online', 'Fotos · photos')}{qr('chalet', 'Chalet buchen', 'Book the chalet')}</div></div>''', 'paper')

# ---------------------------------------------------------------- restaurant & bar
page(f'''{img('gallery/r-heart.webp', '', 'position:absolute;left:0;right:0;top:0;height:100mm')}<div class="pad" style="top:106mm">
<p class="kick">Restaurant · Gaststube</p><h2 class="it h2">Am Tisch.<br>Mitten in den Bergen.</h2>
<div class="hours"><div><p>Frühstück · Breakfast</p><b>8 – 10 Uhr</b><span>täglich · daily · Buffet</span></div><div><p>Abendessen · Dinner</p><b>17 – 21 Uhr</b><span>Di – So · Tue – Sun</span></div></div>
<div class="row3" style="margin-top:4mm">{img('gallery/r-table.webp', 'r')}{img('gallery/r-lake.webp', 'r')}{img('dining/bf-buffet.webp', 'r')}</div>
<div style="margin-top:4mm">{qr('menu', 'Speisekarte', 'Menu · prices & allergens')}</div></div>''', 'paper')
page(f'''<div class="pad"><p class="kick">Frühstück & Abendessen · Breakfast & dinner</p><h3 class="it h3">Vom Morgen bis zum Abend.</h3></div>
<div class="grid6 meals">{img('dining/bf-buffet.webp', 'r g1')}{img('dining/bf-cake.webp', 'r g2')}{img('dining/bf-fruit.webp', 'r g3')}{img('dining/dn-buffet.webp', 'r g4')}{img('dining/dn-tiramisu.webp', 'r g5')}</div>
<div class="pad-bot"><div class="hours"><div><p>Frühstücksbuffet · Breakfast buffet</p><b>täglich 8 – 10 Uhr</b><span>daily 8 – 10 am</span></div><div><p>Abendessen · Dinner</p><b>Di – So 17 – 21 Uhr</b><span>Tue – Sun 5 – 9 pm</span></div></div></div>''', 'paper')
page(f'''{img('gallery/b-stube.webp', '', 'position:absolute;left:0;right:0;top:0;height:96mm')}<div class="pad" style="top:102mm">
<p class="kick">Bar & Stube</p><h2 class="it h2">Danach auf ein Glas.</h2>
<p class="lead">Kachelofen, Altholz, Schaffellhocker an der Fensterbar – und ein frisch gezapftes Glas zum Tagesausklang.</p>
<p class="en lead2">Tiled stove, reclaimed wood, sheepskin stools at the window bar – and a freshly poured glass to end the day.</p>
<div class="row3" style="margin-top:4mm">{img('gallery/b-counter.webp', 'r')}{img('gallery/b-window.webp', 'r')}{img('gallery/b-signs.webp', 'r')}</div></div>''', 'paper')

# ---------------------------------------------------------------- winter / summer (2 pages each)
def exp_cards(items):
    return ''.join(f'''<div class="exp">{img(e['img'].replace('images/', ''), 'r') if e.get('img') else ''}<div><b>{E(e['name'])}</b><i>{E(e.get('nameEn') or '')}</i><span>{str(e['km']).replace('.', ',')} km · ca. {e['min']} Min.</span></div></div>''' for e in items)
W = [e for e in D['top']['winter'] if e.get('img')]
S = [e for e in D['top']['summer'] if e.get('img')]
page(f'''{img('real/ski-panorama.webp', 'full')}<div class="shade-b"></div><div class="snow" data-n="70"></div>
<div class="pad-bot"><p class="kick">Winter · Hollersbach</p><h2 class="it h2 light">Ski, Rodeln,<br><span class="gold">Schneeschuh.</span></h2>
<p class="lead light">KitzSki direkt vor der Tür: rund 2 km zur Panoramabahn Kitzbüheler Alpen – 233 Pistenkilometer, 58 Lifte.</p>
<p class="en lead2 light">KitzSki right on the doorstep: about 2 km to the Panoramabahn – 233 km of slopes, 58 lifts.</p></div>''', 'dark')
page(f'''<div class="pad"><p class="kick">Winter-Erlebnisse · Winter highlights</p><h3 class="it h3">Die besten Ziele ab dem Haus.</h3>
<div class="exps">{exp_cards(W[:8])}</div>
<div class="qrs">{qr('winter', 'Winter-Aktivitäten', 'Winter activities')}{qr('ski', 'Skigebiete & Skipässe', 'Ski areas & passes')}</div></div>''', 'paper')
SK = D['ski']
page(f'''<div class="pad"><p class="kick">Skigebiete · Ski areas</p><h3 class="it h3">Sechs Skigebiete in der Nähe.</h3>
<div class="skis">{''.join(f'<div class="ski"><b>{E(a["name"])}</b><span>{a["km"]} km Pisten · {a["lifts"]} Lifte</span><i>{E(a["access"][0]["name"]["de"])} · {str(a["access"][0]["km"]).replace(".", ",")} km · ca. {a["access"][0]["min"]} Min.</i></div>' for a in SK)}</div>
<div class="row3" style="margin-top:5mm">{img('real/kitzski-gondola-couple.webp', 'r')}{img('real/snowpark-jump.webp', 'r')}{img('real/snowshoe-tour.webp', 'r')}</div></div>''', 'paper')
page(f'''{img('real/panoramabahn-summer.webp', 'full')}<div class="shade-b"></div>
<div class="pad-bot"><p class="kick">Sommer · Summer</p><h2 class="it h2 light">Wandern, Biken,<br><span class="gold">Bergseen.</span></h2>
<p class="lead light">Mit der Panoramabahn auf den Berg – Wasserfälle, Almen und Seen im Nationalpark Hohe Tauern.</p>
<p class="en lead2 light">Up the mountain on the Panoramabahn – waterfalls, alpine pastures and lakes in the national park.</p></div>''', 'dark')
page(f'''<div class="pad"><p class="kick">Sommer-Erlebnisse · Summer highlights</p><h3 class="it h3">Die besten Ziele ab dem Haus.</h3>
<div class="exps">{exp_cards(S[:8])}</div>
<div class="qrs">{qr('summer', 'Sommer-Aktivitäten', 'Summer activities')}{qr('live', 'Bergwetter & Webcams', 'Mountain weather live')}</div></div>''', 'paper')

# ---------------------------------------------------------------- places (2 pages)
P = D['places']
def place_card(p):
    im = p['img'].get('winter') or p['img'].get('summer')
    tag = p['tagline']
    return f'''<div class="place">{img(im.replace('images/', ''), 'r')}<div><b>{E(p['name'])}</b><span class="km">{str(p['km']).replace('.', ',')} km · ca. {p['min']} Min.</span><p>{E(tag['de'])}</p><i>{E(tag['en'])}</i></div></div>'''
page(f'''<div class="pad"><p class="kick">Orte in der Nähe · Places nearby</p><h2 class="it h2">Sechs Orte.<br>Einer ist Ihr Zuhause.</h2>
<div class="places">{''.join(place_card(p) for p in P[:3])}</div></div>''', 'paper')
page(f'''<div class="pad"><div class="places">{''.join(place_card(p) for p in P[3:])}</div>
<div class="qrs" style="margin-top:6mm">{qr('places', 'Orte-Guide', 'Places guide')}{qr('arrival', 'Anreise & Gratis-Bus', 'Arrival & free buses')}</div></div>''', 'paper')

# ---------------------------------------------------------------- good to know + QR
page(f'''{CONT}<div class="pad"><p class="kick">Gut zu wissen · Good to know</p><h2 class="it h2">Alles für<br>Ihren Aufenthalt.</h2>
<div class="know">{''.join(f'<div>{ic(k, 20)}<b>{t}</b><span>{s}</span></div>' for k, t, s in (
    ('bus', 'Guest Mobility Ticket', 'Bus & Bahn im Land Salzburg inklusive · free buses & trains'), ('ski', 'Skiraum', 'mit Schuhtrocknern · with boot dryers'),
    ('wifi', 'Gratis WLAN', 'im ganzen Haus · free Wi-Fi'), ('car', 'Gratis Parkplatz', 'direkt am Haus · free parking'),
    ('cup', 'Frühstücksbuffet', 'täglich 8 – 10 Uhr · daily'), ('card', 'M+ Gästekarte', 'Vorteile in der Region · regional benefits')))}</div>
<div class="qrgrid">{qr('book', 'Zimmer buchen', 'Book a room')}{qr('wa', 'WhatsApp', 'Fragen · questions')}{qr('maps', 'Route', 'Google Maps')}{qr('tour', '360° Rundgang', 'Virtual tour')}</div></div>''', 'paper')

# ---------------------------------------------------------------- back cover
page(f'''{img('gallery/r-bench.webp', 'full')}<div class="shade-back"></div>{CONT}
<div class="pad-bot center">{PEAK}<p class="it" style="font-size:30pt;margin-top:3mm">Bis bald in Hollersbach.</p><p class="en" style="font-size:12pt">See you soon in Hollersbach.</p>
<div class="gline" style="width:30mm;margin:4mm auto"></div>
<div class="qrs center">{qr('site', 'kitzalpen.at', 'Website')}{qr('review', 'Google ★★★★★', 'Bewerten Sie uns · rate us')}</div>
<p class="addr">Pension KitzAlpen · Reitlehen 42 · 5731 Hollersbach im Pinzgau · Austria<br>+43 664 2376571 · kitzbuhelalpenpension@gmail.com · www.kitzalpen.at</p></div>''', 'dark', False)

MARK = {'Die Pension': "Altholz, Herz", 'Unsere Zimmer': '18 Zimmer.', 'Das Chalet': 'Ihr eigenes Haus', 'Restaurant & Bar': 'Am Tisch.<br>', 'Winter': 'Ski, Rodeln,', 'Sommer': 'Wandern, Biken,', 'Orte & Ausflüge': 'Sechs Orte.', 'Gut zu wissen': 'Alles für<br>'}
toc = ''
for de, en in (('Die Pension', 'The guesthouse'), ('Unsere Zimmer', 'Our rooms'), ('Das Chalet', 'The chalet'), ('Restaurant & Bar', 'Restaurant & bar'), ('Winter', 'Winter'), ('Sommer', 'Summer'), ('Orte & Ausflüge', 'Places & trips'), ('Gut zu wissen', 'Good to know')):
    n = next(i + 1 for i, (b, c, x) in enumerate(pages) if MARK[de] in b)
    toc += f'<li><span class="no">{n:02d}</span><b>{de}</b><i>{en}</i></li>'
pages = [(b.replace('@@TOC@@', toc), c, x) for b, c, x in pages]
CSS = open('style.css').read()
body = ''.join(f'<section class="page {cls}">{b}{f"<span class=pno>{i + 1:02d}</span>" if num else ""}</section>' for i, (b, cls, num) in enumerate(pages))
open('magazin.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Magazin A5</title><style>{CSS}</style></head><body>{body}<script>{open("snow.js").read()}</script></body></html>')
print(len(pages), 'pages')
