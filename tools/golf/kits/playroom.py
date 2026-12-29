"""Giant's Playroom kit: a child's bedroom on a sunny late afternoon, seen from toy size. Room, furniture, toys, a toy train.

Everything is built from a handful of materials (painted toys, wood, fur/fabric, wallpaper) so it stays cheap on the TV.
The room itself (walls, windows, rug, marble run for any 'marble' rail) is made by terrain() and dress(), so every
hole gets it; hole-specific toys go in the hole's `decor` list."""
import math, random
import numpy as np
import shapely
from kitlib import *

FLOOR = -0.3
ROOM = (-16.0, -27.0, 28.0, 22.0)              # x0, z0, x1, z1 of the walls
WALL_H = 22.0
RUG = (-5.6, -13.8, 12.8, 5.2)

RED, BLUE, YELLOW, GREEN, ORANGE, PURPLE, WHITE, CREAM = '#e8433a', '#2f7fd6', '#ffc62e', '#3fae58', '#ff8a2a', '#9a63c8', '#fbf7ee', '#f4e4c0'
BRIGHT = [RED, BLUE, YELLOW, GREEN, ORANGE, PURPLE]
DARK = '#2a1c18'

# ---- textures: fn(size) -> linear image -----------------------------------------------------------------------------
def t_felt(n):
    f = tnoise(n, 128, 1, 2) * .6 + tnoise(n, 14, 2, 3) * .4
    return ramp(f, (0, '#2f9a48'), (.5, '#3fb057'), (1, '#5cc66c'))
def t_book(n):
    """A storybook lying face down: red cloth, gold frames and a star on each cover, a creased spine in the middle.
    Laid out for the book surface: one texture = the 2.6 x 2.6 book (see style())."""
    y, x = np.mgrid[0:n, 0:n] / n
    X = (x + .5) % 1; Z = (1 - y - .0385) % 1                                     # 0..1 across and along the book
    weave = tnoise(n, 120, 3, 2) * .5 + tnoise(n, 8, 4, 3) * .5
    img = ramp(weave, (.2, '#9c2b34'), (.55, '#bc3840'), (.85, '#cf4a4a'))
    gold = np.array(col('#f2c45a')); cream = np.array(col('#fbf0d2'))
    half = np.abs(Z - .5) * 2                                                     # 0 at the spine .. 1 at each end
    dx = np.minimum(X, 1 - X); dz = np.minimum(Z, 1 - Z)
    frame = ((np.abs(np.minimum(dx, dz) - .06) < .012) | (np.abs(np.minimum(dx, dz) - .095) < .005))
    img[frame & (half > .16)] = gold
    cz = np.where(Z < .5, .25, .75); a = np.arctan2(Z - cz, X - .5); r = np.hypot(X - .5, Z - cz)
    star = r < .085 * (.62 + .38 * np.cos(a * 5 + np.where(Z < .5, math.pi, 0))) * 1.15
    img[star] = gold
    img[(np.abs(r - .14) < .007)] = gold
    img *= (1 - .5 * np.exp(-((Z - .5) / .025) ** 2))[..., None]                  # spine crease
    img[(np.abs(np.abs(Z - .5) - .07) < .008)] = gold
    img[(np.minimum(dx, dz) < .025) & (dz < .025)] = cream                        # page edges peeping out at the ends
    return img
def t_floor(n):
    e, i = bricks(n, 6, 2, .035, .37, 11, 1.0); g = tnoise(n, (5, 70), 12, 3); w = tnoise(n, (3, 14), 13, 3)
    img = ramp(g * .4 + i * .45 + w * .3 - .08, (.15, '#9a6436'), (.5, '#bd8550'), (.85, '#d9a66c'))
    return img * (.55 + .45 * e)[..., None]
def t_rug(n):
    y, x = np.mgrid[0:n, 0:n] / n; loop = (np.sin(TAU * x * 64) * np.sin(TAU * y * 64)) * .5 + .5; q = tnoise(n, 110, 14, 2); b = tnoise(n, 7, 15, 3)
    return ramp(loop * .35 + q * .4 + b * .25, (.15, '#b9b4ae'), (.55, '#e4e0d8'), (.9, '#fffaf0'))
def t_wall(n):
    """Cream striped wallpaper with little stars."""
    y, x = np.mgrid[0:n, 0:n] / n
    stripe = np.where(((x * 6) % 1) < .5, 1.0, 0.0); q = tnoise(n, 60, 16, 3)
    img = ramp(stripe * .7 + q * .3, (0, '#efdcb4'), (.5, '#f7e8c6'), (1, '#fdf2d6'))
    for k, (cx, cy) in enumerate(((.125, .2), (.625, .2), (.375, .55), (.875, .55), (.125, .85), (.625, .85))):
        dx, dy = x - cx, y - cy; a = np.arctan2(dx, -dy); r = np.hypot(dx, dy)
        img[r < .032 * (.6 + .4 * np.cos(a * 5))] = col(['#e9a25a', '#7fb6c9', '#e38a77'][k % 3])
    return img
def t_stripes(n):
    """Painted wooden blocks end to end: the course walls."""
    y, x = np.mgrid[0:n, 0:n] / n; k = (x * 4).astype(int) % 4; fx = (x * 4) % 1
    cols = np.array([col(c) for c in ('#e8483c', '#ffcb34', '#3487dc', '#f8f0e0')])
    img = cols[k] * (.9 + .2 * tnoise(n, (40, 6), 17, 3))[..., None]
    edge = np.minimum(fx, 1 - fx); img *= (.45 + .55 * np.clip(edge / .05, 0, 1))[..., None]
    return img
def t_wood(n):
    g = tnoise(n, (50, 4), 18, 4); r = tnoise(n, (9, 2), 19, 3)
    return ramp(g * .5 + r * .5, (.2, '#c9b28e'), (.5, '#e6d2ae'), (.85, '#faead0'))
def t_fur(n):
    return ramp(tnoise(n, 90, 20, 3) * .65 + tnoise(n, 16, 21, 3) * .35, (.2, '#a89c90'), (.5, '#ddd4c8'), (.85, '#fffaf2'))
TEXTURES = {'felt': t_felt, 'book': t_book, 'floor': t_floor, 'rug': t_rug, 'wall': t_wall, 'stripes': t_stripes, 'wood': t_wood, 'fur': t_fur}

MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'book': dict(tex='book', clear=True), 'floor': dict(tex='floor'), 'rug': dict(tex='rug'),
    'wall': dict(tex='wall'), 'stripes': dict(tex='stripes'), 'wood': dict(tex='wood'), 'fur': dict(tex='fur'),
    'paint': dict(), 'glow': dict(glow=True),
}

def style(ctx):
    return dict(
        surfaces={'felt': dict(mat='felt', tile=1.4), 'book': dict(mat='book', tile=2.6), 'wood': dict(mat='wood', tile=1.2, tint='#e0b478')},
        wall=dict(mat='stripes', tile=1.6, cap=dict(mat='wood', tile=1.0, tint='#fff0d0')),
        base=dict(floor=FLOOR, look=dict(mat='wood', tile=1.2, tint='#c08a58')))

def world(ctx):
    """Late afternoon: a warm key through the big side window (player's left and behind), a soft rim from the far window,
    gentle fill from the open ceiling."""
    return dict(
        suns=[dict(dir=[0.71, -0.58, -0.40], color='#ffdcab', power=3.2, soft=1.0),
              dict(dir=[0.1, -0.5, 0.86], color='#ffd6a0', power=1.5, soft=2),
              dict(dir=[-0.3, -0.92, -0.25], color='#dce6ff', power=0.7, soft=30)],
        ambient=dict(top='#e8edff', horizon='#f6dcbc', ground='#8a6a58', power=0.95),
        sky=dict(top='#c9ab8a', mid='#ecd3ad', low='#fff0c4', glow='#ffd890', glowPower=.8, stars=0, clouds=.45, cloudColor='#fff8ea',
                 sun=dict(dir=[-0.22, 0.14, -0.96], size=.05, color='#fff0c0', power=1.6)),
        fog=dict(color='#f2d6ae', near=60, far=220),
        live=dict(exposure=1.0, wind=.2, dust=dict(n=90, color='#ffe6b0', y=[.3, 4.0])),
        map=[ROOM[0], ROOM[1], ROOM[2], ROOM[3]])

# ---- floor and rug (lit by the light map) -----------------------------------------------------------------------------
def terrain_height(ctx, p):
    p = np.asarray(p, float); x, z = p[:, 0], p[:, 1]
    return np.where((x > RUG[0]) & (x < RUG[2]) & (z > RUG[1]) & (z < RUG[3]), FLOOR + .012, FLOOR)

def _rounded(inset, rad=2.4, n=10):
    """Outline of the rug shrunk by `inset`, as (N,2) points, always the same count so rings join up."""
    x0, z0, x1, z1 = RUG[0] + inset, RUG[1] + inset, RUG[2] - inset, RUG[3] - inset; r = max(.05, rad - inset); P = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        P += [(cx + r * math.cos(math.radians(a0 + i * 90 / n)), cz + r * math.sin(math.radians(a0 + i * 90 / n))) for i in range(n + 1)]
    return np.array(P)

