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
import shapely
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

# ---- scenes: a hole's `scene` options change the mood; with no scene everything is as on hole 1 ------------------------
def _scene(ctx): return ctx.hole.get('scene') or {}
def _mood(ctx): return MOODS.get(_scene(ctx).get('mood'), {})
def _merge(a, b):
    """b laid over a, dictionary by dictionary."""
    for k, v in (b or {}).items(): a[k] = _merge(dict(a[k]), v) if isinstance(v, dict) and isinstance(a.get(k), dict) else v
    return a

def style(ctx):
    base = dict(
        surfaces={'felt': dict(mat='felt', tile=1.2), 'stone': dict(mat='rock', tile=1.5, tint='#b9c0cc'), 'sand': dict(mat='grass', tile=1, tint='#a08a70')},
        wall=dict(mat='stone', tile=1.1, tint='#c9cfdc', cap=dict(mat='rock', tile=1.3, tint='#e2e7f0')),
        base=dict(floor=-0.3, look=dict(mat='stone', tile=1.1, tint='#9aa1ad')))
    out = dict(base, surfaces=dict(base['surfaces'], **_mood(ctx).get('surfaces', {})))
    out.update({k: v for k, v in _mood(ctx).items() if k in ('wall', 'tall', 'base', 'pit')})
    return out

def moon_dir(ctx):
    """The moon hangs low just right of the manor, so both are in shot from the tee wherever a hole puts its manor."""
    got = _decor(ctx, 'manor'); tee = ctx.hole['tee']
    az = math.atan2(got[0]['at'][0] - tee[0], tee[1] + 2.9 - got[0]['at'][-1]) + .04 if got else -.24
    return [math.sin(az) * .997, .072, -math.cos(az) * .997]
def world(ctx):
    """Light for baking (suns, ambient, lamps come from props) and the look of the sky, fog and air on the TV.
    The hole's mood and its scene options (`world` overrides, `moon`: False or {az, el, size}, `exposure`) lay over this."""
    S = _scene(ctx)
    W = dict(
        # dir = the way the light travels. Key light comes over the player's left shoulder so props face the camera lit; the second is a rim from the moon.
        suns=[dict(dir=[0.55, -0.72, -0.5], color='#b8caff', power=1.7, soft=1.2), dict(dir=[0.3, -0.45, 0.85], color='#93a8ff', power=0.9, soft=3)],
        ambient=dict(top='#3a56a0', horizon='#54509a', ground='#171c36', power=0.7),
        sky=dict(top='#060b24', mid='#1a2a66', low='#56559c', glow='#9a9be0', glowPower=1.1, stars=1, clouds=.6, cloudColor='#2b3470', moon=dict(dir=moon_dir(ctx), size=0.052, color='#fff6d8')),
        fog=dict(color='#333a78', near=18, far=90),
        live=dict(exposure=1.7, mist=dict(y=-0.04, height=.3, color='#7486c8', amount=0.24), fireflies=dict(n=34, color='#c6ff9a', y=[.3, 1.7])))
    _merge(W, _mood(ctx).get('world')); _merge(W, S.get('world'))
    moon = S.get('moon', True)
    if moon is False: W['sky']['moon'] = dict(dir=[0, -1, 0], size=.02, color='#000000')       # tucked under the ground (a sky with none at all renders white)
    elif moon is not True:
        az, el = moon.get('az', 0), moon.get('el', .1)
        W['sky']['moon'] = dict(W['sky']['moon'], dir=[math.sin(az) * .995, el, -math.cos(az) * .995], size=moon.get('size', .052))
    if 'exposure' in S: W['live']['exposure'] = S['exposure']
    return W

# ---- the land ------------------------------------------------------------------------------------------------------
def terrain_height(ctx, p):
    d = ctx.dist(p); k = np.clip((d - 2) / 10, 0, 1); S = _scene(ctx)
    h = -0.16 + k * k * 1.9 * S.get('hills', 1) * (fbm(p * .14, 3, 11) - .32) * 2 + .07 * (fbm(p * .9, 2, 5) - .5) * np.clip(d, 0, 1)
    if S.get('sunk'):                                                            # keep soil from poking up through dented surfaces
        for q in ctx.hole['surfaces']:
            if any(sh.get('h', 0) < -.2 for sh in q.get('shape') or []): h = np.where(shapely.contains(Polygon(q['poly']).buffer(-.05), shapely.points(np.asarray(p, float))), np.minimum(h, -S['sunk']), h)
    return _bog_height(ctx, p, h) if S.get('water') else h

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
    G = dict(base=(1, 1.02, .95), moss=(.55, 1.25, .8), mossAt=.52, earth=(1.9, 1.0, .75), earthAt=.56, wear=(1.7, .95, .8), rows=None, crack=None, mat='grass')
    G.update(_mood(ctx).get('ground', {}))
    def tint(v, n):
        p = v[:, [0, 2]]; t = np.array(G['base']) * (.55 + .85 * fbm(p * .35, 3, 21))[:, None]
        def blend(k, colour): 
            nonlocal t; k = np.clip(k, 0, 1)[:, None]; t = t * (1 - k) + np.array(colour) * k
        blend((fbm(p * .55, 3, 31) - G['mossAt']) * 5, G['moss'])                           # mossy patches
        blend((fbm(p * .42, 3, 37) - G['earthAt']) * 6, G['earth'])                         # bare earth
        if G['rows']: blend(np.sin(p[:, 1] * math.tau / 1.5) * 2 - .6, G['rows'])           # ploughed furrows
        if G['crack']: blend(1 - np.abs(fbm(p * .8, 3, 53) - .5) * 16, G['crack'])          # split earth
        d = ctx.dist(p); blend((.55 - d) * 2 * (.4 + fbm(p * 2.2, 2, 41)), G['wear'])       # worn strip by the walls
        if len(path):
            dd = np.min(np.linalg.norm(p[:, None] - path[None, ::3], axis=2), axis=1); blend((1.05 - dd) * 1.6, (3.1, 2.0, 1.5))
        return t
    def busy(c):                     # where the tint or the ground has detail: along the walls and the path
        near = ctx.dist(c) < _scene(ctx).get('fine', 1.1)
        if len(path): near |= np.min(np.linalg.norm(c[:, None] - path[None, ::3], axis=2), axis=1) < 1.0
        return near
    if any(q.get('look') == 'moon' for q in ctx.hole['surfaces']): _moon_craters(ground, ctx)
    if _scene(ctx).get('water'): return _bog_terrain(ground, static, ctx, tint)
    land_grid(ground, (x0 - 7, z0 - 7, x1 + 7, z1 + 7), _scene(ctx).get('cell', .4), 3, ctx.ground, busy, G['mat'], tint, tile=1.8)
    # the far land tucks in under the near land so no gap shows
    inside = lambda p, m: np.minimum(np.minimum(p[:, 0] - x0 + m, x1 + m - p[:, 0]), np.minimum(p[:, 1] - z0 + m, z1 + m - p[:, 1]))
    far = lambda c: inside(c, 4.5) < 0
    static.grid(math.floor(x0 - 60), math.floor(z0 - 60), x1 + 60, z1 + 45, 4.0, lambda p: ctx.ground(p) - .5 * np.clip(inside(p, 7.5), 0, 1), G['mat'], tint_fn=tint, tile=1.8, keep=far)
    if _scene(ctx).get('hall'): _hall_floor(static, ctx)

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

# ---- the other outdoor holes: moods (light, sky, ground, walls), then each hole's set pieces --------------------------
MOODS = {
    'harvest': dict(                     # Halloween field: indigo sky, a big amber moon, orange lantern light
        world=dict(suns=[dict(dir=[0.55, -0.72, -0.5], color='#c4bcf0', power=1.5, soft=1.2), dict(dir=[0.2, -0.4, 0.9], color='#ffa450', power=1.1, soft=3)],
                   ambient=dict(top='#4a4a8c', horizon='#8a5a70', ground='#2a1c20', power=0.75),
                   sky=dict(top='#0d0a26', mid='#2e2054', low='#74385c', glow='#e89050', clouds=.45, cloudColor='#4a2c56', moon=dict(color='#ffd890')),
                   fog=dict(color='#442a4e', near=20, far=85),
                   live=dict(exposure=1.6, mist=dict(y=-0.05, height=.25, color='#b8707a', amount=0.16), fireflies=dict(n=26, color='#ffc060'))),
        ground=dict(base=(2.0, 1.35, .8), moss=(1.25, 1.1, .6), earth=(1.3, .78, .62), earthAt=.5, wear=(1.3, .85, .65), rows=(.75, .52, .45)),
        grass=(.3, .2, .06),
        wall=dict(mat='wood', tile=.8, tint='#d8a878', cap=dict(mat='wood', tile=.9, tint='#f4cc98')),
        base=dict(floor=-0.3, look=dict(mat='wood', tile=1.0, tint='#8a6450'))),
    'belfry': dict(                      # a ruined chapel yard: hard cold moonlight, one warm lamp
        world=dict(suns=[dict(dir=[0.5, -0.7, -0.5], color='#a8c8ff', power=2.0, soft=1.0), dict(dir=[-0.4, -0.4, 0.8], color='#70a0ff', power=1.0, soft=3)],
                   ambient=dict(top='#2a5aa8', horizon='#38609a', ground='#0e1830', power=0.75),
                   sky=dict(top='#020a1e', mid='#0c2c5c', low='#3a70a0', glow='#90c8f0', clouds=.75, cloudColor='#1a3458', moon=dict(color='#e8f6ff')),
                   fog=dict(color='#1e4068', near=16, far=80),
                   live=dict(exposure=1.7, mist=dict(y=-0.02, height=.32, color='#70a8d8', amount=0.24), fireflies=dict(n=14, color='#a0e0ff'))),
        ground=dict(base=(.8, 1.02, 1.15), moss=(.6, 1.1, .95), earth=(1.5, 1.2, 1.1), wear=(1.8, 1.5, 1.4)),
        grass=(.06, .12, .14),
        surfaces={'stone': dict(mat='rock', tile=1.1, tint='#8c98b8')},
        wall=dict(mat='stone', tile=1.0, tint='#a8b8d8', cap=dict(mat='rock', tile=1.2, tint='#d0dcf4'))),
    'forest': dict(                      # deep woods: green-teal light, black-green floor
        world=dict(suns=[dict(dir=[0.5, -0.72, -0.5], color='#a0f0d8', power=1.6, soft=1.2), dict(dir=[0.3, -0.5, 0.8], color='#60d090', power=0.9, soft=3)],
                   ambient=dict(top='#1e6068', horizon='#2e7058', ground='#08150f', power=0.75),
                   sky=dict(top='#020c10', mid='#0a302e', low='#2a6a54', glow='#80e0b0', clouds=.5, cloudColor='#0e2a28', moon=dict(color='#e0ffe8')),
                   fog=dict(color='#16443c', near=14, far=62),
                   live=dict(exposure=1.75, mist=dict(y=-0.04, height=.34, color='#58b898', amount=0.2), fireflies=dict(n=40, color='#b0ff70'))),
        ground=dict(base=(.72, .9, .78), moss=(.5, 1.5, .9), mossAt=.48, earth=(2.0, 1.15, .7), earthAt=.55, wear=(2.1, 1.3, .8)),
        grass=(.05, .17, .1),
        wall=dict(mat='wood', tile=1.1, tint='#8a7458', cap=dict(mat='grass', tile=1.0, tint=(1.5, 2.6, 1.0)))),
    'digger': dict(                      # a heavy mauve night, yellow lamp light, raw brown earth
        world=dict(suns=[dict(dir=[0.55, -0.7, -0.5], color='#d8ccf0', power=1.6, soft=1.2), dict(dir=[0.3, -0.45, 0.85], color='#c090d0', power=0.8, soft=3)],
                   ambient=dict(top='#54487a', horizon='#6a5464', ground='#1c1414', power=0.75),
                   sky=dict(top='#0a0612', mid='#241830', low='#4c3a4e', glow='#9a8470', clouds=.85, cloudColor='#3a2c46', stars=.5, moon=dict(color='#f4e8c0')),
                   fog=dict(color='#463848', near=17, far=80),
                   live=dict(exposure=1.7, mist=dict(y=-0.05, height=.3, color='#8a7890', amount=0.2), fireflies=dict(n=10, color='#ffe080'))),
        ground=dict(base=(1.7, 1.05, .95), moss=(.65, 1.15, .8), mossAt=.56, earth=(2.2, .95, .7), earthAt=.46, wear=(2.4, 1.1, .75)),
        grass=(.15, .13, .07),
        wall=dict(mat='stone', tile=1.0, tint='#b4a4a4', cap=dict(mat='wood', tile=1.0, tint='#c89c78')),
        pit=dict(mat='rock', tile=.7, tint='#8a5a3a')),
    'moon': dict(                        # blue-white light off the fallen moon, a sky thick with stars
        world=dict(suns=[dict(dir=[0.5, -0.72, -0.5], color='#c8dcff', power=1.1, soft=2), dict(dir=[0.3, -0.45, 0.85], color='#7888ff', power=0.6, soft=3)],
                   ambient=dict(top='#24388a', horizon='#3c4a90', ground='#0c1030', power=0.7),
                   sky=dict(top='#01020c', mid='#0a1440', low='#2c4488', glow='#9ab8ff', glowPower=.6, stars=2.2, clouds=.15, cloudColor='#1a2458'),
                   fog=dict(color='#152256', near=20, far=85),
                   live=dict(exposure=1.6, mist=dict(y=-0.55, height=.3, color='#90b0ff', amount=0.28), fireflies=dict(n=30, color='#e8f0ff', y=[.4, 2.6]))),
        ground=dict(mat='rock', base=(.24, .27, .46), moss=(.6, .7, .9), earth=(1.3, 1.1, 1.0), wear=(2.2, 2.2, 2.3), crack=(.03, .03, .08)),
        grass=(.07, .09, .18),
        surfaces={'felt': dict(mat='felt', tile=1.2, tint='#d0e8ff'), 'moon': dict(mat='moon', tile=4.4, tint='#ccd4ee')},
        wall=dict(mat='rock', tile=1.0, tint='#c4cce8', cap=dict(mat='moon', tile=2.0, tint='#e4eaff')),
        base=dict(floor=-0.3, look=dict(mat='rock', tile=1.1, tint='#8890b4'))),
    'spider': dict(                      # sickly violet with a green glow
        world=dict(suns=[dict(dir=[0.5, -0.72, -0.5], color='#c8a0ff', power=1.8, soft=1.2), dict(dir=[0.2, -0.4, 0.9], color='#80ff90', power=1.0, soft=3)],
                   ambient=dict(top='#4c2c86', horizon='#4a5a58', ground='#140c22', power=0.75),
                   sky=dict(top='#06020f', mid='#170a30', low='#2c2448', glow='#70b068', glowPower=.6, clouds=.6, cloudColor='#2c1650', moon=dict(color='#d8ffc8')),
                   fog=dict(color='#241840', near=16, far=70),
                   live=dict(exposure=1.7, mist=dict(y=-0.04, height=.3, color='#6aa070', amount=0.18), fireflies=dict(n=24, color='#c0ff60'))),
        ground=dict(base=(1.1, .7, 1.5), moss=(.9, 1.4, .7), earth=(1.5, .8, 1.3), wear=(1.8, 1.0, 1.4), crack=(.3, .2, .45)),
        grass=(.11, .07, .2),
        surfaces={'felt': dict(mat='felt', tile=1.2, tint='#e0d8ff'), 'web': dict(mat='rock', tile=1.3, tint='#4c3c6c')},
        wall=dict(mat='stone', tile=1.1, tint='#a894c8', cap=dict(mat='rock', tile=1.2, tint='#c8b8e8'))),
    'bog': dict(                         # green mist over black water
        world=dict(suns=[dict(dir=[0.5, -0.72, -0.5], color='#d0ffc0', power=1.7, soft=1.2), dict(dir=[0.2, -0.4, 0.9], color='#60e0a0', power=0.9, soft=3)],
                   ambient=dict(top='#2a6a58', horizon='#507a48', ground='#101c10', power=0.75),
                   sky=dict(top='#04100e', mid='#143428', low='#3e5a2c', glow='#8ca048', glowPower=.6, clouds=.6, cloudColor='#1c3420', moon=dict(color='#f0ffb0')),
                   water=dict(y=-.42, deep='#020b07', shallow='#163a20', foam='#7ab860', foamPower=.35),
                   fog=dict(color='#2c4a30', near=14, far=64),
                   live=dict(exposure=1.5, mist=dict(y=-0.36, height=.4, color='#88c870', amount=0.34), fireflies=dict(n=30, color='#d0ff60'))),
        ground=dict(base=(1.0, .82, .62), moss=(.8, 1.5, .7), mossAt=.48, earth=(1.5, .95, .6), wear=(1.7, 1.1, .7)),
        grass=(.1, .15, .04),
        surfaces={'wood': dict(mat='wood', tile=1.3, tint='#e8c498', side=dict(mat='wood', tint='#705840')), 'felt': dict(mat='felt', tile=1.2, tint='#c0d8b8')},
        wall=dict(mat='wood', tile=1.0, tint='#a08464', cap=dict(mat='wood', tile=1.1, tint='#d0b088')),
        base=dict(floor=-0.75, look=dict(mat='wood', tile=1.0, tint='#342a20'))),
    'door': dict(                        # blue night outside, every window burning
        world=dict(suns=[dict(dir=[0.5, -0.7, -0.55], color='#a8b8ff', power=1.5, soft=1.2), dict(dir=[0.2, -0.45, 0.85], color='#7080ff', power=0.8, soft=3)],
                   ambient=dict(top='#2c3a90', horizon='#4a4488', ground='#161430', power=0.65),
                   sky=dict(top='#030620', mid='#101c58', low='#3c3c80', glow='#8888d0', clouds=.6, cloudColor='#1c2258'),
                   fog=dict(color='#242a60', near=20, far=80),
                   live=dict(exposure=1.65, mist=dict(y=-0.04, height=.28, color='#6878b8', amount=0.2), fireflies=dict(n=14, color='#ffd080'))),
        ground=dict(base=(.95, .95, 1.2)),
        surfaces={'stone': dict(mat='rock', tile=1.5, tint='#aab0cc'), 'carpet': dict(mat='carpet', tile=2.0, tint='#ffffff')},
        wall=dict(mat='stone', tile=1.1, tint='#b8bcd8', cap=dict(mat='rock', tile=1.3, tint='#dcdff0'))),
}

