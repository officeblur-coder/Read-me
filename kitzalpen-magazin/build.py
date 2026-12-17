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
    '202': ('Zwei Schlafräume – zweites Zimmer mit Holzbett', 'Two bedrooms – the second with a wooden bed'),
    '303': ('Mit Mansarde: 2 Einzelbetten', 'With attic: 2 single beds'),
    '305': ('Zwei Schlafräume – zweites Zimmer im Dachgeschoss', 'Two bedrooms – the second under the roof'),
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
DISH = {d['img']: d for d in json.load(open('dishes.json'))}
LOGO = {'KitzSki': 'kitzski', 'Wildkogel-Arena': 'wildkogel', 'Zillertal Arena': 'zillertal', 'Kitzsteinhorn Kaprun': 'kitzsteinhorn', 'Schmittenhöhe': 'schmitten', 'SkiWelt Wilder Kaiser – Brixental': 'skiwelt'}
logo = lambda k, cls='': f'<div class="logo {cls}"><img src="logos/{k}.png" alt=""></div>'
def page(body, cls='', num=True):
    if 'paper' in cls and 'notopo' not in cls: body = topo(len(pages) + 1) + body
    pages.append((body, cls, num))


rooms = D['rooms']
EDITED = {'r101-0','r102-0','r103-0','r104-0','r105-0','r201-0','r202-0','r202-2','r203-0','r205-0','r205-1','r206-1','r301-0','r302-0','r304-0','r305-1','r305-2'}
def room_block(r):
    no = r['no']; de, en = ROOM_TYPE[r['type']]; fde, fen = FLOOR[r['floor']]
    pics = [p['name'] for p in r['pics']]
    path = lambda n: next(f'all-rooms/{p["name"]}-{p["sizes"][0]}.webp' for p in r['pics'] if p['name'] == n)
    ed = [n for n in pics[:-1] if n in EDITED]; rest = [n for n in pics[:-1] if n not in ed]
    a, b = (ed + rest)[0], (ed + rest)[1]
    a, b, bath = path(a), path(b), path(pics[-1])
    note = NOTE.get(no)
    return f'''<article class="room">
  <div class="room-photos">{img(a, 'r main')}<span class="rlabel">Zimmer {no}</span>{img(b, 'r second')}<div class="bath">{img(bath, 'r')}<span>Bad · Bath</span></div></div>
  <div class="room-txt"><div class="room-no">{no}</div>
    <div><p class="kick dark">{fde} · {fen}</p><h3 class="it">{de}</h3><p class="en sm">{en}</p>
    {f'<p class="note">{note[0]} · <i>{note[1]}</i></p>' if note else ''}
    <div class="chips"><span>{ic('pin', 11)} bis {GUESTS[r['type']]} Gäste · up to {GUESTS[r['type']]}</span><span>{r['m2']} m²</span>{'<span>+ Zustellbett · extra bed</span>' if r.get('extraBed') else ''}</div>
    <div class="eq">{ic('shower')} {ic('tv')} {ic('dryer')} {ic('wifi')} {ic('balcony')}</div></div></div>
</article>'''
def exp_cards(items):
    return ''.join(f'''<div class="exp">{img(e['img'].replace('images/', ''), 'r') if e.get('img') else ''}<div><b>{E(e['name'])}</b><i>{E(e.get('nameEn') or '')}</i><span>{str(e['km']).replace('.', ',')} km · ca. {e['min']} Min.</span></div></div>''' for e in items)
W = [e for e in D['top']['winter'] if e.get('img')]
S = [e for e in D['top']['summer'] if e.get('img')]
P = D['places']
def place_card(p):
    im = p['img'].get('winter') or p['img'].get('summer')
    tag = p['tagline']
    return f'''<div class="place">{img(im.replace('images/', ''), 'r')}<div><b>{E(p['name'])}</b><span class="km">{str(p['km']).replace('.', ',')} km · ca. {p['min']} Min.</span><p>{E(tag['de'])}</p><i>{E(tag['en'])}</i></div></div>'''
FLAG_AT = '<svg class="flag" viewBox="0 0 30 20"><rect width="30" height="20" fill="#c8102e"/><rect y="6.67" width="30" height="6.67" fill="#fff"/></svg>'
FLAG_SBG = '<svg class="flag" viewBox="0 0 30 20"><rect width="30" height="10" fill="#c8102e"/><rect y="10" width="30" height="10" fill="#fff"/></svg>'

LOGOS_ROW = ''.join(logo(LOGO[a['name']]) for a in D['ski'])
def dish(k, cls=''):
    d = DISH[k]
    return f'<figure class="dish {cls}">{img("menu/" + k + ".webp", "r")}<figcaption><b>{E(d["de"])}</b><i>{E(d["en"])}</i></figcaption></figure>'