def terrain(ground, static, ctx):
    x0, z0, x1, z1 = ROOM
    ground.grid(x0, z0, x1, z1, 2.0, lambda p: np.full(len(p), FLOOR), 'floor', tile=5.5, keep=lambda c: ~((c[:, 0] > RUG[0] + 2.5) & (c[:, 0] < RUG[2] - 2.5) & (c[:, 1] > RUG[1] + 2.5) & (c[:, 1] < RUG[3] - 2.5)))
    # the rug: bands of colour from the fringe inwards
    y = FLOOR + .012
    def band(a, b, tint):
        A, B = _rounded(a), _rounded(b); N = len(A); v = [(p[0], y, p[1]) for p in A] + [(p[0], y, p[1]) for p in B]
        f = [[i, (i + 1) % N, N + (i + 1) % N, N + i] for i in range(N)]
        ground.add(v, [(0, 1, 0)] * len(v), f, 'rug', tint, uv=np.array(v)[:, [0, 2]] / 2.2)
    for a, b, c in ((0, .35, '#f2d8a8'), (.35, 1.0, '#2f64a8'), (1.0, 1.25, '#f2d8a8'), (1.25, 1.75, '#d9604a'), (1.75, 2.0, '#f2d8a8')): band(a, b, c)
    inner = _rounded(2.0); c = inner.mean(0); N = len(inner)
    ground.add([(p[0], y, p[1]) for p in inner] + [(c[0], y, c[1])], [(0, 1, 0)] * (N + 1), [[i, (i + 1) % N, N] for i in range(N)], 'rug', '#4f8fc4',
               uv=np.vstack([inner, c]) / 2.2)

