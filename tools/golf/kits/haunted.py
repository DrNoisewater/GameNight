"""Haunted Manor kit: a storybook graveyard by moonlight. Cool blue night against warm lantern orange.

How a theme kit is laid out (copy this shape for the next theme):
  TEXTURES / MATERIALS / style / world   the look: surfaces, walls, sky, fog, moon
  terrain_height / terrain               the land round the course (ground tint paints paths, earth and moss)
  small helpers                          surf, moss, flame, stroke letters ... shared by the props
  props: name(m, **options)              built round their own origin, standing on y=0, facing +z; listed in PROPS
  movers                                 obstacle models, same size as their collision parts in the course file
  dress(m, ctx)                          scatters the world round ANY hole, keeping clear of play and of the hole's set pieces
"""
import math, random
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.ops import nearest_points
from kitlib import *

# ---- textures: fn(size) -> linear image. Neutral-ish; colour mostly comes from tints --------------------------------
def t_felt(n):
    f = tnoise(n, 128, 1, 2) * .5 + tnoise(n, 24, 2, 3) * .5
    return ramp(f, (0, '#3d7a4d'), (.5, '#4f9660'), (1, '#64ad72'))
def t_grass(n):
    b = tnoise(n, (150, 40), 3, 2); c = tnoise(n, 7, 4, 4); d = tnoise(n, 48, 13, 2)
    img = ramp(b * .55 + c * .3 + d * .15, (.12, '#1b2818'), (.5, '#35492b'), (.82, '#5d7440'))
    return np.where((d > .74)[..., None], img * 1.35, img)
def t_stone(n):
    """Mossy ashlar: rounded blocks, pits, and moss creeping out of the joints."""
    e, i = bricks(n, 4, 2, .09, .5, 5, .3); q = tnoise(n, 20, 6, 4); pit = tnoise(n, 90, 16, 2)
    img = ramp(q * .55 + i * .3 + .06, '#585f6b', '#8f97a3', '#bcc2ca') * (.3 + .7 * e)[..., None]
    img *= (1 - .35 * np.clip((pit - .68) * 6, 0, 1))[..., None]
    moss = np.clip((tnoise(n, 6, 17, 5) + (1 - e) * .22 - .6) * 7, 0, 1)[..., None]
    return img * (1 - moss) + ramp(tnoise(n, 60, 18, 3), '#2c3d22', '#5f7a3c') * moss
def t_rock(n):
    q = tnoise(n, 9, 7, 5); img = ramp(q, (.2, '#636a75'), (.55, '#9198a3'), (.85, '#c4c9d0'))
    crack = np.clip(1 - np.abs(tnoise(n, 5, 19, 5) - .5) * 55, 0, 1); img *= (1 - .45 * crack)[..., None]
    lichen = np.clip((tnoise(n, 14, 20, 4) - .66) * 9, 0, 1)[..., None]
    return img * (1 - lichen * .7) + np.array(col('#a9b58c')) * lichen * .7
def t_wood(n):
    e, i = bricks(n, 1, 6, .06, 0, 8); g = tnoise(n, (70, 5), 9, 3)
    return ramp(g * .6 + i * .4, '#453328', '#7a5a45', '#a98a70') * (.3 + .7 * e)[..., None]
def t_shingle(n):
    """Fish-scale slates, each row shading the one below."""
    y, x = np.mgrid[0:n, 0:n] / n; rows, cols = 8, 8; r = (y * rows).astype(int); fy = y * rows - r; u = (x * cols + (r % 2) * .5) % cols; fx = u - u.astype(int)
    ids = np.random.default_rng(23).random((rows, cols))[r, u.astype(int)]; lip = fy - (.78 + .2 * np.sin(fx * math.pi)); edge = np.minimum(fx, 1 - fx)
    shade = (.45 + .55 * fy) * np.where(edge < .05, .6, 1) * np.where(lip > 0, .5, 1)
    return ramp(ids * .6 + tnoise(n, 30, 24, 3) * .4, '#666a78', '#9ea3b2', '#c6c9d4') * shade[..., None]
TEXTURES = {'felt': t_felt, 'grass': t_grass, 'stone': t_stone, 'rock': t_rock, 'wood': t_wood, 'shingle': t_shingle}

# tex: texture name; clear: keep ground mist thin here (playing surfaces); glow: shines by itself; double: visible from both sides; alpha: see-through 0..1
MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'grass': dict(tex='grass'), 'stone': dict(tex='stone'), 'rock': dict(tex='rock'), 'wood': dict(tex='wood'),
    'shingle': dict(tex='shingle'),
    'paint': dict(), 'leaf': dict(double=True), 'glow': dict(glow=True), 'spirit': dict(glow=True, alpha=.66, double=True),
}

def style(ctx):
    return dict(
        surfaces={'felt': dict(mat='felt', tile=1.2), 'stone': dict(mat='rock', tile=1.5, tint='#b9c0cc'), 'sand': dict(mat='grass', tile=1, tint='#a08a70')},
        wall=dict(mat='stone', tile=1.1, tint='#c9cfdc', cap=dict(mat='rock', tile=1.3, tint='#e2e7f0')),
        base=dict(floor=-0.3, look=dict(mat='stone', tile=1.1, tint='#9aa1ad')))

def moon_dir(ctx):
    """The moon hangs low just right of the manor, so both are in shot from the tee wherever a hole puts its manor."""
    got = _decor(ctx, 'manor'); tee = ctx.hole['tee']
    az = math.atan2(got[0]['at'][0] - tee[0], tee[1] + 2.9 - got[0]['at'][-1]) + .04 if got else -.24
    return [math.sin(az) * .997, .072, -math.cos(az) * .997]
def world(ctx):
    """Light for baking (suns, ambient, lamps come from props) and the look of the sky, fog and air on the TV."""
    return dict(
        # dir = the way the light travels. Key light comes over the player's left shoulder so props face the camera lit; the second is a rim from the moon.
        suns=[dict(dir=[0.55, -0.72, -0.5], color='#b8caff', power=1.7, soft=1.2), dict(dir=[0.3, -0.45, 0.85], color='#93a8ff', power=0.9, soft=3)],
        ambient=dict(top='#3a56a0', horizon='#54509a', ground='#171c36', power=0.7),
        sky=dict(top='#060b24', mid='#1a2a66', low='#56559c', glow='#9a9be0', glowPower=1.1, stars=1, clouds=.6, cloudColor='#2b3470', moon=dict(dir=moon_dir(ctx), size=0.052, color='#fff6d8')),
        fog=dict(color='#333a78', near=18, far=90),
        live=dict(exposure=1.7, mist=dict(y=-0.04, height=.3, color='#7486c8', amount=0.24), fireflies=dict(n=34, color='#c6ff9a', y=[.3, 1.7])))

# ---- the land ------------------------------------------------------------------------------------------------------
def terrain_height(ctx, p):
    d = ctx.dist(p); k = np.clip((d - 2) / 10, 0, 1)
    return -0.16 + k * k * 1.9 * (fbm(p * .14, 3, 11) - .32) * 2 + .07 * (fbm(p * .9, 2, 5) - .5) * np.clip(d, 0, 1)

def _decor(ctx, kind): return [d for d in ctx.hole.get('decor') or [] if d['k'] == kind]
def manor_path(ctx):
    """Winding path from the course to the manor's front steps, as (N,2) points. Empty if this hole has no manor."""
    got = _decor(ctx, 'manor')
    if not got: return np.zeros((0, 2))
    d = got[0]; at = d['at']; mz = np.array([at[0], at[-1]], float); r = d.get('rotY', 0); door = mz + np.array([math.sin(r), math.cos(r)]) * 7.0 * d.get('s', 1)
    start = np.array(nearest_points(ctx.foot, Point(door))[0].coords[0]); v = door - start; L = np.linalg.norm(v)
    if L < 3: return np.zeros((0, 2))
    v /= L; side = np.array([-v[1], v[0]]); t = np.linspace(0, 1, int(L / .2))
    return start[None] + v[None] * (t * L)[:, None] + side[None] * (np.sin(t * math.tau * 1.6) * np.sin(t * math.pi) * 2.2)[:, None]

def terrain(ground, static, ctx):
    x0, z0, x1, z1 = ctx.foot.bounds; path = manor_path(ctx)
    def tint(v, n):
        p = v[:, [0, 2]]; t = np.array([1, 1.02, .95]) * (.55 + .85 * fbm(p * .35, 3, 21))[:, None]
        def blend(k, colour): 
            nonlocal t; k = np.clip(k, 0, 1)[:, None]; t = t * (1 - k) + np.array(colour) * k
        blend((fbm(p * .55, 3, 31) - .52) * 5, (.55, 1.25, .8))                             # mossy patches
        blend((fbm(p * .42, 3, 37) - .56) * 6, (1.9, 1.0, .75))                             # bare earth
        d = ctx.dist(p); blend((.55 - d) * 2 * (.4 + fbm(p * 2.2, 2, 41)), (1.7, .95, .8))  # worn strip by the walls
        if len(path):
            dd = np.min(np.linalg.norm(p[:, None] - path[None, ::3], axis=2), axis=1); blend((1.05 - dd) * 1.6, (3.1, 2.0, 1.5))
        return t
    def busy(c):                     # where the tint or the ground has detail: along the walls and the path
        near = ctx.dist(c) < 1.1
        if len(path): near |= np.min(np.linalg.norm(c[:, None] - path[None, ::3], axis=2), axis=1) < 1.0
        return near
    land_grid(ground, (x0 - 7, z0 - 7, x1 + 7, z1 + 7), .4, 3, ctx.ground, busy, 'grass', tint, tile=1.8)
    # the far land tucks in under the near land so no gap shows
    inside = lambda p, m: np.minimum(np.minimum(p[:, 0] - x0 + m, x1 + m - p[:, 0]), np.minimum(p[:, 1] - z0 + m, z1 + m - p[:, 1]))
    far = lambda c: inside(c, 4.5) < 0
    static.grid(math.floor(x0 - 60), math.floor(z0 - 60), x1 + 60, z1 + 45, 4.0, lambda p: ctx.ground(p) - .5 * np.clip(inside(p, 7.5), 0, 1), 'grass', tint_fn=tint, tile=1.8, keep=far)

