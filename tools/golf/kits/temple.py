"""Lost Temple kit: overgrown jungle ruins in golden-green morning light (front nine).
Honey sandstone, jade leaves, turquoise water, a few hot accents (red banners and flowers, gold inlay, fire)."""
import math, random
import numpy as np
from kitlib import *

WATER = -0.5          # pool level; land sits at about -0.16 and dips below this where a pool or waterfall is
HONEY, HONEY2, SHADE = '#f0d29a', '#d9b77e', '#a98c62'
JADE, GOLD, RED = '#4fae86', '#ffc94a', '#d8362c'
GREENS = ('#8fd060', '#5cb04a', '#b4dc58', '#48a860', '#7cc048')

# ---- textures -----------------------------------------------------------------------------------------------------------
def t_felt(n):
    f = tnoise(n, 128, 1, 2) * .55 + tnoise(n, 14, 2, 4) * .45
    return ramp(f, (.15, '#4a8a24'), (.5, '#68ac2e'), (.85, '#8cc83e'))
def _mossy(n, img, seed, amount=.56):
    """Paint patches of moss into a stone image."""
    k = np.clip((tnoise(n, 6, seed, 5) - amount) * 9, 0, 1)[..., None]
    moss = ramp(tnoise(n, 70, seed + 1, 3), (.2, '#4c6a22'), (.8, '#9ab844'))
    return img * (1 - k) + moss * k
def t_blocks(n):
    e, i = bricks(n, 4, 3, .09, .5, 4, .35); g = tnoise(n, 40, 5, 4)
    img = ramp(g * .6 + i * .4, (.15, '#b59468'), (.5, '#d8b985'), (.85, '#f4ddaa')) * (.45 + .55 * e)[..., None]
    return _mossy(n, img, 21, .57)
def t_flag(n):
    """Carved flagstones: square slabs, each with an incised frame."""
    e, i = bricks(n, 3, 3, .07, 0, 6); g = tnoise(n, 30, 7, 4); y, x = np.mgrid[0:n, 0:n] / n
    r = np.maximum(np.abs((x * 3) % 1 - .5), np.abs((y * 3) % 1 - .5))
    carve = 1 - .28 * ((np.abs(r - .32) < .022) | (np.abs(r - .11) < .02))
    img = ramp(g * .65 + i * .35, (.15, '#a8916c'), (.5, '#c9b189'), (.85, '#e6d2a8')) * ((.5 + .5 * e) * carve)[..., None]
    return _mossy(n, img, 31, .62)
def t_rock(n):
    q = tnoise(n, 7, 8, 6); s = tnoise(n, 90, 9, 3)
    return ramp(q * .7 + s * .3, (.2, '#8f7a5e'), (.5, '#c4ae88'), (.8, '#ecdcb6'))
def t_soil(n):
    a = tnoise(n, 9, 10, 5); b = tnoise(n, 80, 11, 3)
    return ramp(a * .55 + b * .45, (.2, '#55703a'), (.5, '#7fa04c'), (.8, '#aac464'))
def t_bark(n):
    g = tnoise(n, (40, 5), 13, 4); h = tnoise(n, 24, 14, 3)
    return ramp(g * .7 + h * .3, (.2, '#4c3c28'), (.55, '#8a7450'), (.85, '#b8a878'))
def t_leaf(n):
    y, x = np.mgrid[0:n, 0:n] / n; vein = np.abs(((x * 10 + np.abs(y - .5) * 8) % 1) - .5) * 2; q = tnoise(n, 10, 15, 4)
    return ramp(q * .7 + vein * .3, (.1, '#6a9a44'), (.5, '#9cc85c'), (.9, '#d6ee94'))
TEXTURES = {'felt': t_felt, 'blocks': t_blocks, 'flag': t_flag, 'rock': t_rock, 'soil': t_soil, 'bark': t_bark, 'leaf': t_leaf}

MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'flag': dict(tex='flag', clear=True), 'blocks': dict(tex='blocks'), 'rock': dict(tex='rock'),
    'soil': dict(tex='soil'), 'bark': dict(tex='bark'), 'leaf': dict(tex='leaf', double=True), 'paint': dict(double=True),
    'glow': dict(glow=True, double=True), 'falls': dict(glow=True, double=True), 'shaft': dict(glow=True, alpha=.06, double=True),
    'lit': dict(tex='rock', glow=True),          # hand-shaded stone for movers that rest inside the floor (they would bake black)
}

def style(ctx):
    return dict(
        surfaces={'felt': dict(mat='felt', tile=1.1, tint='#9cc4c8'), 'stone': dict(mat='flag', tile=1.6, tint='#f0dcb4')},
        wall=dict(mat='blocks', tile=1.0, tint='#f6dcae', cap=dict(mat='rock', tile=1.0, tint='#ffedc4')),
        base=dict(floor=-0.3, look=dict(mat='blocks', tile=1.1, tint='#c4a878')))

def world(ctx):
    """Morning: warm gold key over the player's shoulder, green-gold fill, blue-jade haze far away."""
    return dict(
        suns=[dict(dir=[0.42, -0.62, -0.66], color='#ffdc9c', power=3.4, soft=1.5),
              dict(dir=[-0.7, -0.45, 0.25], color='#c8f0a0', power=0.9, soft=5),
              dict(dir=[0.1, -0.4, 0.9], color='#ffe8a0', power=0.8, soft=3)],
        ambient=dict(top='#8cc8e8', horizon='#d4e8a4', ground='#46562c', power=0.85),
        sky=dict(top='#3c98cc', mid='#9ed8cc', low='#fbeeb4', glow='#ffe49a', glowPower=.8, stars=0, clouds=.55, cloudColor='#fff6da',
                 sun=dict(dir=[0.55, 0.42, -0.72], size=.035, color='#fff0b8', power=1.4)),
        water=dict(y=WATER, deep='#08605e', shallow='#2fd0bc', foam='#eafff0', foamPower=.6),
        fog=dict(color='#aed4b4', near=26, far=105),
        live=dict(exposure=1.08, wind=.6, dust=dict(n=30, color='#fff0b0', y=[.3, 2.4])),
        map=[-21, -36, 17, 6])

# ---- the land -----------------------------------------------------------------------------------------------------------
def _pools(ctx):
    """(x, z, rx, rz) of every water basin: one per `pool` in the decor, and one at the foot of every `falls`."""
    out = []
    for d in ctx.hole.get('decor') or []:
        x, z = d['at'][0], d['at'][-1]
        if d['k'] == 'pool': out.append((x, z, d.get('rx', 3), d.get('rz', 3)))
        if d['k'] == 'falls': out.append((x, z + 4.5 * d.get('s', 1), 6.5, 6))
    return out
def terrain_height(ctx, p):
    p = np.asarray(p, float); d = ctx.dist(p)
    h = -0.17 + .16 * (fbm(p * .5, 3, 5) - .5) * np.clip(d, 0, 1)
    k = np.clip((d - 7) / 14, 0, 1); h = h + k * k * 3.0 * fbm(p * .1, 3, 11)              # the jungle floor rises far out
    for cx, cz, rx, rz in _pools(ctx):
        q = np.hypot((p[:, 0] - cx) / rx, (p[:, 1] - cz) / rz) + (fbm(p * .45, 3, 41) - .5) * .5
        s = np.clip((1.25 - q) / .5, 0, 1); s = s * s * (3 - 2 * s)
        h = h * (1 - s) + (-1.5) * s
    return np.where(d < .8, np.maximum(h, -.22), h)