def glowpaint(m, start, warm=(0, -.3, .9), key=(-.5, .7, .5), amb=.34, warmth='#ff9a50'):
    """A mover is one draw group: turn everything added since `start` into unlit 'glow' with the shading painted on.
    Parts already glowing keep their colour. Cool-headed light from `key`, warm bounce from `warm`."""
    k = np.array(key) / np.linalg.norm(key); w = np.array(warm) / np.linalg.norm(warm); at = 0; done = sum(len(v) for v in m.v[:start]); mats = []
    kinds = {}
    for f, mat in zip(m.f, m.fm): kinds[f[0]] = mat
    for i in range(start, len(m.v)):
        n = m.n[i]; N = len(n)
        if kinds.get(done) != 'glow':
            lit = amb + .62 * np.clip(n @ k, 0, 1) + .12 * np.clip(n[:, 1], 0, 1)
            m.c[i] = m.c[i] * (lit[:, None] + np.clip(n @ w, 0, 1)[:, None] * .3 * np.array(col(warmth)))
        done += N
    m.fm[:] = ['glow'] * len(m.fm)

def woodfence(m, a=(-1.5, 0), b=(1.5, 0), h=.72, seed=1, ya=0.0, yb=0.0):
    """A weathered slat fence from a=[x,z] to b=[x,z], with a post at the start."""
    R = random.Random(seed); a3 = np.array([a[0], ya, a[1]], float); b3 = np.array([b[0], yb, b[1]], float); v = b3 - a3; yaw = math.atan2(-v[2], v[0]); n = max(2, int(np.linalg.norm(v[[0, 2]]) / .34))
    for i in range(n):
        p = a3 + v * (i + .5) / n; hh = h * R.uniform(.8, 1.05)
        with m.at(p, (0, yaw, R.uniform(-.08, .08))): m.prism([(-.06, -.05), (.06, -.05), (.06, hh - .07), (0, hh), (-.06, hh - .07)], .035, mat='wood', tint=mix('#c29a7a', '#7a6470', R.random()), bevel=0)
    for f in (.22, .55):
        with m.at((0, 0, 0)): m.tube([a3 + [0, h * f, 0], b3 + [0, h * f, 0]], .03, 3, 'wood', '#9a7a66', caps=False)
    m.box((.13, h + .16, .13), (a3[0], a3[1] + h / 2, a3[2]), (0, yaw, 0), 'wood', '#8a6a58', bevel=.02)

def vine(m, pts, r=.022, seed=0, leaves=4, tint='#5c7a30'):
    """A trailing vine through pts with broad leaves and a few curls."""
    R = random.Random(seed); P = np.array(pts, float)
    t = np.linspace(0, 1, 13); at = np.linspace(0, 1, len(P)); Q = np.stack([np.interp(t, at, P[:, i]) for i in range(3)], 1) + np.array([(R.uniform(-.05, .05), R.uniform(0, .025), R.uniform(-.07, .07)) for _ in t])
    m.tube(Q, r, 3, 'paint', tint, caps=False)
    for i in range(leaves):
        p = Q[R.randrange(len(Q))]; a = R.uniform(0, 6.3); d = np.array([math.cos(a), 0, math.sin(a)]); s = R.uniform(.13, .24)
        m.leaf([p + [0, .02, 0], p + d * s * .6 + [0, .11, 0], p + d * s * 1.3 + [0, .05, 0]], [.05, s, .02], 'leaf', mix('#4c6a24', '#8a8a2c', R.random()), sway=.08)
    for i in range(2):
        p = Q[R.randrange(len(Q))]; u = np.linspace(0, 1, 9)
        m.tube(np.stack([p[0] + np.cos(u * 9) * .07 * (1 - u * .6), p[1] + u * .2, p[2] + np.sin(u * 9) * .07 * (1 - u * .6)], 1), .007, 3, 'paint', '#7a9a3a', caps=False)

SKINS = ('#ff7a1a', '#ff7a1a', '#ff9620', '#e8560e', '#ffb02a', '#d8d2b0', '#7a9438')
def field(m, w=3.0, rows=3, gap=1.0, seed=0, faces=2, sizes=(.45, 1.35)):
    """A pumpkin patch: rows along x on curling vines, pumpkins of every size. `faces` of them are carved and lit."""
    R = random.Random(seed); carved = 0
    for r in range(rows):
        z = (r - (rows - 1) / 2) * gap; n = max(2, int(w / .62))
        vine(m, [(-w / 2 + w * i / 4, .02, z + R.uniform(-.2, .2)) for i in range(5)], seed=seed * 7 + r, leaves=int(w * 3))
        for i in range(n):
            x = -w / 2 + (i + .5) * w / n + R.uniform(-.14, .14); s = R.uniform(*sizes) if R.random() > .15 else R.uniform(sizes[1], sizes[1] * 1.4)
            face = carved < faces and s > .85 and R.random() < .3; carved += face
            with m.at((x, -.03 * s, z + R.uniform(-.25, .25)), (0, R.uniform(-.5, .5), 0)): pumpkin(m, s, face, seed * 31 + r * 17 + i, R.choice(SKINS[:1] if face else SKINS), light=6 if face else 0)

def haybale(m, seed=0, stack=1):
    """A square straw bale (stack = how many, stepped) with twine and loose straws."""
    R = random.Random(seed)
    for k, (x, y) in enumerate([(0, 0), (.62, 0), (.3, .42)][:stack]):
        with m.at((x, y, R.uniform(-.06, .06)), (0, R.uniform(-.2, .2), 0)):
            m.box((.6, .4, .42), (0, .2, 0), mat='rock', tint=(1.15, .72, .2), bevel=.07, tile=.45)
            for q in (-.16, .16): m.box((.025, .412, .432), (q, .2, 0), mat='paint', tint='#5a3418', bevel=0)
            for i in range(16):
                a = np.array([R.uniform(-.3, .3), R.choice([.02, .4, .4]), R.choice([-.21, .21]) + R.uniform(-.02, .02)]); d = np.array([R.uniform(-.12, .12), R.uniform(-.02, .12), R.uniform(-.1, .1)])
                m.leaf([a, a + d], [.025, .004], 'leaf', (.9, .62, .18), fold=0)

def crate(m, seed=0, s=1.0, fill=True):
    """A wooden crate, with little pumpkins in it."""
    R = random.Random(seed)
    with m.at((0, 0, 0), scale=s):
        m.box((.46, .36, .46), (0, .18, 0), mat='wood', tint='#b08660', bevel=.02, tile=.5)
        for q in (-1, 1):
            m.box((.5, .06, .5), (0, .18 + q * .16, 0), mat='wood', tint='#7a5a42', bevel=.008)
            bar(m, (-.2, .05, q * .235), (.2, .31, q * .235), .022, 3, 'wood', '#7a5a42')
        if fill:
            for i in range(3):
                with m.at((R.uniform(-.12, .12), .32, R.uniform(-.12, .12))): pumpkin(m, R.uniform(.45, .6), False, seed + i, R.choice(SKINS), light=0)

def scarecrow(m, s=1.0, seed=2):
    """The tall raggedy scarecrow: patched coat, stitched sack head with lit eyes, crooked hat, straw bursting out, crows on the arms."""
    R = random.Random(seed); coat, patch, straw = '#6a4a78', ('#c8682a', '#4a7a6a', '#a83c3c'), (.95, .66, .2)
    def tuft_(p, d, n=14, L=.34):
        for i in range(n):
            e = np.array(d, float) + [R.uniform(-.6, .6), R.uniform(-.6, .4), R.uniform(-.6, .6)]; e /= np.linalg.norm(e)
            m.leaf([p, np.array(p) + e * L * R.uniform(.6, 1.2)], [.05, .005], 'leaf', straw, sway=.12)
    with m.at((0, 0, 0), scale=s):
        earth_mound(m, seed, (0, 0, 0), (.75, .3, .6))
        m.tube([(0, 0, -.08), (.02, 1.5, -.08), (0, 2.45, -.06)], [.09, .08, .07], 6, 'wood', '#9a7660')
        m.tube([(-1.15, 2.02, -.06), (0, 2.16, -.06), (1.15, 2.08, -.06)], .06, 5, 'wood', '#9a7660')
        m.prism([(-.46, 1.02), (-.3, 1.16), (-.18, .92), (-.04, 1.12), (.12, .88), (.26, 1.14), (.44, .98), (.36, 1.7), (.42, 2.2), (.12, 2.32), (-.12, 2.32), (-.42, 2.2), (-.34, 1.7)], .26, mat='paint', tint=coat, bevel=.06)
        for q in (-1, 1):
            m.tube([(q * .34, 2.14, 0), (q * .66, 2.08, 0), (q * .98, 2.06, 0)], [.15, .11, .13], 7, 'paint', coat)
            tuft_((q * 1.0, 2.05, 0), (q, -.3, 0))
            for i in range(4): m.leaf([(q * (.5 + i * .13), 2.02, .06), (q * (.52 + i * .14), 1.72 - R.random() * .18, .08)], [.11, .01], 'leaf', coat, up=(0, 0, 1), sway=.15)
        for i, (x, y) in enumerate(((-.17, 1.38), (.19, 1.8), (-.13, 1.95))):
            m.box((.17, .17, .03), (x, y, .14), (0, 0, R.uniform(-.4, .4)), 'paint', patch[i], bevel=.008)
            for q in (-.07, .07): m.box((.012, .06, .012), (x + q, y, .158), mat='paint', tint='#e8d8a8', bevel=0)
        m.box((.56, .1, .3), (0, 1.52, 0), mat='wood', tint='#c8a878', bevel=.02)
        for i in range(7): tuft_((-.36 + i * .12, 1.08, .02), (0, -1, .1), 3, .28)
        tuft_((0, 2.3, .06), (0, -.3, .5), 16, .3)
        m.blob(.29, 2, .12, 2.2, (1, 1.08, .92), (0, 2.6, 0), mat='rock', tint=(1.25, .92, .55), seed=seed)
        for q in (-1, 1):
            m.prism([(q * .05, 2.66), (q * .18, 2.7), (q * .12, 2.58)], .02, (0, 0, .27), mat='glow', tint=(4.0, 2.2, .3), bevel=0)
            m.halo((q * .12, 2.65, .34), '#ffa020', .5, .2)
        xs = np.linspace(-.15, .15, 7); ys = [2.45 + (abs(x) * .45) for x in xs]
        m.tube([(x, y, .29 - x * x) for x, y in zip(xs, ys)], .012, 3, 'paint', '#1a0c10')
        for x, y in zip(xs[1:-1], ys[1:-1]): bar(m, (x, y - .035, .29), (x, y + .035, .29), .008, 3, tint='#1a0c10')
        with m.at((.02, 2.8, -.02), (-.1, 0, -.14)):                       # hat: wide brim, bent point, a band
            m.lathe([(0, -.04), (.56, -.02), (.55, .02), (.27, .05)], 14, mat='paint', tint='#4a3458', wobble=.1)
            m.lathe([(.27, .03), (.2, .26), (.12, .46)], 10, mat='paint', tint='#4a3458', wobble=.08)
            m.tube([(0, .44, 0), (.1, .66, 0), (.34, .7, 0)], [.12, .07, .005], 7, 'paint', '#4a3458')
            m.cyl(.275, .255, .09, 14, cap=False, pos=(0, .04, 0), mat='paint', tint='#e8782a')
        for x, sd in ((-.82, 1), (.62, 4)):
            with m.at((x, 2.2, -.02), (0, 3.14 if x > 0 else 0, 0)): crow(m, 1.15, sd)
    m.light((-1.1 * s, .7 * s, 1.2), '#ff8a2a', 26, .2); m.light((1.2 * s, 2.9 * s, 1.0), '#b0a8ff', 14, .4)

def lampstake(m, h=1.0, color='#ff9a38', power=16):
    """A crooked wooden stake with a lantern hung off it."""
    m.tube([(0, -.05, 0), (.04, h * .6, 0), (0, h, 0)], [.06, .05, .04], 5, 'wood', '#8a6a58')
    m.tube([(0, h - .03, 0), (.3, h + .06, 0)], .032, 4, 'wood', '#8a6a58')
    hang_lantern(m, (.28, h + .05, 0), .3, color, power)

def bumperpumpkin(m, mover=None, s=1.0, seed=0):
    """A grinning carved bumper on an iron spring with a red bouncy collar, lit from inside. Fills the mover's cylinder."""
    q = mover['parts'][0]['cyl'] if mover else [.36, .3]; r, hh = q; start = len(m.v); R = random.Random(seed)
    m.lathe([(r * .9, -hh), (r * .98, -hh + .035), (r * .8, -hh + .06), (0, -hh + .06)], 16, mat='paint', tint='#3a3450')
    t = np.linspace(0, 1, 64); a = t * math.tau * 3.2
    m.tube(np.stack([np.cos(a) * r * .74, -hh + .07 + t * .13, np.sin(a) * r * .74], 1), .028, 4, 'paint', '#c8d4f0')
    a = np.linspace(0, math.tau, 21)
    m.tube(np.stack([np.cos(a) * r * .9, np.full(21, -hh + .24), np.sin(a) * r * .9], 1), .065, 6, 'paint', '#e8283c', caps=False)
    y0 = -hh + .22; H = 2 * hh - .2; seg = 32; a = np.linspace(0, math.tau, seg + 1); rib = 1 - .075 * (1 - np.abs(np.sin(a * 6)))
    prof = [(.6, 0), (.86, .09), (.99, .28), (1.0, .5), (.95, .72), (.76, .9), (.44, .99), (.1, .93)]
    surf(m, [np.stack([np.sin(a) * r * p * rib, np.full(seg + 1, y0 + H * f), np.cos(a) * r * p * rib], 1) for p, f in prof], 'paint', col(R.choice(['#d8600c', '#e06c10', '#cc520a'])) * rib[None, :, None].repeat(len(prof), 0).reshape(-1, 1) ** 3.5)
    m.tube([(0, y0 + H * .93, 0), (.02, y0 + H + .06, 0), (.1, y0 + H + .11, .03)], [.06, .04, .028], 5, 'paint', '#7a9a38')
    def cut(pts, tint):
        """A lit shape wrapped onto the front; pts in (angle round, height 0..1)."""
        v = []
        for u, f in pts:
            p = np.interp(f, [x[1] for x in prof], [x[0] for x in prof]) * r * 1.012
            v.append((math.sin(u) * p, y0 + H * f, math.cos(u) * p))
        m.add(v, [(x / r, 0, z / r) for x, y, z in v], [[0, i, i + 1] for i in range(1, len(v) - 1)], 'glow', tint)
    hot = (5.0, 3.6, .9)
    for e in (-1, 1): cut([(e * .14, .58), (e * .78, .64), (e * .46, .92)] if seed % 2 else [(e * .12, .74), (e * .42, .57), (e * .76, .78), (e * .42, .9)], hot)
    cut([(-.1, .5), (.1, .5), (0, .62)], hot)
    xs = np.linspace(-.82, .82, 9)
    for i in range(8):
        a0, a1 = xs[i], xs[i + 1]; top = lambda x, k: .42 - .13 * (1 - (x / .82) ** 2) - (.06 if k % 2 else 0); bot = lambda x, k: .36 - .26 * (1 - (x / .82) ** 2) + (.05 if k % 2 else 0)
        cut([(a0, bot(a0, i)), (a1, bot(a1, i + 1)), (a1, max(top(a1, i + 1), bot(a1, i + 1))), (a0, max(top(a0, i), bot(a0, i)))], hot)
    glowpaint(m, start)
    m.halo((0, .02, r + .12), '#ff8a20', r * 2.6, .25); m.light((0, -.1, r + .25), '#ff8a2a', 5, .1)

