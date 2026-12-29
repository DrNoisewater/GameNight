"""Pirate Cove kit: a golden-sunset adventure cove (front nine). Docks, beach, galleon, palms, far headlands."""
import math, random
import numpy as np
import shapely
from kitlib import *

SEA = -0.75                                    # water level (matches the course hazard)

# ---- textures: fn(size) -> linear image. Pale-neutral where possible so tints set the colour --------------------------
def t_felt(n):
    f = tnoise(n, 128, 1, 2) * .5 + tnoise(n, 20, 2, 3) * .5
    return ramp(f, (0, '#2f8a55'), (.5, '#3da263'), (1, '#55b875'))
def _boards(n, rows, seed):
    """Weathered boards running along u: grain, gaps and nail heads."""
    e, i = bricks(n, rows, 1, .07, 0, seed, 1.0); g = tnoise(n, (6, 90), seed + 1, 3); w = tnoise(n, (3, 12), seed + 2, 3)
    img = ramp(g * .55 + i * .3 + w * .25 - .05, (.15, '#6e5a48'), (.5, '#a98d70'), (.85, '#d9c3a2')) * (.3 + .7 * e)[..., None]
    y, x = np.mgrid[0:n, 0:n] / n
    for nx in (.07, .57):
        for r in range(rows):
            d = np.hypot((x - nx) * n, (y - (r + .5) / rows) * n); img[d < n * .012] *= .35
    return img
def t_wood(n): return _boards(n, 5, 8)
def t_deck(n): return np.transpose(_boards(n, 6, 30), (1, 0, 2))      # boards across the bridge
def t_sand(n):
    y, x = np.mgrid[0:n, 0:n] / n; w = tnoise(n, 5, 4, 3); r = np.sin(TAU * (y * 9 + x * 2 + w * 2.2)) * .5 + .5
    g = tnoise(n, 160, 5, 2); c = tnoise(n, 9, 6, 4)
    return ramp(r * .3 + g * .35 + c * .35, (.15, '#b9a583'), (.5, '#dcc9a3'), (.9, '#f7e8c4'))
def t_rock(n):
    q = tnoise(n, 7, 7, 6); s = tnoise(n, (4, 22), 12, 3); return ramp(q * .65 + s * .35, (.2, '#4e4a4c'), (.45, '#88807a'), (.62, '#a49a8d'), (.85, '#cfc3ae'))
def t_bark(n):
    y, x = np.mgrid[0:n, 0:n] / n; g = tnoise(n, (60, 8), 13, 3); r = (y * 7 + tnoise(n, 6, 14, 2) * .6) % 1
    return ramp(g * .5 + r * .5, (.1, '#4a3626'), (.55, '#8d7052'), (.9, '#c2a57c'))
def t_leaf(n):
    y, x = np.mgrid[0:n, 0:n] / n; vein = np.abs(((x * 18 + np.abs(y - .5) * 14) % 1) - .5) * 2; q = tnoise(n, 12, 15, 4)
    return ramp(q * .7 + vein * .3, (.1, '#5c8a3a'), (.5, '#8fbd55'), (.9, '#c8e486'))
def t_canvas(n):
    y, x = np.mgrid[0:n, 0:n] / n; weave = (np.sin(TAU * x * 128) + np.sin(TAU * y * 128)) * .25 + .5; stain = tnoise(n, 5, 16, 5)
    seam = np.where(np.abs((x * 6) % 1 - .5) > .475, .72, 1.0)
    return ramp(stain * .75 + weave * .25, (.2, '#a8966f'), (.5, '#d9c9a2'), (.85, '#f2e6c6')) * seam[..., None]
def t_rope(n):
    y, x = np.mgrid[0:n, 0:n] / n; tw = np.abs(((x * 3 + y * 10) % 1) - .5) * 2; g = tnoise(n, 90, 17, 2)
    return ramp(tw * .75 + g * .25, (.05, '#4d3a22'), (.5, '#a88955'), (.95, '#e0c489'))
TEXTURES = {'felt': t_felt, 'wood': t_wood, 'deck': t_deck, 'sand': t_sand, 'rock': t_rock, 'bark': t_bark, 'leaf': t_leaf, 'canvas': t_canvas, 'rope': t_rope}

MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'wood': dict(tex='wood'), 'deck': dict(tex='deck', clear=True), 'sand': dict(tex='sand'), 'rock': dict(tex='rock'),
    'bark': dict(tex='bark'), 'leaf': dict(tex='leaf', double=True), 'sail': dict(tex='canvas', double=True), 'rope': dict(tex='rope'),
    'paint': dict(), 'cloth': dict(double=True), 'glow': dict(glow=True),
}

def style(ctx):
    return dict(
        surfaces={'felt': dict(mat='felt', tile=1.2), 'sand': dict(mat='sand', tile=1.0, tint='#fff0d0'), 'wood': dict(mat='deck', tile=1.3, tint='#e6c296')},
        wall=dict(mat='wood', tile=1.1, tint='#a87c58', cap=dict(mat='wood', tile=.9, tint='#e2bd8e')),
        base=dict(depth=0.24, look=dict(mat='wood', tile=1.0, tint='#8a6248')))

def world(ctx):
    """Golden hour: warm key from the player's side, strong orange rim from the low sun over the sea, violet-blue fill."""
    sun = [0.36, 0.058, -0.93]
    return dict(
        suns=[dict(dir=[0.5, -0.62, -0.6], color='#ffd9ae', power=2.3, soft=2),
              dict(dir=[-0.45, -0.34, 0.82], color='#ff9a48', power=3.0, soft=1),
              dict(dir=[-0.7, -0.5, -0.2], color='#a9b4ff', power=0.45, soft=6)],
        ambient=dict(top='#6f86d8', horizon='#ffac8a', ground='#4a3848', power=0.8),
        sky=dict(top='#2c4a9c', mid='#d8739c', low='#ffab58', glow='#ffb050', glowPower=.85, stars=0, clouds=.75, cloudColor='#ffc3a8',
                 sun=dict(dir=sun, size=.045, color='#ffe08a', power=1.8)),
        water=dict(y=SEA, deep='#0b5570', shallow='#27b7ae', foam='#fff1dc'),
        fog=dict(color='#e99a86', near=30, far=150),
        live=dict(exposure=1.05, wind=.75, dust=dict(n=40, color='#ffd9a0', y=[.3, 2.6])),
        map=[-13, -24, 19, 9])

# ---- land ------------------------------------------------------------------------------------------------------------
# (centre x, centre z, radius x, radius z, height of the top)
ISLANDS = [(8.5, -12.4, 4.35, 4.6, -.09), (11.6, -16.6, 4.2, 3.8, .35),        # the green's islet
           (1.0, 10.0, 12.5, 6.6, -.28), (-14.5, 4.5, 8, 9, .15),               # home beach behind the tee
           (24.5, -4, 9.5, 13, 2.4), (37, -40, 19, 15, 5.0),                      # right coast and lighthouse headland
           (-31, -34, 14, 17, 3.6), (-22, -13, 6, 7, .5)]                       # left headland
def terrain_height(ctx, p):
    p = np.asarray(p, float); x, z = p[:, 0], p[:, 1]; h = np.full(len(p), -2.6)
    wob = (fbm(p * .33, 3, 41) - .5) * .42
    for cx, cz, rx, rz, top in ISLANDS:
        q = np.hypot((x - cx) / rx, (z - cz) / rz) + wob * min(1.0, 5 / rx)
        k = np.clip((q - .68) / .68, 0, 1); k = k * k * (3 - 2 * k)
        rise = np.clip(1 - q / .75, 0, 1)
        t = top if top < .5 else -.1 + (top + .1) * rise ** 1.1 * (.55 + .9 * fbm(p * .13, 3, 7))
        h = np.maximum(h, t - (t + 2.6) * k)
    d = ctx.dist(p)
    dune = np.clip((d - .7) / 2.5, 0, 1) * (fbm(p * .55, 3, 9) - .42) * .55
    h = np.where(h > -.6, h + dune, h)
    return np.where(d < .45, np.minimum(h, -.09), h)

def _land_tint(v, n):
    y = v[:, 1]; var = .82 + .36 * fbm(v[:, [0, 2]] * .5, 3, 23)
    t = np.tile(col('#fff2d4'), (len(v), 1))
    def blend(k, c): nonlocal t; k = np.clip(k, 0, 1)[:, None]; t = t * (1 - k) + np.array(col(c)) * k
    blend((SEA + .22 - y) / .16, '#b3906a')                                   # wet sand
    blend((SEA - .1 - y) / .5, '#46675c')                                     # sea bed
    jungle = fbm(v[:, [0, 2]] * .45, 4, 31)
    blend((y + jungle * 1.3 - .95) * 2.2, '#5f9438')                          # greenery higher up
    blend((y + jungle * 2.0 - 2.6) * 1.4, '#2f6a35')
    blend((.8 - n[:, 1]) * 5 * (y > .3), '#8d7266')                           # rocky slopes
    return t * var[:, None]

