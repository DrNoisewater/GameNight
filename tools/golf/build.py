#!/usr/bin/env python3
"""Builds one hole's 3D world for the TV:  python3 tools/golf/build.py <course> <holeId> [--draft | --stats]
Course shape comes from lib/golf/courses, looks come from tools/golf/kits/<course>.py. Light is baked with Blender (pip install bpy shapely pillow).
--draft: quick, grainy light. --stats: no light, writes nothing, just says what the hole will cost the TV and which props cost most (seconds).
Writes public/golf/<course>/<holeId>.bin + <holeId>.webp (light map) and shared textures public/golf/<course>/tex-*.webp."""
import sys, os, json, math, subprocess, struct, time, importlib, tempfile, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import numpy as np, shapely
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
from PIL import Image, ImageFilter
import kitlib as kl, cull

args = [a for a in sys.argv[1:] if not a.startswith('--')]; STATS = '--stats' in sys.argv; DRAFT = '--draft' in sys.argv or STATS
course, hole_id = args[:2]
OUT = os.path.join(ROOT, 'public', 'golf', course); os.makedirs(OUT, exist_ok=True)
T0 = time.time(); say = lambda *a: print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)
node = lambda *a, inp=None: json.loads(subprocess.run(['node', os.path.join(HERE, 'export.js'), *a], input=inp, capture_output=True, text=True, check=True).stdout)
H = node(course, hole_id)
kit = importlib.import_module('kits.' + (H.get('kit') or course))     # a hole may use another kit of the same course (the rooms inside the manor)
def heights(rows): return np.array([np.nan if v is None else v for v in node('heights', course, hole_id, inp=json.dumps([[int(k), float(x), float(z)] for k, x, z in rows]))]) if len(rows) else np.zeros(0)

# ---- plan shapes ---------------------------------------------------------------------------------
polys = [Polygon(s['poly']).buffer(0) for s in H['surfaces']]
gaps = unary_union([Polygon(g) for g in H.get('gaps') or []]) if H.get('gaps') else Polygon()
play = unary_union([p.buffer(0.001) for p in polys]); WALL = 2 * H['K']['wallHalf']
ring = play.buffer(WALL, join_style='mitre').difference(play).difference(gaps)
foot = unary_union([play, ring.buffer(0.001)])
def parts(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1e-5]

class Ctx:
    """What a kit can ask about the hole it is dressing."""
    hole = H; draft = DRAFT; play = play; foot = foot
    def dist(self, xz):
        """Distance from the course edge for each [x,z] (0 inside the course)."""
        return shapely.distance(foot, shapely.points(np.asarray(xz, float)))
    def free(self, x, z, r=0.3): return self.dist([[x, z]])[0] > r
    def clear_view(self, x, z, r=1.2):
        """False if something tall here would stand between the TV camera and play: keep tall props where this is True."""
        return self.dist([[x, z]])[0] > r
    def ground(self, xz):
        xz = np.asarray(xz, float); h = kit.terrain_height(self, xz)     # keep soil out of the bottom of the cup
        for r in H.get('rails') or []:                                  # ... and of open graves and the like
            if r.get('open'): h = np.where(shapely.distance(Polygon(r['open']), shapely.points(xz)) < .6, np.minimum(h, -1.1), h)
        return np.where(np.hypot(xz[:, 0] - H['cup'][0], xz[:, 1] - H['cup'][1]) < .75, np.minimum(h, H['cupY'] - .4), h)
ctx = Ctx(); style = kit.style(ctx)
def surface_look(s): return style['surfaces'].get(s.get('look')) or style['surfaces'][s['mat']]

