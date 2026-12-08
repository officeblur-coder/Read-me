"""Builds decorative assets for the magazine: topographic contour lines (topo.json),
the Austria / Land Salzburg map (map.json) and uniform ski-area logo tiles (logos2/)."""
import json, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from PIL import Image, ImageChops

# ---- contour lines: smooth random terrain, 154 x 216 mm
def terrain(seed, n=14):
    rng = np.random.default_rng(seed)
    x, y = np.meshgrid(np.linspace(0, 154, 310), np.linspace(0, 216, 430))
    z = np.zeros_like(x)
    for _ in range(n):
        cx, cy = rng.uniform(-20, 174), rng.uniform(-20, 236)
        sx, sy = rng.uniform(18, 60), rng.uniform(18, 60)
        z += rng.uniform(.4, 1.2) * np.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))
    return x, y, z
topo = {}
for seed in range(1, 7):
    x, y, z = terrain(seed)
    cs = plt.contour(x, y, z, levels=22)
    paths = []
    for segs in cs.allsegs:
        for s in segs:
            if len(s) < 6: continue
            s = s[::2] if len(s) > 40 else s
            paths.append('M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in s))
    plt.close('all')
    topo[seed] = paths
json.dump(topo, open('assets/topo.json', 'w'))

# ---- map: Austria Länder, simple equirectangular (cos 47.5°)
G = json.load(open('assets/austria-laender.geo.json'))
K = np.cos(np.radians(47.5))
LON0, LAT1 = 9.45, 49.08
def proj(lon, lat): return ((lon - LON0) * K, (LAT1 - lat))
def ring(r):
    pts = [proj(*p) for p in r[::1]]
    return 'M' + ' L'.join(f'{a:.3f} {b:.3f}' for a, b in pts) + 'Z'
shapes = {}
for f in G['features']:
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    shapes[f['properties']['name']] = ''.join(ring(p[0]) for p in polys)
W = (17.2 - LON0) * K
json.dump({'shapes': shapes, 'w': W, 'h': LAT1 - 46.35, 'lon0': LON0, 'lat1': LAT1, 'k': K}, open('assets/map.json', 'w'))

# ---- logos: trim margins, equal tiles; logos with their own colour fill the tile with that colour
def trim(im, bg=(255, 255, 255)):
    im = im.convert('RGBA'); flat = Image.new('RGBA', im.size, bg + (255,)); flat.alpha_composite(im)
    diff = ImageChops.difference(flat.convert('RGB'), Image.new('RGB', im.size, bg))
    bbox = ImageChops.add(diff, diff, 2.0, -12).getbbox()
    return im.crop(bbox) if bbox else im
import os; os.makedirs('logos2', exist_ok=True)
tiles = {}
for k in ['kitzski', 'wildkogel', 'zillertal', 'kitzsteinhorn', 'schmitten', 'skiwelt']:
    im = Image.open(f'logos/{k}.png').convert('RGBA')
    if k == 'zillertal':
        w, h = im.size; im = im.crop((int(w * .1), int(h * .1), int(w * .9), int(h * .9))); bg = im.getpixel((3, 3))[:3]
    elif k == 'kitzski':
        bg = im.getpixel((2, 2))[:3]
    else:
        im = trim(im); bg = (255, 255, 255)
    im.save(f'logos2/{k}.png'); tiles[k] = '#%02x%02x%02x' % bg
json.dump(tiles, open('assets/logo_bg.json', 'w'))
print('ok', {k: len(v) for k, v in topo.items()}, tiles)