# ---------------------------------------------------------------- v3 design helpers
TOPO = json.load(open('assets/topo.json'))
def topo(seed, cls=''):
    return f'<svg class="topo {cls}" viewBox="0 0 154 216" preserveAspectRatio="xMidYMid slice"><path d="{" ".join(TOPO[str((seed - 1) % 6 + 1)])}"/></svg>'
LOGO_BG = json.load(open('assets/logo_bg.json'))
tile = lambda k, cls='': f'<div class="tile {cls}" style="background:{LOGO_BG[k]}"><img src="logos2/{k}.png" alt=""></div>'
LOGOS_ROW = ''.join(tile(LOGO[a['name']]) for a in D['ski'])
KLOGO = '<img class="klogo" src="logos/kitzalpen-logo.svg" alt="KitzAlpen">'
LSBG = '<div class="lsbg"><img src="logos/land-salzburg.png" alt="Land Salzburg"></div>'
COORD = '47.2836° N · 12.4146° E · Hollersbach im Pinzgau'
WAVE = '''<svg class="wave" viewBox="0 0 154 18" preserveAspectRatio="none"><path class="wf" d="M0 11 C 28 1, 58 19, 92 9 S 138 1, 154 6 V18 H0Z"/><path class="wl" d="M0 8.6 C 28 -1.4, 58 16.6, 92 6.6 S 138 -1.4, 154 3.6"/></svg>'''
panel = lambda top, body, cls='', seed=2: f'<div class="panel {cls}" style="top:{top}mm">{WAVE}{topo(seed, "ice")}<div class="pin-in">{body}</div></div>'
ICONS.update({
    'walk': '<circle cx="13.5" cy="4" r="2"/><path d="M9 21l2.5-6.5L9 11l1.5-4 4 2.5 2.5 3M11.5 14.5 15 21M10.5 7 6.5 9.5 5.5 13"/>',
    'train': '<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M8 21l2-5M16 21l-2-5"/><circle cx="9" cy="13" r=".6"/><circle cx="15" cy="13" r=".6"/>',
    'plane': '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z"/>',
})
# map of Austria with Land Salzburg (Länder outlines: ginseng666/GeoJSON-TopoJSON-Austria, simplified)
MAP = json.load(open('assets/map.json'))
def austria_map(wmm=128):
    s = wmm / MAP['w']; hmm = MAP['h'] * s
    P = lambda lon, lat: ((lon - MAP['lon0']) * MAP['k'] * s, (MAP['lat1'] - lat) * s)
    lands = ''.join(f'<path class="{"sbg" if n == "Salzburg" else "land"}" d="{d}"/>' for n, d in MAP['shapes'].items())
    hx, hy = P(12.4257, 47.2727)
    out = [f'<svg class="atmap" viewBox="0 0 {wmm} {hmm:.1f}" width="{wmm}mm" height="{hmm:.1f}mm"><g transform="scale({s:.4f})">{lands}</g>']
    for n, lon, lat in (('SZG', 13.0043, 47.7933), ('INN', 11.344, 47.2602), ('MUC', 11.7861, 48.3538), ('FMM', 10.2395, 47.9888)):
        x, y = P(lon, lat); out.append(f'<path class="route" d="M{hx:.1f} {hy:.1f} Q {(hx + x) / 2:.1f} {min(hy, y) - 6:.1f} {x:.1f} {y:.1f}"/>')
    for n, lon, lat, dx, dy, anc in (('Salzburg', 13.055, 47.8095, 2, -1.6, 'start'), ('Innsbruck', 11.4041, 47.2692, 0, 4.4, 'middle'), ('Kitzbühel', 12.3923, 47.4467, -2, -.6, 'end'),
                                      ('Zell am See', 12.7966, 47.3236, 2, -.4, 'start'), ('Wien', 16.3738, 48.2082, 0, -2.2, 'middle'), ('München', 11.5756, 48.1372, -2, 1.2, 'end')):
        x, y = P(lon, lat); out.append(f'<circle class="city" cx="{x:.1f}" cy="{y:.1f}" r=".9"/><text class="ct" x="{x + dx:.1f}" y="{y + dy:.1f}" text-anchor="{anc}">{n}</text>')
    for n, lon, lat, dx, dy in (('SZG', 13.0043, 47.7933, -8, 3), ('INN', 11.344, 47.2602, -6.4, -1.4), ('MUC', 11.7861, 48.3538, 1.8, -1), ('FMM', 10.2395, 47.9888, 1.8, -1)):
        x, y = P(lon, lat); out.append(f'<g transform="translate({x - 1.8:.1f} {y - 1.8:.1f}) scale(.15)"><path class="apl" d="{ICONS["plane"].split(chr(34))[1]}"/></g><text class="ap" x="{x + dx:.1f}" y="{y + dy:.1f}">{n}</text>')
    for t, lon, lat in (('LAND SALZBURG', 13.38, 47.6), ('TIROL', 10.75, 47.08), ('DEUTSCHLAND', 12.2, 48.75), ('ITALIEN', 11.6, 46.62), ('ÖSTERREICH', 14.9, 47.75)):
        x, y = P(lon, lat); out.append(f'<text class="{"rg sb" if t == "LAND SALZBURG" else "rg"}" x="{x:.1f}" y="{y:.1f}" text-anchor="middle">{t}</text>')
    out.append(f'<circle class="home-r" cx="{hx:.1f}" cy="{hy:.1f}" r="4.2"/><circle class="home" cx="{hx:.1f}" cy="{hy:.1f}" r="1.7"/><text class="ht" x="{hx + 3.4:.1f}" y="{hy + 7.4:.1f}" text-anchor="start">KitzAlpen<tspan class="ht2" x="{hx + 3.6:.1f}" dy="3.4">Hollersbach</tspan></text></svg>')
    return ''.join(out)