# ---- helpers ---------------------------------------------------------------------------------------------------------
def land_grid(m, box, step, k, height, busy, mat, tint_fn, tile=2.0):
    """Terrain sheet with fine cells (step) where busy(xz centres) says so and k-times coarser ones elsewhere, stitched without cracks."""
    x0, z0, x1, z1 = box; S = step * k; nx, nz = math.ceil((x1 - x0) / S), math.ceil((z1 - z0) / S)
    c = np.stack([(np.arange(nx * k) + .5)[None].repeat(nz * k, 0) * step + x0, (np.arange(nz * k) + .5)[:, None].repeat(nx * k, 1) * step + z0], -1)
    fine = busy(c.reshape(-1, 2)).reshape(nz, k, nx, k).any((1, 3))
    idx, pts, faces = {}, [], []
    def v(i, j):
        if (i, j) not in idx: idx[i, j] = len(pts); pts.append((x0 + i * step, z0 + j * step))
        return idx[i, j]
    for cz in range(nz):
        for cx in range(nx):
            i, j = cx * k, cz * k
            if fine[cz, cx]:
                faces += [[v(i + a, j + b), v(i + a, j + b + 1), v(i + a + 1, j + b + 1), v(i + a + 1, j + b)] for b in range(k) for a in range(k)]; continue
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
IRON, STONE, MOSS = '#4a5266', '#b7bfce', '#62804a'
def surf(m, rings, mat, tint='#ffffff', tile=1.0, **k):
    """Smooth shell from stacked rings (R, S+1, 3) going upward round the y axis: pumpkins, the ghost, mounds."""
    V = np.array(rings, float); R, S = V.shape[:2]
    a = np.gradient(V, axis=1); b = np.gradient(V, axis=0); n = np.cross(a, b)
    out = V - V.reshape(-1, 3).mean(0); n *= np.sign((n * out).sum(-1, keepdims=True).sum((0, 1), keepdims=True) + 1e-9)
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=-1, keepdims=True))
    f = [[i * S + j, i * S + j + 1, (i + 1) * S + j + 1, (i + 1) * S + j] for i in range(R - 1) for j in range(S - 1)]
    m.add(V.reshape(-1, 3), n.reshape(-1, 3), f, mat, tint, tile=tile, **k)
def panel(m, x0, x1, y0, y1, z, mat='stone', tint='#ffffff', nx=4, ny=6, tile=.95, fn=None):
    """A finely divided sheet facing +z. Light is baked per vertex, so big flat faces (and ones with buried corners) need one. fn(u,v) -> colour."""
    u, v = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1)); P = np.stack([x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, np.full(u.shape, z)], -1).reshape(-1, 3)
    f = [[j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i] for j in range(ny) for i in range(nx)]
    if fn: tint = np.array([fn(a, b) for a, b in zip(u.ravel(), v.ravel())])
    m.add(P, np.tile([0, 0, 1.0], (len(P), 1)), f, mat, tint, tile=tile)
def flame(m, pos, size=1.0, light=7, halo=.7):
    """A candle flame: little teardrop, soft halo, warm baked light."""
    x, y, z = pos
    with m.at(pos): m.lathe([(0, 0), (.022 * size, .03 * size), (0, .1 * size)], 4, mat='glow', tint=(3.2, 1.7, .5))
    if halo: m.halo((x, y + .05 * size, z), '#ff9c3a', halo, .35)
    if light: m.light((x, y + .12 * size, z), '#ffae55', light, .05)
def bar(m, a, b, r=.015, seg=4, mat='paint', tint=IRON, **k): m.tube([a, b], r, seg, mat, tint, **k)
def curl(m, c, r, turns=1.4, a0=0, flip=1, rad=.014, tint=IRON):
    """A wrought-iron scroll in the x-y plane, spiralling in towards c."""
    t = np.linspace(0, 1, 10); a = a0 + flip * t * turns * math.tau; rr = r * (1 - .72 * t)
    m.tube(np.stack([c[0] + np.cos(a) * rr, c[1] + np.sin(a) * rr, np.full(10, c[2])], 1), rad, 3, 'paint', tint)
LETTERS = {'R': [[(0, 0), (0, 1), (.75, 1), (.85, .75), (.75, .5), (0, .5)], [(.35, .5), (.85, 0)]], 'I': [[(.4, 0), (.4, 1)], [(.15, 1), (.65, 1)], [(.15, 0), (.65, 0)]], 'P': [[(0, 0), (0, 1), (.75, 1), (.85, .75), (.75, .5), (0, .5)]]}
def carve(m, text, x, y, z, h, tint='#2b3040'):
    """Carved lettering on a +z face, centred at x, baseline y."""
    w = h * .65; gap = h * .35; x -= (len(text) * (w + gap) - gap) / 2
    for i, ch in enumerate(text):
        for line in LETTERS[ch]:
            P = [(x + i * (w + gap) + u * w, y + v * h, z) for u, v in line]
            for a, b in zip(P, P[1:]): m.tube([a, b], h * .08, 3, 'paint', tint, caps=False)
def skull(m, pos, s=1.0, tint='#d9d8cc'):
    """A small rounded carved skull, facing +z."""
    with m.at(pos, scale=s):
        m.ball(.075, 8, (1, .95, .55), (0, .02, 0), mat='rock', tint=tint)
        m.box((.08, .06, .055), (0, -.05, .004), mat='rock', tint=tint, bevel=.015)
        for q in (-1, 1): m.ball(.022, 5, (1, 1.15, .5), (q * .028, .012, .037), mat='paint', tint='#10131c')
        m.box((.014, .02, .006), (0, -.022, .04), mat='paint', tint='#10131c', bevel=0)
        m.box((.044, .008, .006), (0, -.06, .033), mat='paint', tint='#10131c', bevel=0)
def moss_patch(m, pos, r, squash=(1.3, .45, 1), sub=0): m.blob(r * (1.15 if sub == 0 else 1), sub, .5, 2.5, squash, pos, mat='grass', tint=(1.3, 2.0, .9), vary=.25)

# ---- headstones ------------------------------------------------------------------------------------------------------
def _outline(style, w, h):
    """Front outline of a headstone, base at y=0."""
    hw = w / 2
    if style == 'gothic': return [(-hw, 0), (hw, 0), (hw, h * .68), (hw * .72, h * .85), (0, h), (-hw * .72, h * .85), (-hw, h * .68)]
    if style == 'shoulder': return [(-hw, 0), (hw, 0), (hw, h * .7), (hw * .62, h * .72)] + [(hw * .62 * math.cos(a), h * .72 + h * .28 * math.sin(a)) for a in np.linspace(.25, math.pi - .25, 5)] + [(-hw * .62, h * .72), (-hw, h * .7)]
    if style == 'broken': return [(-hw, 0), (hw, 0), (hw, h * .5), (hw * .45, h * .66), (hw * .15, h * .55), (-hw * .3, h * .86), (-hw * .7, h * .78), (-hw, h * .84)]
    return [(-hw, 0), (hw, 0), (hw, h - hw * .75)] + [(hw * math.cos(a), h - hw * .75 + hw * .75 * math.sin(a)) for a in np.linspace(.3, math.pi - .3, 5)] + [(-hw, h - hw * .75)]

def _cross(post, arm, y0, a0, a1, top):
    """Outline of a cross: post half-width, arm half-length, foot, underside and top of the arms, head."""
    return [(-post, y0), (post, y0), (post, a0), (arm, a0), (arm, a1), (post, a1), (post, top), (-post, top), (-post, a1), (-arm, a1), (-arm, a0), (-post, a0)]
def tombstone(m, seed=0, style=None, s=1.0, tint=None, mound=False, bevel=.03):
    """A leaning headstone. style: round, gothic, shoulder, broken, cross, obelisk (random by seed). mound=True adds the grave."""
    R = random.Random(seed); style = style or R.choice(['round', 'round', 'gothic', 'shoulder', 'broken', 'cross'])
    tint = tint or R.choice(['#aab2c2', '#939cae', '#b9bcc0', '#8b93a8', '#a6a9b6'])
    w, h, d = R.uniform(.42, .58), R.uniform(.55, .82), R.uniform(.11, .15)
    with m.at((0, -.04, 0), (R.uniform(-.09, .07), 0, R.uniform(-.11, .11)), s):
        m.box((w * 1.3, .13, d * 2.1), (0, .05, 0), mat='rock', tint=mix(tint, '#55684a', .45), bevel=.03)
        if style == 'cross':
            m.prism(_cross(.075, w / 2, .1, h * .63, h * .78, h), d, mat='rock', tint=tint, bevel=bevel, grime=.4)
            m.lathe([(.11, 0), (.13, .02), (.11, .04)], 8, (0, h * .7 - .0, -.02), (math.pi / 2, 0, 0), 'rock', tint)
        elif style == 'obelisk':
            m.lathe([(.2, .1), (.2, .24), (.15, .27), (.09, h * 1.45), (0, h * 1.62)], 4, r=(0, math.pi / 4, 0), mat='rock', tint=tint, smooth=False)
        else:
            m.prism(_outline(style, w, h), d, mat='rock', tint=tint, bevel=bevel, tile=.8, grime=.5)
            pick = R.random()
            if pick < .4 or pick < .65 and not bevel: carve(m, 'RIP', 0, h * .42, d / 2 + .004, h * .15)
            elif pick < .65: skull(m, (0, h * .55, d / 2), .9, mix(tint, '#e8e6da', .4))
            for i in range(R.randrange(1, 4) if bevel else 0): m.box((w * R.uniform(.3, .65), .022, .012), (R.uniform(-.03, .03), h * (.3 - i * .08), d / 2), mat='paint', tint='#3b4254', bevel=0)
        for _ in range(R.randrange(1, 3) if bevel else 1): moss_patch(m, (R.uniform(-w / 2, w / 2), R.choice([.1, .12, h * .66 if style in ('broken', 'cross') else .1]), R.choice([d * .55, -d * .5, d])), R.uniform(.05, .09))
    if mound: earth_mound(m, seed=seed, pos=(0, 0, d + .45), size=(.34, .14, .52))

def earth_mound(m, seed=0, pos=(0, 0, 0), size=(.5, .2, .7), tint='#c49a80'):
    """A heap of turned earth."""
    m.blob(1, 2 if max(size) > .4 else 1, .28, 2.6, size, (pos[0], pos[1] - .02, pos[2]), mat='rock', tint=mix(tint, '#4a3428', .55), tint2=mix(tint, '#6a4b38', .5), seed=seed + 3)