# ---- course meshes ---------------------------------------------------------------------------------
ground, static = kl.Mesh(1), kl.Mesh(2); pits = [shapely.geometry.polygon.orient(Polygon(r['open'])) for r in H.get('rails') or [] if r.get('open')]; cup = unary_union([Point(H['cup']).buffer(H['K']['cupR'], 24), *pits])
for i, s in enumerate(H['surfaces']):
    # earlier surfaces win where two overlap at the same height; at different heights both stay
    P = polys[i]
    for j in range(i):
        o = P.intersection(polys[j])
        if o.area > 1e-4:
            c = o.representative_point(); a, b = heights([(i, c.x, c.y), (j, c.x, c.y)])
            if abs(a - b) < 0.1: P = P.difference(polys[j])
    P = P.difference(cup); cells = parts(P)
    if s.get('shape'):
        g = 0.2; x0, z0, x1, z1 = P.bounds; cells = [q for c in cells for ix in range(math.floor(x0 / g), math.ceil(x1 / g)) for iz in range(math.floor(z0 / g), math.ceil(z1 / g)) for q in parts(c.intersection(shapely.box(ix * g, iz * g, ix * g + g, iz * g + g)))]
    v, f = [], []
    for c in cells:
        for t in parts(shapely.constrained_delaunay_triangles(c)): q = list(t.exterior.coords)[:3]; f.append([len(v), len(v) + 1, len(v) + 2]); v += q
    v = np.array(v); e = 0.02
    h = heights([(i, x + dx, z + dz) for dx, dz in ((0, 0), (e, 0), (-e, 0), (0, e), (0, -e)) for x, z in v]).reshape(5, -1)
    n = np.stack([-(h[1] - h[2]) / (2 * e), np.ones(len(v)), -(h[3] - h[4]) / (2 * e)], 1); n /= np.linalg.norm(n, axis=1)[:, None]
    look = surface_look(s)
    ground.add(np.stack([v[:, 0], h[0], v[:, 1]], 1), n, f, look['mat'], look.get('tint', '#ffffff'), uv=v / look.get('tile', 1.0))

for q in H.get('zones') or []:                       # moving carpets: a zone with a look is laid on the ground, its picture running (u) the way it pushes
    if not q.get('look'): continue
    look = style['surfaces'][q['look']]; P = Polygon(q['poly']); d = np.array(q['push']) / np.linalg.norm(q['push']); c = np.array([-d[1], d[0]]); r = np.array(P.exterior.coords)[:-1]; wide = np.ptp(r @ c)
    for t in parts(shapely.constrained_delaunay_triangles(P)):
        v = np.array(t.exterior.coords)[:3]; h = heights([(-1, x, z) for x, z in v]) + .007
        ground.add(np.stack([v[:, 0], h, v[:, 1]], 1), [(0, 1, 0)] * 3, [[0, 1, 2]], look['mat'], look.get('tint', '#ffffff'), uv=np.stack([(v @ d) / look.get('tile', wide), (v @ c - (r @ c).min()) / wide], 1))

def loops(poly, step):
    for g in parts(poly.simplify(.004).segmentize(step)): yield g, [np.array(r.coords)[:-1] for r in [shapely.geometry.polygon.orient(g).exterior, *shapely.geometry.polygon.orient(g).interiors]]
def edge_height(pts):
    q = shapely.points(pts); inner = play.buffer(-0.03); near = [np.array(shapely.ops.nearest_points(inner, p)[0].coords[0]) for p in q]
    return np.nan_to_num(heights([(-1, x, z) for x, z in near]))