# -- h03: the ruined bell tower ------------------------------------------------------------------------------------------
def ivy(m, w=.8, h=1.6, seed=0, n=5):
    """Ivy climbing a wall that faces +z: strands of leaves from y=0 up to h across width w."""
    R = random.Random(seed)
    for i in range(n):
        x = R.uniform(-w / 2, w / 2); top = R.uniform(.45, 1) * h; P = [(x, 0, .01)]
        for k in range(1, 6): x += R.uniform(-.12, .12); P.append((x, top * k / 5, .015 + R.uniform(0, .02)))
        m.tube(P, .012, 3, 'paint', '#3a3420', caps=False)
        for k in range(int(top * 11)):
            f = R.random(); p = np.array([np.interp(f * 5, range(6), [q[j] for q in P]) for j in range(3)]); a = R.uniform(0, 6.3); d = np.array([math.cos(a), math.sin(a) - .4, .25]); s = R.uniform(.07, .14)
            m.leaf([p + [0, 0, .02], p + d * s * .8 + [0, 0, .02], p + d * s * 1.6], [.02, s, .005], 'leaf', mix('#2c4a2c', '#5a7a3a', R.random()), up=(0, 0, 1), sway=.03)

def _blocks(m, x0, x1, y0, y1, z0, z1, R, tint='#aab6d2', bh=.34, bw=.55, ragged=0, hole=None, along='z'):
    """A wall of separate stone blocks filling the box; ragged bites pieces off the top; hole(along, y) -> leave a gap."""
    a0, a1 = (z0, z1) if along == 'z' else (x0, x1); rows = max(1, round((y1 - y0) / bh)); hh = (y1 - y0) / rows
    for r in range(rows):
        y = y0 + r * hh; a = a0; off = (r % 2) * .5
        while a < a1 - .02:
            L = min(a1 - a, bw * R.uniform(.75, 1.25) * (1 if a > a0 or not off else .5)); c = a + L / 2; a += L
            if r > rows - 1 - ragged and R.random() < (r - (rows - 1 - ragged)) / (ragged + 1): continue
            if hole and hole(c, y + hh / 2): continue
            t = mix(tint, R.choice(['#7f8aa8', '#c6cee4', '#8a9a90', '#9a96ac']), R.random() * .6); j = R.uniform(-.025, .025)
            if along == 'z': m.box((x1 - x0 + j, hh - .025, L - .025), ((x0 + x1) / 2, y + hh / 2, c), mat='stone', tint=t, bevel=.045, tile=.9)
            else: m.box((L - .025, hh - .025, z1 - z0 + j), (c, y + hh / 2, (z0 + z1) / 2), mat='stone', tint=t, bevel=.045, tile=.9)

def _arch(m, x, y0, rise, z, d=.42, th=.3, n=7, tint='#c2cce6'):
    """A pointed stone arch from (-x, y0) to (x, y0), apex `rise` higher."""
    for q in (-1, 1):
        for i in range(n):
            u = (i + .5) / n; px = q * x * (1 - u ** 1.7); py = y0 + rise * math.sin(u * math.pi / 2)
            v = (i + .5 + .1) / n; qx = q * x * (1 - v ** 1.7); qy = y0 + rise * math.sin(v * math.pi / 2)
            m.box((math.hypot(x, rise) / n * 1.12, th, d), (px, py, z), (0, 0, math.atan2(qy - py, qx - px)), 'rock', tint if i % 2 else mix(tint, '#8c96b4', .5), bevel=.035)
    m.box((.2, th * 1.45, d + .06), (0, y0 + rise + .03, z), mat='rock', tint='#e0e6f6', bevel=.035)

def belltower(m, seed=4):
    """The ruined chapel tower: open front and back so ball and camera run through, side walls outside the bell's swing
    (|x| > 1.62), pointed arches, broken belfry with a crooked roof and weather vane, ivy, ravens, one warm lamp."""
    R = random.Random(seed)
    for q in (-1, 1):
        x0, x1 = sorted((q * 1.66, q * 2.08))
        _blocks(m, x0, x1, -.2, 2.9 if q < 0 else 2.55, -1.0, 1.0, R, ragged=0 if q < 0 else 3, hole=lambda a, y: abs(a) < .34 and 1.0 < y < 2.05)
        for e in (-1, 1):                                              # a gothic window each side, warm and dim behind bars
            bar(m, (q * 1.87, 1.0, e * .12), (q * 1.87, 2.05, e * .12), .018, 4)
        for z in (-1.2, 1.2):                                          # corner piers, stepped buttresses
            hi = {(-1, 1): 3.55, (-1, -1): 3.55, (1, -1): 3.2, (1, 1): 2.9}[q, int(np.sign(z))]
            px0, px1 = sorted((q * 1.6, q * 2.18))
            _blocks(m, px0, px1, -.2, hi, z - .28, z + .28, R, along='x', bh=.4, bw=.6, tint='#bac4de')
            m.box((.72, .14, .7), (q * 1.9, .1, z), mat='rock', tint='#8c98b4', bevel=.04)
            m.box((.26, 1.1, .5), (q * 2.28, .4, z), (0, 0, q * .16), 'stone', '#98a4c2', .05)
        with m.at((q * 1.93, 0, 1.49)): ivy(m, .5, 2.9 if q < 0 else 1.7, seed + q, 5 if q < 0 else 3)
    for z in (-1.2, 1.2): _arch(m, 1.66, 2.82, .72 if z > 0 else .62, z)
    # the timber the bell hangs from, with iron straps
    m.box((3.7, .17, .24), (0, 3.1, 0), mat='wood', tint='#8a685a', bevel=.03, grain='x', tile=.7)
    for x in (-1.5, -.3, .3, 1.5): m.box((.07, .2, .27), (x, 3.1, 0), mat='paint', tint='#2a2c3a', bevel=.008)
    # belfry: what is left of the upper walls, then the roof sitting askew on its posts
    _blocks(m, -2.1, -1.66, 3.55, 4.5, -1.3, 1.3, R, ragged=3, hole=lambda a, y: abs(a) < .5 and y > 3.6)
    for x, z, h in ((-1.85, 1.15, 4.75), (-1.85, -1.15, 4.75), (1.7, -1.15, 4.6), (1.55, 1.1, 3.9)):
        bar(m, (x, 3.3, z), (x + R.uniform(-.05, .05), h, z), .08, 5, 'wood', '#7a5e56')
    bar(m, (-1.85, 4.72, -1.15), (1.7, 4.55, -1.15), .06, 4, 'wood', '#7a5e56'); bar(m, (-1.85, 4.72, -1.15), (-1.85, 4.75, 1.15), .06, 4, 'wood', '#7a5e56')
    with m.at((-.35, 4.66, -.3), (0, 0, .13)):
        m.lathe([(2.05, -.1), (1.3, .42), (.55, 1.0), (.12, 1.5), (0, 1.62)], 4, (0, 0, 0), (0, math.pi / 4, 0), 'shingle', '#6c6aa8', smooth=False, tile=1.1)
        bar(m, (0, 1.5, 0), (0, 2.25, 0), .028, 4)                     # weather vane: arrow and a little bat
        bar(m, (-.45, 2.02, 0), (.45, 2.02, 0), .018, 4, tint='#c8b070')
        m.prism([(.45, 1.93), (.66, 2.02), (.45, 2.11)], .02, mat='paint', tint='#c8b070', bevel=0)
        m.prism([(-.62, 1.9), (-.4, 1.98), (-.4, 2.06), (-.62, 2.14), (-.54, 2.02)], .02, mat='paint', tint='#c8b070', bevel=0)
        m.prism([(-.3, 2.38), (-.12, 2.3), (0, 2.42), (.12, 2.3), (.3, 2.38), (.17, 2.2), (.04, 2.22), (0, 2.14), (-.04, 2.22), (-.17, 2.2)], .025, mat='paint', tint='#14141f', bevel=0)
    for p, sd in (((-1.9, 4.5, .4), 1), ((1.9, 3.2, -1.2), 2), ((-1.75, 3.65, 1.2), 3), ((.9, 3.2, 0), 4)):
        with m.at(p, (0, R.uniform(0, 6.3), 0)): crow(m, 1.2, sd)
    # the one warm lamp, hung in the belfry beside the beam
    hang_lantern(m, (-1.28, 3.02, .5), .5, '#ffaa48', 30)
    m.light((.6, 3.3, .3), '#ffae60', 10, .15)
    m.light((0, 3.2, 2.6), '#7f9cff', 26, .5); m.light((3.4, 2.0, 0), '#6a88ff', 18, .4); m.light((-3.4, 2.0, 0), '#6a88ff', 18, .4)

def bell(m, mover=None):
    """The great bronze bell on its yoke: origin at the pivot, the bell centred 2.1 below (where the ball meets it)."""
    start = len(m.v); gold, dark = '#9a6a2c', '#5e3c1c'
    m.box((.86, .2, .24), (0, -.08, 0), mat='paint', tint='#6a4a36', bevel=.05)
    m.tube([(-.55, 0, 0), (.55, 0, 0)], .055, 6, 'paint', '#3a4054')
    for q in (-1, 1):
        m.box((.06, .3, .28), (q * .3, -.08, 0), mat='paint', tint='#3a4054', bevel=.01)
        m.tube([(q * .28, -.18, 0), (q * .1, -1.0, 0), (q * .09, -1.72, 0)], .034, 5, 'paint', '#5a6078')
    m.tube([(0, -.18, 0), (0, -1.75, 0)], .014, 4, 'paint', '#d8c090')
    m.lathe([(.5, -2.5), (.52, -2.46), (.45, -2.38), (.37, -2.25), (.33, -2.05), (.3, -1.88), (.24, -1.76), (.11, -1.7), (0, -1.69)], 24, mat='paint', tint=gold)
    for r, y in ((.515, -2.47), (.455, -2.38), (.325, -2.0), (.28, -1.83)):
        a = np.linspace(0, math.tau, 25); m.tube(np.stack([np.cos(a) * r, a * 0 + y, np.sin(a) * r], 1), .018, 4, 'paint', dark, caps=False)
    m.lathe([(0, -2.5), (.47, -2.5)], 24, mat='paint', tint='#1a1008')
    m.tube([(0, -2.3, 0), (0, -2.55, 0)], .025, 5, 'paint', '#3a4054'); m.ball(.085, 8, pos=(0, -2.57, 0), mat='paint', tint='#4a5068')
    with m.at((0, -2.12, .345)): skull(m, (0, 0, 0), 1.1, '#e8c070')
    for q in (-1, 1):
        m.tube([(q * .48, 0, 0), (q * .5, -.5, .08), (q * .46, -.85, .05)], .022, 4, 'paint', '#c8a870', sway=0)
        m.ball(.05, 6, (1, 1.8, 1), (q * .46, -.92, .05), mat='paint', tint='#a83a3a')
    glowpaint(m, start, warm=(-.7, .5, .5), key=(.3, .5, .8), amb=.22, warmth='#ffd090')
    m.halo((-.2, -2.0, .5), '#ffb860', .7, .1)

def rubble(m, seed=0):
    """Fallen blocks from the tower."""
    R = random.Random(seed)
    for i in range(R.randrange(2, 5)):
        s = R.uniform(.16, .4)
        m.box((s * 1.5, s * .8, s), (R.uniform(-.4, .4), s * .25, R.uniform(-.35, .35)), (R.uniform(-.5, .5), R.uniform(0, 3), R.uniform(-.5, .5)), 'stone', mix('#aab6d2', '#788098', R.random()), bevel=.05, tile=.9)

def ruinwall(m, w=2.4, h=1.1, seed=0):
    """A stretch of broken chapel wall along x, with a little ivy."""
    R = random.Random(seed)
    _blocks(m, -w / 2, w / 2, -.15, h, -.17, .17, R, ragged=3, along='x')
    _blocks(m, -w / 2 - .35, -w / 2, -.15, h * 1.5, -.22, .22, R, along='x', ragged=1)
    with m.at((-w / 4, 0, .2)): ivy(m, w / 3, h, seed, 3)