# ---- fence, stakes, little things ------------------------------------------------------------------------------------
def fence(m, a=(-1.5, 0), b=(1.5, 0), h=.82, lean=.04, post=True, seed=1, ya=0.0, yb=0.0):
    """Iron railings with spear tops from a=[x,z] to b=[x,z]. post adds a stone pier at the start."""
    R = random.Random(seed); a3 = np.array([a[0], ya, a[1]], float); b3 = np.array([b[0], yb, b[1]], float); L = np.linalg.norm((b3 - a3)[[0, 2]]); n = max(2, int(L / .5))
    yaw = math.atan2(-(b3 - a3)[2], (b3 - a3)[0])
    for i in range(n):
        p = a3 + (b3 - a3) * (i + .5) / n; hh = h * (1.08 if i % 2 == 0 else .9) * R.uniform(.96, 1.04); tip = p + [R.uniform(-lean, lean), hh, R.uniform(-lean, lean)]
        m.tube([p - [0, .05, 0], tip], .014, 3, 'paint', IRON, caps=False)
        with m.at(tip, (0, yaw, 0)): m.add([(-.05, 0, 0), (.025, 0, .043), (.025, 0, -.043), (0, .16, 0)], [(-.9, .3, 0), (.45, .3, .8), (.45, .3, -.8), (0, 1, 0)], [[0, 1, 3], [1, 2, 3], [2, 0, 3]], 'paint', '#69738c')
    for f in (.2, .74): m.tube([a3 + [0, h * f, 0], b3 + [0, h * f, 0]], .022, 3, 'paint', IRON, caps=False)
    if post: pier(m, pos=a3, h=h + .14)
def pier(m, pos=(0, 0, 0), h=1.0, w=.26, urn=False):
    """Square stone gatepost with a cap and ball (or urn)."""
    with m.at(pos):
        m.box((w, h, w), (0, h / 2 - .08, 0), mat='stone', tint=STONE, bevel=.025, tile=.8, grime=.4)
        m.box((w * 1.35, .08, w * 1.35), (0, h - .06, 0), mat='rock', tint='#cdd3df', bevel=.02)
        if urn: m.lathe([(0, 0), (.09, 0), (.04, .06), (.06, .1), (.13, .2), (.11, .28), (.14, .31), (.12, .33), (0, .31)], 10, (0, h - .03, 0), mat='rock', tint='#cdd3df')
        else: m.ball(w * .34, 7, pos=(0, h + .06, 0), mat='rock', tint='#cdd3df')

def candles(m, seed=0, n=4, light=8, plate=True):
    """A little cluster of melted candles, lit."""
    R = random.Random(seed)
    if plate: m.blob(.19, 0, .35, 2, (1, .18, 1), (0, .0, 0), mat='paint', tint='#d8ceb4', seed=seed)
    for i in range(n):
        a = i * 2.4 + R.random(); r = 0 if i == 0 else R.uniform(.07, .14); x, z = math.cos(a) * r, math.sin(a) * r; hh = R.uniform(.07, .2) if i else .24
        m.lathe([(.028, 0), (.025, hh), (0, hh)], 5, (x, 0, z), mat='paint', tint='#efe4c4')
        flame(m, (x, hh, z), 1.0, light=light if i == 0 else 0, halo=.55 if i < 3 else 0)

def pumpkin(m, s=1.0, face=True, seed=0, tint='#ff7a1a', light=9):
    """Jack-o'-lantern, about 0.4 across. face=False for a plain pumpkin."""
    R = random.Random(seed)
    with m.at((0, 0, 0), (R.uniform(-.08, .08), 0, R.uniform(-.1, .1)), s):
        seg = 16 if s >= .8 else 10; a = np.linspace(0, math.tau, seg + 1); rib = 1 - .085 * (np.arange(seg + 1) % 2)
        prof = [(.12, .0), (.21, .07), (.225, .17), (.19, .26), (.11, .31), (.03, .295)] if s >= .8 else [(.12, .0), (.22, .09), (.2, .25), (.03, .295)]
        surf(m, [np.stack([np.sin(a) * r * rib, np.full(seg + 1, y), np.cos(a) * r * rib], 1) for r, y in prof], 'paint', col(tint), vary=.15)
        m.tube([(0, .29, 0), (.01, .36, 0), (.06, .4, .02)], [.035, .024, .018], 4, 'wood', '#6f7a3a')
        if face:
            glow = (3.4, 1.9, .45); z = .225
            def cut(pts):
                """A lit shape laid onto the pumpkin's front."""
                v = [(x, y, math.sqrt(max(0, z * z - x * x * .9 - (y - .16) ** 2 * .8)) + .012) for x, y in pts]
                m.add(v, [(0, 0, 1)] * len(v), [[0, i, i + 1] for i in range(1, len(v) - 1)], 'glow', glow)
            for q in (-1, 1): cut([(q * .03, .18), (q * .115, .19), (q * .065, .245)])
            cut([(-.02, .14), (.02, .14), (0, .175)])
            xs = np.linspace(-.12, .12, 7); top = [.125 - .05 * (1 - (x / .12) ** 2) + (.0 if i % 2 else -.022) for i, x in enumerate(xs)]; bot = [.11 - .09 * (1 - (x / .12) ** 2) + (.018 if i % 2 else 0) for i, x in enumerate(xs)]
            for i in range(6): cut([(xs[i], bot[i]), (xs[i + 1], bot[i + 1]), (xs[i + 1], max(top[i + 1], bot[i + 1])), (xs[i], max(top[i], bot[i]))])
            m.halo((0, .15, .25), '#ff8a20', .9, .4)
            if light: m.light((0, .2, .34), '#ff8a2a', light, .12)

def crow(m, s=1.0, seed=0):
    """A perched crow, facing +x."""
    k = '#161826'
    with m.at((0, 0, 0), scale=s):
        m.blob(.1, 1, .08, 2, (1.35, .95, .85), (0, .13, 0), mat='paint', tint=k, tint2='#2e3552', seed=seed)
        m.ball(.062, 6, pos=(.12, .23, 0), mat='paint', tint=k)
        m.tube([(.16, .235, 0), (.25, .215, 0)], [.028, .002], 6, 'paint', '#d8a640')
        for q in (-1, 1):
            m.ball(.012, 4, pos=(.15, .25, q * .045), mat='glow', tint=(2.5, 2.0, .7))
            m.leaf([(.04, .17, q * .085), (-.07, .15, q * .095), (-.2, .09, q * .05)], [.11, .09, .02], 'leaf', '#20263c')
            bar(m, (.0, .07, q * .035), (.02, 0, q * .045), .01, 3, 'paint', '#d8a640')
        m.leaf([(-.1, .12, 0), (-.23, .1, 0), (-.33, .06, 0)], [.06, .1, .09], 'leaf', k)

def web(m, size=.5, seed=0):
    """A spider web in a corner: hangs in the x-y plane, filling the quadrant towards +x, -y."""
    R = random.Random(seed); angs = np.linspace(0, -math.pi / 2, 6); lens = [size * R.uniform(.85, 1.1) for _ in angs]; c = '#8c96b8'
    for a, L in zip(angs, lens): bar(m, (0, 0, 0), (math.cos(a) * L, math.sin(a) * L, 0), .0035, 3, 'paint', c, caps=False)
    for f in (.28, .46, .64, .82, .97):
        P = []
        for i, (a, L) in enumerate(zip(angs, lens)):
            P.append((math.cos(a) * L * f, math.sin(a) * L * f, 0))
            if i < 5: b = (a + angs[i + 1]) / 2; P.append((math.cos(b) * L * f * .9, math.sin(b) * L * f * .9, 0))
        m.tube(P, .003, 3, 'paint', c, caps=False)

def bush(m, s=1.0, seed=0, tint='#2f4a3a', clumps=3):
    """A dark, knobbly shrub."""
    R = random.Random(seed)
    for i in range(clumps):
        r = R.uniform(.18, .32) * s; p = (R.uniform(-.25, .25) * s, r * .6, R.uniform(-.2, .2) * s)
        m.blob(r, 1, .45, 3.5, (1, .85, 1), p, mat='grass', tint=mix('#5f7a6a', tint, .3), tint2='#a9c29a', seed=seed + i, sway=.04)
def blade(m, d, L, h, w, base, tip, sway=.45):
    """One blade of grass leaning towards d=(x,z): five points."""
    dx, dz = d; sx, sz = -dz * w / 2, dx * w / 2; x, z = dx * .04, dz * .04; mx, mz = x + dx * L * .25, z + dz * L * .25
    v = [(x - sx, -.02, z - sz), (x + sx, -.02, z + sz), (mx - sx * .7, h * .7, mz - sz * .7), (mx + sx * .7, h * .7, mz + sz * .7), (x + dx * L * .7, h, z + dz * L * .7)]
    mid = (np.array(base) + np.array(tip)) / 2
    m.add(v, [(-dx * .6, .8, -dz * .6)] * 5, [[0, 1, 3, 2], [2, 3, 4]], 'leaf', np.array([base, base, mid, mid, tip]), sway=[0, 0, sway * .5, sway * .5, sway])
def tuft(m, seed=0, s=1.0, tint=(.11, .2, .1)):
    """A clump of grass blades that moves in the wind."""
    R = random.Random(seed); a0 = R.random() * math.tau
    for i in range(3):
        a = a0 + i * 2.1 + R.uniform(-.4, .4); L = R.uniform(.14, .27) * s
        blade(m, (math.cos(a), math.sin(a)), L, L * R.uniform(.75, 1.0), .042, np.array(tint) * .55, np.array(tint) * 2.2)
def mushrooms(m, seed=0, glow=True):
    """A few toadstools; the pale ones glow faintly."""
    R = random.Random(seed)
    for i in range(R.randrange(3, 5)):
        x, z, h = R.uniform(-.14, .14), R.uniform(-.14, .14), R.uniform(.05, .13)
        m.cyl(.018, .012, h, 3, cap=False, pos=(x, -.01, z), mat='paint', tint='#d8d2c4')
        m.lathe([(h * .55, 0), (h * .4, h * .32), (0, h * .46)], 5, (x, h - .015, z), mat='glow' if glow else 'paint', tint=(.25, 1.1, 1.0) if glow else '#a8452f')
    if glow: m.halo((0, .12, 0), '#38d8c8', .5, .15)
def pebbles(m, seed=0):
    R = random.Random(seed)
    for i in range(3): m.blob(R.uniform(.04, .095), 0, .5, 2, (1, .6, 1), (R.uniform(-.2, .2), 0, R.uniform(-.2, .2)), mat='rock', tint='#8d96a8', seed=seed + i)