sloped = any(s.get('shape') for s in H['surfaces']) or len({round(s.get('y', 0), 3) for s in H['surfaces']}) > 1
w = style['wall']; base = style.get('base', {}); wallh = H.get('wallH') or H['K']['wallH']
def extrude(poly, top, bottom, look, bevel=0.0, cap=True, step=0.25 if sloped else 1.0):
    """Side faces (and bevelled cap) round a plan shape. top/bottom: fn(edge height) -> y."""
    for g, rings in loops(poly, step):
        inset, hts = [], {}
        for r in rings:
            hy = edge_height(r); keep, last = [], None
            for i in range(len(r)):
                a, b = r[i - 1], r[(i + 1) % len(r)]; u, q = r[i] - a, b - r[i]; bend = abs(u[0] * q[1] - u[1] * q[0]) > .01 * np.hypot(*u) * np.hypot(*q); slope = abs((hy[i] - hy[i - 1]) - (hy[(i + 1) % len(r)] - hy[i])) > 1.5e-3
                if bend or slope or last is None or np.hypot(*(r[i] - last)) > .7: keep.append(i); last = r[i]
            r, hy = r[keep], hy[keep]; N = len(r); d = np.roll(r, -1, 0) - r; L = np.linalg.norm(d, axis=1, keepdims=True); d = d / L; out = np.stack([d[:, 1], -d[:, 0]], 1); po = np.roll(out, 1, 0); m = out + po; m /= np.maximum(0.4, (m * out).sum(1, keepdims=True)); ins = r - m * bevel
            u = np.concatenate([[0], np.cumsum(L[:, 0])]); tl = look.get('tile', 1.0)
            v, n, uv, f = [], [], [], []
            for i in range(N):
                j = (i + 1) % N; yt0, yt1, yb0, yb1 = top(hy[i]) - bevel, top(hy[j]) - bevel, bottom(hy[i]), bottom(hy[j]); b = len(v); o = (out[i][0], 0, out[i][1])
                v += [(r[i][0], yb0, r[i][1]), (r[j][0], yb1, r[j][1]), (r[j][0], yt1, r[j][1]), (r[i][0], yt0, r[i][1])]; n += [o] * 4; uv += [(u[i] / tl, yb0 / tl), (u[i + 1] / tl, yb1 / tl), (u[i + 1] / tl, yt1 / tl), (u[i] / tl, yt0 / tl)]; f.append([b, b + 1, b + 2, b + 3])
                if bevel:
                    k = np.array([out[i][0], 1, out[i][1]]) / math.sqrt(2); v += [(r[i][0], yt0, r[i][1]), (r[j][0], yt1, r[j][1]), (ins[j][0], yt1 + bevel, ins[j][1]), (ins[i][0], yt0 + bevel, ins[i][1])]; n += [k] * 4; uv += [(u[i] / tl, yt0 / tl), (u[i + 1] / tl, yt1 / tl), (u[i + 1] / tl, yt1 / tl + .04), (u[i] / tl, yt0 / tl + .04)]; f.append([b + 4, b + 5, b + 6, b + 7])
            static.add(v, n, f, look['mat'], look.get('tint', '#ffffff'), uv=uv)
            for p, y in zip(ins, hy): hts[(round(p[0], 5), round(p[1], 5))] = top(y)
            inset.append(ins)
        if cap:
            q = Polygon(inset[0], inset[1:]); v, f = [], []
            for t in shapely.constrained_delaunay_triangles(q if q.is_valid else q.buffer(0)).geoms:
                c = list(t.exterior.coords)[:3]; f.append([len(v), len(v) + 1, len(v) + 2])
                for x, z in c: v.append((x, hts.get((round(x, 5), round(z, 5)), min(hts.items(), key=lambda kv: (kv[0][0] - x) ** 2 + (kv[0][1] - z) ** 2)[1]), z))
            v = np.array(v); lk = look.get('cap', look); static.add(v, np.tile([0, 1.0, 0], (len(v), 1)), f, lk['mat'], lk.get('tint', '#ffffff'), uv=v[:, [0, 2]] / lk.get('tile', 1.0))
if ring.area > 1e-3: extrude(ring, lambda y: y + wallh, lambda y: y - 0.02, w, bevel=0.03)
b0 = base.get('floor'); blook = base.get('look', w); floor = lambda y: min(b0, y - 0.05) if b0 is not None else y - base.get('depth', 0.25)
lofty = [i for i, q in enumerate(H['surfaces']) if q.get('over')]      # beams and bridges: thin, open underneath
solid = unary_union([p.buffer(0.001) for i, p in enumerate(polys) if i not in lofty]); solid = unary_union([solid, solid.buffer(WALL, join_style='mitre').intersection(ring).buffer(0.001)]) if lofty else foot
extrude(solid, lambda y: y - 0.001, floor, blook, cap=False)
for i in lofty:
    P = shapely.geometry.polygon.orient(polys[i].segmentize(1.0)); r = np.array(P.exterior.coords)[:-1]; y = heights([(i, *p) for p in r]); lk = surface_look(H['surfaces'][i]).get('side', blook); D = .24
    for a in range(len(r)):
        b = (a + 1) % len(r); d = (r[b] - r[a]) / np.linalg.norm(r[b] - r[a])
        static.add([(r[a][0], y[a] - D, r[a][1]), (r[b][0], y[b] - D, r[b][1]), (r[b][0], y[b], r[b][1]), (r[a][0], y[a], r[a][1])], [(d[1], 0, -d[0])] * 4, [[0, 1, 2, 3]], lk['mat'], lk.get('tint', '#ffffff'), tile=lk.get('tile', 1.0))
    for t in parts(shapely.constrained_delaunay_triangles(P)): static.add([(x, heights([(i, x, z)])[0] - D, z) for x, z in list(t.exterior.coords)[2::-1]], [(0, -1, 0)] * 3, [[0, 1, 2]], lk['mat'], lk.get('tint', '#ffffff'), tile=lk.get('tile', 1.0))
