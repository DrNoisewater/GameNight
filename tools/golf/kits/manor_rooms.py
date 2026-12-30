"""Inside Haunted Manor (back nine): one room per hole, lamplight against night-blue windows.

HOW TO USE THE ROOM TOOLKIT
A hole says what its room is in `scene`, and hangs/stands things with `scene.hang` and `decor`:
  scene: {
    room: 'foyer',                        # just a label
    paper: 'damask' | 'stone' | 'books' | 'tile' | 'planks',   wallpaper: '#7a2430',   # wall style and its tint
    floor: 'planks' | 'tiles' | 'flag' | 'carpet' | 'parquet', floorTint,      # room floor, 0.3 below the lanes
    carpet: '#8a2a34', border: '#e0b060' | null,     # lane runner tint and its woven border lines
    stone: 'tiles'|'flag'|..., stoneTint,  wood: tint for 'wood' surfaces
    margin: [left, far, right, near],     # room walls, beyond the course's bounds (or poly: [[x,z]...] clockwise from far-left)
    wallH: 5.4, ambient: '#8a78a0', exposure: 1.45,
    hang: [[side, pos, prop, {options}]...]   # side 'far'|'right'|'near'|'left'; pos = world x (far/near) or z (left/right)
  }
Every prop stands on y=0 = the ROOM FLOOR (so lane level is y 0.3) and faces +z; `hang` turns it to face into the room and puts
its origin on the wall face. `decor` entries work as usual (at:[x,z] stands on the floor).
Wall things: window (stained=True), door, sconce, portrait (w, h, y, crook, eyes), banner, fireplace, bookshelf, cobweb, curtains, clock.
Floor things: floor_lamp, candelabrum, chandelier(y), side_table, vase, armour, dead_plant, coat_rack, umbrella_stand,
suitcases, counter, staircase, bust, ropes, desk_lamp, sideboard, chair.
Lanes: carpet / parquet / tablecloth (hanging cloth is made automatically by dress) / chequer / beam / bathwater (simple).
Also: beam_light (just a coloured pool of light: stained glass, fill). Hole set pieces (each in this file): revolvingdoor,
drum_surround, halberd, corridor_wall (one-sided stone screen), roast, candelabra, cloche, cake, diningchair,
place_settings, stacks (bookshelf run a->b, a->b = +x faces +z, one way only), secret_arch,
ladder, floating_book, bookcase, globe, lady.
Tips: walls and facades are one-sided, so the camera looks through them from behind (inner screens never block play);
keep a sheet's vertices out of boxes (they bake black); long thin bars need points along them.
Zones with look 'rug' get the flowing Persian runner and brass rollers automatically.
Movers must be modelled to their parts; keep them to few materials (each material on each mover is one draw call)."""
import math, random
import numpy as np
import shapely
from shapely.geometry import Polygon
from kitlib import *
from kits import haunted as yard
from kits.haunted import surf, panel, flame, web, IRON

FL = -0.3                                               # the room's floor
BRASS, DWOOD, MWOOD = '#c99a4a', '#5a3428', '#8a5438'
BLACK = '#0c0a12'

# ---- textures: fn(size) -> linear image. Mostly pale so tints colour them ----------------------------------------------
def _grid(n):
    y, x = np.mgrid[0:n, 0:n] / n; return x, y
def _wrap(d): return (d + .5) % 1 - .5
def t_wall(n):
    """Damask: a flower-and-leaf medallion, half dropped, on fine stripes."""
    x, y = _grid(n); img = .66 + .05 * (np.sin(x * TAU * 24) > 0) + .08 * (tnoise(n, 90, 31, 2) - .5)
    for cx, cy in ((.25, .25), (.75, .75)):
        dx, dy = _wrap(x - cx) * 2.2, _wrap(y - cy) * 1.9; r = np.hypot(dx, dy); a = np.arctan2(dx, -dy)
        petal = r < .2 * (1 + .45 * np.cos(a * 6)); ring = np.abs(r - .36 - .06 * np.cos(a * 4)) < .022
        leaf = (np.abs(np.abs(dx) - .16 - .12 * np.sin(np.abs(dy) * 6)) < .045) & (np.abs(dy) > .34) & (np.abs(dy) < .62)
        img = np.where(petal | ring | leaf, 1.0, img); img = np.where(r < .07, .55, img)
    for cx, cy in ((.75, .25), (.25, .75)):
        d = np.abs(_wrap(x - cx)) * 1.6 + np.abs(_wrap(y - cy)); img = np.where((d < .09) | (np.abs(d - .15) < .012), .95, img)
    return np.repeat(np.clip(img, 0, 1)[..., None], 3, 2) * .92
def t_carpet(n):
    """Woven runner: a soft diamond lattice with little knots. Low contrast so the ball reads."""
    x, y = _grid(n); u, v = (x * 4) % 1 - .5, (y * 4) % 1 - .5; d = np.abs(u) + np.abs(v)
    img = .78 + .12 * (tnoise(n, 128, 41, 2) - .5) * 2 + .1 * (tnoise(n, 10, 42, 3) - .5)
    img = np.where(np.abs(d - .5) < .035, img + .17, img); img = np.where(d < .13, img + .14, img); img = np.where(d < .055, img - .24, img)
    return np.repeat(np.clip(img, 0, 1)[..., None], 3, 2)
def t_parquet(n):
    """Basket-weave blocks of four strips."""
    x, y = _grid(n); bx, by = (x * 4).astype(int), (y * 4).astype(int); flip = (bx + by) % 2; u, v = (x * 4) % 1, (y * 4) % 1
    a, b = np.where(flip, u, v), np.where(flip, v, u); strip = (a * 4).astype(int)
    ids = np.random.default_rng(5).random((4, 4, 4))[bx, by, strip]
    grain = np.where(flip, tnoise(n, (110, 8), 43, 3), tnoise(n, (8, 110), 43, 3))
    edge = np.clip(np.minimum(np.minimum((a * 4) % 1, 1 - (a * 4) % 1) / 4, np.minimum(b, 1 - b)) / .012, 0, 1)
    return ramp(ids * .55 + grain * .45, (.1, '#8a5a36'), (.5, '#b98050'), (.9, '#dca870')) * (.45 + .55 * edge)[..., None]
def t_tiles(n):
    """Two by two checkerboard of veined marble."""
    x, y = _grid(n); k = ((x * 2).astype(int) + (y * 2).astype(int)) % 2; u, v = (x * 2) % 1, (y * 2) % 1
    vein = np.clip(1 - np.abs(tnoise(n, 4, 44, 5) - .5) * 14, 0, 1); q = tnoise(n, 14, 45, 4)
    img = np.where(k, .9 - .18 * vein + .1 * (q - .5), .34 + .2 * vein + .1 * (q - .5))
    img *= np.where(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) < .018, .5, 1)
    return np.repeat(img[..., None], 3, 2)
def t_flag(n):
    """Dressed stone blocks, dry and clean."""
    e, i = bricks(n, 4, 2, .07, .5, 46, .25); q = tnoise(n, 24, 47, 4); pit = tnoise(n, 100, 48, 2)
    return ramp(q * .55 + i * .35 + .05, '#6a6c7a', '#9a9ca8', '#c6c6ce') * ((.4 + .6 * e) * (1 - .25 * np.clip((pit - .7) * 6, 0, 1)))[..., None]
def t_books(n):
    """Three shelves of book spines, colours baked in. One texture = 2.4 x 2.4, so shelves are 0.8 apart."""
    x, y = _grid(n); img = np.zeros((n, n, 3)) + np.array(col('#140c0a')); R = random.Random(49)
    cols = ['#8a2a2c', '#2f6b4a', '#a8702c', '#35477a', '#6a3a62', '#7a5a3a', '#963c22', '#245a58', '#c49a4a', '#4a2a22']
    gold = np.array(col('#e8c060')); row = (y * 3).astype(int); fy = (y * 3) % 1       # fy 0 = top of the shelf
    for r in range(3):
        u = 0.0
        while u < .999:
            w = R.uniform(.022, .05); w = min(w, 1 - u) if 1 - u - w > .02 else 1 - u; top = R.uniform(.06, .3); c = np.array(col(R.choice(cols)))
            m_ = (row == r) & (x >= u) & (x < u + w) & (fy > top) & (fy < .92); f = (x - u) / w
            shade = .55 + .65 * np.clip(np.sin(f * math.pi), 0, 1) ** .6
            img = np.where(m_[..., None], c * shade[..., None], img)
            for b in (top + .07, top + .12, .76) if R.random() < .7 else (top + .1, .7):
                img = np.where((m_ & (np.abs(fy - b) < .012) & (f > .12) & (f < .88))[..., None], gold, img)
            u += w
    img = np.where((fy >= .92)[..., None], np.array(col('#5a3626')), img); img = np.where((fy >= .975)[..., None], np.array(col('#22140e')), img)
    return img
def t_rug(n):
    """Persian runner that creeps along u (+x): guard stripes at both v edges, big chevrons and a medallion pointing the way."""
    x, y = _grid(n); e = np.minimum(y, 1 - y); av = np.abs(y - .5); weave = .88 + .24 * tnoise(n, 128, 50, 2)
    img = np.zeros((n, n, 3)) + np.array(col('#8e1f2c'))
    def put(mask, c): img[mask] = col(c)
    put(e < .19, '#f0d49a'); put(e < .16, '#1c2a5c'); put(e < .045, '#f0d49a'); put(e < .025, '#7a1824')
    u = (x * 6) % 1; dm = np.abs(u - .5) + np.abs(e - .102) * 9; put((dm < .36) & (e > .05) & (e < .155), '#e0a040'); put((dm < .15) & (e > .05) & (e < .155), '#c4362e')
    # chevrons ">" two to a repeat
    s = (x * 2 + av * 1.7) % 1; field = e >= .2
    put(field & (s < .30), '#f4dfae'); put(field & (s < .235), '#e58c2c'); put(field & (s < .11), '#1c2a5c')
    for cx in (.25, .75):
        d = np.abs(_wrap(x - cx)) * 2.6 + av * 3.4; put(d < .34, '#f4dfae'); put(d < .27, '#1f7a72'); put(d < .12, '#f0b848')
    for cx in (.02, .52):                                                  # little arrowheads near the borders
        for vy in (.27, .73):
            dx = _wrap(x - cx); put((dx > 0) & (dx < .06) & (np.abs(y - vy) < (.06 - dx) * .9), '#f4dfae')
    return img * weave[..., None]

def t_water(n):
    """Bath water: soft swells, thin bright ripple lines and a few rings of foam. Pale, so tints colour it."""
    x, y = _grid(n); a, b = tnoise(n, 5, 61, 3), tnoise(n, 7, 62, 3)
    line = lambda q, w: np.clip(1 - np.abs(q - .5) / w, 0, 1)
    img = .58 + .16 * (tnoise(n, 3, 63, 3) - .5) + .24 * line(a, .02) + .14 * line(b, .016)
    R = random.Random(64)
    for _ in range(16):
        cx, cy = R.random(), R.random()
        for _ in range(R.randint(3, 8)):
            px, py, r = cx + R.gauss(0, .025), cy + R.gauss(0, .025), R.uniform(.007, .018)
            d = np.hypot(_wrap(x - px), _wrap(y - py)); img = np.where(d < r, .82, img); img = np.where(np.abs(d - r) < .0035, 1.0, img)
    return np.repeat(np.clip(img, 0, 1)[..., None], 3, 2)
def t_bath(n):
    """Small square bathroom tiles, white and mint, with pale grout."""
    x, y = _grid(n); i, j = (x * 4).astype(int), (y * 4).astype(int); u, v = (x * 4) % 1, (y * 4) % 1
    img = np.where((((i + j) % 2) == 0)[..., None], np.array(col('#f4f7f4')), np.array(col('#8fd8c0')))
    e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    img = img * (.9 + .14 * tnoise(n, 12, 65, 3))[..., None] * (1 + .12 * np.clip(1 - np.hypot(u - .3, v - .3) * 3, 0, 1))[..., None]
    return np.clip(np.where((e < .03)[..., None], np.array(col('#9aa8a8')), img), 0, 1)
def t_chess(n):
    """Two by two black and white marble."""
    x, y = _grid(n); k = ((x * 2).astype(int) + (y * 2).astype(int)) % 2; u, v = (x * 2) % 1, (y * 2) % 1
    vein = np.clip(1 - np.abs(tnoise(n, 4, 66, 5) - .5) * 16, 0, 1); q = tnoise(n, 14, 67, 4)
    img = np.where(k, .66 - .18 * vein + .1 * (q - .5), .045 + .09 * vein + .02 * (q - .5))
    img = np.where(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) < .012, .3, img)
    return np.repeat(np.clip(img, 0, 1)[..., None], 3, 2)
def t_brick(n):
    """Old chimney brick."""
    e, i = bricks(n, 8, 4, .09, .5, 68, .2); q = tnoise(n, 30, 69, 4)
    img = ramp(i * .7 + q * .35, (.1, '#6a2418'), (.45, '#a84030'), (.75, '#c05a38'), (.95, '#d8845a'))
    return img * (.55 + .45 * e)[..., None] + (1 - e)[..., None] * .12

TEXTURES = {'mr_water': t_water, 'mr_bath': t_bath, 'mr_chess': t_chess, 'mr_brick': t_brick, 'mr_wall': t_wall, 'mr_carpet': t_carpet, 'mr_parquet': t_parquet, 'mr_tiles': t_tiles, 'mr_flag': t_flag, 'mr_books': t_books,
            'mr_rug': t_rug, 'wood': yard.t_wood}
MATERIALS = {
    'wall': dict(tex='mr_wall'), 'carpet': dict(tex='mr_carpet', clear=True), 'parquet': dict(tex='mr_parquet', clear=True), 'tiles': dict(tex='mr_tiles', clear=True),
    'flag': dict(tex='mr_flag'), 'books': dict(tex='mr_books'), 'wood': dict(tex='wood'),
    'rug': dict(tex='mr_rug', clear=True, flow=.35),      # flow: the picture creeps along u, repeats a second
    'water': dict(tex='mr_water', clear=True), 'bath': dict(tex='mr_bath'), 'chess': dict(tex='mr_chess', clear=True), 'brick': dict(tex='mr_brick'),
    'paint': dict(), 'glow': dict(glow=True), 'glass': dict(alpha=.3, double=True),
}
FLOORS = {'planks': ('wood', 1.6, '#9a6a4c'), 'tiles': ('tiles', 1.8, '#cfc0b4'), 'flag': ('flag', 2.2, '#8890a8'), 'carpet': ('carpet', 1.6, '#4a3040'), 'bath': ('bath', 2.4, '#d8eee8'), 'parquet': ('parquet', 2.0, '#b08868')}

def scene(ctx): return ctx.hole.get('scene') or {}
def floor_y(ctx): return scene(ctx).get('floorY', FL)          # a deeper floor stands the whole course up (the bathtub)
def style(ctx):
    sc = scene(ctx)
    runner = dict(mat='carpet', tile=1.3, tint=sc.get('carpet', '#8e2f3c'))
    st = FLOORS[sc.get('stone', 'flag')]
    wd = dict(mat='parquet', tile=1.6, tint=sc.get('wood', '#d8b090'))
    return dict(
        surfaces={'felt': runner, 'carpet': runner, 'stone': dict(mat=st[0], tile=st[1] * .7, tint=sc.get('stoneTint', st[2])), 'wood': wd,
                  'parquet': dict(mat='parquet', tile=1.8, tint=sc.get('wood', '#e8c49c')),
                  'tablecloth': dict(mat='wall', tile=.8, tint='#d2c6b2', skirt=dict(mat='wall', tile=1.3, tint='#d8d0c8')),
                  'chequer': dict(mat=sc.get('chequerMat', 'tiles'), tile=1.25, tint=sc.get('chequerTint', '#e8e0d8')), 'beam': dict(mat='wood', tile=1.0, tint='#c09070'),
                  'bathwater': dict(mat='water', tile=2.4, tint=sc.get('water', '#3cc8d4')), 'rug': dict(mat='rug', tint='#ffffff')},
        wall=dict(mat=sc.get('railMat', 'wood'), tile=1.1, tint=sc.get('rail', '#7a4634'), cap=dict(mat='paint', tint=sc.get('cap', '#c9a060'))),
        tall=dict(mat='wood', tile=1.6, tint='#80503c'),
        base=dict(floor=floor_y(ctx), look=dict(mat=sc.get('baseMat', 'wood'), tile=1.1, tint=sc.get('base', '#4a2c24'))))

def world(ctx):
    """Warm lamps come from the props; a soft blue moon and a violet fill keep the shadows readable."""
    sc = scene(ctx); x0, z0, x1, z1 = room_box(ctx)
    return dict(
        suns=[dict(dir=[0.35, -0.85, -0.4], color=sc.get('moonColor', '#b4c4ff'), power=sc.get('moon', 0.9), soft=20), dict(dir=[-0.3, -0.75, -0.6], color=sc.get('keyColor', '#ffd2a0'), power=sc.get('key', 0.6), soft=25)],
        ambient=dict(top=sc.get('ambient', '#8c80b0'), horizon='#80688a', ground='#503838', power=sc.get('fill', 0.95)),
        sky=dict(top='#05040a', mid='#08060e', low='#0c0812', glow='#000000', glowPower=0, stars=0, clouds=0,
                 moon=dict(dir=[0, -1, 0], size=.02, color='#08060e')),      # no orb: the stage draws a white one if none is given
        fog=dict(color='#140e1c', near=30, far=90),
        live=dict(exposure=sc.get('exposure', 1.45), dust=dict(n=60, color='#ffd8a0', y=[.3, 3.2])),
        map=[x0, z0, x1, z1])

def room_box(ctx):
    sc = scene(ctx)
    if sc.get('poly'): P = np.array(sc['poly']); return (*P.min(0), *P.max(0))
    x0, z0, x1, z1 = ctx.play.bounds; m = sc.get('margin', [2.5, 2.5, 2.5, 3])
    return (x0 - m[0], z0 - m[1], x1 + m[2], z1 + m[3])
def terrain_height(ctx, p): return np.full(len(np.asarray(p)), floor_y(ctx))

# ---- floor and the lanes' woven borders (both lit by the light map) -----------------------------------------------------
def _smooth(k): return k * k * (3 - 2 * k)
def _surf_y(s, x, z):
    y = s.get('y', 0)
    for f in s.get('shape') or []:
        if f['t'] == 'hump':
            d = math.hypot(x - f['at'][0], z - f['at'][1]) / f['r']
            if d < 1: y += f['h'] * (1 - _smooth(d))
    return y
def _ribbon(ground, hole, lane_looks, colour):
    """Two woven lines just inside the edge of every runner."""
    levels = {}
    for s in hole['surfaces']:
        if (s.get('look') or s['mat']) in lane_looks: levels.setdefault(round(s.get('y', 0), 3), []).append(s)
    for group in levels.values():
        U = shapely.union_all([Polygon(s['poly']).buffer(.001) for s in group])
        for a, b in ((.07, .125), (.17, .19)):
            ring = U.buffer(-a, join_style='mitre').difference(U.buffer(-b, join_style='mitre')).difference(shapely.Point(hole['cup']).buffer(.3))
            if ring.is_empty: continue
            ring = ring.segmentize(.3)
            for t in shapely.constrained_delaunay_triangles(ring).geoms:
                c = list(t.exterior.coords)[:3]; q = shapely.Point(t.representative_point()); s = next((s for s in group if Polygon(s['poly']).buffer(.01).contains(q)), group[0])
                ground.add([(x, _surf_y(s, x, z) + .006, z) for x, z in c], [(0, 1, 0)] * 3, [[0, 1, 2]], 'carpet', colour, uv=[(x / 2, z / 2) for x, z in c])

def terrain(ground, static, ctx):
    sc = scene(ctx); x0, z0, x1, z1 = room_box(ctx)
    mat, tile, tint = FLOORS[sc.get('floor', 'planks')]; tint = sc.get('floorTint', tint)
    under = shapely.union_all([Polygon(s['poly']).buffer(0) for s in ctx.hole['surfaces'] if not s.get('over') and not s.get('y')]).buffer(-.5)
    ground.grid(x0, z0, x1, z1, .9, lambda p: np.full(len(p), floor_y(ctx)), mat, tint, tile=tile, keep=lambda c: ~shapely.contains_xy(under, c[:, 0], c[:, 1]))
    if sc.get('border', '#d8a860'): _ribbon(ground, ctx.hole, ('felt', 'carpet'), sc.get('border', '#e0b468'))

