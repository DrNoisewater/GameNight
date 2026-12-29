"""Haunted Manor kit: graveyard and gardens by moonlight (front), candlelit rooms (back)."""
import math
import numpy as np
from kitlib import *

# ---- textures: fn(size) -> linear image. Neutral-ish; colour mostly comes from tints --------------------------------
def t_felt(n):
    f = tnoise(n, 128, 1, 2) * .5 + tnoise(n, 24, 2, 3) * .5
    return ramp(f, (0, '#3d7a4d'), (.5, '#4f9660'), (1, '#64ad72'))
def t_grass(n):
    b = tnoise(n, (150, 40), 3, 2); c = tnoise(n, 7, 4, 4)
    return ramp(b * .6 + c * .4, (.1, '#1d2a1b'), (.5, '#354a2c'), (.8, '#556b3a'))
def t_stone(n):
    e, i = bricks(n, 4, 2, .07, .5, 5); q = tnoise(n, 20, 6, 4)
    return ramp(q * .55 + i * .25 + .1, '#5d6470', '#8f97a3', '#b4bac2') * (.35 + .65 * e)[..., None]
def t_rock(n):
    q = tnoise(n, 9, 7, 5); return ramp(q, (.2, '#5f6671'), (.55, '#8b929d'), (.85, '#b9bec6'))
def t_wood(n):
    e, i = bricks(n, 1, 5, .05, 0, 8); g = tnoise(n, (70, 5), 9, 3)
    return ramp(g * .6 + i * .4, '#3c2a20', '#6b4b36', '#8f6a4b') * (.3 + .7 * e)[..., None]
TEXTURES = {'felt': t_felt, 'grass': t_grass, 'stone': t_stone, 'rock': t_rock, 'wood': t_wood}

# tex: texture name; clear: keep ground mist thin here (playing surfaces); glow: shines by itself; double: visible from both sides; alpha: see-through 0..1
MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'grass': dict(tex='grass'), 'stone': dict(tex='stone'), 'rock': dict(tex='rock'), 'wood': dict(tex='wood'),
    'paint': dict(), 'iron': dict(), 'leaf': dict(double=True), 'glow': dict(glow=True), 'spirit': dict(glow=True, alpha=.55, double=True),
}

def style(ctx):
    return dict(
        surfaces={'felt': dict(mat='felt', tile=1.2), 'stone': dict(mat='rock', tile=1.5, tint='#b9c0cc'), 'sand': dict(mat='grass', tile=1, tint='#a08a70')},
        wall=dict(mat='stone', tile=1.1, tint='#c3c9d6', cap=dict(mat='rock', tile=1.3, tint='#d5dbe6')),
        base=dict(floor=-0.3, look=dict(mat='stone', tile=1.1, tint='#9aa1ad')))

def world(ctx):
    """Light for baking (suns, ambient, lamps come from props) and the look of the sky, fog and air on the TV."""
    return dict(
        # dir = the way the light travels. Key light comes over the player's left shoulder so props face the camera lit; the second is a rim from the moon.
        suns=[dict(dir=[0.62, -0.72, -0.42], color='#b4c8ff', power=1.5, soft=1.2), dict(dir=[-0.5, -0.5, 0.75], color='#8fa6ff', power=0.7, soft=3)],
        ambient=dict(top='#3a56a0', horizon='#4a4c92', ground='#141a30', power=0.6),
        sky=dict(top='#050a1e', mid='#152453', low='#3d4585', glow='#7f86c9', stars=1, moon=dict(dir=[0.55, 0.42, -0.72], size=0.07, color='#f4f1dc')),
        fog=dict(color='#2a3266', near=16, far=75),
        live=dict(exposure=1.7, mist=dict(y=0.0, height=.35, color='#7486c8', amount=0.3), fireflies=dict(n=26, color='#b9ff9a', y=[.3, 1.6])))

def terrain_height(ctx, p):
    d = ctx.dist(p); k = np.clip((d - .5) / 7, 0, 1)
    return -0.16 + k * k * 1.6 * (fbm(p * .16, 3, 11) - .25) * 2 + .06 * (fbm(p * .9, 2, 5) - .5) * np.clip(d, 0, 1)