def slab(run, low, high, look, half, ends=True):
    """A free-standing straight wall along run [(x, y, z)...], from y + low to y + high; tall ones are split so the light on them stays smooth."""
    R = np.array(run, float); d = R[-1, [0, 2]] - R[0, [0, 2]]; d /= np.linalg.norm(d); o = np.array([d[1], -d[0]]) * half; R[0, [0, 2]] -= d * half * ends; R[-1, [0, 2]] += d * half * ends
    R = np.concatenate([np.linspace(p, q, max(1, math.ceil(np.linalg.norm(q - p) / .9)), endpoint=False) for p, q in zip(R, R[1:])] + [R[-1:]])      # light is stored at the corners, so long pieces need some along the way
    if high - low > .7: R = np.insert(R, [1, len(R) - 1], [R[0] + (R[1] - R[0]) * .08, R[-1] + (R[-2] - R[-1]) * .08], axis=0)
    n = max(1, math.ceil((high - low) / .45)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R[:, [0, 2]], axis=0), axis=1))]); tl = look.get('tile', 1.0); q = dict(mat=look['mat'], tint=look.get('tint', '#ffffff')); K = len(R)
    ys = lambda k: R[:, 1] + low + (high - low) * k / n
    for sgn in (1, -1):
        v = [(R[i, 0] + o[0] * sgn, ys(k)[i], R[i, 2] + o[1] * sgn) for k in range(n + 1) for i in range(K)]; f = [[k * K + i, k * K + i + 1, k * K + K + i + 1, k * K + K + i][::sgn] for k in range(n) for i in range(K - 1)]
        static.add(v, [(o[0] * sgn / half, 0, o[1] * sgn / half)] * len(v), f, uv=[(L[i] / tl * sgn, (low + (high - low) * k / n) / tl) for k in range(n + 1) for i in range(K)], **q)
    for i, sgn in ((0, -1), (K - 1, 1)):
        v = [(R[i, 0] + o[0] * e, ys(k)[i], R[i, 2] + o[1] * e) for k in range(n + 1) for e in (1, -1)]; static.add(v, [(d[0] * sgn, 0, d[1] * sgn)] * len(v), [[2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2][::sgn] for k in range(n)], tile=tl, **q)
    lk = look.get('cap', look); v = [(R[i, 0] + o[0] * e, R[i, 1] + high, R[i, 2] + o[1] * e) for i in range(K) for e in (1, -1)]
    static.add(v, [(0, 1, 0)] * len(v), [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(K - 1)], lk['mat'], lk.get('tint', '#ffffff'), tile=lk.get('tile', 1.0))
for P in pits:                                          # an open hole the ball can drop into: earth sides going down into the dark
    r = np.array(P.segmentize(.5).exterior.coords)[:-1]; y = heights([(-1, x, z) for x, z in (r - np.array(P.centroid.coords[0])) * 1.02 + P.centroid.coords[0]]); lk = style.get('pit', blook)
    for i in range(len(r)):
        j = (i + 1) % len(r); d = (r[j] - r[i]) / np.linalg.norm(r[j] - r[i]); ks = (0, .12, .35, .8); fade = (1, .75, .3, .02)
        static.add([(r[e][0], y[e] - k, r[e][1]) for k in ks for e in (i, j)], [(-d[1], 0, d[0])] * 8, [[2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2] for k in range(3)], lk['mat'], np.array(kl.col(lk.get('tint', '#ffffff')))[None] * np.repeat(fade, 2)[:, None], tile=lk.get('tile', 1.0))
    static.add([(x, h - .8, z) for (x, z), h in zip(r, y)] + [(P.centroid.x, y.min() - .8, P.centroid.y)], [(0, 1, 0)] * (len(r) + 1), [[i, (i + 1) % len(r), len(r)] for i in range(len(r))], 'paint', '#050505')
runs = []                                               # walls inside the course: join the pieces that carry straight on
for q in H['segs']:
    if q.get('hide'): continue                          # a prop stands here instead
    a, b = np.array([q['ax'], q['ya'], q['az']]), np.array([q['bx'], q['yb'], q['bz']]); mid = (a + b) / 2
    if q['kind'] == 'edge' and abs(edge_height([mid[[0, 2]]])[0] - mid[1]) < .1 and ring.buffer(.02).contains(Point(mid[0], mid[2])): continue      # already part of the outer wall
    p = runs[-1] if runs else None; d = (b - a)[[0, 2]] / np.linalg.norm((b - a)[[0, 2]])
    if p and p['kind'] == q['kind'] and p['of'] == q['of'] and p['h'] == q['h'] and np.linalg.norm(p['pts'][-1] - a) < .01 and p['d'] @ d > .99999: p['pts'].append(b)
    else: runs.append(dict(kind=q['kind'], of=q['of'], h=q['h'], d=d, pts=[a, b]))
