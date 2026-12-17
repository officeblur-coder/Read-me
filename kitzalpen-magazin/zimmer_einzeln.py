"""KitzAlpen: one A5 page per room (DE/EN), all five photos of the room. Facts from data.json (allRooms.ts).
Writes zimmer_einzeln.html; render.js prints it, and the PDF is split into one file per room."""
src = open('build.py').read()
exec(src[:src.index('# 1 cover')])

def room_page(r):
    no = r['no']; de, en = ROOM_TYPE[r['type']]; fde, fen = FLOOR[r['floor']]
    path = {p['name']: f'all-rooms/{p["name"]}-{p["sizes"][0]}.webp' for p in r['pics']}
    pics = [p['name'] for p in r['pics']]
    ed = [n for n in pics[:-1] if n in EDITED]; order = ed + [n for n in pics[:-1] if n not in ed]
    main, others, bath = order[0], order[1:], pics[-1]
    note = NOTE.get(no); g = GUESTS[r['type']]
    eq = (('shower', 'Dusche · shower'), ('tv', 'TV'), ('dryer', 'Föhn · hair dryer'), ('wifi', 'WLAN · Wi-Fi'), ('balcony', 'Balkon · balcony'))
    return f'''{img(path[main], '', 'position:absolute;left:0;right:0;top:0;height:116mm')}<div class="fl-shade"></div>
<div class="fl-head"><div class="klogo-wrap sm">{KLOGO}</div><span class="cv-tag">Zimmer {no}</span></div>
{panel(104, f"""<div class="ze-top"><div class="ze-no">{no}</div><div><p class="kick">{fde} · {fen}</p><h1 class="it ze-h">{de}</h1><p class="en light ze-en">{en}</p></div></div>
{f'<p class="ze-note">{note[0]} · <i>{note[1]}</i></p>' if note else ''}
<div class="ze-chips"><span>{ic('pin', 11)} bis {g} Gäste · up to {g} guests</span><span>{r['m2']} m²</span>{'<span>+ Zustellbett · extra bed</span>' if r.get('extraBed') else ''}</div>
<div class="ze-eq">{''.join(f'<span>{ic(k, 13)}{t}</span>' for k, t in eq)}</div>
<div class="ze-photos">{''.join(img(path[n], 'r') for n in others)}<div class="ze-bath">{img(path[bath], 'r')}<span>Bad · Bath</span></div></div>
<div class="ze-foot"><div class="ze-qr">{qr('book', 'Zimmer buchen', 'Book a room')}{qr('rooms', 'Alle Zimmer', 'All rooms online')}</div>
<p class="ze-c">Pension KitzAlpen · Reitlehen 42 · 5731 Hollersbach im Pinzgau<br><b>+43 664 2376571 · www.kitzalpen.at</b></p></div>""", seed=int(no) % 7 + 1)}'''

CSS = open('style.css').read() + open('style2.css').read() + open('style3.css').read() + open('flyer.css').read() + '''
.ze .panel { bottom: 0; height: auto } .ze .panel .pin-in { padding-top: 1mm }
.ze-top { display: flex; align-items: flex-end; gap: 4mm }
.ze-no { font: italic 500 50pt/.8 'Cormorant Garamond', serif; color: transparent; -webkit-text-stroke: .35mm var(--gold-l); font-variant-numeric: lining-nums }
.ze-h { font-size: 26pt; line-height: 1; color: #fff; margin-top: .6mm } .ze-en { font-size: 10pt; margin-top: .4mm }
.ze-note { margin-top: 2mm; font-size: 7pt; color: var(--gold-l) } .ze-note i { color: rgba(244,239,228,.75) }
.ze-chips { display: flex; flex-wrap: wrap; gap: 1.6mm; margin-top: 2.4mm }
.ze-chips span { display: inline-flex; align-items: center; gap: 1.2mm; padding: 1mm 2.8mm; border-radius: 10mm; background: var(--gold-l); color: var(--blue-deep); font-size: 6.8pt; font-weight: 700 }
.ze-eq { display: flex; flex-wrap: wrap; gap: 1.4mm 3.6mm; margin-top: 2.4mm; font-size: 6.4pt; color: rgba(244,239,228,.88) }
.ze-eq span { display: inline-flex; align-items: center; gap: 1.2mm } .ze-eq svg { color: var(--gold-l) }
.ze-photos { display: grid; grid-template-columns: 1fr 1fr 1fr .62fr; gap: 2mm; height: 46mm; margin-top: 4.4mm }
.ze-photos .ph { height: 100% } .ze-bath { position: relative } .ze-bath .ph { position: absolute; inset: 0 }
.ze-bath span { position: absolute; left: 0; right: 0; bottom: 0; padding: 3mm 1mm 1mm; border-radius: 0 0 2.4mm 2.4mm; background: linear-gradient(0deg, rgba(18,26,22,.85), transparent); color: #fff; font-size: 5pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; text-align: center }
.ze-foot { display: flex; align-items: center; justify-content: space-between; gap: 3mm; margin-top: 5mm } .ze-qr .qr b { white-space: nowrap }
.ze-qr { display: flex; gap: 2mm } .ze-qr .qr { padding: 1.4mm 2mm 1.4mm 1.4mm; gap: 1.6mm } .ze-qr .qr img { width: 12mm; height: 12mm } .ze-qr .qr b { font-size: 5.4pt } .ze-qr .qr span { font-size: 7pt }
.ze-c { font-size: 5.8pt; line-height: 1.45; text-align: right; color: rgba(244,239,228,.75) } .ze-c b { color: var(--gold-l); font-size: 6.6pt }
.ze .pno { display: none }'''
body = ''.join(f'<section class="page blue ze">{room_page(r)}</section>' for r in D['rooms'])
open('zimmer_einzeln.html', 'w').write(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>KitzAlpen Zimmer einzeln</title><style>{CSS}</style></head><body>{body}</body></html>')
print('zimmer einzeln ok', len(D['rooms']))