def _land_tint(v, n):
    p = v[:, [0, 2]]; t = np.tile(col('#b0c89c'), (len(v), 1)) * (.45 + 1.1 * fbm(p * .4, 3, 23))[:, None]
    def blend(k, c): nonlocal t; k = np.clip(k, 0, 1)[:, None]; t = t * (1 - k) + np.array(col(c)) * k
    blend((fbm(p * .55, 3, 31) - .54) * 6, '#e8c890')                    # bare honey earth and old paving dust
    blend((fbm(p * .3, 3, 47) - .55) * 6, '#3c8448')                     # deep fern shade
    blend((WATER + .2 - v[:, 1]) / .2, '#b09a68')                        # wet bank
    blend((WATER - .15 - v[:, 1]) / .5, '#2f6a5c')                       # pool bed
    return t

FINE = (-16, -28, 15, 4)
def terrain(ground, static, ctx):
    # the worn groove is a shade darker and the stair ramp gets painted treads
    for i, s in enumerate(ctx.hole['surfaces']):
        if i >= len(ground.c): break
        if s['id'] == 'groove': ground.c[i] = ground.c[i] * np.array([.5, .48, .46])
        if s['id'] == 'steps': ground.c[i] = ground.c[i] * np.where((np.floor(-ground.v[i][:, 2] / .4) % 2)[:, None] > 0, .68, 1.05)
    x0, z0, x1, z1 = FINE
    edge = lambda c, r: np.max([ctx.ground(c + np.array(o) * r) for o in ((0, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))], 0)     # highest corner: keep a square until all of it is under water
    ground.grid(x0, z0, x1, z1, .5, ctx.ground, 'soil', tint_fn=_land_tint, tile=2.2, keep=lambda c: edge(c, .25) > WATER - .3)
    inner = lambda c: (c[:, 0] > x0 + 1.5) & (c[:, 0] < x1 - 1.5) & (c[:, 1] > z0 + 1.5) & (c[:, 1] < z1 - 1.5)
    sunk = lambda p: ctx.ground(p) - .3 * ((p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > z0) & (p[:, 1] < z1))
    static.grid(-45, -60, 45, 16, 1.9, sunk, 'soil', tint_fn=_land_tint, tile=3.0, keep=lambda c: ~inner(c) & (edge(c, .95) > WATER - .2))

# ---- helpers ------------------------------------------------------------------------------------------------------------
def _stone(m, size, pos, tint=HONEY, mat='blocks', r=(0, 0, 0), bevel=.05, **k):
    m.box(size, pos, r, mat, tint, bevel=bevel, tile=k.pop('tile', 1.4), vary=k.pop('vary', .1), **k)
def _course(m, x0, x1, y, h, z, d, rng, w=1.5, tint=HONEY, axis='x'):
    """A row of separate blocks, front face at z (axis 'x') or at x=z running along z (axis 'z')."""
    n = max(1, int(round((x1 - x0) / w))); step = (x1 - x0) / n
    for i in range(n):
        c = x0 + step * (i + .5); j = rng.uniform(-.04, .04)
        t = mix(tint, rng.choice([HONEY2, '#ffe2ac', '#c8b080', '#b8b878']), rng.random() * .7)
        if axis == 'x': _stone(m, (step - .03, h, d), (c, y + h / 2, z - d / 2 + j), t, bevel=.07)
        else: _stone(m, (d, h, step - .03), (z + j, y + h / 2, c), t, bevel=.07)
def _moss(m, pos, r=.2, seed=0):
    m.blob(r, 1, .55, 2.6, (1.3, .32, 1.3), pos, seed * 1.3, 'soil', ('#4c8c2c', '#3c7c30', '#68982c')[seed % 3], seed=seed + 3)
def _flame(m, y, s=1.0, power=30):
    for dx, dz, hh, c in ((0, 0, .55, [1.7, .55, .06]), (.09, .05, .34, [2.0, 1.1, .12]), (-.09, -.03, .3, [1.4, .25, .02])):
        m.lathe([(0, 0), (.11 * s, .09 * s), (.06 * s, hh * .55 * s), (0, hh * s)], 6, pos=(dx * s, y, dz * s), mat='glow', tint=c)
    m.light((0, y + .4 * s, .1), '#ff9a30', power * s); m.halo((0, y + .25 * s, 0), '#ff9428', 1.3 * s, .4)
    m.emitter('embers', (0, y + .3 * s, 0), n=10, spread=.25 * s)
def _big_leaf(m, a, length, width, lift, tint, sway=.1, droop=.75):
    """One broad leaf from the origin, heading at angle a."""
    d = np.array((math.cos(a), 0, math.sin(a)))
    pts = [d * length * t + np.array((0, length * (lift * t - lift * droop * t * t), 0)) for t in (0, .22, .5, .78, 1)]
    m.leaf(pts, [.05, width * .8, width, width * .7, .02], 'leaf', tint, fold=.16, sway=sway)

# ---- plants -------------------------------------------------------------------------------------------------------------
def bigleaf(m, r=.8, seed=1):
    """Clump of huge heart-shaped jungle leaves on stalks."""
    rng = random.Random(seed)
    for i in range(6):
        a = i * 2.4 + rng.random(); d = np.array((math.cos(a), 0, math.sin(a))); h = r * rng.uniform(.6, 1.35)
        top = d * r * rng.uniform(.25, .5) + (0, h, 0)
        m.tube([(0, 0, 0), top * np.array((.4, .7, .4)), top], [.03, .022, .015], 3, 'leaf', '#88a850', caps=False, sway=.04)
        with m.at(top, (0, -a + rng.uniform(-.4, .4), rng.uniform(-.55, -.15))):
            L = r * rng.uniform(.8, 1.15)
            m.leaf([(-.08 * L, 0, 0), (L * .18, .04 * L, 0), (L * .5, .05 * L, 0), (L * .8, -.04 * L, 0), (L, -.14 * L, 0)], [L * .34, L * .72, L * .64, L * .38, .02], 'leaf', rng.choice(GREENS), fold=.14, sway=.1)
def fern(m, r=.6, seed=1, tint=None):
    """Arching fern rosette."""
    rng = random.Random(seed); c = tint or rng.choice(GREENS)
    for i in range(6): _big_leaf(m, i * TAU / 6 + rng.random() * .5, r * rng.uniform(.8, 1.2), r * .26, rng.uniform(1.0, 2.0), c)
def flowers(m, r=.4, seed=1, color='#ff8a1e'):
    """A few broad leaves with hot-coloured blooms."""
    rng = random.Random(seed)
    for i in range(4): _big_leaf(m, i * 1.6 + rng.random(), r * 1.1, r * .4, .9, rng.choice(GREENS))
    for k in range(3):
        p = np.array((rng.uniform(-r, r) * .7, r * rng.uniform(.55, 1.0), rng.uniform(-r, r) * .7))
        pts = [(math.sin(j * TAU / 10) * (.12 if j % 2 == 0 else .055), math.cos(j * TAU / 10) * (.12 if j % 2 == 0 else .055)) for j in range(10)]
        with m.at(p, (rng.uniform(.3, .7), 0, rng.uniform(-.3, .3))): m.prism(pts, .02, mat='paint', tint=color, bevel=0)
        m.cyl(.035, 0, .04, 4, cap=False, pos=p, r=(math.pi / 2, 0, 0), mat='glow', tint=[1.6, 1.1, .2])
def palm(m, h=3.6, lean=.9, seed=1):
    """Jungle palm with a curved trunk."""
    rng = random.Random(seed)
    pts = [(lean * t * t, h * t - .2, 0) for t in np.linspace(0, 1, 6)]
    m.tube(pts, [.2 - .1 * t for t in np.linspace(0, 1, 6)], 6, 'bark', '#d8c090', tile=.7, caps=False)
    with m.at(pts[-1]):
        for k in range(7): _big_leaf(m, k * TAU / 7 + rng.random() * .4, h * rng.uniform(.42, .55), h * .15, rng.uniform(.55, 1.25), rng.choice(GREENS), sway=.22, droop=1.05)
        for k in range(0): m.ball(.11, 6, pos=(math.cos(k * 2) * .14, -.14, math.sin(k * 2) * .14), mat='paint', tint='#d88a2a')