# -- h04: the haunted forest --------------------------------------------------------------------------------------------
def bigtree(m, seed=0, h=4.6, r=.55, face=True, hollow=False, lean=0.0, tint='#8a7266', eye=(3.6, 2.6, .5)):
    """A huge twisted forest tree with a face on +z. hollow: a great glowing mouth you could walk into; lean: the top
    bends towards +x (negative: -x)."""
    R = random.Random(seed); seg = 26 if hollow else 14; a = np.linspace(0, math.tau, seg + 1); ph = R.uniform(0, 6)
    H = h * .56; levels = ((0, 1.75), (.05, 1.3), (.14, 1.05), (.3, .92), (.48, .86), (.66, .8), (.84, .7), (1.0, .52))
    def bend(y): k = y / h; return lean * k * k * h * .5
    def rad(f, ang):
        k = np.interp(f, [p for p, _ in levels], [q for _, q in levels])
        return r * k * (1 + .13 * np.sin(ang * 5 + f * 7 + ph) * (1.4 if f < .2 else 1) + .07 * np.sin(ang * 9 - f * 11))
    surf(m, [np.stack([np.sin(a) * rad(f, a) + bend(H * f), np.full(seg + 1, H * f - (.1 if f == 0 else 0)), np.cos(a) * rad(f, a)], 1) for f, _ in levels], 'wood', tint, tile=1.1)
    top = np.array([bend(H), H - .1, 0.])
    def limb(p, d, L, rr, lvl):
        pts = [p]; d = d / np.linalg.norm(d)
        for i in range(3):
            d = d + np.array([R.uniform(-.5, .5), R.uniform(-.15, .35), R.uniform(-.5, .5)]); d /= np.linalg.norm(d); p = p + d * L / 3; pts.append(p)
        m.tube(pts, np.linspace(rr, rr * .5 if lvl < 2 else .01, 4), (7, 5, 3)[lvl], 'wood', tint, caps=False, sway=0 if lvl < 2 else .03)
        if lvl < 2:
            for k in range(3 if lvl == 0 else 2): limb(pts[3 - (k > 1)], np.array([R.uniform(-1, 1), R.uniform(0, .9), R.uniform(-1, 1)]) + d * .5, L * R.uniform(.55, .75), rr * .48, lvl + 1)
    for k, dx in enumerate((-1.0, .9, lean * 2 or .15)):
        limb(top + [dx * r * .25, -.1, 0], np.array([dx + lean, R.uniform(.7, 1.3), R.uniform(-.5, .3)]), h * .3, r * .42, 0)
    for k in range(6):                                                  # roots gripping the ground (none across the mouth)
        q = k * math.tau / 6 + R.uniform(-.2, .2) + .5 if not hollow else (1.25, 1.95, 2.7, -2.7, -1.95, -1.25)[k]; dx, dz = math.sin(q), math.cos(q)
        m.tube([(dx * r, r * 1.1, dz * r), (dx * r * 1.9, r * .34, dz * r * 1.9), (dx * r * 2.6 + R.uniform(-.2, .2), .08, dz * r * 2.6), (dx * r * 3.3, -.12, dz * r * 3.1)], [r * .36, r * .24, r * .14, .02], 5, 'wood', tint, caps=False)
    if not face: return
    fs = [p for p, _ in levels]; ring = np.stack([rad(f, a) for f in fs])
    def fz(x, y):
        """How far forward the bark is at (x, y): read off the trunk's own faces, so faces laid on it never sink in."""
        f = min(1, max(0, y / H)); q = np.array([np.interp(f, fs, ring[:, j]) for j in range(seg + 1)]); px, pz = np.sin(a) * q, np.cos(a) * q; best = 0.0
        for j in range(seg):
            if pz[j] + pz[j + 1] > 0 and (px[j] - x) * (px[j + 1] - x) <= 0 and px[j] != px[j + 1]: best = max(best, pz[j] + (pz[j + 1] - pz[j]) * (x - px[j]) / (px[j + 1] - px[j]))
        return best
    def patch(pts, mat, col_, off=.03):
        """A shape of (x, y) points laid onto the bark: a fan from its middle, cut fine enough to follow the trunk."""
        pts = np.array(pts, float); c = pts.mean(0); V = [c]; n = len(pts); K = 6
        for i in range(n):
            for k in range(K): V.append(pts[i] + (pts[(i + 1) % n] - pts[i]) * k / K)
        rings = (1.0, .8, .6, .4, .2); V = [c + (v - c) * f for f in rings for v in V[1:]] + [c]; N = n * K
        P = [(x + bend(y), y, fz(x, y) + off) for x, y in V]
        f = [[k * N + i, k * N + (i + 1) % N, k * N + N + (i + 1) % N, k * N + N + i] for k in range(len(rings) - 1) for i in range(N)] + [[(len(rings) - 1) * N + i, (len(rings) - 1) * N + (i + 1) % N, len(rings) * N] for i in range(N)]
        m.add(P, [(0, 0, 1)] * len(P), f, mat, col_)
    ey = H * (.66 if hollow else .5); ex = r * .4
    for q in (-1, 1):
        patch([(q * ex * .35, ey - r * .02), (q * ex * 1.65, ey + r * .3), (q * ex * 1.3, ey - r * .2), (q * ex * .75, ey - r * .25)], 'glow', eye, .06)
        m.tube([(q * ex * .2 + bend(ey), ey + r * .08, fz(ex * .2, ey) + .1), (q * ex + bend(ey), ey + r * .3, fz(ex, ey) + .12), (q * ex * 1.85 + bend(ey), ey + r * .48, fz(ex * 1.8, ey) + .05)], [r * .1, r * .13, r * .04], 5, 'wood', mix(tint, '#201810', .35))
        m.halo((q * ex + bend(ey), ey, fz(ex, ey) + .3), '#ffb030', r * 1.3, .2)
    m.tube([(bend(ey), ey - r * .05, fz(0, ey) + .02), (bend(ey), ey - r * .32, fz(0, ey) + r * .26), (bend(ey), ey - r * .44, fz(0, ey - r * .44) + .05)], [r * .12, r * .13, r * .04], 6, 'wood', tint)
    if hollow:
        w, top_ = r * .66, H * .46
        mouth = [(-w, .06), (w, .06), (w * 1.06, top_ * .45), (w * .72, top_ * .8), (0, top_), (-w * .72, top_ * .8), (-w * 1.06, top_ * .45)]
        patch(mouth, 'glow', (.004, .045, .025), .05); patch([(x * .66, .06 + y * .68) for x, y in mouth], 'glow', (.018, .17, .07), .07); patch([(x * .3, .06 + y * .36) for x, y in mouth], 'glow', (.14, .6, .2), .09)
        m.tube([(x * 1.07, y * 1.05, fz(x, max(y, .1)) + .09) for x, y in mouth[1:] + mouth[:1]], r * .085, 6, 'wood', mix(tint, '#201810', .3))
        for i, x in enumerate((-.72, -.36, 0, .36, .72)):                # fangs, top and bottom
            y = top_ * (1 - .24 * abs(x) ** 1.5); L = top_ * (.2 if i % 2 else .28)
            m.tube([(x * w, y + .02, fz(x * w, y) + .1), (x * w * .96, y - L, fz(x * w, y - L) + .14)], [r * .09, .005], 5, 'paint', '#e8dcc0')
        for x in (-.55, -.18, .2, .58): m.tube([(x * w, .03, fz(x * w, .1) + .1), (x * w * 1.04, .06 + top_ * .14, fz(x * w, .2) + .15)], [r * .08, .005], 5, 'paint', '#d8ccb0')
        m.light((0, top_ * .45, r * 1.5), '#60ff90', 30, .35); m.halo((0, top_ * .4, r + .35), '#30c070', r * 1.5, .15)
        m.emitter('wisps', (0, .4, r + .4), n=10, spread=1.0, size=.4, rise=1.6, c0='#70e0a0', c1='#308060', alpha=.08)
    else:
        my = H * .27; w = r * .5
        patch([(-w, my + r * .12), (-w * .4, my - r * .02), (0, my + r * .1), (w * .4, my - r * .05), (w, my + r * .15), (w * .55, my - r * .3), (0, my - r * .42), (-w * .55, my - r * .28)], 'paint', '#06070a', .04)
    m.light((0, ey, r * 1.9), '#ffb040', 9 * r / .55, .2)

def eyes(m, seed=0):
    """A pair of eyes watching from the dark."""
    R = random.Random(seed); y = R.uniform(.35, 1.3); tint = R.choice([(4.0, 3.2, .4), (4.0, 3.2, .4), (.8, 4.0, 1.4), (4.2, 1.0, .3)])
    for q in (-1, 1):
        with m.at((q * .09, y, 0), (0, 0, q * .3)): m.ball(.043, 6, (1.35, .7, .5), mat='glow', tint=tint); m.ball(.013, 4, (.5, 1.6, .5), (0, 0, .024), mat='paint', tint='#050505')
    m.halo((0, y, .08), '#c0e040' if tint[0] > 1 else '#40f080', .42, .3)

def shroomring(m, seed=0, r=.5, n=9):
    """A fairy ring of toadstools glowing teal."""
    R = random.Random(seed)
    for i in range(n):
        a = i * math.tau / n + R.uniform(-.2, .2); x, z = math.cos(a) * r, math.sin(a) * r; h = R.uniform(.09, .22)
        m.cyl(.022, .014, h, 4, cap=False, pos=(x, -.02, z), mat='paint', tint='#d8e8d8')
        m.lathe([(h * .55, 0), (h * .42, h * .32), (0, h * .48)], 7, (x, h - .035, z), mat='glow', tint=(.2, 2.2, 1.9))
    m.halo((0, .2, 0), '#30e8d0', r * 2.6, .12); m.light((0, .35, 0), '#30e8d0', 5, .25)

def stump(m, mover=None):
    """The stump in the lane: a gnarled, grumpy tree stump filling a cylinder 0.3 across, 0.5 tall."""
    seg = 18; a = np.linspace(0, math.tau, seg + 1)
    surf(m, [np.stack([np.sin(a) * k * (1 + .09 * np.sin(a * 6)), np.full(seg + 1, y), np.cos(a) * k * (1 + .09 * np.sin(a * 6))], 1) for k, y in ((.36, -.25), (.3, -.17), (.27, 0), (.28, .17), (.3, .24))], 'wood', '#a87c5e')
    m.lathe([(.29, .235), (.25, .25), (0, .255)], seg, mat='wood', tint='#e8c090')
    for r in (.08, .16, .22): m.tube(np.stack([np.cos(a) * r, a * 0 + .258, np.sin(a) * r], 1), .007, 3, 'wood', '#7a5030', caps=False)
    for q in range(5): x = q * math.tau / 5 + .3; m.tube([(math.sin(x) * .24, -.1, math.cos(x) * .24), (math.sin(x) * .42, -.24, math.cos(x) * .42)], [.08, .015], 5, 'wood', '#8a6048')
    for q in (-1, 1):
        m.ball(.052, 8, (1, 1.15, .5), (q * .09, .07, .285), mat='wood', tint=(3.0, 2.6, .9)); m.ball(.022, 6, (1, 1.2, .6), (q * .085, .06, .316), mat='wood', tint=(.02, .02, .02))
        m.tube([(q * .02, .12, .3), (q * .16, .18, .27)], .024, 5, 'wood', '#5a3a28')
    m.tube([(-.11, -.1, .27), (-.04, -.055, .295), (.04, -.055, .295), (.11, -.1, .27)], .016, 4, 'wood', '#2a1810')
    for x, y, z, r in ((-.2, .25, .1, .07), (.14, .25, -.17, .09), (.27, -.12, .1, .06)): m.blob(r, 0, .4, 2.5, (1.2, .55, 1), (x, y, z), mat='wood', tint=(.3, 1.5, .4))
    _one(m, 'wood', mover)

def _roots(m, ctx, seed=0):
    """Roots snaking along the foot of the course walls, humping up and diving under."""
    R = random.Random(seed); P = ctx.foot.simplify(.02); geoms = list(P.geoms) if hasattr(P, 'geoms') else [P]; tee = ctx.hole['tee']
    for g in geoms:
        out = g.buffer(.2).exterior; s = R.uniform(0, 1)
        while s < out.length - 1.5:
            L = R.uniform(1.4, 2.8); pts = []
            for i, q in enumerate(np.linspace(s, min(s + L, out.length), 9)):
                a = np.array(out.interpolate(q).coords[0]); b = np.array(out.interpolate(q + .05).coords[0]); d = (b - a) / max(1e-6, np.linalg.norm(b - a)); n = np.array([d[1], -d[0]])
                if g.contains(Point(a + n * .1)): n = -n
                a = a + n * (abs(math.sin(i * 1.3 + s)) * .22); pts.append((a[0], _course_y(ctx.hole, *a) + .03 + .15 * max(0, math.sin(i * 1.7 + s)) - (.12 if i in (0, 8) else 0), a[1]))
            if not (abs(pts[0][0] - tee[0]) < 2.5 and pts[0][2] > tee[1] + 1): m.tube(pts, [.02, .06, .085, .09, .085, .075, .065, .045, .01], 4, 'wood', '#8a6c58', caps=False)
            s += L + R.uniform(.1, .9)

# -- h05: the gravedigger's yard ----------------------------------------------------------------------------------------
LETTERS.update({
    'G': [[(.85, .82), (.6, 1), (.22, 1), (0, .76), (0, .24), (.22, 0), (.63, 0), (.85, .2), (.85, .48), (.45, .48)]],
    'O': [[(.22, 0), (.63, 0), (.85, .24), (.85, .76), (.63, 1), (.22, 1), (0, .76), (0, .24), (.22, 0)]],
    'D': [[(0, 0), (0, 1), (.55, 1), (.85, .74), (.85, .26), (.55, 0), (0, 0)]],
    'S': [[(.82, .84), (.6, 1), (.2, 1), (0, .78), (.18, .56), (.66, .45), (.85, .23), (.63, 0), (.22, 0), (.02, .16)]]})

def wordstone(m, word='RIP', w=1.2, h=1.05, seed=1, tint='#c6c2cc', paint='#e8e0c8'):
    """A broad headstone facing +z with one word cut deep and limed so it reads from across the lawn."""
    R = random.Random(seed)
    m.box((w * 1.15, .18, .46), (0, .05, 0), mat='rock', tint='#7a7480', bevel=.04)
    with m.at((0, .1, 0), (0, 0, R.uniform(-.04, .04))):
        m.prism(_outline('round', w, h), .2, mat='rock', tint=tint, bevel=.04, tile=.9, grime=.4)
        m.tube([(x * .9, y * .93 + .03, .105) for x, y in _outline('round', w, h)[2:-1]], .02, 4, 'rock', '#e8e4ec')
        lh = min(.28, w * .84 / (len(word) * 1.0))
        carve(m, word, 0, h * .36, .114, lh, '#141018'); carve(m, word, .012, h * .36 + .012, .128, lh, paint)
        if h > .8: skull(m, (0, h * .8, .1), 1.1, '#e8e4d8')
    for q in (-1, 1): moss_patch(m, (q * w * .45, .16, .14), .1, sub=1)
    with m.at((w * .62, 0, .25)): candles(m, seed, 3, light=7)
    m.light((0, 1.0, .9), '#ffe0a0', 8, .2)

def gravepit(m, w=.9, d=1.5, seed=0):
    """Dresses the lip of an open grave: trodden earth and two planks laid flush with the lawn (the hole itself is real)."""
    R = random.Random(seed)
    def flat(pts, y, mat, tint): m.add([(x, y, z) for x, z in pts], [(0, 1, 0)] * len(pts), [[0, i, i + 1] for i in range(1, len(pts) - 1)], mat, tint, tile=.8)
    for sx, sz, L, across in ((0, -1, w, True), (0, 1, w, True), (-1, 0, d, False), (1, 0, d, False)):
        n = int(L / .15) + 2
        for i in range(n):
            u = -L / 2 - .08 + (L + .16) * i / (n - 1); cx, cz = (u, sz * (d / 2 + .08)) if across else (sx * (w / 2 + .08), u)
            a0 = R.uniform(0, 6); flat([(cx + math.cos(a0 + k) * R.uniform(.07, .15), cz + math.sin(a0 + k) * R.uniform(.07, .15)) for k in range(0, 6)], .004 + .0006 * (i % 4), 'rock', mix('#6a4632', '#96684a', R.random()))
    for q in (-1, 1):                                       # planks along the long sides, flush
        x = q * (w / 2 + .085); flat([(x - .065, -d / 2 - .2), (x + .065, -d / 2 - .2), (x + .065, d / 2 + .2), (x - .065, d / 2 + .2)], .008, 'wood', '#d8aa78')
    for q in (-1, 1):                                       # a dim rim of light down in the hole
        m.halo((0, -.45, q * d * .25), '#ff9a40' if q < 0 else '#a070ff', .7, .2)

def skelhand(m, seed=0):
    """A bony arm bursting out of a little mound and reaching towards +x: it flings the ball back out."""
    R = random.Random(seed); bone = '#f4eed8'
    earth_mound(m, seed, (0, 0, 0), (.3, .16, .3))
    for i in range(5): m.blob(R.uniform(.04, .08), 0, .4, 2, (1, .7, 1), (R.uniform(-.34, .34), .07, R.uniform(-.34, .34)), mat='rock', tint='#8a6248', seed=i)
    def b(p, q, r): m.tube([p, q], [r, r * .7], 5, 'paint', bone); m.ball(r * 1.3, 5, pos=q, mat='paint', tint=bone)
    b((-.02, .05, 0), (.0, .42, 0), .055)
    for q in (-1, 1): b((.0, .44, q * .025), (.3, .52, q * .045), .03)
    wr = np.array((.34, .52, 0.0)); m.ball(.06, 7, (1.1, .6, 1.2), tuple(wr), mat='paint', tint=bone)
    for i, z in enumerate((-.14, -.05, .04, .13)):
        k = wr + (.1, .04 - abs(z) * .1, z * .9); t = k + (.1, -.01, z * .35); e = t + (.04, -.11, z * .1)
        b(tuple(wr), tuple(k), .022); b(tuple(k), tuple(t), .019); b(tuple(t), tuple(e), .015)
    b(tuple(wr), tuple(wr + (.02, -.03, .17)), .024); b(tuple(wr + (.02, -.03, .17)), tuple(wr + (.13, -.1, .2)), .018)
    m.light((.2, 1.1, .6), '#d0e0ff', 12, .15); m.halo((.35, .5, .05), '#a8c8ff', .7, .1)

def bigangel(m, s=1.0):
    """A tall weathered angel on a stepped plinth, wings spread, head bowed; a lantern at its foot lights it from below."""
    st = '#cdd4e4'
    with m.at((0, 0, 0), scale=s):
        for w, y, hh in ((1.7, 0, .24), (1.35, .24, .2), (.95, .44, .7), (1.15, 1.14, .14)):
            m.box((w, hh, w * .8), (0, y + hh / 2, 0), mat='stone', tint='#aab2c8', bevel=.035, tile=.8)
        carve(m, 'RIP', 0, .68, .39, .2)
        m.lathe([(.44, 1.28), (.37, 1.42), (.26, 1.8), (.2, 2.15), (.25, 2.42), (.27, 2.56), (.12, 2.7), (0, 2.72)], 18, mat='rock', tint=st, wobble=.07)
        for i in range(7):                                  # folds of the robe
            a = -1.2 + i * .4; m.tube([(math.sin(a) * .42, 1.3, math.cos(a) * .42), (math.sin(a) * .28, 1.75, math.cos(a) * .27), (math.sin(a) * .2, 2.18, math.cos(a) * .2)], [.045, .03, .012], 4, 'rock', '#e4e9f4')
        m.ball(.17, 12, (1, 1.08, 1), (0, 2.86, .05), mat='rock', tint=st)
        m.ball(.19, 10, (1.05, 1.0, .9), (0, 2.9, -.02), mat='rock', tint='#a8b0c8')
        for q in (-1, 1):
            m.tube([(q * .24, 2.5, 0), (q * .26, 2.18, .2), (q * .04, 2.3, .34)], [.085, .065, .045], 8, 'rock', st)
            wing = [(.0, 0), (.22, .42), (.62, .86), (1.02, 1.02), (.98, .66), (1.06, .42), (.86, .36), (.92, .1), (.7, .08), (.72, -.2), (.5, -.14), (.48, -.44), (.28, -.3), (.2, -.56), (.06, -.3)]
            m.prism([(q * x, y) for x, y in wing], .07, (q * .14, 2.3, -.2), (0, q * .28, 0), 'rock', '#b4bcd4', .02)
            with m.at((q * .14, 2.3, -.2), (0, q * .28, 0)):
                m.tube([(q * x, y, .05) for x, y in wing[:4]], [.075, .06, .045, .02], 6, 'rock', '#dde2f0')
                for x, y in ((.92, .9), (.92, .44), (.78, .12), (.6, -.16), (.38, -.38)): m.tube([(q * .14, .2, .055), (q * x * .55, y * .6 + .1, .065), (q * x * .93, y, .045)], [.028, .024, .004], 4, 'rock', '#e8ecf6')
        a = np.linspace(0, math.tau, 17); m.tube(np.stack([np.cos(a) * .2, 3.15 + a * 0, .03 + np.sin(a) * .2], 1), .018, 4, 'glow', (2.4, 1.8, .8), caps=False)
        for q in (-.62, .62):
            with m.at((q, .24, .55)): _lamp_head(m, '#ffc860', 0, 1.1)
        m.light((0, .9, 1.4), '#ffc060', 46, .15); m.light((-1.4, 3.2, .8), '#8890ff', 24, .4)
        for q in (-1, 1):
            with m.at((q * .55, .46, .35)): candles(m, 5 + q, 4, light=0, plate=False)

