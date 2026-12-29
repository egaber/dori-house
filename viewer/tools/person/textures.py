"""Colours and maps for the person in the house, from the cached Rocketbox pictures (MIT).

Run after `node tools/person/build.mjs`. Needs numpy and Pillow. The clothes get their own
colours, the hands the tone of the face, and the three grey maps become one: red marks skin,
green is roughness, blue marks knitted wool.
"""
import os
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

cache = Path(os.environ.get('DORI_PERSON_CACHE', Path(tempfile.gettempdir()) / 'dori-person' / 'raw'))
assets = Path(__file__).resolve().parents[2] / 'src' / 'assets'
N = 2048
luma = np.array([.2126, .7152, .0722])


def read(name, mode='RGB'):
    return Image.open(cache / f'm003_{name}.tga').convert(mode)


def linear(a):
    a = a / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def display(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255


def region(*polygons, soft=2.0):
    """Mask from outlines in atlas coordinates, 0 to 1 from the upper left."""
    m = Image.new('L', (N, N))
    draw = ImageDraw.Draw(m)
    for p in polygons:
        draw.polygon([(x * N, y * N) for x, y in p], fill=255)
        draw.polygon([((1 - x) * N, y * N) for x, y in p], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(soft)), float)[..., None] / 255


def dye(c, mask, colour, contrast=1.0):
    """New colour for a cloth, keeping its folds, seams and weave."""
    tone = c @ luma
    middle = np.average(tone, weights=mask[..., 0] + 1e-9)
    new = linear(np.array(colour, float)) * (np.maximum(tone, 1e-5) / middle)[..., None] ** contrast
    return c * (1 - mask) + new * mask


def save(a, name, size, quality):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))
    if size != im.width:
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    path = assets / f'person-{name}.webp'
    im.save(path, quality=quality, method=6)
    print(f'{path.name} {size} px, {path.stat().st_size / 1024:.0f} KB')


jumper = region([(.32, .05), (.68, .05), (.68, .85), (.32, .85)],
                [(0, .425), (.115, .425), (.32, .505), (.32, .53), (.224, .80), (.224, .8365), (0, .8365)])
shirt = region([(.468, .427), (.532, .427), (.541, .450), (.538, .463), (.5, .497), (.462, .463), (.459, .450)], soft=2)
trousers = region([(0, 0), (.31, 0), (.31, .462), (.27, .462), (.19, .437), (.115, .43), (.05, .44), (0, .462)])
hands = region([(0, .8375), (.226, .8375), (.255, .875), (.222, .925), (.205, 1), (0, 1)], soft=3)
shoes = region([(.226, .845), (.33, .84), (.42, .96), (.42, 1), (.205, 1), (.222, .93)])
soles = region([(.24, .73), (.33, .73), (.33, .86), (.24, .86)], soft=6)

colour = linear(np.asarray(read('body_color'), float))
head = linear(np.asarray(read('head_color'), float))
at = lambda x, y, X, Y: (slice(int(y * N), int(Y * N)), slice(int(x * N), int(X * N)))
face = head[at(.40, .32, .60, .38)].reshape(-1, 3)
palm = colour[at(.05, .86, .20, .95)].reshape(-1, 3)

jumper = jumper * (1 - shirt)
colour = dye(colour, jumper, (74, 92, 98), 1.12)
colour = dye(colour, shirt, (206, 203, 196), .6)
colour = dye(colour, trousers, (72, 70, 71), .92)
colour = colour * (1 - hands) + colour * hands * (np.median(face, 0) * .90 / np.median(palm, 0))
colour = colour * (1 - soles) + linear(np.array([44., 40, 37])) * soles
save(display(colour), 'body', 2048, 80)
# The black field around the pictures would shine through at the seams of smaller copies.
crown = np.zeros((N, N, 1))
crown[:int(.56 * N)] = 1
dark = np.clip((.11 - (head @ luma)[..., None]) / .05, 0, 1) * crown


def strands_of(c, mask):
    """More light and shade between the strands, so that hair does not look like a cap."""
    soft = np.stack([np.asarray(Image.fromarray(np.clip(display(c[..., k]), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), float) for k in range(3)], 2)
    base = np.maximum(linear(soft), 2e-3)
    return c * (1 - mask) + np.clip(base * 1.22 * (np.maximum(c, 2e-4) / base) ** 1.45, 0, .5) * mask


save(display(strands_of(head, dark)), 'head', 2048, 84)
for part in ('body', 'head'):
    save(read(f'{part}_normal'), f'{part}-normal', 1024, 88)

gloss = np.asarray(read('body_specular').convert('L'), float)[..., None] / 150
rough = .74 - .3 * gloss
rough = rough * (1 - jumper) + (.93 - .1 * gloss) * jumper
rough = rough * (1 - trousers) + (.88 - .2 * gloss) * trousers
rough = rough * (1 - hands) + (.60 - .2 * gloss) * hands
rough = rough * (1 - shoes) + (.50 - .3 * gloss) * shoes
save(np.concatenate([hands, np.clip(rough, .05, 1), jumper], 2) * 255, 'body-maps', 512, 86)

gloss = np.asarray(read('head_specular').convert('L'), float)[..., None] / 150
eyes = np.zeros((N, N, 1))
eyes[at(.20, .83, .36, 1)] = 1
mouth = np.zeros((N, N, 1))
mouth[at(0, .58, .20, 1)] = 1
tone = (head @ luma)[..., None]
skin = np.clip((tone - .075) / .06, 0, 1) * (1 - eyes) * (1 - mouth)
skin = np.asarray(Image.fromarray((skin[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), float)[..., None] / 255
rough = (.60 - .27 * gloss) * skin + .86 * (1 - skin)
rough = rough * (1 - eyes - mouth) + .10 * eyes + .32 * mouth
save(np.concatenate([skin, np.clip(rough, .05, 1), eyes], 2) * 255, 'head-maps', 512, 88)

# Loose strands. Spread their colour into the gaps, or a dark rim shows around every curl.
hair = read('opacity_color', 'RGBA')
alpha = hair.getchannel('A')
weight = np.asarray(alpha, float)[..., None] / 255
levels = [(np.asarray(hair.convert('RGB'), float) * weight, weight)]
while levels[-1][0].shape[0] > 1:
    levels.append(tuple(a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).mean((1, 3)) for a in levels[-1]))
colours, known = levels.pop()
while levels:
    c, k = levels.pop()
    wide = (colours / np.maximum(known, 1e-6)).repeat(2, 0).repeat(2, 1)
    colours, known = c + wide * (1 - k), np.ones_like(k)
colours = display(strands_of(linear(np.clip(colours, 0, 255)), np.ones((N, N, 1))))
strands = Image.fromarray(np.clip(colours, 0, 255).astype(np.uint8))
strands.putalpha(alpha)
save(strands, 'hair', 1024, 82)