# 1 cover – winter above, blue band with the title, summer below, ski-area logos
page(f'''{topo(1, 'ice')}<div class="cv-w">{img('../../../kitzalpen-magazin/img/winter-house.jpg', 'full')}</div><div class="cv-s">{img('hero/summer-d.jpg', 'full')}</div>
<svg class="cv-lines" viewBox="0 0 154 216" preserveAspectRatio="none"><path d="M0 114 L154 99"/><path d="M0 164 L154 151"/></svg>
<div class="cv-shade"></div><div class="snow" data-n="45"></div>
<div class="cv-head"><div class="klogo-wrap">{KLOGO}</div><div class="cv-side"><span class="cv-tag">Reiseführer · Travel guide</span>
<div class="cv-flag">{FLAG_AT}<b>Österreich · Austria</b></div>{LSBG}</div></div>
<div class="cv-title"><p class="kick">Hollersbach im Pinzgau · Kitzbüheler Alpen · Hohe Tauern</p>
<h1 class="it">Winter <span class="amp">&</span> Sommer</h1><p class="en">Ihr Zuhause in den Alpen · Your home in the Alps</p>
<p class="cv-line">Pension · Chalet · Restaurant & Bar · 2 km zur Panoramabahn</p></div>
<div class="cv-logos"><p>Sechs Skigebiete in Reichweite · Six ski areas nearby</p><div class="tiles">{LOGOS_ROW}</div></div>''', 'blue cover', False)

# 2 welcome – winter photo, blue panel with a wave
page(f'''{img('../../../kitzalpen-magazin/img/winter-house.jpg', '', 'position:absolute;left:0;right:0;top:0;height:132mm')}<div class="snow" data-n="40"></div>
{panel(116, f"""<p class="kick">Willkommen · Welcome</p><h2 class="it h2 light">Schön, dass <span class="gold">Sie da sind.</span></h2>
<p class="lead light">Pension mit Restaurant und eigenständiges Chalet in Hollersbach im Pinzgau – rund 2 km zur Panoramabahn ins Skigebiet KitzSki, mitten im Nationalpark Hohe Tauern.</p>
<p class="en lead2 light">A guesthouse with restaurant and a self-contained chalet in Hollersbach – about 2 km to the Panoramabahn into KitzSki, in the Hohe Tauern National Park.</p>
<p class="coord">{COORD}</p>""")}''', 'blue')

# 3 contents – summer photo with wave, contents, blue facts band
page(f'''{img('hero/summer-d.jpg', '', 'position:absolute;left:0;right:0;top:0;height:104mm')}<div class="tag-photo" style="top:12mm;bottom:auto">Sommer · Summer</div>
<div class="panel paperp" style="top:92mm">{WAVE}{topo(3)}<div class="pin-in"><p class="kick">Inhalt · Contents</p><h2 class="it h2">Ihr Guide für Winter & Sommer.</h2>
<ul class="toc">@@TOC@@</ul></div></div>
<div class="factband">{topo(4, 'ice')}<div class="facts light">{''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in (('17', 'Zimmer · rooms'), ('4', 'Gäste im Chalet · chalet guests'), ('2 km', 'zur Panoramabahn · to the lift'), ('6', 'Skigebiete · ski areas')))}</div></div>''', 'paper notopo')