def big_tree(m, h=6.5, seed=1, vine=True, crown=2.2):
    """Buttress-rooted rainforest giant with a broad crown and hanging vines."""
    rng = random.Random(seed)
    m.lathe([(.62, -.3), (.42, .7), (.32, 2.0), (.27, h * .65), (.2, h)], 8, mat='bark', tint='#c8b080', wobble=.1)
    for i in range(5):
        a = i * TAU / 5 + rng.random() * .5
        with m.at((0, -.2, 0), (0, a, 0)): m.prism([(.2, 0), (1.5, 0), (.75, .35), (.36, 1.1), (.2, 1.8)], .13, mat='bark', tint='#b8a070', bevel=.02)
    heads = [(0, h + .3, 0, 1.0), (1.3, h - .3, .4, .75), (-1.4, h - .1, -.2, .8), (.2, h - .5, 1.2, .65), (-.3, h + 1.0, -.5, .7)]
    for i, (x, y, z, k) in enumerate(heads[:4]):
        r = crown * k * .66
        m.tube([(0, h * .7, 0), (x * .7, y - .5, z * .7)], [.13, .06], 5, 'bark', '#b8a070', caps=False)
        m.blob(r, 1, .4, 1.9, (1.25, .62, 1.25), (x, y, z), rng.random() * 6, 'soil', rng.choice(['#3c8040', '#549838', '#2c6c48']), '#b0d850', seed=seed * 7 + i, sway=.04, tile=1.4)
        for j in range(3):
            a = j * TAU / 3 + i
            with m.at((x + math.cos(a) * r * 1.05, y - .1, z + math.sin(a) * r * 1.05)): _big_leaf(m, a, r * 1.05, r * .55, .25, rng.choice(GREENS), sway=.15, droop=2.2)
    if vine:
        for j in range(3):
            a = j * 2.3 + rng.random(); r = crown * rng.uniform(.6, 1.1)
            vines(m, (math.cos(a) * r, h - .4, math.sin(a) * r), rng.uniform(1.6, 3.4), seed + j)
def vines(m, at=(0, 2, 0), length=1.4, seed=1):
    """One hanging vine with leaves, from the point `at` downwards."""
    rng = random.Random(seed); x, y, z = at
    pts = [(x + math.sin(t * 4 + seed) * .09, y - length * t, z + math.cos(t * 3 + seed) * .07) for t in np.linspace(0, 1, 5)]
    sw = np.linspace(0, .35, 5)
    m.tube(pts, .018, 3, 'leaf', '#6a9038', caps=False, sway=sw.repeat(4))
    for i in range(1, 6):
        t = i / 5.5; j = int(t * 4); p = np.array(pts[j]) + (np.array(pts[j + 1]) - pts[j]) * (t * 4 - j); a = i * 2.3 + rng.random()
        d = np.array((math.cos(a), -.35, math.sin(a)))
        m.leaf([p, p + d * .12, p + d * .25], [.02, .15, .01], 'leaf', rng.choice(GREENS), fold=.15, sway=.35 * t)

# ---- ruins --------------------------------------------------------------------------------------------------------------
def column(m, h=2.4, seed=1, broken=True, vine=True):
    """Carved column on a plinth, snapped off at the top, with a creeper."""
    rng = random.Random(seed)
    _stone(m, (.85, .35, .85), (0, .1, 0))
    y = .27
    while y < h:
        s = min(.95, h - y + .15)
        m.lathe([(.3, 0), (.32, .06), (.3, .1), (.3, s - .06), (.32, s)], 8, pos=(rng.uniform(-.025, .025), y, rng.uniform(-.025, .025)), r=(0, rng.random() * 6, 0), mat='rock', tint=mix(HONEY, HONEY2, rng.random()))
        y += s
    if broken:
        m.blob(.3, 1, .45, 2.4, (1, .55, 1), (0, y, 0), seed, 'rock', HONEY2, flat=True, seed=seed)
    else:
        _stone(m, (.8, .24, .8), (0, y + .12, 0), '#ffe2ac')
    m.lathe([(.335, .5), (.335, .62)], 10, mat='paint', tint=JADE)
    if vine:
        pts = [(math.cos(t * 6 + seed) * .35, .15 + t * (h - .2), math.sin(t * 6 + seed) * .35) for t in np.linspace(0, 1, 8)]
        m.tube(pts, .025, 3, 'leaf', '#6a9038', caps=False)
        for i, p in enumerate(pts[1::1]):
            a = i * 7 / 11 + seed
            m.leaf([p, np.array(p) + (math.cos(a) * .14, -.02, math.sin(a) * .14), np.array(p) + (math.cos(a) * .27, -.12, math.sin(a) * .27)], [.02, .17, .01], 'leaf', GREENS[i % 5], fold=.15)
def fallen(m, n=4, seed=1, r=.8):
    """Tumbled temple blocks, mossy, one with a gold glyph."""
    rng = random.Random(seed)
    for i in range(n):
        a = i * 2.4 + rng.random(); d = r * (i / n) ; s = rng.uniform(.4, .65)
        p = (math.cos(a) * d, s * .22 + (0 if i else .05), math.sin(a) * d)
        rot_ = (rng.uniform(-.25, .25), rng.random() * 6, rng.uniform(-.25, .25))
        with m.at(p, rot_):
            _stone(m, (s * 1.25, s * .75, s), (0, 0, 0), rng.choice([HONEY, HONEY2, '#c8b488']), bevel=.07)
            if i == 1: m.tube([(math.cos(t) * s * .22, math.sin(t) * s * .22, s * .52) for t in np.linspace(0, TAU, 9)], .025, 3, 'paint', GOLD, caps=False)
        _moss(m, (p[0], p[1] + s * .36, p[2]), s * .34, seed + i)
def arch(m, w=2.6, h=2.8, seed=1):
    """Ruined stone gateway with a heavy carved lintel and vines."""
    rng = random.Random(seed)
    for sx in (-1, 1):
        y = -.1
        while y < h - .1:
            _stone(m, (.7 + rng.uniform(-.05, .05), .5, .7), (sx * w / 2 + rng.uniform(-.04, .04), y + .25, 0), mix(HONEY, HONEY2, rng.random())); y += .52
    _stone(m, (w + 1.1, .5, .82), (0, h + .25, 0), HONEY)
    _stone(m, (w * .7, .34, .7), (-.15, h + .66, 0), '#ffe2ac', r=(0, 0, .03))
    for x in np.linspace(-w / 2, w / 2, 5):
        m.tube([(x + math.cos(t) * .14, h + .25 + math.sin(t) * .14, .43) for t in np.linspace(0, TAU, 7)], .028, 3, 'paint', GOLD if int(x * 10) == 0 else JADE, caps=False)
    for i, x in enumerate((-w * .42, -w * .28, w * .15, w * .36)): vines(m, (x, h + .1, .36), rng.uniform(.6, 1.5), seed + i)
    for i in range(4): _moss(m, (rng.uniform(-w / 2, w / 2), h + .82, 0), .3, seed + i)
def ruin_wall(m, w=3.0, seed=1):
    """Low broken wall of big blocks."""
    rng = random.Random(seed)
    for row, frac in enumerate((1.0, .75, .4)):
        x = -w / 2 + row * .25
        while x < -w / 2 + w * frac:
            s = rng.uniform(.6, .9); _stone(m, (s - .04, .4, .55), (x + s / 2, row * .41 + .18, rng.uniform(-.04, .04)), mix(HONEY, '#b8ae80', rng.random())); x += s
        _moss(m, (x - .4, row * .41 + .42, 0), .26, seed + row)
    for i in range(3): vines(m, (rng.uniform(-w / 2, 0), .8, .3), .6, seed + i)