def rock(m, s=1.0, seed=0):
    """A mossy boulder."""
    m.blob(.48 * s, 0, .4, 1.8, (1.2, .7, 1), (0, .12 * s, 0), mat='rock', tint='#8a93a6', tint2='#7f9668', flat=True, seed=seed)

# ---- trees -----------------------------------------------------------------------------------------------------------
def tree(m, seed=1, h=3.0, depth=4, lantern=False, crows=0, face=False, tint='#9c8a92'):
    """A gnarled bare tree with twisting branches. lantern hangs one from a low bough; face gives the trunk a spooky knothole face."""
    R = random.Random(seed); perches = []
    def limb(p, d, L, r, lvl):
        pts = [p]; d = d / np.linalg.norm(d)
        steps = (4, 3, 2, 1, 1)[min(lvl, 4)]
        for i in range(steps):
            d = d + np.array([R.uniform(-.55, .55), R.uniform(-.2, .42), R.uniform(-.55, .55)]); d /= np.linalg.norm(d); p = p + d * L / steps; pts.append(p)
        rr = np.linspace(r, r * .55 if lvl < depth else .004, steps + 1)
        m.tube(pts, rr, (6, 4, 3, 3, 3)[min(lvl, 4)], 'wood', tint, caps=False, tile=.8, sway=0 if lvl < 2 else .025 * lvl)
        if lvl >= depth: return
        if lvl == 1: perches.append(pts[2] + [0, rr[2], 0])
        kids = 3 if lvl == 0 else (R.choice([2, 2, 3]) if lvl < 2 else 2)
        for k in range(kids):
            i = steps - (1 if k == kids - 1 and lvl > 0 else 0); a = k * math.tau / kids + R.uniform(-.6, .6) + lvl
            nd = np.array([math.cos(a) * 1.0, R.uniform(.15, .8), math.sin(a) * 1.0]) + d * .45
            limb(pts[i], nd, L * R.uniform(.62, .8), rr[i] * .78, lvl + 1)
    r0 = h * .075
    limb(np.array([0, 0, 0.]), np.array([R.uniform(-.2, .2), 1, R.uniform(-.2, .2)]), h * .46, r0, 0)
    for k in range(5):                                                      # gripping roots
        a = k * math.tau / 5 + R.random()
        m.tube([(0, r0 * 2.2, 0), (math.cos(a) * r0 * 1.5, r0 * .5, math.sin(a) * r0 * 1.5), (math.cos(a) * r0 * 3.4, -.08, math.sin(a) * r0 * 3.4)], [r0 * .7, r0 * .45, r0 * .08], 4, 'wood', tint, caps=False)
    if face:
        for q in (-1, 1): m.ball(.07, 6, (1, 1.5, .5), (q * .1, h * .2, r0 * .92), mat='glow', tint=(2.6, 1.3, .25))
        m.ball(.09, 8, (1.3, .8, .4), (0, h * .11, r0 * .95), mat='paint', tint='#0b0a10'); m.halo((0, h * .2, r0 + .05), '#ff9a30', .9, .2)
    if perches:
        if lantern:
            b = np.array(perches[0]); e = b + [.7, .1, .35]; m.tube([b - [0, .08, 0], (b + e) / 2 + [0, .12, 0], e], [.06, .04, .02], 5, 'wood', tint)
            hang_lantern(m, pos=e, drop=.55)
        for i in range(crows):
            with m.at(perches[(i + 1) % len(perches)], (0, R.random() * 6, 0)): crow(m, seed=i)

def pine(m, seed=0, h=3.0, tint='#31465a'):
    """A cheap, slightly crooked fir for the far skyline."""
    R = random.Random(seed)
    m.cyl(.09, .07, h * .25, 3, mat='wood', tint='#776a70', cap=False)
    for i in range(3):
        y = h * (.16 + i * .24); r = h * (.26 - i * .06)
        m.lathe([(r, y), (0, y + h * (.4 if i == 2 else .3))], 6, (R.uniform(-.04, .04), 0, R.uniform(-.04, .04)), (R.uniform(-.06, .06), 0, R.uniform(-.06, .06)), 'grass', mix('#8aa0c0', tint, .5), wobble=.18, smooth=False)

# ---- lamps -----------------------------------------------------------------------------------------------------------
def _lamp_head(m, color, power, size=1.0):
    """Four-sided glass lantern centred on the origin."""
    with m.at((0, 0, 0), scale=size):
        m.cyl(.055, .085, .17, 4, mat='glow', tint=[c * 2.6 for c in col(color)], pos=(0, -.085, 0))
        for i in range(4):
            a = i * math.pi / 2; x, z = math.sin(a), math.cos(a); bar(m, (x * .06, -.09, z * .06), (x * .092, .09, z * .092), .009, 3)
        m.lathe([(0, -.14), (.03, -.11), (.07, -.085), (0, -.085)], 4, mat='paint', tint=IRON, smooth=False)
        m.lathe([(.135, .085), (.11, .11), (.025, .19), (0, .19)], 4, mat='paint', tint=IRON, smooth=False)
    if power: m.light((0, -.02, 0), color, power, .1)
    m.halo((0, 0, 0), color, 1.25 * size, .25)
def hang_lantern(m, pos=(0, 1.5, 0), drop=.4, color='#ffb45a', power=18):
    """A lantern on a chain, hanging below pos."""
    x, y, z = pos; bar(m, (x, y, z), (x, y - drop + .18, z), .008, 3)
    with m.at((x, y - drop, z)): _lamp_head(m, color, power)
def lantern(m, h=1.5, color='#ffb45a', power=26):
    """Lamp post with a scrolled iron arm reaching +x."""
    m.lathe([(.14, -.05), (.14, .06), (.06, .1), (.04, .26)], 6, mat='paint', tint=IRON)
    bar(m, (0, .2, 0), (0, h + .08, 0), .035, 5)
    m.ball(.05, 5, pos=(0, h + .14, 0), mat='paint', tint=IRON)
    m.tube([(0, h - .1, 0), (.1, h + .12, 0), (.24, h + .17, 0), (.35, h + .08, 0)], .022, 4, 'paint', IRON)
    curl(m, (.13, h - .09, 0), .11, 1.3, math.pi, -1)
    hang_lantern(m, (.35, h + .09, 0), .29, color, power)

# ---- graveside set pieces --------------------------------------------------------------------------------------------
def shovel(m):
    """Stands stuck in the earth, blade down."""
    m.tube([(0, .2, 0), (0, .95, 0)], .025, 6, 'wood', '#c9a27a')
    bar(m, (-.09, 1.0, 0), (.09, 1.0, 0), .022, 5, 'wood', '#b08a66'); bar(m, (-.07, 1.0, 0), (0, .9, 0), .012, 4); bar(m, (.07, 1.0, 0), (0, .9, 0), .012, 4)
    m.prism([(-.11, .28), (-.11, .06), (0, -.06), (.11, .06), (.11, .28), (.03, .25), (-.03, .25)], .025, mat='paint', tint='#8d96aa', bevel=.008)
def wheelbarrow(m):
    """An old barrow of earth."""
    m.prism([(-.42, .5), (.42, .5), (.3, .24), (-.22, .24)], .46, mat='wood', tint='#9a7a68', bevel=.025)
    earth_mound(m, 5, (0, .5, 0), (.36, .15, .2))
    for q in (-1, 1):
        m.tube([(.62, .2, q * .03), (.25, .25, q * .16), (-.45, .4, q * .2), (-.75, .47, q * .22)], .022, 5, 'wood', '#b08a66')
        bar(m, (-.28, .3, q * .18), (-.36, 0, q * .22), .022, 5)
    a = np.linspace(0, math.tau, 17); m.tube(np.stack([.55 + np.cos(a) * .17, .18 + np.sin(a) * .17, a * 0], 1), .035, 6, 'paint', '#5c6478', caps=False)
    for t in range(4): t = t * math.pi / 4; bar(m, (.55 - math.cos(t) * .16, .18 - math.sin(t) * .16, 0), (.55 + math.cos(t) * .16, .18 + math.sin(t) * .16, 0), .012)
def opengrave(m, seed=0):
    """A freshly dug grave: dark pit, spoil heap, shovel, headstone and candles."""
    R = random.Random(seed)
    m.box((.62, .04, 1.15), (0, .035, 0), mat='paint', tint='#07060b', bevel=.0)
    for x, z, sx, sz in ((-.4, 0, .15, .68), (.4, 0, .15, .68), (0, -.63, .48, .13), (0, .63, .48, .13)): earth_mound(m, seed + int(x * 7 + z * 11), (x, 0, z), (sx, .13, sz))
    earth_mound(m, seed + 9, (.9, 0, .1), (.45, .36, .6))
    with m.at((.82, .12, .25), (0, -.4, .22)): shovel(m)
    with m.at((0, 0, -.9)): tombstone(m, seed + 2, 'shoulder')
    with m.at((-.6, 0, .55)): candles(m, seed, 3)
    pebbles(m, seed)