FINE = (-13, -23.4, 19, 9)
def terrain(ground, static, ctx):
    x0, z0, x1, z1 = FINE
    busy = lambda c: (ctx.dist(c) < 1.2) | (np.abs(ctx.ground(c) - SEA) < .3)      # fine only by the course and along the waterline
    land_grid(ground, FINE, .4, 3, ctx.ground, busy, lambda c: ctx.ground(c) > SEA - .5, 'sand', _land_tint, tile=1.8)   # well below the waves, so no torn edge shows
    inner = lambda c: (c[:, 0] > x0 + 1.5) & (c[:, 0] < x1 - 1.5) & (c[:, 1] > z0 + 1.5) & (c[:, 1] < z1 - 1.5)
    sunk = lambda p: ctx.ground(p) - .35 * ((p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > z0) & (p[:, 1] < z1))
    static.grid(-58, -68, 62, 24, 2.2, sunk, 'sand', tint_fn=_land_tint, tile=2.6, keep=lambda c: (ctx.ground(c) > SEA - .6) & ~inner(c))

# ---- helpers ---------------------------------------------------------------------------------------------------------
def land_grid(m, box, step, k, height, busy, keep, mat, tint_fn, tile=2.0):
    """Terrain sheet with fine cells (step) where busy(xz centres) or the edge of keep() needs them, k-times coarser elsewhere, stitched without cracks."""
    x0, z0, x1, z1 = box; S = step * k; nx, nz = math.ceil((x1 - x0) / S - 1e-6), math.ceil((z1 - z0) / S - 1e-6)
    c = np.stack([(np.arange(nx * k) + .5)[None].repeat(nz * k, 0) * step + x0, (np.arange(nz * k) + .5)[:, None].repeat(nx * k, 1) * step + z0], -1).reshape(-1, 2)
    kept = keep(c).reshape(nz, k, nx, k); some = kept.any((1, 3)); fine = some & (busy(c).reshape(nz, k, nx, k).any((1, 3)) | ~kept.all((1, 3)))
    idx, pts, faces = {}, [], []
    def v(i, j):
        if (i, j) not in idx: idx[i, j] = len(pts); pts.append((x0 + i * step, z0 + j * step))
        return idx[i, j]
    for cz in range(nz):
        for cx in range(nx):
            if not some[cz, cx]: continue
            i, j = cx * k, cz * k
            if fine[cz, cx]:
                faces += [[v(i + a, j + b), v(i + a, j + b + 1), v(i + a + 1, j + b + 1), v(i + a + 1, j + b)] for b in range(k) for a in range(k) if kept[cz, b, cx, a]]; continue
            rim = []
            for (a, b), (da, db), (ox, oz) in (((0, 0), (1, 0), (0, -1)), ((k, 0), (0, 1), (1, 0)), ((k, k), (-1, 0), (0, 1)), ((0, k), (0, -1), (-1, 0))):
                split = 0 <= cx + ox < nx and 0 <= cz + oz < nz and fine[cz + oz, cx + ox]
                rim += [v(i + a + da * q, j + b + db * q) for q in (range(k) if split else (0,))]
            if len(rim) == 4: faces.append(rim); continue
            mid = len(pts); pts.append((x0 + (i + k / 2) * step, z0 + (j + k / 2) * step))
            faces += [[mid, rim[q], rim[(q + 1) % len(rim)]] for q in range(len(rim))]
    p = np.array(pts); e = .05
    n = np.stack([-(height(p + [e, 0]) - height(p - [e, 0])) / (2 * e), np.ones(len(p)), -(height(p + [0, e]) - height(p - [0, e])) / (2 * e)], 1); n /= np.linalg.norm(n, axis=1)[:, None]
    V = np.stack([p[:, 0], height(p), p[:, 1]], 1); m.add(V, n, faces, mat, tint_fn(V, n), uv=p / tile)
def _rope(m, pts, r=.025, seg=5, tint='#e6cda0', **k): m.tube(pts, r, seg, 'rope', tint, tile=.3, **k)
def _sag(a, b, drop, n=8):
    a, b = np.array(a, float), np.array(b, float)
    return [a + (b - a) * t - np.array((0, drop * 4 * t * (1 - t), 0)) for t in np.linspace(0, 1, n)]
def _wrap(m, y, r, turns=4, tint='#e6cda0'):
    """A few turns of rope round an upright post."""
    for i in range(turns): m.lathe([(r, y + i * .045), (r + .028, y + i * .045 + .022), (r, y + i * .045 + .045)], 6, mat='rope', tint=tint)