def guardian(m, h=1.9, seed=1):
    """Seated jade-eyed jaguar guardian on a carved plinth, facing +z."""
    s = h / 1.9
    with m.at(scale=s):
        _stone(m, (.95, .18, 1.1), (0, .05, 0), HONEY2); _stone(m, (.8, .34, .95), (0, .3, 0))
        m.tube([(math.cos(t) * .11, .3 + math.sin(t) * .11, .49) for t in np.linspace(0, TAU, 9)], .024, 3, 'paint', GOLD, caps=False)
        t = '#e6c890'
        m.blob(.34, 2, .06, 2, (1, .95, 1.15), (0, .74, -.16), 0, 'rock', t, seed=seed)                       # haunches
        m.tube([(0, .72, -.1), (0, 1.05, .08), (0, 1.3, .12)], [.3, .27, .17], 9, 'rock', t)                  # chest and neck
        for sx in (-1, 1):
            m.tube([(sx * .2, 1.0, .16), (sx * .2, .55, .31)], [.11, .085], 7, 'rock', t)
            m.blob(.11, 1, .05, 2, (1, .65, 1.35), (sx * .2, .53, .37), 0, 'rock', t, seed=1)                 # paws
            m.blob(.19, 1, .05, 2, (.8, .9, 1.3), (sx * .28, .66, -.02), 0, 'rock', t, seed=2)                # thighs
        m.blob(.27, 2, .04, 2, (1.1, .95, 1), (0, 1.48, .16), 0, 'rock', '#f0d49c', seed=seed + 1)            # head
        m.box((.26, .17, .2), (0, 1.39, .4), mat='rock', tint='#ffe4ac', bevel=.06)                           # muzzle
        m.box((.1, .055, .04), (0, 1.45, .51), mat='paint', tint='#4a3828', bevel=.012)
        m.box((.2, .045, .05), (0, 1.33, .49), mat='paint', tint='#5a2820', bevel=.008)
        for sx in (-1, 1):
            m.cyl(.035, 0, .1, 5, pos=(sx * .08, 1.335, .5), r=(math.pi, 0, 0), mat='paint', tint='#fff0d0')  # fangs
            m.ball(.052, 7, (1.2, .75, .6), (sx * .12, 1.54, .405), mat='glow', tint=[.5, 2.4, 1.3])
            m.box((.17, .05, .09), (sx * .12, 1.61, .39), (0, 0, sx * .25), 'rock', '#c8a870', bevel=.015)
            m.prism([(-.09, 0), (.09, 0), (sx * .04, .17)], .08, (sx * .19, 1.67, .1), mat='rock', tint=t, bevel=.015)
        m.lathe([(.2, 1.2), (.23, 1.25), (.19, 1.3)], 10, pos=(0, 0, .11), mat='paint', tint=GOLD)            # collar
        m.ball(.06, 6, pos=(0, 1.19, .34), mat='paint', tint=RED)
        m.tube([(.2, .55, -.4), (.46, .52, -.15), (.45, .53, .25), (.3, .55, .4)], [.07, .065, .055, .03], 6, 'rock', t)
        _moss(m, (-.14, .98, -.32), .17, seed); _moss(m, (.2, .5, -.3), .2, seed + 2)
def idol_head(m, h=1.8, seed=4):
    """A colossal stone face, half sunk and leaning."""
    s = h / 1.8
    with m.at((0, -.25, 0), (-.12, 0, .2), s):
        _stone(m, (1.5, 1.6, 1.0), (0, .75, -.1), '#d8c490', 'rock', bevel=.28, tile=1.0)
        _stone(m, (1.66, .3, 1.14), (0, 1.55, -.08), HONEY, bevel=.08)
        m.box((1.3, .16, .2), (0, 1.27, .42), mat='rock', tint='#ecd6a0', bevel=.06)
        for sx in (-1, 1):
            m.box((.42, .26, .08), (sx * .34, 1.05, .41), mat='paint', tint='#6a5838', bevel=.03)
            m.box((.34, .09, .1), (sx * .34, 1.04, .43), mat='rock', tint='#f4e4b4', bevel=.03)
            m.lathe([(0, -.04), (.17, -.04), (.19, .04), (0, .05)], 10, pos=(sx * .83, .95, 0), r=(0, 0, -sx * math.pi / 2), mat='paint', tint=JADE)
        m.prism([(-.19, .55), (.19, .55), (.08, 1.18), (-.08, 1.18)], .3, (0, 0, .48), mat='rock', tint='#f0daa4', bevel=.06)
        m.box((.76, .12, .14), (0, .4, .42), mat='rock', tint='#e4cc94', bevel=.045); m.box((.66, .1, .12), (0, .22, .41), mat='rock', tint='#d4bc84', bevel=.04)
        m.box((.6, .05, .05), (0, .31, .42), mat='paint', tint='#4a3a24', bevel=.008)
        for i in range(5): _moss(m, ((i - 2) * .33, 1.73, -.1 + .2 * (i % 2)), .24, seed + i)
        for i in range(3): vines(m, (-.6 + i * .2, 1.65, .5), .5 + .25 * i, seed + i)
def brazier(m, h=.9, seed=1, power=24):
    """Stone pillar brazier with a gold-rimmed bowl of fire."""
    _stone(m, (.5, .16, .5), (0, .05, 0), HONEY2)
    m.lathe([(.17, .1), (.12, h * .55), (.14, h * .8)], 8, mat='rock', tint=HONEY)
    m.lathe([(0, h * .72), (.16, h * .74), (.34, h), (.28, h + .02), (0, h - .06)], 10, mat='rock', tint='#c0a070')
    m.lathe([(.335, h - .03), (.375, h + .005), (.33, h + .035)], 10, mat='paint', tint=GOLD)
    _flame(m, h - .04, 1.0, power)
def banner(m, h=2.6, color=RED, seed=1):
    """Pole with a long red-and-gold temple banner."""
    m.cyl(.06, .045, h, 6, mat='bark', tint='#a88858')
    m.ball(.085, 7, pos=(0, h + .05, 0), mat='paint', tint=GOLD)
    m.tube([(-.36, h - .12, .07), (.36, h - .12, .07)], .03, 5, 'bark', '#a88858')
    ys = np.linspace(h - .14, h - 1.55, 5); z = [.08, .14, .09, .15, .1]
    m.leaf([(0, y, zz) for y, zz in zip(ys, z)], [.6, .6, .6, .6, .6], 'paint', color, fold=0, up=(0, 0, 1), sway=.18)
    m.prism([(-.3, 0), (0, -.28), (.3, 0)], .012, (0, ys[-1], .1), mat='paint', tint=color, bevel=0)
    for r_, y in ((.17, h - .7), (.08, h - .7)): m.tube([(math.sin(t) * r_, y + math.cos(t) * r_, .175) for t in np.linspace(0, TAU, 9)], .02, 3, 'paint', GOLD, caps=False, sway=.07)
    m.box((.6, .07, .02), (0, h - 1.38, .15), mat='paint', tint=GOLD, bevel=.005, sway=.14)