def coffin(m, seed=0, lidoff=False):
    """A plain plank coffin lying along x."""
    hexa = [(-.65, -.17), (.25, -.3), (.65, -.18), (.65, .18), (.25, .3), (-.65, .17)]
    m.prism(hexa, .3, mat='wood', tint='#a87858', bevel=.02, axis='y', grain='x', tile=.6)
    with m.at((.0, .3, .12 if lidoff else 0), (0, .12 if lidoff else 0, 0)):
        m.prism([(x * 1.04, z * 1.06) for x, z in hexa], .06, mat='wood', tint='#c09068', bevel=.015, axis='y', grain='x', tile=.6)
        m.box((.6, .015, .045), (.08, .066, 0), mat='paint', tint='#d8b060', bevel=0); m.box((.045, .015, .3), (.25, .067, 0), mat='paint', tint='#d8b060', bevel=0)

def gravecart(m):
    """The gravedigger's handcart, a coffin aboard, lantern on a pole."""
    for q in (-1, 1):
        a = np.linspace(0, math.tau, 17); m.tube(np.stack([np.cos(a) * .4, .4 + np.sin(a) * .4, a * 0 + q * .5], 1), .05, 5, 'wood', '#8a6448', caps=False)
        for t in range(6): t = t * math.pi / 6; bar(m, (-math.cos(t) * .38, .4 - math.sin(t) * .38, q * .5), (math.cos(t) * .38, .4 + math.sin(t) * .38, q * .5), .022, 4, 'wood', '#a87c58')
        m.box((1.6, .2, .06), (0, .68, q * .4), mat='wood', tint='#9a7050', bevel=.015, grain='x')
        m.tube([(.75, .58, q * .34), (1.6, .44, q * .34)], .035, 5, 'wood', '#a87c58')
    m.box((1.55, .08, .84), (0, .55, 0), mat='wood', tint='#7a5840', bevel=.015, grain='x')
    with m.at((-.05, .6, 0), (0, .08, .07)): coffin(m, 1, True)
    bar(m, (-.75, .55, .42), (-.8, 1.8, .42), .03, 4, 'wood', '#8a6448'); hang_lantern(m, (-.55, 1.8, .44), .3, '#ffc050', 22); bar(m, (-.8, 1.78, .42), (-.55, 1.8, .44), .02, 4, 'wood', '#8a6448')

def shed(m):
    """The gravedigger's lean-to: plank walls, a sagging slate roof, one lit window, tools against the wall."""
    for i in range(9):
        x = -1.0 + i * .25; h = 1.7 + .035 * i
        m.box((.235, h, .08), (x, h / 2 - .05, .55), mat='wood', tint=mix('#9a7860', '#665868', (i * 7 % 5) / 5), bevel=.012, tile=.7)
    for q in (-1.08, 1.08): m.box((.1, 1.9, 1.15), (q, .9, -.0), mat='wood', tint='#705a58', bevel=.015, tile=.7)
    m.box((2.5, .1, 1.6), (0, 1.98, .02), (.14, 0, .125), 'shingle', '#8a7a98', .02, tile=1.0)
    _window(m, -.45, 1.05, .59, .46, .5, halo=True, arch=False)
    m.box((.56, 1.25, .05), (.5, .6, .6), mat='wood', tint='#4a3830', bevel=.01)
    for x, a in ((-1.0, .18), (.95, -.2)):
        with m.at((x, .02, .85), (-.25, 0, a)): shovel(m)
    with m.at((.15, 0, .85)): candles(m, 3, 3, light=8)
    m.light((-.45, 1.1, 1.3), '#ffa840', 14, .15)

def spoil(m, seed=0, shovels=1):
    """A big heap of dug earth with a shovel or two and a stray skull."""
    R = random.Random(seed)
    earth_mound(m, seed, (0, 0, 0), (.65, .36, .5)); earth_mound(m, seed + 4, (.45, 0, .2), (.35, .2, .3))
    for i in range(shovels):
        with m.at((R.uniform(-.25, .25), .24, R.uniform(-.1, .1)), (R.uniform(-.15, .15), 0, -.35 if i % 2 else .3)): shovel(m)
    skull(m, (-.35, .24, .42), 1.4, '#e8e2cc'); pebbles(m, seed)

# -- h06: the fallen moon -----------------------------------------------------------------------------------------------
def t_moon(n):
    """Moon dust: soft grey seas and dozens of little craters, lit from the upper left."""
    img = ramp(tnoise(n, 5, 91, 5) * .65 + tnoise(n, 60, 92, 2) * .35, (.2, '#9aa6c6'), (.5, '#c2cce4'), (.8, '#e2e8f6'))
    y, x = np.mgrid[0:n, 0:n] / n; R = random.Random(93)
    for k in range(70):
        cx, cy, r = R.random(), R.random(), .012 + .05 * R.random() ** 3
        dx = (x - cx + .5) % 1 - .5; dy = (y - cy + .5) % 1 - .5; d = np.hypot(dx, dy) / r; lit = (dx + dy) / (r * 1.4)
        img = img * (1 + np.where(d < 1, -.2 + .22 * lit, 0) + .28 * np.exp(-((d - 1.08) / .18) ** 2) * np.clip(.5 - lit, 0, 1))[..., None]
    return np.clip(img, 0, 1)
TEXTURES['moon'] = t_moon
MATERIALS['moon'] = dict(tex='moon', clear=True)

def _moon_craters(ground, ctx):
    """Paint the real dents of the moon (the surface's humps) darker inside with a pale lip, so the eye reads the slopes."""
    for i, s in enumerate(ctx.hole['surfaces']):
        if i >= len(ground.c) or s.get('look') != 'moon': continue
        p = ground.v[i][:, [0, 2]]; k = np.ones(len(p)); R = 4.1
        big = np.array(s['poly']).mean(0); d = np.linalg.norm(p - big, axis=1)
        k *= 1 + .18 * np.clip((d - R * .78) / (R * .22), 0, 1)                                  # bright round the edge
        for h in s.get('shape') or []:
            if h['t'] != 'hump' or h['r'] > 2: continue
            q = np.linalg.norm(p - h['at'], axis=1) / h['r']
            k *= 1 - .6 * np.clip(1.15 - q ** 2 * 1.6, 0, 1) + .6 * np.exp(-((q - .92) / .11) ** 2)
        k *= .82 + .36 * fbm(p * .9, 3, 97)
        ground.c[i] = ground.c[i] * k[:, None]

def standing(m, h=2.2, seed=0, rune=True, tint='#8c8c9c'):
    """A rough standing stone facing +z, with a glowing rune."""
    R = random.Random(seed); w = h * R.uniform(.2, .27)
    pts = [(-w, -.15), (w, -.15), (w * 1.05, h * .45), (w * .8, h * .86), (w * R.uniform(-.1, .4), h), (-w * .72, h * .9), (-w * 1.1, h * .5)]
    with m.at((0, 0, 0), (R.uniform(-.08, .08), 0, R.uniform(-.1, .1))):
        m.prism(pts, w * .9, mat='rock', tint=tint, bevel=.09, tile=1.2, grime=.45)
        if rune:
            z = w * .45 + .012; y = h * .55; s = w * .55
            # Only signs of the night sky. Never letters or real runes: several (the zigzag, the forked one) are hate symbols.
            ring = lambda r, a, b, n=14, cx=0, cy=0: [(cx + math.cos(a + (b - a) * k / n) * r, cy + math.sin(a + (b - a) * k / n) * r) for k in range(n + 1)]
            shapes = [ring(.8, .7, math.tau - .7) + ring(.62, math.tau - 1.15, 1.15, 12, .3)[1:-1] + ring(.8, .7, .7, 1)[:1],     # crescent
                      [(math.cos(k * .62) * (.1 + k * .042), math.sin(k * .62) * (.1 + k * .042)) for k in range(20)],              # spiral
                      [(math.sin(k * math.pi / 5) * (.95 if k % 2 == 0 else .4), math.cos(k * math.pi / 5) * (.95 if k % 2 == 0 else .4)) for k in range(11)],  # star
                      ring(.75, 0, math.tau, 18)]                                                                                    # full moon
            m.tube([(x * s, y + v * s, z) for x, v in shapes[seed % 4]], w * .075, 4, 'glow', (.7, 1.6, 2.8))
            m.halo((0, y, z + .2), '#60a0ff', h * .55, .12); m.light((0, y, z + .5), '#80b0ff', 8, .2)
    for i in range(3): m.blob(R.uniform(.1, .24), 0, .4, 2, (1.2, .6, 1), (R.uniform(-w * 1.6, w * 1.6), .03, R.uniform(-.1, w + .25)), mat='rock', tint='#6c7494', seed=seed + i, flat=True)

def moonstone(m, h=3.6, seed=1):
    """The great stone behind the cup: a crescent and stars cut into it, shining."""
    standing(m, h, seed, False, '#9898ac'); w = h * .25; z = w * .5 + .03
    a = np.linspace(.75, math.tau - .75, 22); r = h * .14
    outer = [(math.cos(t) * r, h * .6 + math.sin(t) * r, z) for t in a]; inner = [(r * .42 + math.cos(t) * r * .78, h * .6 + math.sin(t) * r * .74, z) for t in np.linspace(math.tau - 1.15, 1.15, 22)]
    P = outer + inner; n = len(a)
    m.add(P, [(0, 0, 1)] * len(P), [[i, i + 1, 2 * n - 2 - i, 2 * n - 1 - i] for i in range(n - 1)], 'glow', (1.5, 2.2, 3.4))
    for x, y, s in ((.32, .8, .06), (.14, .36, .045), (-.34, .3, .035)):
        m.prism([(0, s * 2), (s * .4, s * .4), (s * 2, 0), (s * .4, -s * .4), (0, -s * 2), (-s * .4, -s * .4), (-s * 2, 0), (-s * .4, s * .4)], .02, (x * w * 1.6, h * y, z), mat='glow', tint=(1.8, 2.4, 3.4), bevel=0)
    m.halo((0, h * .6, z + .3), '#80b0ff', h * .75, .1); m.light((0, h * .55, z + 1.2), '#a0c4ff', 40, .4)

def moonshard(m, seed=0):
    """Broken slabs of moon-struck rock heaved out of the split earth."""
    R = random.Random(seed)
    for i in range(3):
        s = R.uniform(.12, .34)
        with m.at((R.uniform(-.3, .3), 0, R.uniform(-.3, .3)), (R.uniform(-.6, .6), R.uniform(0, 6), R.uniform(-.6, .6))):
            m.prism([(-s, -.1), (s * .8, -.1), (s * R.uniform(.4, 1), s * .7), (-s * .2, s * R.uniform(1.0, 1.9)), (-s, s * .5)], s * .5, mat='rock', tint=mix('#e8ecff', '#9aa4c8', R.random()), bevel=.035)

def moonlight(m, r=4.5, n=12):
    """The glow pouring off the fallen moon: cold lamps and soft halos all round its rim, centred on the origin."""
    for i in range(n):
        a = i * math.tau / n; x, z = math.cos(a) * r, math.sin(a) * r
        if z > r * .8: continue                                     # not across the way in
        m.light((x, .5, z), '#b8d0ff', 10, .5); m.halo((x, .22, z), '#7ea4ff', 2.0, .13)
    for x, z in ((0, 0), (-2, -2), (2, -2), (-2, 2), (2, 2)): m.light((x, 2.6, z), '#e4ecff', 24, 1.2)
    m.emitter('wisps', (0, .1, -1), n=18, spread=7, size=.7, rise=2.4, alpha=.07, c0='#cfe0ff', c1='#8ab0ff')
    m.emitter('fireflies', (0, 1.1, 0), n=46, spread=10, size=.06, c0='#ffffff', c1='#a8c8ff')
    m.emitter('fireflies', (0, 5.5, -24), n=110, spread=44, size=.2, rise=6, life=14, drift=.05, c0='#ffffff', c1='#cfe0ff')        # low stars, where the player looks

# -- h07: the spider's hollow -------------------------------------------------------------------------------------------
SILK = (.55, .6, .9)
def spider(m, mover=None):
    """Great big Itsy Bitsy: body high over the ball, eight striped legs whose thick shins are the mover's eight cylinders."""
    feet = [q['at'] for q in mover['parts']] if mover else [[math.cos((i + .5) * math.pi / 4) * (1.55 if i % 2 else 2.35), .5, math.sin((i + .5) * math.pi / 4) * (1.55 if i % 2 else 2.35)] for i in range(8)]
    R = random.Random(8); dark, mid, stripe = '#5a3a86', '#7a4aa8', '#ff9a20'
    for i, (fx, _, fz) in enumerate(feet):
        d = np.array([fx, 0, fz]) / math.hypot(fx, fz); f = np.array([fx, 0, fz])
        hip = d * .3 + [0, 1.1, 0]; knee = f * .66 + [0, 1.95 if i % 2 else 2.15, 0]; ankle = f + [0, 1.0, 0]
        m.tube([hip, (hip + knee) / 2 + [0, .2, 0], knee], [.085, .095, .08], 6, 'paint', mid)
        m.tube([knee, (knee + ankle) / 2 + d * .06, ankle], [.08, .085, .12], 6, 'paint', dark)
        m.ball(.11, 7, pos=tuple(knee), mat='paint', tint=stripe); m.ball(.14, 8, pos=tuple(ankle), mat='paint', tint=mid)
        for k, (y0, y1, c) in enumerate(((0, .14, dark), (.14, .34, stripe), (.34, .62, dark), (.62, .82, stripe), (.82, 1.0, mid))):
            m.cyl(.13, .13, y1 - y0, 9, cap=k in (0, 4), pos=(fx, y0, fz), mat='paint', tint=c)
        for k in range(12):
            a = R.uniform(0, 6.3); y = R.uniform(.2, .95); u = np.array([math.cos(a), .5, math.sin(a)])
            m.tube([(fx + math.cos(a) * .12, y, fz + math.sin(a) * .12), np.array((fx, y, fz)) + u * .2], [.012, .002], 3, 'paint', '#c8a0e8', caps=False)
    m.blob(.56, 3, .06, 2.0, (1.0, .9, 1.08), (0, 1.24, -.3), mat='paint', tint=mid, tint2='#9a62c8', seed=3)
    for x, y, z, r in ((0, 1.71, -.42, .17), (-.27, 1.63, -.55, .1), (.27, 1.63, -.55, .1), (0, 1.62, -.72, .11), (0, 1.66, -.1, .09)):
        m.ball(r, 9, (1, .45, 1), (x, y, z), mat='paint', tint=stripe)
    for i in range(70):                                                      # fuzz
        u = np.array([R.gauss(0, 1), abs(R.gauss(0, 1)) * .8, R.gauss(0, 1)]); u /= np.linalg.norm(u); p = np.array([0, 1.24, -.3]) + u * [.55, .5, .6]
        m.tube([p, p + u * R.uniform(.08, .15)], [.012, .002], 3, 'paint', '#d0a8f0', caps=False)
    m.ball(.34, 16, (1.05, .92, .95), (0, 1.08, .28), mat='paint', tint=mid)
    for q in (-1, 1):
        m.ball(.135, 12, (1, 1.1, .7), (q * .14, 1.2, .54), mat='glow', tint=(1.8, 1.9, 1.4))
        m.ball(.065, 8, (1, 1.15, .5), (q * .12, 1.18, .63), mat='paint', tint='#0c0812'); m.ball(.022, 5, pos=(q * .12 + .025, 1.22, .665), mat='glow', tint=(3, 3, 3))
        m.ball(.055, 8, pos=(q * .28, 1.34, .42), mat='glow', tint=(.6, 2.6, .5)); m.ball(.035, 6, pos=(q * .11, 1.39, .52), mat='glow', tint=(.6, 2.6, .5))
        m.tube([(q * .06, 1.33, .6), (q * .16, 1.4, .63), (q * .27, 1.33, .54)], .028, 5, 'paint', '#1c1028')     # worried eyebrows
        m.tube([(q * .1, .93, .55), (q * .12, .8, .62), (q * .06, .68, .6)], [.055, .035, .004], 6, 'paint', '#f0e8d0')   # fangs
    m.tube([(-.14, .97, .58), (0, .92, .61), (.14, .97, .58)], .022, 5, 'paint', '#1c1028')
    m.halo((0, 1.2, .72), '#b0ff80', .8, .15)

