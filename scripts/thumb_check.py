"""Check that a frame's marks (cuts, stitches, dots, hatching, bristle tracks, burin lines, pixels)
still read at thumbnail size, the size most people first see an animation at.

    python3 scripts/thumb_check.py frame.png                  # writes frame_thumbs.png beside it, prints the numbers
    python3 scripts/thumb_check.py frame.png -o sheet.png --crop .1,.1,.4,.4   # crop box in 0..1 of the frame
    python3 scripts/thumb_check.py a.png b.png ...            # one line per frame (sheet per frame)
    python3 scripts/thumb_check.py frame.png --json           # numbers as JSON

Sheet: the frame scaled to 200, 160 and 96 px (box filter, as a feed or chat would), then the 160 px
thumbnail blown up 3x (nearest neighbour, so you see exactly the pixels a viewer gets) and the same
region of the full frame, so you can tell a mark that survives from one that turned to mush.

Numbers (luminance, measured only where something is drawn: pixels that differ from the most common colour):
  legibility  share of the frame's mark detail that survives at 160 px. Mark band = the image minus its blur at
              ~1 thumbnail pixel (sigma 1 px at 160, 4 px at 640). At 160 px only marks that survive the downscale
              are left in it; at full size (normalised to 640) it also holds everything finer. Fine hatching, small
              stitches and tiny dots average to grey at 160 px and score low; bold marks keep their contrast.
              PASS >= 0.60, weak 0.55-0.60, FAIL below.
  texture     the mark-band contrast left at 160 px (RMS, 0..1 luminance). Flat fills keep legibility (they had no
              detail to lose) but have little texture, so this guards the other failure, clip-art. PASS >= 0.07.
              Cut paper is the exception: its marks are flat facets and shade, so judge it by legibility and by eye.
A frame passes when both pass (exit code 0 only if every frame passes).
Calibrated on the eight kits' props sheets (640 px renders, kits/README.md): the old fine-mark sheets scored
legibility 0.50-0.69 (engraving 0.50, risograph 0.58, pencil 0.60, block print 0.55); after the mark rule they score
0.55-0.75, and by eye a sheet at 0.60+ shows separate marks at 160 px while one under 0.55 reads as tone.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, binary_dilation

SIZES = (200, 160, 96)
LEGIBLE, WEAK, TEXTURE = 0.60, 0.55, 0.07


LUM = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def drawn_mask(t):
    """Where something is drawn, on the 160 px thumbnail: differs from the ground."""
    bl = np.stack([gaussian_filter(t[..., c], 1.0) for c in range(3)], -1)
    # the ground = the most common colour (paper, fabric, card, screen), so frames, vignettes and borders don't count
    q = np.round(bl * 15).reshape(-1, 3).astype(np.int32)
    keys, counts = np.unique(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2], return_counts=True)
    k = keys[counts.argmax()]
    ground = bl.reshape(-1, 3)[(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]) == k].mean(0)
    return binary_dilation(np.abs(bl - ground).sum(-1) > .12, iterations=1)


def measure(full):
    """Mark-band contrast at 160 px (texture) and its share of the same band at full size (legibility).
    The band is detail finer than ~1 thumbnail pixel of blur (sigma 1 px at 160, 4 px at 640): single marks,
    outlines, cut edges. At full size it also holds everything finer than a thumbnail pixel; at 160 px only what
    survives the downscale is left. Fine marks lose most of it, bold marks keep it."""
    t = np.asarray(full.resize((160, 160 * full.height // full.width), Image.BOX), dtype=np.float32) / 255
    m = drawn_mask(t)
    if m.mean() < 0.01:
        m[:] = True
    g = t @ LUM
    hp = g - gaussian_filter(g, 1.0)
    e160 = float(np.sqrt((hp[m] ** 2).mean()))
    F = np.asarray(full.resize((640, 640 * full.height // full.width), Image.BOX), dtype=np.float32) / 255 @ LUM
    hpF = F - gaussian_filter(F, 4.0)
    mF = np.asarray(Image.fromarray(m.astype(np.uint8) * 255).resize((F.shape[1], F.shape[0]), Image.NEAREST)) > 0
    efull = float(np.sqrt((hpF[mF] ** 2).mean())) + 1e-6
    leg = e160 / efull
    verdict = 'PASS' if leg >= LEGIBLE and e160 >= TEXTURE else ('weak' if leg >= WEAK and e160 >= TEXTURE * .8 else 'FAIL')
    return {'legibility': round(leg, 3), 'texture': round(e160, 3), 'drawn': round(float(m.mean()), 3), 'verdict': verdict}


def sheet(full, out, crop, res):
    W, H = full.size
    thumbs = [full.resize((s, s * H // W), Image.BOX) for s in SIZES]
    t160 = thumbs[1]
    x0, y0, x1, y1 = crop
    c160 = t160.crop((int(x0 * 160), int(y0 * t160.height), int(x1 * 160), int(y1 * t160.height)))
    big = c160.resize((c160.width * 3, c160.height * 3), Image.NEAREST)
    fc = full.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))).resize(big.size, Image.LANCZOS)
    pad = 10
    top_h = max(t.height for t in thumbs)
    Wd = max(sum(t.width for t in thumbs) + pad * 4, big.width * 2 + pad * 3)
    Hd = top_h + big.height + pad * 3 + 16
    S = Image.new('RGB', (Wd, Hd), (128, 128, 128))
    x = pad
    for t in thumbs:
        S.paste(t, (x, pad)); x += t.width + pad
    S.paste(big, (pad, top_h + pad * 2)); S.paste(fc, (big.width + pad * 2, top_h + pad * 2))
    d = ImageDraw.Draw(S)
    d.text((pad, Hd - 16), f"200/160/96 px · 160 px crop x3 | full crop   legibility {res['legibility']}  texture {res['texture']}  {res['verdict']}", fill=(255, 255, 255))
    S.save(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('frames', nargs='+')
    ap.add_argument('-o', '--out', help='sheet path (one frame only); default <frame>_thumbs.png')
    ap.add_argument('--crop', default='.3,.3,.7,.7', help='x0,y0,x1,y1 in 0..1 for the 3x crop')
    ap.add_argument('--no-sheet', action='store_true')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    crop = tuple(float(v) for v in a.crop.split(','))
    rows = {}
    for f in a.frames:
        full = Image.open(f).convert('RGB')
        res = measure(full)
        rows[f] = res
        if not a.no_sheet:
            out = a.out if (a.out and len(a.frames) == 1) else os.path.splitext(f)[0] + '_thumbs.png'
            sheet(full, out, crop, res)
        if not a.json:
            print(f"{res['verdict']:4}  legibility {res['legibility']:.3f}  texture {res['texture']:.3f}  drawn {res['drawn']:.2f}  {f}")
    if a.json:
        print(json.dumps(rows, indent=1))
    sys.exit(0 if all(r['verdict'] == 'PASS' for r in rows.values()) else 1)


if __name__ == '__main__':
    main()