# ---- the landmark: stepped pyramid with a face shrine --------------------------------------------------------------------
def pyramid(m, seed=5):
    """Grand stepped temple, 18 wide and ~7 high, central stair and a great carved face whose mouth is a glowing doorway."""
    SQ = .6
    rng = random.Random(seed)
    tiers = [(18.0, 12.0, -.4, 1.8), (14.6, 9.6, 1.4, 1.5), (11.4, 7.4, 2.9, 1.4), (8.4, 5.4, 4.3, 1.2)]
    with m.at(scale=(1, SQ, 1)):
        for i, (w, d, y, h) in enumerate(tiers):
            fz = d / 2
            for side in (-1, 1):
                x0, x1 = (-w / 2, -1.75) if side < 0 else (1.75, w / 2)
                _course(m, x0, x1, y, h * .62, fz, .8, rng, 1.9, mix(HONEY, '#c8c488', i % 2 * .5))
                _course(m, x0, x1, y + h * .62, h * .38, fz + .16, .9, rng, 2.6, '#ffe0a4')                       # jutting cornice
                _course(m, -fz, fz - .8, y, h, side * w / 2, .7, rng, 2.2, HONEY2, 'z')
            for j in range(int(w / 2.6)):                                                                          # inlaid glyphs
                x = 2.6 + j * 1.9
                for sx in (-1, 1):
                    if x < w / 2 - .5:
                        m.box((.5, h * .3, .06), (sx * x, y + h * .3, fz + .02), mat='paint', tint=JADE if (i + j) % 2 else '#c8582c', bevel=.02)
                        m.box((.2, h * .14, .05), (sx * x, y + h * .3, fz + .06), mat='paint', tint=GOLD, bevel=.012)
            _stone(m, (w - 1.2, h - .1, d - 1.4), (0, y + h / 2 - .06, -.2), '#b89c6c')
            for k in range(7):
                x = rng.uniform(-w / 2, w / 2)
                if abs(x) > 2.1:
                    _moss(m, (x, y + h + .02, fz - .1), rng.uniform(.4, .75), seed + i * 9 + k)
                    if k % 2 == 0: vines(m, (x, y + h - .05, fz + .22), rng.uniform(.7, 1.6), k + i * 7)
    SQT = SQ; top = 5.5 * SQT
    n = 17                                                                                                     # the great stair
    for i in range(n):
        y = -.3 + (top + .1) * i / n; z = 8.4 - 5.4 * i / n
        _stone(m, (3.1, (top + .1) / n + .1, 1.1), (0, y + .18, z - .5), '#ffe6b0' if i % 2 else '#e4c890', 'rock', tile=1.2, vary=.04)
    for sx in (-1, 1):
        m.tube([(sx * 1.85, -.1, 8.5), (sx * 1.85, top + .15, 3.0)], .28, 6, 'blocks', '#e8cc94', tile=1.2)
        with m.at((sx * 1.85, .0, 8.65)):
            _stone(m, (.8, .7, .8), (0, .3, 0));
            with m.at((0, .65, 0)): _flame(m, 0, 2.0, 40)
    # the shrine: a face
    with m.at((0, top, 2.0), scale=.74):
        _stone(m, (5.4, 3.0, 2.6), (0, 1.5, -.6), '#dcc088', bevel=.2)
        for sx in (-1, 1):
            _stone(m, (1.25, 2.1, .7), (sx * 1.75, 1.05, .85), HONEY, bevel=.14)                              # cheeks
            m.lathe([(0, -.1), (.55, -.1), (.6, .14), (.3, .2), (0, .14)], 10, pos=(sx * 2.85, 1.7, .5), r=(math.pi / 2, 0, 0), mat='paint', tint=JADE)
            m.ball(.2, 7, pos=(sx * 2.85, 1.7, .72), mat='paint', tint=GOLD)
            _stone(m, (1.55, .5, .5), (sx * .98, 2.72, 1.12), '#ffe6ac', r=(0, 0, -sx * .13), bevel=.12)      # brows
            m.box((1.1, .55, .2), (sx * 1.0, 2.17, .98), mat='paint', tint='#4a3418', bevel=.08)
            m.ball(.3, 9, (1.35, .7, .5), (sx * 1.0, 2.17, 1.1), mat='glow', tint=[3.4, 2.2, .5]); m.halo((sx * 1.0, 2.17, 1.45), '#ffc040', 1.5, .12)
            m.box((.13, .34, .06), (sx * 1.0, 2.17, 1.25), mat='paint', tint='#38240c', bevel=.02)
        m.prism([(-.5, 1.55), (.5, 1.55), (.2, 2.7), (-.2, 2.7)], .6, (0, 0, 1.15), mat='blocks', tint='#ffdc9c', bevel=.1)
        # the doorway mouth
        m.box((2.15, 1.45, .1), (0, .72, .74), mat='glow', tint=[2.6, 1.35, .32])
        m.box((1.2, 1.05, .08), (0, .55, .8), mat='glow', tint=[5.0, 3.0, .9])
        m.light((0, .9, 1.7), '#ffae40', 90); m.halo((0, .8, 1.2), '#ffb040', 3.2, .1)
        _stone(m, (2.9, .36, .6), (0, 1.55, 1.0), '#ffe6ac', bevel=.1)
        for x in (-.82, -.41, 0, .41, .82): m.prism([(-.15, 0), (.15, 0), (0, -.34)], .2, (x, 1.38, 1.12), mat='paint', tint='#fff0cc', bevel=.03)
        for sx in (-1, 1): _stone(m, (.34, 1.45, .5), (sx * 1.18, .72, 1.0), '#ffdc9c', bevel=.1)
        # crown of carved feathers
        _stone(m, (6.0, .42, 2.0), (0, 3.2, -.1), '#ffe0a4', bevel=.1)
        _stone(m, (3.6, .5, 1.5), (0, 3.65, -.2), HONEY)
        for i in range(9):
            a = (i - 4) * .27; c = (RED, JADE, GOLD)[i % 3] if i != 4 else GOLD
            with m.at((math.sin(a) * 1.7, 3.6 + math.cos(a) * .25, .35), (0, 0, -a)): m.prism([(-.18, 0), (.18, 0), (.3, .8), (0, 1.3), (-.3, .8)], .14, mat='paint', tint=c, bevel=.04)
        m.lathe([(0, -.08), (.55, -.08), (.45, .15), (0, .18)], 12, pos=(0, 3.62, .58), r=(math.pi / 2, 0, 0), mat='paint', tint=GOLD)
        m.ball(.2, 8, pos=(0, 3.62, .8), mat='glow', tint=[.4, 2.6, 1.6]); m.halo((0, 3.62, 1.0), '#60ffc0', 1.1, .2)

# ---- the waterfall and cliffs -------------------------------------------------------------------------------------------
def _sheet_water(m, x0, x1, y0, y1, z0, z1, seed=1, nx=18, ny=9):
    """A falling sheet of water from (y1,z1) down to (y0,z0), streaked white and turquoise."""
    u, v = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1))
    wid = 1 + .25 * (1 - v)
    X = (x0 + x1) / 2 + (u - .5) * (x1 - x0) * wid; Y = y0 + (y1 - y0) * v; Z = z1 + (z0 - z1) * (1 - v) ** .45 + .14 * np.sin(u * 17 + seed) * (1 - v * .5)
    P = np.stack([X, Y, Z], -1).reshape(-1, 3)
    streak = noise(np.stack([u.ravel() * 14 + seed, v.ravel() * 2.2], 1)); white = np.clip((streak - .42) * 3.4 + .5 * (1 - v.ravel()) ** 3 + .35 * (v.ravel() > .93), 0, 1)
    c = np.array([.07, .52, .5]) * (1 - white[:, None]) + np.array([.85, 1.05, .98]) * white[:, None]
    f = [[j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i] for j in range(ny) for i in range(nx)]
    m.add(P, np.tile([0, 0, 1.0], (len(P), 1)), f, 'falls', c, sway=.05 * np.sin(u.ravel() * 11) ** 2 * (1 - v.ravel()))
def cliff_rock(m, r, pos, seed=1, tint='#c8ac7c', green=True):
    m.blob(r, 2, .34, 1.7, (1, 1.05, .8), pos, seed * 2.1, 'rock', tint, '#7ea448' if green else None, seed=seed, tile=2.5)