# ---- shared helpers ----------------------------------------------------------------------------------------------------
def sheet(m, fn, nu, nv, mat, tint, face=(0, 0, 1), uv=None, **k):
    """Curved surface fn(u,v)->xyz, one-sided, normals leaning towards `face`. tint may be fn(u,v); uv fn(u,v)->(s,t)."""
    V = np.array([[fn(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
    du = np.gradient(V, axis=1); dv = np.gradient(V, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2))[..., None]
    if (N.reshape(-1, 3) @ np.array(face, float)).sum() < 0: N = -N
    w = nu + 1; f = [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(nv) for i in range(nu)]
    if callable(tint): tint = np.array([col(tint(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)])
    if uv: k['uv'] = [uv(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    m.add(V.reshape(-1, 3), N.reshape(-1, 3), f, mat, tint, **k)
def box(m, size, pos, mat='paint', tint=WHITE if False else '#ffffff', bevel=.015, r=(0, 0, 0), **k): m.box(size, pos, r, mat, tint, bevel, **k)
def rod(m, a, b, r=.02, seg=5, tint=BRASS, mat='paint'): m.tube([a, b], r, seg, mat, tint, caps=False)
def ring(m, c, r, rad=.02, seg=20, tint=BRASS, a0=0.0, a1=TAU, mat='paint'):
    a = np.linspace(a0, a1, max(3, int(seg * (a1 - a0) / TAU) + 1))
    m.tube([(c[0] + math.sin(t) * r, c[1], c[2] + math.cos(t) * r) for t in a], rad, 4, mat, tint, caps=False)
def cloth(m, x0, x1, y0, y1, z, tint, folds=4, amp=.08, gather=0.0, nu=None, hem=None):
    """A hanging curtain facing +z from y1 down to y0; gather pinches it towards x0 lower down (a tie-back)."""
    nu = nu or folds * 6
    def f(u, v):
        k = 1 - gather * math.sin(min(1, (1 - v) * 1.5) * math.pi / 2)
        return (x0 + (x1 - x0) * u * k, y0 + (y1 - y0) * v, z + amp * math.sin(u * folds * TAU) * (1 - .5 * v))
    sheet(m, f, nu, 6, 'paint', lambda u, v: mix(tint, BLACK, .45 * (.5 - .5 * math.sin(u * folds * TAU + .5)) + .15 * (1 - v)))
    if hem: m.tube([f(i / nu, 0.012) for i in range(nu + 1)], .016, 3, 'paint', hem, caps=False)
def _arch(w, y0, spring, top, n=8):
    """Gothic arch outline (x,y) from the lower left corner round to the lower right."""
    h = w / 2; P = [(-h, y0)]
    for i in range(n + 1): t = i / n; P.append((-h + h * t, spring + (top - spring) * math.sin(t * math.pi / 2) ** .8))
    for i in range(1, n + 1): t = 1 - i / n; P.append((h - h * t, spring + (top - spring) * math.sin(t * math.pi / 2) ** .8))
    P.append((h, y0)); return P

# ---- the room's walls --------------------------------------------------------------------------------------------------
def _wall(m, a, b, sc, H):
    wood = sc.get('wainscotMat', 'wood')
    """One wall from a to b (room on the local +z side), floor to darkness, facing inward only."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d /= L
    paper = sc.get('paper', 'damask'); tint = sc.get('wallpaper', '#8a2c36'); n = max(2, int(L / .8))
    shade = lambda t, y0, y1: (lambda u, v: np.array(col(t)) * (1 - .93 * np.clip((y0 + (y1 - y0) * v - (H - 1.4)) / 1.4, 0, 1)))
    def band(y0, y1, mat, t, z=0.0, ny=1, tile=1.0, nx=n): panel(m, 0, L, y0, y1, z, mat, t, nx, ny, tile, fn=shade(t, y0, y1))
    with m.at((a[0], sc.get('floorY', FL), a[1]), (0, math.atan2(-d[1], d[0]), 0)):
        if paper == 'damask':
            band(0, 1.15, wood, sc.get('wainscot', '#6a3c2c'), 0, 2, 1.3)
            band(1.15, H - 1.0, 'wall', tint, 0, max(3, int((H - 2) / .55)), 1.5)
        elif paper == 'bath':                                        # tiled to the top: checks, a mint rail, pale above
            band(0, 2.5, 'bath', '#ffffff', 0, 5, 1.6); band(2.5, H - .62, 'bath', tint, 0, max(2, int((H - 3) / .6)), 1.6)
            for y, hh, t in ((.12, .24, '#3aa890'), (2.5, .14, '#3aa890'), (2.66, .05, '#e8fff8')): box(m, (L, hh, .08), (L / 2, y, .03), tint=t, bevel=.02)
            return
        elif paper == 'stone':
            band(0, H, 'flag', tint, 0, int(H / .5), 2.2)
        elif paper == 'books':
            band(0, H, 'wood', '#3a2016', 0, 4, 1.6); k = max(1, int(L / 2.4))
            for i in range(k):
                with m.at(((i + .5) * L / k, 0, 0)): bookshelf(m, L / k, 4.0, int(a[0] * 7 + a[1] * 13 + i) % 997, books=False, fade=3.4)
        else: band(0, H, 'wood', tint, 0, int(H / .5), 1.6)
        if paper in ('damask',):
            k = max(1, int(L / 1.25))
            for i in range(k):                                       # raised panels of the wainscot
                x = (i + .5) * L / k; w = L / k - .28
                box(m, (w, .66, .03), (x, .62, .012), wood, sc.get('panel', '#7e4a36'), .02)
                box(m, (w - .2, .46, .03), (x, .62, .028), wood, sc.get('panelIn', '#4c2a20'), .015)
            box(m, (L, .2, .07), (L / 2, .1, .035), wood, sc.get('panelIn', '#3a2018')); box(m, (L, .09, .08), (L / 2, 1.16, .04), wood, sc.get('dado', '#8a5438'), .02)
            box(m, (L, .06, .045), (L / 2, H - 1.55, .022), 'paint', BRASS)
        elif paper == 'stone':
            box(m, (L, .34, .14), (L / 2, .17, .07), 'flag', '#8088a0', .04); box(m, (L, .12, .12), (L / 2, H - 1.5, .06), 'flag', '#a8acc0', .03)
        band(H - 1.0, H - .72, wood, sc.get('cornice', '#5a3426'), .1, 1); band(H - .72, H - .62, 'paint', '#3a2a22', .14, 1)          # cornice
        band(H - .62, H, 'paint', '#140e18', 0, 1)

def room_walls(ctx):
    """[(side, a, b)] of the room, clockwise from the far wall."""
    sc = scene(ctx)
    if sc.get('poly'): P = sc['poly']; return [(('far', 'right', 'near', 'left')[i % 4], P[i], P[(i + 1) % len(P)]) for i in range(len(P))]
    x0, z0, x1, z1 = room_box(ctx)
    return [('far', (x0, z0), (x1, z0)), ('right', (x1, z0), (x1, z1)), ('near', (x1, z1), (x0, z1)), ('left', (x0, z1), (x0, z0))]
def room(m, ctx):
    sc = scene(ctx); H = sc.get('wallH', 5.4)
    for side, a, b in room_walls(ctx): _wall(m, a, b, sc, H)
    x0, z0, x1, z1 = room_box(ctx)
    for side, pos, name, *opt in sc.get('hang') or []:
        at, ry = {'far': ((pos, FL, z0), 0), 'near': ((pos, FL, z1), math.pi), 'left': ((x0, FL, pos), math.pi / 2), 'right': ((x1, FL, pos), -math.pi / 2)}[side]
        with m.at((at[0], floor_y(ctx), at[2]), (0, ry, 0)): PROPS[name](m, **(opt[0] if opt else {}))

# ---- wall things (origin on the wall face, at floor level) ---------------------------------------------------------------
def window(m, w=1.5, y0=1.0, spring=2.8, top=3.9, stained=False, curtain='#5a1c3c', light=20, seed=1, glow=None):
    """Tall gothic window: moonlit panes, dark tracery, curtains. stained=True fills it with coloured glass that throws colour."""
    R = random.Random(seed); P = _arch(w, y0, spring, top)
    if stained:
        cols = ['#d0303a', '#2a58d8', '#e8a020', '#1f9a60', '#8a3ac0', '#30a8d0']
        nx, ny = 4, 7
        for i in range(nx):
            for j in range(ny):
                xa, xb = -w / 2 + w * i / nx, -w / 2 + w * (i + 1) / nx; ya = y0 + (spring - y0) * j / 5
                if j >= 5:                                   # the arched head
                    f = lambda x: spring + (top - spring) * math.sin((1 - abs(x) / (w / 2)) * math.pi / 2) ** .8
                    k0, k1 = (j - 5) / 2, (j - 4) / 2; q = [(xa, spring + (f(xa) - spring) * k0), (xb, spring + (f(xb) - spring) * k0), (xb, spring + (f(xb) - spring) * k1), (xa, spring + (f(xa) - spring) * k1)]
                else: yb = y0 + (spring - y0) * (j + 1) / 5; q = [(xa, ya), (xb, ya), (xb, yb), (xa, yb)]
                c = np.array(col(cols[(i + j * 2 + (i == 2) + seed) % 6])) * R.uniform(1.0, 1.9)
                m.add([(x, y, .05) for x, y in q], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], 'glow', tuple(c))
        m.lathe([(.2, -.02), (.2, .02), (0, .025)], 10, (0, spring + .12, .05), (math.pi / 2, 0, 0), 'glow', (2.6, 2.0, .9))
    else:
        m.add([(x, y, .05) for x, y in P], [(0, 0, 1)] * len(P), [[0, i, i + 1] for i in range(1, len(P) - 1)], 'glow',
              np.array([mix(glow or '#1a2a70', '#6a8ae0', (y - y0) / (top - y0)) for x, y in P]))
        m.lathe([(.17, 0), (.14, .02), (0, .025)], 10, (w * .14, spring + .25, .055), (math.pi / 2, 0, 0), 'glow', (1.5, 1.6, 1.9))
        for x, h in ((-.3, .5), (.22, .34)): rod(m, (x, y0, .07), (x + .1, y0 + h * 1.6, .07), .02, 3, '#0a0c22'); rod(m, (x + .05, y0 + h, .07), (x - .15, y0 + h * 1.7, .07), .012, 3, '#0a0c22')
    m.tube([(x, y, .09) for x, y in P], .075, 4, 'wood', '#4a2c22', caps=False)
    for x in (-w / 4, 0, w / 4): box(m, (.035, spring - y0 + .15, .03), (x, (y0 + spring) / 2 + .07, .08), tint='#1a1018', bevel=0)
    for y in (y0 + (spring - y0) * k / 3 for k in (1, 2, 3)): box(m, (w, .035, .03), (0, y, .08), tint='#1a1018', bevel=0)
    for q in (-1, 1): m.tube([(0, spring, .08), (q * w * .2, spring + .42, .08), (q * w * .36, spring + .25, .08), (q * w / 2, spring, .08)], .022, 3, 'paint', '#1a1018', caps=False)
    box(m, (w + .35, .12, .24), (0, y0 - .05, .12), 'wood', '#7a4a34', .03)
    if curtain:
        for q in (-1, 1):
            with m.at((q * (w / 2 + .34), 0, 0), scale=(-q, 1, 1)): cloth(m, -.12, .42, .35, top + .1, .17, curtain, 3, .07, .45, 14, hem=BRASS)
        rod(m, (-w / 2 - .6, top + .14, .18), (w / 2 + .6, top + .14, .18), .035, 5)
        for q in (-1, 1): m.ball(.07, 6, pos=(q * (w / 2 + .62), top + .14, .18), tint=BRASS)
    if light:
        if stained:
            for i, c in enumerate(('#ff5060', '#4a78ff', '#ffb840')): m.light(((i - 1) * w * .5, 1.9 - abs(i - 1) * .3, .75), c, light * .55, .3)
        else: m.light((0, 2.2, .7), '#7a98ff', light, .4)
        m.halo((0, spring - .3, .15), '#5a7aff' if not stained else '#c080ff', w * 1.3, .03)

def door(m, w=1.3, h=2.7, tint='#6a3c2a', ajar=False):
    """Panelled door with a pointed head, frame and brass knob."""
    P = _arch(w, 0, h - .55, h)
    m.prism(P, .06, (0, 0, .04), mat='wood', tint=tint, bevel=.01)
    for q in (-1, 1):
        for y, hh in ((.6, .7), (1.55, .9)): box(m, (w * .34, hh, .03), (q * w * .21, y, .085), 'wood', mix(tint, BLACK, .4), .015)
    m.tube([(x * 1.08, y + .05, .08) for x, y in P], .085, 4, 'wood', '#3a2018', caps=False)
    m.ball(.055, 6, pos=(w * .34, 1.08, .13), tint='#e8c060')
    if ajar: m.add([(-w * .46, .03, .09), (-w * .42, .03, .09), (-w * .42, h - .7, .09), (-w * .46, h - .7, .09)], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], 'glow', (2.2, 1.4, .5))

def sconce(m, y=2.1, light=11, color='#ffae55'):
    """Two-armed brass wall lamp."""
    m.lathe([(.11, 0), (.12, .02), (.05, .05), (0, .07)], 8, (0, y - .15, 0), (math.pi / 2, 0, 0), 'paint', BRASS)
    for q in (-1, 1):
        m.tube([(0, y - .15, .04), (q * .13, y - .28, .16), (q * .24, y - .1, .2)], .018, 4, 'paint', BRASS)
        m.lathe([(.02, 0), (.07, .04), (.06, .05)], 6, (q * .24, y - .1, .2), mat='paint', tint=BRASS)
        m.cyl(.028, .026, .13, 5, pos=(q * .24, y - .06, .2), tint='#efe4c4'); flame(m, (q * .24, y + .07, .2), 1.25, light=0, halo=.55)
    m.light((0, y + .2, .45), color, light, .12)

def portrait(m, w=1.0, h=1.3, y=2.3, crook=0.0, eyes=True, seed=1, frame=BRASS, coat=None, lamp=False):
    """A framed family portrait whose eyes glow. crook tilts it."""
    R = random.Random(seed); coat = coat or R.choice(['#3a2a5a', '#5a1f28', '#1f4438', '#38304a', '#5a3a1e'])
    bg = R.choice(['#3a4a44', '#4a3a30', '#384058', '#4a3448']); skin = R.choice(['#c8b4a0', '#b8c0b4', '#d0bca8'])
    with m.at((0, y, .05), (0, 0, crook)):
        sheet(m, lambda u, v: ((u - .5) * w, (v - .5) * h, 0), 4, 5, 'paint', lambda u, v: mix(bg, BLACK, .65 * math.hypot(u - .5, v - .6)))
        def flat(pts, c, z=.012): m.add([(px * w, py * h, z) for px, py in pts], [(0, 0, 1)] * len(pts), [[0, i, i + 1] for i in range(1, len(pts) - 1)], 'paint', c)
        oval = lambda cx, cy, rx, ry, n=10: [(cx + rx * math.cos(i / n * TAU), cy + ry * math.sin(i / n * TAU)) for i in range(n)]
        flat([(-.36, -.5), (.36, -.5), (.3, -.18), (.12, -.04), (-.12, -.04), (-.3, -.18)], coat)
        flat([(-.09, -.05), (0, -.24), (.09, -.05)], '#ece4d4', .016)
        hair = R.choice(['#1a1418', '#7a7a86', '#4a2818', '#c8c4cc'])
        flat(oval(0, .17, .19, .22), hair, .018); flat(oval(0, .13, .135, .18), skin, .022)
        flat([(-.15, .24), (-.05, .34), (.1, .33), (.15, .22), (.02, .28)], hair, .026)
        for q in (-1, 1):
            flat(oval(q * .055, .15, .034, .024, 7), '#141018', .027)
            if eyes: m.add([(q * .055 * w + .017 * w * math.cos(i / 6 * TAU), .15 * h + .017 * w * math.sin(i / 6 * TAU), .032) for i in range(6)], [(0, 0, 1)] * 6, [[0, i, i + 1] for i in range(1, 5)], 'glow', (2.6, 2.2, .7))
        flat([(-.05, .035), (.05, .035), (.03, .052), (-.03, .052)], '#6a2a30', .028)
        t = min(w, h) * .085
        for sx, sy, bw, bh in ((0, .5, w + t * 2, t), (0, -.5, w + t * 2, t), (-.5, 0, t, h), (.5, 0, t, h)):
            box(m, (bw, bh, .07), (sx * (w + t), sy * (h + t), .02), tint=frame, bevel=t * .3)
        for qx in (-1, 1):
            for qy in (-1, 1): m.ball(t * .75, 6, (1, 1, .6), (qx * (w + t) / 2, qy * (h + t) / 2, .06), tint=mix(frame, '#ffe0a0', .4))
    if lamp:                                                  # a picture light above
        top = y + h / 2 + .3
        rod(m, (0, top, 0), (0, top + .05, .28), .012); rod(m, (-w * .25, top + .05, .3), (w * .25, top + .05, .3), .04, 6)
        m.light((0, top - .1, .55), '#ffc070', lamp, .1); m.halo((0, top, .3), '#ffb050', w * .6, .05)

def banner(m, y=3.8, w=.8, L=2.0, tint='#8a1f2c', trim='#d8a848', seed=1):
    """A heraldic banner with a swallow tail and a moon-and-key device."""
    rod(m, (-w * .62, y, .12), (w * .62, y, .12), .03, 5)
    def f(u, v): tail = .22 * (1 - abs(u - .5) * 2); return ((u - .5) * w, y - L + tail + (L - tail) * v, .11 + .035 * math.sin(u * TAU * 2) * (1 - v))
    sheet(m, f, 10, 6, 'paint', lambda u, v: trim if (u < .09 or u > .91 or v < .07) else mix(tint, BLACK, .2 * (1 - v)))
    m.prism([(math.cos(a) * .2, math.sin(a) * .2) for a in np.linspace(.6, 5.7, 12)] + [(math.cos(a) * .14 + .08, math.sin(a) * .14) for a in np.linspace(5.3, 1.0, 8)], .02, (0, y - L * .42, .17), tint=trim, bevel=0)
    box(m, (.05, .4, .02), (0, y - L * .7, .17), tint=trim, bevel=0); box(m, (.14, .05, .02), (.05, y - L * .8, .17), tint=trim, bevel=0)
    for q in (-1, 1): m.ball(.05, 5, pos=(q * w * .64, y, .12), tint=trim)

def fireplace(m, w=2.4, light=40, lit=True):
    """Stone fireplace with a mantel, a fire, and candlesticks."""
    for q in (-1, 1):
        box(m, (.34, 1.5, .42), (q * (w / 2 - .17), .75, .21), 'flag', '#b0a8b8', .05, tile=.8)
        box(m, (.44, .16, .5), (q * (w / 2 - .17), 1.5, .25), 'flag', '#c8c0cc', .04)
    box(m, (w - .6, .34, .36), (0, 1.38, .18), 'flag', '#b0a8b8', .05, tile=.8); box(m, (w + .34, .14, .6), (0, 1.66, .3), 'wood', '#6a3a2a', .03)
    panel(m, -w / 2 + .3, w / 2 - .3, 0, 1.22, .04, 'paint', '#0c0806', 3, 3)
    box(m, (w + .2, .08, .8), (0, .04, .4), 'flag', '#6a6a78', .03)
    for i, (x, rz) in enumerate(((-.2, .2), (.2, -.25), (0, 0))):
        with m.at((x, .16 + .07 * (i == 2), .25), (0, i * .5 - .4, rz)): m.tube([(-.34, 0, 0), (.34, 0, 0)], .075, 5, 'wood', '#3a2016')
    if lit:
        R = random.Random(5)
        for i in range(9):
            x = R.uniform(-.34, .34); h = R.uniform(.24, .6) * (1 - abs(x))
            m.lathe([(0, 0), (.08, .06), (.05, h * .5), (0, h)], 5, (x, .2, .28 + R.uniform(-.08, .08)), mat='glow', tint=(3.4, 1.0 + h * 1.4, .15))
        m.halo((0, .5, .35), '#ff7a20', 2.0, .45); m.light((0, .6, .75), '#ff8a30', light, .3); m.emitter('embers', (0, .5, .3), n=10, spread=.25)
    for q in (-1, 1):
        x = q * w * .4; m.lathe([(.07, 0), (.02, .04), (.025, .22), (.05, .25), (0, .26)], 6, (x, 1.73, .3), tint=BRASS)
        m.cyl(.024, .022, .14, 5, pos=(x, 1.98, .3), tint='#efe4c4'); flame(m, (x, 2.12, .3), 1.1, light=4, halo=.5)

def _quad(m, x0, x1, y0, y1, z, mat, tile, nx, ny, tint='#ffffff', uoff=0.0, fade=None):
    """A flat sheet facing +z with its picture pinned to x and y (bookshelves line up with their boards)."""
    sheet(m, lambda u, v: (x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z), nx, ny, mat,
          (lambda u, v: np.array(col(tint)) * (1 - .92 * np.clip((y0 + (y1 - y0) * v - fade) / 1.2, 0, 1))) if fade else tint,
          uv=lambda u, v: ((x0 + (x1 - x0) * u) / tile + uoff, (y0 + (y1 - y0) * v) / tile))
def bookshelf(m, w=2.4, h=3.2, seed=1, books=True, fade=None):
    """A wall of books: a flat case, faces one way only, with boards, uprights and a few books pulled out."""
    R = random.Random(seed); rows = max(1, int(round(h / .8))); h = rows * .8
    _quad(m, -w / 2, w / 2, 0, h, .09, 'books', 2.4, max(1, int(w / .8)), rows, uoff=R.random(), fade=fade)
    n = max(1, int(round(w / 1.6)))
    for i in range(n + 1): box(m, (.1, h, .1), (-w / 2 + w * i / n, h / 2, .16), 'wood', '#6a3c28', .02)
    for j in range(rows + 1):
        if not fade or j * .8 <= fade: box(m, (w, .07, .1), (0, j * .8 + .02, .16), 'wood', '#7a4830', .012)
    for i in range(int(w * 1.4) if books else 0):
        x = R.uniform(-w / 2 + .15, w / 2 - .15); j = R.randrange(rows)
        box(m, (R.uniform(.06, .1), R.uniform(.45, .6), .14), (x, j * .8 + .32, .12), tint=R.choice(['#8a2a2c', '#2f6b4a', '#a8702c', '#35477a']), bevel=.012, r=(0, 0, R.uniform(-.25, .25)))

def cobweb(m, y=4.0, size=1.0, flip=False, seed=1):
    """A web strung in a corner."""
    with m.at((0, y, .12), scale=(-1 if flip else 1, 1, 1)): web(m, size, seed)

def curtains(m, w=2.0, h=3.4, tint='#6a1c34'):
    """A pair of heavy drapes with a pelmet, tied back."""
    for q in (-1, 1):
        with m.at((q * w / 2, 0, 0), scale=(-q, 1, 1)): cloth(m, 0, w * .48, 0, h, .16, tint, 3, .09, .45, 16, hem=BRASS)
    box(m, (w + .3, .26, .32), (0, h + .05, .16), tint=mix(tint, BLACK, .25), bevel=.06); rod(m, (-w / 2 - .15, h - .1, .33), (w / 2 + .15, h - .1, .33), .025)

def clock(m, h=2.5):
    """Grandfather clock."""
    box(m, (.62, .5, .42), (0, .25, .21), 'wood', '#5a2e1e', .04); box(m, (.46, h - 1.15, .32), (0, (h - 1.15) / 2 + .5, .18), 'wood', '#6a3822', .03)
    box(m, (.62, .62, .4), (0, h - .34, .2), 'wood', '#5a2e1e', .05)
    m.lathe([(.24, 0), (.23, .03), (0, .035)], 14, (0, h - .34, .4), (math.pi / 2, 0, 0), 'paint', '#e8dcc0')
    ring(m, (0, 0, 0), .001, .001)
    for a, L in ((.1, .13), (-1.9, .18)): rod(m, (0, h - .34, .45), (math.sin(a) * L, h - .34 + math.cos(a) * L, .45), .012, 3, '#1a1010')
    box(m, (.22, .7, .02), (0, 1.15, .345), tint='#120c10', bevel=0); rod(m, (0, 1.45, .36), (.04, .95, .36), .008, 3); m.ball(.07, 7, (1, 1, .4), (.045, .93, .36), tint=BRASS)
    for q in (-1, 1): m.ball(.05, 5, pos=(q * .24, h, .25), tint=BRASS)
    box(m, (.3, .14, .2), (0, h + .02, .2), 'wood', '#5a2e1e', .05)

# ---- floor things ------------------------------------------------------------------------------------------------------
def floor_lamp(m, h=1.9, shade='#e8a860', light=28, color='#ffb060'):
    """Standard lamp with a fringed, glowing shade."""
    m.lathe([(.24, 0), (.2, .06), (.05, .1), (.03, h - .2), (0, h - .2)], 8, tint=BRASS)
    m.lathe([(.36, h - .3), (.3, h - .12), (.2, h + .1)], 10, mat='glow', tint=[c * 1.7 for c in col(shade)])
    for y, r in ((h - .3, .37), (h + .1, .2)): ring(m, (0, y, 0), r, .022, 10)
    if light: m.light((0, h - .45, 0), color, light, .25); m.light((0, h + .35, 0), color, light * .3, .2)
    m.halo((0, h - .1, 0), color, 1.3, .08)

def candelabrum(m, h=1.6, arms=3, light=16, seed=0, brass=BRASS):
    """A tall standing candelabrum (brass, or silver with brass=)."""
    m.lathe([(.22, 0), (.16, .07), (.05, .14), (.035, h * .6), (.06, h * .66), (.03, h * .72), (.03, h - .15), (0, h - .15)], 8, tint=brass)
    for i in range(arms):
        x = (i - (arms - 1) / 2) * .22; y = h - abs(x) * .25
        if x: m.tube([(0, h - .3, 0), (x * .7, h - .3, 0), (x, y - .12, 0)], .016, 4, 'paint', brass)
        else: rod(m, (0, h - .2, 0), (0, y - .1, 0), .02, 5, brass)
        m.lathe([(.015, 0), (.055, .03), (0, .035)], 6, (x, y - .13, 0), tint=brass); m.cyl(.026, .024, .14, 5, pos=(x, y - .1, 0), tint='#efe4c4')
        flame(m, (x, y + .04, 0), 1.3, light=0, halo=.5)
    m.light((0, h + .25, 0), '#ffae55', light, .12)

def chandelier(m, y=3.4, r=.9, n=8, light=60, chain=1.6):
    """A great brass chandelier hung high (y = height of its ring above the floor)."""
    ring(m, (0, y, 0), r, .04, 24); ring(m, (0, y + .5, 0), r * .5, .03, 16)
    rod(m, (0, y - .25, 0), (0, y + chain, 0), .03); m.lathe([(0, -.3), (.1, -.18), (.04, -.05), (.14, .12), (.04, .3), (.08, .5), (0, .6)], 8, (0, y, 0), tint=BRASS)
    for i in range(n):
        a = i / n * TAU; s, c = math.sin(a), math.cos(a); p = (s * r, y, c * r)
        m.tube([(0, y - .1, 0), (s * r * .55, y - .25, c * r * .55), p], .022, 4, 'paint', BRASS)
        m.cyl(.03, .028, .16, 5, pos=(p[0], y + .03, p[2]), tint='#efe4c4'); m.lathe([(.02, 0), (.07, .035), (0, .04)], 6, (p[0], y, p[2]), tint=BRASS)
        flame(m, (p[0], y + .19, p[2]), 1.5, light=0, halo=.55)
        for k in (0, 1):                                          # crystal drops
            b = a + k * math.pi / n; q = r * (1 if k == 0 else .93)
            m.lathe([(0, -.14), (.028, -.08), (0, 0)], 4, (math.sin(b) * q, y - .04 - .07 * k, math.cos(b) * q), mat='glow', tint=(.9, 1.0, 1.4))
    for i in range(4):
        a = i / 4 * TAU; rod(m, (math.sin(a) * r * .5, y + .5, math.cos(a) * r * .5), (0, y + 1.0, 0), .012, 3)
    if light: m.light((0, y - .45, 0), '#ffb868', light, .5); m.light((0, y + .55, 0), '#ffb060', light * .4, .3); m.halo((0, y + .2, 0), '#ffa840', r * 2.6, .06)

def side_table(m, r=.36, h=.8, lamp=None, vase_=False, books=0):
    """Round side table; lamp=colour adds a shaded lamp on it."""
    m.lathe([(.22, 0), (.06, .08), (.045, h - .08), (r, h - .06), (r, h), (0, h)], 12, mat='wood', tint='#7a4630')
    if lamp:
        m.lathe([(.11, 0), (.04, .05), (.09, .16), (.03, .26), (0, .28)], 8, (0, h, 0), tint=BRASS)
        m.lathe([(.22, .28), (.13, .48)], 10, (0, h, 0), mat='glow', tint=[c * 1.6 for c in col(lamp)]); m.light((0, h + .7, 0), lamp, 14, .15); m.halo((0, h + .38, 0), lamp, .9, .05)
    for i in range(books): box(m, (.3 - i * .03, .07, .22), (.04, h + .04 + i * .075, .03), tint=['#8a2a2c', '#2f6b4a', '#35477a'][i % 3], r=(0, i * .4, 0))
    if vase_:
        with m.at((0, h, 0), scale=.6): vase(m)

def vase(m, mover=None, plinth=True, tint='#e8ecf6', blue='#1f3a9a', flowers=False):
    """A tall blue-and-white vase on a small plinth. As a mover: fills the cylinder r .28, half height .45."""
    with m.at((0, -.45 if mover else 0, 0)):
        if plinth: box(m, (.52, .14, .52), (0, .07, 0), 'wood', '#4a2a1e', .03)
        y0 = .14 if plinth else 0
        prof = [(0, 0), (.16, 0), (.19, .05), (.27, .2), (.28, .3), (.24, .4), (.13, .5), (.1, .58), (.11, .64), (.17, .74), (0, .72)]
        m.lathe([(r, y0 + y) for r, y in prof], 14, tint=tint)
        for r, y, hh in ((.232, .1, .035), (.287, .29, .06), (.196, .445, .03), (.112, .56, .05), (.174, .735, .02)):
            m.lathe([(r - .004, y0 + y - hh / 2), (r + .006, y0 + y), (r - .004, y0 + y + hh / 2)], 14, tint=blue)
        for i in range(6):
            a = i / 6 * TAU; m.ball(.05, 5, (1, 1.3, .35), (math.sin(a) * .262, y0 + .2, math.cos(a) * .262), tint=blue) if i % 2 else m.ball(.035, 5, (1, 1, .4), (math.sin(a) * .275, y0 + .31, math.cos(a) * .275), tint='#e8ecf6')
        if flowers: dead_plant(m, pot=False, y=y0 + .6, s=.5)

def dead_plant(m, seed=2, s=1.0, pot=True, y=0.0):
    """A long-dead potted plant."""
    R = random.Random(seed)
    with m.at((0, y, 0), scale=s):
        if pot: m.lathe([(0, 0), (.2, 0), (.28, .42), (.32, .44), (.3, .5), (0, .46)], 10, tint='#9a5238')
        for i in range(7):
            a = i * 2.4; d = R.uniform(.2, .55); h = R.uniform(.7, 1.35); tip = (math.cos(a) * d, h, math.sin(a) * d)
            m.tube([(0, .4, 0), (tip[0] * .35, h * .85, tip[2] * .35), tip, (tip[0] * 1.25, h - .2, tip[2] * 1.25)], [.022, .016, .01, .004], 3, 'wood', '#8a6a48')
            box(m, (.11, .012, .06), (tip[0] * 1.2, h - .2, tip[2] * 1.2), tint=R.choice(['#8a6a30', '#7a4a24']), bevel=0, r=(R.random(), a, R.random()))

def armour(m, s=1.0, reach=None, plume='#b02434', weapon=False, tint='#9aa6c0'):
    """A suit of armour on a plinth, facing +z. reach=(dist, y) holds both gauntlets out to a haft in front of it (y from floor)."""
    dark = mix(tint, BLACK, .45)
    box(m, (.62, .16, .54), (0, .08, 0), 'flag', '#70748c', .03)
    with m.at((0, .16, 0), scale=s):
        for q in (-1, 1):
            box(m, (.14, .09, .26), (q * .12, .05, .05), tint=dark, bevel=.03)
            m.lathe([(.06, .08), (.085, .3), (.065, .5), (.09, .55), (.07, .6), (.1, .92)], 8, (q * .12, 0, 0), tint=tint)
            m.ball(.075, 6, pos=(q * .12, .54, .02), tint=dark)
        m.lathe([(.2, .86), (.25, .94), (.19, 1.08), (.27, 1.34), (.25, 1.5), (.1, 1.57), (.08, 1.62)], 10, tint=tint)
        box(m, (.02, .42, .02), (0, 1.3, .255), tint=BRASS); ring(m, (0, 1.07, 0), .205, .03, 10, '#4a3020')
        for y, r in ((1.49, .245), (.93, .245), (1.62, .1)): ring(m, (0, y, 0), r, .018, 10, BRASS)
        m.prism([(0, .11), (.08, .05), (.06, -.07), (0, -.11), (-.06, -.07), (-.08, .05)], .02, (0, 1.33, .275), tint='#c02838' if plume == '#b02434' else '#2a4ab0', bevel=.004)
        m.lathe([(.09, 1.6), (.16, 1.7), (.16, 1.82), (.11, 1.93), (0, 1.97)], 10, tint=tint)
        box(m, (.2, .035, .03), (0, 1.79, .15), tint=BLACK, bevel=0); box(m, (.025, .14, .03), (0, 1.72, .155), tint=BLACK, bevel=0)
        for q in (-1, 1): m.ball(.014, 4, pos=(q * .06, 1.79, .172), mat='glow', tint=(2.8, 1.6, .5))
        m.tube([(0, 1.94, .02), (0, 2.14, -.03), (0, 2.1, -.2), (0, 1.9, -.28)], [.03, .07, .065, .015], 5, 'paint', plume)
        for q in (-1, 1):
            sh = (q * .31, 1.43, 0); m.ball(.12, 8, (1, .85, 1), sh, tint=tint)
            hand = (q * .06, (reach[1] - .16) / s + q * .06, reach[0] / s) if reach else (q * .36, .93, .08)
            el = ((sh[0] + hand[0]) / 2 + q * .16, min(sh[1], hand[1]) - .1, (sh[2] + hand[2]) / 2)
            m.tube([sh, el, hand], [.065, .055, .05], 6, 'paint', tint); m.ball(.072, 6, pos=el, tint=dark)
            box(m, (.11, .12, .11), hand, tint=dark, bevel=.03)
        if weapon: rod(m, (.38, 0, .12), (.38, 2.1, .12), .025, 5, '#6a3c28'); m.lathe([(.05, 2.1), (.07, 2.2), (0, 2.45)], 4, (.38, 0, .12), tint=tint)

def coat_rack(m, seed=1, w=2.0, ghostly=True):
    """A brass rail of coats and hats; some of them hang there with nobody inside and glow faintly."""
    R = random.Random(seed)
    for q in (-1, 1):
        rod(m, (q * w / 2, 0, 0), (q * w / 2, 2.0, 0), .03); m.ball(.06, 6, pos=(q * w / 2, 2.02, 0), tint=BRASS)
        rod(m, (q * w / 2, .03, -.3), (q * w / 2, .03, .3), .03)
    rod(m, (-w / 2, 1.85, 0), (w / 2, 1.85, 0), .025)
    n = int(w / .42)
    for i in range(n):
        x = -w / 2 + (i + .5) * w / n; pale = ghostly and i % 3 == 1
        c = '#b8c8ff' if pale else R.choice(['#3a2a58', '#54202c', '#20403a', '#5a4028', '#2a2a40']); mat = 'glass' if pale else 'paint'
        with m.at((x, 0, R.uniform(-.03, .03)), (0, R.uniform(-.5, .5), 0)):
            m.lathe([(.24, .6), (.19, 1.0), (.13, 1.35), (.2, 1.62), (.07, 1.76), (.03, 1.83)], 8, mat=mat, tint=c, wobble=.12)
            for q in (-1, 1): m.tube([(q * .15, 1.6, 0), (q * .25, 1.3, .03), (q * .23, .98, .07)], [.065, .055, .045], 5, mat, c)
            rod(m, (0, 1.83, 0), (0, 1.9, 0), .008, 3, '#c0c0c8')
            if pale: m.halo((0, 1.3, 0), '#8aa8ff', .9, .2)
    for i in range(3):
        x = R.uniform(-w / 2 + .2, w / 2 - .2); c = R.choice(['#181420', '#3a2418', '#242038'])
        m.lathe([(.2, 0), (.2, .02), (.11, .04), (.1, .2), (0, .21)], 10, (x, 2.02, 0), (R.uniform(-.15, .15), 0, R.uniform(-.2, .2)), tint=c)
        ring(m, (x, 2.08, 0), .112, .014, 8, '#8a2a34')

def umbrella_stand(m, seed=1):
    R = random.Random(seed)
    m.lathe([(0, 0), (.2, 0), (.22, .05), (.18, .1), (.2, .55), (.23, .6), (.2, .6), (0, .45)], 10, tint=BRASS)
    for i in range(5):
        a = i * 1.3; x, z = math.cos(a) * .1, math.sin(a) * .1; tip = (x * 2.6, R.uniform(1.05, 1.3), z * 2.6); c = R.choice(['#1a1626', '#6a1c30', '#1c3a34', '#2a2850'])
        m.tube([(x * .4, .3, z * .4), (x * 1.3, .7, z * 1.3), (x * 2, tip[1] - .18, z * 2)], [.025, .065, .015], 5, 'paint', c)
        m.tube([(x * 2, tip[1] - .18, z * 2), tip, (tip[0] + .07, tip[1] + .05, tip[2]), (tip[0] + .1, tip[1] - .05, tip[2])], .015, 4, 'wood', '#a06a40')

def suitcases(m, seed=1, n=3):
    R = random.Random(seed); y = 0
    for i in range(n):
        w, h, d = .9 - i * .15, R.uniform(.24, .34), .5 - i * .06; c = R.choice(['#7a4a2a', '#5a2430', '#2a4a48', '#8a6a3a'])
        with m.at((R.uniform(-.06, .06), y, R.uniform(-.05, .05)), (0, R.uniform(-.3, .3), 0)):
            box(m, (w, h, d), (0, h / 2, 0), tint=c, bevel=.06)
            for q in (-.28, .28): box(m, (.07, h + .02, d + .02), (q * w, h / 2, 0), tint='#3a2414', bevel=.01)
            if i == n - 1: m.tube([(-.13, h, 0), (-.09, h + .09, 0), (.09, h + .09, 0), (.13, h, 0)], .022, 4, 'paint', '#3a2414')
            for q in (-1, 1): box(m, (.06, .06, .02), (q * .1, h * .7, d / 2 + .005), tint=BRASS)
        y += h

def counter(m, w=2.6):
    """The coat-check counter: bell, numbered tickets, a banker's lamp, pigeonholes."""
    box(m, (w, 1.05, .6), (0, .525, 0), 'wood', '#6a3424', .03); box(m, (w + .2, .09, .76), (0, 1.09, 0), 'wood', '#a06844', .025)
    for i in range(3):
        box(m, (w / 3 - .18, .66, .03), ((i - 1) * w / 3, .53, .31), 'wood', '#854c34', .02); m.ball(.035, 5, (1, 1, .5), ((i - 1) * w / 3, .53, .34), tint=BRASS)
    box(m, (w, .05, .02), (0, .97, .32), tint=BRASS)
    y = 1.135
    m.lathe([(.14, 0), (.14, .03), (.11, .05), (.1, .1), (.06, .16), (0, .17)], 12, (.35, y, .12), tint='#f0c860'); m.ball(.03, 6, pos=(.35, y + .19, .12), tint='#f0c860')
    for i in range(8):
        with m.at((-.55 + (i % 4) * .17, y + .004 + i * .001, .05 + (i // 4) * .17), (0, (i * .7) % .5 - .25, 0)):
            box(m, (.13, .008, .1), (0, 0, 0), tint=['#f4e6c0', '#e8b8a0'][i % 2], bevel=0); box(m, (.02, .01, .06), (.01, .002, 0), tint='#6a2a30', bevel=0)
    with m.at((w * .36, y, 0)):
        rod(m, (0, 0, 0), (0, .26, 0), .02); m.lathe([(.1, 0), (.02, .03)], 8, tint=BRASS)
        m.tube([(-.18, .3, 0), (.18, .3, 0)], .075, 8, 'glow', (.3, 1.5, .7), flat=.6); m.light((0, .25, .3), '#90ffb0', 6, .1); m.halo((0, .3, 0), '#50ff90', .7, .02)
    with m.at((-w * .38, y, -.08)):
        for r in range(3):
            for c in range(3):
                box(m, (.15, .13, .12), ((c - 1) * .17, .08 + r * .15, 0), 'wood', '#8a5438', .01); box(m, (.11, .09, .02), ((c - 1) * .17, .08 + r * .15, .055), tint=BLACK, bevel=0)

def staircase(m, w=2.4, n=12, rise=.23, run=.34, runner='#8a1f30', landing=1.6):
    """A grand stair climbing away towards -z from z=0, with a red runner, banisters and a candle newel."""
    for i in range(n):
        y, z = (i + 1) * rise, -i * run
        box(m, (w, rise + .02, run + .05), (0, y - rise / 2, z - run / 2), 'wood', '#7a4a32', .02)
        box(m, (w * .5, .02, run + .06), (0, y + .012, z - run / 2 + .01), tint=runner, bevel=0); box(m, (w * .5, rise, .02), (0, y - rise / 2, z + .03), tint=mix(runner, BLACK, .3), bevel=0)
        rod(m, (-w / 2, y, z - .02), (w / 2, y, z - .02), .012, 3) if i % 3 == 0 else None
    H, Z = n * rise, -n * run
    box(m, (w + .6, .2, landing), (0, H - .09, Z - landing / 2), 'wood', '#6a3c2a', .03)
    for q in (-1, 1):
        x = q * w / 2
        sheet(m, lambda u, v: (x + q * .02, v * (u * H), u * Z), 8, 3, 'wood', '#4c2a1e', face=(q, 0, 0))
        m.tube([(x, 1.15, -.1), (x, H + .95, Z)], .055, 5, 'wood', '#a06844')
        for i in range(1, n, 2): rod(m, (x, (i + 1) * rise, -i * run - .15), (x, (i + 1) * rise + .82, -i * run - .15), .028, 4, '#8a5438', 'wood')
        box(m, (.2, 1.3, .2), (x, .65, 0), 'wood', '#6a3424', .04); m.ball(.13, 8, pos=(x, 1.42, 0), tint=BRASS)
        m.cyl(.03, .028, .16, 5, pos=(x, 1.53, 0), tint='#efe4c4'); flame(m, (x, 1.7, 0), 1.6, light=9, halo=.8)

def bust(m, seed=1, h=1.1, tint='#e4e0ea'):
    """A marble bust on a fluted plinth."""
    R = random.Random(seed)
    box(m, (.52, .14, .52), (0, .07, 0), 'flag', '#8a8698', .03); m.lathe([(.19, .14), (.15, .2), (.14, h - .14), (.2, h - .08), (0, h - .08)], 10, tint='#b0a8b8')
    box(m, (.46, .1, .4), (0, h - .03, 0), 'flag', '#a8a4b4', .02)
    m.lathe([(.1, 0), (.23, .14), (.19, .24), (.07, .28), (.065, .38)], 10, (0, h + .02, 0), tint=tint)
    m.ball(.135, 10, (1, 1.18, 1), (0, h + .5, 0), tint=tint); m.blob(.15, 1, .25, 3, (1, .8, 1), (0, h + .57, -.045), tint=mix(tint, '#9a94a8', .35), seed=seed)
    m.ball(.028, 4, (1, 1.6, 1), (0, h + .48, .135), tint=tint)
    for q in (-1, 1): m.ball(.022, 4, (1, .6, .5), (q * .05, h + .53, .122), tint='#6a6478')

def ropes(m, a=(-1.0, 0), b=(1.0, 0), n=2, tint='#a01c34'):
    """Velvet rope between brass posts, from a to b (x, z offsets)."""
    P = [np.array(a) + (np.array(b) - np.array(a)) * i / n for i in range(n + 1)]
    for x, z in P:
        m.lathe([(.14, 0), (.1, .04), (.028, .07), (.028, .9), (.06, .93), (.04, .99), (0, 1.0)], 8, (x, 0, z), tint=BRASS)
    for p, q in zip(P, P[1:]):
        m.tube([(p[0] + (q[0] - p[0]) * t, .9 - .24 * math.sin(t * math.pi), p[1] + (q[1] - p[1]) * t) for t in np.linspace(0, 1, 9)], .035, 5, 'paint', tint)

def desk_lamp(m, h=1.0, color='#80ffb0', light=13):
    """A small reading desk with a green-shaded lamp and open books."""
    box(m, (.8, .07, .55), (0, h - .05, 0), 'wood', '#8a5034', .02)
    for qx in (-1, 1):
        for qz in (-1, 1): box(m, (.07, h - .08, .07), (qx * .33, (h - .08) / 2, qz * .2), 'wood', '#6a3822', .01)
    rod(m, (-.2, h, -.08), (-.2, h + .3, -.08), .016); m.lathe([(.09, 0), (.02, .03)], 8, (-.2, h, -.08), tint=BRASS)
    m.tube([(-.38, h + .34, -.05), (-.02, h + .34, -.05)], .08, 8, 'glow', (.25, 1.5, .6), flat=.65)
    m.light((-.2, h + .25, .25), color, light, .15); m.light((-.2, h + .65, 0), '#ffd090', light * .5, .1); m.halo((-.2, h + .34, 0), '#40ff90', .9, .03)
    for q in (-1, 1): box(m, (.19, .03, .26), (.17 + q * .095, h + .02, .06), tint='#f0e6c8', bevel=.006, r=(0, 0, q * .12))
    box(m, (.42, .015, .28), (.17, h + .0, .06), tint='#6a1c28', bevel=0)

def sideboard(m, w=3.2):
    """Carved sideboard with silver, bottles and two candelabra."""
    box(m, (w, .9, .7), (0, .55, 0), 'wood', '#5a2a1c', .04); box(m, (w + .2, .09, .84), (0, 1.04, 0), 'wood', '#94603c', .025)
    for i in range(4):
        x = (i - 1.5) * w / 4; box(m, (w / 4 - .14, .6, .04), (x, .55, .36), 'wood', '#7c4630', .03); m.ball(.04, 6, pos=(x + .16, .6, .4), tint=BRASS)
    for q in (-1, 1): box(m, (.14, .12, .14), (q * (w / 2 - .1), .06, .26), 'wood', '#3a1a10', .03)
    for x, r in ((-.5, .28), (.15, .34), (.75, .24)):
        m.lathe([(0, 0), (r * .9, .02), (r, .05), (r * .7, .03), (0, .035)], 12, (x, 1.1 + r * .86, -.27), (1.35, 0, 0), tint='#d8dce8')
    for x, c in ((-.15, '#1f5a3a'), (.45, '#6a1420')):
        m.lathe([(0, 0), (.09, 0), (.1, .24), (.035, .36), (.03, .46), (0, .46)], 8, (x, 1.09, .1), tint=c)
    for q in (-1, 1):
        with m.at((q * (w / 2 - .25), 1.09, 0)): candelabrum(m, .65, 3, 12)

def chair(m, tint='#7a1c30', h=1.9, wood='#5a2c1c'):
    """A high-backed dining chair facing +z, seat at .75."""
    for qx in (-1, 1):
        box(m, (.09, .75, .09), (qx * .28, .375, .26), 'wood', wood, .02); box(m, (.09, h, .09), (qx * .28, h / 2, -.28), 'wood', wood, .02)
        m.ball(.07, 6, pos=(qx * .28, h + .04, -.28), tint=BRASS)
    box(m, (.68, .09, .66), (0, .72, 0), 'wood', wood, .03); box(m, (.56, .12, .54), (0, .8, .02), tint=tint, bevel=.05)
    box(m, (.48, h - 1.15, .07), (0, (h + .95) / 2, -.28), tint=tint, bevel=.035)
    m.prism([(-.33, 0), (.33, 0), (.2, .14), (0, .26), (-.2, .14)], .09, (0, h - .1, -.28), mat='wood', tint=wood)

# ---- h10: the revolving door ---------------------------------------------------------------------------------------------
def revolvingdoor(m, mover=None):
    """Four glazed wings in brass frames on a turning post. Fills the two crossed boxes (half 1.72 x .62 x .05)."""
    for k in range(4):
        with m.at((0, 0, 0), (0, k * math.pi / 2, 0)):
            L, H = 1.72, .62
            for y in (-H + .05, H - .04): box(m, (L - .08, .085, .09), (L / 2 + .04, y, 0), tint=BRASS, bevel=.02)
            box(m, (L - .2, .04, .07), (L / 2, -.16, 0), tint=BRASS, bevel=.01)
            for x in (L - .05, L * .52): box(m, (.085 if x > 1 else .045, H * 2, .09 if x > 1 else .06), (x, 0, 0), tint=BRASS, bevel=.02)
            for q in (-1, 1): m.add([(.08, -H + .1, q * .012), (L - .08, -H + .1, q * .012), (L - .08, H - .08, q * .012), (.08, H - .08, q * .012)], [(0, 0, q)] * 4, [[0, 1, 2, 3]], 'glass', '#cfe6ff')
            box(m, (.5, .06, .12), (L * .72, .12, 0), tint='#f4d080', bevel=.025)       # push bar
            for q in (-1, 1):                                       # gleams on the glass
                for x0, w_ in ((.3, .09), (.47, .035), (1.05, .05)):
                    m.add([(x0, -.45, q * .02), (x0 + w_, -.45, q * .02), (x0 + w_ + .3, .42, q * .02), (x0 + .3, .42, q * .02)], [(0, 0, q)] * 4, [[0, 1, 2, 3]], 'glass', (3.0, 3.6, 4.2))
            m.ball(.07, 7, pos=(L - .05, H + .05, 0), tint='#f0c868')
    m.lathe([(.14, -.62), (.09, -.54), (.09, .54), (.15, .62), (.06, .72), (.13, .84), (.05, .96), (0, 1.0)], 10, tint='#e8b858')

def drum_surround(m, r=2.14, open_=((0, 46), (270, 46))):
    """The round brass-and-mahogany vestibule of the door: curved panels and columns outside the drum wall, a crowned ring above.
    open_ = (bearing in degrees from +z towards +x, half width) of the lane openings."""
    y0 = -FL
    is_open = lambda deg, pad=0: any(abs((deg - a + 180) % 360 - 180) < h + pad for a, h in open_)
    for i in range(36):                                               # curved panelling seen from inside
        a0, a1 = i * 10, i * 10 + 10
        if is_open(a0 + 5): continue
        P = [np.array([math.sin(math.radians(a)) * r, 0, math.cos(math.radians(a)) * r]) for a in (a0, a1)]
        n = -(P[0] + P[1]); n /= np.linalg.norm(n)
        for lo, hi, t, pull in ((0, y0 + .62, '#6a3424', 0), (y0 + .1, y0 + .52, '#8a5034', .02)):
            a, b = P[0] + (P[1] - P[0]) * (pull * 6), P[1] - (P[1] - P[0]) * (pull * 6)
            m.add([a + n * pull + (0, lo, 0), b + n * pull + (0, lo, 0), b + n * pull + (0, hi, 0), a + n * pull + (0, hi, 0)], [n] * 4, [[0, 1, 2, 3]], 'wood', t)
        m.tube([P[0] + (0, y0 + .64, 0), P[1] + (0, y0 + .64, 0)], .045, 5, 'paint', BRASS, caps=False)
    for deg in (48, 90, 132, 180, 222, 318):                           # brass columns
        x, z = math.sin(math.radians(deg)) * (r + .08), math.cos(math.radians(deg)) * (r + .08)
        m.lathe([(.18, 0), (.16, .2), (.095, .28), (.085, y0 + 2.0), (.16, y0 + 2.14), (0, y0 + 2.14)], 10, (x, 0, z), tint=BRASS)
    top = y0 + 2.2
    for i in range(30):                                                # solid mahogany drum of the canopy, with gilt lozenges
        a0, a1 = i / 30 * TAU, (i + 1) / 30 * TAU; R_ = r + .1
        for sgn in (1, -1):
            V = [(math.sin(a) * R_, y, math.cos(a) * R_) for a, y in ((a0, top), (a1, top), (a1, top + .34), (a0, top + .34))]
            m.add(V, [(math.sin(a) * sgn, 0, math.cos(a) * sgn) for a in (a0, a1, a1, a0)], [[0, 1, 2, 3]], 'wood', '#8a3428' if sgn > 0 else '#5a2a20')
        if i % 2 == 0:
            a = (a0 + a1) / 2; m.ball(.09, 6, (1, 1.2, 1), (math.sin(a) * R_, top + .17, math.cos(a) * R_), tint='#f0c860')
    ring(m, (0, top, 0), r + .08, .085, 40, BRASS); ring(m, (0, top + .3, 0), r + .08, .05, 40, '#8a5034'); ring(m, (0, top - .12, 0), r + .08, .03, 40, '#f0c870')
    for i in range(10):                                                # lamps round the crown
        a = i / 10 * TAU; m.ball(.085, 7, pos=(math.sin(a) * (r + .08), top + .44, math.cos(a) * (r + .08)), mat='glow', tint=(3.0, 2.0, .9))
    for i in range(4):                                                 # crown
        a = i * math.pi / 2 + math.pi / 4; x, z = math.sin(a) * (r + .08), math.cos(a) * (r + .08)
        m.tube([(x, top + .3, z), (x * .75, top + .95, z * .75), (x * .25, top + 1.02, z * .25), (0, top + 1.25, 0)], .045, 5, 'paint', BRASS)
        m.halo((x, top + .1, z), '#ffb050', .9, .1)
    m.lathe([(0, 0), (.2, .08), (.1, .28), (0, .4)], 8, (0, top + 1.15, 0), mat='glow', tint=(3.0, 2.1, 1.0))
    m.light((0, top + .9, 0), '#ffc070', 30, .4); m.halo((0, top + 1.35, 0), '#ffb860', 1.6, .08)

# ---- h11: knights and halberds ---------------------------------------------------------------------------------------
def halberd(m, mover=None):
    """Haft from the hinge up to 2.3, axe blade towards +x at 2.1: the two collision boxes."""
    rod(m, (0, -.05, 0), (0, 2.12, 0), .045, 6, '#7a4a30')
    for y in (.02, .5, 1.75): m.cyl(.058, .058, .08, 6, pos=(0, y, 0), tint=BRASS)
    m.lathe([(.07, 2.1), (.045, 2.2), (0, 2.34)], 5, tint='#e4ecff')
    m.prism([(.03, 1.99), (.15, 1.88), (.34, 1.84), (.29, 2.02), (.28, 2.16), (.34, 2.36), (.15, 2.28), (.03, 2.19)], .06, (0, 0, 0), tint='#c8d4f0', bevel=.018)
    m.tube([(.34, 1.84, 0), (.29, 2.02, 0), (.28, 2.16, 0), (.34, 2.36, 0)], .018, 4, 'paint', '#ffffff', caps=False)
    m.prism([(-.03, 2.04), (-.2, 2.1), (-.03, 2.18)], .05, (0, 0, 0), tint='#b8c4e0', bevel=.01)
    m.tube([(0, 1.92, 0), (-.08, 1.72, .04), (-.06, 1.52, .02)], [.035, .045, .008], 5, 'paint', '#c02838')
    m.ball(.075, 7, pos=(0, 0, 0), tint=BRASS)
def corridor_wall(m, a=(2.9, 1.0), b=(2.9, -13.6), h=3.2, windows=0):
    """A one-sided stone screen along the corridor, so it feels walled in on both sides (unseen from behind)."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d /= L
    with m.at((a[0], 0, a[1]), (0, math.atan2(-d[1], d[0]), 0)):
        panel(m, 0, L, 0, h, 0, 'flag', '#8a92b4', int(L / .8), int(h / .5), 2.2)
        box(m, (L, .3, .1), (L / 2, .15, .05), 'flag', '#6a7090', .03); box(m, (L, .14, .14), (L / 2, h, .03), 'flag', '#b0b6d0', .03)
        for i in range(int(L / 3.1) + 1):
            x = min(L - .2, .3 + i * 3.1); box(m, (.34, h, .12), (x, h / 2, .06), 'flag', '#a0a6c4', .04, tile=1.0)
            if i < int(L / 3.1):
                with m.at((x + 1.55, 0, 0)): banner(m, h - .3, .7, 1.7, ['#8a1f2c', '#1f3a7a', '#1f5a48'][i % 3]) if i % 2 == 0 else sconce(m, 1.9, 8)

# ---- h12: the feast ----------------------------------------------------------------------------------------------------
def roast(m, mover=None):
    """A glazed turkey on a silver platter: fills the cylinder r .46, half height .2."""
    m.lathe([(0, -.2), (.34, -.19), (.46, -.13), (.47, -.11), (.4, -.12), (0, -.12)], 18, tint='#e4e8f4')
    for i in range(14):
        a = i / 14 * TAU; m.blob(.07, 0, .5, 3, (1, .6, 1), (math.sin(a) * .34, -.09, math.cos(a) * .34), tint=['#3a7a34', '#5a9a3a', '#c02a30', '#e88a20'][i % 4] , seed=i)
    m.blob(.28, 2, .06, 2, (1.2, .78, .95), (0, .03, 0), tint='#a8581e', tint2='#e89838', seed=3)
    for q in (-1, 1):
        m.tube([(-.14, .0, q * .17), (.06, .08, q * .27), (.23, .17, q * .24)], [.11, .09, .04], 7, 'paint', '#b86420')
        m.tube([(.23, .17, q * .24), (.32, .23, q * .23)], .022, 5, 'paint', '#f4ecd8'); m.ball(.042, 6, pos=(.33, .24, q * .23), tint='#fbf6e8')
    m.ball(.08, 8, (1, 1, 1), (-.33, .02, 0), tint='#c87028')
def candelabra(m, mover=None):
    """A silver five-light candelabrum: fills the cylinder r .17, half height .5."""
    S = '#d8dcec'
    m.lathe([(0, -.5), (.17, -.49), (.16, -.45), (.06, -.4), (.04, -.1), (.075, -.03), (.035, .05), (.032, .26), (0, .26)], 10, tint=S)
    for i in range(5):
        if i == 4: x, z, y = 0, 0, .34
        else: a = i * math.pi / 2 + .4; x, z, y = math.cos(a) * .15, math.sin(a) * .15, .24; m.tube([(0, .0, 0), (x * .8, .03, z * .8), (x, y - .05, z)], .018, 4, 'paint', S)
        m.lathe([(.012, 0), (.05, .03), (0, .035)], 6, (x, y - .06, z), tint=S); m.cyl(.026, .024, .2, 5, pos=(x, y - .03, z), tint='#f4ecd0')
        m.lathe([(0, 0), (.026, .04), (0, .12)], 5, (x, y + .17, z), mat='glow', tint=(3.4, 1.8, .5))
    m.halo((0, .5, 0), '#ff9c3a', 1.2, .3)
def cloche(m, mover=None):
    """A great silver dish cover that lifts: fills the cylinder r .52 from y 0 to .6."""
    m.lathe([(.52, 0), (.52, .05), (.49, .07), (.48, .2), (.42, .36), (.31, .47), (.17, .54), (0, .56)], 20, tint='#cfd6e8')
    for y, r in ((.05, .525), (.2, .485)): ring(m, (0, y, 0), r, .014, 24, '#f4f6ff')
    m.lathe([(.05, .55), (.03, .58), (.07, .63), (.06, .67), (0, .69)], 10, tint='#f0c860')
    for i in range(3):                                           # painted gleams
        m.tube([(math.sin(a) * r, y, math.cos(a) * r) for a, r, y in ((-.5 + i * .06, .497, .1), (-.45 + i * .06, .43, .35), (-.4 + i * .06, .25, .505))], [.006, .02 - i * .006, .004], 4, 'paint', '#ffffff', caps=False)
def cake(m, mover=None):
    """A three-tier cake dripping with icing: fills the cylinder r .36, half height .3."""
    m.lathe([(0, -.3), (.2, -.29), (.06, -.26), (.08, -.22), (.36, -.2), (.36, -.18), (0, -.18)], 16, tint='#e4e8f4')
    y = -.18
    for k, (r, h, c) in enumerate(((.31, .18, '#f4d8e0'), (.23, .15, '#c8a8e8'), (.15, .13, '#fbf4e4'))):
        m.lathe([(r, 0), (r, h), (r - .02, h + .02), (0, h + .02)], 16, (0, y, 0), tint=c)
        ring(m, (0, y + h, 0), r, .022, 16, '#fffaf0'); ring(m, (0, y + .02, 0), r, .018, 16, '#8a2a4a')
        for i in range(int(r * 40)):
            a = i / int(r * 40) * TAU + k; m.tube([(math.sin(a) * (r + .012), y + h, math.cos(a) * (r + .012)), (math.sin(a) * (r + .012), y + h - .05 - .04 * (i % 3 == 0), math.cos(a) * (r + .012))], [.022, .012], 4, 'paint', '#fffaf0')
        y += h + .02
    for i in range(3):
        a = i / 3 * TAU; m.cyl(.012, .012, .09, 4, pos=(math.sin(a) * .08, y, math.cos(a) * .08), tint='#7ab0ff'); m.lathe([(0, 0), (.018, .025), (0, .07)], 4, (math.sin(a) * .08, y + .09, math.cos(a) * .08), mat='glow', tint=(3.4, 1.8, .5))
    m.ball(.04, 7, pos=(0, y + .03, 0), tint='#c01830'); m.halo((0, y + .15, 0), '#ff9c3a', .8, .3)
def diningchair(m, mover=None, tint='#8a2038'):
    """A chair as an obstacle: fills the box half .34 x .55 x .34."""
    with m.at((0, -.55, 0)):
        wood = '#8a4a2a'
        for qx in (-1, 1):
            box(m, (.1, .55, .1), (qx * .28, .275, .28), tint=wood, bevel=.02); box(m, (.1, 1.1, .1), (qx * .28, .55, -.28), tint=wood, bevel=.02)
            m.ball(.065, 6, pos=(qx * .28, 1.12, -.28), tint=BRASS)
            box(m, (.05, .05, .48), (qx * .28, .2, 0), tint=wood, bevel=0)
        box(m, (.68, .1, .68), (0, .55, 0), tint=wood, bevel=.03); box(m, (.56, .1, .56), (0, .63, .02), tint=tint, bevel=.045)
        box(m, (.46, .34, .08), (0, .9, -.28), tint=tint, bevel=.035); box(m, (.6, .09, .1), (0, 1.07, -.28), tint=wood, bevel=.03)
def place_settings(m, x=1.08, z0=-.4, z1=-12.0, y=1.0, n=8):
    """Flat things only (the table is the lane): plates, knives, forks, and glass rings along both sides, and a runner."""
    Y = y - FL
    def quad(cx, cz, w, d, c, h=.008, ry=0):
        ca, sa = math.cos(ry), math.sin(ry); m.add([(cx + a * ca * w / 2 + b * sa * d / 2, Y + h, cz - a * sa * w / 2 + b * ca * d / 2) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [(0, 1, 0)] * 4, [[0, 1, 2, 3]], 'paint', c)
    def round_(cx, cz, r, c, h, n_=12): m.add([(cx + math.sin(i / n_ * TAU) * r, Y + h, cz + math.cos(i / n_ * TAU) * r) for i in range(n_)], [(0, 1, 0)] * n_, [[0, i, i + 1] for i in range(1, n_ - 1)], 'paint', c)
    for i in range(n):
        z = z0 + (z1 - z0) * i / (n - 1)
        for q in (-1, 1):
            round_(q * x, z, .25, '#d8b060', .007); round_(q * x, z, .225, '#f8f6f0', .01); round_(q * x, z, .15, '#8a2038' if i % 2 else '#1f5a48', .012); round_(q * x, z, .125, '#f8f6f0', .014)
            quad(q * x, z - .34, .03, .28, '#c8ccd8', .009, .1 * q); quad(q * x, z + .34, .035, .28, '#c8ccd8', .009, -.1 * q)
            round_(q * (x - .3), z - .28, .07, '#a82838', .012, 8); round_(q * (x - .3), z - .28, .04, '#e8c0c8', .014, 8)

# ---- h13: the library ----------------------------------------------------------------------------------------------------
def stacks(m, a=(0, 0), b=(0, -4), h=3.2, seed=1, y=0.0):
    """A run of bookshelves from a to b (x, z), facing one way only: walking a->b, the books are on your right seen from above
    (a->b = +x gives books facing +z)."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d /= L
    with m.at((a[0] + d[0] * L / 2, y, a[1] + d[1] * L / 2), (0, math.atan2(-d[1], d[0]), 0)):
        bookshelf(m, L, h, seed); box(m, (L + .06, .16, .28), (0, round(h / .8) * .8 + .08, .1), 'wood', '#8a5436', .04)
def secret_arch(m, x=1.62, z0=-3.5, z1=-5.5, depth=2.4, seen=2.3):
    """The stone tunnel behind the sliding bookcase: walls, voussoirs, cobwebs and a torch."""
    y0 = -FL
    for z, face in ((z0, -1), (z1, 1)):
        sheet(m, lambda u, v: (x + u * depth, v * (y0 + seen), z + face * .02), 5, 7, 'flag', lambda u, v: mix('#7a8298', BLACK, .35 * math.sin(u * math.pi) + .2 * v), face=(0, 0, face), tile=1.4)
    for xx, q in ((x - .02, -1), (x + depth + .02, 1)):
        for i in range(9):                                            # the arch over each mouth
            a0, a1 = math.pi * i / 9, math.pi * (i + 1) / 9; zc, r = (z0 + z1) / 2, abs(z1 - z0) / 2
            pt = lambda a, rr: (xx, y0 + 1.95 + math.sin(a) * rr * .55, zc + math.cos(a) * rr)
            v = [pt(a0, r), pt(a1, r), pt(a1, r + .34), pt(a0, r + .34)]
            m.add(v, [(q, 0, 0)] * 4, [[0, 1, 2, 3]], 'flag', mix('#a8aec4', '#6a7088', (i % 2) * .8))
        for z in (z0 + .1, z1 - .1): box(m, (.24, y0 + 1.95, .26), (xx + q * .02, (y0 + 1.95) / 2, z), 'flag', '#9298b0', .05)
    for z, f in ((z0 - .08, False), (z1 + .08, True)):
        with m.at((x + .35, y0 + 1.9, z), (0, math.pi / 2, 0), (-1 if f else 1, 1, 1)): web(m, .75, 3)
    with m.at((x + depth / 2, 0, z1 + .03)): sconce(m, y0 + 1.3, 7, '#60c8ff')
def ladder(m, h=3.4, lean=.75):
    """A rolling library ladder leaning back against the shelves (-z)."""
    for q in (-.32, .32):
        m.tube([(q, .1, lean), (q, h, 0)], .045, 5, 'wood', '#a86c40'); m.ball(.08, 8, pos=(q, .08, lean), tint='#2a2430')
    for i in range(1, 11): t = i / 11; rod(m, (-.32, .1 + (h - .1) * t, lean * (1 - t)), (.32, .1 + (h - .1) * t, lean * (1 - t)), .028, 4, '#c08850', 'wood')
    rod(m, (-.9, h - .06, .02), (.9, h - .06, .02), .035, 6)
def floating_book(m, y=2.2, seed=1, color='#8a2a2c'):
    """An open book hovering, pages fanned, trailing sparks."""
    R = random.Random(seed)
    with m.at((0, y, 0), (R.uniform(.25, .6), R.uniform(-.7, .7), R.uniform(-.2, .2))):
        for q in (-1, 1):
            box(m, (.34, .035, .44), (q * .17, q * 0, 0), tint=color, bevel=.01, r=(0, 0, q * .3))
            for k in range(3): box(m, (.3 - k * .02, .008, .4), (q * (.16 - k * .012), .035 + k * .024, 0), tint='#fff0d0', bevel=0, r=(0, 0, q * (.32 + k * .09)))
    for i in range(6):
        m.ball(R.uniform(.018, .034), 4, pos=(R.uniform(-.45, .45), y + R.uniform(-.55, .4), R.uniform(-.3, .3)), mat='glow', tint=(3.0, 2.2, .7))
    m.halo((0, y + .08, 0), '#ffd060', .9, .25); m.light((0, y + .2, .1), '#ffc860', 5, .2)
def bookcase(m, mover=None):
    """The sliding bookcase with its one red book: fills the box half .98 x .95 x .16."""
    for sgn, ry in ((1, 0), (-1, math.pi)):
        with m.at((0, -.95, 0), (0, ry, 0)):
            _quad(m, -.84, .84, .14, 1.74, .11, 'books', 2.2, 3, 3, uoff=.3 * sgn)
            for y in (.1, .68, 1.24, 1.8): box(m, (1.84, .07, .04), (0, y, .14), 'wood', '#8a5434', .01)
    with m.at((0, -.95, 0)):
        for q in (-1, 1): box(m, (.12, 1.86, .32), (q * .92, .93, 0), 'wood', '#9a6440', .025)
        box(m, (1.96, .12, .32), (0, .06, 0), 'wood', '#7a4c30', .02); box(m, (1.96, .14, .32), (0, 1.83, 0), 'wood', '#b07848', .03)
        for q in (-1, 1):
            box(m, (.13, .46, .08), (.2, 1.5, q * .13), 'glow', (.75, .02, .015), .015)
            for y in (1.38, 1.63): box(m, (.135, .025, .085), (.2, y, q * .13), tint='#f0c860', bevel=0)
        m.halo((.2, 1.5, .24), '#ff4030', .7, .3)
def globe(m, mover=None):
    """A globe on a turned stand: fills the cylinder r .36, half height .5."""
    m.lathe([(.34, -.5), (.3, -.45), (.08, -.4), (.05, -.2), (.1, -.14), (.04, -.08), (0, -.08)], 12, mat='wood', tint='#8a5434')
    c, r = .17, .29
    m.ball(r, 16, pos=(0, c, 0), tint='#2a6a8a')
    R = random.Random(8)
    for i in range(12):
        d = np.array([R.gauss(0, 1) for _ in range(3)]); d /= np.linalg.norm(d)
        m.blob(R.uniform(.07, .12), 1, .5, 3, (1, 1, 1), tuple(np.array([0, c, 0]) + d * (r - .06)), tint='#c8a860', seed=i)
    a = np.linspace(-1.75, 1.75, 16)
    m.tube([(math.sin(t) * .34, c + math.cos(t) * .34, 0) for t in np.linspace(math.pi * .08, math.pi * 1.08, 16)], .022, 5, 'paint', BRASS)
    ring(m, (0, c, 0), .355, .02, 24, BRASS)
    m.tube([(0, -.1, 0), (0, c - .34, 0)], .04, 6, 'paint', BRASS)

# ---- h14: the gallery -------------------------------------------------------------------------------------------------
def lady(m, w=4.2, h=3.7, y=2.45):
    """The lady of the manor: a huge full portrait in a heavy gilt frame, eyes aglow."""
    with m.at((0, y, .08)):
        sheet(m, lambda u, v: ((u - .5) * w, (v - .5) * h, 0), 10, 10, 'paint', lambda u, v: mix(mix('#24405a', '#6a5a8a', v), BLACK, .75 * max(0, math.hypot((u - .5) * 1.2, v - .68) - .08)))
        m.lathe([(.5, 0), (.45, .006), (0, .008)], 24, (w * .24, h * .28, .004), (math.pi / 2, 0, 0), 'glow', (1.3, 1.35, 1.1))
        def flat(pts, c, z=.02, mat='paint'): m.add([(px, py, z) for px, py in pts], [(0, 0, 1)] * len(pts), [[0, i, i + 1] for i in range(1, len(pts) - 1)], mat, c)
        oval = lambda cx, cy, rx, ry, n=20: [(cx + rx * math.cos(i / n * TAU), cy + ry * math.sin(i / n * TAU)) for i in range(n)]
        b = -h / 2
        sheet(m, lambda u, v: ((u - .5) * (w * .78 - (w * .78 - .62) * v ** .55), b + v * 1.85, .03 + .02 * math.sin(u * TAU * 7) * (1 - v)), 28, 6, 'paint',
              lambda u, v: mix('#a81838', '#3a0818', .6 * (.5 - .5 * math.sin(u * TAU * 7 + .6))))
        flat([(-.31, b + 1.8), (.31, b + 1.8), (.46, .55), (.3, .68), (-.3, .68), (-.46, .55)], '#8a1230', .06)
        flat([(-.11, .62), (.11, .62), (.09, .9), (-.09, .9)], '#e4cfc0', .065)
        flat([(-.22, .68), (.22, .68), (0, .34)], '#e4cfc0', .07)
        for q in (-1, 1):
            m.tube([(q * .42, .55, .08), (q * .56, -.02, .09), (q * .1, b + 1.62, .12)], [.13, .09, .055], 8, 'paint', '#8a1230')
            flat(oval(q * .07, b + 1.58, .085, .06, 10), '#e4cfc0', .16)
        flat(oval(0, 1.12, .46, .52), '#140e1a', .075)
        flat(oval(0, 1.02, .29, .38), '#e8d6c8', .09)
        flat([(-.3, 1.18), (-.16, 1.43), (.14, 1.45), (.31, 1.2), (.06, 1.3)], '#140e1a', .1)
        m.ball(.2, 10, (1.2, 1, .3), (0, 1.62, .06), tint='#140e1a')
        for q in (-1, 1):
            flat(oval(q * .115, 1.08, .07, .042, 10), '#1a0c14', .11); flat(oval(q * .115, 1.08, .036, .032, 8), (3.0, 2.4, .5), .115, 'glow')
            flat([(q * .04, 1.17), (q * .2, 1.21), (q * .2, 1.19), (q * .04, 1.15)], '#1a0c14', .11)
            m.ball(.04, 6, pos=(q * .31, .9, .12), tint='#e8f0ff')
        flat([(-.09, .84), (-.03, .87), (0, .855), (.03, .87), (.09, .84), (0, .8)], '#a01830', .11)
        flat([(-.012, 1.03), (.012, 1.03), (.03, .93), (-.006, .93)], '#d4bcb0', .11)
        ring(m, (0, 0, 0), .001, .001)
        m.tube([(math.sin(t) * .2, .68 - math.cos(t) * .2, .12) for t in np.linspace(-1.25, 1.25, 12)], .022, 5, 'paint', '#f0c860')
        m.ball(.06, 8, pos=(0, .47, .13), mat='glow', tint=(.5, 2.6, 1.6))
        t = .24
        for d_, tt, z in ((0, t, .05), (t * .52, .07, .14), (-t * .42, .06, .12)):
            W_, H_ = w + 2 * d_, h + 2 * d_
            for sx, sy, bw, bh in ((0, .5, W_ + tt, tt), (0, -.5, W_ + tt, tt), (-.5, 0, tt, H_ - tt), (.5, 0, tt, H_ - tt)):
                box(m, (bw, bh, .13 if tt == t else .1), (sx * W_, sy * H_, z), tint=BRASS if tt == t else '#f0cc78', bevel=tt * .25)
        for qx in (-1, 0, 1):
            for qy in (-1, 1):
                p = (qx * w / 2, qy * h / 2, .16); m.ball(.17, 10, (1, 1, .55), p, tint='#f0cc78')
                for i in range(6): a = i / 6 * TAU; m.ball(.075, 6, (1, 1, .5), (p[0] + math.cos(a) * .2, p[1] + math.sin(a) * .2, .13), tint=BRASS)
    for q in (-1, 1): m.light((q * w * .36, y + h / 2 + .2, 1.1), '#ffd090', 20, .3)
    m.light((0, .9, 1.4), '#ffb870', 12, .3)

def beam_light(m, color='#ff5060', power=12, y=2.4):
    """No model: just a pool of coloured light (stained glass falling across a floor)."""
    m.light((0, y, 0), color, power, .5)

# ---- h15: the bathroom -----------------------------------------------------------------------------------------------
ENAMEL, CHROME = '#f4f6f8', '#dfe8f4'
def duck(m, mover=None, seed=0):
    """A chubby rubber duck facing +z: fills the cylinder r .29, half height .3. seed: 0 witch hat, 1 bat wings, 2 zombie, 3 sailor."""
    body, dark = ('#8fd040', '#5a9428') if seed % 4 == 2 else ('#ffd21c', '#e8a808')
    m.lathe([(0, -.3), (.2, -.29), (.285, -.2), (.29, -.12), (.25, -.03), (.14, .03), (0, .04)], 14, tint=body)
    m.tube([(0, -.1, -.2), (0, -.02, -.3), (0, .09, -.33)], [.11, .07, .012], 6, 'paint', body)
    m.ball(.165, 12, (1, .95, 1), (0, .13, .08), tint=body)
    m.tube([(0, .1, .21), (0, .085, .31), (0, .095, .35)], [.075, .06, .012], 8, 'paint', '#ff7a18', flat=.5)
    for q in (-1, 1):
        big = 1.6 if seed % 4 == 2 and q > 0 else 1
        m.ball(.038 * big, 7, pos=(q * .075, .18, .215), tint='#ffffff'); m.ball(.022 * big, 6, pos=(q * .078, .18, .24 + .012 * (big > 1)), tint='#101018')
        if seed % 4 != 1: m.ball(.11, 8, (.4, .6, 1.25), (q * .265, -.1, -.03), tint=dark)
    if seed % 4 == 0:                                                  # witch hat
        with m.at((0, .25, .06), (-.18, 0, .12)):
            m.lathe([(.2, 0), (.2, .02), (.1, .03)], 12, tint='#2a1640'); m.lathe([(.12, .02), (.07, .13), (.03, .21), (0, .27)], 10, tint='#2a1640')
            m.lathe([(.122, .03), (.108, .07)], 10, tint='#ff7a18')
    elif seed % 4 == 1:                                                # bat wings
        for q in (-1, 1):
            P = [(.22, -.1), (.3, .12), (.5, .2), (.45, .05), (.4, .09), (.38, -.04), (.32, .0), (.3, -.12)]
            for z, nz in ((-.05, 1), (-.052, -1)):
                m.add([(q * x, y, z - (x - .22) * .5) for x, y in P], [(0, 0, nz)] * len(P), [[0, i, i + 1] for i in range(1, len(P) - 1)], 'paint', '#40205a')
            m.tube([(q * x, y, -.05 - (x - .22) * .5) for x, y in P[:3]], .014, 3, 'paint', '#1a0c28')
    elif seed % 4 == 2:                                                # zombie: stitches and a bolt
        rod(m, (-.02, .29, .1), (.08, .26, .12), .008, 3, '#1a2410')
        for k in range(3): rod(m, (.005 + k * .03, .31 - k * .011, .09), (.0 + k * .03, .26 - k * .011, .15), .006, 3, '#1a2410')
        for q in (-1, 1): rod(m, (q * .15, .08, .07), (q * .22, .08, .07), .022, 6, '#9098a8')
    else:                                                              # sailor cap
        with m.at((0, .26, .06), (-.12, 0, -.1)):
            m.lathe([(.11, 0), (.1, .06), (.13, .09), (0, .11)], 12, tint=ENAMEL); m.lathe([(.112, .01), (.108, .035)], 12, tint='#2a4ab8')
def _outline(ctx, off, step=.45):
    P = shapely.geometry.polygon.orient(ctx.play.buffer(off, 12)); r = np.array(P.exterior.coords)[:-1]
    r = np.array(shapely.geometry.LineString(np.vstack([r, r[:1]])).segmentize(step).coords); return r
def bathtub(m, ctx):
    """The hero of h15: the course walls become a claw-foot tub's rolled rim, with a white belly, brass feet and a chrome plughole."""
    y0 = floor_y(ctx)
    for x, z in ((-1.4, -11.2), (1.5, -8.6), (-2.6, -3.5), (2.7, -12)): m.emitter('smoke', (x, .15, z), n=6, spread=.5, c0='#f0fcff', c1='#c8e8f0', alpha=.085, life=6, rise=1.4)
    R = _outline(ctx, .14, .5); m.tube([(x, .3, z) for x, z in R], .13, 8, 'paint', ENAMEL, caps=False)
    prof = [(.2, .28), (.4, .14), (.52, -.1), (.5, -.34), (.38, -.54), (.2, -.66), (.1, -.7)]
    rings = []
    for off, y in prof[::-1]:
        P = _outline(ctx, off, 9); line = shapely.geometry.LineString(P); n = 90
        start = line.project(shapely.Point(0, 60))                      # keep the rings in step with one another
        rings.append([(pt.x, y, pt.y) for pt in (line.interpolate((start + line.length * i / n) % line.length) for i in range(n + 1))])
    V = np.array(rings); du = np.gradient(V, axis=1); dv = np.gradient(V, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2))[..., None]
    c = V.reshape(-1, 3).mean(0); out = V - c; out[..., 1] = 0
    if (N * out).sum() < 0: N = -N
    S = V.shape[1]; f = [[i * S + j, i * S + j + 1, (i + 1) * S + j + 1, (i + 1) * S + j] for i in range(len(rings) - 1) for j in range(S - 1)]
    m.add(V.reshape(-1, 3), N.reshape(-1, 3), f, 'paint', np.array([mix('#8a98b0', ENAMEL, min(1, (y + .7) / .65)) for y in V[..., 1].ravel()]))
    m.tube([(x, -.06, z) for x, z in _outline(ctx, .55, .6)], .035, 4, 'paint', '#e8b850', caps=False)    # a gilt line round the belly
    x0, z0, x1, z1 = ctx.play.bounds
    for fx, fz, dx, dz in ((x0 + .5, z1 - .7, -.72, .7), (x1 - .5, z1 - .7, .72, .7), (x0 + .5, z0 + .7, -.72, -.7), (x1 - .5, z0 + .7, .72, -.7),
                           (x0, (z0 + z1) / 2, -1, 0), (x1, (z0 + z1) / 2, 1, 0)):
        with m.at((fx + dx * .66, y0, fz + dz * .66), (0, math.atan2(dx, dz), 0), 1.15):
            h = -y0 / 1.15
            m.tube([(0, h - .3, -.25), (0, h - .5, .16), (0, .32, .24), (0, .16, .2)], [.24, .22, .13, .11], 8, 'paint', '#e8b038')
            m.ball(.15, 10, (1.2, 1, 1), (0, h - .38, 0), tint='#f4c850')
            for q in (-1, 0, 1):
                m.tube([(q * .05, .2, .2), (q * .15, .16, .32), (q * .18, .05, .4)], [.075, .06, .025], 6, 'paint', '#e8b038')
            m.ball(.16, 10, pos=(0, .14, .28), tint='#c8d8f0')                     # the ball the claw grips
    hole = ctx.hole; cx, cz = hole['cup']; s = hole['surfaces'][0]
    for r, t, c in ((.245, .028, '#f8fbff'), (.33, .018, '#8a9ab8')):
        m.tube([(cx + math.sin(a) * r, _surf_y(s, cx + math.sin(a) * r, cz + math.cos(a) * r) + .008, cz + math.cos(a) * r) for a in np.linspace(0, TAU, 33)], t, 4, 'paint', c, caps=False)
def taps(m, h=2.6, spread=1.0):
    """A pair of huge old pillar taps standing from the floor, spouts reaching forward (+z)."""
    for q, dot in ((-1, '#e83a3a'), (1, '#3a7ae8')):
        x = q * spread
        m.lathe([(.3, 0), (.26, .12), (.14, .2), (.12, h - .35), (.2, h - .25), (.14, h), (0, h)], 12, (x, 0, 0), tint=BRASS)
        m.tube([(x, h - .25, .05), (x, h + .15, .4), (x, h + .05, .85), (x, h - .28, 1.0)], [.12, .11, .1, .11], 10, 'paint', BRASS)
        m.cyl(.14, .14, .1, 10, pos=(x, h - .34, 1.0), tint='#f4c860')
        rod(m, (x, h, 0), (x, h + .35, 0), .06, 8)
        for a in (0, math.pi / 2):
            rod(m, (x - math.cos(a) * .3, h + .38, -math.sin(a) * .3), (x + math.cos(a) * .3, h + .38, math.sin(a) * .3), .045, 6)
            for e in (-1, 1): m.ball(.08, 8, pos=(x + e * math.cos(a) * .32, h + .38, e * math.sin(a) * .32), tint=ENAMEL)
        m.ball(.09, 10, (1, .6, 1), (x, h + .44, 0), tint=ENAMEL); m.ball(.045, 8, pos=(x, h + .5, 0), tint=dot)
    m.light((0, h + .8, 1.0), '#e8f4ff', 14, .3)
def shower(m, h=4.4, reach=1.5):
    """A riser pipe with a great round dripping rose."""
    m.tube([(0, 0, 0), (0, h - .4, 0), (0, h, .25), (0, h, reach - .2), (0, h - .25, reach)], .07, 8, 'paint', BRASS)
    for y in (.6, 2.2): m.cyl(.11, .11, .12, 8, pos=(0, y, 0), tint='#f4c860')
    y = h - .4
    m.lathe([(.55, y - .08), (.57, y), (.4, y + .08), (.14, y + .2), (.08, y + .32)], 18, (0, 0, reach), tint=BRASS)
    m.lathe([(0, y - .09), (.55, y - .08)], 18, (0, 0, reach), tint='#8a9ab0')
    R = random.Random(3)
    for i in range(22):
        a, r = R.uniform(0, TAU), R.uniform(0, .5); yy = y - R.uniform(.15, 1.9)
        m.lathe([(0, -.05), (.028, -.02), (.018, .02), (0, .08)], 5, (math.cos(a) * r, yy, reach + math.sin(a) * r), mat='glow', tint=(.55, .9, 1.25))
    m.emitter('spray', (0, y - .15, reach), n=18, spread=.45, rise=-1.6, grow=.4, size=.07, life=1.4, drift=.02, alpha=.6)
def shower_curtain(m, a=(0, 0), b=(0, -3), y=3.9, bottom=.55, tint='#f0f8ff', face=(1, 0, 0)):
    """A curtain on rings from a brass rail a->b (x, z at lane level), gathered towards a; one-sided, seen from `face`."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; f_ = np.array([face[0], face[2]], float)
    def P(u, v):
        k = u * (.72 + .28 * v); p = a + d * k + f_ * (.14 * math.sin(u * 9 * TAU / 1.6) * (1 - .4 * v))
        return (p[0], bottom + (y - .12 - bottom) * v, p[1])
    sheet(m, P, 34, 8, 'paint', lambda u, v: mix(mix(tint, '#5ac8b0', 1 if (v < .2 and v > .12) else 0), '#4a6a8a', .45 * (.5 - .5 * math.sin(u * 9 * TAU / 1.6 + .5))), face=face)
    e = b + d * .35
    m.tube([(a[0], y, a[1]), (e[0], y, e[1])], .045, 6, 'paint', BRASS)
    for i in range(10): p = P(i / 9, 1); ring(m, (p[0], y - .06, p[2]), .07, .014, 8, BRASS)
    for p in (a, e): rod(m, (p[0], y, p[1]), (p[0], y + 2.2, p[1]), .02, 4)
def porthole(m, y=3.0, r=1.0, light=16, frame=BRASS):
    """A round window with the full moon in it."""
    n = 28; circ = [(math.sin(i / n * TAU) * r, y + math.cos(i / n * TAU) * r) for i in range(n)]
    m.add([(0, y, .04)] + [(x, yy, .04) for x, yy in circ], [(0, 0, 1)] * (n + 1), [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], 'glow', np.array([col('#3a5ab0')] + [col('#101848')] * n))
    mx, my, mr = r * .2, y + r * .2, r * .46
    m.add([(mx + math.sin(i / n * TAU) * mr, my + math.cos(i / n * TAU) * mr, .06) for i in range(n)], [(0, 0, 1)] * n, [[0, i, i + 1] for i in range(1, n - 1)], 'glow', (1.7, 1.75, 1.6))
    for dx, dy, rr in ((-.12, .08, .1), (.14, -.14, .07), (.04, .2, .05)):
        m.add([(mx + dx * r + math.sin(i / 8 * TAU) * rr * r, my + dy * r + math.cos(i / 8 * TAU) * rr * r, .065) for i in range(8)], [(0, 0, 1)] * 8, [[0, i, i + 1] for i in range(1, 7)], 'glow', (1.1, 1.15, 1.2))
    m.tube([(x, yy, .1) for x, yy in circ + circ[:1]], .1, 6, 'paint', frame, caps=False)
    for a, b in (((0, -r), (0, r)), ((-r, 0), (r, 0))): rod(m, (a[0], y + a[1], .09), (b[0], y + b[1], .09), .028, 4, mix(frame, BLACK, .4))
    if light: m.light((0, y, .8), '#8ab0ff', light, .5); m.halo((0, y, .2), '#8aa8ff', r * 2.6, .02)
def mirror_cabinet(m, y=2.4, w=1.7, h=1.9):
    """A white cabinet whose misted mirror has a ghostly face drawn in the steam."""
    box(m, (w + .3, h + .3, .2), (0, y, .1), tint=ENAMEL, bevel=.05); box(m, (w + .46, .14, .34), (0, y + h / 2 + .2, .17), tint=ENAMEL, bevel=.05)
    box(m, (w + .46, .1, .42), (0, y - h / 2 - .18, .21), tint=ENAMEL, bevel=.03)
    def shade(u, v):
        x, yy = (u - .5) * 2, (v - .5) * 2; k = (x * .7 + yy * .7)
        c = np.array(col('#9fc4d0')) * (1 + .25 * (abs(k - .55) < .14) + .15 * (abs(k + .2) < .07))
        eye = any(((x - q * .24) / .14) ** 2 + ((yy - .18) / .15) ** 2 < 1 for q in (-1, 1))
        mouth = (x / .17) ** 2 + ((yy + .34) / (.2 + .04 * math.sin(x * 30))) ** 2 < 1
        rim = abs(math.hypot(x / .66, (yy + .02) / .8) - 1) < .08
        return tuple(np.array(col('#16324a')) if eye or mouth else (np.array(col('#f4ffff')) if rim else c))
    sheet(m, lambda u, v: ((u - .5) * w, y + (v - .5) * h, .215), 30, 34, 'glow', shade)
    m.halo((0, y, .4), '#a8e8ff', 1.8, .12); m.light((0, y + h / 2 + .5, .7), '#f0f8ff', 14, .3)
    for q in (-1, 1): m.ball(.13, 10, pos=(q * (w / 2 + .05), y + h / 2 + .45, .2), mat='glow', tint=(1.8, 1.75, 1.6)); m.halo((q * (w / 2 + .05), y + h / 2 + .45, .25), '#fff4d8', .8, .05)
def towel_rail(m, y=2.0, w=1.8, colors=('#ff7aa0', '#40c8b0', '#f8f4e8'), seed=1):
    """A brass rail with folded towels hanging over it."""
    rod(m, (-w / 2, y, .2), (w / 2, y, .2), .035, 6)
    for q in (-1, 1): rod(m, (q * w / 2, y, 0), (q * w / 2, y, .22), .03, 6); m.ball(.06, 7, pos=(q * w / 2, y, .22), tint=BRASS)
    n = len(colors); tw = w / n - .08
    for i, c in enumerate(colors):
        x = -w / 2 + (i + .5) * w / n; L = 1.05 - .2 * ((i + seed) % 2)
        cloth(m, x - tw / 2, x + tw / 2, y - L, y + .03, .26, c, 2, .025)
        box(m, (tw, .08, .14), (x, y + .03, .21), tint=c, bevel=.035); box(m, (tw, .07, .02), (x, y - L + .18, .29), tint='#ffffff', bevel=0)
def bottle(m, color='#b050e8', h=.6, r=.16, shape=0, glow=True):
    """A potion-like bottle with a cork, faintly lit from inside."""
    prof = [[(0, 0), (r, 0), (r * 1.05, h * .4), (r * .4, h * .65), (r * .35, h * .85), (0, h * .85)],
            [(0, 0), (r * .7, 0), (r * 1.25, h * .25), (r * .9, h * .48), (r * .3, h * .6), (r * .3, h * .85), (0, h * .85)],
            [(0, 0), (r * .8, 0), (r * .8, h * .65), (r * .35, h * .76), (r * .35, h * .85), (0, h * .85)]][shape % 3]
    m.lathe(prof, 8, mat='glow' if glow else 'paint', tint=[c * (1.0 if glow else 1) for c in col(color)])
    m.cyl(r * .42, r * .36, h * .15, 6, pos=(0, h * .92, 0), tint='#b8844a'); ring(m, (0, h * .84, 0), r * .4, .018, 8, '#e8c060')
    if shape % 3 != 2: ring(m, (0, h * .28, 0), r * 1.18 if shape % 3 else r * 1.06, .016, 10, '#f4ecd0')
def bottle_shelf(m, y=1.7, w=2.0, seed=1):
    """A white shelf of bottles and soap."""
    R = random.Random(seed)
    box(m, (w, .08, .36), (0, y, .18), tint=ENAMEL, bevel=.02)
    for q in (-1, 1): m.tube([(q * w * .4, y - .35, 0), (q * w * .4, y - .06, .28)], .025, 4, 'paint', BRASS)
    x = -w / 2 + .2; i = 0
    while x < w / 2 - .15:
        with m.at((x, y + .04, .2)): bottle(m, ['#b050e8', '#40e080', '#ff8a30', '#40b8ff', '#ff508a'][(i + seed) % 5], R.uniform(.4, .7), R.uniform(.1, .15), i + seed, glow=i % 2 == 0)
        x += R.uniform(.32, .42); i += 1
    m.light((0, y + .5, .6), '#c8a0ff', 4, .2)
def stool(m, what='towels', h=.9):
    """A little white stool with a pile of towels, or soaps, or a bottle."""
    for q in (-1, 1):
        for p in (-1, 1): m.tube([(q * .3, 0, p * .3), (q * .22, h, p * .22)], [.05, .04], 6, 'paint', ENAMEL)
    box(m, (.7, .09, .7), (0, h, 0), tint=ENAMEL, bevel=.03); box(m, (.5, .05, .5), (0, h * .35, 0), tint=ENAMEL, bevel=.01)
    if what == 'towels':
        for i, c in enumerate(('#40c8b0', '#f8f4e8', '#ff7aa0')): box(m, (.52 - i * .05, .14, .42), (0, h + .12 + i * .14, 0), tint=c, bevel=.06, r=(0, i * .25 - .2, 0))
    elif what == 'soap':
        box(m, (.34, .14, .22), (-.1, h + .11, .04), tint='#ff98b8', bevel=.065, r=(0, .4, 0)); box(m, (.3, .12, .2), (.14, h + .1, -.12), tint='#98f0c8', bevel=.055, r=(0, -.5, 0))
        for i in range(7): m.ball(.035 + .02 * (i % 3), 7, pos=(-.2 + .08 * i, h + .21 + .04 * (i % 2), .06 * (i % 3) - .08), tint='#f4fcff')
    else:
        with m.at((-.1, h + .05, 0)): bottle(m, '#40e080', .8, .18, 1)
        with m.at((.18, h + .05, .1)): bottle(m, '#ff508a', .5, .11, 0)

# ---- h16: the bedroom ------------------------------------------------------------------------------------------------
def _haunt(m, hx, hy, hz, n=6, seed=1):
    """The ghostly green underside of floating furniture: a lit rim, hanging wisps (under the floor while it rests), glow and particles."""
    R = random.Random(seed); G = (.35, 2.6, 1.0)
    for a, b in (((-hx, -hz), (hx, -hz)), ((hx, -hz), (hx, hz)), ((hx, hz), (-hx, hz)), ((-hx, hz), (-hx, -hz))):
        box(m, (abs(b[0] - a[0]) + .05 if a[1] == b[1] else .05, .05, abs(b[1] - a[1]) + .05 if a[0] == b[0] else .05), ((a[0] + b[0]) / 2, -hy + .035, (a[1] + b[1]) / 2), 'glow', (.2, 1.5, .6), .01)
    m.add([(-hx, -hy + .005, -hz), (hx, -hy + .005, -hz), (hx, -hy + .005, hz), (-hx, -hy + .005, hz)], [(0, -1, 0)] * 4, [[0, 1, 2, 3]], 'glow', (.5, 2.4, 1.1))
    for i in range(n * 2):
        x, z = R.uniform(-hx, hx) * .9, hz * (1 if i % 2 else -1) * R.uniform(.55, .95); L = R.uniform(.25, .55)
        m.tube([(x, -hy, z), (x + R.uniform(-.1, .1), -hy - L * .5, z), (x + R.uniform(-.15, .15), -hy - L, z)], [.06, .035, .003], 4, 'glow', G, caps=False)
    m.halo((0, -hy - .12, 0), '#40ff90', hx * 2.6, .2)
    m.emitter('wisps', (0, -hy - .25, 0), n=7, spread=hx * .7, c0='#7affb0', c1='#20c878', size=.4, alpha=.22, life=3, rise=-.25)
def armchair(m, mover=None, tint='#c8881c'):
    """A haunted wing armchair: fills the box half .62 x .55 x .55."""
    dk = mix(tint, BLACK, .35)
    box(m, (1.16, .3, 1.04), (0, -.3, 0), tint=dk, bevel=.08); box(m, (.82, .2, .8), (0, -.07, .1), tint=tint, bevel=.09)
    box(m, (1.1, .86, .28), (0, .12, -.4), tint=tint, bevel=.12)
    for q in (-1, 1):
        box(m, (.26, .42, .94), (q * .47, -.1, .04), tint=tint, bevel=.09)
        m.tube([(q * .48, .15, -.4), (q * .48, .15, .5)], .14, 10, 'paint', mix(tint, '#ffe0a0', .15))
        m.ball(.08, 8, pos=(q * .48, .15, .51), tint=BRASS)
        box(m, (.18, .5, .3), (q * .5, .28, -.33), tint=tint, bevel=.08, r=(0, q * .3, 0))
        for p in (-1, 1): m.lathe([(.04, -.55), (.09, -.5), (.07, -.43)], 8, (q * .48, 0, p * .42), tint='#4a2a1a')
    for i in range(3):
        for j in range(2): m.ball(.035, 6, pos=((i - 1) * .24 + (j % 2) * .06, .16 + j * .22, -.245), tint=BRASS)
    box(m, (.34, .3, .12), (.05, .14, -.2), tint='#7a2a8a', bevel=.06, r=(-.15, 0, .2))
    _haunt(m, .6, .55, .53, 5, 2)
def wardrobe(m, mover=None):
    """A tall wardrobe, one door ajar with eyes inside: fills the box half .75 x .95 x .4."""
    W_, D = '#7a3c24', '#9a5432'
    box(m, (1.5, .12, .8), (0, .88, 0), tint=D, bevel=.04); box(m, (1.5, .14, .8), (0, -.87, 0), tint=D, bevel=.04)
    for q in (-1, 1): box(m, (.09, 1.66, .72), (q * .69, 0, -.02), tint=W_, bevel=.02)
    box(m, (1.3, 1.66, .06), (0, 0, -.34), tint=W_, bevel=0); box(m, (1.3, 1.64, .02), (0, 0, .2), tint='#060409', bevel=0)
    for q, ang in ((-1, 0), (1, .7)):
        with m.at((q * .66, 0, .34), (0, q * ang, 0)):
            x = -q * .32
            box(m, (.63, 1.6, .06), (x, 0, 0), tint=W_, bevel=.02)
            for y, hh in ((.36, .72), (-.46, .6)): box(m, (.44, hh, .03), (x, y, .035), tint=D, bevel=.02); box(m, (.32, hh - .12, .03), (x, y, .05), tint=W_, bevel=.015)
            m.ball(.045, 8, pos=(-q * .57, 0, .07), tint='#f0c860')
    for x, y, s in ((.22, .34, 1.3), (.3, -.2, .9)):
        for q in (-1, 1): m.ball(.045 * s, 7, (1.2, .75, .5), (x + q * .075 * s, y, .225), mat='glow', tint=(3.4, 2.4, .2))
    m.prism([(-.7, .93), (-.3, 1.08), (0, 1.14), (.3, 1.08), (.7, .93)], .1, (0, 0, .28), tint=D, bevel=.02)
    m.ball(.09, 9, pos=(0, 1.16, .28), tint=BRASS)
    _haunt(m, .73, .95, .39, 6, 3)
def piano(m, mover=None):
    """An upright piano with keys and candles: fills the box half 1.05 x .6 x .45."""
    B, B2 = '#2a2030', '#48384c'
    box(m, (2.0, 1.16, .5), (0, .0, -.19), tint=B, bevel=.05); box(m, (2.1, .09, .62), (0, .57, -.15), tint=B2, bevel=.03)
    for q in (-1, 1): box(m, (.13, .7, .86), (q * .98, -.25, .0), tint=B2, bevel=.04); box(m, (.13, .12, .38), (q * .98, .14, .24), tint=B2, bevel=.04)
    box(m, (1.86, .1, .36), (0, -.02, .24), tint=B2, bevel=.02)
    box(m, (1.8, .05, .26), (0, .055, .29), tint='#fff8e8', bevel=.008)
    for i in range(24):
        x = -.88 + i * .075
        if i % 7 not in (2, 6): box(m, (.042, .045, .16), (x + .037, .09, .245), tint='#0c0a10', bevel=.006)
        box(m, (.006, .006, .26), (x, .082, .29), tint='#6a6470', bevel=0)
    box(m, (1.5, .36, .03), (0, .34, .07), tint=B2, bevel=.01)
    for q in (-1, 1):
        box(m, (.34, .26, .015), (q * .2, .34, .095), tint='#f4ecd0', bevel=0, r=(0, -q * .12, 0))
        for k in range(3): box(m, (.26, .012, .012), (q * .2, .42 - k * .07, .112), tint='#4a4048', bevel=0, r=(0, -q * .12, 0))
        x = q * .72
        m.lathe([(.1, .61), (.03, .66), (.025, .76), (.06, .79), (0, .8)], 8, (x, 0, -.1), tint=BRASS)
        m.cyl(.035, .033, .2, 7, pos=(x, .9, -.1), tint='#f4ecd0'); flame(m, (x, 1.04, -.1), 1.5, light=0, halo=.6)
    box(m, (1.7, .42, .03), (0, -.32, .075), tint=B2, bevel=.015)
    for q in (-1, 0, 1): box(m, (.09, .03, .14), (q * .13, -.5, .12), tint=BRASS, bevel=.01)
    _haunt(m, 1.02, .6, .43, 8, 4)
def bed(m, mover=None, tint='#c02448'):
    """A small four-poster: fills the box half 1.05 x .5 x .7; posts and canopy rise above."""
    W_ = '#8a4c2c'
    box(m, (2.06, .34, 1.36), (0, -.3, 0), tint=W_, bevel=.05); box(m, (1.96, .24, 1.28), (0, -.02, 0), tint='#f4ecdc', bevel=.08)
    box(m, (1.34, .14, 1.36), (.34, .1, 0), tint=tint, bevel=.06); box(m, (.2, .16, 1.37), (-.36, .11, 0), tint='#fff8ec', bevel=.06)
    for z in (-.3, .3): box(m, (.36, .18, .5), (-.73, .17, z), tint='#ffffff', bevel=.085, r=(0, z * .3, .18))
    for x in (.0, .35, .7): box(m, (.035, .012, 1.37), (x, .176, 0), tint='#f0c860', bevel=0)
    box(m, (.1, .72, 1.3), (-1.0, .1, 0), tint=W_, bevel=.04); box(m, (.09, .36, 1.3), (1.0, -.04, 0), tint=W_, bevel=.04)
    for qx in (-1, 1):
        for qz in (-1, 1):
            x, z = qx * 1.0, qz * .65
            m.lathe([(.07, -.5), (.07, -.1), (.045, -.02), (.06, .3), (.038, .4), (.038, .86), (.06, .9), (0, .92)], 8, (x, 0, z), tint=W_)
            m.ball(.07, 8, pos=(x, .98, z), tint=BRASS)
    for q in (-1, 1):
        rod(m, (-1.0, .86, q * .65), (1.0, .86, q * .65), .03, 6, W_); rod(m, (q * 1.0, .86, -.65), (q * 1.0, .86, .65), .03, 6, W_)
        for z, face in ((q * .66, 1), (q * .66, -1)):
            sheet(m, lambda u, v: (-1.0 + 2 * u, .86 - (.1 + .1 * abs(math.sin(u * 6 * math.pi))) * (1 - v), z), 24, 1, 'paint', '#7a1c8a', face=(0, 0, face))
    _haunt(m, 1.02, .5, .68, 8, 5)
def footboard(m, a=(0, 0), b=(2, 0), h=.8):
    """Trim for a low wall a->b: a brass rail, turned posts and knobs (the wall itself is the board)."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d /= L
    with m.at((a[0], 0, a[1]), (0, math.atan2(-d[1], d[0]), 0)):
        rod(m, (0, h + .1, 0), (L, h + .1, 0), .03, 6)
        n = max(2, int(L / .55))
        for i in range(n + 1):
            x = i * L / n; end = i in (0, n)
            rod(m, (x, h - .02, 0), (x, h + .1, 0), .022, 5)
            if end:
                m.lathe([(.13, 0), (.13, h + .05), (.16, h + .12), (.06, h + .18), (0, h + .18)], 8, (x, 0, 0), mat='wood', tint='#8a4c2c'); m.ball(.1, 9, pos=(x, h + .26, 0), tint=BRASS)
            elif i < n:
                for q in (-1, 1): box(m, (L / n - .16, h - .3, .02), (x + 0, h * .48, q * .105), 'wood', '#a86038', .01)
def lightning_window(m, w=3.0, top=5.0, seed=1):
    """A tall gothic window full of storm light, with a fork of lightning."""
    window(m, w, .7, top - 1.3, top, curtain=None, light=34, glow='#4a5ac8')
    R = random.Random(seed)
    def fork(x, y, n, dx):
        P = [(x, y, .065)]
        for i in range(n): x += dx + R.uniform(-.2, .2); y -= R.uniform(.25, .45); P.append((x, y, .065))
        m.tube(P, np.linspace(.035, .006, len(P)), 3, 'glow', (2.6, 2.9, 3.6), caps=False); return P
    P = fork(-w * .18, top - .7, 8, .05); fork(P[3][0], P[3][1], 4, .2); fork(w * .25, top - 1.2, 4, .08)
    m.halo((-w * .1, top - 1.9, .3), '#a8c0ff', 3.6, .9); m.light((0, 2.6, 2.0), '#8aa8ff', 46, .6)
def blowing_curtains(m, w=4.0, h=4.9, tint='#7a2050', blow=1.0, rail=True):
    """Heavy drapes either side of a window, billowing into the room and swaying."""
    for q in (-1, 1):
        def f(u, v, q=q):
            x = q * (w / 2 - u * (w * .24 + blow * .5 * (1 - v) ** 2))
            z = .2 + .1 * math.sin(u * 4 * TAU) * (1 - .4 * v) + blow * .9 * u * (1 - v) ** 1.6
            return (x, .15 + blow * .5 * u * (1 - v) ** 2 + (h - .15) * v, z)
        nu, nv = 20, 10
        sheet(m, f, nu, nv, 'paint', lambda u, v: mix(tint, BLACK, .5 * (.5 - .5 * math.sin(u * 4 * TAU + .6))),
              sway=[.35 * (1 - j / nv) ** 1.3 * (i / nu) for j in range(nv + 1) for i in range(nu + 1)])
        m.tube([f(i / nu, 0) for i in range(nu + 1)], .03, 3, 'paint', BRASS, caps=False, sway=.18)
    if rail:
        rod(m, (-w / 2 - .25, h + .05, .3), (w / 2 + .25, h + .05, .3), .05, 6)
        for q in (-1, 1): m.ball(.11, 8, pos=(q * (w / 2 + .3), h + .05, .3), tint=BRASS)
def slipper(m, y=2.2, seed=1, tint='#e8507a'):
    """A pair of slippers drifting high up, with a little green glow."""
    R = random.Random(seed)
    for q in (-1, 1):
        with m.at((q * .28, y + R.uniform(-.2, .2), R.uniform(-.2, .2)), (R.uniform(-.4, .4), R.uniform(-.8, .8), q * R.uniform(.1, .4))):
            box(m, (.24, .07, .52), (0, 0, 0), tint='#f4e8d0', bevel=.035)
            m.ball(.15, 10, (.85, .75, 1.1), (0, .06, .12), tint=tint); m.ball(.07, 8, pos=(0, .17, .1), tint='#fff8f0')
    m.halo((0, y - .2, 0), '#40ff90', .9, .25)
def teddy(m, y=2.2, tilt=.3, tint='#b8743c'):
    """A floating teddy bear."""
    with m.at((0, y, 0), (.15, .2, tilt)):
        m.ball(.26, 12, (1, 1.15, .9), tint=tint); m.ball(.16, 10, (1, 1.1, .5), (0, -.02, .17), tint='#e8c490'); m.ball(.21, 12, pos=(0, .4, 0), tint=tint)
        m.ball(.09, 9, (1, .8, .8), (0, .35, .18), tint='#e8c490'); m.ball(.03, 6, pos=(0, .38, .25), tint='#1a1010')
        for q in (-1, 1):
            m.ball(.085, 9, (1, 1, .6), (q * .16, .57, 0), tint=tint); m.ball(.026, 6, pos=(q * .08, .46, .18), tint='#1a1010')
            m.tube([(q * .2, .14, .02), (q * .42, .2, .08)], [.09, .085], 8, 'paint', tint)
            m.tube([(q * .13, -.22, .02), (q * .24, -.48, .12)], [.11, .1], 8, 'paint', tint)
        box(m, (.22, .08, .05), (0, .2, .2), tint='#d02848', bevel=.02)
    m.halo((0, y - .4, 0), '#40ff90', 1.0, .2)
def toy_block(m, y=2.0, s=.34, seed=1):
    """A floating letter block."""
    R = random.Random(seed); c = ['#e84a3a', '#3a8ae8', '#f0b020', '#40b868'][seed % 4]
    with m.at((0, y, 0), (R.uniform(-.6, .6), R.uniform(-1, 1), R.uniform(-.6, .6))):
        box(m, (s, s, s), (0, 0, 0), tint=c, bevel=s * .12)
        for ry in (0, math.pi / 2, math.pi, -math.pi / 2):
            with m.at((0, 0, 0), (0, ry, 0)):
                box(m, (s * .66, s * .66, .02), (0, 0, s / 2), tint='#fff4dc', bevel=0)
                for a, b in (((-.16, -.18), (0, .2)), ((0, .2), (.16, -.18)), ((-.08, -.03), (.08, -.03))): rod(m, (a[0] * s, a[1] * s, s / 2 + .025), (b[0] * s, b[1] * s, s / 2 + .025), s * .045, 3, c)
def spinning_top(m, y=2.0, tint='#8a3ae0'):
    with m.at((0, y, 0), (.3, 0, -.25)):
        m.lathe([(0, -.32), (.05, -.24), (.28, -.02), (.3, .06), (.2, .14), (.05, .17), (.04, .3), (.07, .33), (0, .35)], 14, tint=tint)
        for r, yy, c in ((.29, -.0, '#f0c040'), (.3, .065, '#40e0c0')): ring(m, (0, yy, 0), r, .022, 16, c)
    m.halo((0, y - .3, 0), '#40ff90', .7, .25)
def nightstand(m, light=10, book=True):
    """A bedside table with a drawer and a candle."""
    for q in (-1, 1):
        for p in (-1, 1): m.tube([(q * .3, 0, p * .25), (q * .26, .7, p * .22)], [.035, .05], 6, 'wood', '#8a4c2c')
    box(m, (.7, .26, .6), (0, .76, 0), 'wood', '#9a5a34', .03); box(m, (.8, .07, .68), (0, .92, 0), 'wood', '#b06c40', .02)
    m.ball(.04, 8, pos=(0, .76, .33), tint=BRASS)
    m.lathe([(.12, 0), (.14, .03), (.04, .05), (0, .05)], 10, (.15, .955, 0), tint=BRASS); m.cyl(.04, .037, .26, 8, pos=(.15, 1.13, 0), tint='#f4ecd0'); flame(m, (.15, 1.3, 0), 1.6, light=light, halo=.8)
    if book: box(m, (.3, .09, .24), (-.18, 1.0, .05), tint='#2a5a8a', r=(0, .4, 0))
def rug(m, w=2.4, d=1.6, tint='#1f6a70', trim='#f0c060', y=.012):
    """A round-cornered bedside rug."""
    for k, (s, c) in enumerate(((1, trim), (.88, tint), (.6, trim), (.52, mix(tint, BLACK, .3)))):
        P = [(math.cos(a) * w / 2 * s, y + k * .004, math.sin(a) * d / 2 * s) for a in np.linspace(0, -TAU, 24, endpoint=False)]
        m.add([(0, y + k * .004, 0)] + P, [(0, 1, 0)] * 25, [[0, 1 + i, 1 + (i + 1) % 24] for i in range(24)], 'paint', c)

# ---- h17: the hall of mirrors ------------------------------------------------------------------------------------------
GILT = '#f0c455'
def _silver(u, v, ghost=0, dim=1.0):
    """Colour of a painted looking glass: blue below, silver above, two diagonal shines and a faint figure."""
    c = np.array(mix('#24427a', '#b8d4f4', v)) * dim
    k = u * .8 + v * .55
    c = c + np.array((.55, .6, .65)) * dim * (max(0, 1 - abs(k - .42) / .09) * .6 + max(0, 1 - abs(k - .62) / .035) * .6 + max(0, 1 - abs(k - 1.0) / .05) * .35)
    if ghost:
        x, y = u - (.62 if ghost > 0 else .38), v
        head = math.hypot(x / .13, (y - .62) / .15); body = math.hypot(x / (.1 + .2 * max(0, .5 - y)), (y - .26) / .32)
        a = max(0, min(1, (1.15 - min(head, body)) * 2.2))
        c = c * (1 - a * .9) + np.array((.015, .11, .17)) * a * .9 * dim
        if any(math.hypot((x - q * .045) / .026, (y - .64) / .03) < 1 for q in (-1, 1)): c = np.array((.75, 1.0, .9))
    return tuple(c)
def mirror(m, mover=None):
    """A standing mirror in a gilt frame, glass on both faces: fills the box half 1.15 x .95 x .07."""
    for face, g in ((1, 1), (-1, -1)):
        sheet(m, lambda u, v: ((u - .5) * 2.1 * face, -.84 + v * 1.68, face * .055), 28, 22, 'glow', lambda u, v: _silver(u, v, g), face=(0, 0, face))
    for y, h in ((-.89, .12), (.89, .12)): box(m, (2.03, h, .14), (0, y, 0), tint=GILT, bevel=.02)
    for q in (-1, 1):
        box(m, (.13, 1.9, .14), (q * 1.085, 0, 0), tint=GILT, bevel=.035)
        m.lathe([(.075, -.95), (.085, .95), (.11, 1.0), (.04, 1.06), (.085, 1.13), (0, 1.22)], 10, (q * 1.085, 0, 0), tint=GILT)
    for face in (-1, 1):
        z = face * .075
        for q in (-1, 1):
            for p in (-1, 1):
                m.ball(.075, 8, (1, 1, .45), (q * 1.04, p * .84, z), tint='#ffe08a')
                curl(m, (q * .86, p * .74, z + face * .005), .13, 1.2, math.pi * (.5 + .25 * q * p), q * p, .018)
    m.prism([(-.55, .92), (-.3, 1.1), (-.1, 1.06), (0, 1.24), (.1, 1.06), (.3, 1.1), (.55, .92)], .08, (0, 0, 0), tint=GILT, bevel=.02)
    for face in (-1, 1): m.ball(.07, 10, pos=(0, 1.04, face * .05), mat='glow', tint=(.4, 1.6, 2.2))
    m.halo((0, .2, 0), '#a8c8ff', 2.0, .05)
def curl(m, c, r, turns, a0, flip, rad, tint=GILT):
    t = np.linspace(0, 1, 9); a = a0 + flip * t * turns * TAU; rr = r * (1 - .7 * t)
    m.tube(np.stack([c[0] + np.cos(a) * rr, c[1] + np.sin(a) * rr, np.full(9, c[2])], 1), rad, 3, 'paint', tint)
def wallmirror(m, w=1.0, h=1.6, y=2.2, shape='oval', crook=0.0, seed=1, frame=GILT):
    """A crooked gilded mirror on the wall. shape: oval, arch, round, rect."""
    R = random.Random(seed); n = 24
    if shape == 'rect': P = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    elif shape == 'arch': P = _arch(w, -h / 2, h * .14, h / 2, 6)
    else:
        if shape == 'round': h = w
        P = [(math.cos(i / n * TAU) * w / 2, math.sin(i / n * TAU) * h / 2) for i in range(n)]
    ghost = R.choice((0, 0, 1, -1))
    with m.at((0, y, .06), (0, 0, crook)):
        rings = [P and [(x * s, yy * s) for x, yy in P] for s in (1, .72, .46, .22)]; V, C, f = [], [], []
        k = len(P)
        for ringp in rings:
            for x, yy in ringp: V.append((x, yy, .02)); C.append(_silver(x / w + .5, yy / h + .5, ghost, .9))
        V.append((0, 0, .02)); C.append(_silver(.5, .5, ghost, .9))
        for j in range(3):
            for i in range(k): f.append([j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i])
        f += [[3 * k + i, 3 * k + (i + 1) % k, 4 * k] for i in range(k)]
        m.add(V, [(0, 0, 1)] * len(V), f, 'glow', np.array(C))
        t = .045 + min(w, h) * .045
        m.tube([(x * 1.04, yy * 1.03, .05) for x, yy in P + P[:1]], t, 5, 'paint', frame, caps=False)
        m.tube([(x * .9, yy * .92, .06) for x, yy in P + P[:1]], t * .3, 3, 'paint', '#fff0c0', caps=False)
        top = h / 2
        m.ball(t * 1.7, 8, (1.4, 1, .6), (0, top + t * .6, .07), tint=frame); m.ball(t * 1.2, 8, (1, 1, .6), (0, -top - t * .4, .07), tint=frame)
        for q in (-1, 1): curl(m, (q * t * 3.2, top + t * .8, .08), t * 1.8, 1.1, math.pi * (.5 - .5 * q), -q, t * .25, frame)
    m.halo((0, y, .25), '#90b4ff', max(w, h) * .9, .03)
def mirror_screen(m, a=(0, 0), b=(0, -4), h=3.4, seed=1, tint='#3a2a6a'):
    """A one-sided midnight screen a->b hung with mirrors (same sense as `stacks`: a->b = +x faces +z)."""
    R = random.Random(seed); a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d /= L
    with m.at((a[0], FL, a[1]), (0, math.atan2(-d[1], d[0]), 0)):
        panel(m, 0, L, 0, h, 0, 'wall', tint, max(2, int(L / .7)), int(h / .6), 1.5)
        box(m, (L, .24, .1), (L / 2, .12, .05), tint='#8a90a8', bevel=.03); box(m, (L, .14, .14), (L / 2, h, .03), tint='#d8dcec', bevel=.03)
        n = max(1, int(L / 1.55))
        for i in range(n):
            x = (i + .5) * L / n
            with m.at((x, 0, 0)):
                shape = ['oval', 'arch', 'round', 'rect'][(i + seed) % 4]
                wallmirror(m, R.uniform(.75, 1.05), R.uniform(1.3, 1.9), R.uniform(1.75, 2.15), shape, R.uniform(-.14, .14), seed * 10 + i, GILT if (i + seed) % 3 else '#dfe4f4')

# ---- h18: the attic ----------------------------------------------------------------------------------------------------
def rockingchair(m, mover=None):
    """A rocking chair: fills the box half .45 x .5 x .5."""
    W_, W2 = '#c07a44', '#9a5a30'
    for q in (-1, 1):
        x = q * .36
        m.tube([(x, -.5 + .12 * (t * t), t * .54) for t in np.linspace(-1, 1, 9)], .045, 6, 'paint', W2)
        rod(m, (x, -.47, .28), (x, .1, .28), .038, 6, W_); rod(m, (x, -.47, -.26), (x, -.1, -.28), .038, 6, W_)
        m.tube([(x, -.1, -.28), (x, .5, -.42)], [.045, .038], 6, 'paint', W_); m.ball(.06, 8, pos=(x, .52, -.425), tint=BRASS)
        rod(m, (x, .1, -.33), (x, .1, .36), .04, 6, W2); m.ball(.05, 7, pos=(x, .1, .37), tint=W2)
    box(m, (.82, .09, .68), (0, -.12, .03), tint=W2, bevel=.03); box(m, (.66, .1, .56), (0, -.05, .05), tint='#2a7a68', bevel=.045)
    for x in (-.2, 0, .2): rod(m, (x, -.08, -.3), (x, .4, -.4), .024, 5, W_)
    box(m, (.8, .16, .06), (0, .42, -.405), tint=W_, bevel=.025, r=(-.22, 0, 0))
    box(m, (.34, .5, .06), (.12, .2, -.33), tint='#8a2a5a', bevel=.03, r=(-.22, 0, .1))
def _face(m, a, b, c, d, face, mat='brick', tint='#ffffff', tile=1.1, n=(4, 6)):
    """A one-sided quad a-b (bottom) c-d (top, c above b), subdivided so the light sits well."""
    a, b, c, d = map(np.array, (a, b, c, d))
    sheet(m, lambda u, v: tuple((a + (b - a) * u) * (1 - v) + (d + (c - d) * u) * v), n[0], n[1], mat, tint, face=face, tile=tile)
def _shell(m, x0, x1, y0, y1, z0, z1, faces='lrfbt', mat='brick', tint='#ffffff', tile=1.1, n=(3, 3), lean=0.0):
    """Only the named outward faces of a box (l -x, r +x, f -z, b +z, t top): invisible from inside. lean shifts the top in x."""
    P = lambda x, y, z: (x + (lean if y == y1 else 0), y, z)
    spec = dict(l=((x0, z0), (x0, z1), (-1, 0, 0)), r=((x1, z1), (x1, z0), (1, 0, 0)), f=((x1, z0), (x0, z0), (0, 0, -1)), b=((x0, z1), (x1, z1), (0, 0, 1)))
    for k in faces:
        if k == 't': _face(m, P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), (0, 1, 0), mat, tint, tile, (n[0], n[0]))
        else:
            (ax, az), (bx, bz), f = spec[k]; _face(m, P(ax, y0, az), P(bx, y0, bz), P(bx, y1, bz), P(ax, y1, az), f, mat, tint, tile, n)
def attic_chimney(m, x=.75, z0=-11.5, z1=-10.2):
    """The great crooked chimney: soot mouth at the beam's end, brick breast, and a fireplace with green fire facing -z.
    Every face looks outward only, so the camera sees clean through it from inside."""
    STONE_ = '#c8c0d0'
    # breast: flanks, the chimney front around its opening, and an open arch behind (towards the tee)
    _shell(m, -x, x, -.3, 2.2, z0, z1, 'lr', n=(5, 9))
    for q in (-1, 1):
        _shell(m, min(q * .5, q * x), max(q * .5, q * x), -.3, 2.2, z0, z0 + .2, 'f', n=(2, 9))
        _shell(m, min(q * .55, q * x), max(q * .55, q * x), -.3, 2.2, z1 - .25, z1, 'b', n=(2, 9))
        _face(m, (q * .55, -.3, z1), (q * .55, -.3, z1 - .25), (q * .55, 1.75, z1 - .25), (q * .55, 1.75, z1), (-q, 0, 0), tint='#8a7a80')
    arch = lambda u: .82 + .2 * math.sin(u * math.pi) ** .7
    sheet(m, lambda u, v: (.5 - u, arch(u) + (2.2 - arch(u)) * v, z0), 10, 6, 'brick', '#ffffff', face=(0, 0, -1), tile=1.1)
    back = lambda u: 1.72 + .28 * math.sin(u * math.pi) ** .7
    sheet(m, lambda u, v: (-.55 + 1.1 * u, back(u) + (2.2 - back(u)) * v, z1), 10, 2, 'brick', '#ffffff', face=(0, 0, 1), tile=1.1)
    for u in np.linspace(.05, .95, 9):                              # voussoirs round both arches (flat in front: see-through from behind)
        vx, yy, c, s_ = .5 - u, arch(u) + .04, math.cos((u - .5) * .9), math.sin((u - .5) * .9)
        P = [(vx + a * c - b * s_, yy - a * s_ - b * c, z0 - .03) for a, b in ((-.055, .06), (.055, .06), (.055, -.06), (-.055, -.06))]
        m.add(P, [(0, 0, -1)] * 4, [[0, 1, 2, 3]], 'flag', STONE_ if int(u * 20) % 2 else '#a8a0b8')
        box(m, (.12, .11, .04), (-.55 + 1.1 * u, back(u) + .03, z1 + .02), 'flag', STONE_, .012, r=(0, 0, -(u - .5) * .8))
    sheet(m, lambda u, v: (.55 - 1.1 * u, v * 1.03, z0 + .1), 4, 4, 'paint', lambda u, v: mix('#0c2414', '#020204', v), face=(0, 0, -1))
    # mantel and hearthstone (no faces towards the tee side)
    _shell(m, -x - .14, x + .14, 1.68, 1.8, z0 - .24, z0, 'lrft', 'wood', '#b87048', n=(6, 1))
    _shell(m, -x - .06, x + .06, 1.52, 1.68, z0 - .14, z0, 'lrf', 'wood', '#c88858', n=(6, 1))
    for q in (-1, 1): _shell(m, q * .63 - .13, q * .63 + .13, 0, .14, z0 - .1, z0, 'lrf', 'flag', STONE_, n=(1, 1))
    for q, hh in ((-1, .22), (1, .3)):
        m.cyl(.035, .033, hh, 6, pos=(q * .72, 1.8 + hh / 2, z0 - .15), tint='#f4ecd0'); flame(m, (q * .72, 1.83 + hh, z0 - .15), 1.4, light=4, halo=.4)
    for hw, y0_, y1_, dz, c in ((.24, 1.84, 2.18, .02, '#d8a848'), (.19, 1.89, 2.13, .03, '#2a2440')):      # a little dark picture
        _face(m, (hw, y0_, z0 - dz), (-hw, y0_, z0 - dz), (-hw, y1_, z0 - dz), (hw, y1_, z0 - dz), (0, 0, -1), 'paint', c, n=(1, 1))
    m.light((0, 2.3, z0 - .9), '#ffc070', 9, .3)
    R = random.Random(4)
    def lick(fx, w, h, z, c, y=.03):                               # a flat tongue of flame, facing out of the fireplace only
        m.add([(fx + w, y, z), (fx - w, y, z), (fx - w * .6, y + h * .45, z), (fx + R.uniform(-.04, .04), y + h, z), (fx + w * .7, y + h * .4, z)], [(0, 0, -1)] * 5, [[0, 1, 2], [0, 2, 4], [4, 2, 3]], 'glow', c)
    for i in range(16):                                            # embers and green flames at the back of the grate
        fx = R.uniform(-.4, .4); h = R.uniform(.25, .6) * (1 - abs(fx))
        lick(fx, .07, h, z0 + .02 + .004 * i, (.3, 3.0, .7) if i % 3 else (1.6, 3.4, .5))
    for i in range(12): lick(R.uniform(-.42, .42), .06, .09, z0 + .005 + .001 * i, (1.8, .8, .1) if i % 2 else (.2, 1.2, .3), .01)
    m.light((0, .7, z0 - .5), '#50ff80', 18, .3); m.light((0, .35, z0 - .1), '#80ff60', 8, .2)
    m.emitter('embers', (0, .2, z0 - .02), n=8, spread=.25, c0='#c8ffa0', c1='#20d860', rise=.5, life=1.2)
    # the cap: corbelled brick, a soot-black mouth flush with the beam, a low rim
    top = 2.4
    _shell(m, -.86, .86, 2.2, 2.38, z0, z1 + .28, 'lrfb', tint='#e8d0c8', n=(8, 1))
    _face(m, (-.56, 2.39, z1 + .14), (.56, 2.39, z1 + .14), (.56, 2.39, -11.0), (-.56, 2.39, -11.0), (0, 1, 0), 'paint', '#050408', n=(2, 2))
    for xa, xb, za, zb in ((-.86, -.56, z0, z1 + .28), (.56, .86, z0, z1 + .28), (-.56, .56, z0, -11.0), (-.56, .56, z1 + .14, z1 + .28)):
        _face(m, (xa, top, zb), (xb, top, zb), (xb, top, za), (xa, top, za), (0, 1, 0), 'brick', '#f0d8c8', n=(2, 4))
    for i in range(7):
        zz = z1 + .2 - i * .2
        for q in (-1, 1): box(m, (.24, .06, .17), (q * .71, top + .005, zz), 'brick', '#d8b0a0' if i % 2 else '#ffffff', .015)
    # the stack going on up behind the mouth, leaning
    _shell(m, -.56, .56, 2.4, 3.6, z0, -11.02, 'lrfb', n=(4, 5), lean=.1)
    _shell(m, -.56, .76, 3.6, 3.78, z0 - .08, -10.94, 'lrfbt', tint='#e8c8c0', n=(4, 1))
    _shell(m, -.34, .54, 3.78, 4.7, z0 + .05, -11.07, 'lrfb', n=(3, 4), lean=-.14)
    _shell(m, -.56, .5, 4.7, 4.86, z0 - .03, -10.99, 'lrfbt', tint='#e8c8c0', n=(3, 1))
    for px, h in ((-.3, .45), (.16, .62)):
        m.lathe([(.15, 4.86), (.11, 4.86 + h), (.15, 4.92 + h), (.08, 4.92 + h), (0, 4.9 + h)], 9, (px, 0, -11.25), tint='#c86038')
        m.emitter('smoke', (px, 5.0 + h, -11.25), n=6, c0='#8a9ac0', alpha=.14)
    with m.at((-.5, 2.95, -11.0)): web(m, .55, 7)
    m.light((0, 3.3, -9.4), '#a8c0ff', 12, .4)
def rafters(m, w=6.1, y=4.1, rise=2.6, z=(1.5, -3.5, -8.5, -13.5, -18.5, -23.5), floor=FL):
    """The open pitched roof frame: posts up the walls, rafters to a ridge, collar ties, braces and cobwebs. No roof."""
    W_ = '#8a5a3c'
    def beam(a, b, s=.2):
        a, b = np.array(a, float), np.array(b, float); n = max(2, int(np.linalg.norm(b - a) / .8))
        m.tube([tuple(a + (b - a) * i / n) for i in range(n + 1)], s * .62, 4, 'wood', W_, caps=False, tile=1.2)
    for i, zz in enumerate(z):
        for q in (-1, 1):
            beam((q * w, floor, zz), (q * w, y, zz)); beam((q * w, y, zz), (0, y + rise, zz)); beam((q * w, y - .9, zz), (q * (w - 1.1), y + rise * 1.1 / w, zz), .12)
        beam((-w * .52, y + rise * .48, zz), (w * .52, y + rise * .48, zz), .14); beam((0, y + rise * .48, zz), (0, y + rise, zz), .12)
        with m.at((-w + .1, y - .05, zz + .1)): web(m, 1.1, i)
        with m.at((w - .1, y - .05, zz + .1), scale=(-1, 1, 1)): web(m, .9, i + 3)
    for q, yy in ((0, y + rise), (-w * .5, y + rise * .5), (w * .5, y + rise * .5), (-w, y), (w, y)): beam((q, yy, z[0]), (q, yy, z[-1]), .17)
def loft_deck(m, x0=3.85, x1=6.1, z0=-12.2, z1=2.0, y=2.1):
    """A storage platform along a side of the attic (planks, a fascia and posts), given in lane coordinates."""
    n = int((z1 - z0) / .9)
    _face(m, (x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), (0, 1, 0), 'wood', '#a87048', 1.4, (3, n))
    inner, face = (x0, (-1, 0, 0)) if x0 > 0 else (x1, (1, 0, 0))
    _face(m, (inner, y - .22, z0), (inner, y - .22, z1), (inner, y, z1), (inner, y, z0), face, 'wood', '#7a4c34', 1.4, (n, 1))
    for i in range(5):
        z = z1 - .3 - i * (z1 - z0 - .6) / 4
        rod(m, (inner, FL, z), (inner, y - .1, z), .09, 6, '#8a5a3c', 'wood')
def trunk(m, w=1.1, tint='#6a3a2a', open_=False, seed=1):
    """A travelling trunk with bands and brass corners."""
    h, d = w * .46, w * .56
    box(m, (w, h, d), (0, h / 2, 0), tint=tint, bevel=.05)
    for x in (-w * .28, w * .28): box(m, (.08, h + .03, d + .03), (x, h / 2, 0), tint='#c89850', bevel=.01)
    if open_:
        box(m, (w, .1, d), (0, h + d * .4, -d * .56), tint=tint, bevel=.04, r=(1.25, 0, 0))
        for i, c in enumerate(('#c03a5a', '#3a8a9a', '#f0c860')): m.ball(.16, 9, (1.3, .7, 1), (-w * .25 + i * w * .25, h, .02), tint=c)
    else:
        m.tube([(-w / 2, h, 0), (w / 2, h, 0)], d * .5, 10, 'paint', tint, flat=.45)
        for x in (-w * .28, w * .28): m.tube([(x - .04, h, 0), (x + .04, h, 0)], d * .515, 10, 'paint', '#c89850', flat=.45)
    box(m, (.14, .14, .04), (0, h * .86, d / 2 + .02), tint='#e8c060', bevel=.012)
def hatbox(m, n=3, seed=1):
    """A wobbly stack of hat boxes."""
    R = random.Random(seed); y = 0
    for i in range(n):
        r = .42 - i * .08; h = R.uniform(.24, .36); c = R.choice(['#d85a7a', '#4a9a9a', '#e8c080', '#8a5ab8'])
        x, z = R.uniform(-.07, .07), R.uniform(-.07, .07)
        m.lathe([(0, y), (r, y), (r, y + h), (r * 1.06, y + h), (r * 1.06, y + h + .07), (0, y + h + .07)], 14, (x, 0, z), tint=c, smooth=False)
        ring(m, (x, y + h * .5, z), r + .005, .022, 14, '#fff0d0'); y += h + .07
def dummy(m, tint='#e0c8a8'):
    """A dressmaker's dummy on a tripod, half pinned into a ball gown."""
    for i in range(3): a = i * TAU / 3 + .5; rod(m, (math.sin(a) * .42, 0, math.cos(a) * .42), (0, .4, 0), .035, 5, '#6a3c28', 'wood')
    rod(m, (0, .3, 0), (0, 1.1, 0), .04, 6, '#6a3c28', 'wood')
    m.lathe([(.2, 1.0), (.25, 1.12), (.14, 1.42), (.26, 1.72), (.27, 1.86), (.12, 1.98), (.07, 2.04), (.07, 2.14), (0, 2.14)], 14, tint=tint)
    m.ball(.08, 9, pos=(0, 2.2, 0), tint=BRASS)
    m.lathe([(.56, .5), (.36, .85), (.16, 1.4)], 14, tint='#a82860', wobble=.08); ring(m, (0, 1.42, 0), .155, .035, 14, '#f0c860')
    for i in range(7): m.ball(.016, 4, pos=(.02, 1.5 + i * .06, .15 + .11 * math.sin(i / 7 * 2.4)), tint='#f8f8ff')
    m.tube([(-.2, 1.9, .1), (-.02, 1.7, .28), (.2, 1.4, .18), (.3, 1.0, .25)], .022, 4, 'paint', '#f4e040')
def rocking_horse(m, tint='#f4ecdc'):
    """A dappled rocking horse, facing +x."""
    for q in (-.3, .3):
        m.tube([(t * 1.05, .06 + .28 * t * t, q) for t in np.linspace(-1, 1, 11)], .055, 6, 'paint', '#c83040')
        for x in (-.42, .42): m.tube([(x * 1.25, .12, q), (x * .8, .75, q * .5)], [.05, .08], 7, 'paint', tint)
    m.tube([(-.55, .92, 0), (-.2, .84, 0), (.25, .86, 0), (.52, .96, 0)], [.14, .26, .25, .17], 12, 'paint', tint)
    m.tube([(.4, .95, 0), (.62, 1.35, 0), (.72, 1.52, 0)], [.19, .12, .1], 10, 'paint', tint)
    m.tube([(.66, 1.52, 0), (.88, 1.46, 0), (1.04, 1.34, 0)], [.13, .1, .07], 10, 'paint', tint)
    for q in (-1, 1):
        m.tube([(.68, 1.6, q * .07), (.66, 1.78, q * .11)], [.05, .008], 5, 'paint', tint); m.ball(.03, 6, pos=(.83, 1.54, q * .105), tint='#1a1018')
    for i in range(6): t = i / 5; m.ball(.085, 7, (1.1, 1.2, .7), (.66 - t * .34, 1.62 - t * .52, 0), tint='#7a3a20')
    m.tube([(-.55, 1.0, 0), (-.82, .9, 0), (-.9, .55, 0)], [.06, .1, .02], 7, 'paint', '#7a3a20')
    box(m, (.42, .1, .5), (.02, 1.08, 0), tint='#2a6a9a', bevel=.045)
def bulb(m, y=4.0, drop=2.4, light=55):
    """A bare bulb on its flex."""
    rod(m, (0, y, 0), (0, y + drop, 0), .012, 3, '#1a1418'); m.cyl(.055, .065, .14, 8, pos=(0, y - .01, 0), tint=BRASS)
    m.lathe([(0, -.28), (.1, -.24), (.14, -.16), (.1, -.07), (.05, -.03)], 10, (0, y, 0), mat='glow', tint=(3.6, 2.8, 1.3))
    m.halo((0, y - .17, 0), '#ffc060', 1.7, .12); m.light((0, y - .45, 0), '#ffb858', light, .2)

# ---- dressing ----------------------------------------------------------------------------------------------------------
def rollers(m, zone):
    """Brass rollers the creeping carpet comes from and goes into."""
    P = np.array(zone['poly'], float); d = np.array(zone['push']) / np.linalg.norm(zone['push']); c = np.array([-d[1], d[0]]); along, wide = P @ d, P @ c
    for e in (along.min(), along.max()):
        a, b = d * e + c * (wide.min() - .04), d * e + c * (wide.max() + .04)
        m.tube([(x, .015, z) for x, z in np.linspace(a, b, 9)], .065, 8, 'paint', '#f0c060')
        for p, q in ((a, -1), (b, 1)): m.ball(.085, 7, pos=(p[0], .035, p[1]), tint='#f0c870')

def table_drape(m, s):
    """The tablecloth hanging round a raised table surface: deep folds and a scalloped lace hem."""
    P = shapely.geometry.polygon.orient(Polygon(s['poly'])); R = np.array(P.exterior.coords); top = s.get('y', 0)
    for a, b in zip(R, R[1:]):
        L = float(np.linalg.norm(b - a)); d = (b - a) / L; out = np.array([d[1], -d[0]]); n = max(6, int(L / .11))
        def f(u, v, a=a, d=d, out=out, L=L):
            wave = math.sin(u * L * TAU / .66); hem = .16 + .06 * abs(math.sin(u * L * math.pi / .33))
            off = .115 + (.055 * wave + .05) * (1 - v)
            p = a + d * (u * L) + out * off
            return (p[0], FL + hem + (top - .05 - FL - hem) * v, p[1])
        sheet(m, f, n, 3, 'wall', lambda u, v, L=L: mix('#f2ece2', '#8a8298', .42 * (.5 - .5 * math.sin(u * L * TAU / .66)) * (1 - .5 * v)), face=(out[0], 0, out[1]), tile=1.1)
        for k, v in ((0, .02), (1, .16)):                             # lace bands
            m.tube([f(i / n, v) for i in range(n + 1)], .016 - k * .006, 3, 'paint', '#fffaf0' if k == 0 else '#c8a860', caps=False)
        m.tube([(a[0] + out[0] * .11, top - .035, a[1] + out[1] * .11), (b[0] + out[0] * .11, top - .035, b[1] + out[1] * .11)], .03, 4, 'paint', '#d8b060', caps=False)

def dress(m, ctx):
    room(m, ctx)
    for q in ctx.hole.get('zones') or []:
        if q.get('look') == 'rug': rollers(m, q)
    for s in ctx.hole['surfaces']:
        if s.get('look') == 'tablecloth': table_drape(m, s)
        if s.get('look') == 'bathwater': bathtub(m, ctx)

PROPS = {f.__name__: f for f in (window, door, sconce, portrait, banner, fireplace, bookshelf, cobweb, curtains, clock, floor_lamp, candelabrum, chandelier,
                                 side_table, vase, dead_plant, armour, coat_rack, umbrella_stand, suitcases, counter, staircase, bust, ropes, desk_lamp,
                                 sideboard, chair, revolvingdoor, drum_surround, halberd, corridor_wall, roast, candelabra, cloche, cake, diningchair,
                                 place_settings, beam_light, stacks, secret_arch, ladder, floating_book, bookcase, globe, lady,
                                 duck, taps, shower, shower_curtain, porthole, mirror_cabinet, towel_rail, bottle_shelf, bottle, stool,
                                 armchair, wardrobe, piano, bed, footboard, lightning_window, blowing_curtains, slipper, teddy, toy_block, spinning_top, nightstand, rug,
                                 mirror, wallmirror, mirror_screen,
                                 rockingchair, attic_chimney, rafters, loft_deck, trunk, hatbox, dummy, rocking_horse, bulb)}