half = H['K']['wallHalf']
for r in runs:
    of = H['surfaces'][r['of']] if r['of'] >= 0 else {}; look = surface_look(of) if of else {}
    if r['kind'] == 'riser': slab(r['pts'], 0, r['h'] + .028, look.get('skirt', blook), half, ends=False)          # the drop from a table or ledge to the ground below
    elif r['kind'] == 'inner': tall = r['h'] > .7; slab(r['pts'], 0, r['h'], style.get('tall', w) if tall else w, half + (.012 if tall else 0))
    else:                                                # a ledge's own wall with lower ground beyond it: reaches down to that ground
        m = np.mean(r['pts'], 0); o = np.array([r['d'][1], -r['d'][0]]) * .25; gs = np.nan_to_num(heights([(-1, m[0] + o[0] * e, m[2] + o[1] * e) for e in (1, -1)]), nan=m[1]); drop = 0 if of.get('over') else max(0, m[1] - min(gs))
        slab(r['pts'], -.24 if of.get('over') else 0, r['h'], w, half)
        if drop > .1: slab(r['pts'], -drop, 0, style.get('tall', blook) if drop > .7 else blook, half)
cr, cy = H['K']['cupR'], H['cupY']                     # the cup: dark liner with a pale rim
a = np.linspace(0, math.tau, 25); rim = lambda r, y: np.stack([H['cup'][0] + np.sin(a) * r, np.full(25, y), H['cup'][1] + np.cos(a) * r], 1); quad = [[i, i + 1, i + 26, i + 25] for i in range(24)]; inw = np.stack([-np.sin(a), 0 * a, -np.cos(a)], 1)
static.add(np.concatenate([rim(cr, cy - .05), rim(cr, cy)]), np.tile(inw, (2, 1)), quad, 'paint', '#f4f0e4'); static.add(np.concatenate([rim(cr, cy - .3), rim(cr, cy - .05)]), np.tile(inw, (2, 1)), quad, 'paint', '#3a3a3a')
v = rim(cr, cy - .3); static.add(np.concatenate([v[:-1], [[H['cup'][0], cy - .3, H['cup'][1]]]]), np.tile([0, 1., 0], (25, 1)), [[i, (i + 1) % 24, 24] for i in range(24)], 'paint', '#1a1a1a')

# ---- theme: land, props, moving obstacles --------------------------------------------------------------
COST = []; count = lambda: sum(map(len, static.v))
def cost(name, a): COST.append((name, a, count()))
a_ = count(); cost('walls', 0); kit.terrain(ground, static, ctx); cost('terrain', a_)
for d in H.get('decor') or []:
    if d['k'] not in kit.PROPS: say('!! no prop called', d['k']); continue
    at = d['at']; pos = at if len(at) == 3 else [at[0], float(ctx.ground([at])[0]), at[1]]; extra = {k: v for k, v in d.items() if k not in ('k', 'at', 'rotY', 's')}
    a_ = count()
    with static.at(pos, (0, d.get('rotY', 0), 0), d.get('s', 1)): kit.PROPS[d['k']](static, **extra)
    cost(d['k'], a_)
a_ = count()
if hasattr(kit, 'dress'): kit.dress(static, ctx)
cost('dress()', a_)
movers = []
for mv in H['movers']:
    m = kl.Mesh(hash(mv['id']) % 999)
    if mv['kit'] in kit.PROPS: kit.PROPS[mv['kit']](m, **({'mover': mv} | (mv.get('look') or {})))
    else:                                                # not modelled yet: show what the ball hits
        say('!! no prop called', mv['kit'])
        for q in mv['parts']:
            at = q.get('at', [0, 0, 0]); hx, hy, hz = q['box'] if 'box' in q else (q['cyl'][0] * .9, q['cyl'][1], q['cyl'][0] * .9); m.box((hx * 2, hy * 2, hz * 2), tuple(at), mat='paint', tint='#d05a4a')
    movers.append((mv, m))
say(f'{hole_id}: {sum(map(len, static.v))} static + {sum(map(len, ground.v))} ground vertices, {len(static.f) + len(ground.f)} triangles, {len(static.lights)} lamps, {len(movers)} movers')

