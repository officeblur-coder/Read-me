"""KitzAlpen rooms PDF: cover page only; the room pages (6–15) come from the magazine PDF and are joined after it."""
src = open('build.py').read()
exec(src[:src.index('# 1 cover')])
CHIPS = (('pin', 'Doppel-, Dreibett- & Vierbettzimmer'), ('shower', 'Eigenes Bad mit Dusche'), ('cup', 'Frühstücksbuffet'), ('wifi', 'WLAN'))
cover = f'''{img('all-rooms/r104-1-1536.webp', '', 'position:absolute;left:0;right:0;top:0;height:140mm')}<div class="fl-shade"></div>
<div class="fl-head"><div class="klogo-wrap sm">{KLOGO}</div><div class="cv-side"><span class="cv-tag">Zimmer · Rooms</span>{LSBG}</div></div>
{panel(126, f"""<p class="kick">Pension KitzAlpen · Hollersbach im Pinzgau</p><h1 class="it fl-h1">17 Zimmer. <span class="gold">Jedes mit eigenem Bad.</span></h1>
<p class="en light fl-en">17 rooms – each with its own bathroom – reclaimed wood, warm light and alpine comfort, 2 km from the Panoramabahn.</p>
<div class="ch-chips">{''.join(f'<span>{ic(k, 11)} {t}</span>' for k, t in CHIPS)}</div>
<div class="zm-qr">{qr('rooms', 'Alle Zimmer online', 'Photos & details')}{qr('book', 'Zimmer buchen', 'Book a room')}</div>
<p class="coord">{COORD}</p>""", seed=3)}'''
CSS = open('style.css').read() + open('style2.css').read() + open('style3.css').read() + open('flyer.css').read() + open('chalet.css').read() + '''
.zm .panel { bottom: 0; height: auto } .zm-qr { display: flex; gap: 3mm; margin-top: 4mm } .zm-qr .qr img { width: 14mm; height: 14mm } .zm .coord { margin-top: 4mm }
.zm .cv-side .lsbg { margin-top: 0 }'''
open('zimmer.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Zimmer A5</title><style>{CSS}</style></head><body><section class="page blue zm">{cover}</section><script>{open("snow.js").read()}</script></body></html>')
print('zimmer ok')
