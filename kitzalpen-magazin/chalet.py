"""KitzAlpen Chalet – short A5 brochure, 4 pages (DE/EN). Facts only from chaletPage.ts (kitzalpen.at/chalet/)
and arrivalPage.ts; photos from the chalet gallery on the site."""
src = open('build.py').read()
exec(src[:src.index('# 1 cover')])
C = lambda n: f'chalet-page/{n}.jpg'
ICONS.update({'bed': '<path d="M3 18V8M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-8v3"/><circle cx="7" cy="11" r="1.6"/>',
              'kitchen': '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 9h16M8 6h.01M12 6h.01M9 13h6v4H9z"/>',
              'sofa': '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v5H3zM5 16v2M19 16v2"/>',
              'users': '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6"/>'})
FACTS = (('users', 'Gäste · guests', 'bis zu 4 · up to 4'), ('bed', 'Schlafen · sleeping', 'Doppelbett · Doppelbett & Etagenbett'),
         ('kitchen', 'Küche · kitchen', 'voll ausgestattet · fully equipped'), ('shower', 'Bad · bathroom', 'Badezimmer mit WC'), ('sofa', 'Wohnen · living', 'gemütlicher Wohnbereich'))
def chap(n, de, en, title, txt, txten):
    return f'<div class="ch-t"><span class="ch-n">{n}</span><div><p class="kick">{de} · {en}</p><h3 class="it">{title}</h3><p class="ch-p">{txt}</p><p class="en">{txten}</p></div></div>'
pages_c = []
# 1 cover
pages_c.append(('blue', f'''{img(C('exterior-01'), '', 'position:absolute;left:0;right:0;top:0;height:162mm')}<div class="fl-shade"></div>
<div class="fl-head"><div class="klogo-wrap sm">{KLOGO}</div><span class="cv-tag">Chalet · Hollersbach</span></div>
{panel(150, f"""<p class="kick">KitzAlpen Chalet · Hollersbach im Pinzgau</p><h1 class="it fl-h1">Ihr privates <span class="gold">Alpenrefugium.</span></h1>
<p class="en light fl-en">Your private alpine retreat – a self-contained chalet for up to 4 guests.</p>
<div class="ch-chips">{''.join(f'<span>{ic(k, 11)} {t}</span>' for k, t in (('users', 'bis zu 4 Gäste'), ('bed', '2 Schlafzimmer'), ('kitchen', 'Küche'), ('shower', 'Bad mit WC')))}</div>
<p class="coord">{COORD}</p>""", seed=1)}'''))
# 2 intro + living + sleeping
pages_c.append(('paper', f'''<div class="pad" style="top:12mm"><p class="kick">Das Chalet · The chalet</p><h2 class="it h2">Ein warmes und einladendes <span class="gold">alpines Refugium.</span></h2>
<p class="lead">Altholz, warmes Licht und viel Liebe zum Detail. Das Chalet steht für sich – mit eigener Küche, eigenem Bad und Platz für bis zu vier Gäste.</p>
<p class="en lead2">Reclaimed wood, warm light and a lot of love for detail – its own kitchen, its own bathroom and room for up to four guests.</p>
<div class="ch-facts">{''.join(f'<div>{ic(k, 16)}<b>{t}</b><span>{v}</span></div>' for k, t, v in FACTS)}</div></div>
<div class="ch-grid g1">{img(C('interior-02'), 'r a')}{img(C('interior-08'), 'r b')}{img(C('interior-04'), 'r c')}{img(C('interior-03'), 'r d')}{img(C('interior-07'), 'r e')}</div>
<div class="ch-cap" style="top:160mm">{chap('01', 'Wohnen', 'Living', 'Gemütlich ankommen.', 'Ein gemütlicher Wohnbereich mit Essplatz – der Mittelpunkt des Chalets.', 'A cosy living area with a dining table – the heart of the chalet.')}
{chap('02', 'Schlafen', 'Sleeping', 'Ruhig schlafen.', 'Ein Doppelschlafzimmer im Erdgeschoss und ein Hauptschlafzimmer mit Doppelbett und Etagenbett.', 'A double bedroom on the ground floor and a main bedroom with a double bed and a bunk bed.')}</div>'''))
# 3 kitchen + bath + details
pages_c.append(('paper', f'''<div class="ch-grid g2">{img(C('interior-06'), 'r a')}{img(C('detalii-08'), 'r b')}{img(C('detalii-09'), 'r c')}{img(C('baie-02'), 'r d')}{img(C('baie-01'), 'r e')}</div>
<div class="ch-cap" style="top:104mm">{chap('03', 'Küche', 'Kitchen', 'Selbst kochen.', 'Eine voll ausgestattete Küche – für ein ruhiges Frühstück oder das Abendessen nach einem langen Tag in den Bergen.', 'A fully equipped kitchen – for a slow breakfast or dinner after a long day in the mountains.')}
{chap('04', 'Bad', 'Bathroom', 'Frisch in den Tag.', 'Ein modernes Badezimmer mit WC.', 'A modern bathroom with WC.')}</div>
<div class="ch-det">{topo(3, 'ice')}<div class="ch-det-in"><p class="kick">Liebe zum Detail · Love for detail</p><h3 class="it">Kleine Dinge, die bleiben.</h3>
<div class="row5">{''.join(f'<figure>{img(C(n), "r")}<figcaption>{t}</figcaption></figure>' for n, t in (('detalii-03', 'Alte Holzski'), ('detalii-04', 'Kuhglocke'), ('detalii-05', 'Schlittschuhe'), ('detalii-06', 'Laterne'), ('detalii-01', 'Sessel am Fenster')))}</div></div></div>'''))
# 4 outside + location + booking
NEAR_C = (('pin', 'Reitlehen 42 · 5731 Hollersbach', 'Pinzgau · Land Salzburg'), ('ski', '2 km zur Panoramabahn', 'KitzSki · Kitzbüheler Alpen'),
          ('bus', 'Bus 670 · Hollersbach Bahnhof', '15 Min. zu Fuß · walk'), ('car', 'Kitzbühel 34 km · Zell am See 32 km', 'Salzburg 132 km · München 158 km'))