def orbweb(m, r=2.2, seed=1, y=None, spokes=17, rings=11, fat=.011):
    """A huge orb web facing +z, centred r+0.25 up (or at y), with guy threads off to the sides."""
    R = random.Random(seed); cy = r + .25 if y is None else y
    angs = [i * math.tau / spokes + R.uniform(-.1, .1) for i in range(spokes)]; lens = [r * R.uniform(.9, 1.12) for _ in angs]
    at = lambda a, l, z=0: (math.cos(a) * l, cy + math.sin(a) * l * .92, z)
    for a, L in zip(angs, lens): m.tube([(0, cy, 0), at(a, L * 1.04)], fat * .8, 3, 'glow', SILK, caps=False)
    for k in range(1, rings + 1):
        f = (k / rings) ** .92; P = []
        for i in range(spokes):
            a, b = angs[i], angs[(i + 1) % spokes] + (math.tau if i == spokes - 1 else 0)
            P += [at(a, lens[i] * f, .002), at((a + b) / 2, (lens[i] + lens[(i + 1) % spokes]) / 2 * f * .93, .002)]
        P.append(P[0]); m.tube(P, fat * (.75 if k < rings else 1.2), 3, 'glow', SILK, caps=False)
    for a in (0.35, 2.8, 3.9, 5.5): m.tube([at(a, r), at(a + R.uniform(-.1, .1), r * 1.5, -.05)], fat, 3, 'glow', SILK, caps=False)
    for i in range(14):                                                                     # dew
        a = R.uniform(0, 6.3); l = r * R.uniform(.2, .95); m.ball(.028, 4, pos=at(a, l, .012), mat='glow', tint=(1.3, 2.2, 2.6))

def flatweb(m, w=2.6, d=2.0, y=.008):
    """A web stretched flat over the sticky patch, centred on the origin, w by d."""
    R = random.Random(6); hw, hd = w / 2 - .04, d / 2 - .04
    def edge(a):
        c, s = math.cos(a), math.sin(a); t = min(hw / max(1e-6, abs(c)), hd / max(1e-6, abs(s))); return np.array([c * t, y, s * t])
    angs = [i * math.tau / 14 + R.uniform(-.1, .1) for i in range(14)]; o = np.array([0, y, 0])
    def strip(a, b, wd):
        t = b - a; n = np.array([-t[2], 0, t[0]]) / max(1e-6, np.linalg.norm(t)) * wd
        m.add([a - n, b - n, b + n, a + n], [(0, 1, 0)] * 4, [[0, 1, 2, 3]], 'glow', (.38, .42, .62))
    for a in angs: strip(o, edge(a), .012)
    for f in (.2, .4, .6, .8, .98):
        for a, b in zip(angs, angs[1:] + angs[:1]):
            p, q = o + (edge(a) - o) * f, o + (edge(b) - o) * f; c = (p + q) / 2 * np.array([.92, 1, .92]) + [0, y * .08, 0]; strip(p, c, .008); strip(c, q, .008)

def cocoon(m, h=2.0, seed=0, drop=.8):
    """Something wrapped in silk, swinging from a thread. h = where the thread starts."""
    R = random.Random(seed); y = h - drop
    bar(m, (0, h, 0), (0, y, 0), .008, 3, 'glow', SILK)
    m.lathe([(0, -.52), (.1, -.46), (.17, -.3), (.19, -.14), (.13, -.03), (0, 0)], 9, (0, y, 0), (0, 0, R.uniform(-.15, .15)), 'rock', (.8, .82, 1.0), wobble=.1)
    for k in range(5):
        a = np.linspace(0, math.tau, 11); yy = y - .08 - k * .085; r = .19 - abs(k - 2) * .02
        m.tube(np.stack([np.cos(a) * r, yy + np.sin(a + k) * .035, np.sin(a) * r], 1), .007, 3, 'glow', SILK, caps=False)

def eggsacs(m, seed=0):
    """A clutch of pale egg sacs, faintly glowing from inside, tied down with silk."""
    R = random.Random(seed)
    for i in range(R.randrange(5, 8)):
        x, z = R.uniform(-.3, .3), R.uniform(-.25, .25); r = R.uniform(.09, .19)
        m.ball(r, 9, (1, 1.15, 1), (x, r * .8, z), mat='glow', tint=(.22, .5, .18) if i % 3 == 0 else (.26, .24, .4))
        m.tube([(x, r * 1.8, z), (x * 2.2, -.02, z * 2.2)], .007, 3, 'glow', SILK, caps=False)
    m.halo((0, .2, .1), '#90ff90', .7, .15); m.light((0, .5, .2), '#90ff90', 4, .2)

def glowlamp(m, color='#90ff90', power=20, size=0.0):
    """An unseen lamp (with a soft halo if size > 0), to pick out a set piece."""
    m.light((0, 0, 0), color, power, .4)
    if size: m.halo((0, 0, 0), color, size, .1)

def websheet(m, s=1.0, seed=0, h=1.0):
    """A sagging sheet of web slung from two twigs."""
    for q in (-1, 1):
        m.tube([(q * .55 * s, -.05, 0), (q * .62 * s, h * s, 0)], [.04, .012], 4, 'wood', '#6a5a78', caps=False)
        with m.at((q * .6 * s, h * .96 * s, 0), (0, 0 if q < 0 else math.pi, 0)): web(m, .62 * s, seed + q)

# -- h08: the bog -------------------------------------------------------------------------------------------------------
def _bog_height(ctx, p, h):
    """A swamp: banks only round the solid surfaces and the scene's `islands` [[x, z, r]]; bog bed elsewhere (under the
    boardwalks too), with the far shore climbing out again."""
    p = np.asarray(p, float); solid = shapely.union_all([Polygon(q['poly']) for q in ctx.hole['surfaces'] if q['mat'] != 'wood'])
    d = shapely.distance(solid, shapely.points(p))
    for x, z, r in _scene(ctx).get('islands', []): d = np.minimum(d, np.maximum(0, np.hypot(p[:, 0] - x, p[:, 1] - z) - r))
    k = np.clip((d - .4 - .7 * (fbm(p * .8, 3, 71) - .45)) / .8, 0, 1); out = h * (1 - k) - .95 * k
    far = np.clip((ctx.dist(p) - 9 - 5 * (fbm(p * .12, 2, 73) - .5)) / 4, 0, 1)
    return out * (1 - far) + (-.2 + far * .5 * fbm(p * .2, 3, 75)) * far

def _bog_terrain(ground, static, ctx, tint):
    sea = _scene(ctx)['water']; x0, z0, x1, z1 = ctx.foot.bounds; x0, z0, x1, z1 = x0 - 6, z0 - 8, x1 + 6, z1 + 4
    edge = lambda c, r: np.max([ctx.ground(c + np.array(o) * r) for o in ((0, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))], 0)     # highest corner: keep a square until all of it is under water
    ground.grid(x0, z0, x1, z1, .45, ctx.ground, 'grass', tint_fn=tint, tile=1.8, keep=lambda c: edge(c, .23) > sea - .2)
    inner = lambda c: (c[:, 0] > x0 + 1.2) & (c[:, 0] < x1 - 1.2) & (c[:, 1] > z0 + 1.2) & (c[:, 1] < z1 - 1.2)
    sunk = lambda p: ctx.ground(p) - .3 * ((p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 1] > z0) & (p[:, 1] < z1))
    static.grid(x0 - 40, z0 - 40, x1 + 40, z1 + 24, 2.4, sunk, 'grass', tint_fn=tint, tile=3.0, keep=lambda c: ~inner(c) & (edge(c, 1.2) > sea - .2))

def lilypads(m, seed=0, n=5, r=.7, y=.0, flower=True):
    """Lily pads floating on the water (place with its y at the water level)."""
    R = random.Random(seed)
    for i in range(n):
        x, z, s = R.uniform(-r, r), R.uniform(-r, r), R.uniform(.12, .26); a0 = R.uniform(0, 6.3)
        pts = [(x, y + .07, z)] + [(x + math.cos(a0 + k * .52) * s, y + .075 + .004 * (i % 3), z + math.sin(a0 + k * .52) * s) for k in range(12)]
        m.add(pts, [(0, 1, 0)] * len(pts), [[0, k, k + 1] for k in range(1, 12)], 'leaf', mix('#3a7a34', '#7a9a30', R.random()))
        if flower and i == 1:
            for k in range(6):
                a = k * math.tau / 6; m.leaf([(x, y + .09, z), (x + math.cos(a) * .07, y + .15, z + math.sin(a) * .07), (x + math.cos(a) * .12, y + .17, z + math.sin(a) * .12)], [.02, .07, .005], 'leaf', '#f0e0e8')
            m.ball(.028, 5, pos=(x, y + .13, z), mat='glow', tint=(2.4, 2.0, .6))

def reeds(m, seed=0, n=14, r=.4, h=1.0):
    """A clump of reeds and cattails."""
    R = random.Random(seed)
    for i in range(n):
        x, z = R.gauss(0, r * .5), R.gauss(0, r * .5); hh = h * R.uniform(.5, 1.1); lx, lz = R.uniform(-.18, .18), R.uniform(-.18, .18)
        m.leaf([(x, -.05, z), (x + lx * .4, hh * .6, z + lz * .4), (x + lx * 1.4, hh, z + lz * 1.4)], [.05, .035, .004], 'leaf', '#54702e', '#a8a850', up=(0, 0, 1), sway=.14)
        if i % 4 == 0:
            p = np.array((x + lx * .3, hh * 1.05, z + lz * .3)); bar(m, (x, -.05, z), tuple(p + [0, .16, 0]), .008, 3, tint='#8a8a48')
            m.tube([p - [0, .09, 0], p + [0, .09, 0]], .032, 5, 'paint', '#7a4a24')

def post(m, seed=0, h=.6, rope=None):
    """A crooked mooring post standing in the water; rope = (dx, dz) sags a rope to a neighbour."""
    R = random.Random(seed); top = (R.uniform(-.07, .07), h, R.uniform(-.07, .07))
    m.tube([(0, -.6, 0), (top[0] * .4, h * .5, top[2] * .4), top], [.085, .07, .065], 6, 'wood', '#8a7058')
    m.lathe([(.075, 0), (0, .06)], 6, top, mat='grass', tint=(1.2, 1.9, .8))
    m.tube([(top[0] * .6, h * .7, top[2] * .6), (top[0] * .6, h * .78, top[2] * .6)], .083, 6, 'paint', '#b89868')
    if rope:
        P = [(top[0] * .6 + rope[0] * t, h * .76 - math.sin(t * math.pi) * .18, top[2] * .6 + rope[1] * t) for t in np.linspace(0, 1, 9)]
        m.tube(P, .018, 4, 'paint', '#b89868', sway=.02)

def ropewalk(m, pts=(), h=.55, seed=0):
    """Posts and sagging rope along a list of world-relative [x, z] points."""
    for i, (x, z) in enumerate(pts):
        with m.at((x, 0, z)): post(m, seed + i, h, (pts[i + 1][0] - x, pts[i + 1][1] - z) if i + 1 < len(pts) else None)

def pilings(m, a=(0, 0), b=(0, -4), w=.72, step=1.25, seed=0):
    """Crooked posts and braces under the edges of a boardwalk from a to b (half width w): all below the planks, edges stay clean."""
    R = random.Random(seed); a3, b3 = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float); d = b3 - a3; L = np.linalg.norm(d); d /= L; side = np.array([-d[2], 0, d[0]])
    n = int(L / step)
    for i in range(n + 1):
        c = a3 + d * (.15 + (L - .3) * i / max(1, n))
        for q in (-1, 1):
            p = c + side * q * (w + .11)
            m.tube([p + side * q * R.uniform(.04, .16) - [0, .65, 0], p - [0, .03, 0]], [.1, .085], 6, 'wood', '#a08264')
            m.lathe([(.088, 0), (0, .012)], 6, tuple(p - [0, .03, 0]), mat='wood', tint='#d8b890')
        bar(m, tuple(c - side * (w + .1) + [0, -.3, 0]), tuple(c + side * (w + .1) + [0, -.14, 0]), .035, 4, 'wood', '#705840')

def rowboat(m, seed=0):
    """A rowing boat half sunk and tipped over (y=0 at the water line)."""
    n = 11; xs = np.linspace(-1.0, 1.0, n); half = [.42 * max(0, 1 - (x / 1.05) ** 4) ** .8 * (1 if x < .4 else 1 - (x - .4) * .5) for x in xs]
    with m.at((0, .02, 0), (.3, 0, .16)):
        for q in (-1, 1):
            for k, (w0, y0, w1, y1, c) in enumerate(((.55, -.14, .85, .02, '#6a4a38'), (.85, .02, 1.0, .2, '#9a6a48'))):
                P = [(x, y0 + .08 * x * x, q * w * w0) for x, w in zip(xs, half)] + [(x, y1 + .12 * x * x, q * w * w1) for x, w in zip(xs, half)]
                f = [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)]
                m.add(P, [(0, .2, q)] * (2 * n), f, 'wood', c, tile=.6); m.add(P, [(0, .5, -q)] * (2 * n), f, 'wood', '#5a4034', tile=.6)
            m.tube([(x, .2 + .12 * x * x, q * w) for x, w in zip(xs, half)], .035, 5, 'wood', '#c89060')
        for x in (-.45, .25): m.box((.16, .04, .7), (x, .08, 0), mat='wood', tint='#c09060', bevel=.01)
        m.tube([(-.2, .12, .1), (.3, .28, .75), (.45, .3, 1.0)], .025, 5, 'wood', '#c8a070')
        m.prism([(-.06, 0), (.06, 0), (.1, .34), (-.1, .34)], .03, (.45, .3, 1.0), (1.3, 0, -.3), 'wood', '#c8a070')

def wisp(m, seed=0, drift=.9, tint='#80ffb0'):
    """A will-o'-the-wisp drifting towards +x: a bright heart with a fading tail behind it."""
    R = random.Random(seed); y = R.uniform(.22, .42); c = col(tint)
    m.ball(.085, 8, pos=(0, y, 0), mat='glow', tint=(c[0] * 4 + 1.2, c[1] * 4 + 1.2, c[2] * 4 + 1.2))
    for i, (s, k) in enumerate(((.055, 2.4), (.038, 1.6), (.024, 1.0))):
        x = -(i + 1) * drift * .22; m.ball(s, 6, (1.8, 1, 1), (x, y - .03 * (i + 1) ** 1.3, R.uniform(-.04, .04)), mat='glow', tint=(c[0] * k + .1, c[1] * k + .1, c[2] * k + .1))
    m.prism([(.34, y + .09), (.5, y), (.34, y - .09), (.4, y)], .02, mat='glow', tint=(c[0] * 2 + .2, c[1] * 2 + .2, c[2] * 2 + .2), bevel=0)        # a little arrow-head of light: that way
    m.halo((0, y, .05), tint, .95, .35); m.light((0, y + .1, 0), tint, 6, .15)
    m.emitter('wisps', (-.3, y - .2, 0), n=5, spread=.4, size=.28, rise=.4, drift=1.1, c0='#b0ffc0', c1='#40c080', alpha=.14)