def sarcophagus(m):
    """An open coffin on a stone plinth. The mouth faces -x with its floor at y 0.32: the crypt rail's way out."""
    wood, trim, velvet, gold = '#a0664c', '#8a523c', '#6b2450', '#e0b45a'
    m.box((1.34, .2, .84), (.72, -.07, 0), mat='stone', tint=STONE, bevel=.04, tile=.8)
    m.box((1.2, .3, .68), (.72, .15, 0), mat='stone', tint=STONE, bevel=.03, tile=.8)
    m.box((1.3, .05, .8), (.72, .3, 0), mat='rock', tint='#cfd5e2', bevel=.015)
    for q in (-1, 1): skull(m, (.72 + q * .34, .15, .345), .85)
    hexa = [(0, -.25), (.82, -.37), (1.24, -.2), (1.24, .2), (.82, .37), (0, .25)]      # (x, z) outline, foot end at x=0
    for (ax, az), (bx, bz) in zip(hexa[:-1], hexa[1:]):
        dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz); yaw = math.atan2(-dz, dx)
        with m.at(((ax + bx) / 2, .47, (az + bz) / 2), (0, yaw, 0)):
            m.box((L + .04, .3, .07), mat='wood', tint=wood, bevel=.015, grain='x', tile=.7)
            m.box((L + .07, .045, .1), (0, .16, 0), mat='wood', tint=trim, bevel=.012)
            m.box((L * .5, .035, .02), (0, -.02, .045), mat='paint', tint=gold, bevel=.006)
    m.box((1.18, .03, .42), (.62, .34, 0), mat='paint', tint=velvet, bevel=.008)
    for q in (-1, 1): m.box((.9, .2, .02), (.46, .45, q * .235), (0, q * .14, 0), mat='paint', tint=velvet, bevel=.005)
    m.box((.06, .28, .46), (.5, .47, 0), mat='paint', tint='#0d0610', bevel=.005)          # the dark it rolls out of
    m.box((.24, .1, .3), (.92, .41, 0), mat='paint', tint='#c9b6d8', bevel=.04)            # pillow
    with m.at((.66, .62, -.37), (-.42, 0, 0)):                                             # lid swung open
        m.prism([(x - .66, z + .36) for x, z in hexa], .06, mat='wood', tint=wood, bevel=.018, grain='x')
        inner = [((x - .66) * .84 + .0, (z * .72) + .36, .037) for x, z in hexa]           # gilt border and a little skull
        m.tube(inner + inner[:1], .012, 4, 'paint', gold)
        skull(m, (.02, .37, .045), 1.5, '#f0d9a0')
    for x, z in ((1.22, .34), (1.22, -.34)):
        with m.at((x, .32, z)): candles(m, int(z * 10) + 9, 3, light=7)
    m.halo((.2, .48, 0), '#b070ff', .9, .2); m.light((.15, .72, 0), '#b884ff', 5, .1)
    m.emitter('wisps', (.3, .4, 0), n=10, spread=.5, size=.35, rise=.8)

def angel(m, s=1.0):
    """A small stone angel, praying, wings half open."""
    st = '#d5dbe8'
    with m.at((0, 0, 0), scale=s):
        m.lathe([(.17, 0), (.14, .06), (.09, .25), (.085, .36), (.1, .4), (0, .44)], 8, mat='rock', tint=st, wobble=.06)
        m.ball(.072, 8, pos=(0, .51, .01), mat='rock', tint=st)
        for q in (-1, 1):
            m.tube([(q * .09, .38, 0), (q * .08, .27, .08), (0, .33, .12)], .026, 6, 'rock', st)
            m.prism([(0, .0), (q * .12, .16), (q * .3, .3), (q * .33, .14), (q * .25, .09), (q * .27, -.02), (q * .17, -.03), (q * .16, -.13), (q * .06, -.09)], .035, (q * .045, .34, -.09), (0, q * .35, 0), 'rock', mix(st, '#8f9ab8', .3), .01)
        a = np.linspace(0, math.tau, 11); m.tube(np.stack([np.cos(a) * .065, .62 + a * 0, np.sin(a) * .065], 1), .008, 4, 'glow', (1.6, 1.2, .6), caps=False)

def column(m, pos=(0, 0, 0), h=1.4, r=.1):
    with m.at(pos):
        m.box((r * 2.7, .09, r * 2.7), (0, .045, 0), mat='rock', tint='#cbd2e0', bevel=.02)
        m.lathe([(r * 1.2, .09), (r * 1.2, .14), (r, .17), (r * .84, h - .16), (r * 1.15, h - .1), (r * 1.25, h - .08)], 9, mat='rock', tint='#d3d9e6')
        m.box((r * 2.7, .08, r * 2.7), (0, h - .04, 0), mat='rock', tint='#cbd2e0', bevel=.02)

def crypt(m):
    """Stone mausoleum wrapped round a porch: its doorway (0.8 wide) is at the origin, the building runs back to z=-2.55."""
    st, lt = '#aeb6c8', '#d0d6e4'
    # walls either side of the doorway, the passage beyond, and the back hall
    for x0, x1 in ((-1.45, -.56), (.56, 1.45)):
        cx, w = (x0 + x1) / 2, x1 - x0
        m.box((w, 1.3, .95), (cx, .8, -.52), mat='stone', tint=st, bevel=.04, tile=.95, grime=.45)
        m.box((w + .1, .16, 1.04), (cx, .08, -.51), mat='rock', tint=mix(lt, MOSS, .25), bevel=.035)
    m.box((3.0, 1.3, 1.55), (0, .8, -1.75), mat='stone', tint=st, bevel=.04, tile=.95, grime=.45)
    m.box((3.12, .16, 1.66), (0, .08, -1.76), mat='rock', tint=mix(lt, MOSS, .25), bevel=.035)
    for q in (-1, 1): panel(m, q * 1.005 - .445, q * 1.005 + .445, .18, 1.5, -.038, tint='#aeb6c8')
    # the way down: warmth welling up out of the dark, with the steps black against it
    panel(m, -.52, .52, 0, 1.45, -.95, 'glow', nx=8, ny=10, fn=lambda u, v: np.array((2.0, .62, .1)) * max(0, 1 - math.hypot((u - .5) * 1.7, v * 1.45)) ** 1.4 + (.016, .005, .014))
    for i in range(4): m.box((.84 - i * .14, .045, .05), (0, .07 + i * .11, -.91), mat='paint', tint='#2a1710', bevel=.008)
    m.light((0, .9, -.55), '#ff9838', 14, .08); m.light((0, .25, -.8), '#ff7a20', 5, .08)
    m.halo((0, .3, -.75), '#ff9030', 1.1, .2); m.emitter('wisps', (0, .15, -.4), n=8, spread=.5, size=.3, rise=.7)
    # pointed arch over the door
    arch = [(.49, 1.02), (.45, 1.2), (.3, 1.36), (0, 1.47)]
    for q in (-1, 1):
        pts = [(q * x, y, .0) for x, y in arch]; m.tube(pts, .06, 6, 'rock', lt)
        m.prism([(q * .49, 1.02), (q * .45, 1.2), (q * .3, 1.36), (0, 1.47), (0, 1.56), (q * .49, 1.56)], .14, (0, 0, -.11), mat='stone', tint=st, bevel=.01)
        bar(m, (q * .49, .02, 0), (q * .49, 1.02, 0), .055, 6, 'rock', lt)
    with m.at((-.46, 1.17, .03)): web(m, .34, 3)
    # porch: columns, entablature, pediment
    for x in (-.74, .74): column(m, (x, 0, .0), 1.52, .105)
    for x in (-1.3, 1.3):
        m.box((.26, 1.48, .12), (x, .74, -.03), mat='rock', tint=lt, bevel=.025); m.box((.34, .09, .18), (x, 1.47, -.03), mat='rock', tint=lt, bevel=.02)
        panel(m, x - .11, x + .11, .17, 1.41, .034, 'rock', lt, 2, 6, 1.0)
    m.box((3.1, .2, .5), (0, 1.63, -.17), mat='rock', tint=lt, bevel=.035, tile=1.2)
    m.box((3.26, .07, .6), (0, 1.76, -.17), mat='rock', tint='#e4e8f2', bevel=.02)
    carve(m, 'RIP', 0, 1.565, .09, .13)
    for x in (-1.25, -.95, .95, 1.25): m.ball(.035, 5, pos=(x, 1.63, .085), mat='rock', tint=lt)
    m.prism([(-1.5, 1.79), (1.5, 1.79), (0, 2.42)], .26, (0, 0, -.14), mat='stone', tint=st, bevel=.03, tile=.9)
    for q in (-1, 1): m.box((1.68, .1, .42), (q * .75, 2.13, -.13), (0, 0, -q * .398), 'rock', '#dde2ee', .025)
    skull(m, (0, 2.04, .0), 1.55, '#e0e0d4')
    # pitched slate roof over the hall
    for q in (-1, 1):
        m.box((1.74, .09, 2.3), (q * .76, 1.98, -1.42), (0, 0, -q * .42), 'shingle', '#8d88b8', .02, tile=1.1)
    m.prism([(-1.45, 1.75), (1.45, 1.75), (0, 2.34)], 2.15, (0, 0, -1.42), mat='stone', tint='#8e96a8', bevel=.02)
    m.box((.1, .1, 2.34), (0, 2.36, -1.42), mat='rock', tint=lt, bevel=.025)
    # finials: angel over the door, urns at the corners, a cross behind
    m.box((.3, .14, .3), (0, 2.46, -.13), mat='rock', tint=lt, bevel=.025)
    with m.at((0, 2.52, -.12)): angel(m, .85)
    for q in (-1, 1):
        m.lathe([(.1, 0), (.045, .07), (.14, .22), (.11, .3), (.13, .33), (0, .46)], 8, (q * 1.4, 1.79, -.1), mat='rock', tint=lt)
        with m.at((q * 1.02, 1.0, .05)): _lamp_head(m, '#ffb45a', 14, .95)
        bar(m, (q * 1.02, 1.21, .05), (q * 1.02, 1.25, -.06), .015)
        with m.at((q * 1.22, 0, .2)): 
            if q < 0: candles(m, 4, 5, light=9)
    with m.at((1.25, 0, .42)): pumpkin(m, .9, True, 3)
    with m.at((1.62, 0, .12)): pumpkin(m, .6, False, 8)
    for x, y, z, r in ((-1.4, 1.82, -.1, .1), (1.1, 1.82, -.6, .13), (-.5, 2.1, -1.8, .14), (-1.42, .2, -.02, .12), (.9, .18, -.03, .09)): moss_patch(m, (x, y, z), r, sub=1)
    m.light((-.9, 2.1, 1.5), '#9ab0ff', 16, .4); m.light((1.1, 1.7, 1.4), '#ffb070', 12, .4)
    # side windows glowing
    for q in (-1, 1):
        for z in (-1.3, -2.05):
            m.box((.04, .5, .24), (q * 1.5, .9, z), mat='glow', tint=(1.5, .75, .22), bevel=0)
            m.prism([(-.12, 0), (.12, 0), (0, .16)], .04, (q * 1.5, 1.15, z), (0, math.pi / 2, 0), 'glow', (1.5, .75, .22), 0)
            bar(m, (q * 1.53, .65, z), (q * 1.53, 1.3, z), .012); bar(m, (q * 1.53, .95, z - .13), (q * 1.53, .95, z + .13), .012)
            m.halo((q * 1.56, .95, z), '#ff9a40', .8, .15)
        m.light((q * 1.85, .9, -1.6), '#ff9a40', 6, .1)