def falls(m, h=8.5, seed=3):
    """Tall two-step waterfall down a jungle cliff; its pool is dug by the terrain."""
    rng = random.Random(seed)
    for i, (x, y, z, r) in enumerate(((-4.3, 1.0, -.6, 2.5), (-4.0, 4.0, -1.4, 2.4), (-3.4, 6.7, -2.2, 2.0), (4.2, 1.0, -.8, 2.4), (3.8, 3.9, -1.6, 2.2), (3.2, 6.4, -2.4, 1.9),
                                      (0, 1.6, -2.8, 2.8), (0, 5.2, -3.6, 2.9), (-1.6, 7.2, -4.0, 2.2), (1.8, 7.1, -4.0, 2.1), (-7.0, 1.2, -1.8, 2.4), (6.8, 1.0, -2.0, 2.3), (-6.2, 3.6, -3.0, 1.9))):
        cliff_rock(m, r, (x, y, z), seed + i)
    for x, y, z, r in ((-3.6, 8.4, -2.4, 1.2), (3.4, 8.0, -2.6, 1.1), (-6.6, 5.2, -3.2, 1.3), (6.8, 3.2, -2.2, 1.2), (.0, 8.7, -5.0, 1.4)):
        m.blob(r, 1, .42, 2.4, (1.3, .7, 1.1), (x, y, z), x, 'leaf', '#54983c', '#b4d858', seed=int(x * 7) + 90)
    _sheet_water(m, -1.5, 1.4, 4.0, 7.6, -.55, -1.5, seed)
    m.blob(1.2, 2, .3, 2, (1.5, .4, .9), (0, 3.7, -1.0), 0, 'rock', '#b8a074', '#7ea448', seed=8)
    _sheet_water(m, -2.0, 2.0, -.55, 3.95, .65, -.1, seed + 5)
    for x, y, z in ((-1.6, -.3, .8), (-.3, -.3, 1.0), (1.1, -.3, .9)): m.emitter('spray', (x, y, z), n=14, size=.85, spread=1.3)
    m.emitter('spray', (0, 4.1, -.4), n=8, size=.5, spread=1.2)
    for i in range(11): m.blob(rng.uniform(.22, .45), 1, .5, 2.5, (1.3, .55, 1), (-2.0 + i * .4, -.45, .75 + rng.uniform(-.15, .3)), i, 'falls', [.8, 1.0, .95], seed=i)
    for i in range(5): m.blob(rng.uniform(.18, .3), 1, .5, 2.5, (1.3, .5, 1), (-1.2 + i * .6, 3.95, -.25), i, 'falls', [.75, .95, .9], seed=i + 20)
    for x, r in ((-2.7, .9), (2.8, 1.0), (-4.6, .7)): m.blob(r, 1, .35, 1.8, (1.2, .7, 1), (x, -.4, .9), x, 'rock', '#b09a70', '#7ea448', seed=int(x * 3) + 40)
    for i in range(7): vines(m, (rng.choice([-1, 1]) * rng.uniform(1.8, 4.6), rng.uniform(4.5, 7.4), rng.uniform(.2, .7) - .6), rng.uniform(1.2, 2.8), i)
def cliff(m, w=14.0, h=9.0, seed=1):
    """Distant tree-topped cliff."""
    rng = random.Random(seed); n = max(3, int(w / 3.6))
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n; hh = h * rng.uniform(.6, 1.0); r = w / n * .75
        m.blob(r, 1, .3, 1.5, (1, hh / r * .62, .8), (x, hh * .35, rng.uniform(-1, 1)), rng.random() * 6, 'rock', '#b0b088', '#6e9c50', seed=seed * 9 + i, tile=4)
        m.blob(r * .85, 1, .45, 2.0, (1.2, .6, 1), (x, hh * .95, rng.uniform(-1, 1)), 0, 'leaf', rng.choice(['#4c8c48', '#62a04a']), '#a4cc60', seed=seed * 5 + i)
def shaft(m, h=9.0, w=1.1):
    """Faint slanting sunbeam (see-through glow)."""
    m.add([(-w * .25, h, 0), (w * .25, h, 0), (-2.6 + w * .7, -.2, .6), (-2.6 - w * .7, -.2, .6)], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], 'shaft', [2.2, 1.9, .9])

# ---- the serpent --------------------------------------------------------------------------------------------------------
# rail path relative to the mouth at (2, 0, -9) on t01
SERPENT = [(0, .7, -1.25), (.15, .42, -1.7), (1.2, .38, -2.4), (.95, .52, -3.6), (.3, .68, -4.6), (-.8, .8, -5.0), (-1.75, .85, -5.2)]
def _smooth(P, k=5):
    P = [np.array(p, float) for p in P]; P = [P[0]] + P + [P[-1]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.arange(k) / k: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]