def stilthut(m, seed=2):
    """The witch's hut on stilts: crooked plank walls, one lit window, a tall bent hat of a roof, ladder and smoking chimney."""
    R = random.Random(seed); floor = 1.15
    for x in (-1.1, 0, 1.1):
        for z in (-.8, .8):
            m.tube([(x * 1.25 + R.uniform(-.1, .1), -.8, z * 1.2), (x + R.uniform(-.12, .12), .3, z), (x, floor, z)], [.11, .085, .08], 6, 'wood', '#80665a')
        bar(m, (x * 1.2, -.1, .93), (x, floor - .1, -.8), .035, 4, 'wood', '#705a50')
    bar(m, (-1.3, .1, .95), (1.2, .9, .9), .04, 4, 'wood', '#705a50')
    m.box((3.0, .16, 2.3), (0, floor, .1), (0, 0, .03), 'wood', '#a07a60', bevel=.03, grain='x')
    with m.at((0, floor + .08, -.1), (0, 0, -.045)):
        for i in range(12):                                             # front planks, then the other walls
            x = -1.1 + i * .2; h = 1.62 + .06 * math.sin(i * 2.3)
            m.box((.19, h, .09), (x, h / 2, .72 + .012 * (i % 3)), mat='wood', tint=mix('#9a7860', '#6a5a70', R.random()), bevel=.012, tile=.6)
        for x in (-1.2, 1.2): m.box((.12, 1.7, 1.45), (x, .84, 0), mat='wood', tint='#705c64', bevel=.02, tile=.6)
        m.box((2.4, 1.7, .1), (0, .84, -.72), mat='wood', tint='#6a5660', bevel=.02, tile=.6)
        _window(m, -.45, .92, .76, .6, .62, halo=True)
        m.box((.82, .09, .16), (-.45, 1.34, .82), (0, 0, .1), 'wood', '#c89870', bevel=.012)
        for q in (-1, 1): m.box((.13, .74, .04), (-.45 + q * .46, .95, .8), (0, 0, q * .09), 'wood', '#7a3c5c', bevel=.01)
        m.box((.6, 1.2, .06), (.6, .6, .78), mat='wood', tint='#4a3428', bevel=.012); m.ball(.035, 6, pos=(.78, .6, .83), mat='glow', tint=(2.4, 1.6, .4))
        skull(m, (.6, 1.42, .78), 1.7, '#e8e0c8')
        with m.at((.05, 1.7, -.02), (0, 0, .07)):                       # the roof: brim and a bent point
            m.lathe([(1.9, -.14), (1.5, .08), (1.05, .5), (.66, 1.05), (.38, 1.65)], 9, mat='shingle', tint='#7a5a90', smooth=False, tile=1.0)
            m.lathe([(1.93, -.2), (1.93, -.12), (1.5, .06)], 9, mat='wood', tint='#6a4868', smooth=False)
            m.tube([(0, 1.6, 0), (.12, 2.05, 0), (.45, 2.35, 0), (.86, 2.3, 0)], [.4, .24, .11, .005], 9, 'shingle', '#7a5a90')
        m.box((.3, 1.0, .3), (-.8, 2.35, -.2), (0, 0, .12), 'stone', '#8a86a8', bevel=.03); m.emitter('smoke', (-.88, 2.95, -.2), n=14, size=.9, rise=2.6, life=6, spread=.2, alpha=.3, c0='#90e0a0', c1='#408060')
        for x, y in ((-1.25, 1.62), (1.28, 1.55)):
            with m.at((x, y, .9)): hang_lantern(m, (0, 0, 0), .35, '#ffb040', 10)
    for q in (-1, 1): m.tube([(.6 + q * .24, -.55, 2.1), (.6 + q * .22, floor + .1, 1.22)], .035, 5, 'wood', '#a88060')
    for k in range(6): t = (k + .5) / 6.5; bar(m, (.36, -.55 + t * 1.8, 2.1 - t * .88), (.84, -.55 + t * 1.8, 2.1 - t * .88), .028, 4, 'wood', '#a88060')
    with m.at((-1.15, floor + .1, 1.0)): pumpkin(m, .9, True, 6)
    with m.at((1.35, floor + .1, .9)): candles(m, 6, 4, light=7)
    with m.at((1.0, floor + 3.95, -.1), (0, 3.6, 0)): crow(m, 1.3, 3)
    m.light((-.45, floor + 1.0, 1.7), '#ffa030', 26, .2); m.light((0, 3.6, 3.0), '#70ffb0', 36, .6)

# -- h09: the manor's front door and entrance hall ----------------------------------------------------------------------
def t_carpet(n):
    """Deep red pile with a faded damask diamond."""
    y, x = np.mgrid[0:n, 0:n] / n; d = np.abs((x * 3) % 1 - .5) + np.abs((y * 3) % 1 - .5)
    motif = np.exp(-((d - .34) / .035) ** 2) + np.exp(-(d / .09) ** 2)
    img = ramp(tnoise(n, 90, 61, 2) * .5 + tnoise(n, 7, 62, 4) * .5, '#46101c', '#6a1826', '#80222c')
    return img * (1 - motif[..., None] * .55) + np.array(col('#b08040')) * motif[..., None] * .55
TEXTURES['carpet'] = t_carpet
MATERIALS['carpet'] = dict(tex='carpet', clear=True)

def _hall_floor(m, ctx):
    """Black and bone chequered floor round the hall's carpet, inside the house: scene `hall` = [x0, z0, x1, z1, y]."""
    x0, z0, x1, z1, y = _scene(ctx)['hall']; q = .55; hole = ctx.foot
    for i in range(int((x1 - x0) / q + .99)):
        for j in range(int((z1 - z0) / q + .99)):
            cell = shapely.box(x0 + i * q, z0 + j * q, min(x1, x0 + i * q + q), min(z1, z0 + j * q + q)).difference(hole)
            for g in getattr(cell, 'geoms', [cell]):
                if g.geom_type != 'Polygon' or g.area < .004: continue
                for t in shapely.constrained_delaunay_triangles(g).geoms:
                    m.add([(a, y, b) for a, b in list(t.exterior.coords)[:3]], [(0, 1, 0)] * 3, [[0, 1, 2]], 'rock', '#e8d8c0' if (i + j) % 2 else '#2c2434', tile=1.2)

def _tall_window(m, x, y, z, w=.62, h=1.35, lit=1.0, halo=True):
    """A tall arched manor window with a stone surround."""
    _window(m, x, y, z, w, h, lit, halo)
    for q in (-1, 1): m.box((.1, h + .1, .09), (x + q * (w / 2 + .05), y, z + .04), mat='rock', tint='#c0bcd8', bevel=.02)
    for q in (-1, 1): m.box((w * .62, .1, .1), (x + q * w * .25, y + h / 2 + w * .34, z + .05), (0, 0, -q * .62), 'rock', '#d0cce4', .02)

def facade(m, seed=9):
    """The manor's front, seen from the steps: a tall house on the left and over the great door (1.9 wide, 3.1 high above
    a floor at y 0.52), an open colonnade on the right so the hall shows through. Faces +z; only its front is solid."""
    R = random.Random(seed); lo, up, trim = '#98a0c0', '#8a80b0', '#5a5284'
    shade = lambda base: (lambda u, v: np.array(col(base)) * (.82 + .3 * fbm(np.array([[u * 9, v * 9]]), 2, 5)[0]))
    def wall(x0, x1, y0, y1, mat, base, z=0.0):
        panel(m, x0, x1, y0, y1, z, mat, base, max(2, int((x1 - x0) / .45)), max(2, int((y1 - y0) / .45)), 1.1, shade(base))
    for x0, x1 in ((-7.4, -.95), (.95, 2.45)):
        wall(x0, x1, -.2, 3.45, 'stone', lo); wall(x0, x1, 3.45, 5.6, 'wood', up)
    wall(-.95, .95, 3.3, 3.45, 'stone', lo); wall(-.95, .95, 3.45, 5.6, 'wood', up)
    for y, hh in ((.34, .2), (3.45, .2), (5.6, .24)):
        for x0, x1 in (((-7.45, -1.1), (1.1, 2.5)) if y < 1 else ((-7.45, 2.5),)):
            m.box((x1 - x0, hh, .2), ((x0 + x1) / 2, y, .05), mat='rock', tint='#b8b4d4' if y < 5 else trim, bevel=.04, tile=1.4)
    for x in (-7.35, -5.2, -2.55, 2.35):                                    # buttresses
        m.box((.3, 5.6, .18), (x, 2.7, .04), mat='rock', tint='#b0accc', bevel=.04, tile=.9)
    # the great doorway: reveals running back through the porch, a pointed head, the doors swung in
    for q in (-1, 1):
        with m.at((q * .95, 0, 0), (0, -q * math.pi / 2, 0)):
            panel(m, -1.62 if q < 0 else 0, 0 if q < 0 else 1.62, .2, 3.3, 0, 'wood', '#7a4c48', 5, 8, .8)
        m.box((.14, 3.1, .12), (q * 1.02, 1.95, .06), mat='rock', tint='#d8d4ea', bevel=.03)
        column(m, (q * 1.34, .42, .1), 2.85, .15)
        with m.at((q * .935, .52, -.3)):                                    # door leaf folded back against the porch wall
            m.box((.08, 2.7, .8), (0, 1.35, -.4), mat='wood', tint='#8a3c34', bevel=.02, tile=.8)
            for y in (.5, 1.35, 2.2): m.box((.1, .55, .55), (0, y, -.4), mat='wood', tint='#a8584a', bevel=.025)
            m.ball(.045, 8, pos=(-q * .06, 1.3, -.66), mat='glow', tint=(2.2, 1.5, .4))
    _arch(m, 1.02, 2.95, .55, .06, .16, .2, 8, '#dcd8ee')
    m.prism([(-1.55, 3.55), (1.55, 3.55), (0, 4.35)], .16, (0, 0, .12), mat='rock', tint='#c4c0dc', bevel=.03)
    skull(m, (0, 3.83, .22), 2.6, '#e8e4d4')
    carve(m, 'RIP', 0, 3.57, .215, .11)
    # windows: tall ones by the door and along the left, a row above
    for x, lit in ((-1.95, 1.0), (-3.55, .9), (-4.45, 0), (-6.25, 1.0), (1.85, .85)):
        _tall_window(m, x, 1.85, .03, .56 if x > 0 else .66, 1.5, lit, lit > .5)
    for x, lit in ((-6.25, .7), (-4.0, 1.0), (-1.75, 1.0), (0, .9), (1.75, .7)): _tall_window(m, x, 4.45, .03, .55, .9, lit, x in (-4.0, -1.75))
    # gables and slate roofs
    for x, w, h in ((-5.7, 2.6, 1.7), (-2.0, 1.9, 1.3), (.6, 3.0, 2.0)):
        m.prism([(x - w / 2, 5.7), (x + w / 2, 5.7), (x, 5.7 + h)], .2, (0, 0, -.1), mat='wood', tint=up, bevel=.02)
        for q in (-1, 1):
            a = math.atan2(h, w / 2); m.box((math.hypot(w / 2, h) + .2, .12, .7), (x + q * w / 4, 5.72 + h / 2, -.2), (0, 0, -q * a), 'shingle', '#6c60a0', .02, tile=1.1)
        _window(m, x, 5.75 + h * .3, .02, .3, .36, halo=False)
        bar(m, (x, 5.7 + h, 0), (x, 6.2 + h, 0), .03, 4, tint='#232036')
    for x in (-7.0, -3.6, 2.0): m.box((.4, 1.3, .4), (x, 6.2, -.35), (0, 0, .06), 'stone', '#8a84a8', bevel=.04)
    with m.at((2.3, 5.75, .0), (0, -.5, 0)): crow(m, 1.6, 2)
    with m.at((-4.2, 5.72, .1), (0, 0, 0)): crow(m, 1.5, 4)
    # ivy
    for x, w, h in ((-7.0, .9, 4.6), (-5.2, .6, 3.0), (-2.6, .6, 5.2), (2.3, .4, 3.4)):
        with m.at((x, .1, .14)): ivy(m, w, h, seed + int(x * 3), 5)
    # the right wing: an open colonnade, its beam and little roof
    for x in (3.55, 4.75, 5.95, 7.1): column(m, (x, -.2, -.05), 3.0, .11)
    m.box((5.0, .24, .34), (4.95, 2.92, -.05), mat='rock', tint='#c4c0dc', bevel=.04, tile=1.4)
    m.box((5.1, .1, .75), (4.95, 3.14, -.2), (.32, 0, 0), 'shingle', '#6c60a0', .02, tile=1.1)
    for x in (4.15, 5.35, 6.52): hang_lantern(m, (x, 2.8, -.05), .42, '#ffb050', 9)
    # lamps either side of the door and the light spilling out
    for q in (-1, 1):
        bar(m, (q * 1.34, 2.55, .14), (q * 1.34, 2.62, .5), .022, 4); hang_lantern(m, (q * 1.34, 2.62, .5), .34, '#ffb448', 22)
    m.halo((0, 2.0, -.9), '#ff9c40', 2.6, .1); m.light((0, 2.6, -.8), '#ff9a40', 26, .25); m.light((0, 1.4, .7), '#ff9a48', 10, .3)
    m.light((-4.5, 3.6, 3.0), '#7488ff', 60, .7); m.light((5.0, 4.2, 2.6), '#7488ff', 34, .7)

def plinth(m, h=1.2, w=1.02, d=.86):
    """A tall stone pedestal (top at y = h - 0.16 of its own base, which sits on the ground)."""
    m.box((w * 1.18, .2, d * 1.18), (0, .08, 0), mat='rock', tint='#a8acc8', bevel=.04)
    m.box((w * .84, h - .22, d * .84), (0, h / 2 - .02, 0), mat='stone', tint='#c0c6dc', bevel=.035, tile=.8, grime=.35)
    m.box((w * 1.06, .14, d * 1.06), (0, h - .07, 0), mat='rock', tint='#e0e4f2', bevel=.035)
    skull(m, (0, h * .55, d * .43), 1.5, '#d8d8cc')
    moss_patch(m, (-w * .45, .2, d * .5), .11, sub=1)

def gargoyle(m, mover=None):
    """A crouching stone gargoyle filling its box (1.1 x 1.0 x 0.84): horns, folded wings, ember eyes. Always faces the tee."""
    st, dk, lt = '#c4cade', '#8a92b0', '#e6eaf6'
    with m.at((0, 0, 0), (0, -(mover or {}).get('rotY', 0), 0)):
        m.box((1.08, .16, .84), (0, -.42, 0), mat='rock', tint=dk, bevel=.04)
        m.blob(.3, 2, .12, 2.0, (1.15, 1.15, 1.0), (0, -.08, -.08), mat='rock', tint=st, seed=4)
        for q in (-1, 1):
            m.blob(.19, 1, .15, 2.0, (1, 1.15, 1.35), (q * .33, -.2, -.05), mat='rock', tint=st, seed=5 + q)
            m.tube([(q * .2, .05, .12), (q * .27, -.2, .27), (q * .22, -.33, .3)], [.1, .075, .065], 7, 'rock', st)
            for k in (-.07, 0, .07):
                m.tube([(q * .22 + k, -.32, .3), (q * .22 + k * 1.3, -.34, .42)], [.035, .006], 5, 'rock', lt)
                m.tube([(q * .4 + k * .7, -.33, .14), (q * .41 + k * .9, -.35, .3)], [.032, .006], 5, 'rock', lt)
            wing = [(.1, -.1), (.3, .46), (.52, .66), (.52, .34), (.55, .12), (.43, .15), (.44, -.14), (.31, -.06), (.27, -.24)]
            m.prism([(q * x, y) for x, y in wing], .06, (0, 0, -.24), mat='rock', tint=dk, bevel=.015)
            m.tube([(q * x, y, -.2) for x, y in wing[:3]], [.05, .04, .012], 5, 'rock', lt)
            m.tube([(q * .12, .42, .17), (q * .27, .56, .1), (q * .29, .68, .18)], [.062, .04, .004], 7, 'rock', '#f0ead8')
            m.prism([(q * .17, .27), (q * .4, .4), (q * .22, .12)], .05, (0, 0, .12), mat='rock', tint=st, bevel=.01)
            m.ball(.052, 8, (1.25, .85, .6), (q * .095, .27, .385), mat='rock', tint=(14.0, 6.0, .5))
            m.tube([(q * .03, .33, .4), (q * .2, .39, .36)], .032, 5, 'rock', dk)
            m.tube([(q * .075, .1, .41), (q * .08, .02, .44)], [.022, .003], 4, 'rock', (2.0, 2.0, 1.8))
        m.ball(.215, 14, (1.1, .95, .95), (0, .26, .18), mat='rock', tint=st)
        m.ball(.1, 10, (1.25, .75, 1.0), (0, .17, .36), mat='rock', tint=lt)
        m.tube([(-.11, .09, .37), (0, .12, .42), (.11, .09, .37)], .026, 5, 'rock', '#3a3c50')
        m.tube([(0, -.22, -.35), (.34, -.34, -.36), (.48, -.3, -.1), (.46, -.28, .12)], [.07, .05, .035, .02], 6, 'rock', st)
        for x, y, z, r in ((-.42, -.34, .3, .07), (.2, .12, -.3, .09)): m.blob(r, 0, .5, 2.5, (1.3, .5, .9), (x, y, z), mat='rock', tint=(.2, .45, .15))
    _one(m, 'rock', mover)