# ---- the manor -------------------------------------------------------------------------------------------------------
def _window(m, x, y, z, w=.3, h=.5, lit=1.0, halo=False, arch=True):
    warm = (2.3 * lit, 1.25 * lit, .36 * lit) if lit else (.035, .05, .13)
    mat = 'glow' if lit else 'paint'
    def flat(pts, zz, mat, tint): m.add([(x + a, y + b, z + zz) for a, b in pts], [(0, 0, 1)] * len(pts), [[0, i, i + 1] for i in range(1, len(pts) - 1)], mat, tint)
    def rect(cx, cy, rw, rh, zz, mat, tint): flat([(cx - rw / 2, cy - rh / 2), (cx + rw / 2, cy - rh / 2), (cx + rw / 2, cy + rh / 2), (cx - rw / 2, cy + rh / 2)], zz, mat, tint)
    top = h / 2
    flat([(-w / 2, -top), (w / 2, -top), (w / 2, top)] + ([(w * .3, top + w * .42), (0, top + w * .55), (-w * .3, top + w * .42)] if arch else []) + [(-w / 2, top)], .026, mat, warm)
    f = '#171426'
    rect(0, w * .25 if arch else 0, .035, h + (w * .5 if arch else 0), .045, 'paint', f); rect(0, 0, w, .035, .045, 'paint', f)
    m.box((w + .14, .07, .12), (x, y - h / 2 - .03, z + .03), mat='rock', tint='#8a86ac', bevel=0)
    if halo: m.halo((x, y, z + .25), '#ff9c38', 2.2, .12)
def _roof_cone(m, r, h, y, x=0, z=0, seg=8, tilt=0.0, tint='#6d6196'):
    """A tall witch's-hat roof with a bent tip and an iron spike."""
    with m.at((x, y, z), (0, 0, tilt)):
        m.lathe([(r * 1.28, -.06), (r * .9, h * .16), (r * .48, h * .5), (r * .16, h * .84), (0, h)], seg, mat='shingle', tint=tint, smooth=False, tile=1.2)
        m.lathe([(r * 1.3, -.1), (r * 1.3, -.02), (r * .9, .02)], seg, mat='wood', tint='#4a4470', smooth=False)
        bar(m, (0, h - .1, 0), (0, h + .45, 0), .03, 4, tint='#232036'); m.ball(.08, 6, pos=(0, h + .12, 0), mat='paint', tint='#232036')
def _gable(m, w, wallh, roofh, d, pos, tint='#8d84b4', roof='#62578c', tilt=0.0):
    """A house block: clapboard walls, steep roof with bargeboards, ridge facing front."""
    with m.at(pos, (0, 0, tilt)):
        m.box((w, wallh, d), (0, wallh / 2, 0), mat='wood', tint=tint, bevel=.04, tile=1.3, grime=.35)
        m.prism([(-w / 2, wallh), (w / 2, wallh), (0, wallh + roofh)], d - .05, mat='wood', tint=tint, bevel=.02, tile=1.3)
        a = math.atan2(roofh, w / 2); L = math.hypot(w / 2, roofh) + .22
        for q in (-1, 1):
            c = (q * (w / 4 + .02), wallh + roofh / 2 + .03, 0)
            m.box((L, .12, d + .34), c, (0, 0, -q * a), 'shingle', roof, .02, tile=1.2)
            m.box((L, .1, .09), (c[0], c[1] - .06, d / 2 + .17), (0, 0, -q * a), 'wood', '#b4abd8', .02)
        m.box((w + .14, .12, d + .14), (0, wallh, 0), mat='wood', tint='#5a5284', bevel=.02)
        bar(m, (0, wallh + roofh, d / 2 + .15), (0, wallh + roofh + .5, d / 2 + .15), .025, 4, tint='#232036')

def manor(m, hill=1.1, lamps=True, smoke=True):
    """The landmark: a crooked Victorian mansion on its own hill (front door faces +z, steps run down to z=+6.5)."""
    # the hill: a broad grassy knoll with rocks
    a = np.linspace(0, math.tau, 33)
    prof = [(11.5, -.9), (9.6, hill * .28), (7.4, hill * .72), (5.6, hill * .96), (4.2, hill), (.1, hill + .02)]
    surf(m, [np.stack([np.sin(a) * r * (1 + .1 * np.sin(a * 3 + i)), np.full(33, y), np.cos(a) * r * .72 * (1 + .07 * np.sin(a * 5))], 1) for i, (r, y) in enumerate(prof)], 'grass', (.95, 1.05, 1.0), tile=2.2)
    R = random.Random(7)
    for i in range(18):
        t = R.uniform(-1.9, 1.9); r = R.uniform(5.5, 8.5); m.blob(R.uniform(.38, .85), 0, .4, 1.5, (1.2, .8, 1), (math.sin(t) * r, hill * (.9 - (r - 5.5) * .2), math.cos(t) * r * .72), mat='rock', tint='#6e7694', seed=i)
    with m.at((0, hill - .05, 0)):
        # main house and wings
        _gable(m, 3.0, 2.6, 1.75, 2.4, (0, 0, 0))
        _gable(m, 2.2, 1.8, 1.25, 2.0, (-2.45, 0, -.35), '#7d74a8', tilt=.035)
        _gable(m, 1.9, 2.05, 1.45, 1.9, (2.3, 0, .1), '#857cae', tilt=-.045)
        # the tall tower, leaning a little
        with m.at((-1.55, 0, .75), (0, 0, .045)):
            m.cyl(.72, .66, 4.1, 8, mat='wood', tint='#948bbb', tile=1.3, smooth=False)
            for y in (1.45, 3.05, 4.05): m.cyl(.8, .8, .12, 8, pos=(0, y, 0), mat='wood', tint='#5a5284', smooth=False)
            _roof_cone(m, .74, 2.1, 4.2, tilt=-.06)
            for y in (.85, 2.3, 3.55): _window(m, 0, y, .68, .3, .48, halo=y > 3)
        # stubby turret on the right
        with m.at((3.3, 0, .55), (0, 0, -.07)):
            m.cyl(.55, .5, 3.2, 8, mat='wood', tint='#8a81b2', smooth=False)
            m.cyl(.63, .63, .11, 8, pos=(0, 2.2, 0), mat='wood', tint='#5a5284', smooth=False)
            _roof_cone(m, .58, 1.55, 3.3, tilt=.1)
            _window(m, 0, 2.7, .52, .26, .4, halo=True); _window(m, 0, 1.3, .52, .26, .44, lit=.6)
        # a little belfry astride the main ridge
        with m.at((.45, 3.75, -.3), (0, 0, -.08)):
            m.box((.72, 1.0, .72), (0, .5, 0), mat='wood', tint='#9a91c0', bevel=.03)
            _window(m, 0, .55, .37, .24, .34)
            _roof_cone(m, .5, 1.3, 1.05, seg=4, tint='#564a80')
        # chimneys
        for x, y, z, h, t in ((-.85, 3.1, -.5, 1.6, .1), (1.9, 2.6, -.5, 1.55, -.12), (-3.0, 2.2, -.6, 1.3, .07)):
            with m.at((x, y, z), (0, 0, t)):
                m.box((.36, h, .36), (0, h / 2, 0), mat='stone', tint='#8c86a8', bevel=.03); m.box((.48, .13, .48), (0, h, 0), mat='rock', tint='#a9a4c4', bevel=.02)
                for q in (-.09, .09): m.cyl(.07, .06, .2, 6, pos=(q, h + .05, 0), mat='paint', tint='#2a2236')
        if smoke: m.emitter('smoke', (-.85, 4.9, -.5), n=16, size=1.6, rise=4.5, life=8, spread=.4, drift=.8, alpha=.22, c0='#a8acd8', c1='#6a70a8')
        # windows
        _window(m, -.75, 1.95, 1.23, .34, .55, halo=True); _window(m, .1, 1.95, 1.23, .34, .55, lit=.75); _window(m, .95, 1.95, 1.23, .34, .55)
        _window(m, .95, .85, 1.23, .4, .62, halo=True); _window(m, 0, 3.15, 1.21, .5, .5, halo=True)
        for x, y, lit in ((-3.05, .8, 1), (-2.45, .8, 0), (-2.6, 2.25, .8)): _window(m, x, y, .69, .28, .46, lit=lit)
        for x, y, lit, hl in ((1.95, .8, .8, False), (2.7, .8, 1, True), (2.3, 2.5, 1, False)): _window(m, x, y, 1.08, .28, .46, lit=lit, halo=hl)
        # porch and great door
        m.box((2.5, .22, 1.0), (.05, .11, 1.7), mat='stone', tint='#9a96b8', bevel=.04)
        for x in (-.7, -.28, .72): bar(m, (x, .2, 2.08), (x, 1.34, 2.08), .06, 8, 'wood', '#c4bce6')
        m.box((1.9, .13, 1.05), (.04, 1.4, 1.7), (.16, 0, 0), 'shingle', '#62578c', .02)
        m.box((.7, 1.05, .07), (.22, .73, 1.23), mat='glow', tint=(1.9, .95, .28), bevel=0)
        m.prism([(-.35, 0), (.35, 0), (.22, .2), (0, .28), (-.22, .2)], .07, (.22, 1.255, 1.23), mat='glow', tint=(1.9, .95, .28), bevel=0)
        m.box((.045, 1.1, .03), (.22, .74, 1.28), mat='paint', tint='#171426', bevel=0)
        m.halo((.22, .9, 1.6), '#ff9a38', 3.2, .08); m.light((.2, 1.1, 2.3), '#ff9a40', 60, .2)
        for x in (-2.0, 2.0): m.light((x, .6, 2.6), '#ff9a40', 26, .2)
        m.light((0, 3.9, 3.4), '#8ea0ff', 90, .6)
    # steps down the hill and lamps along the way
    for i in range(12):
        t = i / 11; z = 2.55 + t * 5.6; y = np.interp(z / .72, [4.2, 5.6, 7.4, 9.6, 11.5], [hill, hill * .96, hill * .72, hill * .28, -.6]); x = .25 + math.sin(t * 5.5) * .9 * t
        m.box((1.2 + t * .4, .16, .5), (x, y + .03, z), (0, math.cos(t * 5.5) * .35 * t, 0), 'rock', '#b7b4d0', .03)
        if lamps and i % 3 == 1:
            for q in (-1, 1):
                bar(m, (x + q * .95, y - .2, z), (x + q * .95, y + .75, z), .045, 4)
                m.ball(.13, 6, pos=(x + q * .95, y + .86, z), mat='glow', tint=(3.0, 1.7, .5)); m.halo((x + q * .95, y + .86, z), '#ffa040', 1.5, .25)
                if q > 0: m.light((x + q * .95, y + 1.0, z), '#ff9a40', 18, .1)
    # crooked railings and dead trees round the brow
    for i, (x, z, h, s) in enumerate(((-6.4, 1.2, 3.6, 31), (5.9, 1.6, 3.0, 12), (-4.6, -1.8, 2.6, 5), (5.0, -2.0, 3.8, 44))):
        with m.at((x, hill * .7, z)): tree(m, s, h, 2, tint='#6c6482')
    for x0, x1 in ((-4.6, -.9), (1.5, 4.8)):
        for i in range(int((x1 - x0) / .42)):
            x = x0 + i * .42; z = 3.55 - .05 * x * x * .3
            bar(m, (x, hill * .9 - .2, z), (x + R.uniform(-.05, .05), hill * .9 + .55, z), .028, 3, tint='#2a2744')
        bar(m, (x0, hill * .9 + .32, 3.55 - .015 * x0 * x0), (x1, hill * .9 + .32, 3.55 - .015 * x1 * x1), .025, 3, tint='#2a2744')

