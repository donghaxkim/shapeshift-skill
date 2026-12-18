# Emit kits/risograph/riso-glyphs.js: CJK glyph outlines (Noto Serif CJK SC Bold, SIL OFL) as SVG path data in a
# 100-unit box centred on 0, y down (same convention as riso-props FU_D).
import sys
from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
col = TTCollection('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
f = next(t for t in col.fonts if 'SC' in t['name'].getDebugName(1))
cmap, gs = f.getBestCmap(), f.getGlyphSet()
upm = f['head'].unitsPerEm
chars = '福春回大地满人间吉祥如意新年快乐万象更喜'
out = {}
for ch in chars:
    g = cmap[ord(ch)]
    pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
    # em box: x 0..upm, y baseline; CJK ideographic box ~ descender -120 .. ascender 880 per 1000
    s = 100 / upm; cy = 380 * upm / 1000
    tp = TransformPen(pen, (s, 0, 0, -s, -50, cy * s))
    gs[g].draw(tp)
    out[ch] = pen.getCommands()
js = ['// CJK glyphs for occasion text (couplets 春联, 福, 囍 ...): outlines from Noto Serif CJK SC Bold (SIL OFL 1.1),',
      '// SVG path data in a 100-unit box centred on 0, y down. Riso.glyph(ch, x, y, size, rot) -> Path2D (null if missing).',
      '// Generated; add characters by re-running the generator (see note in README).',
      '(function(){const G=' + repr(out).replace("'", '"') + ';',
      'window.RISO_GLYPHS=G;',
      'const make=(ch,x,y,size,rot=0)=>{if(!G[ch])return null;const P=new Path2D();P.addPath(new Path2D(G[ch]),new DOMMatrix().translate(x,y).rotate(rot*180/Math.PI).scale(size/100));return P};',
      'if(window.Riso)window.Riso.glyph=make;window.rGlyph=make;})();']
open(sys.argv[1], 'w').write('\n'.join(js) + '\n')
print(len(out), 'glyphs', sum(len(v) for v in out.values()), 'chars')
