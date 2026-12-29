"""Modelling toolkit for mini golf worlds. No Blender in here: just meshes, so it is quick to test.

Coordinates are the game's: x right, y UP, -z away from the tee. Ball radius is 0.1, a lane is ~2.6 wide,
walls stand 0.3 high, so a gravestone is ~0.9 tall and a person would be ~2.5.

A Mesh is a bag of vertices with normal, uv, tint (linear albedo colour, multiplied by the texture) and faces
grouped by material name. Every primitive returns nothing and adds to the mesh; use `with m.at(...)` to place groups.
"""
import math, random
import numpy as np

BUDGET = 60000   # points per finished hole; the TV's own browser is the machine to please

TAU = math.tau

def srgb(h):
    """'#rrggbb' -> linear rgb tuple"""
    h = h.lstrip('#')
    return tuple(((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))
def col(c): return srgb(c) if isinstance(c, str) else tuple(c)
def mix(a, b, k): a, b = col(a), col(b); return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))

def rot(rx=0, ry=0, rz=0):
    """Rotation matrix, radians. ry turns clockwise-from-above negative, same as three.js (Y then X then Z order)."""
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z

# ---- value noise (repeatable, any number of points at once) ------------------------------------
def _h(ix, iy, iz, seed):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0
def noise(p, seed=0):
    """p: (N,3) or (N,2) array -> (N,) in 0..1"""
    p = np.asarray(p, float)
    if p.shape[-1] == 2: p = np.concatenate([p, np.zeros(p.shape[:-1] + (1,))], -1)
    i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                r = r + w * _h(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return r
def fbm(p, octaves=4, seed=0):
    p = np.asarray(p, float); s = 0; a = 0.5; t = 0
    for o in range(octaves): s = s + a * noise(p * 2 ** o, seed + o * 17); t += a; a *= 0.5
    return s / t

class Mesh:
    def __init__(self, seed=1):
        self.v, self.n, self.uv, self.c, self.w, self.f, self.fm = [], [], [], [], [], [], []   # f = triangles, fm = material per triangle
        self.count = 0; self.R = np.eye(3); self.T = np.zeros(3); self.S = np.ones(3)
        self.rng = random.Random(seed)
        self.lights, self.halos, self.emitters = [], [], []

    # ---- placing -------------------------------------------------------------------------------
    class _At:
        def __init__(s, m, pos, r, scale): s.m, s.a = m, (pos, r, scale)
        def __enter__(s):
            m = s.m; s.old = (m.R, m.T, m.S); pos, r, sc = s.a; sc = np.ones(3) * sc if np.isscalar(sc) else np.array(sc, float)
            m.T = m.T + m.R @ (m.S * np.array(pos, float)); m.R = m.R @ rot(*r); m.S = m.S * sc; return m
        def __exit__(s, *a): s.m.R, s.m.T, s.m.S = s.old
    def at(self, pos=(0, 0, 0), r=(0, 0, 0), scale=1): return Mesh._At(self, pos, r, scale)
    def _p(self, p): return (np.asarray(p, float) * self.S) @ self.R.T + self.T

    def add(self, v, n, f, mat, tint='#ffffff', uv=None, tile=1.0, vary=0.0, grime=0.0, grain=None, sway=0.0):
        """Raw geometry. v,n (N,3); f triangles or quads. tint: colour, or (N,3) linear array.
        sway: how much the wind moves it live on the TV, 0..1, one number or one per vertex.
        vary: random brightness per call. grime: darkens towards the bottom of the piece. uv None = projected at `tile` units per texture repeat."""
        v = np.asarray(v, float).reshape(-1, 3); n = np.asarray(n, float).reshape(-1, 3); N = len(v)
        t = np.asarray(tint, float) if not isinstance(tint, (str, tuple, list)) else np.tile(col(tint), (N, 1))
        t = t.copy() * (1 + (self.rng.random() * 2 - 1) * vary)
        if grime: k = (v[:, 1] - v[:, 1].min()) / max(1e-6, np.ptp(v[:, 1])); t *= (1 - grime * (1 - np.minimum(1, k * 2.2)) ** 1.5)[:, None]
        if uv is None:
            a = np.abs(n); s = v * self.S; u = np.where((a[:, 1] >= a[:, 0]) & (a[:, 1] >= a[:, 2]), s[:, 0], np.where(a[:, 0] > a[:, 2], s[:, 2], s[:, 0]))
            w = np.where((a[:, 1] >= a[:, 0]) & (a[:, 1] >= a[:, 2]), s[:, 2], s[:, 1])
            if grain == 'x': u, w = w, u           # texture grain runs along v; swap for pieces lying along x
            uv = np.stack([u, w], 1) / tile + [self.rng.random(), self.rng.random()]
        n = (n / self.S) @ self.R.T; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
        self.v.append(self._p(v)); self.n.append(n); self.uv.append(np.asarray(uv, float)); self.c.append(t); self.w.append(np.broadcast_to(np.asarray(sway, float), (N,)))
        V, NN = self.v[-1], self.n[-1]
        T = np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)], int).reshape(-1, 3)
        back = (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * NN[T].sum(1)).sum(1) < 0   # wind every face to match its normals
        T[back] = T[back][:, ::-1]; self.f += (T + self.count).tolist(); self.fm += [mat] * len(T)
        self.count += N

    # ---- primitives ------------------------------------------------------------------------------
    def box(self, size, pos=(0, 0, 0), r=(0, 0, 0), mat='paint', tint='#ffffff', bevel=0.02, **k):
        """Chamfered box centred on pos. size = full (x,y,z)."""
        with self.at(pos, r):
            h = np.array(size, float) / 2; b = min(bevel, *(h * 0.9)); v, n, idx = [], [], {}
            for ax in range(3):
                for s in (-1, 1):
                    for c in range(4):
                        o = [(ax + 1) % 3, (ax + 2) % 3]; sg = [(-1, -1), (1, -1), (1, 1), (-1, 1)][c]; p = np.zeros(3); p[ax] = s * h[ax]
                        for q in (0, 1): p[o[q]] = sg[q] * (h[o[q]] - b)
                        key = [0, 0, 0]; key[ax] = s; key[o[0]] = sg[0]; key[o[1]] = sg[1]
                        idx[(ax, tuple(key))] = len(v); v.append(p); m = np.zeros(3); m[ax] = s; n.append(m)
            f = []
            for ax in range(3):
                o = [(ax + 1) % 3, (ax + 2) % 3]
                for s in (-1, 1):
                    q = []
                    for sg in [(-1, -1), (1, -1), (1, 1), (-1, 1)]: key = [0, 0, 0]; key[ax] = s; key[o[0]] = sg[0]; key[o[1]] = sg[1]; q.append(idx[(ax, tuple(key))])
                    f.append(q if s > 0 else q[::-1])
                if b > 0:                                       # chamfers along this axis
                    for s0 in (-1, 1):
                        for s1 in (-1, 1):
                            K = lambda e: tuple({ax: e, o[0]: s0, o[1]: s1}[i] for i in range(3))
                            q = [idx[(o[0], K(-1))], idx[(o[1], K(-1))], idx[(o[1], K(1))], idx[(o[0], K(1))]]; f.append(q[::-1] if s0 * s1 > 0 else q)
            if b > 0:
                for a in (-1, 1):
                    for c in (-1, 1):
                        for d in (-1, 1): q = [idx[(i, (a, c, d))] for i in range(3)]; f.append(q if a * c * d > 0 else q[::-1])
            self.add(v, n, f, mat, tint, **k)

    def lathe(self, prof, seg=12, pos=(0, 0, 0), r=(0, 0, 0), mat='paint', tint='#ffffff', smooth=True, wobble=0.0, turns=1.0, **k):
        """Spin a profile [(radius, y), ...] listed bottom to top. Radius 0 at an end closes it. Sharp corners (>35 deg) stay crisp."""
        with self.at(pos, r):
            P = [np.array(p, float) for p in prof]; rows = []
            for i in range(len(P) - 1):
                d = P[i + 1] - P[i]; L = np.linalg.norm(d)
                if L > 1e-9: nn = np.array([d[1], -d[0]]) / L; rows.append([i, P[i], P[i + 1], nn])
            v, n, uv, f = [], [], [], []; ph = [self.rng.random() * TAU for _ in range(3)]
            def ring(p, nn, u):
                s = len(v)
                for j in range(seg + 1):
                    a = TAU * turns * j / seg; w = 1 + wobble * (math.sin(a * 2 + ph[0]) + math.sin(a * 3 + p[1] * 5 + ph[1])) / 2
                    v.append((math.sin(a) * p[0] * w, p[1], math.cos(a) * p[0] * w)); n.append((math.sin(a) * nn[0], nn[1], math.cos(a) * nn[0])); uv.append((j / seg * max(1, round(TAU * max(q[0] for q in prof) / k.get('tile', 1.0))), u / k.get('tile', 1.0)))
                return s
            u = 0; prev = None
            for i, (ii, a, b, nn) in enumerate(rows):
                na = nn if prev is None or not smooth or prev @ nn < 0.82 else (nn + prev) / np.linalg.norm(nn + prev)
                nx = rows[i + 1][3] if i + 1 < len(rows) else None; nb = nn if nx is None or not smooth or nx @ nn < 0.82 else (nn + nx) / np.linalg.norm(nn + nx)
                s0 = ring(a, na, u); u += np.linalg.norm(b - a); s1 = ring(b, nb, u); prev = nn
                for j in range(seg):
                    q = [s0 + j, s0 + j + 1, s1 + j + 1, s1 + j]
                    if a[0] < 1e-6: q = [q[0], q[2], q[3]]
                    elif b[0] < 1e-6: q = [q[0], q[1], q[2]]
                    f.append(q)
            k2 = {x: y for x, y in k.items() if x != 'tile'}
            self.add(v, n, f, mat, tint, uv=uv, **k2)
    def cyl(self, r0, r1, h, seg=12, cap=True, **k):
        """Upright cylinder/cone from y=0 to y=h."""
        self.lathe(([(0, 0)] if cap else []) + [(r0, 0), (r1, h)] + ([(0, h)] if cap and r1 > 1e-6 else []), seg, **k)
    def ball(self, r, seg=12, squash=(1, 1, 1), pos=(0, 0, 0), **k):
        m = max(4, seg // 2)
        with self.at(pos, scale=squash): self.lathe([(max(0, r * math.sin(math.pi * i / m)) if 0 < i < m else 0, -r * math.cos(math.pi * i / m)) for i in range(m + 1)], seg, **k)

    def tube(self, path, rad, seg=8, mat='paint', tint='#ffffff', tile=1.0, caps=True, twist=0.0, flat=1.0, **k):
        """Round bar through points: ropes, branches, tentacles, rails. rad: number or one per point. flat<1 squashes it."""
        P = np.array(path, float); N = len(P); R = np.full(N, rad, float) if np.isscalar(rad) else np.array(rad, float)
        T = np.gradient(P, axis=0) if N > 2 else np.tile(P[1] - P[0], (2, 1)); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1))[:, None]
        up = np.array([0, 1.0, 0]) if abs(T[0][1]) < 0.9 else np.array([1.0, 0, 0]); A = np.cross(up, T[0]); A /= np.linalg.norm(A)
        v, n, uv, f = [], [], [], []; u = 0
        for i in range(N):
            A = A - T[i] * (A @ T[i]); A /= np.linalg.norm(A); B = np.cross(T[i], A)
            if i: u += np.linalg.norm(P[i] - P[i - 1])
            for j in range(seg + 1):
                a = TAU * j / seg + twist * u; d = A * math.cos(a) + B * math.sin(a) * flat; v.append(P[i] + d * R[i]); n.append(d); uv.append((j / seg * max(1, round(TAU * R.max() / tile)), u / tile))
        for i in range(N - 1):
            for j in range(seg): a = i * (seg + 1) + j; f.append([a, a + 1, a + seg + 2, a + seg + 1])
        if caps:
            for i, s in ((0, -1), (N - 1, 1)):
                if R[i] < 1e-4: continue
                c = len(v); v.append(P[i]); n.append(T[i] * s); uv.append((0, 0)); b = i * (seg + 1); st = len(v)
                for j in range(seg + 1): v.append(v[b + j]); n.append(T[i] * s); uv.append((0.1, 0.1))
                for j in range(seg): f.append([c, st + j, st + j + 1] if s > 0 else [c, st + j + 1, st + j])
        self.add(v, n, f, mat, tint, uv=uv, **k)

    def prism(self, poly, h, pos=(0, 0, 0), r=(0, 0, 0), mat='paint', tint='#ffffff', bevel=0.02, axis='z', **k):
        """Flat outline [(x,y),...] given thickness h, centred on z (axis='z') or lying flat, thickness up from y=0 (axis='y', outline is x,z)."""
        P = [np.array(p, float) for p in poly]; A = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))
        if A < 0: P = P[::-1]
        N = len(P); inner = []
        for i in range(N):
            a, b, c = P[i - 1], P[i], P[(i + 1) % N]; d1 = (b - a) / np.linalg.norm(b - a); d2 = (c - b) / np.linalg.norm(c - b); n1 = np.array([-d1[1], d1[0]]); n2 = np.array([-d2[1], d2[0]])
            m = n1 + n2; L = m @ n1; inner.append(b + m / max(0.35, L) * bevel)
        tris = earclip(inner); v, n, f = [], [], []; z = h / 2
        for s in (1, -1):
            b = len(v)
            for p in inner: v.append((p[0], p[1], z * s)); n.append((0, 0, s))
            f += [[b + t[0], b + t[1], b + t[2]] if s > 0 else [b + t[2], b + t[1], b + t[0]] for t in tris]
        for i in range(N):
            a, c = P[i], P[(i + 1) % N]; ia, ic = inner[i], inner[(i + 1) % N]; d = (c - a) / np.linalg.norm(c - a); o = (d[1], -d[0], 0); b = len(v); zz = z - bevel
            for p, zc in ((a, -zz), (c, -zz), (c, zz), (a, zz)): v.append((p[0], p[1], zc)); n.append(o)
            f.append([b, b + 1, b + 2, b + 3])
            if bevel > 0:
                for s in (1, -1):
                    e = len(v); m = np.array([o[0], o[1], s]) / math.sqrt(2)
                    for p, zc in ((a, zz * s), (c, zz * s), (ic, z * s), (ia, z * s)): v.append((p[0], p[1], zc)); n.append(m)
                    f.append([e, e + 1, e + 2, e + 3] if s > 0 else [e + 3, e + 2, e + 1, e])
        if axis == 'y':
            with self.at(pos, r): 
                with self.at((0, h / 2, 0), (math.pi / 2, 0, 0)): self.add([(x, y, c) for x, y, c in v], n, f, mat, tint, **k)
        else:
            with self.at(pos, r): self.add(v, n, f, mat, tint, **k)

    def blob(self, r, sub=2, rough=0.25, freq=1.5, squash=(1, 1, 1), pos=(0, 0, 0), rotY=0, mat='paint', tint='#ffffff', tint2=None, flat=False, seed=None, **k):
        """Lumpy ball: rocks (flat=True for chiselled faces), bushes, treetops, clouds. tint2 colours the tops."""
        V, F = icosphere(sub); s = self.rng.randrange(9999) if seed is None else seed; d = V * (1 + (fbm(V * freq + s, 3, s) - 0.5) * 2 * rough)[:, None] * r * np.array(squash)
        fn = np.cross(d[F[:, 1]] - d[F[:, 0]], d[F[:, 2]] - d[F[:, 0]]); vn = np.zeros_like(d)
        for i in range(3): np.add.at(vn, F[:, i], fn)
        if flat: d, vn, F = d[F].reshape(-1, 3), np.repeat(fn, 3, axis=0), np.arange(len(F) * 3).reshape(-1, 3)
        vn /= np.maximum(1e-12, np.linalg.norm(vn, axis=1))[:, None]; t = np.tile(col(tint), (len(d), 1))
        if tint2 is not None: q = np.clip(vn[:, 1:2] * 0.9 + 0.15, 0, 1); t = t * (1 - q) + np.array(col(tint2)) * q
        with self.at(pos, (0, rotY, 0)): self.add(d, vn, F.tolist(), mat, t, **k)

    def leaf(self, pts, width, mat='leaf', tint='#ffffff', tint2=None, fold=0.25, up=(0, 1, 0), sway=0.0, **k):
        """Two-sided leaf or cloth strip along points; width = one number per point. For palm fronds, grass, flags, webs."""
        P = np.array(pts, float); W = np.broadcast_to(width, (len(P),)); T = np.gradient(P, axis=0); S = np.cross(T, up); S /= np.maximum(1e-9, np.linalg.norm(S, axis=1))[:, None]; U = np.cross(S, T); U /= np.maximum(1e-9, np.linalg.norm(U, axis=1))[:, None]
        v, f = [], []
        for i in range(len(P)): v += [P[i] - S[i] * W[i] / 2 - U[i] * W[i] * fold, P[i], P[i] + S[i] * W[i] / 2 - U[i] * W[i] * fold]
        for i in range(len(P) - 1): a = i * 3; f += [[a, a + 1, a + 4, a + 3], [a + 1, a + 2, a + 5, a + 4]]
        n = np.repeat(U, 3, axis=0); c = np.tile(col(tint), (len(v), 1))
        if tint2 is not None: q = np.repeat(np.linspace(0, 1, len(P)), 3)[:, None]; c = c * (1 - q) + np.array(col(tint2)) * q
        self.add(v, n, f, mat, c, sway=np.repeat(np.linspace(0, 1, len(P)) ** 1.5 * sway, 3), **k)

    def grid(self, x0, z0, x1, z1, step, height, mat='ground', tint='#ffffff', tint_fn=None, keep=None, tile=2.0):
        """Terrain sheet. height(xz array)->y array; tint_fn(xyz, normal)->(N,3); keep(xz centres)->bool mask of cells to keep."""
        xs = np.arange(x0, x1 + step / 2, step); zs = np.arange(z0, z1 + step / 2, step); X, Z = np.meshgrid(xs, zs); p = np.stack([X.ravel(), Z.ravel()], 1); y = height(p); e = 0.05
        n = np.stack([-(height(p + [e, 0]) - height(p - [e, 0])) / (2 * e), np.ones(len(p)), -(height(p + [0, e]) - height(p - [0, e])) / (2 * e)], 1); n /= np.linalg.norm(n, axis=1)[:, None]
        v = np.stack([p[:, 0], y, p[:, 1]], 1); w = len(xs); q = np.array([[j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1] for j in range(len(zs) - 1) for i in range(w - 1)])
        if keep is not None: q = q[keep(p[q].mean(axis=1))]
        used = np.unique(q); m = np.full(len(p), -1); m[used] = np.arange(len(used)); v, n, q = v[used], n[used], m[q]
        self.add(v, n, q.tolist(), mat, tint_fn(v, n) if tint_fn else tint, uv=v[:, [0, 2]] / tile)

    # ---- light ---------------------------------------------------------------------------------------
    def light(self, pos, color, power, radius=0.12):
        """Baked lamp (costs nothing on the TV). power ~ 8 candle, 25 lantern, 80 bonfire."""
        self.lights.append(dict(pos=self._p([pos])[0].tolist(), color=col(color), power=power, radius=radius))
    def halo(self, pos, color, size=0.8, flicker=0.25):
        """Soft glow drawn live on the TV around a flame or window."""
        self.halos.append(dict(pos=self._p([pos])[0].tolist(), color=col(color), size=size, flicker=flicker))
    def emitter(self, kind, pos, **k):
        """Live particles, e.g. 'smoke','embers','drip','splash','fireflies'. See stage.js."""
        self.emitters.append(dict(kind=kind, pos=self._p([pos])[0].tolist(), **k))

    def arrays(self):
        if not self.v: return None
        return np.concatenate(self.v), np.concatenate(self.n), np.concatenate(self.uv), np.concatenate(self.c), np.concatenate(self.w), np.array(self.f), np.array(self.fm)