def terrain(ground, static, ctx):
    x0, z0, x1, z1 = ctx.foot.bounds
    def tint(v, n): return np.array(col('#ffffff')) * (.55 + .8 * fbm(v[:, [0, 2]] * .35, 3, 21))[:, None] * np.array([1, 1.02, .95])
    ground.grid(x0 - 7, z0 - 7, x1 + 7, z1 + 7, .35, ctx.ground, 'grass', tint_fn=tint, tile=1.6, keep=lambda c: ctx.dist(c) > -1)
    # the far land tucks in under the near land so no gap shows
    inside = lambda p, m: np.minimum(np.minimum(p[:, 0] - x0 + m, x1 + m - p[:, 0]), np.minimum(p[:, 1] - z0 + m, z1 + m - p[:, 1]))
    far = lambda c: inside(c, 4.5) < 0
    static.grid(math.floor(x0 - 60), math.floor(z0 - 60), x1 + 60, z1 + 45, 2.5, lambda p: ctx.ground(p) - .5 * np.clip(inside(p, 7.5), 0, 1), 'grass', tint_fn=tint, tile=1.6, keep=far)

# ---- props: fn(mesh, **options). Movers also get mover={...} from the course file; match its size -----------------------
def gravestone(m, mover=None, w=.68, h=.95, d=.2, tint='#aeb6c4', cracked=False):
    top = [(-w / 2, -h * .5)] + [(w / 2 * math.cos(a), h * .22 + w / 2 * math.sin(a) * .62) for a in np.linspace(0, math.pi, 11)][::1][::-1] + [(w / 2, -h * .5)]
    m.prism(top, d, mat='rock', tint=tint, bevel=.03, tile=.9, grime=.55)
    m.box((w * 1.25, .12, d * 2), (0, -h * .5 + .04, 0), mat='rock', tint=mix(tint, '#5d6b58', .5), bevel=.025)
    for i, k in enumerate((.42, .5, .34)): m.box((w * k, .035, .02), (0, h * (.18 - i * .13), d / 2), mat='paint', tint='#3a4150', bevel=.004)
def gravecross(m, mover=None, tint='#a7afbd'):
    m.box((.17, 1.0, .17), (0, .02, 0), mat='rock', tint=tint, bevel=.03, grime=.55); m.box((.6, .17, .16), (0, .22, 0), mat='rock', tint=tint, bevel=.03); m.box((.46, .16, .4), (0, -.4, 0), mat='rock', tint=mix(tint, '#5d6b58', .4), bevel=.03)
def lantern(m, h=1.5, color='#ffb45a', power=26):
    m.tube([(0, 0, 0), (0, h * .7, 0), (0, h, 0), (.12, h + .16, 0), (.32, h + .14, 0)], [.045, .035, .03, .025, .02], 6, 'iron', '#2a2d38')
    with m.at((.32, h - .1, 0)):
        m.cyl(.09, .09, .02, 6, mat='iron', tint='#2a2d38'); m.cyl(.065, .075, .16, 6, mat='glow', tint=[c * 3 for c in col(color)], pos=(0, .02, 0)); m.cyl(.12, .02, .09, 6, mat='iron', tint='#2a2d38', pos=(0, .18, 0))
        m.light((0, .1, 0), color, power); m.halo((0, .1, 0), color, 1.3, .3)
def cryptgate(m, mover=None):
    for i in range(6): m.tube([(.05 + i * .14, -.45, 0), (.05 + i * .14, .4 + .06 * math.sin(i / 5 * math.pi), 0)], .02, 5, 'iron', '#5a6274')
    for y in (-.36, 0, .32): m.box((.76, .04, .035), (.4, y, 0), mat='iron', tint='#5a6274', bevel=.008)
def ghost(m, mover=None):
    prof = [(.36, -.5), (.33, -.25), (.31, .05), (.3, .25), (.24, .42), (.12, .52), (0, .55)]
    m.lathe(prof, 16, mat='spirit', tint=[.55, .8, 1.25], wobble=.12)
    for x in (-.11, .11): m.ball(.05, 8, (1, 1.5, .6), (x, .28, .27), mat='paint', tint='#05070f')
    m.ball(.06, 8, (1, 1.4, .5), (0, .1, .3), mat='paint', tint='#05070f'); m.halo((0, .1, 0), '#8fc4ff', 1.9, .1)
PROPS = {k: v for k, v in globals().items() if callable(v) and k in ('gravestone', 'gravecross', 'lantern', 'cryptgate', 'ghost')}