# ---- obstacles: match the collision parts in the course file (centred on the origin) -----------------------------------
def _one(m, mat, mover):
    """A moving obstacle is its own draw group per material, so paint it all with one."""
    if mover is not None: m.fm[:] = [mat] * len(m.fm)

def gravestone(m, mover=None, w=.68, h=.84, d=.2, tint='#cbd3e2'):
    """Chunky headstone obstacle: carved skull, RIP, chips, moss. Standing on its own it also works as decor."""
    y0 = -h / 2; hw = w / 2
    top = [(-hw, y0), (hw, y0), (hw, y0 + h * .34), (hw - .045, y0 + h * .39), (hw, y0 + h * .44), (hw, h * .22)] + [(hw * math.cos(a), h * .22 + .2 * math.sin(a)) for a in np.linspace(.18, math.pi - .18, 11)] + [(-hw, h * .22), (-hw, h * .14), (-hw + .07, h * .08), (-hw, h * .02)]
    m.prism(top, d, mat='rock', tint=tint, bevel=.035, tile=.8, grime=.35)
    rim = [(x * .84, y * .9 + .012, d / 2 + .004) for x, y in [(-hw, y0 + .14), (-hw, h * .22)] + [(hw * math.cos(a), h * .22 + .2 * math.sin(a)) for a in np.linspace(math.pi - .18, .18, 9)] + [(hw, h * .22), (hw, y0 + .14)]]
    m.tube(rim, .016, 5, 'rock', '#e8edf6')
    skull(m, (0, .2, d / 2 + .012), 1.2, '#eef0e6')
    carve(m, 'RIP', 0, -.07, d / 2 + .008, .12, '#262b3c')
    for i, k in enumerate((.46, .32)): m.box((w * k, .022, .012), (0, -.15 - i * .065, d / 2), mat='paint', tint='#3b4254', bevel=0)
    m.tube([(.2, h * .4, d / 2 + .003), (.13, h * .29, d / 2 + .003), (.17, h * .2, d / 2 + .003), (.12, h * .12, d / 2 + .003)], [.008, .007, .005, .002], 4, 'paint', '#2b3040')
    m.box((w * 1.16, .12, d * 1.7), (0, y0 + .05, 0), mat='rock', tint=mix(tint, MOSS, .35), bevel=.03)
    for x, y, z, r in ((-.24, y0 + .12, .11, .085), (-.14, y0 + .1, .13, .06), (.3, y0 + .11, .09, .07), (-.18, h * .4, .0, .09), (-.27, h * .3, .06, .055), (.26, y0 + .1, -.12, .09)):
        m.blob(r * 1.1, 1 if r > .08 else 0, .5, 2.5, (1.3, .5, .8), (x, y, z), mat='rock', tint=(.16, .34, .1), tint2=(.3, .55, .16))
    _one(m, 'rock', mover)

def gravecross(m, mover=None, tint='#d3dae8'):
    """Celtic stone cross obstacle on a stepped base."""
    m.box((.6, .13, .22), (0, -.355, 0), mat='rock', tint=mix(tint, MOSS, .3), bevel=.03); m.box((.44, .1, .2), (0, -.25, 0), mat='rock', tint=tint, bevel=.025)
    m.prism(_cross(.085, .3, -.22, .09, .25, .46), .16, mat='rock', tint=tint, bevel=.028)
    a = np.linspace(0, math.tau, 19); m.tube(np.stack([np.cos(a) * .19, .17 + np.sin(a) * .19, a * 0], 1), .04, 6, 'rock', tint, caps=False)
    m.ball(.05, 8, (1, 1, .6), (0, .17, .08), mat='rock', tint='#f2f4fa')
    for i in range(3): m.ball(.014, 4, pos=(0, -.03 - i * .065, .082 - i * .0), mat='paint', tint='#2b3040')
    for x, y, r in ((-.2, -.29, .075), (.21, -.29, .06), (-.09, -.18, .05), (.24, .25, .045), (-.04, .45, .05)):
        m.blob(r * 1.15, 0, .5, 2.5, (1.3, .55, 1), (x, y, .05), mat='rock', tint=(.16, .34, .1), tint2=(.3, .55, .16))
    _one(m, 'rock', mover)

def cryptgate(m, mover=None):
    """Wrought-iron gate with scrolls and spear points; hinge at the origin, swinging leaf along +x (0.76 wide)."""
    iron, hi = '#69759a', '#a9b6d6'
    tops = lambda x: .34 + .1 * math.sin(min(1, max(0, x / .76)) * math.pi)
    for x in (.02, .75): m.tube([(x, -.47, 0), (x, tops(x) + .03, 0)], .026, 6, 'paint', iron); m.ball(.035, 6, pos=(x, tops(x) + .06, 0), mat='paint', tint=hi)
    for i in range(1, 5):
        x = .02 + i * .146; t = tops(x); m.tube([(x, -.45, 0), (x, t, 0)], .018, 5, 'paint', iron)
        m.lathe([(0, -.01), (.033, .025), (0, .1)], 4, (x, t, 0), mat='paint', tint=hi, smooth=False)
    for y in (-.4, -.12): m.box((.68, .035, .035), (.385, y, 0), mat='paint', tint=iron, bevel=.008)
    m.tube([(x, tops(x) - .09, 0) for x in np.linspace(.02, .75, 11)], .02, 5, 'paint', hi)
    for cx, a0, f in ((.2, 0, 1), (.57, math.pi, -1)):
        curl(m, (cx, .07, 0), .15, 1.5, a0, f, .017, hi); curl(m, (cx, -.26, 0), .12, 1.3, a0 + math.pi, -f, .015, hi)
    skull(m, (.385, .07, .025), .8, '#e4e6da')
    _one(m, 'paint', mover)

def ghost(m, mover=None):
    """A friendly-spooky ghost: tattered wavy hem, little arms, big eyes, rosy cheeks."""
    seg = 28; a = np.linspace(0, math.tau, seg + 1); R = random.Random(5)
    jag = np.array([R.uniform(-.025, .025) for _ in range(seg)]); jag = np.append(jag, jag[0])
    wave = np.abs(np.sin(a * 3.5)) ; rings = []
    for r, y, hem in ((.4, -.56, 1.0), (.35, -.42, .55), (.31, -.24, .2), (.29, -.02, 0), (.29, .17, 0), (.265, .33, 0), (.2, .45, 0), (.1, .53, 0), (.004, .56, 0)):
        rr = r * (1 + .12 * np.sin(a * 7 + y * 6) * hem)
        rings.append(np.stack([np.sin(a) * rr, y + hem * (wave * .17 + jag), np.cos(a) * rr], 1))
    t = np.concatenate([np.tile(c, (seg + 1, 1)) for c in ([.2, .45, 1.0], [.3, .6, 1.1], [.45, .72, 1.18], [.62, .87, 1.25], [.78, .98, 1.3], [.9, 1.08, 1.35], [.98, 1.12, 1.38], [1.0, 1.15, 1.4], [1.0, 1.15, 1.4])])
    surf(m, rings, 'spirit', t)
    for q in (-1, 1):
        m.tube([(q * .24, .02, .06), (q * .37, .04, .15), (q * .42, .17, .2)], [.085, .06, .04], 6, 'spirit', (.75, .95, 1.3))
        for k in (-.028, .028): m.ball(.028, 5, pos=(q * .43 + k, .2, .21), mat='spirit', tint=(.75, .95, 1.3))
        m.ball(.062, 8, (1, 1.4, .5), (q * .105, .24, .272), mat='paint', tint='#0b0e1c')
        m.ball(.02, 5, pos=(q * .105 + .02, .28, .305), mat='spirit', tint=(3, 3, 3))
        m.ball(.042, 6, (1.3, .7, .3), (q * .19, .13, .248), mat='spirit', tint=(1.7, .45, .75))
    m.ball(.052, 10, (1.25, 1.0, .45), (0, .09, .293), mat='paint', tint='#0b0e1c')
    m.halo((0, .05, 0), '#6fb0ff', 1.5, .12)

# ---- dressing: a rich graveyard round whatever hole this is ----------------------------------------------------------
def _course_y(hole, x, z):
    best = 0.0
    for s in hole['surfaces']:
        if Polygon(s['poly']).distance(Point(x, z)) > .2: continue
        y = s.get('y', 0)
        for sh in s.get('shape') or []:
            if sh['t'] == 'ramp':
                a, b = np.array(sh['from']), np.array(sh['to']); v = b - a; y += sh['rise'] * float(np.clip((np.array([x, z]) - a) @ v / (v @ v), 0, 1))
        best = max(best, y)
    return best

