"""Inside Haunted Manor (back nine): one room per hole, lamplight against night-blue windows. Laid out like haunted.py; shares its textures and helpers."""
import math, random
import numpy as np
from kitlib import *
from kits import haunted as yard
from kits.haunted import surf, panel, flame, candles, web, IRON

TEXTURES = {'felt': yard.t_felt, 'stone': yard.t_stone, 'rock': yard.t_rock, 'wood': yard.t_wood}
MATERIALS = {
    'felt': dict(tex='felt', clear=True), 'stone': dict(tex='stone'), 'rock': dict(tex='rock'), 'wood': dict(tex='wood'),
    'rug': dict(tex='felt', clear=True, flow=.35),      # flow: the texture creeps along u, this many repeats a second (only for zones with a look)
    'paint': dict(), 'glow': dict(glow=True),
}
def style(ctx):
    felt = dict(mat='felt', tile=1.2)
    return dict(
        surfaces={'felt': felt, 'stone': dict(mat='rock', tile=1.5, tint='#b9c0cc'), 'wood': dict(mat='wood', tile=1.2), 'rug': dict(mat='rug', tint='#c05060')} | {k: felt for k in ('carpet', 'tablecloth', 'parquet', 'bathwater', 'chequer', 'beam')},
        wall=dict(mat='wood', tile=1.1, cap=dict(mat='wood', tile=1.3)), tall=dict(mat='wood', tile=1.6),
        base=dict(floor=-0.3, look=dict(mat='wood', tile=1.1)))
def world(ctx):
    return dict(suns=[dict(dir=[0.55, -0.72, -0.5], color='#b8caff', power=1.7, soft=1.2)], ambient=dict(top='#6a5a70', horizon='#6a5a60', ground='#302420', power=1.0),
                sky=dict(top='#0a0810', mid='#100c18', low='#181222'), fog=dict(color='#181222', near=18, far=60), live=dict(exposure=1.5))
def terrain_height(ctx, p): return np.full(len(np.asarray(p)), -.3)
def terrain(ground, static, ctx):
    x0, z0, x1, z1 = ctx.foot.bounds; static.grid(x0 - 5, z0 - 5, x1 + 5, z1 + 5, 1.0, ctx.ground, 'wood', tile=1.8)
PROPS = {f.__name__: f for f in (candles, web)}