# ---- what the TV will really see of it ----------------------------------------------------------------------
ga, sa = ground.arrays(), static.arrays(); KG, KS = cull.visible([(ga[0], ga[5], ga[6]), (sa[0], sa[5], sa[6])], cull.cameras(H, play), kit.MATERIALS)
seen = np.zeros(len(sa[0]), bool); seen[sa[5][KS].ravel()] = True; by = {}
for name, a, b in COST: by[name] = by.get(name, 0) + int(seen[a:b].sum())
makers = 'points by maker: ' + ', '.join(f'{k} {v}' for k, v in sorted(by.items(), key=lambda x: -x[1])[:14])
if STATS:
    n = len(np.unique(ga[0][np.unique(ga[5][KG])].round(3), axis=0)) + int(seen.sum()) + sum(sum(map(len, m.v)) for _, m in movers); say(f'about {n} points on the TV (budget {kl.BUDGET}), {len(set(ga[6])) + len(set(sa[6])) + sum(len(set(m.fm)) if hasattr(m, "fm") else 1 for _, m in movers)} draw groups;', makers); os._exit(0)

# ---- shared textures --------------------------------------------------------------------------------
TEX = {}
for name, fn in kit.TEXTURES.items():
    p = os.path.join(OUT, f'tex-{name}.webp'); src = max(os.path.getmtime(kit.__file__), os.path.getmtime(kl.__file__)); img = None
    if not os.path.exists(p) or os.path.getmtime(p) < src:
        img = np.clip(fn(512), 0, 1); s = np.where(img <= 0.0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - 0.055); Image.fromarray((s * 255 + .5).astype(np.uint8)).save(p, quality=86, method=6)
    TEX[name] = p
say('textures ready')

# ---- Blender: light it ---------------------------------------------------------------------------------
import bpy
from mathutils import Vector, Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; B = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
mats = {}
def material(name):
    if name in mats: return mats[name]
    d = kit.MATERIALS[name]; m = mats[name] = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda k, **p: [n := t.nodes.new(k), [setattr(n, a, b) for a, b in p.items()]][0]; ln = t.links.new
    out = N('ShaderNodeOutputMaterial'); att = N('ShaderNodeVertexColor', layer_name='tint'); c = att.outputs[0]
    if d.get('glow'): e = N('ShaderNodeEmission'); ln(c, e.inputs[0]); e.inputs[1].default_value = 1.0; ln(e.outputs[0], out.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m
    if d.get('tex'):
        tx = N('ShaderNodeTexImage'); tx.image = bpy.data.images.load(TEX[d['tex']]); mx = N('ShaderNodeVectorMath', operation='MULTIPLY'); ln(tx.outputs[0], mx.inputs[0]); ln(c, mx.inputs[1]); c = mx.outputs[0]
    lp = N('ShaderNodeLightPath'); mm = N('ShaderNodeMix', data_type='RGBA'); mm.inputs[7].default_value = (1, 1, 1, 1); ln(lp.outputs['Is Camera Ray'], mm.inputs[0]); ln(c, mm.inputs[6]); df = N('ShaderNodeBsdfDiffuse'); ln(mm.outputs[2], df.inputs[0]); ln(df.outputs[0], out.inputs[0]); return m
def obj(name, mesh):
    v, n, uv, c, w, f, fm = mesh.arrays(); solid = np.array([not kit.MATERIALS[x].get('glow') for x in fm]); f, fm = f[solid], fm[solid]; me = bpy.data.meshes.new(name); me.from_pydata(B(v).tolist(), [], f.tolist()); names = list(dict.fromkeys(fm)); [me.materials.append(material(x)) for x in names]; ix = {x: i for i, x in enumerate(names)}
    me.polygons.foreach_set('material_index', [ix[x] for x in fm]); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.normals_split_custom_set_from_vertices(B(n).tolist())
    ul = me.uv_layers.new(name='uv'); li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li); ul.data.foreach_set('uv', uv[li].ravel())
    ta = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); ta.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel()); la = me.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = la
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o
G, S = obj('ground', ground), obj('static', static); MO = []
for (mv, m), r in zip(movers, H['rest']): o = obj('m_' + mv['id'], m); o.location = B(np.array([r['p']]))[0]; q = r['q']; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Quaternion((q[3], q[0], -q[2], q[1])); MO.append(o)
W = kit.world(ctx); wd = bpy.data.worlds.new('w'); scene.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
geo, sep, rp = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(geo.outputs['Incoming'], sep.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 1; mr.inputs[2].default_value = -1; nt.links.new(sep.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], rp.inputs[0])
amb = W['ambient']; e = rp.color_ramp.elements; e[0].color = (*kl.col(amb['ground']), 1); e[1].color = (*kl.col(amb['top']), 1); mid = e.new(0.5); mid.color = (*kl.col(amb['horizon']), 1); nt.links.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = amb['power']
for L in W.get('suns', []): l = bpy.data.lights.new('sun', 'SUN'); l.energy = L['power']; l.color = kl.col(L['color']); l.angle = math.radians(L.get('soft', 2)); o = bpy.data.objects.new('sun', l); d = Vector(B(np.array([L['dir']], float))[0]); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(o)
for L in static.lights: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = L['power'] * 4; l.color = L['color']; l.shadow_soft_size = L['radius']; o = bpy.data.objects.new('lamp', l); o.location = B(np.array([L['pos']]))[0]; scene.collection.objects.link(o)

