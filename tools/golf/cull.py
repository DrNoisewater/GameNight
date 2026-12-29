"""Leaves out what the TV camera can never see (backs of trees, undersides, things buried in the ground), so the TV has less to draw.
Cameras are sampled from every place stage.js can put one: behind a ball anywhere on the course, the opening sweep, the slow orbit, the top view."""
import math
import numpy as np, shapely

def cameras(H, play):
    x0, z0, x1, z1 = play.bounds; cx, cz, span = (x0 + x1) / 2, (z0 + z1) / 2, max(x1 - x0, z1 - z0); C = []
    g = [(x, z) for x in np.arange(x0 + .4, x1, 1.5) for z in np.arange(z0 + .4, z1, 1.5)]; g = [p for p in g if play.contains(shapely.Point(p))] + [tuple(H['tee']), tuple(H['cup'])]
    y = max(H['cupY'], H['teeY'], 0)
    for x, z in g:
        for k in range(8):
            a = k * math.pi / 4 + (x + z); back = 2.9 if k % 2 else 4.2; C.append((x + math.sin(a) * back, y * .7 + (1.45 if k % 2 else 2.2), z + math.cos(a) * back))
    cup, tee = H['cup'], H['tee']; A = np.array([cup[0] + (cup[0] - cx) * .55 + 1.5, H['cupY'] + 2.2, cup[1] + (cup[1] - cz) * .4 - .5]); B = np.array([cx, span * .5 + 2.5, cz + span * .35]); D = np.array([tee[0], H['teeY'] + 1.6, tee[1] + 3])
    C += [tuple(A * (1 - u) ** 2 + 2 * B * u * (1 - u) + D * u * u) for u in np.linspace(0, 1, 14)]                                      # the opening sweep
    C += [(cx + math.sin(a) * span * .75, span * .42 + 2, cz + math.cos(a) * span * .75) for a in np.linspace(0, math.tau, 32, False)]      # scorecard and results
    C += [(cx, span * 1.12 + 3, cz + .5)]
    return np.array(C, np.float32)

def visible(meshes, cams, materials):
    """meshes: [(vertices, triangles, material name per triangle)]. Returns one keep-mask per mesh."""
    from embreex import rtcore_scene as rs
    from embreex.mesh_construction import TriangleMesh
    V = np.concatenate([v[f] for v, f, _ in meshes]).astype(np.float32); M = np.concatenate([m for *_, m in meshes]); n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); area = np.linalg.norm(n, axis=1); n /= np.maximum(area, 1e-12)[:, None]
    two = np.array([bool(materials[m].get('double')) for m in M]); clear = np.array([materials[m].get('alpha') is not None for m in M]); solid = np.where(~clear)[0]
    scene = rs.EmbreeScene(); TriangleMesh(scene, V[solid]); c = V.mean(1); pts = np.stack([c] + [c + (V[:, k] - c) * .86 for k in range(3)] + [c + ((V[:, k] + V[:, (k + 1) % 3]) / 2 - c) * .86 for k in range(3)], 1)
    keep = clear.copy(); rng = np.random.default_rng(3); cams = cams[rng.permutation(len(cams))]
    for cam in cams:
        left = np.where(~keep)[0]; d = cam - c[left]; left = left[two[left] | ((d * n[left]).sum(1) > -1e-3 * np.linalg.norm(d, axis=1))]       # facing this camera
        if not len(left): continue
        big = area[left] > .02                                                                                                            # small ones: middle only, then corners for the rest
        for sub, ks in ((left, (0,)), (left[big], (1, 2, 3, 4, 5, 6))):
            for k in ks:
                sub = sub[~keep[sub]]
                if not len(sub): break
                p = pts[sub, k]; ray = p - cam; L = np.linalg.norm(ray, axis=1); ray /= L[:, None]
                o = scene.run(np.repeat(cam[None], len(sub), 0).astype(np.float32), ray.astype(np.float32), output=1); hit = o['primID']; far = o['tfar']; ok = (hit < 0) | (far > L * .997 - .012)
                h = solid[np.maximum(hit, 0)]; ok |= (hit >= 0) & ~two[h] & ((ray * n[h]).sum(1) > 0)                                       # the TV draws only front faces, so a back face hides nothing
                keep[sub[ok]] = True
    out, i = [], 0
    for v, f, _ in meshes: out.append(keep[i:i + len(f)]); i += len(f)
    return out