page(f'''{img('real/terrace-evening.webp', '', 'position:absolute;left:0;right:0;top:0;height:86mm')}<div class="pad" style="top:92mm">
<p class="kick">Die Pension · The guesthouse</p><h2 class="it h2">Altholz, Herz<br>und Bergluft.</h2>
<p class="lead">17 Zimmer in vier Kategorien, jedes mit eigenem Bad mit Dusche. Frühstücksbuffet und Restaurant im Haus, Skiraum mit Schuhtrocknern, kostenloses WLAN und Parkplatz.</p>
<p class="en lead2">17 rooms in four categories, each with its own bathroom with shower; breakfast buffet and restaurant in the house, ski room with boot dryers, free Wi-Fi and parking.</p>
<div class="row4">{img('gallery/r-table.webp', 'r')}{img('gallery/h-arch.webp', 'r')}{img('gallery/r-corner.webp', 'r')}{img('gallery/d-menu.webp', 'r')}</div></div>''', 'paper')

# 5 house details – blue mosaic
DET = (('gallery/h-deer.webp', 'a', 'Hirsch auf Altholz · Deer on old wood'), ('gallery/h-heart.webp', 'b', 'Herz · Heart'), ('gallery/h-ski.webp', 'c', 'Alte Ski · Vintage skis'),
       ('gallery/h-trees.webp', 'd', 'Tannen aus Holz · Wooden firs'), ('gallery/h-welcome.webp', 'e', 'Willkommen · Welcome'))
page(f'''{topo(5, 'ice')}<div class="pad"><p class="kick">Liebe zum Detail · Love of detail</p><h2 class="it h2 light">Kleine Dinge, <span class="gold">die ankommen lassen.</span></h2>
<p class="en lead2 light">Little things that make you feel at home – reclaimed wood, old skis, hearts and alpine charm.</p></div>
<div class="mosaic">{''.join(f'<figure class="{c}">{img(p, "r")}<figcaption>{t}</figcaption></figure>' for p, c, t in DET)}</div>''', 'blue')

# 6 rooms intro – blue band with the house by floor + room 001
TYPE_SHORT = {'double': 'D', 'triple': 'T', 'quad': 'Q'}
FLOORS = {}
for r in rooms: FLOORS.setdefault(r['floor'], []).append(r)
floor_html = ''.join(f'<div class="fl"><p>{FLOOR[f][0]} · {FLOOR[f][1]}</p><div>{"".join(f"<span class=t-{r[chr(116) + chr(121) + chr(112) + chr(101)]}>{r[chr(110) + chr(111)]}</span>" for r in FLOORS[f])}</div></div>' for f in sorted(FLOORS, reverse=True))
page(f'''<div class="band-blue tall">{topo(6, 'ice')}<p class="kick">Unsere Zimmer · Our rooms</p><h2 class="it h2 light">17 Zimmer. Jedes mit eigenem Bad.</h2>
<div class="floors">{floor_html}</div>
<div class="legend light"><i class="t-double"></i> Doppelzimmer · double <i class="t-triple"></i> Dreibett · triple <i class="t-quad"></i> Vierbett · four-bed
<span class="sep"></span>{ic('shower')} Dusche {ic('tv')} TV {ic('dryer')} Föhn {ic('wifi')} WLAN</div></div>
<div style="position:absolute;left:10mm;right:10mm;top:86mm">{room_block(rooms[0])}</div>
<div style="position:absolute;left:10mm;right:10mm;bottom:12mm;display:flex;gap:3mm">{qr('rooms', 'Alle Zimmer online', 'Photos & details')}{qr('book', 'Zimmer buchen', 'Book a room')}</div>''', 'paper')
rest = rooms[1:]
for i in range(0, len(rest), 2):
    pair = rest[i:i + 2]
    if len(pair) == 2:
        page(f'<div class="rooms2">{"".join(room_block(r) for r in pair)}</div>', 'paper')
    else:
        page(f'''<div class="rooms2">{room_block(pair[0])}<div class="amen"><p class="kick">In jedem Zimmer · In every room</p><h3 class="it h3">Alles, was Sie brauchen.</h3>
<div class="amen-row">{img('gallery/d-dryer.webp', 'r')}{img('gallery/d-cup.webp', 'r')}{img('gallery/d-soap.webp', 'r')}{img('gallery/d-menu.webp', 'r')}</div>
<p class="en lead2">Föhn, Duschgel & Seife, Bad mit Dusche, TV, WLAN – und die Speisekarte am Zimmer · hair dryer, shower gel & soap, shower, TV, Wi-Fi – and the menu in your room.</p></div></div>''', 'paper')