scene.render.engine = 'CYCLES'; cy_ = scene.cycles; cy_.device = 'CPU'; cy_.max_bounces = 4; cy_.diffuse_bounces = 3; cy_.sample_clamp_indirect = 4; cy_.use_denoising = True; scene.render.threads_mode = 'AUTO'; scene.view_settings.view_transform = 'Standard'; scene.render.film_transparent = True
# 1. light map: the ground seen straight from above in white, everything else casting shadows but unseen
gv = np.concatenate(ground.v); x0, z0, x1, z1 = W.get('map') or [play.bounds[0] - 6, play.bounds[1] - 6, play.bounds[2] + 6, play.bounds[3] + 6]; side = max(x1 - x0, z1 - z0); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; x0, z0 = cx - side / 2, cz - side / 2
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = side; cam.clip_end = 500; co = bpy.data.objects.new('c', cam); co.location = (cx, -cz, 200); scene.collection.objects.link(co); scene.camera = co
S.visible_camera = False
for o in MO: o.hide_render = True
px = 768 if DRAFT else 2048; scene.render.resolution_x = scene.render.resolution_y = px; cy_.samples = 24 if DRAFT else 56
tmp = os.path.join(tempfile.gettempdir(), f'lm-{course}-{hole_id}.exr'); scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_depth = '32'; scene.render.filepath = tmp; bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(tmp); a = np.zeros(px * px * 4, np.float32); im.pixels.foreach_get(a); rgba = a.reshape(px, px, 4)[::-1]; lm = rgba[..., :3]; os.remove(tmp)
LR = float(np.clip(np.percentile(lm, 99.8) * 1.1, 0.25, 12)); enc = np.clip(lm / LR, 0, 1); enc = np.where(enc <= 0.0031308, enc * 12.92, 1.055 * enc ** (1 / 2.4) - 0.055)
pic = Image.fromarray((enc * 255 + .5).astype(np.uint8))
if W.get('water'): # alpha = "how close is land", softened: the water shader draws shallows and foam from it
    pic.putalpha(Image.fromarray((np.clip(rgba[..., 3], 0, 1) * 255 + .5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(px / side * .45)).point(lambda v: min(255, int(v * 1.7))))
pic.save(os.path.join(OUT, f'{hole_id}.webp'), quality=90, method=6, exact=True); say('light map done, brightest', round(LR, 2))
probe = np.asarray(Image.fromarray((enc * 255).astype(np.uint8)).resize((48, 48), Image.BOX)).tolist()
# 2. everything else: light stored per vertex
S.visible_camera = True; scene.render.film_transparent = False; cy_.samples = 32 if DRAFT else 160
def bake(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; scene.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); la = o.data.color_attributes['light']; b = np.zeros(len(la.data) * 4, np.float32); la.data.foreach_get('color', b); return b.reshape(-1, 4)[:, :3]
def relight(b, mesh):
    """A corner that pokes into its neighbour (two wall panels meeting) gets no light at all and drags a black wedge across the panel: borrow from the rest of the same flat face."""
    v, n, _, _, _, f, _ = mesh.arrays(); f = np.asarray(f); lum = b.mean(1); dark = lum < .03 * np.median(lum[lum > 1e-4]) if (lum > 1e-4).any() else lum < 0; done = 0
    for _ in range(3):
        add, cnt = np.zeros_like(b), np.zeros(len(b))
        for i in range(3):
            for j in range(3):
                a, c = f[:, i], f[:, j]; ok = dark[a] & ~dark[c] & ((n[a] * n[c]).sum(1) > .8); np.add.at(add, a[ok], b[c[ok]]); np.add.at(cnt, a[ok], 1)
        k = cnt > 0; b[k] = add[k] / cnt[k][:, None] * .7; dark[k] = False; done += int(k.sum())
        if not k.any(): break
    return b, done
LS, fixed = relight(bake(S), static); say('props lit,', fixed, 'buried corners relit'); LM = []
for o in MO: o.hide_render = False; LM.append(bake(o) if len(o.data.polygons) else np.ones((len(o.data.vertices), 3))); o.hide_render = True
say('movers lit')

# ---- pack for the TV: header JSON, then per group: position, uv, colour(+wind), index -----------------------------
blob, groups = bytearray(), []
def put(a): 
    while len(blob) % 4: blob.append(0)
    p = len(blob); blob.extend(a.tobytes()); return p
def pack(mesh, light, mover=None, keep=None):
    v, n, uv, c, w, f, fm = mesh.arrays()
    if keep is not None: f, fm = f[keep], fm[keep]
    for name in dict.fromkeys(fm):
        t = f[fm == name]; used, ix = np.unique(t, return_inverse=True); ix = ix.reshape(-1, 3); d = kit.MATERIALS[name]; p, q = v[used], uv[used]; glow = d.get('glow'); lmg = light is None
        colr = c[used] if glow or lmg else c[used] * light[used]; R = float(max(1e-3, np.percentile(colr, 99.9) * 1.02)) if not lmg else 1.0; lo, hi = p.min(0), p.max(0); q = q - np.floor(q.min(0)); um = float(max(1e-3, q.max()))
        pos = ((p - lo) / np.maximum(1e-9, hi - lo) * 65535 + .5).astype(np.uint16); uvq = (q / um * 65535 + .5).astype(np.uint16); cl = np.concatenate([np.sqrt(np.clip(colr / R, 0, 1)), np.clip(w[used], 0, 1)[:, None]], 1).__mul__(255).__add__(.5).astype(np.uint8)
        _, first, back = np.unique(np.concatenate([pos // 2, uvq // 4, cl // 6], 1).astype(np.uint16), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1)     # points that came out the same are stored once
        order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); sel = first[order]; ix = rank[back][ix]; ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]; pos, uvq, cl = pos[sel], uvq[sel], cl[sel]
        g = dict(mat=name, n=len(sel), t=len(ix), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), uvMax=um, range=R, lm=lmg, mover=mover, wide=len(sel) > 65535)
        g['pos'] = put(pos); g['uv'] = put(uvq); g['col'] = put(cl); g['idx'] = put(ix.astype(np.uint32 if g['wide'] else np.uint16)); groups.append(g)
pack(ground, None, keep=KG); pack(static, LS, keep=KS); say(f'hidden parts left out: {(~KS).sum()} of {len(KS)} static and {(~KG).sum()} of {len(KG)} ground triangles.'); say(makers)
for (mv, m), l in zip(movers, LM): pack(m, l, mover=mv['id'])
head = dict(v=1, hole=hole_id, groups=groups, materials={k: {a: b for a, b in d.items()} for k, d in kit.MATERIALS.items() if any(g['mat'] == k for g in groups)}, map=dict(x=x0, z=z0, size=side, range=LR), probe=probe,
    halos=static.halos, emitters=static.emitters, moverFx={mv['id']: dict(halos=m.halos, emitters=m.emitters) for mv, m in movers if m.halos or m.emitters}, sky=W.get('sky'), fog=W.get('fog'), water=W.get('water'), live=W.get('live') or {}, sun=W.get('suns', [None])[0])
hj = json.dumps(head, separators=(',', ':'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else float(o)).encode(); hj += b' ' * (-len(hj) % 4); raw = struct.pack('<I', len(hj)) + hj + bytes(blob)
open(os.path.join(OUT, f'{hole_id}.bin'), 'wb').write(zlib.compress(raw, 9)); say(f'wrote {hole_id}.bin {len(raw) / 1e6:.2f} MB -> {os.path.getsize(os.path.join(OUT, hole_id + ".bin")) / 1e6:.2f} MB packed, {len(groups)} draw groups'); nv = sum(g['n'] for g in groups); say(f"on the TV: {nv} points, {sum(g['t'] for g in groups)} triangles" + (f'  !! over the {kl.BUDGET} point budget' if nv > kl.BUDGET else ''))
os._exit(0)