def wall_posts(m, ctx):
    """Little capped posts at the corners of the course walls, some carrying a candle."""
    P = ctx.foot.simplify(.02); geoms = list(P.geoms) if hasattr(P, 'geoms') else [P]; done = []; i = 0
    for g in geoms:
        for ring in [g.exterior] + list(g.interiors):
            pts = np.array(ring.coords)[:-1]
            for j in range(len(pts)):
                a, b, c = pts[j - 1], pts[j], pts[(j + 1) % len(pts)]; d1 = (b - a) / np.linalg.norm(b - a); d2 = (c - b) / np.linalg.norm(c - b)
                if d1 @ d2 > .82 or any(np.linalg.norm(b - q) < 1.0 for q in done): continue
                n1 = np.array([-d1[1], d1[0]]) + np.array([-d2[1], d2[0]]); n1 /= np.linalg.norm(n1)
                p = b + n1 * .1
                if not g.contains(Point(p)): p = b - n1 * .1
                if not g.contains(Point(p)): continue
                if any(abs(p[0] - x) < 1.6 and z - 2.7 < p[1] < z + .3 for x, z in [(q['at'][0], q['at'][-1]) for q in _decor(ctx, 'crypt')]): continue
                done.append(b); y = _course_y(ctx.hole, *p); i += 1
                with m.at((p[0], y, p[1])):
                    m.box((.19, .46, .19), (0, .2, 0), mat='stone', tint=STONE, bevel=.025, tile=.7)
                    m.box((.25, .07, .25), (0, .45, 0), mat='rock', tint='#e2e7f0', bevel=.02)
                    if i % 2 and math.hypot(p[0] - ctx.hole['tee'][0], p[1] - ctx.hole['tee'][1]) > 2.2:
                        m.cyl(.032, .028, .09, 7, pos=(0, .48, 0), mat='paint', tint='#efe4c4'); flame(m, (0, .57, 0), 1.1, light=5, halo=.75)
                    else: m.lathe([(.08, .48), (.04, .54), (0, .6)], 4, mat='rock', tint='#e2e7f0', smooth=False)

KEEPOUT = {'crypt': (0, -1.2, 2.4), 'sarcophagus': (.7, 0, 1.25), 'manor': (0, .5, 10), 'opengrave': (.3, -.2, 1.5), 'tree': (0, 0, .7), 'lantern': (0, 0, .5), 'wheelbarrow': (0, 0, .9), 'gravestone': (0, 0, .6), 'pumpkin': (0, 0, .35), 'candles': (0, 0, .3)}
def dress(m, ctx):
    R = random.Random(1313); x0, z0, x1, z1 = ctx.foot.bounds; tee = ctx.hole['tee']; path = manor_path(ctx); taken = []
    for d in ctx.hole.get('decor') or []:
        if d['k'] in KEEPOUT:
            ox, oz, r = KEEPOUT[d['k']]; a = d.get('rotY', 0); s = d.get('s', 1)
            taken.append((d['at'][0] + (ox * math.cos(a) + oz * math.sin(a)) * s, d['at'][-1] + (-ox * math.sin(a) + oz * math.cos(a)) * s, r * s))
    gy = lambda x, z: float(ctx.ground([[x, z]])[0]); dist = lambda x, z: float(ctx.dist([[x, z]])[0])
    def free(x, z, r):
        if any(math.hypot(x - a, z - b) < r + c for a, b, c in taken): return False
        return not (len(path) and np.min(np.hypot(path[:, 0] - x, path[:, 1] - z)) < r + .5)
    def behind_tee(x, z): return abs(x - tee[0]) < 3 and tee[1] + .5 < z < tee[1] + 6
    def scatter(n, dmin, dmax, r, fn, pad=0, take=True):
        """Try random spots until n fit in the distance band."""
        got = 0
        for _ in range(n * 30):
            if got >= n: break
            x, z = R.uniform(x0 - dmax, x1 + dmax), R.uniform(z0 - dmax, z1 + dmax); d = dist(x, z)
            if not (dmin <= d <= dmax) or not free(x, z, r + pad): continue
            got += 1
            if take: taken.append((x, z, r))
            with m.at((x, gy(x, z), z)): fn(x, z, d, got)
    wall_posts(m, ctx)
    # the churchyard railings, a loop well clear of play
    loop = ctx.foot.buffer(5.4).simplify(.8); loop = max(list(loop.geoms) if hasattr(loop, 'geoms') else [loop], key=lambda g: g.area).exterior
    n = int(loop.length / 2.1); pts = [np.array(loop.interpolate(i / n * loop.length).coords[0]) for i in range(n + 1)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        c = (a + b) / 2
        if not free(*c, .5) or behind_tee(*c) or c[1] > tee[1] + 3: continue
        fence(m, a, b, seed=i, post=i % 2 == 0, ya=gy(*a), yb=gy(*b))
    # trees: a ring of characters just outside the railings and a few within
    def tree_spot(x, z, d, i):
        if not behind_tee(x, z): tree(m, i * 7 + 3, R.uniform(2.7, 3.9), 4 if d < 5 else 3, lantern=(i % 4 == 0 and d < 8), crows=1 if i % 4 == 1 else 0, face=(i == 2))
    scatter(8, 4.0, 9.0, 1.5, tree_spot)
    # rows of graves
    a = .12; cell_x, cell_z = 1.45, 1.75; cnt = 0
    for iz in range(int((z1 - z0 + 14) / cell_z)):
        for ix in range(int((x1 - x0 + 14) / cell_x)):
            x = x0 - 7 + ix * cell_x + R.uniform(-.3, .3) + math.sin(iz * 1.7) * .6; z = z0 - 7 + iz * cell_z + x * a * .3 + R.uniform(-.2, .2); d = dist(x, z)
            if not (1.0 <= d <= 7.5) or behind_tee(x, z) and d < 1.6 or not free(x, z, .5): continue
            if fbm(np.array([[x * .22, z * .22]]), 2, 61)[0] < .55 or R.random() < .3: continue
            cnt += 1; taken.append((x, z, .45))
            with m.at((x, gy(x, z), z), (0, R.uniform(-.25, .25), 0)):
                tombstone(m, cnt, 'obelisk' if d > 3.2 and cnt % 11 == 0 else None, mound=cnt % 4 == 0, bevel=.03 if d < 2.6 else 0)
                if cnt % 7 == 2:
                    with m.at((.15, 0, .3)): candles(m, cnt, 4, light=7)
                if cnt % 17 == 5:
                    with m.at((0, .72, 0), (0, R.random() * 6, 0)): crow(m, seed=cnt)
    # jack-o'-lanterns in little families
    def patch(x, z, d, i):
        pumpkin(m, R.uniform(.85, 1.25), True, i, light=9)
        for j in range(R.randrange(1, 3)):
            with m.at((R.choice([-1, 1]) * .35, -.02, R.uniform(-.25, .2)), (0, R.uniform(-.5, .5), 0)): pumpkin(m, R.uniform(.45, .7), R.random() < .3, i * 9 + j, light=0)
    for i, (dmin, dmax) in enumerate(((.55, 1.6),) * 5 + ((1.6, 5),) * 3):
        scatter(1, dmin, dmax, .42, lambda x, z, d, _: patch(x, z, d, i) if not behind_tee(x, z) else None)
    scatter(6, 1.2, 6, .35, lambda x, z, d, i: candles(m, 100 + i, 4, light=9))
    # undergrowth
    scatter(15, 1.0, 9, .4, lambda x, z, d, i: bush(m, R.uniform(.65, 1.25 if d > 2 else .75), i, clumps=3 if d < 3.5 else 2))
    scatter(10, .8, 8, .4, lambda x, z, d, i: rock(m, R.uniform(.3, .8 if d > 2 else .45), i))
    scatter(8, .35, 3, .2, lambda x, z, d, i: mushrooms(m, i, glow=i % 3 != 0))
    scatter(16, .2, 3, .1, lambda x, z, d, i: pebbles(m, i), take=False)
    scatter(62, .18, 1.4, .05, lambda x, z, d, i: tuft(m, i, R.uniform(.65, 1.2)), take=False)
    scatter(28, 1.4, 3.5, .05, lambda x, z, d, i: tuft(m, i + 300, R.uniform(.8, 1.3)), take=False)
    scatter(8, 3.5, 7, .05, lambda x, z, d, i: tuft(m, i + 700, R.uniform(1.3, 1.9)), take=False)
    # fallen leaves
    def leaves(x, z, d, i):
        for j in range(3):
            px, pz = R.uniform(-.3, .3), R.uniform(-.3, .3); a = R.random() * 6.3; dx, dz = math.cos(a) * .05, math.sin(a) * .05; y = gy(x + px, z + pz) - gy(x, z) + .025
            m.add([(px - dx, y, pz - dz), (px + dz * .6, y + .012, pz - dx * .6), (px + dx, y, pz + dz), (px - dz * .6, y + .012, pz + dx * .6)], [(0, 1, 0)] * 4, [[0, 1, 2, 3]], 'leaf', R.choice(['#c4641f', '#8f3d1c', '#b8892c', '#6e4a22']))
    scatter(40, .25, 3.0, .05, leaves, take=False)
    # stepping stones and little lamps up to the manor
    for i in range(0, len(path), 3):
        x, z = path[i]
        if dist(x, z) < .5: continue
        if any(math.hypot(x - a, z - b) < c * .8 for a, b, c in taken if c > 2): continue
        m.blob(.33, 0, .25, 2, (1.1, .14, .85), (x + R.uniform(-.1, .1), gy(x, z) + .01, z + R.uniform(-.1, .1)), R.random() * 3, 'rock', '#a9adc4', flat=True, seed=i)
        if i % 21 == 9:
            with m.at((x - .75, gy(x - .75, z), z)): lantern(m, 1.15, power=20)
    # the far skyline: firs and dead trees, thinned where the manor stands
    man = _decor(ctx, 'manor'); cx = (x0 + x1) / 2
    def clear_of_manor(x, z):
        if not man: return True
        mx, mz = man[0]['at'][0], man[0]['at'][-1]
        if math.hypot(x - mx, z - mz) < 12: return False
        t = (z - tee[1]) / (mz - tee[1]) if mz != tee[1] else 0
        return not (0 < t < 1 and abs(x - (tee[0] + (mx - tee[0]) * t)) < 1.5 + 6 * t)
    got = 0
    for _ in range(2000):
        if got >= 46: break
        x, z = R.uniform(cx - 45, cx + 45), R.uniform(z0 - 45, z1 + 14); d = dist(x, z)
        if d < 13 or not clear_of_manor(x, z): continue
        got += 1
        with m.at((x, gy(x, z) - .1, z), (0, R.random() * 6, 0)):
            if got % 13 == 0: tree(m, got, R.uniform(3, 4.5), 2)
            else: pine(m, got, R.uniform(2.2, 4.2))

PROPS = {f.__name__: f for f in (gravestone, gravecross, cryptgate, ghost, lantern, hang_lantern, crypt, sarcophagus, manor, tombstone, opengrave, wheelbarrow, shovel, pumpkin, candles,
                                 tree, pine, fence, pier, bush, rock, mushrooms, crow, web, angel, earth_mound)}
