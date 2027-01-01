"""Surface maps worked out from the paintings already in public/tex. Run after make_textures.py.
<name>_r.webp  red: shade inside joints and cracks, green: roughness (dark is shiny, white is dull)
<name>_n.webp  bumps, only for the surfaces make_textures.py gives none"""
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/tex')
N = 512
def lum(name): return np.asarray(Image.open(f'{OUT}/{name}.webp').convert('RGB').resize((N, N), Image.LANCZOS)).astype(float) @ [.2126, .7152, .0722] / 255
g = lambda a, s: blur(a, s, mode='wrap')
def noise(beta, lo, hi, seed):
    f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = np.where((k >= lo) & (k <= hi), k ** -beta, 0)
    s = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * a).real; return s / s.std()
def save(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
def maps(name, base, polish, gap, worn=.05, seed=1, bump=None, wide=5):
    """base: usual roughness. polish: how much smoother the raised, rubbed parts are. gap: how dark joints get. worn: size of the patches rubbed smooth by feet and tyres."""
    l = lum(name); rel = l / (g(l, wide) + 1e-3) - 1; low = np.clip(-rel, 0, 1); high = np.clip(rel, 0, 1)
    ao = 1 - np.clip(g(low, .7) * gap, 0, .62); ro = base + low * 1.1 - high * polish + worn * noise(1.5, 1, 7, seed) + .02 * noise(.3, 30, 200, seed + 1)
    save(np.stack([ao, np.clip(ro, .12, 1), np.zeros_like(ao)], -1), name + '_r', 82)
    if bump:
        h = g(l, .8) * bump[0] + g(rel, 1.4) * bump[1]; dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); L = np.sqrt(dx * dx + dy * dy + 1)
        save(np.stack([-dx / L, dy / L, 1 / L], -1) * .5 + .5, name + '_n', 86)
maps('asphalt', .86, .55, 1.5, .07, 1)
maps('paver', .80, .8, 1.9, .07, 3)
maps('tile', .34, .3, 2.2, .06, 5, (1.2, 2.2))
maps('slab', .74, .6, 2.2, .07, 7, (2.0, 2.2))
maps('rubble', .88, .5, 1.5, .05, 9)
maps('sandstone', .84, .5, 1.6, .05, 11)
maps('brick', .88, .4, 1.3, .04, 13)
maps('plaster', .84, .6, 3.0, .07, 15)
maps('roof', .92, .4, 1.5, .04, 17, (2.4, 1.6))
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT)) if f.endswith('_r.webp') or f in ('tile_n.webp', 'slab_n.webp', 'roof_n.webp')})
