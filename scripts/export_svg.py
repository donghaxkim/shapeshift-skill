"""The transformed logo as an SVG: the themed mark at the hold, for avatars, decks, Figma and print.

    python3 scripts/export_svg.py piece.html --hold 3.4 --out brand-occasion.svg [--mode auto|flat|traced]

flat    (preferred) calls the page's window.__svg(t): a clean vector the page builds from the exact mark
        (L.svgPath(), fill-rule evenodd, uniform transform only) plus the occasion's shapes as plain paths.
traced  films the hold frame (--size px) and traces it into colour vector shapes (vtracer). It keeps the
        medium's look but is heavy and only approximates edges: say so in the delivery note.
auto    flat when the page defines window.__svg, else traced.
"""
import argparse, json, os, re, subprocess, sys, tempfile

here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from deps import need, node_js, page_url
ap = argparse.ArgumentParser()
ap.add_argument('page'); ap.add_argument('--hold', type=float, required=True); ap.add_argument('--out', required=True)
ap.add_argument('--mode', default='auto', choices=['auto', 'flat', 'traced'])
ap.add_argument('--size', type=int, default=1080, help='traced mode: frame size in px')
ap.add_argument('--colors', type=int, default=6, help='traced mode: colour precision (bits per channel, 1-8; lower = fewer shapes)')
a = ap.parse_args()

url = page_url(a.page)

def flat():
    js = ("const [url,t,out]=process.argv.slice(1);const b=await launch();const p=await b.newPage({viewport:{width:500,height:500}});"
          "p.on('pageerror',e=>console.error('page error:',e.message));await p.goto(url);"
          "await p.waitForFunction(()=>typeof window.__setT==='function',null,{timeout:15000});"
          "const svg=await p.evaluate(t=>{window.__setT(t);return typeof window.__svg==='function'?window.__svg(t):null},+t);"
          "fs.writeFileSync(out,JSON.stringify({svg}));await b.close();")
    with tempfile.TemporaryDirectory() as d:
        res = os.path.join(d, 'svg.json')
        try: node_js(js, url, a.hold, res, timeout=120)
        except RuntimeError as e: sys.exit(str(e))
        svg = json.load(open(res)).get('svg')
    if not svg: return False
    if '<svg' not in svg: sys.exit('window.__svg did not return an <svg> document')
    if re.search(r'<image\b|data:image/', svg): print('warning: the flat SVG embeds a raster image; draw it as paths instead')
    open(a.out, 'w').write(svg if svg.lstrip().startswith('<?xml') else '<?xml version="1.0" encoding="UTF-8"?>\n' + svg)
    print(f'wrote {a.out} (flat vector from window.__svg, {len(svg) // 1024} KB)')
    return True

def traced():
    try: import vtracer
    except ImportError: sys.exit(f'traced mode needs vtracer: {sys.executable} -m pip install vtracer '
                                 '(or add a window.__svg(t) to the page and use the flat mode)')
    with tempfile.TemporaryDirectory() as d:
        png = os.path.join(d, 'hold.png')
        if subprocess.run([need('node'), os.path.join(here, 'shoot.mjs'), a.page, 'still', png, str(a.hold), str(a.size)], stdout=subprocess.DEVNULL).returncode:
            sys.exit('could not film the hold frame (see the message above)')
        opts = dict(hierarchical='stacked', mode='spline', filter_speckle=4, color_precision=a.colors, layer_difference=16,
                    corner_threshold=60, length_threshold=4.0, splice_threshold=45, path_precision=2)
        if hasattr(vtracer, 'convert_image_to_svg_py'):                  # vtracer 0.6.x
            vtracer.convert_image_to_svg_py(png, a.out, colormode='color', **opts)
        else:                                                             # vtracer 1.x
            vtracer.convert_file(png, a.out, vtracer.Config(clustering='color-cluster', **opts))
    kb = os.path.getsize(a.out) // 1024
    print(f'wrote {a.out} (traced from the hold frame at {a.size} px, {kb} KB)' + ('; large: lower --colors or add window.__svg' if kb > 1500 else ''))

if a.mode == 'traced' or not (a.mode in ('auto', 'flat') and flat()):
    if a.mode == 'flat': sys.exit('the page has no window.__svg(t); add one (see assets/template.html) or use --mode traced')
    traced()