# chalet – day photo, blue panel
page(f'''{img('chalet-page/exterior-01.jpg', '', 'position:absolute;left:0;right:0;top:0;height:140mm')}
{panel(124, f"""<p class="kick">Das Chalet · The chalet</p><h2 class="it h2 light">Ihr eigenes Haus <span class="gold">neben der Pension.</span></h2>
<p class="lead light">Ein ganzes Haus nur für Sie, direkt neben der Pension – für bis zu 4 Gäste.</p><p class="en lead2 light">A whole house just for you, next to the guesthouse – for up to 4 guests.</p>""", seed=1)}''', 'blue')
page(f'''<div class="grid-ch">{img('chalet-page/interior-01.jpg', 'r a')}{img('chalet-page/interior-08.jpg', 'r b')}{img('chalet-page/baie-02.jpg', 'r c')}{img('chalet-page/interior-06.jpg', 'r d')}</div>
<div class="pad" style="top:116mm"><p class="kick">Innen · Inside</p><h3 class="it h3">Holz, Wärme, viel Platz.</h3>
<div class="chips big"><span>bis 4 Gäste · up to 4</span><span>2 Schlafzimmer · bedrooms</span><span>Voll ausgestattete Küche · full kitchen</span><span>Bad mit WC · bathroom with WC</span></div>
<div class="row2">{img('chalet-page/exterior-02.jpg', 'r')}{img('chalet-page/interior-02.jpg', 'r')}</div>
<div class="qrs">{qr('chaletpage', 'Chalet online', 'Fotos · photos')}{qr('chalet', 'Chalet buchen', 'Book the chalet')}</div></div>''', 'paper')

# restaurant
page(f'''{img('gallery/r-heart.webp', '', 'position:absolute;left:0;right:0;top:0;height:96mm')}<div class="pad" style="top:102mm">
<p class="kick">Restaurant · Gaststube</p><h2 class="it h2">Am Tisch.<br>Mitten in den Bergen.</h2>
<div class="hours"><div><p>Frühstück · Breakfast</p><b>8 – 10 Uhr</b><span>täglich · daily · Buffet</span></div><div><p>Abendessen · Dinner</p><b>17 – 21 Uhr</b><span>Di – So · Tue – Sun</span></div></div>
<div class="row3" style="margin-top:4mm">{img('gallery/r-bench.webp', 'r')}{img('gallery/r-lake.webp', 'r')}{img('gallery/r-window.webp', 'r')}</div></div>''', 'paper')
# food – one page
page(f'''<div class="band-food2">{topo(2, 'ice')}<div><p class="kick">Kitzalpen Küche · Our kitchen</p><h2 class="it h2 light">Alpenküche, Klassiker <span class="gold">& Hausgemachtes.</span></h2>
<p class="en light">Die ganze Speisekarte mit Preisen & Allergenen · the full menu with prices & allergens</p></div>{qr('menu', 'Speisekarte', 'Menu online')}</div>
<div class="dishes9">{dish('schnitzel-kitz', 'big')}{dish('wiener')}{dish('rindsgulasch')}{dish('kaiserschmarrn')}{dish('spaetzle')}{dish('forelle')}{dish('eleven')}{dish('lachs')}{dish('brownie')}</div>''', 'paper notopo')
# breakfast & dinner
page(f'''<div class="pad"><p class="kick">Frühstück & Abendessen · Breakfast & dinner</p><h3 class="it h3">Vom Morgen bis zum Abend.</h3></div>
<div class="grid6 meals">{img('dining/bf-buffet.webp', 'r g1')}{img('dining/bf-cake.webp', 'r g2')}{img('dining/bf-fruit.webp', 'r g3')}{img('dining/dn-buffet.webp', 'r g4')}{img('dining/dn-tiramisu.webp', 'r g5')}</div>
<div class="pad-bot"><div class="hours"><div><p>Frühstücksbuffet · Breakfast buffet</p><b>täglich 8 – 10 Uhr</b><span>daily 8 – 10 am</span></div><div><p>Abendessen · Dinner</p><b>Di – So 17 – 21 Uhr</b><span>Tue – Sun 5 – 9 pm</span></div></div></div>''', 'paper')
# bar
page(f'''{img('gallery/b-stube.webp', '', 'position:absolute;left:0;right:0;top:0;height:92mm')}<div class="pad" style="top:98mm">
<p class="kick">Bar & Stube</p><h2 class="it h2">Danach auf ein Glas.</h2>
<p class="lead">Kachelofen, Altholz, Schaffellhocker an der Fensterbar – und ein frisch gezapftes Glas zum Tagesausklang.</p>
<p class="en lead2">Tiled stove, reclaimed wood, sheepskin stools at the window bar – and a freshly poured glass to end the day.</p>
<div class="row4" style="margin-top:4mm">{img('gallery/b-counter.webp', 'r')}{img('gallery/b-window.webp', 'r')}{img('gallery/b-corner.webp', 'r')}{img('gallery/b-signs.webp', 'r')}</div></div>''', 'paper')

