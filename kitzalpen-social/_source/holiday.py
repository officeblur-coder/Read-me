import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import CSS, D
from promo import logo_top as _lt, IMG, BAR

def top(label):
    t = _lt(1)
    return t.replace('Winter Special', label)

X = """
.big{font-family:Corm;font-weight:500;font-variant-numeric:lining-nums;line-height:.8;letter-spacing:-.04em}
.small{font-size:17px;opacity:.75;margin-top:18px}
/* h1: text on top, house below */
.h1 .shade{background:linear-gradient(180deg,#121a17 0%,rgba(18,26,23,.92) 18%,rgba(18,26,23,.6) 30%,rgba(8,14,12,0) 46%,rgba(8,14,12,0) 75%,rgba(255,255,255,.15) 100%)}
.h1 .head{position:absolute;left:64px;right:64px;top:190px}
.h1 h1{font-size:118px;margin:22px 0 18px}
.h1 .snow{position:absolute;left:64px;right:64px;bottom:120px;color:#1d1f1e;font-weight:600;opacity:.9}
.h1 .bar{position:absolute;left:64px;right:64px;bottom:56px;margin:0;color:#1d1f1e;border-color:rgba(29,31,30,.25)}
.sun{position:absolute;right:64px;top:200px;text-align:center;color:#ecdcb4}
.sun b{display:block;font-family:Corm;font-size:84px;font-weight:500;line-height:1;font-variant-numeric:lining-nums}
.sun span{font-size:14px;font-weight:700;letter-spacing:.24em;text-transform:uppercase}
/* centered greeting */
.ctr .shade{background:radial-gradient(ellipse at 50% 52%,rgba(10,12,11,.35) 0%,rgba(10,12,11,.75) 70%,rgba(10,12,11,.9) 100%)}
.ctr .mid{position:absolute;left:64px;right:64px;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.ctr .de{font-family:Corm;font-style:italic;font-size:58px;color:#ecdcb4}
.ctr .en{font-family:Corm;font-weight:500;font-size:150px;line-height:.92;margin:16px 0 26px;text-shadow:0 4px 40px rgba(0,0,0,.5)}
.ctr .en em{color:#ecdcb4}
.ctr .rule{display:flex;align-items:center;gap:18px;color:#ecdcb4;font-size:16px;font-weight:700;letter-spacing:.3em;text-transform:uppercase}
.ctr .rule:before,.ctr .rule:after{content:"";width:70px;height:1.5px;background:#ecdcb4}
.ctr .sub{margin-top:26px;max-width:760px;opacity:.9}
.ctr .bar{position:absolute;left:64px;right:64px;bottom:56px;margin:0}
.spark{position:absolute;border-radius:50%;background:#ecdcb4;box-shadow:0 0 12px 3px rgba(236,220,180,.75)}
.yr{font-size:330px;color:#ecdcb4;text-shadow:0 0 50px rgba(236,220,180,.55),0 6px 30px rgba(0,0,0,.5);margin:10px 0 0}
/* collage */
.col{background:#f6f1e7;color:#1d1f1e}
.col .mark,.col .num{color:#1d1f1e}.col{--peak:#a5813f}.col .logo{filter:none}
.col .head{position:absolute;left:64px;right:64px;top:170px}
.col .tag{color:#a5813f;text-shadow:none}.col .tag:before{background:#a5813f}
.col h1{font-size:96px;margin:20px 0 0;text-shadow:none}.col h1 em{color:#a5813f}
.mosaic{position:absolute;left:64px;right:64px;top:470px;height:560px;display:grid;grid-template-columns:1.35fr 1fr;grid-template-rows:1fr 1fr;gap:14px}
.mosaic div{background-size:cover;background-position:center;border-radius:8px}
.mosaic div:first-child{grid-row:1/3}
.col .bottom{top:1062px;bottom:auto}
.col .chip{border-color:rgba(29,31,30,.35);background:none}
.col .bar{position:absolute;left:64px;right:64px;bottom:50px;margin:0;border-color:rgba(29,31,30,.2)}
"""

def wrap(cls, inner):
    return f"<!doctype html><html><head><meta charset=utf-8><style>{CSS}{X}</style></head><body><div class=\"post {cls}\">{inner}</div></body></html>"

