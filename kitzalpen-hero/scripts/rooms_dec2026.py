"""Room photos from the owner's December 2026 shoot. Bathrooms: the room's own renovated bathroom,
cropped where a hand-written notice hangs on the wall; 001 and 301 (no new shoot) get a renovated bathroom
photo of the same style. Writes public/images/all-rooms/r<no>-<i>-<w>.webp and prints the pics arrays."""
import os, glob, json
from PIL import Image, ImageOps, ImageEnhance
SRC = '/tmp/claude-0/-home-user-Read-me/de11a589-1ee0-587f-b8e4-12a0eeb9cdb4/images/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'images', 'all-rooms') + '/'
def load(n):
    for e in ('webp', 'jpg'):
        p = f'{SRC}{n}.{e}'
        if os.path.exists(p): return ImageOps.exif_transpose(Image.open(p)).convert('RGB')
    raise FileNotFoundError(n)
# (photo, crop box as fractions or None, brightness)
C = lambda n, box=None, b=1.0: (n, box, b)
ROOMS = {
 '101': [C(271), C(270), C(272), C(273), C(275)],
 '102': [C(284), C(282), C(283), C(286), C(289)],
 '103': [C(290), C(291), C(293), C(292), C(294)],
 '104': [C(277), C(276), C(278), C(279), C(281)],
 '105': [C(300), C(298), C(295), C(299), C(301, (0.2, 0, 1, 1))],
 '106': [C(316), C(317), C(318), C(315), C(320)],
 '201': [C(323), C(322), C(321), C(324), C(325)],
 '202': [C(302), C(303), C(306), C(307), C(308)],
 '203': [C(313), C(310), C(309), C(311), C(314)],
 '204': [C(326), C(328), C(327), C(329), C(331)],
 '205': [C(335), C(333), C(334), C(336), C(337)],
 '206': [C(340), C(339), C(338), C(342), C(343)],
 '302': [C(345), C(344), C(348), C(349), C(347, (0.42, 0, 1, 1))],
 '303': [C(351), C(353), C(357), C(358), C(355)],
 '304': [C(362), C(360), C(363), C(364), C(366, (0.22, 0, 1, 1))],
 '305': [C(368), C(369), C(370, None, 1.15), C(371, None, 1.12), C(372, (0, 0, 0.78, 1), 1.3)],
}
EXTRA = {'001': (4, C(356)), '301': (4, C(332))}   # (index, bathroom) – other photos stay
meta = {}
def save(no, i, spec):
    n, box, b = spec; im = load(n)
    if box: W, H = im.size; im = im.crop((round(box[0]*W), round(box[1]*H), round(box[2]*W), round(box[3]*H)))
    if b != 1: im = ImageEnhance.Brightness(im).enhance(b)
    w = 1600 if im.width >= im.height else 1066
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    w = im.width
    for f in glob.glob(f'{OUT}r{no}-{i}-*.webp'): os.remove(f)
    im.save(f'{OUT}r{no}-{i}-{w}.webp', 'WEBP', quality=82, method=6)
    return {'name': f'r{no}-{i}', 'w': im.width, 'h': im.height, 'sizes': [w]}
for no, specs in ROOMS.items():
    for f in glob.glob(f'{OUT}r{no}-*.webp'): os.remove(f)
    meta[no] = [save(no, i, s) for i, s in enumerate(specs)]
for no, (i, s) in EXTRA.items(): meta[no] = {'replace': i, 'pic': save(no, i, s)}
print(json.dumps(meta))