# winter opener
page(f'''{img('real/ski-panorama.webp', 'full')}<div class="shade-b"></div><div class="snow" data-n="70"></div>
<div class="pad-bot"><p class="kick">Winter · Hollersbach</p><h2 class="it h2 light">Ski, Rodeln,<br><span class="gold">Schneeschuh.</span></h2>
<p class="lead light">KitzSki direkt vor der Tür: rund 2 km zur Panoramabahn Kitzbüheler Alpen – 233 Pistenkilometer, 58 Lifte.</p>
<p class="en lead2 light">KitzSki right on the doorstep: about 2 km to the Panoramabahn – 233 km of slopes, 58 lifts.</p>
<div class="logobox"><p>Sechs Skigebiete in Reichweite · Six ski areas nearby</p><div class="tiles g3">{LOGOS_ROW}</div></div></div>''', 'blue')
# ski areas – cards with logo tiles
SK = D['ski']
page(f'''<div class="pad"><p class="kick">Skigebiete · Ski areas</p><h3 class="it h3">Sechs Skigebiete in der Nähe.</h3>
<div class="skicards">{''.join(f'<div class="skic">{tile(LOGO[a["name"]], "big")}<div class="sk-t"><b>{E(a["name"])}</b><span>{a["km"]} km Pisten · {a["lifts"]} Lifte</span><i>{E(a["access"][0]["name"]["de"])}</i><em>{ic("car", 10)} {str(a["access"][0]["km"]).replace(".", ",")} km · ca. {a["access"][0]["min"]} Min.</em></div></div>' for a in SK)}</div>
<div class="qrs">{qr('ski', 'Skigebiete & Skipässe', 'Ski areas & passes')}{qr('live', 'Bergwetter & Webcams', 'Live')}</div></div>''', 'paper w')
# winter highlights
page(f'''{img('real/kitzski-gondola-couple.webp', 'banner')}<div class="pad hl"><p class="kick">Winter-Erlebnisse · Winter highlights</p><h3 class="it h3">Die besten Ziele ab dem Haus.</h3>
<div class="exps big">{exp_cards(W[:8])}</div>{qr('winter', 'Alle Winter-Aktivitäten', 'All winter activities')}</div>''', 'paper w')
# summer opener + highlights
page(f'''{img('real/panoramabahn-summer.webp', 'full')}<div class="shade-b"></div>
<div class="pad-bot"><p class="kick">Sommer · Summer</p><h2 class="it h2 light">Wandern, Biken,<br><span class="gold">Bergseen.</span></h2>
<p class="lead light">Mit der Panoramabahn auf den Berg – Wasserfälle, Almen und Seen im Nationalpark Hohe Tauern.</p>
<p class="en lead2 light">Up the mountain on the Panoramabahn – waterfalls, alpine pastures and lakes in the national park.</p></div>''', 'dark')
page(f'''{img('real/weisssee.webp', 'banner')}<div class="pad hl"><p class="kick">Sommer-Erlebnisse · Summer highlights</p><h3 class="it h3">Die besten Ziele ab dem Haus.</h3>
<div class="exps big ten">{exp_cards(S[:10])}</div>{qr('summer', 'Alle Sommer-Aktivitäten', 'All summer activities')}</div>''', 'paper')
# places – magazine cards with distance badges
def pcard(p, cls):
    im = (p['img'].get('winter') or p['img'].get('summer')).replace('images/', '')
    return f'''<div class="pc {cls}"><div class="pc-img">{img(im, 'r')}<span class="badge">{ic('car', 10)} {str(p['km']).replace('.', ',')} km · {p['min']} Min.</span></div>
<b>{E(p['name'])}</b><p>{E(p['tagline']['de'])} · <i>{E(p['tagline']['en'])}</i></p></div>'''
page(f'''<div class="pad"><p class="kick">Orte in der Nähe · Places nearby</p><h2 class="it h2">Sechs Orte. Einer ist Ihr Zuhause.</h2>
<div class="pgrid">{pcard(P[0], 'wide')}{pcard(P[1], '')}{pcard(P[2], '')}</div></div>''', 'paper')
page(f'''<div class="pad"><div class="phead"><div><p class="kick">Ausflugsziele · Day trips</p><h3 class="it h3">Weiter weg – und doch nah.</h3></div>{qr('places', 'Orte-Guide', 'Places guide')}</div>
<div class="pgrid">{pcard(P[3], 'wide')}{pcard(P[4], '')}{pcard(P[5], '')}</div></div>''', 'paper')