def hallback(m, z=-21.6, seed=3):
    """The entrance hall's walls (seen from inside only), portraits, a fireplace and the foot of the great stair. Origin = world."""
    R = random.Random(seed); paper = lambda u, v: np.array(col('#6a3450')) * (.55 if int(u * 26) % 2 else .8) * (1.0 if v > .28 else .55)
    def wall(x0, x1): panel(m, x0, x1, -.2, 4.3, 0, 'wood', '#6a3450', int((x1 - x0) / .36), 11, 1.6, paper)
    with m.at((0, 0, z)):
        wall(-3.45, 7.5)
        for y, hh in ((1.6, .09), (4.3, .18)): m.box((10.95, hh, .09), (2.02, y, .04), mat='wood', tint='#c09068', bevel=.02, grain='x')
        # portraits
        for x, y, w, h, coat in ((-1.0, 2.75, .8, 1.05, '#285848'), (3.0, 2.8, .72, .95, '#70283c'), (4.3, 2.55, .6, .74, '#2c3870'), (6.2, 2.75, .9, 1.1, '#4c2c68')):
            m.box((w + .14, h + .14, .06), (x, y, .04), mat='rock', tint=(1.6, 1.05, .3), bevel=.03); m.box((w, h, .03), (x, y, .08), mat='paint', tint='#1c1420', bevel=0)
            m.prism([(-w * .36, -h * .46), (w * .36, -h * .46), (w * .22, -h * .08), (-w * .22, -h * .08)], .02, (x, y, .105), mat='paint', tint=coat, bevel=0)
            m.ball(w * .2, 10, (1, 1.2, .25), (x, y + h * .12, .1), mat='paint', tint='#d8c8b0')
            for q in (-1, 1): m.ball(.028, 5, pos=(x + q * w * .08, y + h * .15, .16), mat='glow', tint=(2.6, 1.8, .3))
        # the fireplace
        with m.at((1.0, 0, 0)):
            panel(m, -.62, .62, .45, 1.45, .05, 'glow', nx=10, ny=8, fn=lambda u, v: np.array((2.6, .8, .12)) * max(0, 1 - math.hypot((u - .5) * 1.7, v * 1.2)) ** 1.3 + (.02, .008, .012))
            for q in (-1, 1): m.box((.24, 1.3, .3), (q * .74, .95, .12), mat='stone', tint='#c8c0d0', bevel=.035)
            m.box((1.9, .22, .42), (0, 1.66, .18), mat='rock', tint='#e0d8e4', bevel=.04)
            skull(m, (0, 1.95, .2), 2.2, '#e4dcc8')
            for x in (-.6, .6):
                with m.at((x, 1.77, .22)): candles(m, int(x * 9) + 9, 3, light=6, plate=False)
            m.light((0, 1.0, .8), '#ff7a20', 22, .2); m.halo((0, .8, .4), '#ff8a20', 1.8, .2); m.emitter('embers', (0, .7, .3), n=12, spread=.5, rise=1.0)
    # side walls, facing into the hall
    with m.at((-3.45, 0, 0), (0, math.pi / 2, 0)): wall(12.45, -z); [_tall_window(m, x, 2.6, .02, .55, 1.3, 0, False) for x in (14.5, 20.2)]
    with m.at((7.5, 0, 0), (0, -math.pi / 2, 0)): wall(z, -12.5); [_tall_window(m, x, 2.3, .02, .55, 1.3, 0, False) for x in (-19.3, -15.0)]
    # the foot of the stair, climbing along the left wall
    for i in range(10):
        y = .5 + (i + 1) * .26; zz = -16.6 - i * .42
        m.box((1.35, y - .4, .44), (-2.72, (y + .4) / 2 - .02, zz), mat='wood', tint='#8a5448', bevel=.025, tile=.8)
        m.box((.6, .03, .44), (-2.6, y + .012, zz), mat='carpet', tint='#ffffff', bevel=0, tile=1.4)
        if i % 2 == 0: bar(m, (-2.08, y, zz), (-2.08, y + .75, zz), .03, 5, 'wood', '#c09068')
    m.tube([(-2.08, 1.55, -16.55), (-2.08, 3.95, -20.45)], .065, 6, 'wood', '#c09068')
    m.box((.24, 1.1, .24), (-2.08, 1.0, -16.3), mat='wood', tint='#a87858', bevel=.03); m.ball(.15, 10, pos=(-2.08, 1.68, -16.3), mat='glow', tint=(2.4, 1.6, .5))
    m.halo((-2.08, 1.68, -16.3), '#ffb040', .9, .1); m.light((-2.0, 2.1, -16.0), '#ffb060', 12, .2)

def chandelier(m, r=.62, drop=2.2, seed=1):
    """An iron chandelier of candles on a chain. Origin = the middle of its lower ring."""
    a = np.linspace(0, math.tau, 25)
    for rr, y in ((r, 0), (r * .55, .36)):
        m.tube(np.stack([np.cos(a) * rr, a * 0 + y, np.sin(a) * rr], 1), .028, 4, 'paint', '#8a7040', caps=False)
    bar(m, (0, .36, 0), (0, drop, 0), .018, 4)
    for i in range(8):
        q = i * math.tau / 8; x, z = math.cos(q), math.sin(q)
        m.tube([(0, .65, 0), (x * r * .5, .1, z * r * .5), (x * r, 0, z * r)], .018, 4, 'paint', '#8a7040')
        m.cyl(.028, .026, .16, 5, pos=(x * r, .02, z * r), mat='paint', tint='#efe4c4'); flame(m, (x * r, .18, z * r), 1.1, light=0, halo=.45 if i % 2 else 0)
        m.lathe([(0, -.2), (.035, -.12), (0, -.03)], 4, (x * r * .78, 0, z * r * .78), mat='glow', tint=(.9, 1.1, 1.6), smooth=False)
    m.light((0, .3, 0), '#ffb860', 40, .3)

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

KEEPOUT = {'plinth': (0, 0, .7), 'stilthut': (0, 0, 2.2), 'rowboat': (0, 0, 1.2), 'reeds': (0, 0, .4), 'lilypads': (0, 0, .7), 'wisp': (0, 0, .4), 'orbweb': (0, 0, 2.2), 'eggsacs': (0, 0, .6), 'websheet': (0, 0, .8), 'standing': (0, 0, .9), 'moonstone': (0, 0, 1.4), 'moonshard': (0, 0, .5), 'wordstone': (0, .1, .8), 'gravepit': (0, 0, 1.0), 'skelhand': (0, 0, .5), 'bigangel': (0, 0, 1.6), 'coffin': (0, 0, .7), 'gravecart': (.2, 0, 1.2), 'shed': (0, .2, 1.5), 'spoil': (.2, 0, .8), 'bigtree': (0, 0, 1.6), 'eyes': (0, 0, .4), 'shroomring': (0, 0, .7), 'belltower': (0, 0, 2.7), 'rubble': (0, 0, .5), 'ruinwall': (0, 0, 1.4), 'scarecrow': (0, 0, 1.3), 'field': (0, 0, 1.9), 'haybale': (.3, 0, .7), 'crate': (0, 0, .4), 'lampstake': (.1, 0, .4), 'crypt': (0, -1.2, 2.4), 'sarcophagus': (.7, 0, 1.25), 'manor': (0, .5, 10), 'opengrave': (.3, -.2, 1.5), 'tree': (0, 0, .7), 'lantern': (0, 0, .5), 'wheelbarrow': (0, 0, .9), 'gravestone': (0, 0, .6), 'pumpkin': (0, 0, .35), 'candles': (0, 0, .3)}
def dress(m, ctx):
    """Scatters the world round the hole. The hole's scene options (all optional) say how much of each:
      graves (density 0..1.3), trees, pumpkins (families), candles, bushes, rocks, mushrooms, pebbles, tufts [near, mid, far], leaves,
      skyline (firs and dead trees), railings True/False/'wood', posts True/False, path True/False,
      scatter: [{k: prop, n, d: [near, far], r: keep-out, s: [min, max], turn: spin, back: not behind tee, ...options}]."""
    S = _scene(ctx); opt = lambda k, v: S.get(k, v)
    R = random.Random(1313); x0, z0, x1, z1 = ctx.foot.bounds; tee = ctx.hole['tee']; path = manor_path(ctx); taken = []
    for d in ctx.hole.get('decor') or []:
        if d['k'] in KEEPOUT:
            ox, oz, r = KEEPOUT[d['k']]; a = d.get('rotY', 0); s = d.get('s', 1)
            taken.append((d['at'][0] + (ox * math.cos(a) + oz * math.sin(a)) * s, d['at'][-1] + (-ox * math.sin(a) + oz * math.cos(a)) * s, r * s))
    gy = lambda x, z: float(ctx.ground([[x, z]])[0]); dist = lambda x, z: float(ctx.dist([[x, z]])[0])
    house = opt('indoor', None)
    def indoors(x, z, r=0): return bool(house) and house[0] - r < x < house[2] + r and house[1] - r < z < house[3] + r
    def free(x, z, r):
        if indoors(x, z, r): return False
        if any(math.hypot(x - a, z - b) < r + c for a, b, c in taken): return False
        return not (len(path) and np.min(np.hypot(path[:, 0] - x, path[:, 1] - z)) < r + .5)
    def behind_tee(x, z): return abs(x - tee[0]) < 3 and tee[1] + .5 < z < tee[1] + 6
    sea = opt('water', None)
    def scatter(n, dmin, dmax, r, fn, pad=0, take=True, wet=False):
        """Try random spots until n fit in the distance band."""
        got = 0
        for _ in range(n * 30):
            if got >= n: break
            x, z = R.uniform(x0 - dmax, x1 + dmax), R.uniform(z0 - dmax, z1 + dmax); d = dist(x, z)
            if not (dmin <= d <= dmax) or not free(x, z, r + pad): continue
            if sea is not None and (gy(x, z) > sea - .1 if wet else gy(x, z) < sea + .08): continue     # land things on land, floating things on water
            got += 1
            if take: taken.append((x, z, r))
            with m.at((x, sea if wet else gy(x, z), z)): fn(x, z, d, got)
    if opt('posts', True): wall_posts(m, ctx)
    # the hole's own scatter goes first, so it gets the good spots
    for n, e in enumerate(opt('scatter', [])):
        e = dict(e); k, num, band, r = e.pop('k'), e.pop('n'), e.pop('d'), e.pop('r', .4)
        size, turn, back, seeded, wet = e.pop('s', [1, 1]), e.pop('turn', True), e.pop('back', False), e.pop('seeded', True), e.pop('wet', False)
        def put(x, z, d, i):
            if back and behind_tee(x, z): return
            with m.at((0, 0, 0), (0, R.uniform(0, 6.3) if turn else R.uniform(-.3, .3), 0), R.uniform(*size)): PROPS[k](m, **({'seed': n * 100 + i} if seeded else {}), **e)
        scatter(num, band[0], band[1], r, put, take=r > .1, wet=wet)
    if opt('roots', False): _roots(m, ctx)
    # the churchyard railings, a loop well clear of play
    loop = ctx.foot.buffer(5.4).simplify(.8); loop = max(list(loop.geoms) if hasattr(loop, 'geoms') else [loop], key=lambda g: g.area).exterior
    rail = opt('railings', True); n = int(loop.length / 2.1) if rail else 0; pts = [np.array(loop.interpolate(i / n * loop.length).coords[0]) for i in range(n + 1 if n else 0)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        c = (a + b) / 2
        if not free(*c, .5) or behind_tee(*c) or c[1] > tee[1] + 3: continue
        if rail == 'wood': woodfence(m, a, b, seed=i, ya=gy(*a), yb=gy(*b))
        else: fence(m, a, b, seed=i, post=i % 2 == 0, ya=gy(*a), yb=gy(*b))
    # trees: a ring of characters just outside the railings and a few within
    def tree_spot(x, z, d, i):
        if not behind_tee(x, z): tree(m, i * 7 + 3, R.uniform(2.7, 3.9), 4 if d < 5 else 3, lantern=(i % 4 == 0 and d < 8), crows=1 if i % 4 == 1 else 0, face=(i == 2))
    scatter(opt('trees', 8), 4.0, 9.0, 1.5, tree_spot)
    # rows of graves
    a = .12; cell_x, cell_z = 1.45, 1.75; cnt = 0
    graves = opt('graves', 1); skip = .3 if graves == 1 else 1 - .7 * graves
    for iz in range(int((z1 - z0 + 14) / cell_z) if graves else 0):
        for ix in range(int((x1 - x0 + 14) / cell_x)):
            x = x0 - 7 + ix * cell_x + R.uniform(-.3, .3) + math.sin(iz * 1.7) * .6; z = z0 - 7 + iz * cell_z + x * a * .3 + R.uniform(-.2, .2); d = dist(x, z)
            if not (1.0 <= d <= 7.5) or behind_tee(x, z) and d < 1.6 or not free(x, z, .5): continue
            if fbm(np.array([[x * .22, z * .22]]), 2, 61)[0] < .55 or R.random() < skip: continue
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
    for i, (dmin, dmax) in enumerate((((.55, 1.6),) * 5 + ((1.6, 5),) * 3)[:opt('pumpkins', 8)]):
        scatter(1, dmin, dmax, .42, lambda x, z, d, _: patch(x, z, d, i) if not behind_tee(x, z) else None)
    scatter(opt('candles', 6), 1.2, 6, .35, lambda x, z, d, i: candles(m, 100 + i, 4, light=9))
    # undergrowth
    scatter(opt('bushes', 15), 1.0, 9, .4, lambda x, z, d, i: bush(m, R.uniform(.65, 1.25 if d > 2 else .75), i, clumps=3 if d < 3.5 else 2))
    scatter(opt('rocks', 10), .8, 8, .4, lambda x, z, d, i: rock(m, R.uniform(.3, .8 if d > 2 else .45), i))
    scatter(opt('mushrooms', 8), .35, 3, .2, lambda x, z, d, i: mushrooms(m, i, glow=i % 3 != 0))
    scatter(opt('pebbles', 16), .2, 3, .1, lambda x, z, d, i: pebbles(m, i), take=False)
    near, mid, farther = opt('tufts', (62, 28, 8)); grass = dict(tint=_mood(ctx)['grass']) if 'grass' in _mood(ctx) else {}
    scatter(near, .18, 1.4, .05, lambda x, z, d, i: tuft(m, i, R.uniform(.65, 1.2), **grass), take=False)
    scatter(mid, 1.4, 3.5, .05, lambda x, z, d, i: tuft(m, i + 300, R.uniform(.8, 1.3), **grass), take=False)
    scatter(farther, 3.5, 7, .05, lambda x, z, d, i: tuft(m, i + 700, R.uniform(1.3, 1.9), **grass), take=False)
    # fallen leaves
    def leaves(x, z, d, i):
        for j in range(3):
            px, pz = R.uniform(-.3, .3), R.uniform(-.3, .3); a = R.random() * 6.3; dx, dz = math.cos(a) * .05, math.sin(a) * .05; y = gy(x + px, z + pz) - gy(x, z) + .025
            m.add([(px - dx, y, pz - dz), (px + dz * .6, y + .012, pz - dx * .6), (px + dx, y, pz + dz), (px - dz * .6, y + .012, pz + dx * .6)], [(0, 1, 0)] * 4, [[0, 1, 2, 3]], 'leaf', R.choice(['#c4641f', '#8f3d1c', '#b8892c', '#6e4a22']))
    scatter(opt('leaves', 40), .25, 3.0, .05, leaves, take=False)
    # stepping stones and little lamps up to the manor
    for i in range(0, len(path) if opt('path', True) else 0, 3):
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
        if got >= opt('skyline', 46): break
        x, z = R.uniform(cx - 45, cx + 45), R.uniform(z0 - 45, z1 + 14); d = dist(x, z)
        if d < 13 or not clear_of_manor(x, z) or indoors(x, z, 2) or sea is not None and gy(x, z) < sea + .1: continue
        got += 1
        with m.at((x, gy(x, z) - .1, z), (0, R.random() * 6, 0)):
            if got % 13 == 0: tree(m, got, R.uniform(3, 4.5), 2)
            else: pine(m, got, R.uniform(2.2, 4.2))

PROPS = {f.__name__: f for f in (gravestone, gravecross, cryptgate, ghost, lantern, hang_lantern, crypt, sarcophagus, manor, tombstone, opengrave, wheelbarrow, shovel, pumpkin, candles,
                                 tree, pine, fence, pier, bush, rock, mushrooms, crow, web, angel, earth_mound,
                                 woodfence, vine, field, haybale, crate, scarecrow, lampstake, bumperpumpkin,
                                 ivy, belltower, bell, rubble, ruinwall,
                                 bigtree, eyes, shroomring, stump,
                                 wordstone, gravepit, skelhand, bigangel, coffin, gravecart, shed, spoil,
                                 standing, moonstone, moonshard, moonlight,
                                 spider, orbweb, flatweb, cocoon, eggsacs, websheet, glowlamp,
                                 lilypads, reeds, post, ropewalk, pilings, rowboat, wisp, stilthut,
                                 facade, plinth, gargoyle, hallback, chandelier)}
