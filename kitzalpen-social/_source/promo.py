import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import CSS, D

def logo_top(n):
    from render import page
    # reuse the exact top bar (logo + counter) from the main template
    html = page({'n': 1, 'date': '2026-12-01', 'layout': 'full', 'img': 'x', 'pos': '0', 'tag': '', 'h1': ''})
    a = html.index('<div class=top>'); b = html.index('<div class=bottom>')
    top = html[a:b]
    top = top[:top.index('<div class=num>')] + f'<div class=num>Winter Special<span></span></div></div>'
    return top

IMG = lambda f: f"file://{D}/img/{f}"
BAR = '<div class=bar><span>Hollersbach im Pinzgau</span><span>kitzalpen.at</span></div>'

EXTRA = """
.big{font-family:Corm;font-weight:500;font-variant-numeric:lining-nums;line-height:.8;letter-spacing:-.04em}
.p1 .shade{background:linear-gradient(180deg,rgba(10,12,11,.6) 0%,rgba(10,12,11,.38) 25%,rgba(10,12,11,.4) 45%,rgba(10,12,11,.88) 72%,rgba(10,12,11,.96) 100%)}
.p1 .big{position:absolute;left:44px;top:250px;font-size:430px;color:transparent;-webkit-text-stroke:3px #ecdcb4;text-shadow:0 0 60px rgba(236,220,180,.35)}
.p1 .big b{font-weight:500;color:#ecdcb4;-webkit-text-stroke:0}
.seal{position:absolute;right:70px;top:200px;width:210px;height:210px;border-radius:50%;background:#ecdcb4;color:#1d1f1e;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(-12deg);box-shadow:0 20px 50px -10px rgba(0,0,0,.6)}
.seal:before{content:"";position:absolute;inset:10px;border:1.5px dashed rgba(29,31,30,.5);border-radius:50%}
.seal b{font-family:Corm;font-size:62px;line-height:.9;font-weight:600;font-variant-numeric:lining-nums}
.seal span{font-size:15px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;margin-top:6px}
.dates{display:flex;align-items:center;gap:22px;font-family:Corm;font-size:64px;font-variant-numeric:lining-nums;margin:18px 0 6px}
.dates i{flex:0 0 70px;height:2px;background:#ecdcb4}
.small{font-size:17px;opacity:.7;margin-top:18px}
/* p2 voucher */
.p2{background:#0e1a15}
.p2 .photo{position:absolute;inset:0 0 520px 0;background-size:cover}
.p2 .photo:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(14,26,21,.55) 0%,rgba(14,26,21,0) 30%,rgba(14,26,21,0) 60%,#0e1a15 100%)}
.ticket{position:absolute;left:64px;right:64px;top:640px;height:520px;background:#f6f1e7;color:#1d1f1e;border-radius:18px;display:grid;grid-template-columns:1fr 250px;box-shadow:0 40px 80px -30px rgba(0,0,0,.8)}
.ticket:before,.ticket:after{content:"";position:absolute;right:232px;width:36px;height:36px;border-radius:50%;background:#0e1a15}
.ticket:before{top:-18px}.ticket:after{bottom:-18px}
.tl{padding:48px 46px;display:flex;flex-direction:column}
.tl .tag{color:#a5813f;text-shadow:none}.tl .tag:before{background:#a5813f}
.tl h1{color:#1d1f1e;font-size:84px;margin:22px 0 14px;text-shadow:none}.tl h1 em{color:#a5813f}
.tl p{font-size:24px;line-height:1.4;color:#4a4740}
.tl .code{margin-top:auto;font-size:18px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#1d1f1e}
.tr{border-left:3px dashed rgba(29,31,30,.25);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center}
.tr .big{font-size:118px;letter-spacing:-.05em;color:#a5813f}
.tr span{font-size:16px;font-weight:700;letter-spacing:.22em;text-transform:uppercase}
.tr small{font-family:Corm;font-size:34px;font-variant-numeric:lining-nums;line-height:1.1}
.p2 .bar{position:absolute;left:64px;right:64px;bottom:56px;margin:0}
/* p3 week */
.p3 .shade{background:linear-gradient(180deg,rgba(10,12,11,.55) 0%,rgba(10,12,11,0) 20%,rgba(10,12,11,.15) 38%,rgba(10,12,11,.85) 60%,rgba(10,12,11,.96) 100%)}
.week{display:grid;grid-template-columns:repeat(7,1fr);gap:10px;margin:34px 0 8px}
.d{border:1.5px solid rgba(236,220,180,.55);border-radius:14px;padding:16px 0 14px;text-align:center;background:rgba(236,220,180,.08)}
.d span{display:block;font-size:15px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;opacity:.8}
.d b{display:block;font-family:Corm;font-weight:500;font-size:62px;line-height:1;margin:6px 0 4px;font-variant-numeric:lining-nums}
.d i{font-style:normal;font-size:17px;font-weight:700;color:#1d1f1e;background:#ecdcb4;border-radius:999px;padding:3px 10px}
"""