def icosphere(sub):
    t = (1 + 5 ** .5) / 2; V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = [np.array(v) / np.linalg.norm(v) for v in V]
    for _ in range(sub):
        mid, G = {}, []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid: p = V[a] + V[b]; V.append(p / np.linalg.norm(p)); mid[k] = len(V) - 1
            return mid[k]
        for a, b, c in F: x, y, z = m(a, b), m(b, c), m(c, a); G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G
    return np.array(V), np.array(F)

def earclip(P):
    P = [np.asarray(p, float) for p in P]; idx = list(range(len(P))); out = []; cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); guard = 0
    while len(idx) > 3 and guard < 9999:
        guard += 1; done = False
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]
            if cr(P[a], P[b], P[c]) <= 1e-12: continue
            if any(cr(P[a], P[b], P[q]) >= -1e-12 and cr(P[b], P[c], P[q]) >= -1e-12 and cr(P[c], P[a], P[q]) >= -1e-12 for q in idx if q not in (a, b, c)): continue
            out.append((a, b, c)); idx.pop(i); done = True; break
        if not done: idx.pop(0)
    if len(idx) == 3: out.append(tuple(idx))
    return out

# ---- tiling textures (numpy images, linear 0..1, shape (n,n,3)) ----------------------------------------
def tnoise(n, cells, seed=0, octaves=4):
    """Seamless noise image in 0..1. cells = blobs across (int or (x, y))."""
    cx, cy = (cells, cells) if np.isscalar(cells) else cells; out = np.zeros((n, n)); a, t = 0.5, 0; rng = np.random.default_rng(seed)
    for o in range(octaves):
        gx, gy = cx * 2 ** o, cy * 2 ** o
        if max(gx, gy) > n // 2: break
        g = rng.random((gy, gx)); x = np.arange(n) / n * gx; y = np.arange(n) / n * gy; ix, iy = x.astype(int), y.astype(int); fx, fy = x - ix, y - iy; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        r = lambda j, i: g[np.ix_(j % gy, i % gx)]
        out += a * ((r(iy, ix) * (1 - fx) + r(iy, ix + 1) * fx) * (1 - fy)[:, None] + (r(iy + 1, ix) * (1 - fx) + r(iy + 1, ix + 1) * fx) * fy[:, None]); t += a; a *= 0.5
    return out / t
def ramp(k, *stops):
    """Map 0..1 image through colours: ramp(img, '#000', '#fff') or with positions ramp(img, (0,'#..'), (.3,'#..'), (1,'#..'))"""
    s = [(i / (len(stops) - 1), c) for i, c in enumerate(stops)] if isinstance(stops[0], str) else list(stops); xs = [p for p, _ in s]; cs = np.array([col(c) for _, c in s])
    return np.stack([np.interp(k, xs, cs[:, i]) for i in range(3)], -1)
def bricks(n, rows, cols, gap=0.06, offset=0.5, seed=0, jitter=0.0):
    """Returns (edge 0 at mortar..1 inside, id 0..1 random per brick) for stone blocks, planks (cols=1, offset=0), tiles, shingles."""
    rng = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n; r = (y * rows).astype(int); fy = y * rows - r; sh = (r % 2) * offset + rng.random(rows)[r] * jitter; u = (x * cols + sh) % cols; c = u.astype(int); fx = u - c
    d = np.minimum(np.minimum(fx, 1 - fx) / cols, np.minimum(fy, 1 - fy) / rows) * max(rows, cols); return np.clip(d / gap, 0, 1), rng.random((rows, cols))[r, c]