pages_c.append(('blue', f'''{img('chalet/summer.jpg', '', 'position:absolute;left:0;right:0;top:0;height:84mm')}
{img(C('exterior-02'), 'r', 'position:absolute;right:10mm;top:56mm;width:58mm;height:40mm;border:1mm solid #fff;box-shadow:0 2mm 6mm -2mm rgba(0,0,0,.6);z-index:2')}
{panel(80, f"""<p class="kick">Draußen · Outside</p><h2 class="it h2 light" style="max-width:76mm">Vom Morgen <span class="gold">bis in den Abend.</span></h2>
<p class="en light" style="max-width:76mm">Reclaimed wood, flowers and mountain views by day.</p>
<div class="near fp-near ch-near">{''.join(f'<div>{ic(k, 13)}<b>{t}</b><span>{s}</span></div>' for k, t, s in NEAR_C)}</div>
<div class="ch-final"><p class="it">Bereit für Ihr eigenes Chalet in den Alpen?</p><p class="ch-p light">Buchen Sie direkt online oder senden Sie uns eine Anfrage – wir melden uns innerhalb eines Arbeitstags mit einem passenden Angebot.</p>
<p class="en light">Book online or send an inquiry – we reply within one working day.</p></div>
<div class="qrs">{qr('chalet', 'Chalet buchen', 'Book online')}{qr('chaletpage', 'Alle Fotos', 'Chalet online')}{qr('maps', 'Route', 'Google Maps')}</div>
<p class="fp-c" style="margin-top:3mm">+43 664 2376571 · kitzbuhelalpenpension@gmail.com · www.kitzalpen.at</p>""", seed=4)}'''))
CSS = open('style.css').read() + open('style2.css').read() + open('style3.css').read() + open('flyer.css').read() + open('chalet.css').read()
body = ''.join(f'<section class="page {c} ch">{b}</section>' for c, b in pages_c)
open('chalet.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Chalet A5</title><style>{CSS}</style></head><body>{body}<script>{open("snow.js").read()}</script></body></html>')
print('chalet ok', len(pages_c))