def serpent(m, path=None, spout=(-2.35, .85, -5.2)):
    """Giant stone serpent: a swallowing head facing +z (mouth 1.3 wide, .9 high), a coiling body over the hidden rail, a spout at the tail."""
    jade, belly = '#86c4a0', '#e8d098'
    # mouth: dark inside, jaws either side
    m.box((1.36, .98, .1), (0, .42, -1.08), mat='glow', tint=[.012, .02, .012])
    for sx in (-1, 1):
        m.box((.05, .92, 1.0), (sx * .68, .42, -.55), mat='glow', tint=[.02, .035, .022])
        m.ball(.05, 6, (1, .5, .3), (sx * .2, .48, -1.02), mat='glow', tint=[1.8, .18, .02])
        _stone(m, (.34, .32, 1.15), (sx * .86, .12, -.62), '#c8d098', 'rock', bevel=.1, tile=1.0)             # lower jaw
        m.blob(.4, 2, .1, 2, (.72, 1.25, 1.35), (sx * .96, .62, -.72), 0, 'rock', jade, seed=12 + sx)         # cheeks
        m.tube([(sx * .72, .5, -.12), (sx * .92, .68, -.45), (sx * 1.14, .9, -1.0), (sx * 1.3, 1.25, -1.5)], [.08, .12, .09, .02], 6, 'paint', '#3c9c78')    # frill
        m.cyl(.11, 0, .38, 6, pos=(sx * .54, .99, -.02), r=(math.pi, 0, 0), mat='paint', tint='#fff2cc')     # fangs
        m.cyl(.075, 0, .22, 5, pos=(sx * .72, .27, -.12), mat='paint', tint='#fff2cc')
    m.light((0, .5, -.6), '#ff7a20', 2.5); m.halo((0, .45, -.7), '#ff8020', .9, .3)
    for x in (-.26, 0, .26): m.cyl(.06, 0, .17, 5, pos=(x, .95, .03), r=(math.pi, 0, 0), mat='paint', tint='#fff2cc')
    # upper head, extruded side profile (outline u = -z)
    prof = [(-.16, .9), (-.2, 1.14), (.1, 1.34), (.4, 1.4), (.62, 1.78), (1.05, 1.9), (1.4, 1.5), (1.45, .92)]
    m.prism(prof, 1.55, (0, 0, 0), (0, math.pi / 2, 0), mat='rock', tint=jade, bevel=.16, tile=1.0)
    m.box((1.42, .08, .1), (0, .96, .13), mat='paint', tint=GOLD, bevel=.025)                                   # gold lip
    for sx in (-1, 1):
        _stone(m, (.54, .22, .46), (sx * .55, 1.66, -.36), '#d8d8a0', 'rock', r=(.2, 0, -sx * .22), bevel=.08, tile=1.0)    # brows
        m.ball(.19, 10, (1.1, .8, .55), (sx * .56, 1.44, -.13), mat='glow', tint=[3.4, 2.0, .25]); m.halo((sx * .56, 1.44, .12), '#ffb830', .8, .2)
        m.box((.055, .24, .05), (sx * .56, 1.44, -.015), mat='paint', tint='#201008', bevel=.015)
        m.tube([(sx * .56 + math.cos(t) * .24, 1.44 + math.sin(t) * .19, -.09) for t in np.linspace(0, TAU, 13)], .035, 4, 'paint', GOLD, caps=False)
        m.ball(.07, 6, (1, .7, .6), (sx * .28, 1.22, .15), mat='paint', tint='#2c3820')                        # nostrils
    for i in range(7):                                                                                         # feathered crest
        a = (i - 3) * .36
        with m.at((math.sin(a) * .62, 1.55 + math.cos(a) * .12, -1.0 - abs(i - 3) * .03), (-.35, 0, -a)):
            m.prism([(-.12, 0), (.12, 0), (.19, .48), (0, .8), (-.19, .48)], .09, mat='paint', tint=(RED, JADE, GOLD)[i % 3], bevel=.025)
    _moss(m, (.45, 1.9, -1.0), .22, 3); _moss(m, (-.6, 1.72, -1.15), .2, 4)
    vines(m, (-.8, 1.4, -.5), .9, 2); vines(m, (.82, 1.3, -.8), .7, 5)
    # body
    P = _smooth(path or SERPENT); n = len(P)
    rad = [.56 - .24 * (i / (n - 1)) for i in range(n)]
    m.tube(P, rad, 11, 'rock', jade, tile=.9, caps=True)
    for i in range(2, n - 1, 3):
        d = P[i + 1] - P[i - 1]; d /= np.linalg.norm(d)
        m.tube([P[i] - d * .075, P[i] + d * .075], rad[i] * 1.075, 11, 'paint', GOLD if (i // 3) % 2 else '#3c9c78', caps=False)
        top = P[i] + (0, rad[i], 0)
        m.prism([(-.14, -.06), (.14, -.06), (0, .26)], .08, top, (0, math.atan2(d[0], d[2]) + math.pi / 2, 0), mat='paint', tint=RED, bevel=.02)
    for i in (13, 24):                                                                                         # carved supports under the coils
        if i < n and P[i][1] > .45: _stone(m, (.55, P[i][1], .55), (P[i][0], P[i][1] / 2 - .24, P[i][2]), HONEY2, r=(0, .5, 0))
    # tail spout the ball drops from, facing -x
    end = np.array(spout, float)
    with m.at(end, (0, -math.pi / 2 - .12, 0)):
        m.lathe([(.25, -.6), (.42, -.25), (.38, -.05), (.44, .02), (.34, .09), (.24, .06)], 12, r=(math.pi / 2, 0, 0), mat='rock', tint=belly)
        m.lathe([(.29, 0), (.33, .04)], 12, pos=(0, 0, .08), r=(math.pi / 2, 0, 0), mat='paint', tint=GOLD)
        m.lathe([(0, 0), (.25, 0)], 12, pos=(0, 0, .0), r=(math.pi / 2, 0, 0), mat='glow', tint=[.02, .035, .022])
        for i in range(5):
            a = (i - 2) * .6
            with m.at((math.sin(a) * .4, math.cos(a) * .4, -.2), (-.4, 0, -a)): m.prism([(-.09, 0), (.09, 0), (0, .34)], .06, mat='paint', tint=(RED, JADE, GOLD)[i % 3], bevel=.015)
    _stone(m, (.5, end[1] - .2, .5), (end[0] + .45, (end[1] - .2) / 2 - .2, end[2]), HONEY2, r=(0, .3, 0))

# ---- moving things (match the collision parts in the course file) -------------------------------------------------------
def boulder(m, mover=None, r=.58):
    """Carved rolling boulder: slanting raised bands and coloured studs, so the roll is easy to see."""
    V, F = icosphere(3); p = V
    d = V * (r * (1 + .025 * (fbm(V * 3, 3, 4) - .5)))[:, None]
    c = np.tile(col('#fce8bc'), (len(V), 1)) * 1.6 * (.7 + .6 * fbm(V * 2.3, 3, 9))[:, None]
    moss = np.clip((fbm(V * 1.7, 3, 77) - .56) * 7, 0, 1)[:, None]; c = c * (1 - moss) + np.array(col('#7c9c3c')) * moss
    m.add(d, V, F.tolist(), 'rock', c, tile=.8)
    for tx, ty, tint in ((1.1, .3, '#b88c4c'), (.55, 2.2, '#d86030'), (-.7, 1.2, '#b88c4c')):          # three slanting carved bands
        R = rot(tx, ty, 0)
        m.tube([R @ np.array((math.cos(t) * r, math.sin(t) * r, 0)) for t in np.linspace(0, TAU, 21)], .03, 4, 'rock', tint, caps=False)
    for i, p in enumerate(((.35, .75, .55), (-.8, -.15, .55), (.45, -.55, .7), (-.35, .5, -.8), (.7, .1, -.7), (-.2, -.8, -.55))):
        p = np.array(p) / np.linalg.norm(p)
        m.ball(.1, 7, pos=p * r * .96, mat='rock', tint='#ffc850' if i % 2 == 0 else '#4ea888')

def risingblock(m, mover=None):
    """Carved sandstone block with a glyph face, lit by hand (it rests below the floor, where baked light cannot reach)."""
    def face(P, N, F, base):
        N = np.array(N, float)
        k = .62 + .34 * max(0, N[1]) + .22 * max(0, N[2]) - .12 * abs(N[0])
        P = np.array(P, float); c = np.array(col(base)) * (k * (.86 + .28 * fbm(P * 4, 3, 5)) * (.72 + .28 * np.clip((P[:, 1] + .4) / .5, 0, 1)))[:, None]
        m.add(P, np.tile(N, (len(P), 1)), F, 'lit', c, tile=.8)
    hx, hy, hz = .42, .4, .2
    def quad(o, u, v, N, base, nu=4, nv=4):
        o, u, v = np.array(o, float), np.array(u, float), np.array(v, float)
        P = [o + u * i / nu + v * j / nv for j in range(nv + 1) for i in range(nu + 1)]
        face(P, N, [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)], base)
    quad((-hx, hy, hz), (2 * hx, 0, 0), (0, 0, -2 * hz), (0, 1, 0), '#ffe4a8')
    quad((hx, -hy, hz), (0, 0, -2 * hz), (0, 2 * hy, 0), (1, 0, 0), '#dcb878'); quad((-hx, -hy, -hz), (0, 0, 2 * hz), (0, 2 * hy, 0), (-1, 0, 0), '#dcb878')
    for s in (1, -1):
        quad((-hx * s, -hy, hz * s), (2 * hx * s, 0, 0), (0, 2 * hy, 0), (0, 0, s), '#e8c884', 6, 6)
        def plate(x, y, w, h, c, d=.012):
            quad((x - w / 2 if s > 0 else -x + w / 2, y - h / 2, s * (hz + d)), (w * s, 0, 0), (0, h, 0), (0, 0, s), c, 1, 1)
        for y in (-.33, .33): plate(0, y, .72, .055, GOLD)
        for x in (-.335, .335): plate(x, 0, .055, .66, GOLD)
        for x in (-.14, .14): plate(x, .1, .17, .13, '#34281c'); plate(x, .1, .08, .07, '#60ffd0', .02); plate(x, .215, .2, .045, '#8a5c2c')
        plate(0, -.02, .07, .17, '#b08850'); plate(0, -.19, .42, .11, '#34281c')
        for x in (-.13, 0, .13): plate(x, -.165, .08, .055, '#fff0cc', .02)
    quad((-hx, hy + .004, .05), (2 * hx, 0, 0), (0, 0, -.1), (0, 1, 0), GOLD, 1, 1)

# ---- life ---------------------------------------------------------------------------------------------------------------
def parrot(m, tilt=0.0, color=RED):
    """Red parrot in flight."""
    with m.at((0, 0, 0), (0, 0, tilt)):
        m.tube([(-.2, 0, 0), (0, .02, 0), (.18, .07, 0)], [.03, .11, .075], 6, 'paint', color)
        m.ball(.085, 6, pos=(.23, .11, 0), mat='paint', tint=color)
        m.cyl(.04, 0, .1, 5, pos=(.29, .11, 0), r=(0, 0, -math.pi / 2 - .4), mat='paint', tint=GOLD)
        for s in (-1, 1):
            m.leaf([(.02, .06, s * .08), (.0, .22, s * .34), (-.08, .28, s * .62)], [.2, .17, .03], 'paint', color, fold=0, up=(1, 0, 0), sway=.25)
            m.leaf([(.0, .2, s * .32), (-.1, .24, s * .56)], [.1, .03], 'paint', '#2a80d8', fold=0, up=(1, 0, 0), sway=.25)
        m.leaf([(-.18, 0, 0), (-.45, -.03, 0), (-.68, -.1, 0)], [.09, .07, .01], 'paint', '#2a80d8', fold=0, sway=.15)
def butterflies(m, n=6, seed=1, color='#ffb020'):
    """A loose flutter of butterflies above the origin."""
    rng = random.Random(seed)
    for i in range(n):
        p = (rng.uniform(-1.2, 1.2), rng.uniform(.5, 1.6), rng.uniform(-1.2, 1.2))
        with m.at(p, (0, rng.random() * 6, 0)):
            for s in (-1, 1): m.leaf([(0, 0, 0), (0, .035, s * .04), (0, .05, s * .08)], [.02, .08, .04], 'paint', color if i % 3 else '#40b8ff', fold=0, up=(1, 0, 0), sway=.6)
def pool(m, rx=3.0, rz=3.0, seed=1):
    """A turquoise pool (the terrain dips here) with lily pads and rim rocks."""
    rng = random.Random(seed)
    for i in range(4):
        a = rng.random() * TAU; k = rng.uniform(.2, .65)
        with m.at((math.cos(a) * rx * k, WATER + .17, math.sin(a) * rz * k)):
            r = rng.uniform(.18, .34)
            m.prism([(math.cos(t) * r, math.sin(t) * r) for t in np.linspace(.35, TAU - .35, 8)] + [(0, 0)], .02, axis='y', mat='paint', tint='#58b048', bevel=0)
            if i % 3 == 0:
                for j in range(5): _big_leaf(m, j * TAU / 5, .17, .09, 1.4, '#ffb0d0' if j % 2 else '#ffe0ec', sway=0)
    for i in range(6):
        a = i * TAU / 6 + rng.random() * .4
        m.blob(rng.uniform(.25, .6), 1, .35, 1.8, (1.2, .75, 1), (math.cos(a) * rx * 1.02, WATER + .1, math.sin(a) * rz * 1.02), a, 'rock', '#c0aa7c', '#80a444', seed=seed * 9 + i)

PROPS = {f.__name__: f for f in (bigleaf, fern, flowers, palm, big_tree, vines, column, fallen, arch, ruin_wall, guardian, idol_head, brazier, banner,
                                 pyramid, falls, cliff, shaft, serpent, boulder, risingblock, parrot, butterflies, pool)}

# ---- what every hole gets automatically ---------------------------------------------------------------------------------
KEEP = {'pyramid': 10, 'falls': 7, 'idol_head': 1.4, 'arch': 2.2, 'column': .8, 'guardian': .9, 'brazier': .6, 'fallen': 1.2, 'ruin_wall': 1.8, 'big_tree': 1.6, 'palm': .8, 'banner': .6, 'serpent': 1.4}

def dress(m, ctx):
    rng = random.Random(909); x0, z0, x1, z1 = ctx.foot.bounds; tee = ctx.hole['tee']; pools = _pools(ctx)
    taken = [(d['at'][0], d['at'][-1], KEEP[d['k']] * d.get('s', 1)) for d in ctx.hole.get('decor') or [] if d['k'] in KEEP]
    for d in ctx.hole.get('decor') or []:
        if d['k'] == 'serpent': taken += [(d['at'][0] + x, d['at'][-1] + z, .9) for x, _, z in (d.get('path') or SERPENT)]
    def wet(x, z): return any(math.hypot((x - a) / c, (z - b) / e) < 1.05 for a, b, c, e in pools)
    def spots(count, dmin, dmax, area, gap, keep=True):
        got = 0
        for _ in range(count * 40):
            x, z = rng.uniform(area[0], area[2]), rng.uniform(area[1], area[3])
            d = float(ctx.dist([(x, z)])[0])
            if not (dmin < d < dmax) or wet(x, z) or any(math.hypot(x - a, z - b) < gap + r for a, b, r in taken): continue
            if abs(x - tee[0]) < 2.2 and z > tee[1] + .6: continue
            if keep: taken.append((x, z, gap))
            yield (x, float(ctx.ground([(x, z)])[0]), z), d
            got += 1
            if got >= count: return
    near = (x0 - 6, z0 - 7, x1 + 6, z1 + 4)
    for p, d in spots(7, 1.9, 6, near, 1.0):
        with m.at(p, (0, rng.random() * 6, 0)): bigleaf(m, rng.uniform(.65, 1.05), rng.randrange(999))
    for p, d in spots(17, .55, 6, near, .55):
        with m.at(p, (0, rng.random() * 6, 0)): fern(m, rng.uniform(.3, .42) if d < 1.5 else rng.uniform(.5, .85), rng.randrange(999))
    for p, d in spots(6, .6, 4, near, .35):
        with m.at(p): flowers(m, rng.uniform(.28, .4), rng.randrange(999), rng.choice(['#ff8a1e', '#ff8a1e', '#f0382c', '#ff5c9a']))
    for p, d in spots(18, .35, 4, near, .15, False):                     # grass tufts and pebbles close to the walls
        if rng.random() < .55:
            with m.at(p):
                for k in range(4): _big_leaf(m, k * 1.26 + rng.random(), rng.uniform(.16, .3), .045, 2.0, rng.choice(GREENS), sway=.08)
        else: m.blob(rng.uniform(.07, .17), 0, .3, 2, (1, .6, 1), p, rng.random() * 6, 'rock', rng.choice([HONEY, HONEY2, '#b0b080']))
    for p, d in spots(3, 1.8, 6, near, 1.0):
        with m.at(p, (0, rng.random() * 6, 0)): fallen(m, 2, rng.randrange(99), .5)
    # moss creeping over the outside of the walls
    ring = ctx.foot.buffer(.04)
    for poly in getattr(ring, 'geoms', [ring]):
        line = poly.exterior
        for i in range(int(line.length / 2.0)):
            p = line.interpolate(i * 2.0 + rng.random()); h = rng.uniform(-.14, .05)
            _moss(m, (p.x, h, p.y), rng.uniform(.07, .13), i)
    # jungle: palms in the middle distance, broad crowns behind
    for p, d in spots(6, 5.5, 14, (x0 - 16, z0 - 12, x1 + 16, z1), 1.8):
        if abs(p[0] - tee[0]) < 6 and p[2] < z0 + 4: continue
        with m.at(p, (0, rng.random() * 6, 0)): palm(m, rng.uniform(3.2, 5), rng.uniform(.4, 1.3), rng.randrange(999))
    for p, d in spots(10, 6, 30, (x0 - 30, z0 - 30, x1 + 30, z1 + 3), 1.5):
        if abs(p[0] - tee[0]) < 9 and p[2] < z0 + 4: continue
        with m.at(p, (0, rng.random() * 6, 0)): bigleaf(m, rng.uniform(1.3, 2.0), rng.randrange(999))
    for p, d in spots(22, 9, 45, (x0 - 34, z0 - 36, x1 + 34, z1), 2.2):
        if abs(p[0] - tee[0]) < 12: continue
        r = rng.uniform(1.4, 2.8)
        m.tube([(p[0], p[1], p[2]), (p[0], p[1] + r, p[2])], .2, 4, 'bark', '#b8a070', caps=False)
        m.blob(r, 1, .42, 2.4, (1, .85, 1), (p[0], p[1] + r * 1.2, p[2]), rng.random() * 6, 'soil', rng.choice(['#3c7c44', '#56983c', '#2f6c48']), rng.choice(['#a8d058', '#c8d860']), tile=2.0)