def wrap(cls, inner):
    return f"<!doctype html><html><head><meta charset=utf-8><style>{CSS}{EXTRA}</style></head><body><div class=\"post {cls}\">{inner}</div></body></html>"

def p1():
    return wrap('p1', f"""<div class=bg style="background-image:url({IMG('rooms_room-3.jpg')});background-position:40% 50%"></div><div class=shade></div>{logo_top(1)}
<div class=big><b>−20</b>%</div>
<div class=seal><b>14–20</b><span>December</span></div>
<div class=bottom><div class=tag>Winter Special · Double & Triple Rooms</div>
<h1>Your Alpine week,<br><em>20% lighter.</em></h1>
<div class=chips><div class=chip>Double & triple rooms</div><div class=chip>14 – 20 Dec 2026</div><div class=chip>Book direct</div></div>
<div class=small>Valid for double and triple rooms, stays between 14 and 20 December 2026.</div>{BAR}</div>""")

def p2():
    return wrap('p2', f"""<div class=photo style="background-image:url({IMG('evening_pension-winter.webp')});background-position:50% 55%"></div>{logo_top(2)}
<div class=ticket><div class=tl><div class=tag>Winter Voucher</div><h1>Snow, lights<br><em>& 20% off.</em></h1>
<p>Our cosy double and triple rooms – five minutes from the KitzSki gondola.</p>
<div class=code>Book direct · kitzalpen.at</div></div>
<div class=tr><div class=big>20%</div><span>double & triple<br>rooms</span><small>14 – 20<br>December</small></div></div>{BAR}""")

def p3():
    days = ''.join(f'<div class=d><span>{w}</span><b>{n}</b><i>−20%</i></div>' for w, n in zip(['Mo','Tu','We','Th','Fr','Sa','Su'], range(14, 21)))
    return wrap('p3', f"""<div class=bg style="background-image:url({IMG('real_ski-panorama.webp')});background-position:50% 30%"></div><div class=shade></div>{logo_top(3)}
<div class=bottom><div class=tag>Last call · 14 – 20 December</div>
<h1>Ski week.<br><em>20% less.</em></h1>
<p class=sub>The full KitzSki circuit is open – and every night in our double and triple rooms is 20% off.</p>
<div class=week>{days}</div>
<div class=cta>Book now at kitzalpen.at →</div>
<div class=small>Valid for double and triple rooms, stays between 14 and 20 December 2026.</div>{BAR}</div>""")

if __name__ == '__main__':
    os.makedirs(D + '/html', exist_ok=True)
    for name, fn in [('P1_promo-20', p1), ('P2_promo-20', p2), ('P3_promo-20', p3)]:
        f = f"{D}/html/{name}.html"; open(f, 'w').write(fn()); print(f)