# ---- shared helpers ----------------------------------------------------------------------------------------------------
def sheet(m, fn, nu, nv, mat, tint, flip=False, tile=1.0, face=None):
    """Curved surface fn(u,v)->xyz. tint may be fn(u,v). face = a direction the normals should lean to."""
    V = np.array([[fn(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
    du = np.gradient(V, axis=1); dv = np.gradient(V, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2))[..., None]
    if face is not None: flip = (N.reshape(-1, 3) @ np.array(face, float)).sum() < 0
    if flip: N = -N
    w = nu + 1; f = [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(nv) for i in range(nu)]
    if callable(tint): tint = np.array([col(tint(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)])
    m.add(V.reshape(-1, 3), N.reshape(-1, 3), f, mat, tint, tile=tile)

def sbox(m, size, pos=(0, 0, 0), mat='paint', tint=WHITE, step=1.5, r=(0, 0, 0), tile=1.5):
    """A big box whose faces are divided, so baked light has points to live on."""
    with m.at(pos, r):
        h = np.array(size, float) / 2
        for ax in range(3):
            a, b = (ax + 1) % 3, (ax + 2) % 3
            for s in (-1, 1):
                if ax == 1 and s < 0: continue
                def f(u, v, ax=ax, a=a, b=b, s=s):
                    p = [0, 0, 0]; p[ax] = s * h[ax]; p[a] = (u - .5) * 2 * h[a]; p[b] = (v - .5) * 2 * h[b]; return p
                n = [0, 0, 0]; n[ax] = s
                sheet(m, f, max(1, int(2 * h[a] / step + .5)), max(1, int(2 * h[b] / step + .5)), mat, tint, face=m.R.T @ m.R @ np.array(n), tile=tile)

def disc(m, r, pos, rr=(0, 0, 0), mat='paint', tint=WHITE, seg=10, th=.01):
    m.cyl(r, r * .92, th, seg, pos=pos, r=rr, mat=mat, tint=tint)

def star_poly(r, r2=None, n=5):
    r2 = r2 or r * .46
    return [((r if i % 2 == 0 else r2) * math.sin(i * math.pi / n), (r if i % 2 == 0 else r2) * math.cos(i * math.pi / n)) for i in range(2 * n)]

# stroke letters on a unit square (-.5..5)
_L = dict(A=[(-.3, -.35, 0, .38), (0, .38, .3, -.35), (-.17, -.08, .17, -.08)],
          B=[(-.25, -.35, -.25, .35), (-.25, .35, .18, .35), (.18, .35, .24, .2), (.24, .2, .18, 0), (-.25, 0, .18, 0), (.18, 0, .27, -.18), (.27, -.18, .18, -.35), (.18, -.35, -.25, -.35)],
          C=[(.27, .28, .08, .37), (.08, .37, -.17, .3), (-.17, .3, -.28, 0), (-.28, 0, -.17, -.3), (-.17, -.3, .08, -.37), (.08, -.37, .27, -.28)],
          P=[(-.2, -.36, -.2, .36), (-.2, .36, .2, .36), (.2, .36, .25, .2), (.25, .2, .18, .03), (.18, .03, -.2, .03)],
          L=[(-.18, .36, -.18, -.34), (-.18, -.34, .24, -.34)], Y=[(-.27, .36, 0, .02), (.27, .36, 0, .02), (0, .02, 0, -.36)],
          G=[(.25, .28, .05, .37), (.05, .37, -.2, .26), (-.2, .26, -.27, 0), (-.27, 0, -.18, -.28), (-.18, -.28, .08, -.37), (.08, -.37, .26, -.22), (.26, -.22, .26, -.02), (.26, -.02, .04, -.02)],
          O=[(-.26, .1, -.12, .35), (-.12, .35, .12, .35), (.12, .35, .26, .1), (.26, .1, .26, -.1), (.26, -.1, .12, -.35), (.12, -.35, -.12, -.35), (-.12, -.35, -.26, -.1), (-.26, -.1, -.26, .1)],
          F=[(-.18, -.36, -.18, .36), (-.18, .36, .24, .36), (-.18, .02, .16, .02)])
_L['1'] = [(-.14, .2, .04, .37), (.04, .37, .04, -.35), (-.16, -.35, .22, -.35)]
_L['2'] = [(-.25, .2, -.1, .36), (-.1, .36, .15, .36), (.15, .36, .25, .2), (.25, .2, -.25, -.35), (-.25, -.35, .27, -.35)]
_L['3'] = [(-.22, .35, .2, .35), (.2, .35, -.02, .06), (-.02, .06, .24, -.1), (.24, -.1, .15, -.34), (.15, -.34, -.22, -.3)]

def glyph(m, ch, s, z, tint, w=.11):
    """Raised letter or star on a face looking +z, size s."""
    if ch == '*': m.prism(star_poly(s * .36), .04, (0, 0, z), mat='paint', tint=tint, bevel=.008); return
    for x0, y0, x1, y1 in _L[ch]:
        dx, dy = (x1 - x0) * s, (y1 - y0) * s; L = math.hypot(dx, dy)
        m.box((L + w * s * .8, w * s, .035), ((x0 + x1) / 2 * s, (y0 + y1) / 2 * s, z), (0, 0, math.atan2(dy, dx)), mat='paint', tint=tint, bevel=0)

# ---- toys --------------------------------------------------------------------------------------------------------------
def block(m, s=.8, tint=RED, ch='A'):
    """One alphabet block standing on y=0: coloured frame, cream faces, raised letters."""
    m.box((s, s, s), (0, s / 2, 0), mat='paint', tint=tint, bevel=s * .07)
    for k, ry in enumerate((0, math.pi / 2, -math.pi / 2)):
        with m.at((0, s / 2, 0), (0, ry, 0)):
            m.box((s * .72, s * .72, .02), (0, 0, s / 2), mat='paint', tint=CREAM, bevel=0)
            glyph(m, ch if k == 0 else '*', s, s / 2 + .02, tint if k == 0 else YELLOW)
    with m.at((0, s + .006, 0), (-math.pi / 2, 0, 0)): m.box((s * .72, s * .72, .012), mat='paint', tint=CREAM, bevel=0)

def blocks(m, s=1.0, letters='ABC', seed=1):
    """A tower of alphabet blocks (one per letter), a bit askew."""
    rng = random.Random(seed); y = 0
    for i, ch in enumerate(letters):
        with m.at((rng.uniform(-.08, .08) * s, y, rng.uniform(-.08, .08) * s), (0, rng.uniform(-.3, .3), 0)):
            block(m, s * (1 - .05 * i), BRIGHT[(seed + i * 2) % 6], ch)
        y += s * (1 - .05 * i)

def crayon(m, L=1.3, r=.09, tint=RED, stand=False):
    """A wax crayon with a paper sleeve: lying along x, or standing on its end."""
    with m.at((0, 0, 0) if stand else (-L / 2, r, 0), (0, 0, 0) if stand else (0, 0, -math.pi / 2)):
        m.cyl(r, r, L * .78, 6, mat='paint', tint=tint)
        m.cyl(r * 1.06, r * 1.06, L * .52, 6, cap=False, pos=(0, L * .12, 0), mat='paint', tint=mix(tint, WHITE, .38))
        for y in (.56,): m.cyl(r * 1.09, r * 1.09, L * .035, 6, cap=False, pos=(0, L * y, 0), mat='paint', tint=DARK)
        m.lathe([(r, L * .78), (r * .82, L * .8), (0, L)], 6, mat='paint', tint=tint)

def pencil(m, L=2.6, r=.09, tint=YELLOW):
    """A sharpened pencil lying along x."""
    with m.at((-L / 2, r, 0), (0, 0, -math.pi / 2)):
        m.cyl(r, r, L * .8, 6, mat='paint', tint=tint)
        m.cyl(r, r * .3, L * .14, 6, pos=(0, L * .8, 0), mat='wood', tint='#f0c898'); m.cyl(r * .3, 0, L * .06, 6, pos=(0, L * .94, 0), mat='paint', tint=DARK)
        m.cyl(r * 1.08, r * 1.08, L * .06, 8, pos=(0, -L * .06, 0), mat='paint', tint='#c8ccd4'); m.cyl(r, r, L * .07, 8, pos=(0, -L * .13, 0), mat='paint', tint='#f08a9a')

def crayon_cup(m, seed=2):
    """A tin pot bristling with crayons and pencils."""
    rng = random.Random(seed)
    m.lathe([(0, 0), (.45, 0), (.52, .9), (.56, .95), (.5, .97), (.46, .9), (0, .88)], 14, mat='paint', tint=BLUE)
    m.lathe([(.495, .35), (.515, .6)], 14, mat='paint', tint=YELLOW)
    for i in range(8):
        a = i * 2.4; d = .1 + .18 * (i % 3) / 2
        with m.at((math.cos(a) * d, .55, math.sin(a) * d), (math.sin(a) * .22, 0, -math.cos(a) * .22)): crayon(m, 1.1 + rng.random() * .4, .08, BRIGHT[i % 6], stand=True)

def marble(m, r=.14, tint=BLUE):
    """A glass marble with a glint."""
    m.ball(r, 7, pos=(0, r, 0), mat='paint', tint=tint)
    m.ball(r * .22, 4, pos=(-r * .4, r * 1.62, r * .55), mat='glow', tint=(1.3, 1.3, 1.3))

def die(m, s=.5, tint=WHITE, pip=DARK):
    """A six-sided die."""
    m.box((s, s, s), (0, s / 2, 0), mat='paint', tint=tint, bevel=s * .14)
    faces = [((0, s + .004, 0), (-math.pi / 2, 0, 0), [(0, 0), (-1, -1), (1, 1)]), ((0, s / 2, s / 2 + .004), (0, 0, 0), [(-1, 1), (1, -1)]),
             ((s / 2 + .004, s / 2, 0), (0, math.pi / 2, 0), [(-1, -1), (-1, 1), (1, -1), (1, 1)]), ((-s / 2 - .004, s / 2, 0), (0, -math.pi / 2, 0), [(0, 0)])]
    for p, r, pips in faces:
        with m.at(p, r):
            for x, y in pips: m.prism([(math.cos(a) * s * .085 + x * s * .22, math.sin(a) * s * .085 + y * s * .22) for a in np.linspace(0, TAU, 6)[:-1]], .012, mat='paint', tint=pip, bevel=0)

def button(m, r=.25, tint=RED):
    """A big four-hole button lying flat."""
    m.lathe([(0, 0), (r * .92, 0), (r, .04), (r * .76, .09), (r * .68, .055), (0, .055)], 9, mat='paint', tint=tint)
    for x in (-1, 1):
        for z in (-1, 1): m.cyl(r * .1, r * .1, .012, 4, pos=(x * r * .2, .055, z * r * .2), mat='paint', tint=DARK)

def brick(m, tint=RED, nx=4, nz=2, u=.24):
    """A plain studded building brick."""
    w, d, h = nx * u, nz * u, u * 1.2
    m.box((w - .01, h, d - .01), (0, h / 2, 0), mat='paint', tint=tint, bevel=.02)
    for i in range(nx):
        for j in range(nz): m.cyl(u * .3, u * .3, u * .2, 6, pos=((i + .5) * u - w / 2, h, (j + .5) * u - d / 2), mat='paint', tint=tint)

def brickpile(m, seed=3):
    """A little half-built tower of bricks with strays round it."""
    rng = random.Random(seed); y = 0
    for i in range(4):
        with m.at((rng.uniform(-.1, .1), y, 0), (0, rng.uniform(-.12, .12), 0)): brick(m, BRIGHT[(i + seed) % 6], 4 if i % 2 == 0 else 2)
        y += .288
    for i in range(3):
        with m.at((rng.uniform(.7, 1.3) * (1 if i % 2 else -1), 0, rng.uniform(-.6, .7)), (0, rng.random() * 3, 0)): brick(m, BRIGHT[(i * 2 + seed) % 6], 2 + 2 * (i % 2))

def dominoes(m, n=9, bend=.9, gap=.42, fallen=3):
    """A curving row of dominoes, the last few toppled."""
    x, z, a = 0.0, 0.0, 0.0
    for i in range(n):
        lean = 0 if i < n - fallen else min(1.15, .35 + .4 * (i - (n - fallen)))
        with m.at((x, 0, z), (0, -a, 0)):
            with m.at((0, 0, 0), (-lean, 0, 0)):
                m.box((.36, .72, .11), (0, .36, 0), mat='paint', tint=WHITE, bevel=.025)
                for fz in (.058,):
                    m.box((.3, .022, .008), (0, .36, fz), mat='paint', tint=DARK, bevel=0)
                    for k in range(1 + i % 3): m.box((.06, .06, .008), (-.08 + .08 * k, .55 - .04 * k, fz), mat='paint', tint=DARK, bevel=.0)
                    for k in range(1 + (i * 2) % 3): m.box((.06, .06, .008), (-.08 + .08 * k, .12 + .04 * k, fz), mat='paint', tint=DARK, bevel=.0)
        a += bend / n; x += math.sin(a) * gap; z -= math.cos(a) * gap

def teddy(m, s=1.0, tint='#c8813f'):
    """A big friendly teddy sitting on the floor, facing +z: the landmark."""
    pale = '#f4d8a8'; fur = dict(mat='fur', tile=1.1)
    with m.at(scale=s):
        m.ball(1.0, 14, (1.05, 1.15, .9), (0, 1.15, 0), tint=tint, **fur)
        m.ball(.62, 14, (1, 1.1, .45), (0, 1.05, .68), tint=pale, **fur)                      # tummy patch
        for sx in (-1, 1):
            with m.at((sx * .72, .42, .55), (0, sx * .42, 0)):                                  # legs stick out forwards
                m.ball(.44, 10, (1, .95, 1.75), (0, 0, .28), tint=tint, **fur)
                m.ball(.36, 10, (1, 1.05, .35), (0, .03, 1.0), tint=pale, **fur)
                for k in range(3): m.ball(.085, 6, (1, 1, .5), ((k - 1) * .17, .27, 1.09), tint='#e8a878', **fur)
                m.ball(.15, 8, (1.2, 1, .4), (0, -.02, 1.13), tint='#e8a878', **fur)
            with m.at((sx * 1.02, 1.65, .15), (-.55, 0, sx * .5)):                              # arms
                m.ball(.34, 10, (1, 1.95, 1), (0, -.28, 0), tint=tint, **fur)
                m.ball(.2, 8, (1, 1, .4), (0, -.7, .3), tint=pale, **fur)
        with m.at((0, 2.85, .1), (.08, 0, .06)):                                                # head
            m.ball(.92, 18, (1.08, .98, .95), tint=tint, **fur)
            for sx in (-1, 1):
                m.ball(.38, 10, (1, 1, .55), (sx * .78, .68, -.05), tint=tint, **fur)
                m.ball(.23, 10, (1, 1, .4), (sx * .77, .66, .16), tint=pale, **fur)
                m.ball(.135, 10, (1, 1.15, .6), (sx * .34, .16, .82), mat='paint', tint='#1c0f0c')
                m.ball(.042, 6, pos=(sx * .34 - .045, .22, .93), mat='glow', tint=(1.5, 1.5, 1.4))
                m.tube([(sx * .5, .4, .76), (sx * .34, .45, .82), (sx * .18, .4, .83)], [.012, .035, .012], 5, 'paint', '#6a3c1c')
                m.ball(.14, 8, (1.2, .8, .25), (sx * .6, -.16, .71), tint='#e8906a', **fur)    # rosy cheeks
            m.ball(.44, 14, (1.05, .82, .85), (0, -.25, .68), tint=pale, **fur)
            m.ball(.15, 10, (1.35, .9, .8), (0, -.08, 1.06), mat='paint', tint='#2c1610')
            m.tube([(0, -.18, 1.08), (0, -.34, 1.05)], .022, 5, 'paint', '#3a1c14')
            m.tube([(-.22, -.33, .99), (-.1, -.44, 1.03), (0, -.34, 1.05), (.1, -.44, 1.03), (.22, -.33, .99)], .024, 5, 'paint', '#3a1c14')
        # bow tie
        for sx in (-1, 1): m.prism([(0, 0), (sx * .55, .26), (sx * .62, -.02), (sx * .55, -.3)], .14, (0, 2.02, .92), mat='paint', tint=RED, bevel=.05)
        m.ball(.14, 10, pos=(0, 2.01, .98), mat='paint', tint='#b82a2a')

def robot(m, s=1.0):
    """A clockwork tin robot with a key in its back."""
    with m.at(scale=s):
        silver, teal = '#b8c4d0', '#35a8b0'
        for sx in (-1, 1):
            m.box((.42, .2, .6), (sx * .32, .1, .08), mat='paint', tint=RED, bevel=.08)
            m.cyl(.13, .13, .62, 8, pos=(sx * .32, .18, 0), mat='paint', tint=silver)
            m.tube([(sx * .62, 1.72, 0), (sx * .92, 1.35, .08), (sx * .9, 1.0, .35)], .09, 8, 'paint', silver)
            for k in (-1, 1): m.tube([(sx * .9, 1.0, .35), (sx * .9 + k * .12, .86, .45), (sx * .9 + k * .05, .76, .5)], .05, 6, 'paint', RED)
            m.ball(.15, 8, pos=(sx * .64, 1.72, 0), mat='paint', tint=RED)
        m.box((1.1, 1.15, .75), (0, 1.36, 0), mat='paint', tint=teal, bevel=.12)
        m.box((.72, .5, .05), (0, 1.45, .39), mat='paint', tint=CREAM, bevel=.02)
        for k, c in enumerate((RED, YELLOW, GREEN)): m.ball(.075, 8, (1, 1, .6), (-.2 + k * .2, 1.08, .4), mat='glow', tint=[v * 1.3 for v in col(c)])
        m.tube([(-.22, 1.34, .43), (.14, 1.6, .43)], .022, 4, 'paint', RED)
        m.cyl(.16, .16, .18, 10, pos=(0, 1.92, 0), mat='paint', tint=silver)
        m.box((.9, .68, .68), (0, 2.42, 0), mat='paint', tint=silver, bevel=.16)
        for sx in (-1, 1):
            m.cyl(.17, .17, .07, 12, pos=(sx * .2, 2.5, .33), r=(math.pi / 2, 0, 0), mat='paint', tint=teal)
            m.ball(.1, 10, (1, 1, .5), (sx * .2, 2.5, .41), mat='glow', tint=(1.8, 1.5, .5))
            m.cyl(.12, .12, .14, 10, pos=(sx * .45, 2.42, 0), r=(0, 0, -sx * math.pi / 2), mat='paint', tint=RED)
        m.box((.42, .09, .04), (0, 2.22, .35), mat='paint', tint=DARK, bevel=.01)
        for k in range(4): m.box((.022, .09, .05), (-.13 + k * .087, 2.22, .355), mat='paint', tint=silver, bevel=0)
        m.tube([(0, 2.75, 0), (0, 3.05, 0)], .03, 6, 'paint', silver); m.ball(.11, 10, pos=(0, 3.12, 0), mat='glow', tint=(2.0, .4, .25))
        m.tube([(0, 1.5, -.38), (0, 1.5, -.7)], .06, 6, 'paint', '#d8a840')
        for sy in (-1, 1): m.tube([(math.cos(a) * .17, 1.5 + sy * .2 + math.sin(a) * .17, -.72) for a in np.linspace(0, TAU, 11)], .05, 5, 'paint', '#d8a840')

def duck(m, s=1.0):
    """A rubber duck."""
    y = '#ffd21e'
    with m.at(scale=s):
        m.ball(.62, 12, (1, .78, 1.2), (0, .47, 0), mat='paint', tint=y)
        m.tube([(0, .55, -.55), (0, .75, -.82), (0, .98, -.92)], [.28, .15, .02], 9, 'paint', y)
        m.ball(.42, 10, pos=(0, 1.13, .38), mat='paint', tint=y)
        for sx in (-1, 1):
            m.ball(.34, 9, (.4, .7, 1.25), (sx * .57, .55, -.08), mat='paint', tint='#ffc010')
            m.ball(.075, 8, (.7, 1.1, 1), (sx * .2, 1.25, .73), mat='paint', tint='#181014')
            m.ball(.024, 4, pos=(sx * .2 - .02, 1.29, .8), mat='glow', tint=(1.5, 1.5, 1.5))
        m.ball(.22, 9, (1.15, .42, 1.15), (0, 1.03, .82), mat='paint', tint=ORANGE)
        m.ball(.18, 10, (1.1, .32, 1), (0, .95, .78), mat='paint', tint='#e86818')

def spintop(m, s=1.0, tilt=.3):
    """A striped tin spinning top, leaning."""
    with m.at((0, 0, 0), (0, 0, tilt), s):
        prof = [(0, 0), (.06, .05), (.2, .22), (.55, .46), (.68, .6), (.62, .74), (.36, .9), (.1, .98)]
        cs = [DARK, '#c8ccd4', RED, YELLOW, BLUE, RED, YELLOW]
        for i in range(len(prof) - 1): m.lathe([prof[i], prof[i + 1]], 16, mat='paint', tint=cs[i])
        m.cyl(.09, .07, .28, 8, pos=(0, .96, 0), mat='paint', tint='#c8ccd4'); m.ball(.13, 10, pos=(0, 1.3, 0), mat='paint', tint=RED)

def beachball(m, r=1.0):
    """A striped ball."""
    cs = [RED, WHITE, BLUE, WHITE, YELLOW, WHITE, GREEN, WHITE]
    prof = [(math.sin(math.pi * i / 8) * r, -math.cos(math.pi * i / 8) * r) for i in range(9)]
    with m.at((0, r, 0), (.35, .4, .2)):
        for k in range(8):
            with m.at(r=(0, k * TAU / 8, 0)): m.lathe(prof, 3, turns=1 / 8, mat='paint', tint=cs[k])
        for sy in (-1, 1): m.ball(r * .16, 10, (1, .3, 1), (0, sy * r * .99, 0), mat='paint', tint=WHITE)

def jackbox(m, s=1.0):
    """Jack-in-the-box, sprung: a jolly clown head on a spring."""
    with m.at(scale=s):
        m.box((1.3, 1.2, 1.3), (0, .6, 0), mat='paint', tint=PURPLE, bevel=.06)
        for ry in (0, math.pi / 2, -math.pi / 2):
            with m.at((0, .6, 0), (0, ry, 0)):
                m.box((1.0, .9, .03), (0, 0, .66), mat='paint', tint=YELLOW, bevel=.01); m.prism(star_poly(.33), .04, (0, 0, .69), mat='paint', tint=RED, bevel=.01)
        with m.at((0, 1.2, -.66), (-1.9, 0, 0)): m.box((1.3, .1, 1.3), (0, 0, .66), mat='paint', tint=RED, bevel=.03)
        m.tube([(math.cos(a) * .24, 1.2 + a / TAU * .2, math.sin(a) * .24) for a in np.linspace(0, TAU * 4, 29)], .035, 3, 'paint', '#c8ccd4')
        with m.at((0, 2.45, .05), (0, 0, -.18)):
            m.ball(.5, 16, mat='paint', tint='#ffd8b8')
            for sx in (-1, 1):
                m.ball(.07, 8, pos=(sx * .17, .1, .46), mat='paint', tint=DARK); m.ball(.11, 8, (1, .7, .3), (sx * .3, -.1, .42), mat='paint', tint='#f08070')
                for k in range(3): m.ball(.17, 5, pos=(sx * (.48 + .04 * (k == 1)), .18 - k * .2, -.05), mat='paint', tint=ORANGE)
            m.ball(.12, 10, pos=(0, -.04, .52), mat='paint', tint=RED)
            m.tube([(-.24, -.2, .43), (-.1, -.3, .47), (.1, -.3, .47), (.24, -.2, .43)], .035, 5, 'paint', '#b82a30')
            m.cyl(.34, 0, .75, 12, pos=(0, .4, 0), mat='paint', tint=BLUE); m.ball(.11, 8, pos=(0, 1.17, 0), mat='paint', tint=YELLOW)
            for k in range(10): a = k * TAU / 10; m.ball(.15, 5, (1, .5, 1), (math.cos(a) * .36, -.48, math.sin(a) * .36), mat='paint', tint=WHITE if k % 2 else GREEN)

def xylophone(m, s=1.0):
    """A rainbow xylophone with its beater."""
    with m.at(scale=s):
        cs = [RED, ORANGE, YELLOW, GREEN, '#35b8b0', BLUE, PURPLE, '#e85a9a']
        for i, c in enumerate(cs):
            x = -1.05 + i * .3; L = 1.35 - i * .09
            m.box((.24, .09, L), (x, .25, 0), mat='paint', tint=c, bevel=.025)
            for sz in (-1, 1): m.ball(.035, 4, (1, .6, 1), (x, .31, sz * (L / 2 - .1)), mat='paint', tint='#e0e4ea')
        for sz in (-1, 1): m.tube([(-1.3, .14, sz * .55), (1.25, .14, sz * .25)], .08, 8, 'wood', '#e8b878')
        m.tube([(-.3, .09, .95), (.75, .4, .5)], .035, 6, 'wood', '#f0d0a0'); m.ball(.13, 10, pos=(.8, .42, .48), mat='paint', tint=RED)

def plane(m, s=1.0, bank=.25, tint=WHITE):
    """A paper aeroplane in flight, nose towards -x."""
    with m.at(r=(bank, 0, .08), scale=s):
        nose = (-1.3, 0, 0)
        for sg in (-1, 1):
            for tri, t in (([nose, (1.0, .12, sg * .95), (.8, .06, sg * .08)], tint), ([nose, (.8, .06, sg * .08), (.85, -.38, 0)], '#dfe4ee')):
                V = np.array(tri, float); n = np.cross(V[1] - V[0], V[2] - V[0]); n /= np.linalg.norm(n)
                if n[1] < 0: n = -n
                m.add(V, [n] * 3, [[0, 1, 2]], 'paint', t); m.add(V, [-n] * 3, [[0, 1, 2]], 'paint', t)

def bunting(m, a=(0, 6, 0), b=(8, 6, 0), drop=1.0, n=14):
    """A string of party flags between two points."""
    a, b = np.array(a, float), np.array(b, float)
    pts = [a + (b - a) * t - np.array((0, drop * 4 * t * (1 - t), 0)) for t in np.linspace(0, 1, n + 1)]
    m.tube(pts, .03, 3, 'paint', CREAM, caps=False)
    for i in range(n):
        p, q = pts[i], pts[i + 1]; c = (p + q) / 2; d = (q - p) * .36
        V = [c - d, c + d, c + (0, -.55, 0)]; nn = np.cross(V[1] - V[0], V[2] - V[0]); nn /= np.linalg.norm(nn)
        if nn[2] < 0: nn = -nn
        m.add(V, [nn] * 3, [[0, 1, 2]], 'paint', BRIGHT[i % 6], sway=[0, 0, .15])

def track(m, r=2.2):
    """Flat toy railway ring lying on the mat (under 0.015 high)."""
    for i in range(26):
        a = i * TAU / 26
        m.box((.56, .006, .11), (math.cos(a) * r, .004, math.sin(a) * r), (0, -a, 0), mat='wood', tint='#c8955c', bevel=0)
    for rr in (r - .17, r + .17):
        def f(u, v, rr=rr): a = u * TAU; q = rr + (v - .5) * .05; return (math.cos(a) * q, .014, math.sin(a) * q)
        sheet(m, f, 40, 1, 'paint', '#7a8494', face=(0, 1, 0))

# ---- furniture ---------------------------------------------------------------------------------------------------------
def bed(m, w=9.0, L=13.0, seed=5):
    """The giant bed: wooden posts, patchwork quilt, pillow. Headboard at -z, origin in the middle on the floor."""
    rng = random.Random(seed); wood = '#d89458'
    for sx in (-1, 1):
        for sz, h in ((-1, 8.4), (1, 5.2)):
            m.cyl(.42, .36, h, 10, pos=(sx * w / 2, 0, sz * L / 2), mat='wood', tint=wood)
            m.ball(.6, 12, pos=(sx * w / 2, h + .4, sz * L / 2), mat='wood', tint=wood)
    for sz, h, y in ((-1, 3.8, 5.2), (1, 1.8, 3.3)):
        sbox(m, (w, h, .4), (0, y, sz * L / 2), 'wood', '#e0a466', 1.5)
        m.tube([(-w / 2, y + h / 2, sz * L / 2), (-w / 4, y + h / 2 + .55, sz * L / 2), (0, y + h / 2 + .8, sz * L / 2), (w / 4, y + h / 2 + .55, sz * L / 2), (w / 2, y + h / 2, sz * L / 2)], .24, 8, 'wood', wood)
    for sx in (-1, 1): sbox(m, (.45, 1.0, L - .6), (sx * w / 2, 2.0, 0), 'wood', wood, 2.0)
    sbox(m, (w - .5, 1.3, L - .5), (0, 3.0, 0), 'fur', WHITE, 2.0)
    # patchwork quilt: one little sheet per patch so each has its own colour
    cols = ['#e86a5a', '#4a90cc', '#f4c24a', '#6cb474', '#f2e2c4', '#b084c8', '#f09a58']
    nx, nz = 6, 7; W2 = w / 2 + .12
    def drape(x, z):
        over = max(0, abs(x) - W2 * .86) / (W2 * .14 + 1e-6)
        return (x * (1.03 if over else 1), 3.78 + .12 * math.sin(x * 2.2) * math.sin(z * 1.7) - 2.1 * min(1, over) ** 2, z)
    xs = [-W2 - .15, -W2 * .86] + list(np.linspace(-W2 * .86, W2 * .86, nx + 1))[1:-1] + [W2 * .86, W2 + .15]
    zs = np.linspace(-L / 2 + 3.2, L / 2 - .25, nz + 1)
    for i in range(len(xs) - 1):
        for j in range(nz):
            c = cols[(i * 3 + j * 2 + rng.randrange(2)) % len(cols)]
            sheet(m, lambda u, v: drape(xs[i] + (xs[i + 1] - xs[i]) * u, zs[j] + (zs[j + 1] - zs[j]) * v), 2, 2, 'fur', c, face=(0, 1, 0), tile=1.2)
    sheet(m, lambda u, v: ((u - .5) * w * 1.0, 3.86 + .28 * math.sin(math.pi * v), -L / 2 + 2.5 + v * .9), 10, 4, 'fur', WHITE, face=(0, 1, 0))
    m.ball(1.0, 18, (w * .36, .75, 1.25), (0, 4.15, -L / 2 + 1.55), mat='fur', tint='#fff6e6')

def bookshelf(m, w=7.0, h=13.0, d=2.0, seed=7):
    """Tall bookshelf full of books and a few toys, facing +z."""
    rng = random.Random(seed); wood = '#c8844c'
    sbox(m, (w, h, .2), (0, h / 2, -d / 2), 'wood', '#a86c40', 2.6)
    for sx in (-1, 1): sbox(m, (.35, h, d), (sx * w / 2, h / 2, 0), 'wood', wood, 2.6)
    shelf = [.6, 3.2, 5.9, 8.6, 11.3, h]
    for y in shelf: sbox(m, (w, .28, d), (0, y, 0), 'wood', wood, 2.4)
    sbox(m, (w + .6, .4, d + .3), (0, h + .3, 0), 'wood', '#e0a060', 3)
    cols = ['#d9483c', '#2f6fb8', '#f0b428', '#3c9a5c', '#8a54a8', '#e87838', '#f0e2c4', '#2a9aa8']
    for si, y in enumerate(shelf[:-1]):
        x = -w / 2 + .3; base = y + .14; toy_at = rng.uniform(-1.5, 1.8)
        while x < w / 2 - .6:
            if abs(x - toy_at) < .4:
                kind = (si + int(seed)) % 4
                with m.at((x + .8, base, .2)):
                    if kind == 0: block(m, 1.15, BLUE, 'B')
                    elif kind == 1: duck(m, .9)
                    elif kind == 2: beachball(m, .7)
                    else: spintop(m, 1.1, 0)
                x += 1.75; toy_at = 99; continue
            bw, bh = rng.uniform(.35, .65), rng.uniform(1.5, 2.3); lean = -.22 if rng.random() < .08 else 0
            bw = min(bw, w / 2 - .3 - x); c = rng.choice(cols)
            m.box((bw, bh, d * .72), (x + bw / 2 - lean * .8, base + bh / 2, .05), (0, 0, lean), mat='paint', tint=c, bevel=.04)
            for k in (.8,): m.box((bw + .015, .09, .02), (x + bw / 2 - lean * (.8 + bh * (.5 - k)), base + bh * k, .05 + d * .36), (0, 0, lean), mat='paint', tint=CREAM, bevel=0)
            x += bw + .02 + (.5 if lean else 0)

def toychest(m, w=4.6, seed=4):
    """An open toy chest with things spilling out."""
    rng = random.Random(seed)
    sbox(m, (w, 2.4, 2.6), (0, 1.2, 0), 'wood', '#d8584a', 1.0)
    for y in (.15, 2.35): m.box((w + .14, .28, 2.75), (0, y, 0), mat='wood', tint=CREAM, bevel=.08)
    for sx in (-1, 1): m.box((.3, 2.4, 2.75), (sx * w / 2, 1.2, 0), mat='wood', tint=CREAM, bevel=.08)
    m.prism(star_poly(.75), .1, (0, 1.25, 1.34), mat='paint', tint=YELLOW, bevel=.03)
    for sx in (-1, 1): m.prism(star_poly(.38), .08, (sx * 1.45, 1.25, 1.33), mat='paint', tint=BLUE, bevel=.02)
    with m.at((0, 2.45, -1.35), (-1.85, 0, 0)): sbox(m, (w + .1, .3, 2.7), (0, 0, 1.35), 'wood', '#c84a40', 1.0)
    with m.at((-1.3, 1.9, .1), (0, .3, .15)): beachball(m, .8)
    m.light((1.5, 3.2, 4.5), '#ffd8a8', 70, .8)                                   # keeps the painted front from going dull
    with m.at((.3, 1.9, -.2), (-.1, -.2, -.12)): block(m, 1.1, GREEN, 'C')
    with m.at((1.5, 2.0, .1), (0, 0, -.35)): crayon(m, 2.0, .18, ORANGE, stand=True)
    m.tube([(.9, 2.2, .5), (1.2, 3.5, .7), (1.8, 3.9, .8)], .09, 7, 'wood', '#e8b878'); m.ball(.34, 10, pos=(1.85, 3.95, .8), mat='paint', tint=BLUE)

def nightstand(m, seed=1):
    """Bedside table with a lit lamp."""
    wood = '#d89458'
    sbox(m, (3.2, .35, 2.6), (0, 3.0, 0), 'wood', '#e8ac70', .9)
    sbox(m, (2.8, 1.1, 2.3), (0, 2.3, 0), 'wood', wood, .9)
    m.ball(.16, 10, pos=(0, 2.3, 1.22), mat='paint', tint='#e8c050')
    for sx in (-1, 1):
        for sz in (-1, 1): m.cyl(.16, .2, 2.0, 8, pos=(sx * 1.25, -.02, sz * .95), mat='wood', tint=wood)
    m.lathe([(0, 3.18), (.7, 3.18), (.75, 3.35), (.28, 3.6), (.55, 4.1), (.5, 4.5), (.16, 4.8), (.1, 5.3)], 16, mat='paint', tint=BLUE)
    m.lathe([(1.45, 4.85), (.85, 6.45)], 20, mat='glow', tint=(1.25, .85, .45))
    for y, r in ((4.85, 1.46), (6.45, .86)): m.tube([(math.cos(a) * r, y, math.sin(a) * r) for a in np.linspace(0, TAU, 21)], .06, 5, 'paint', RED)
    m.halo((0, 5.5, 0), '#ffd080', 3.4, .05); m.light((0, 4.4, 0), '#ffbe6a', 90, .5); m.light((0, 7.0, 0), '#ffbe6a', 50, .5)

def picture(m, w=3.6, h=2.8, seed=1):
    """A child's painting in a frame (flat, facing +z, origin at its centre)."""
    frame = [RED, BLUE, GREEN][seed % 3]
    for sy in (-1, 1): m.box((w + .5, .3, .2), (0, sy * h / 2, 0), mat='paint', tint=frame, bevel=.06)
    for sx in (-1, 1): m.box((.3, h - .2, .2), (sx * w / 2, 0, 0), mat='paint', tint=frame, bevel=.06)
    sheet(m, lambda u, v: ((u - .5) * w, (v - .5) * h, .0), 6, 5, 'paint', lambda u, v: '#8fd0f0' if v > .35 else '#7cc468', face=(0, 0, 1))
    def shape(poly, x, y, c, z=.05): m.prism(poly, .03, (x, y, z), mat='paint', tint=c, bevel=0)
    circ = lambda r: [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(0, TAU, 13)[:-1]]
    shape(circ(w * .1), w * .3, h * .24, YELLOW)
    if seed % 2:
        shape([(-.3, -.7), (.3, -.7), (.32, .35), (0, .8), (-.32, .35)], -w * .12, 0, WHITE); shape(circ(.14), -w * .12, .2, BLUE, .08)
        for sg in (-1, 1): shape([(0, 0), (sg * .35, -.45), (0, -.3)], -w * .12 + sg * .3, -.3, RED)
        shape([(-.2, 0), (0, -.55), (.2, 0)], -w * .12, -.72, ORANGE)
    else:
        shape([(-.7, -.5), (.7, -.5), (.7, .3), (-.7, .3)], -w * .1, -h * .14, ORANGE); shape([(-.9, 0), (.9, 0), (0, .7)], -w * .1, -h * .14 + .3, RED)
        shape([(-.18, -.35), (.18, -.35), (.18, .1), (-.18, .1)], -w * .1, -h * .2, '#7a4a30', .08)

# ---- the room ------------------------------------------------------------------------------------------------------------
FAR_WIN = (-11.0, 3.0, 1.3, 15.0)          # x0, x1, y0, y1 on the far wall
SIDE_WIN = (-7.0, 15.0, 5.0, 21.0)         # z0, z1, y0, y1 on the left wall

def _wall(m, a, b, inward, hole=None):
    """Wallpapered wall from a to b (plan points), with an optional window hole (s0, s1, y0, y1; s measured from a)."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); d = (b - a) / L
    pt = lambda s, y: (a[0] + d[0] * s, y, a[1] + d[1] * s)
    def part(s0, s1, y0, y1):
        if s1 - s0 < .01 or y1 - y0 < .01: return
        sheet(m, lambda u, v: pt(s0 + (s1 - s0) * u, y0 + (y1 - y0) * v), max(1, int((s1 - s0) / 3.6 + .5)), max(1, int((y1 - y0) / 3.4 + .5)),
              'wall', '#ffedd0', face=(inward[0], 0, inward[1]), tile=6.0)
    if hole:
        s0, s1, y0, y1 = hole
        part(0, s0, FLOOR, WALL_H); part(s1, L, FLOOR, WALL_H); part(s0, s1, FLOOR, y0); part(s0, s1, y1, WALL_H)
    else: part(0, L, FLOOR, WALL_H)
    yaw = math.atan2(-d[1], d[0])
    mid = lambda s, off: (a[0] + d[0] * s + inward[0] * off, a[1] + d[1] * s + inward[1] * off)
    for y, hh, th, c in ((FLOOR + .6, 1.2, .3, '#fff8ec'), (FLOOR + 1.3, .2, .42, '#fff8ec'), (WALL_H, .7, .6, '#fff8ec')):      # skirting and picture rail
        n = max(1, int(L / 7))
        for i in range(n):
            x, z = mid((i + .5) * L / n, th / 2); m.box((L / n + .02, hh, th), (x, y, z), (0, yaw, 0), mat='paint', tint=c, bevel=.06)

def _window(m, at, yaw, w, y0, y1, nx=3, ny=2):
    """White frame, glazing bars and deep sill; local +z faces into the room."""
    h = y1 - y0
    with m.at((at[0], 0, at[1]), (0, yaw, 0)):
        for y in (y0, y1):
            for i in range(6): m.box((w / 6 + .02, .6, .7), (-w / 2 + (i + .5) * w / 6, y, .1), mat='paint', tint=WHITE, bevel=.1)
        for k in range(nx + 1):
            x = -w / 2 + k * w / nx; th = .6 if k in (0, nx) else .28
            for j in range(4): m.box((th, h / 4 + .02, .5 if th > .4 else .2), (x, y0 + (j + .5) * h / 4, 0), mat='paint', tint=WHITE, bevel=.05)
        for k in range(1, ny):
            for i in range(4): m.box((w / 4 + .02, .26, .2), (-w / 2 + (i + .5) * w / 4, y0 + k * h / ny, 0), mat='paint', tint=WHITE, bevel=.05)
        sbox(m, (w + 1.8, .4, 1.8), (0, y0 - .35, .8), 'paint', WHITE, 2.0)

def _curtain(m, x, z, width, y0, y1, yaw=0.0, side=1, tint='#e8684a'):
    """One gathered curtain, tied back towards `side`."""
    with m.at((x, 0, z), (0, yaw, 0)):
        def f(u, v):
            y = y1 + (y0 - y1) * v
            pinch = 1 - .45 * math.exp(-((v - .68) / .16) ** 2) - .12 * v
            xx = ((u - .5) * width) * pinch + side * width * .25 * (1 - pinch)
            return (xx, y, math.sin(u * TAU * 4) * (.3 + .1 * v))
        sheet(m, f, 16, 7, 'fur', lambda u, v: mix(tint, '#ffd8a0', .1 + .1 * math.cos(u * TAU * 4)), face=(0, 0, 1), tile=2.0)
        yt = y1 + (y0 - y1) * .68
        for i in range(3): m.box((width * .2, .35, .14), (side * width * .14 + (i - 1) * width * .19, yt, .42), mat='paint', tint=YELLOW, bevel=.05)

def _room(m):
    x0, z0, x1, z1 = ROOM; wx0, wx1, wy0, wy1 = FAR_WIN; sz0, sz1, sy0, sy1 = SIDE_WIN
    _wall(m, (x0, z0), (x1, z0), (0, 1), (wx0 - x0, wx1 - x0, wy0, wy1))
    _wall(m, (x0, z1), (x0, z0), (1, 0), (z1 - sz1, z1 - sz0, sy0, sy1))
    _wall(m, (x1, z0), (x1, z1), (-1, 0))
    _wall(m, (x1, z1), (x0, z1), (0, -1))
    wc = (wx0 + wx1) / 2; ww = wx1 - wx0
    _window(m, (wc, z0), 0, ww, wy0, wy1, 3, 3)
    _window(m, (x0, (sz0 + sz1) / 2), math.pi / 2, sz1 - sz0, sy0, sy1, 3, 2)
    for sx, x in ((-1, wx0 - .5), (1, wx1 + .5)): _curtain(m, x, z0 + .9, 3.4, -.1, wy1 + 1.0, side=sx)
    for sz, z in ((1, sz0 - .7), (-1, sz1 + .7)): _curtain(m, x0 + .9, z, 3.4, sy0 - 3, sy1 + .5, math.pi / 2, side=sz)
    m.tube([(wx0 - 2.8, wy1 + 1.1, z0 + .9), (wx1 + 2.8, wy1 + 1.1, z0 + .9)], .16, 8, 'wood', '#c8844c')
    for x in (wx0 - 2.8, wx1 + 2.8): m.ball(.35, 10, pos=(x, wy1 + 1.1, z0 + .9), mat='wood', tint='#e0a060')
    # the garden beyond the far window: soft hills and round trees in the evening sun
    rng = random.Random(9)
    for i in range(7):
        x = wx0 - 6 + i * 4.2 + rng.uniform(-1, 1); r = rng.uniform(2.0, 3.2)
        m.blob(r, 1, .22, 2.2, (1, .85, 1), (x, rng.uniform(.6, 2.2), z0 - 9 - rng.uniform(0, 3)), mat='paint', tint='#6aa050', tint2='#d8d870', seed=i + 3)
    for i in range(4):
        m.blob(6, 1, .15, 1.2, (1.4, .45, .5), (wx0 - 5 + i * 8, -1.5, z0 - 8), mat='paint', tint='#78a85a', tint2='#c8cc68', seed=i + 20)
    # things on the far sill
    with m.at((wx0 + 2.2, wy0, z0 + 1.0)): crayon_cup(m, 4)

# ---- the toy train (mover) -----------------------------------------------------------------------------------------------
def _wheel(m, x, y, z, r, tint=RED):
    with m.at((x, y, z), (0, 0, -math.pi / 2 if x > 0 else math.pi / 2)):
        m.cyl(r, r, .055, 12, mat='paint', tint=tint); m.cyl(r * .36, r * .3, .075, 8, mat='paint', tint=YELLOW)

def train(m, mover=None):
    """Loco and two carriages, each built round its collision box; they run towards their own -z."""
    cars = mover['parts']
    for i, p in enumerate(cars):
        w, h, l = p['box']; base = -h - .026                                  # base = rail height in the car's own space
        with m.at(p['at'], (0, p.get('rotY', 0), 0)):
            if i == 0:
                m.box((w * 2 - .06, .09, l * 2), (0, base + .17, 0), mat='paint', tint=DARK, bevel=.02)
                with m.at((0, base + .38, .05), (-math.pi / 2, 0, 0)):                                # boiler, along -z
                    m.cyl(.17, .17, .4, 14, mat='paint', tint=GREEN)
                    for y in (.08, .28): m.cyl(.178, .178, .04, 14, cap=False, pos=(0, y, 0), mat='paint', tint=YELLOW)
                    m.cyl(.178, .178, .05, 14, pos=(0, .4, 0), mat='paint', tint=RED)
                m.ball(.06, 8, (1, 1, .7), (0, base + .4, -.42), mat='glow', tint=(2.4, 1.9, .9))
                m.lathe([(.055, base + .52), (.05, base + .62), (.1, base + .72), (.1, base + .75), (0, base + .75)], 10, pos=(0, 0, -.25), mat='paint', tint=DARK)
                m.ball(.075, 10, (1, .9, 1), (0, base + .56, -.04), mat='paint', tint=YELLOW)
                m.box((w * 2 - .04, .44, .28), (0, base + .43, .24), mat='paint', tint=RED, bevel=.03)
                for sx in (-1, 1): m.box((.02, .17, .16), (sx * (w - .015), base + .5, .24), mat='glow', tint=(1.3, 1.0, .55), bevel=0)
                m.box((.14, .14, .02), (0, base + .54, .09), mat='glow', tint=(1.3, 1.0, .55), bevel=0)
                m.box((w * 2 + .04, .07, .38), (0, base + .68, .24), mat='paint', tint=BLUE, bevel=.03)
                m.prism([(-.21, 0), (.21, 0), (0, .1)], .14, (0, base + .12, -l + .02), mat='paint', tint=YELLOW, bevel=.015)
                for sx in (-1, 1):
                    for z, r in ((-.27, .09), (-.05, .09), (.23, .13)): _wheel(m, sx * (w - .04), base + r, z, r)
                    m.tube([(sx * (w + .045), base + .09, -.27), (sx * (w + .045), base + .12, .23)], .016, 5, 'paint', '#d8dce4')
                m.emitter('smoke', (0, base + .8, -.25), n=7, spread=.04, size=.2, rise=.7)
            else:
                body = BLUE if i == 1 else YELLOW
                m.box((w * 2 - .08, .06, l * 2), (0, base + .13, 0), mat='paint', tint=DARK, bevel=.015)
                m.box((w * 2 - .02, .05, l * 2 - .04), (0, base + .18, 0), mat='paint', tint=body, bevel=.01)
                for sx in (-1, 1): m.box((.04, .18, l * 2 - .04), (sx * (w - .03), base + .28, 0), mat='paint', tint=body, bevel=.012)
                for sz in (-1, 1): m.box((w * 2 - .02, .18, .04), (0, base + .28, sz * (l - .04)), mat='paint', tint=RED, bevel=.012)
                for sx in (-1, 1):
                    m.prism(star_poly(.07), .012, (sx * w, base + .28, 0), (0, math.pi / 2, 0), mat='paint', tint=WHITE, bevel=0)
                    for z in (-l * .55, l * .55): _wheel(m, sx * (w - .045), base + .09, z, .09)
                if i == 1:                                                    # cargo of tiny blocks
                    for k, (x, y, z) in enumerate(((-.08, .2, -.15), (.09, .2, .04), (-.06, .2, .2), (.0, .36, -.05))):
                        with m.at((x, base + y, z), (0, k * .7, 0)): m.box((.16, .16, .16), (0, .08, 0), mat='paint', tint=BRIGHT[(k * 2) % 6], bevel=.015)
                else:                                                         # two peg people
                    for z, c in ((-.13, RED), (.13, GREEN)):
                        m.cyl(.085, .055, .2, 10, pos=(0, base + .2, z), mat='paint', tint=c); m.ball(.075, 10, pos=(0, base + .46, z), mat='paint', tint='#f4cc9c')
                        for sx in (-1, 1): m.ball(.012, 4, pos=(sx * .028, base + .47, z - .07), mat='paint', tint=DARK)
                m.tube([(0, base + .14, -l), (0, base + .14, -l - .12)], .022, 5, 'paint', '#d8dce4')

PROPS = {f.__name__: f for f in (block, blocks, crayon, pencil, crayon_cup, marble, die, button, brick, brickpile, dominoes, teddy, robot, duck, spintop, beachball, jackbox, xylophone,
                                 plane, bunting, track, bed, bookshelf, toychest, nightstand, picture, train)}

# ---- what every hole gets automatically -------------------------------------------------------------------------------
def _sweep(m, path, section, tints):
    """Sweep a closed cross-section [(side, up)] along a path, flat shaded, colour changing every few steps."""
    P = np.array(path, float); T = np.gradient(P, axis=0); S = np.cross(T, (0, 1, 0)); S /= np.maximum(1e-9, np.linalg.norm(S, axis=1))[:, None]
    n = len(section)
    for k in range(n):
        (a0, b0), (a1, b1) = section[k], section[(k + 1) % n]
        e = np.array((a1 - a0, b1 - b0)); e /= np.linalg.norm(e); nn = (-e[1], e[0])
        v, nv, c, f = [], [], [], []
        for i in range(len(P) - 1):
            b = len(v); tint = col(tints[(i // 6) % len(tints)])
            for j in (i, i + 1):
                for a, up in ((a0, b0), (a1, b1)): v.append(P[j] + S[j] * a + (0, up, 0)); nv.append(S[j] * nn[0] + (0, nn[1], 0)); c.append(tint)
            f.append([b, b + 1, b + 3, b + 2])
        m.add(v, nv, f, 'paint', np.array(c))

def _marble_run(m, ctx, rail):
    """A lift tower and an open chute following a rail's path, standing on stacks of blocks."""
    P = [np.array(p, float) for p in rail['path']]; low, top = P[0], P[1]
    cx, cz = (low[0] + top[0]) / 2, (low[2] + top[2]) / 2
    for i, (sx, sz) in enumerate(((-.23, -.23), (.23, -.23), (-.23, .23), (.23, .23))):
        x, z = cx + sx, cz + sz
        with m.at((x, FLOOR, z)):
            m.cyl(.05, .05, 2.29, 8, pos=(0, .36, 0), mat='paint', tint=BRIGHT[i]); m.cyl(.05, 0, .16, 8, pos=(0, 2.65, 0), mat='wood', tint='#f0c898'); m.cyl(.018, 0, .06, 6, pos=(0, 2.76, 0), mat='paint', tint=BRIGHT[i])
    for y in (.75, 1.5):
        for sx in (-.3, .3): m.box((.035, .06, .56), (cx + sx, y, cz), mat='wood', tint='#e8b878', bevel=.012)
    m.box((.66, .34, .66), (cx, FLOOR + .165, cz), mat='paint', tint=BLUE, bevel=.05)
    for sz in (-1, 1): m.prism(star_poly(.11), .02, (cx, FLOOR + .17, cz + sz * .335), mat='paint', tint=YELLOW, bevel=0)
    for sx in (-.3, .3): m.box((.035, .06, .56), (cx + sx, 2.3, cz), mat='wood', tint='#e8b878', bevel=.012)
    with m.at((cx - .23, 2.6, cz + .23)):                                     # a little flag on top
        m.tube([(0, 0, 0), (0, .45, 0)], .016, 5, 'wood', '#e8b878')
        m.add([(0, .45, 0), (0, .23, 0), (.34, .34, 0)], [(0, 0, 1)] * 3, [[0, 1, 2]], 'paint', RED, sway=[0, 0, .2])
    # the chute: floor just under the ball, low sides so the marble stays in view
    path = P[1:]
    sec = [(-.165, -.055), (-.165, .08), (-.125, .085), (-.115, -.008), (.115, -.008), (.125, .085), (.165, .08), (.165, -.055)]
    _sweep(m, path, sec, [RED, YELLOW, BLUE, GREEN])
    end, prev = path[-1], path[-2]
    # arch where the ball goes through the wall into the tower
    ax, az = rail['entry'][0], rail['entry'][2]
    wx = ax - .54
    for sz in (-.25, .25): m.box((.16, .5, .1), (wx, .25, az - .05 + sz), mat='paint', tint=RED, bevel=.02)
    m.tube([(wx, .5 + math.sin(a) * .2, az - .05 - math.cos(a) * .25) for a in np.linspace(0, math.pi, 9)], .065, 8, 'paint', YELLOW)
    # supports: stacks of little blocks wherever there is room beside the course
    cum = np.concatenate([[0], np.cumsum([np.linalg.norm(b - a) for a, b in zip(path, path[1:])])]); k = 0
    for s in np.arange(1.15, cum[-1] - .2, 1.55):
        i = min(len(path) - 2, int(np.searchsorted(cum, s)) - 1); t = (s - cum[i]) / max(1e-6, cum[i + 1] - cum[i]); q = path[i] + (path[i + 1] - path[i]) * t
        if ctx.dist([[q[0], q[2]]])[0] < .42: continue
        topy = q[1] - .055; n = max(1, int((topy - FLOOR) / .55)); hh = (topy - FLOOR) / n
        for j in range(n):
            with m.at((q[0], FLOOR + j * hh, q[2]), (0, .25 * math.sin(k * 2.1 + j * 1.7), 0)):
                c = BRIGHT[(k + j * 2) % 6]
                m.box((.36, hh, .36), (0, hh / 2, 0), mat='paint', tint=c, bevel=.035)
                m.box((.24, hh * .62, .012), (0, hh / 2, .182), mat='paint', tint=CREAM, bevel=0)
                if j % 2 == 0: m.prism(star_poly(min(.09, hh * .28)), .012, (0, hh / 2, .192), mat='paint', tint=c, bevel=0)
        k += 1
    # over the green: a slim side arm from a post outside the course carries the last stretch
    mid = path[-7]
    if ctx.dist([[mid[0], mid[2]]])[0] < .42:
        d = np.array((mid[0] - ctx.hole['cup'][0] + .3, mid[2] - ctx.hole['cup'][1])); d /= np.linalg.norm(d)
        q = np.array((mid[0], mid[2]))
        for _ in range(30):
            if ctx.dist([q])[0] > .42: break
            q = q + d * .1
        m.cyl(.09, .09, mid[1] - .06 - FLOOR, 10, pos=(q[0], FLOOR + .03, q[1]), mat='wood', tint='#e8b878')
        m.tube([(q[0], mid[1] - .08, q[1]), (mid[0], mid[1] - .08, mid[2])], .05, 8, 'wood', '#e8b878')
        m.ball(.11, 10, pos=(q[0], mid[1] - .03, q[1]), mat='paint', tint=RED)

def _pages(m, ctx):
    """Page edges and cover along both sides of a book surface, following its tent shape."""
    for s in ctx.hole['surfaces']:
        if s.get('look') != 'book': continue
        x0, x1 = min(p[0] for p in s['poly']), max(p[0] for p in s['poly']); z0, z1 = min(p[1] for p in s['poly']), max(p[1] for p in s['poly'])
        f = s['shape'][0]; zr = f['from'][1]
        def hy(z): d = min(1, abs(z - zr) / f['r']); return f['h'] * (1 - d * d * (3 - 2 * d))
        for sx, x in ((-1, x0 - .2), (1, x1 + .2)):
            zs = np.linspace(z0, z1, 21)
            for k in range(5):                                                # leaves of cream and tan
                a, b = k / 5, (k + 1) / 5
                sheet(m, lambda u, v: (x + sx * .05 * ((k % 2)), FLOOR + (hy(z0 + (z1 - z0) * u) - .02 - FLOOR) * (a + (b - a) * v), z0 + (z1 - z0) * u), 20, 1, 'paint', '#fff4d8' if k % 2 else '#e8cfa0', face=(sx, 0, 0))
            m.tube([(x + sx * .05, hy(z) + .0, z) for z in zs], .045, 6, 'paint', '#b83840')
            m.tube([(x + sx * .05, FLOOR + .03, z) for z in (z0, z1)], .05, 6, 'paint', '#b83840')
        m.tube([(x1 + .26, hy(zr), zr), (x1 + .3, .05, zr + .25), (x1 + .34, FLOOR + .02, zr + .55), (x1 + .6, FLOOR + .02, zr + .8)], .035, 5, 'paint', YELLOW)     # ribbon bookmark

def _wall_toys(m, ctx):
    """Crayon posts and little knobs at the corners of the course walls."""
    ring = ctx.foot.simplify(.05); i = 0
    for poly in getattr(ring, 'geoms', [ring]):
        P = np.array(shapely.geometry.polygon.orient(poly).exterior.coords)[:-1]
        for k in range(len(P)):
            a, b, c = P[k - 1], P[k], P[(k + 1) % len(P)]; u, v = b - a, c - b
            turn = math.atan2(u[0] * v[1] - u[1] * v[0], u @ v)
            if abs(turn) < .6: continue                                       # only real corners, not the round green
            o = np.array((u[1], -u[0])) / np.linalg.norm(u) + np.array((v[1], -v[0])) / np.linalg.norm(v); o /= np.linalg.norm(o)
            x, z = b - o * .1
            if z > ctx.hole['tee'][1] or ctx.play.contains(shapely.Point(x, z)) or any(math.hypot(x - r['entry'][0], z - r['entry'][2]) < 1.0 for r in ctx.hole.get('rails') or []): continue
            with m.at((x, -.02, z)): crayon(m, .62, .105, BRIGHT[i % 6], stand=True)
            i += 1

# footprints of the big decor, so the scatter keeps clear
KEEPOUT = {'teddy': 2.4, 'bed': 8.0, 'bookshelf': 4.2, 'toychest': 2.8, 'nightstand': 2.2, 'robot': 1.0, 'duck': .9, 'jackbox': 1.2, 'blocks': 1.4, 'brickpile': 1.5, 'xylophone': 1.6,
           'dominoes': 1.8, 'spintop': .8, 'beachball': 1.2, 'crayon_cup': .8}

def dress(m, ctx):
    rng = random.Random(41)
    _room(m); _pages(m, ctx); _wall_toys(m, ctx)
    for rail in ctx.hole.get('rails') or []:
        if rail['id'].startswith('marble'): _marble_run(m, ctx, rail)
    taken = [(d['at'][0], d['at'][-1], KEEPOUT[d['k']] * d.get('s', 1)) for d in ctx.hole.get('decor') or [] if d['k'] in KEEPOUT]
    for r in ctx.hole.get('rails') or []: taken += [(p[0], p[2], .5) for p in r['path']]
    x0, z0, x1, z1 = ctx.foot.bounds
    def spots(n, lo, hi, r):
        got = 0
        for _ in range(n * 40):
            if got >= n: return
            x, z = rng.uniform(x0 - hi, x1 + hi), rng.uniform(z0 - hi, z1 + hi); d = ctx.dist([[x, z]])[0]
            if not (lo < d < hi) or any(math.hypot(x - a, z - b) < r + c for a, b, c in taken): continue
            taken.append((x, z, r)); got += 1
            yield x, float(ctx.ground([[x, z]])[0]), z
    for i, p in enumerate(spots(8, .55, 3.2, .7)):
        with m.at(p, (0, rng.random() * 6, 0)): crayon(m, rng.uniform(1.0, 1.35), .09, BRIGHT[i % 6])
    for i, p in enumerate(spots(10, .4, 3.5, .25)):
        with m.at(p): marble(m, rng.uniform(.09, .16), BRIGHT[i % 6])
    for i, p in enumerate(spots(5, .5, 3.5, .4)):
        with m.at(p, (0, rng.random() * 6, 0)): button(m, rng.uniform(.18, .3), BRIGHT[(i + 2) % 6])
    for i, p in enumerate(spots(4, .7, 4.0, .6)):
        with m.at(p, (0, rng.random() * 6, 0)): die(m, rng.uniform(.4, .55), [WHITE, RED, BLUE][i % 3], WHITE if i % 3 else DARK)
    for i, p in enumerate(spots(5, .7, 5.0, .7)):
        with m.at(p, (0, rng.random() * 6, 0)): brick(m, BRIGHT[i % 6], 2 + 2 * (i % 2), 2)
    for i, p in enumerate(spots(3, 1.0, 5.0, 1.5)):
        with m.at(p, (0, rng.random() * 6, 0)): pencil(m, rng.uniform(2.4, 3.0), .1, [YELLOW, GREEN, RED][i % 3])