# Land Salzburg – map, airports, cities (OSRM driving distances from Reitlehen 42, as on the site)
AIR = (('Flughafen Salzburg', 'Salzburg Airport · SZG', 126, 104), ('Flughafen Innsbruck', 'Innsbruck Airport · INN', 127, 117), ('Flughafen München', 'Munich Airport · MUC', 197, 154), ('Flughafen Memmingen', 'Memmingen Airport · FMM', 273, 213))
CITY = (('Zell am See', 32, 32), ('Kitzbühel', 34, 37), ('Innsbruck', 120, 115), ('Salzburg', 132, 109), ('München', 158, 138), ('Wien', 425, 294))
hm = lambda m: f'{m // 60} h {m % 60:02d}' if m >= 60 else f'{m} Min.'
bar = lambda km: f'<i class="bar"><i style="width:{min(100, km / 4.25):.0f}%"></i></i>'
page(f'''{topo(3, 'ice')}<div class="pad"><div class="loc-flags">{FLAG_AT}<div><b>Österreich · Austria</b><span>Land Salzburg · Pinzgau</span></div>{LSBG}</div>
<p class="kick" style="margin-top:5mm">Lage · Location</p><h2 class="it h2 light">Land Salzburg. <span class="gold">Mitten in den Alpen.</span></h2>
<p class="lead light">Hollersbach liegt im Oberpinzgau im Land Salzburg, an der Grenze zu Tirol – zwischen Kitzbüheler Alpen und Nationalpark Hohe Tauern.</p></div>
<div class="mapbox">{austria_map(142)}</div>
<div class="dist3"><div><p class="kick">Flughäfen · Airports</p>{''.join(f'<div class="d3">{ic("plane", 12)}<b>{de}</b><i>{en}</i><em>{km} km · {hm(m)}</em>{bar(km)}</div>' for de, en, km, m in AIR)}</div>
<div><p class="kick">Städte · Cities</p>{''.join(f'<div class="d3 c">{ic("pin", 11)}<b>{n}</b><em>{km} km · {hm(m)}</em>{bar(km)}</div>' for n, km, m in CITY)}</div></div>
<p class="note3">Mit dem Auto ab KitzAlpen, ohne Verkehr · by car from KitzAlpen, without traffic (OpenStreetMap)</p>''', 'blue')

# arrival & mobility (arrivalPage.ts – official sources checked 5 Nov 2026)
MODES = (('car', 'Mit dem Auto', 'By car', ['Aus München: 158 km · ca. 2 h 18', 'über Kufstein – Kitzbühel – Pass Thurn (mautfrei)', 'Aus Wien: 425 km · ca. 4 h 54, über Zell am See', 'Vignette für Österreich nötig · vignette required']),
         ('train', 'Mit der Bahn', 'By train', ['Fernzug bis Zell am See (ÖBB & Westbahn)', 'Pinzgauer Lokalbahn bis Mittersill, weiter mit dem Ersatzbus – oder Bus 670', 'Ausstieg Hollersbach Bahnhof · 15 Min. zu Fuß']),
         ('plane', 'Mit dem Flugzeug', 'By plane', ['Salzburg: 126 km · ca. 1 h 44', 'Postbus 260 vom Flughafen nach Zell am See', 'Innsbruck 127 km · München 197 km', 'Memmingen (Allgäu) 273 km']))
