"""Restaurant, bar and house-detail photos (owner, Dec 2026) → public/images/gallery/*.webp (+ new restaurant hero / room tiles)."""
import os
from PIL import Image, ImageOps
SRC = '/tmp/claude-0/-home-user-Read-me/de11a589-1ee0-587f-b8e4-12a0eeb9cdb4/images/'
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'images') + '/'
os.makedirs(PUB + 'gallery', exist_ok=True)
def load(n, box=None):
    im = ImageOps.exif_transpose(Image.open(f'{SRC}{n}.jpg')).convert('RGB')
    if box: W, H = im.size; im = im.crop((round(box[0]*W), round(box[1]*H), round(box[2]*W), round(box[3]*H)))
    return im
def save(im, path, w):
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(PUB + path, 'WEBP', quality=82, method=6); return im.size
G = {  # name: (photo, crop)
 'r-heart': (383, None), 'r-table': (384, None), 'r-window': (385, None), 'r-bench': (386, None), 'r-group': (387, None),
 'r-corner': (388, None), 'r-lake': (389, None), 'r-wide': (390, None),
 'b-stube': (391, None), 'b-corner': (393, None), 'b-table': (394, None), 'b-counter': (395, (0, 0, .7, 1)), 'b-window': (396, None),
 'b-nook': (397, None), 'b-signs': (399, None),
 'h-ski': (377, None), 'h-heart': (378, None), 'h-arch': (379, None), 'h-deer': (380, None), 'h-trees': (381, None), 'h-welcome': (382, None),
}
for k, (n, box) in G.items(): print(k, save(load(n, box), f'gallery/{k}.webp', 1600))
# restaurant page: hero and room tiles
print('hero', save(load(386), 'dining/hall-clean.webp', 1920))
for stem, n, box in (('restaurant/hall', 390, None), ('restaurant/lounge', 393, None), ('restaurant/bar', 391, None)):
    im = load(n, box)
    W, H = im.size; nh = round(W / 1.5); y = (H - nh) // 2; im = im.crop((0, y, W, y + nh))
    for w in (800, 1600): save(im.copy(), f'{stem}-{w}.webp', w)
    for e in ('avif', 'jpg'):
        for w in ('-800', '-1600', ''):
            p = f'{PUB}{stem}{w}.{e}'
            if os.path.exists(p):
                r = im.resize((int(w[1:]) if w else 1600, round(im.height * (int(w[1:]) if w else 1600) / im.width)), Image.LANCZOS)
                r.save(p, 'AVIF' if e == 'avif' else 'JPEG', quality=60 if e == 'avif' else 86)