def sparks(n, seed, area=(60, 1020, 120, 1150)):
    r = random.Random(seed); out = ''
    for _ in range(n):
        s = r.choice([3, 4, 5, 6, 8])
        out += f'<i class=spark style="left:{r.randint(area[0], area[1])}px;top:{r.randint(area[2], area[3])}px;width:{s}px;height:{s}px;opacity:{r.uniform(.35, 1):.2f}"></i>'
    return out

def h1():
    return wrap('h1', f"""<div class=bg style="background-image:url({IMG('u7.jpg')});background-size:auto 1130px;background-position:50% 100%;background-repeat:no-repeat;background-color:#121a17"></div><div class=shade></div>{top('21 · 12 · 2026')}
<div class=head><div class=tag>Winter solstice · Hollersbach</div>
<h1>Winter<br><em>starts today.</em></h1>
</div><p class="sub snow">Fresh snow, smoke from the chimney and a warm house waiting for you.</p>{BAR}""")

def h2():
    return wrap('h2', f"""<div class=bg style="background-image:url({IMG('u4.jpg')});background-position:55% 50%"></div><div class=shade></div>{top('Christmas week')}
<div class=bottom><div class=tag>Our rooms</div>
<h1>Home<br><em>for the holidays.</em></h1>
<p class=sub>Reclaimed wood, soft linen and a red blanket folded just for you.</p>
<div class=chips><div class=chip>17 rooms</div><div class=chip>4 categories</div><div class=chip>5 min to KitzSki</div></div>{BAR}</div>""")

def h3():
    return wrap('ctr', f"""<div class=bg style="background-image:url({IMG('u5.jpg')});background-position:60% 50%"></div><div class=shade></div>{sparks(46, 25)}{top('25 · 12 · 2026')}
<div class=mid><div class=de>Frohe Weihnachten</div>
<div class=en>Merry<br><em>Christmas</em></div>
<div class=rule>from all of us at KitzAlpen</div>
<p class=sub>Thank you for a wonderful year. We wish you warm evenings and happy days in the snow.</p></div>{BAR}""")

def h4():
    return wrap('h4', f"""<div class=bg style="background-image:url({IMG('u1.jpg')});background-position:42% 50%"></div><div class=shade></div>{top('Zwischen den Jahren')}
<div class=bottom><div class=tag>Between the years</div>
<h1>Slow mornings.<br><em>Big views.</em></h1>
<p class=sub>Coffee on the balcony, the Pinzgau mountains in front of you and nowhere to be.</p>
<div class=chips><div class=chip>Mountain views</div><div class=chip>Balconies</div><div class=chip>Hollersbach · 807 m</div></div>{BAR}</div>""")

def h5():
    return wrap('col', f"""{top('Plan 2027')}
<div class=head><div class=tag>Ski season 2027</div><h1>Your 2027 ski week<br><em>starts with a room.</em></h1></div>
<div class=mosaic><div style="background-image:url({IMG('u3.jpg')})"></div><div style="background-image:url({IMG('u8.jpg')})"></div><div style="background-image:url({IMG('u6.jpg')});background-position:30% 50%"></div></div>
<div class=bottom><div class=chips><div class=chip>Double · triple · quad · family</div><div class=chip>Restaurant & bar</div><div class=chip>Book direct</div></div></div>{BAR}""")

def h6():
    return wrap('ctr', f"""<div class=bg style="background-image:url({IMG('u2.jpg')});background-position:50% 50%"></div><div class=shade></div>{sparks(70, 31)}{top('31 · 12 · 2026')}
<div class=mid><div class=de>Prosit Neujahr</div>
<div class="big yr">2027</div>
<div class=en style="font-size:96px;margin:6px 0 24px">Happy <em>New Year</em></div>
<div class=rule>See you in the mountains</div></div>{BAR}""")

POSTS = [('H1_2026-12-21', h1), ('H2_2026-12-23', h2), ('H3_2026-12-25', h3), ('H4_2026-12-27', h4), ('H5_2026-12-29', h5), ('H6_2026-12-31', h6)]
if __name__ == '__main__':
    os.makedirs(D + '/html', exist_ok=True)
    for name, fn in POSTS:
        f = f"{D}/html/{name}.html"; open(f, 'w').write(fn()); print(f)