def _sheet(m, fn, nu, nv, mat, tint, sway=None, uvs=(1, 1), flip=False):
    """Curved cloth: fn(u,v)->xyz for u,v in 0..1. hole(i,j) drops a cell (tatters)."""
    V = np.array([[fn(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
    du = np.gradient(V, axis=1); dv = np.gradient(V, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2))[..., None] * (-1 if flip else 1)
    uv = np.array([[(i / nu * uvs[0], j / nv * uvs[1]) for i in range(nu + 1)] for j in range(nv + 1)])
    w = nu + 1; f = [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(nv) for i in range(nu)]
    s = 0.0 if sway is None else np.array([sway(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    m.add(V.reshape(-1, 3), N.reshape(-1, 3), f, mat, tint, uv=uv.reshape(-1, 2), sway=s)

# ---- plants and rocks -------------------------------------------------------------------------------------------------
def palm(m, h=3.4, lean=.9, seed=1, fronds=10, coconuts=True, tint='#ffffff', low=False):
    """Coconut palm with a curved ringed trunk. h height, lean sideways offset, seed varies it, low=True for far ones."""
    rng = random.Random(seed); az = rng.uniform(-.3, .3); n = 4 if low else 9
    pts = [(math.cos(az) * lean * t * t, h * t - .15, math.sin(az) * lean * t * t) for t in np.linspace(0, 1, n)]
    rad = [(.2 - .09 * t) * (1.0 if low else (1.16 if i % 2 else .94)) + (.09 * max(0, 1 - t * 7)) for i, t in enumerate(np.linspace(0, 1, n))]
    m.tube(pts, rad, 4 if low else 6, 'bark', tint, tile=.8, caps=False)
    top = np.array(pts[-1]); nf = 6 if low else fronds - 1
    for k in range(nf):
        a = TAU * k / nf + rng.uniform(-.3, .3); L = h * rng.uniform(.4, .55); up = rng.uniform(.15, .75); d = np.array((math.cos(a), 0, math.sin(a)))
        npt = 4 if low else 7; fp = [top + d * L * t + np.array((0, L * (up * t - (.45 + up * .55) * t * t), 0)) for t in np.linspace(0, 1, npt)]
        wd = [max(.03, .62 * math.sin(math.pi * min(.97, .08 + .92 * t)) ** .7) * (1 if low or i % 2 == 0 else .42) * h / 3.6 for i, t in enumerate(np.linspace(0, 1, npt))]
        g = rng.choice(['#f2ffd0', '#d4f0a8', '#fff3b0', '#c2e8a0'])
        m.leaf(fp, wd, 'leaf', g, '#ffe08a' if rng.random() < .3 else g, fold=.32, sway=.32 if not low else .15)
    if coconuts and not low:
        for k in range(3): a = k * 2.2 + rng.random(); m.ball(.12, 5, (1, 1.15, 1), top + (math.cos(a) * .15, -.17, math.sin(a) * .15), mat='bark', tint='#a8744a')
    m.ball(.17, 5, (1, 1.3, 1), top, mat='bark', tint='#b0a060')
def palm_clump(m, seed=1, h=3.2):
    """Two or three palms leaning apart with plants at the foot."""
    rng = random.Random(seed)
    for i in range(2 + seed % 2):
        with m.at((rng.uniform(-.3, .3), 0, rng.uniform(-.3, .3)), (0, i * 2.4 + rng.random(), 0)): palm(m, h * (1 - .2 * i), .7 + .4 * i, seed * 7 + i)
    for i in range(2):
        with m.at((rng.uniform(-.8, .8), 0, rng.uniform(-.8, .8))): bush(m, .48, seed + i)
def bush(m, r=.45, seed=1, flower=None, leaves=6):
    """Broad-leaved tropical plant; flower = colour of a few blooms."""
    rng = random.Random(seed)
    for k in range(leaves):
        a = k * 2.4 + rng.random(); d = np.array((math.cos(a), 0, math.sin(a))); up = rng.uniform(.8, 1.8); L = r * rng.uniform(1.1, 1.7)
        fp = [d * L * t + np.array((0, L * (up * t - up * .75 * t * t), 0)) for t in np.linspace(0, 1, 5)]
        m.leaf(fp, [max(.015, r * .66 * math.sin(math.pi * min(.96, .1 + .9 * t))) for t in np.linspace(0, 1, 5)], 'leaf', rng.choice(['#d8ffb0', '#a8e090', '#f0f0a0']), fold=.2, sway=.12)
    if flower:
        for k in range(4):
            p = (rng.uniform(-r, r) * .6, r * rng.uniform(.6, 1.1), rng.uniform(-r, r) * .6)
            star = [(p[0] + math.cos(j * TAU / 10) * (.095 if j % 2 == 0 else .045), p[1] + (.01 if j % 2 == 0 else 0), p[2] + math.sin(j * TAU / 10) * (.095 if j % 2 == 0 else .045)) for j in range(10)]
            m.add(star, [(0, 1, 0)] * 10, [[0, j, j + 1] for j in range(1, 9)], 'cloth', flower)          # petals: one flat star
            m.ball(.03, 4, pos=(p[0], p[1] + .01, p[2]), mat='paint', tint='#ffd23a')
def tuft(m, s=.25, tint='#e8e890'):
    """Clump of dune grass."""
    for k in range(4):
        a = k * 1.7; d = np.array((math.cos(a), 0, math.sin(a))); side = np.array((-d[2], 0, d[0])) * .028; h = s * (.7 + .6 * ((k * 37) % 10) / 10)
        mid = d * s * .25 + (0, h * .8, 0)                     # one blade: five points
        m.add([d * .02 - side, d * .02 + side, mid - side * .7, mid + side * .7, d * s * .65 + (0, h, 0)], [-d * .6 + (0, .8, 0)] * 5, [[0, 1, 3, 2], [2, 3, 4]], 'leaf', tint, sway=[0, 0, .04, .04, .1])
def rock(m, r=.6, seed=1, tint='#d8c4ae', moss=True):
    """Boulder cluster."""
    rng = random.Random(seed)
    m.blob(r, 2 if r > 1 else 1, .4, 1.6, (1.1, .75, 1), (0, r * .3, 0), rng.random() * 6, 'rock', tint, '#7fa048' if moss else None, flat=r <= 1, seed=seed, grime=.45)
    for i in range(2): a = rng.random() * TAU; m.blob(r * .53, 0, .35, 1.7, (1, .7, 1), (math.cos(a) * r, r * .08, math.sin(a) * r), a, 'rock', tint, flat=True, seed=seed + i + 1, grime=.4)
def starfish(m, s=.2, tint='#ff7b4a'):
    """A starfish lying on the sand."""
    pts = [((s if i % 2 == 0 else s * .42) * math.sin(i * TAU / 10), (s if i % 2 == 0 else s * .42) * math.cos(i * TAU / 10)) for i in range(10)]
    v = [(x, .012, z) for x, z in pts] + [(0, .06, 0)]                     # arms sloping up to a raised middle
    m.add(v, [(x * .4 / s, 1, z * .4 / s) for x, z in pts] + [(0, 1, 0)], [[10, i, (i + 1) % 10] for i in range(10)], 'paint', np.array([col(tint)] * 10 + [mix(tint, '#ffd9a0', .4)]))
def shell(m, s=.12, tint='#ffd9c8'):
    """Scallop shell."""
    v, c = [(0, .02, 0)], [col(tint)]                                      # a ribbed fan: ridges and grooves by turns
    for i in range(13):
        a = (i - 6) * .17; rr = s * (1 if i % 2 == 0 else .9)
        v.append((math.sin(a) * rr, .05 if i % 2 == 0 else .018, math.cos(a) * rr)); c.append(col(tint) if i % 2 == 0 else mix(tint, '#d98a70', .5))
    m.add(v, [(0, 1, 0)] * len(v), [[0, i, i + 1] for i in range(1, 13)], 'paint', np.array(c))

# ---- dock furniture ----------------------------------------------------------------------------------------------------
def barrel(m, s=1.0, tint='#c08a5c', lying=False):
    """Iron-hooped barrel."""
    with m.at((0, .24 * s if lying else 0, 0), (0, 0, math.pi / 2 if lying else 0), s):
        with m.at((0, -.33 if lying else 0, 0)):
            prof = [(.2, 0), (.25, .12), (.275, .33), (.25, .54), (.2, .66)]
            m.lathe([(0, .0)] + prof + [(.17, .66), (.17, .63), (0, .63)], 10, mat='wood', tint=tint, smooth=True, grime=.3)
            for y, r in ((.07, .236), (.2, .265), (.46, .265), (.59, .236)): m.lathe([(r + .012, y - .022), (r + .012, y + .022)], 10, mat='paint', tint='#4a4046')
def crate(m, s=.55, tint='#d2a46c'):
    """Braced cargo crate."""
    m.box((s, s, s), (0, s / 2, 0), mat='wood', tint=tint, bevel=.02, grime=.3)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((.07, s + .03, .07), (sx * s / 2, s / 2, sz * s / 2), mat='wood', tint='#8a6040', bevel=.012)
    for f in range(4):
        with m.at((0, s / 2, 0), (0, f * math.pi / 2, 0)):
            m.box((s * 1.25, .06, .02), (0, 0, s / 2 + .008), (0, 0, .72), mat='wood', tint='#9a7048', bevel=.008)
            for y in (-s / 2 + .04, s / 2 - .04): m.box((s + .02, .06, .03), (0, y, s / 2), mat='wood', tint='#8a6040', bevel=.008)
def coil(m, r=.25, turns=4):
    """Coiled rope lying flat."""
    pts = [(math.cos(a) * (r - a * .004), .03 + a / TAU * .035, math.sin(a) * (r - a * .004)) for a in np.linspace(0, TAU * turns, turns * 9)]
    _rope(m, pts + [(r * 1.5, .03, r * .4)], .032)
def cannonballs(m):
    """A stacked pile of shot."""
    for x, y, z in ((-.13, 0, -.08), (.13, 0, -.08), (0, 0, .15), (0, .19, 0)): m.ball(.13, 8, pos=(x, .13 + y, z), mat='paint', tint='#4b4652')
def net(m, w=1.2, h=.8):
    """Fishing net draped from a short rail, with cork floats."""
    for sx in (-1, 1): m.cyl(.05, .045, h + .1, 7, pos=(sx * w / 2, 0, 0), mat='wood', tint='#8a6040')
    f = lambda u, v: ((u - .5) * w, h * (1 - v) - math.sin(u * math.pi) * .12 * (1 - v * .5) + .03, v * v * .35)
    for i in range(10): _rope(m, [f(i / 9, v) for v in np.linspace(0, 1, 5)], .007, 3, '#c0a878')
    for j in range(7): _rope(m, [f(u, j / 6) for u in np.linspace(0, 1, 8)], .007, 3, '#c0a878')
    for u in (.12, .37, .6, .86): m.ball(.06, 6, pos=f(u, 0), mat='paint', tint='#d8663c')
def anchor(m, s=1.0, tilt=.25):
    """Big rusty anchor leaning in the sand."""
    with m.at((0, 0, 0), (0, 0, tilt), s):
        ir = '#8a5a48'
        m.tube([(0, .1, 0), (0, 1.45, 0)], .075, 8, 'paint', ir); m.tube([(-.34, 1.2, 0), (.34, 1.2, 0)], .055, 8, 'paint', ir)
        m.tube([(math.cos(a) * .13, 1.55 + math.sin(a) * .13, 0) for a in np.linspace(0, TAU, 13)], .032, 6, 'paint', ir)
        arc = [(math.cos(a) * .58, .68 + math.sin(a) * .6, 0) for a in np.linspace(math.pi * 1.14, math.pi * 1.86, 13)]; m.tube(arc, .075, 8, 'paint', ir)
        for p, sg in ((arc[0], -1), (arc[-1], 1)): m.prism([(-.16, -.1), (.16, -.1), (0, .22)], .07, (p[0], p[1] + .06, 0), (0, 0, -sg * .45), mat='paint', tint=ir)
def chest(m, s=1.0, open=1.0):
    """Treasure chest heaped with gold; open=0 closes the lid."""
    rng = random.Random(5); gold = '#ffc93a'
    with m.at(scale=s):
        m.box((.8, .36, .5), (0, .18, 0), mat='wood', tint='#9a5a38', bevel=.03)
        for x in (-.32, 0, .32): m.box((.07, .39, .53), (x, .18, 0), mat='paint', tint='#b08a3a', bevel=.012)
        with m.at((0, .36, -.25), (-1.9 * open, 0, 0)):
            arc = [(math.cos(a) * .25, math.sin(a) * .17) for a in np.linspace(0, math.pi, 9)]
            m.prism(arc, .8, (0, 0, .25), (0, math.pi / 2, 0), mat='wood', tint='#9a5a38', bevel=.015)
            for x in (-.32, 0, .32): m.prism([(a * 1.06, b * 1.08) for a, b in arc], .07, (x, 0, .25), (0, math.pi / 2, 0), mat='paint', tint='#b08a3a', bevel=.008)
        m.box((.13, .14, .04), (0, .27, .26), mat='paint', tint=gold, bevel=.012)
        if open:
            m.blob(.34, 1, .2, 3, (1.05, .38, .62), (0, .37, 0), mat='paint', tint=gold, flat=True, seed=3)
            for i in range(40):
                inside = i < 26; p = (rng.uniform(-.33, .33), .46 + rng.random() * .05 - .02, rng.uniform(-.18, .18)) if inside else (rng.uniform(-.75, .75), .012, rng.uniform(.28, .75))
                m.lathe([(.047, .012), (0, .014)], 6, pos=p, r=(rng.uniform(-.5, .5), 0, rng.uniform(-.5, .5)) if inside else (0, 0, 0), mat='paint', tint=rng.choice(['#ffd24a', '#ffb428', '#ffe680']))
            for p, c in (((-.18, .5, .08), '#e0304a'), ((.2, .5, -.04), '#28b0e0'), ((.04, .52, .12), '#38c060')): m.ball(.05, 5, pos=p, mat='glow', tint=[v * 1.1 for v in col(c)])
            m.light((0, .85, .2), '#ffc050', 7); m.halo((0, .55, .1), '#ffd060', .9, .5)
def lamp(m, color='#ffb050', power=14, hang=(0, 0, 0)):
    """A little ship's lantern, hung from the point `hang`."""
    with m.at(hang):
        m.tube([(0, 0, 0), (0, -.08, 0)], .01, 4, 'paint', '#3a3038')
        m.cyl(.11, .03, .07, 8, pos=(0, -.15, 0), mat='paint', tint='#4a3a34'); m.cyl(.07, .082, .15, 8, pos=(0, -.3, 0), mat='glow', tint=[c * 2.6 for c in col(color)])
        for i in range(4): a = i * TAU / 4 + .4; m.tube([(math.cos(a) * .09, -.31, math.sin(a) * .09), (math.cos(a) * .09, -.14, math.sin(a) * .09)], .009, 3, 'paint', '#4a3a34')
        m.cyl(.1, .1, .03, 8, pos=(0, -.33, 0), mat='paint', tint='#4a3a34')
        m.light((0, -.22, .14), color, power); m.halo((0, -.22, 0), color, .8, .3)
def lantern_post(m, h=1.5, arm=.34, power=16):
    """Timber post with an arm and hanging lantern (arm points +x); origin at the post foot."""
    m.cyl(.085, .065, h, 7, mat='wood', tint='#8a6244'); m.ball(.085, 6, (1, .7, 1), (0, h, 0), mat='wood', tint='#c09868'); _wrap(m, h * .5, .075)
    m.box((arm + .1, .06, .06), (arm / 2, h - .12, 0), mat='wood', tint='#8a6244'); m.tube([(0, h - .45, 0), (arm * .7, h - .14, 0)], .022, 5, 'wood', '#7a5238')
    lamp(m, power=power, hang=(arm, h - .14, 0))
def bunting(m, a=(0, 2, 0), b=(3, 2, 0), drop=.35, bulbs=True):
    """String of flags (and little lights) between two points."""
    pts = _sag(a, b, drop, 14); _rope(m, pts, .012, 3); cols = ['#e8413c', '#ffc53a', '#2fb4c4', '#fff0d8', '#57b85a']
    for i in range(len(pts) - 1):
        p, q = np.array(pts[i]), np.array(pts[i + 1]); c = (p + q) / 2; d = (q - p) * .36
        V = [c - d, c + d, c + (0, -.26, 0)]; n = np.cross(V[1] - V[0], V[2] - V[0]); n /= np.linalg.norm(n)
        m.add(V, [n] * 3, [[0, 1, 2]], 'cloth', cols[i % 5], sway=[0, 0, .12])
        if bulbs and i % 2: m.ball(.035, 6, pos=p + (0, -.04, 0), mat='glow', tint=[3, 1.8, .6]); m.halo(p + (0, -.04, 0), '#ffb860', .3, .2)
def signpost(m, arrows=2):
    """Wooden fingerpost with painted arrows and a little skull."""
    m.cyl(.08, .065, 1.35, 8, mat='wood', tint='#9a7050'); rng = random.Random(3)
    for i in range(arrows):
        sg = 1 if i % 2 == 0 else -1
        m.prism([(-.4, -.11), (.3, -.11), (.48, 0), (.3, .11), (-.4, .11)] if sg > 0 else [(-.48, 0), (-.3, -.11), (.4, -.11), (.4, .11), (-.3, .11)], .06, (sg * .08, 1.12 - i * .29, .06), (0, 0, rng.uniform(-.09, .09)), mat='wood', tint=['#e8c490', '#c8986a'][i % 2])
        for k in range(4): m.box((.08, .035, .01), (sg * .08 - .2 + k * .13, 1.12 - i * .29, .095), mat='paint', tint='#5a2a20', bevel=.002)
    _skull(m, (0, 1.42, 0), .12)
def _skull(m, pos, s):
    with m.at(pos, scale=s):
        bone = '#f4ead0'
        m.ball(.85, 8, (1, .95, .8), (0, .2, 0), mat='paint', tint=bone); m.box((.8, .5, .7), (0, -.5, .1), mat='paint', tint=bone, bevel=.14)
        for x in (-.34, .34): m.ball(.25, 6, (1, 1, .5), (x, .12, .64), mat='paint', tint='#140c10')
        m.ball(.11, 6, (1, 1.3, .6), (0, -.24, .68), mat='paint', tint='#140c10')
        for x in (-.2, 0, .2): m.box((.04, .24, .05), (x, -.6, .46), mat='paint', tint='#40302c', bevel=.004)
def parrot(m, h=.9, body='#e8352c', wing='#1f7fd0'):
    """Parrot perched on a stump of post (h)."""
    m.cyl(.1, .085, h, 7, mat='wood', tint='#8a6040'); _wrap(m, h - .22, .09)
    with m.at((0, h, 0)):
        for x in (-.05, .05): m.tube([(x, 0, .02), (x, .08, 0)], .016, 4, 'paint', '#806858')
        m.ball(.11, 8, (.95, 1.35, 1), (0, .2, 0), mat='paint', tint=body); m.ball(.085, 8, pos=(0, .38, .04), mat='paint', tint=body)
        for x in (-.1, .1): m.ball(.08, 6, (.35, 1.5, .9), (x, .18, -.02), mat='paint', tint=wing); m.ball(.03, 4, (.5, 1, 1), (x * .72, .4, .08), mat='paint', tint='#fff8e8'); m.ball(.012, 4, pos=(x * .86, .4, .095), mat='paint', tint='#100808')
        m.tube([(0, .39, .11), (0, .38, .18), (0, .31, .19)], [.04, .03, .005], 6, 'paint', '#ffc030')
        for x, c in ((-.035, wing), (0, body), (.035, '#ffc030')): m.leaf([(x, .12, -.06), (x * 1.6, -.05, -.17), (x * 2.2, -.24, -.22)], [.05, .05, .015], 'cloth', c, sway=.05)
def gull(m, s=1.0, bank=.15, flap=.25):
    """Seagull gliding (place high in the air)."""
    with m.at(r=(0, 0, bank), scale=s):
        m.ball(.13, 6, (.8, .8, 2.0), mat='paint', tint='#fffaf0'); m.ball(.08, 5, pos=(0, .06, .28), mat='paint', tint='#fffaf0')
        m.tube([(0, .05, .34), (0, .03, .45)], [.025, .004], 5, 'paint', '#ffa820')
        for sg in (-1, 1):
            m.leaf([(sg * .06, .02, .02), (sg * .38, .02 + flap * .5, .04), (sg * .66, .02 + flap * .6, -.03), (sg * .95, .02 + flap * .3, -.14)], [.28, .24, .16, .02], 'cloth', '#fbf6ee', '#4a4a58', fold=0)
        m.prism([(-.1, -.16), (.1, -.16), (0, .08)], .02, (0, 0, -.28), (math.pi / 2, 0, 0), mat='paint', tint='#f0ece4')
def rowboat(m, tint='#c8603c', oars=True, L=1.9, W=.85):
    """Clinker-built dinghy; origin at the waterline."""
    n = 10
    def hull(u, v, inner=0):
        x = (u - .5) * L; w = W / 2 * max(.02, math.sin(math.pi * (.08 + .84 * u))) ** .7 * (1 - inner); a = (v - .5) * math.pi
        return (x, -.14 + inner * .25 + (1 - math.cos(a)) * (.42 - inner * .3) + .1 * (2 * u - 1) ** 2, math.sin(a) * w)
    _sheet(m, lambda u, v: hull(u, v), n, 8, 'wood', tint, uvs=(1.6, 1))
    _sheet(m, lambda u, v: hull(u, v, .13), n, 8, 'wood', '#e0b888', uvs=(1.6, 1))
    for v in (0, 1): m.tube([hull(u, v) for u in np.linspace(0, 1, n)], .035, 4, 'wood', '#f0d0a0')
    for x in (-.35, .25): m.box((.18, .035, W * .78), (x, .2, 0), mat='wood', tint='#d8ac78')
    if oars:
        for sg in (-1, 1): m.tube([(-.5, .22, sg * .1), (.55, .34, sg * .46)], .02, 5, 'wood', '#e8c898'); m.box((.3, .03, .12), (.68, .355, sg * .5), (0, -sg * .33, .11), mat='wood', tint='#e8c898')

# ---- the cannon and the boom -----------------------------------------------------------------------------------------
def cannon(m, smoke=True):
    """Loading cannon. Origin = the loading spot on the deck; muzzle ends at about (+0.65, 0.95, -0.1) facing +x, up 60 degrees."""
    iron = '#565466'; ax = np.array((.5, .866, 0)); muzzle = np.array((.65, .95, -.1)); br = muzzle - ax * .98
    with m.at(br, (0, 0, -math.pi / 6)):                     # barrel along local +y
        m.lathe([(0, -.14), (.06, -.13), (.07, -.09), (.04, -.05), (.17, -.01), (.235, .05), (.23, .2), (.19, .3), (.175, .62), (.15, .86), (.185, .92), (.2, .97), (.17, 1.0), (.105, .99)], 12, mat='paint', tint=iron, smooth=True)
        m.cyl(.105, .105, .004, 14, pos=(0, .985, 0), mat='paint', tint='#08060a')
        for y, r in ((.07, .238), (.28, .2), (.6, .18), (.9, .183)): m.lathe([(r + .016, y - .025), (r + .016, y + .025)], 12, mat='paint', tint='#d8a040')
        m.tube([(-.22, .2, 0), (-.27, .22, 0)], .02, 6, 'paint', iron)
        m.tube([(0, .06, .23), (.02, .1, .3), (-.04, .18, .33)], .012, 4, 'rope', '#e8d0a0'); m.ball(.03, 6, pos=(-.04, .18, .33), mat='glow', tint=[5, 2.4, .5]); m.halo((-.04, .18, .33), '#ffa030', .55, .8); m.light((-.05, .3, .42), '#ff9030', 3)
        if smoke: m.emitter('embers', (-.04, .2, .33), n=8, spread=.05, rise=.7, size=.03)
    if smoke: m.emitter('smoke', muzzle + ax * .12, n=7, spread=.08, size=.35, rise=1.1)
    for sz in (-1, 1):                                       # carriage sits forward of the breech so the ball can roll in
        z = sz * .27 - .1
        m.prism([(-.02, .1), (.66, .1), (.66, .24), (.46, .25), (.42, .42), (.2, .42), (.14, .25), (-.02, .24)], .09, (-.02, 0, z), mat='wood', tint='#c4502e', bevel=.02)
        for x in (.14, .58):
            r = .19 if x < .3 else .15; w = sz * .37 - .1
            m.cyl(r, r, .09, 10, pos=(x, r, w - .045), r=(math.pi / 2, 0, 0), mat='wood', tint='#8a5a3a')
            m.tube([(x + math.cos(a) * r, r + math.sin(a) * r, w) for a in np.linspace(0, TAU, 13)], .026, 4, 'paint', iron)
            m.ball(.04, 7, pos=(x, r, w + sz * .055), mat='paint', tint='#d8a040')
    m.tube([(.33, .34, -.4), (.33, .34, .2)], .045, 8, 'paint', iron)
    # loading chute: a brass-lipped scoop under the breech
    m.prism([(-.17, -.17), (.17, -.17), (.2, .2), (-.2, .2)], .018, (.0, .004, .02), axis='y', mat='paint', tint='#3a2418', bevel=.004)
    for x in (-.19, .19): m.tube([(x * .95, .02, .22), (x, .05, -.05), (x * .8, .14, -.17)], .02, 6, 'paint', '#e0aa40')
    m.tube([(-.155, .14, -.17), (0, .2, -.2), (.155, .14, -.17)], .02, 6, 'paint', '#e0aa40')

def boom(m, mover=None):
    """Swinging ship's spar: matches the 0.26 x 0.26 x 3.0 collision box centred 1.6 along +z."""
    with m.at(r=(math.pi / 2, 0, 0)):                        # local +y now runs along the spar (+z)
        m.lathe([(0, .08), (.11, .1), (.132, .3), (.138, 1.6), (.125, 2.85), (.11, 3.06), (0, 3.1)], 12, mat='wood', tint='#f0b878')
        for y in (.22, 1.62, 2.98): m.lathe([(.135, y - .07), (.158, y - .05), (.158, y + .05), (.135, y + .07)], 12, mat='paint', tint='#4a4450')
        for y in (.7, 2.2): _wrap(m, y, .136, 6, '#fff0c8')
        for y in (1.12, 2.55): m.lathe([(.139, y - .09), (.147, y), (.139, y + .09)], 12, mat='paint', tint='#d8382c')
    m.cyl(.19, .19, .3, 14, pos=(0, -.15, 0), mat='paint', tint='#5a5260'); m.cyl(.07, .07, .42, 8, pos=(0, -.21, 0), mat='paint', tint='#d8a040')
    m.tube([(0, .1, 3.05), (.0, -.12, 3.1), (.0, -.2, 3.02)], .02, 5, 'rope', '#e8d0a0', sway=.05)

def broken_mast(m, h=3.3):
    """Snapped foremast standing in the shallows that carries the boom; origin at the waterline."""
    m.cyl(.2, .16, h, 12, pos=(0, -1.0, 0), mat='wood', tint='#b4845c')
    top = h - 1.0
    for i in range(7):
        a = i * TAU / 7; m.tube([(math.cos(a) * .1, top - .05, math.sin(a) * .1), (math.cos(a) * .15, top + .15 + .3 * ((i * 3) % 7) / 7, math.sin(a) * .15)], [.08, .004], 5, 'wood', '#e0b888')
    for y in (.35, 1.35): m.cyl(.215, .215, .09, 12, pos=(0, y, 0), mat='paint', tint='#4a4450')
    _wrap(m, .76, .19, 7); _wrap(m, -.05, .2, 4, '#80b070')
    m.box((1.5, .09, .09), (0, 1.75, 0), (0, 0, -.12), mat='wood', tint='#a87850')
    _sheet(m, lambda u, v: ((u - .5) * 1.3, 1.72 - .156 * (u - .5) - v * (.75 - .25 * abs(math.sin(u * 7))), .1 + math.sin(u * math.pi) * .18 * v), 10, 6, 'sail', '#ffe8c8', sway=lambda u, v: .18 * v, uvs=(1.2, .8), flip=True)
    _rope(m, _sag((0, top - .2, 0), (1.3, -.1, .5), .15), .016); _rope(m, _sag((0, top - .2, 0), (-1.3, -.1, -.5), .15), .016)
    lamp(m, hang=(-.68, 1.8, .06), power=9)

# ---- the galleon --------------------------------------------------------------------------------------------------------
def _jolly(m, w=1.5, h=.95):
    """Black flag flying towards +x from its origin (top of the hoist), with a skull and crossed bones on both faces."""
    wave = lambda x: math.sin(x / w * 5.2) * .16 * (x / w)
    _sheet(m, lambda u, v: (u * w, -v * h + wave(u * w) * .4 - .06 * u, wave(u * w)), 10, 4, 'cloth', '#17121c', sway=lambda u, v: .12 * u)
    for sg in (-1, 1):
        with m.at((w * .45, -h * .5, wave(w * .45) + sg * .12), (0, 0 if sg > 0 else math.pi, 0)):
            _skull(m, (0, .09, 0), .2)
            for a in (.55, -.55):
                d = np.array((math.cos(a), math.sin(a), 0)) * .36
                m.tube([-d + (0, -.14, 0), d + (0, -.14, 0)], .035, 4, 'paint', '#f4ead0')
                for e in (-d, d): m.ball(.065, 4, pos=e + (0, -.14, 0), mat='paint', tint='#f4ead0')

def _square_sail(m, y, w, h, belly, seed, tint):
    rng = random.Random(seed); rag = [rng.uniform(.72, 1.0) if i % 2 else rng.uniform(.9, 1.0) for i in range(13)]
    f = lambda u, v: ((u - .5) * w * (1 - .1 * (1 - v)), y - v * h * (1 - (1 - rag[int(round(u * 12))]) * v ** 3) + math.sin(u * math.pi) * .22 * v, math.sin(u * math.pi) * math.sin(v * math.pi * .8 + .25) * belly + .12)
    _sheet(m, f, 12, 6, 'sail', tint, sway=lambda u, v: .14 * v * math.sin(u * math.pi), uvs=(w / 2.4, h / 2.4), flip=True)
    m.tube([(-w * .52, y, .08), (w * .52, y, .08)], .07, 5, 'wood', '#8a5c3c')

def galleon(m, L=15.0, beam=4.4, sails=True, flag=True, lights=True, list_=0.0, seed=4, paint='#b8402c'):
    """Moored pirate galleon: origin amidships at the waterline, bow towards +x, broadside facing +z.
    L length, beam width, sails/flag/lights toggles, list_ = wrecked lean in radians, paint = upper strake colour."""
    deck = lambda s: 1.75 + (1.35 * max(0, -s - .42) / .58 * 2.0 if s < -.42 else 0) + (.75 if s > .62 else 0) + .55 * s * s     # s: -1 stern .. 1 bow
    def deck_h(s): return min(deck(s), 3.6)
    half = lambda s: beam / 2 * (max(0, 1 - max(0, s) ** 2.6) ** .6 if s > 0 else 1 - .22 * s * s)
    with m.at(r=(list_, 0, 0)):
        S = np.linspace(-1, 1, 21)
        def side(sg, t0, t1, mat, tint, out=0.0, nv=3):
            # t in 0..1 runs keel -> deck edge
            def f(u, v):
                s = -1 + 2 * u; t = t0 + (t1 - t0) * v; w = half(s) * (.35 + .65 * min(1, t / .55) ** .5) * (1 - .14 * max(0, t - .62) / .38) + out
                x = s * L / 2 + (max(0, s - .7) / .3) ** 2 * t * L * .05
                return (x, -.8 + (deck_h(s) + .8) * t, sg * w)
            _sheet(m, f if sg > 0 else (lambda u, v: f(1 - u, v)), 20, nv, mat, tint, uvs=(L / 1.6, (t1 - t0) * 2.6))
            return f
        for sg in (-1, 1):
            side(sg, 0, .33, 'wood', '#4c3a34', nv=3)                     # tarred bottom
            side(sg, .33, .58, 'wood', '#a8704a'); side(sg, .58, .80, 'wood', paint, nv=2); side(sg, .80, 1.0, 'wood', '#8a5838', nv=2)
            for t, r, c in ((.33, .09, '#70523c'), (.58, .085, '#e8b450'), (.80, .085, '#e8b450'), (1.0, .1, '#d0a070')):
                pts = []
                for s in S[::2]:
                    w = half(s) * (.35 + .65 * min(1, t / .55) ** .5) * (1 - .14 * max(0, t - .62) / .38)
                    pts.append((s * L / 2 + (max(0, s - .7) / .3) ** 2 * t * L * .05, -.8 + (deck_h(s) + .8) * t, sg * (w + .02)))
                m.tube(pts, r, 4, 'wood' if c != '#e8b450' else 'paint', c)
        at = lambda s, t, sg=1: (s * L / 2 + (max(0, s - .7) / .3) ** 2 * t * L * .05, -.8 + (deck_h(s) + .8) * t, sg * half(s) * (.35 + .65 * min(1, t / .55) ** .5) * (1 - .14 * max(0, t - .62) / .38))
        # gun ports with raised lids and muzzles
        for i, s in enumerate((-.36, -.19, -.02, .15, .32, .49)):
            p = at(s, .69)
            m.box((.46, .42, .1), (p[0], p[1], p[2] + .03), mat='paint', tint='#160d10'); m.box((.52, .07, .16), (p[0], p[1] - .24, p[2] + .05), mat='paint', tint='#e8b450')
            m.box((.5, .06, .42), (p[0], p[1] + .32, p[2] + .17), (.55, 0, 0), mat='wood', tint=paint)
            m.tube([(p[0], p[1] - .02, p[2] - .1), (p[0], p[1] - .02, p[2] + .5)], [.12, .095], 6, 'paint', '#55505c')
        for s in np.linspace(-.3, .55, 6): p = at(s, .45); m.cyl(.11, .11, .1, 6, pos=(p[0] + .3, p[1], p[2] - .03), r=(math.pi / 2, 0, 0), mat='paint', tint='#e8b450'); m.cyl(.07, .07, .03, 6, pos=(p[0] + .3, p[1], p[2] + .06), r=(math.pi / 2, 0, 0), mat='glow', tint=[2.2, 1.2, .4])
        # deck and rails
        for i in range(len(S) - 1):
            a, b = S[i], S[i + 1]; ya, yb = deck_h(a) - .12, deck_h(b) - .12; wa, wb = half(a) * .86, half(b) * .86; xa, xb = a * L / 2, b * L / 2
            m.add([(xa, ya, -wa), (xb, yb, -wb), (xb, yb, wb), (xa, ya, wa)], [(0, 1, 0)] * 4, [[0, 1, 2, 3]], 'wood', '#c89868')
        for sg in (-1, 1):
            rail = [np.array(at(s, 1.0, sg)) + (0, .5, 0) for s in S]; m.tube(rail, .065, 4, 'wood', '#d8a870')
            for s in np.linspace(-.98, .96, 28): p = np.array(at(s, 1.0, sg)); m.tube([p, p + (0, .5, 0)], [.052, .04], 3, 'wood', '#a87850', caps=False)
        # sterncastle: flat transom with glowing windows, gallery and lanterns
        sx = -L / 2; top = deck_h(-1); wst = half(-1) * .86
        m.prism([(-wst * .45, -.3), (wst * .45, -.3), (wst * 1.08, 1.3), (wst, top), (wst * .7, top + .35), (-wst * .7, top + .35), (-wst, top), (-wst * 1.08, 1.3)], .22, (sx, 0, 0), (0, math.pi / 2, 0), mat='wood', tint='#8a5438', bevel=.04)
        for row, yy in enumerate((1.55, 2.55)):
            for z in np.linspace(-wst * .68, wst * .68, 5 - row):
                m.box((.08, .58, .42), (sx - .13, yy, z), mat='paint', tint='#e8b450')
                if lights: m.box((.04, .48, .32), (sx - .17, yy, z), mat='glow', tint=[2.6, 1.5, .45]); m.halo((sx - .3, yy, z), '#ffb040', .7, .15)
                m.box((.05, .5, .035), (sx - .19, yy, z), mat='paint', tint='#4a2818', bevel=.004); m.box((.05, .035, .34), (sx - .19, yy, z), mat='paint', tint='#4a2818', bevel=.004)
        for yy in (1.15, 2.08, 3.05): m.box((.34, .11, wst * 2.05), (sx - .1, yy, 0), mat='paint', tint='#e8b450')
        for z in (-wst * .8, wst * .8):
            with m.at((sx - .2, top + .35, z)): m.tube([(0, 0, 0), (-.1, .7, 0)], .04, 5, 'paint', '#4a3a34'); lamp(m, hang=(-.1, 1.02, 0), power=20)
        # side windows of the captain's cabin
        for s in (-.9, -.76, -.62):
            p = at(s, .84)
            m.box((.46, .5, .1), (p[0], p[1], p[2] + .02), mat='paint', tint='#e8b450')
            if lights: m.box((.34, .38, .04), (p[0], p[1], p[2] + .09), mat='glow', tint=[2.6, 1.4, .4]); m.halo((p[0], p[1], p[2] + .2), '#ffb040', .6, .15); m.light((p[0], p[1], p[2] + .7), '#ffa040', 8)
            m.box((.035, .4, .03), (p[0], p[1], p[2] + .12), mat='paint', tint='#4a2818', bevel=.004); m.box((.36, .035, .03), (p[0], p[1], p[2] + .12), mat='paint', tint='#4a2818', bevel=.004)
        # carved figurehead scroll and bowsprit
        bow = np.array(at(1, 1.0)); bow[2] = 0
        m.tube([bow + (-.2, -.5, 0), bow + (.5, -.35, 0), bow + (.85, .05, 0), bow + (.7, .42, 0), bow + (.45, .28, 0), bow + (.55, .14, 0)], [.22, .2, .16, .12, .08, .03], 6, 'paint', '#e8b450')
        sprit = bow + (L * .26, 2.0, 0); m.tube([bow + (-1.0, 0, 0), sprit], [.14, .06], 5, 'wood', '#8a5c3c')
        # masts, yards, sails, rigging
        masts = [(-.55, 7.6, 0), (-.05, 10.6, 1), (.48, 9.0, 2)]
        tops = []
        for s, mh, k in masts:
            x = s * L / 2; y0 = deck_h(s) - .2
            m.tube([(x, y0, 0), (x, y0 + mh * .55, 0), (x, y0 + mh, 0)], [.2, .14, .07], 6, 'wood', '#9a6a44')
            tops.append((x, y0 + mh, 0))
            m.lathe([(.15, 0), (.48, .06), (.52, .3), (.46, .3), (.44, .1), (.14, .1)], 8, pos=(x, y0 + mh * .62, 0), mat='wood', tint='#7a5034')
            if sails:
                _square_sail(m, y0 + mh * .58, L * (.25 if k == 1 else .21), mh * .37, .7, seed + k, '#ffeed0')
                _square_sail(m, y0 + mh * .9, L * (.18 if k == 1 else .15), mh * .25, .5, seed + 10 + k, '#fbe4c0')
            for sg in (-1, 1):
                feet = [np.array(at(s + d, 1.0, sg)) + (0, .45, 0) for d in (-.1, -.05, 0)]; head = np.array((x, y0 + mh * .62, sg * .15))
                for f in feet: m.tube([f, head], .018, 3, 'rope', '#6a5034')
                for t in np.linspace(.14, .86, 5): m.tube([feet[0] + (head - feet[0]) * t, feet[2] + (head - feet[2]) * t], .012, 3, 'rope', '#6a5034', caps=False)
        for a, b in ((tops[0], tops[1]), (tops[1], tops[2]), (tops[2], tuple(sprit)), ((-L / 2, deck_h(-1) + .4, 0), tops[0])): _rope(m, _sag(a, b, .35), .022, 3, '#6a5034')
        if flag:
            x, y, z = tops[1]; m.tube([(x, y, z), (x, y + 1.3, z)], .045, 6, 'wood', '#8a5c3c')
            with m.at((x + .04, y + 1.3, z)): _jolly(m, 1.9, 1.2)
            sx, sy = -L / 2 - .2, deck_h(-1) + .3
            m.tube([(sx, sy, 0), (sx - .5, sy + 1.9, 0)], .05, 6, 'wood', '#8a5c3c')
            with m.at((sx - .5, sy + 1.9, 0), (0, math.pi, 0)): _jolly(m, 1.7, 1.1)
            for x, y, z, c in (tops[0] + ('#d8382c',), tops[2] + ('#d8382c',)):
                m.leaf([(x, y - .05, z), (x + .5, y - .12, z + .06), (x + 1.0, y - .08, z - .05), (x + 1.5, y - .2, z)], [.3, .24, .15, .02], 'cloth', c, fold=0, sway=.2)
        # anchor rope at the bow
        _rope(m, _sag(at(.82, .75), (L * .56, -1.0, half(.82) + 1.2), .2), .05)

# ---- far scenery -----------------------------------------------------------------------------------------------------
def rock_stack(m, h=6.0, r=1.6, seed=2, tint='#c89a86'):
    """Sea stack rising from the water, with a green cap."""
    rng = random.Random(seed); y = -.3
    while y < h:
        k = 1 - .55 * y / h; rr = r * k * rng.uniform(.82, 1.15)
        m.blob(rr, 2 if rr > 1.25 else 1, .28, 2.0, (1, .85, 1), (rng.uniform(-.2, .2) * r, y, rng.uniform(-.2, .2) * r), rng.random() * 6, 'rock', tint, seed=seed * 11 + int(y * 3)); y += rr * .85
    m.blob(r * .55, 1, .4, 2.5, (1.2, .45, 1.2), (0, y - r * .25, 0), mat='rock', tint='#5f8f3c', seed=seed)
def sea_arch(m, span=6.0, h=5.0, seed=6, tint='#c89a86'):
    """Natural rock arch standing in the sea."""
    rng = random.Random(seed)
    for i, a in enumerate(np.linspace(0, math.pi, 13)):
        x, y = -math.cos(a) * span / 2, math.sin(a) ** .7 * h; r = 1.4 - .65 * math.sin(a) + rng.uniform(-.3, .3)
        m.blob(r, 2 if r > 1.2 else 1, .45, 2, (1, 1, 1.1), (x + rng.uniform(-.3, .3), y, rng.uniform(-.3, .3)), rng.random() * 6, 'rock', tint, '#6c9440' if y > h * .75 else None, seed=seed + i)
    for sg in (-1, 1): m.blob(1.8, 1, .35, 2, (1.1, .7, 1), (sg * span / 2, 0, 0), mat='rock', tint=tint, seed=seed + 40 + sg)
def lighthouse(m, h=8.0):
    """Striped lighthouse with a lit lamp room on a rocky base."""
    rock(m, 1.9, 9, moss=True)
    r = lambda t: 1.0 - .38 * t
    for i in range(6):
        a, b = i / 6, (i + 1) / 6; m.lathe([(r(a), .6 + h * a), (r(b), .6 + h * b)], 14, mat='paint', tint='#fff1dc' if i % 2 == 0 else '#d8483a')
    y = .6 + h
    m.cyl(.85, .85, .14, 14, pos=(0, y, 0), mat='wood', tint='#6a4434')
    for i in range(12): a = i * TAU / 12; m.tube([(math.cos(a) * .8, y + .1, math.sin(a) * .8), (math.cos(a) * .8, y + .55, math.sin(a) * .8)], .025, 4, 'paint', '#3a2c34')
    m.tube([(math.cos(a) * .8, y + .55, math.sin(a) * .8) for a in np.linspace(0, TAU, 17)], .035, 4, 'paint', '#3a2c34')
    m.cyl(.48, .48, .75, 10, pos=(0, y + .14, 0), mat='glow', tint=[3.2, 2.3, 1.0])
    for i in range(8): a = i * TAU / 8; m.tube([(math.cos(a) * .5, y + .14, math.sin(a) * .5), (math.cos(a) * .5, y + .9, math.sin(a) * .5)], .03, 4, 'paint', '#3a2c34')
    m.cyl(.72, .04, .7, 12, pos=(0, y + .9, 0), mat='paint', tint='#c83c32'); m.ball(.1, 8, pos=(0, y + 1.66, 0), mat='paint', tint='#e8b450')
    m.halo((0, y + .5, 0), '#ffe0a0', 5.5, .12)
    for t in (.2, .5, .75): m.box((.24, .42, .1), (0, .6 + h * t, r(t) - .02), mat='glow', tint=[2.4, 1.4, .5])
def hut(m, s=1.0, seed=1, wall='#e8c8a0', roof='#b85438'):
    """Cliff-village house with lit windows and a pitched roof."""
    rng = random.Random(seed)
    with m.at(scale=s):
        w, h, d = rng.uniform(1.6, 2.4), rng.uniform(1.2, 1.8), 1.5
        m.box((w, h + .8, d), (0, h / 2 - .4, 0), mat='wood', tint=wall)
        m.prism([(-w / 2 - .2, 0), (w / 2 + .2, 0), (0, rng.uniform(.8, 1.2))], d + .35, (0, h, 0), mat='wood', tint=roof, bevel=.05)
        for x in (-w * .24, w * .24):
            m.box((.36, .46, .06), (x, h * .58, d / 2), mat='paint', tint='#4a2c20'); m.box((.26, .36, .04), (x, h * .58, d / 2 + .04), mat='glow', tint=[2.6, 1.45, .45]); m.halo((x, h * .58, d / 2 + .15), '#ffb048', .7, .2)
        m.box((.22, .5, .22), (w * .25, h + .8, 0), mat='rock', tint='#b09888')
        if seed % 3 == 0: m.emitter('smoke', (w * .25, h + 1.15, 0), n=8, size=.45)
def village(m, seed=3):
    """A huddle of huts stepping up a slope, with palms (origin at the lowest house)."""
    rng = random.Random(seed)
    for i, (x, y, z) in enumerate(((-3.4, 0, .6), (-.6, .1, 1), (2.6, 0, .2), (-2, 1.3, -1.6), (1.2, 1.5, -1.8), (-.2, 2.9, -4), (4, 1, -2.4))):
        with m.at((x, y, z), (0, rng.uniform(-.35, .35), 0)):
            hut(m, 1.0, seed + i, rng.choice(['#f0d0a8', '#e0a878', '#c8d0c0', '#f4e0b8']), rng.choice(['#b84c34', '#8a4a58', '#3e7488']))
            m.blob(1.6, 1, .35, 2, (1.2, .7, 1), (0, -1.0, -.2), mat='rock', tint='#a8826c', flat=True, seed=i + 60)
    for i in range(4):
        with m.at((rng.uniform(-5, 5), rng.uniform(0, 1.5), rng.uniform(-3, 2))): palm(m, rng.uniform(3, 4.5), 1.0, seed + i * 5, low=True)
def far_island(m, r=6.0, seed=1, palms=4):
    """Low green island on the horizon."""
    rng = random.Random(seed)
    m.blob(r, 2, .3, 1.4, (1, .26, .6), (0, 0, 0), 0, 'sand', '#e8c088', '#3f7a40', seed=seed)
    m.blob(r * .55, 1, .45, 1.8, (1, .55, .7), (rng.uniform(-.3, .3) * r, r * .08, 0), 0, 'rock', '#4a7a44', '#2f6438', seed=seed + 1)
    for i in range(palms):
        with m.at((rng.uniform(-.7, .7) * r, r * .2, rng.uniform(-.2, .2) * r), (0, rng.random() * 6, 0)): palm(m, rng.uniform(2.6, 3.8), 1.1, seed + i, low=True)
def far_ship(m, s=1.0):
    """Distant sailing ship silhouette."""
    with m.at(scale=s):
        m.prism([(-2.6, 1.3), (-2.1, -.2), (1.9, -.2), (2.9, 1.0), (1, .7), (-1.4, .75)], .9, mat='wood', tint='#5a3c38', bevel=.1)
        for x, h in ((-1.2, 3.4), (.3, 4.4), (1.5, 3.2)):
            m.tube([(x, .6, 0), (x, h, 0)], .07, 5, 'wood', '#4a3030')
            for y0, hh, w in ((.45, .38, 1.4), (.86, .16, 1.0)):
                _sheet(m, lambda u, v: (x + (u - .5) * w, h * (y0 + .12) - v * h * hh * .9 + .1, math.sin(u * math.pi) * .25), 4, 3, 'sail', '#f8dcc0')

PROPS = {f.__name__: f for f in (palm, palm_clump, bush, tuft, rock, starfish, shell, barrel, crate, coil, cannonballs, net, anchor, chest, lamp, lantern_post, bunting, signpost, parrot, gull, rowboat,
                                 cannon, boom, broken_mast, galleon, rock_stack, sea_arch, lighthouse, hut, village, far_island, far_ship)}

# ---- what every hole gets automatically -------------------------------------------------------------------------------
def _pilings(m, ctx, rng):
    """Stilts, braces and rope posts wherever the course stands over water (or soft shore)."""
    gaps = [shapely.geometry.Polygon(g).buffer(.35) for g in ctx.hole.get('gaps') or []]
    for poly in getattr(ctx.foot, 'geoms', [ctx.foot]):
        ring = poly.exterior.simplify(.02); n = max(3, int(ring.length / 1.35)); run = []
        for i in range(n):
            s = i / n * ring.length; p = np.array(ring.interpolate(s).coords[0]); q = np.array(ring.interpolate(s + .05).coords[0]); t = (q - p) / max(1e-6, np.linalg.norm(q - p))
            o = np.array((t[1], -t[0]))
            if ctx.dist([p + o * .2])[0] < .05: o = -o
            c = p + o * .05; g = float(ctx.ground([c])[0]); gap = any(a.contains(shapely.Point(p)) for a in gaps)
            if g > SEA + .42: run.append(None); continue
            x, z = c; y0 = min(g, -1.0) - .5; top = -.08 if gap else .36 + .1 * rng.random()
            tx, tz = rng.uniform(-.03, .03), rng.uniform(-.03, .03)
            m.tube([(x + tx, y0, z + tz), (x, SEA, z), (x, top, z)], [.13, .115, .095], 6, 'wood', '#62483a', caps=gap)
            m.cyl(.127, .124, .32, 5, pos=(x, SEA - .2, z), cap=False, mat='wood', tint='#3c5c40')          # wet, weedy foot
            for k in range(1):                                                                             # barnacle
                a = rng.random() * TAU; d = np.array((math.cos(a), 0, math.sin(a))); q = np.array((x, SEA + .14 + rng.random() * .08, z)) + d * .125; side = np.array((-d[2], 0, d[0])) * .032
                m.add([q - side, q - (0, .03, 0), q + side, q + (0, .03, 0)], [d] * 4, [[0, 1, 2, 3]], 'paint', '#e8dcc4')
            if not gap:
                m.lathe([(.095, -.015), (.107, .02), (0, .058)], 6, (x, top, z), mat='wood', tint='#e8c498')
                if i % 2 == 0:
                    with m.at((x, 0, z)): m.lathe([(.1, .12), (.126, .16), (.126, .21), (.1, .25)], 5, mat='rope', tint='#e6cda0')
            run.append((c - o * .06, gap))
        for i in range(n):
            a, b = run[i] if i < len(run) else None, run[(i + 1) % len(run)] if run else None
            if a is None or b is None or np.linalg.norm(a[0] - b[0]) > 2.2: continue
            (pa, ga), (pb, gb) = a, b
            d = (-.12, -.62) if i % 2 else (-.62, -.12)
            m.tube([(pa[0], d[0], pa[1]), (pb[0], d[1], pb[1])], .045, 3, 'wood', '#7a5438', caps=False)
            m.tube([(pa[0], -.3, pa[1]), (pb[0], -.3, pb[1])], .058, 4, 'wood', '#8a6244', caps=False)
            if not (ga or gb): _rope(m, _sag((pa[0], .24, pa[1]), (pb[0], .24, pb[1]), .16, 5), .028, 3, caps=False)
    for g in ctx.hole.get('gaps') or []:                     # the open bridge gets an arched timber underframe
        x0, x1 = min(p[0] for p in g), max(p[0] for p in g)
        br = [s for s in ctx.hole['surfaces'] if s['mat'] == 'wood']
        if not br: continue
        z0, z1 = min(p[1] for p in br[0]['poly']), max(p[1] for p in br[0]['poly'])
        for z in (z0 + .12, z1 - .12):
            m.tube([(x0 + (x1 - x0) * t, -.85 + .72 * math.sin(math.pi * t), z) for t in np.linspace(0, 1, 11)], .075, 7, 'wood', '#9a6c48')

def dress(m, ctx):
    rng = random.Random(77); _pilings(m, ctx, rng)
    x0, z0, x1, z1 = ctx.foot.bounds
    # scatter on land: tufts, pebbles, shells, starfish, plants, palms further out
    taken = []
    def spots(count, lo, hi, dmin, area=FINE, gap=.3):
        got = 0
        for _ in range(count * 30):
            x, z = rng.uniform(area[0], area[2]), rng.uniform(area[1], area[3])
            g = float(ctx.ground([(x, z)])[0])
            if not (lo < g < hi) or ctx.dist([(x, z)])[0] < dmin or any((x - a) ** 2 + (z - b) ** 2 < gap ** 2 for a, b in taken): continue
            yield x, g, z
            got += 1
            if got >= count: return
    for p in spots(78, -.55, 2.0, .35):
        with m.at(p, (0, rng.random() * 6, 0)): tuft(m, rng.uniform(.16, .32), rng.choice(['#f0e890', '#c8e070', '#ffd878']))
    for p in spots(56, -.72, .6, .25):
        m.blob(rng.uniform(.04, .11), 0, .3, 2, (1, .6, 1), p, rng.random() * 6, 'rock', rng.choice(['#e8d0b8', '#b89888']))
    for p in spots(14, -.7, -.15, .5):
        with m.at((p[0], p[1] + .01, p[2]), (0, rng.random() * 6, 0)):
            starfish(m, rng.uniform(.13, .22), rng.choice(['#ff6a3a', '#ff9a40', '#e8487a'])) if rng.random() < .5 else shell(m, rng.uniform(.1, .16))
    # plants and boulders, kept off the home beach centre so the tee view stays open
    for p in spots(24, -.5, 3.0, 1.1, gap=1.2):
        if -2.5 < p[0] < 2.5 and p[2] > 0: continue
        taken.append((p[0], p[2]))
        with m.at(p, (0, rng.random() * 6, 0)): bush(m, rng.uniform(.3, .55), rng.randrange(999), rng.choice([None, None, '#ff4a6a', '#fff0f4', '#ff9030']), 6 if p[2] > -16 else 4)
    for p in spots(9, -.9, .2, 1.8, gap=2.0):
        taken.append((p[0], p[2]))
        with m.at((p[0], p[1] - .05, p[2])): rock(m, rng.uniform(.3, .6), rng.randrange(999))
    # palms on the hills and coasts
    for p in spots(30, -.3, 6.0, 4.5, (-48, -58, 56, 14), gap=2.8):
        if abs(p[0]) < 9 and p[2] > -28: continue
        taken.append((p[0], p[2]))
        with m.at(p, (0, rng.random() * 6, 0)): palm(m, rng.uniform(3, 5), rng.uniform(.5, 1.4), rng.randrange(999), low=True)
    # jungle canopy on the high ground
    for p in spots(62, .55, 8.0, 5, (-55, -62, 60, 14), gap=1.8):
        taken.append((p[0], p[2])); r = rng.uniform(.9, 2.0)
        m.blob(r, 2 if ctx.dist([(p[0], p[2])])[0] < 10 else 1, .42, 2.6, (1, .8, 1), (p[0], p[1] + r * .3, p[2]), rng.random() * 6, 'leaf', rng.choice(['#88b860', '#a8c860', '#689860']), rng.choice(['#e0d870', '#b0d870']))