NEAR = (('walk', 'Haltestelle Hollersbach Bahnhof', '1,1 km · 15 Min. zu Fuß'), ('walk', 'Panoramabahn Talstation', '2,2 km · 27 Min. zu Fuß'), ('train', 'Bahnhof Mittersill', '4,9 km · 5 Min. mit dem Auto'), ('ski', 'Gratis-Skibus zur Panoramabahn', 'im Winter · in winter'))
page(f'''<div class="pad"><p class="kick">Anreise & Mobilität · Arrival</p><h2 class="it h2">Ankommen. <span class="gold">Und dann vieles ohne Auto.</span></h2>
<div class="modes">{''.join(f'<div class="mode"><span class="mi">{ic(k, 18)}</span><b>{de}</b><i>{en}</i><ul>{"".join(f"<li>{x}</li>" for x in L)}</ul></div>' for k, de, en, L in MODES)}</div>
<div class="gmt">{topo(6, 'ice')}<div class="gmt-in"><p class="kick">Für alle Übernachtungsgäste · for every overnight guest</p><h3 class="it">Guest Mobility Ticket</h3>
<p class="lead light">Bus & Bahn im ganzen Land Salzburg – inklusive. Beim Check-in, digital oder als PDF.</p><p class="en light">Buses & trains across the state of Salzburg – included. At check-in, digital or as a PDF.</p>
</div></div>
<div class="mplus"><div class="mp-logo">{open('assets/mplus-logo.svg').read()}</div><div class="mp-txt"><p class="kick">Inklusive · included</p>
<h3 class="it">M+ Gästekarte <span>· M+ Guest Card</span></h3><p class="mp-reg">Mittersill · Hollersbach · Stuhlfelden</p>
<ul><li><b>bis zu 10 %</b> Ermäßigung: Bergbahnen, Bäder, Museen · <i>up to 10 % off cable cars, pools, museums</i></li>
<li><b>gratis</b> Führungen & Nationalpark-Rangertouren (Anmeldung nötig) · <i>free guided tours & ranger walks</i></li></ul>
<p class="mp-url">mittersill.info/en/offer/m-guest-card.html</p></div><div class="mp-qr"><img src="qr/mplus.png" alt=""><span>Alle Vorteile<br><i>all benefits</i></span></div></div>
<div class="arr-bot"><div><p class="kick">Rund ums Haus · Around the house</p><div class="near">{''.join(f'<div>{ic(k, 15)}<b>{t}</b><span>{s}</span></div>' for k, t, s in NEAR)}</div></div>
<div class="qrs">{qr('arrival', 'Anreise', 'Arrival & free buses')}{qr('maps', 'Route', 'Google Maps')}</div></div></div>''', 'paper arr')
# good to know
page(f'''{CONT}<div class="pad"><p class="kick">Gut zu wissen · Good to know</p><h2 class="it h2">Alles für<br>Ihren Aufenthalt.</h2>
<div class="know">{''.join(f'<div>{ic(k, 20)}<b>{t}</b><span>{s}</span></div>' for k, t, s in (
    ('cup', 'Frühstücksbuffet', 'täglich 8 – 10 Uhr · daily'), ('ski', 'Skiraum', 'mit Schuhtrocknern · boot dryers'),
    ('wifi', 'Gratis WLAN', 'im ganzen Haus · free Wi-Fi'), ('shower', 'Eigenes Bad', 'in jedem Zimmer · in every room'),
    ('bus', 'Guest Mobility Ticket', 'Bus & Bahn inklusive'), ('card', 'M+ Gästekarte', 'Vorteile in der Region')))}</div>
<div class="qrgrid">{qr('book', 'Zimmer buchen', 'Book a room')}{qr('wa', 'WhatsApp', 'Fragen · questions')}{qr('tour', '360° Rundgang', 'Virtual tour')}{qr('live', 'Webcams', 'Bergwetter live')}</div></div>
{img('real/terrace.webp', 'banner-b')}''', 'paper')
# back cover
page(f'''{img('gallery/r-bench.webp', 'full')}<div class="shade-back"></div>{topo(4, 'ice')}<div class="klogo-wrap back">{KLOGO}</div>
<div class="pad-bot center">{PEAK}<p class="it" style="font-size:30pt;margin-top:3mm">Bis bald in Hollersbach.</p><p class="en" style="font-size:12pt">See you soon in Hollersbach.</p>
<div class="gline" style="width:30mm;margin:4mm auto"></div>
<div class="qrs center">{qr('site', 'kitzalpen.at', 'Website')}{qr('review', 'Google ★★★★★', 'Bewerten Sie uns · rate us')}</div>
<p class="addr">Pension KitzAlpen · Reitlehen 42 · 5731 Hollersbach im Pinzgau · Austria<br>+43 664 2376571 · kitzbuhelalpenpension@gmail.com · www.kitzalpen.at</p></div>''', 'blue', False)

MARK = {'Die Pension': 'Altholz, Herz', 'Unsere Zimmer': '17 Zimmer. Jedes', 'Das Chalet': 'Ihr eigenes Haus', 'Restaurant & Küche': 'Am Tisch.<br>', 'Winter & Skigebiete': 'Ski, Rodeln,', 'Sommer': 'Wandern, Biken,', 'Orte & Anreise': 'Sechs Orte.', 'Gut zu wissen': 'Alles für<br>'}
EN = {'Die Pension': 'The guesthouse', 'Unsere Zimmer': 'Our rooms', 'Das Chalet': 'The chalet', 'Restaurant & Küche': 'Restaurant & food', 'Winter & Skigebiete': 'Winter & ski areas', 'Sommer': 'Summer', 'Orte & Anreise': 'Places & arrival', 'Gut zu wissen': 'Good to know'}
toc = ''.join(f'<li><span class="no">{next(i + 1 for i, (b, c, x) in enumerate(pages) if m in b):02d}</span><b>{de}</b><i>{EN[de]}</i></li>' for de, m in MARK.items())
pages = [(b.replace('@@TOC@@', toc), c, x) for b, c, x in pages]
CSS = open('style.css').read() + open('style2.css').read() + open('style3.css').read()
body = ''.join(f'<section class="page {cls}">{b}{f"<span class=pno>{i + 1:02d}</span>" if num else ""}</section>' for i, (b, cls, num) in enumerate(pages))
open('magazin.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Reiseführer A5</title><style>{CSS}</style></head><body>{body}<script>{open("snow.js").read()}</script></body></html>')
print(len(pages), 'pages')
