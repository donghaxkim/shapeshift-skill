// Dither kit: OCCASION PIECES drawn only with the kit's own marks — device pixels on the kit's grid, ordered (Bayer)
// dither for tone, 1-px Bresenham keylines and wires, hand-placed highlight pixels, ROM-font glyph cells.
// Never a smooth vector fill: every piece is rasterised (aliased) on the device grid and shaded by a Bayer threshold.
//
// Load after dither.js:  <script src="dither.js"></script><script src="dither-props.js"></script>
// Every Dither() instance then has D.props (P below). Positions/sizes are in the kit's 500-unit space unless
// `device:true` (then device pixels). Inks are palette names 'bg','fg','a','b' (or 0..3).
// Common options on every piece:
//   ink, shade (ink for the dithered dark side), hi (highlight pixel ink), keyline (edge ink or null), seed,
//   progress 0..1 (draw-on), soft (width of the draw-on front), mode 'pixel' | 'glyph' where both exist.
// How pieces draw on (the medium's own way):
//   pixel pieces RESOLVE: each pixel has an order along the piece's growth (along a bough from its base, a star from
//   its centre, a tree top-down, a cord from its anchor) and appears when a front passes it; the front is a Bayer
//   threshold, so the leading edge is an ordered-dither dissolve, never an alpha fade.
//   glyph pieces BUILD UP: a cell is typed through the density ramp '.' → ':' → its glyph (no random "Matrix" noise).
//
// P.fir(pts, o)        bough along a polyline: stem wire, side shoots, Bresenham needles pointing to the tip. mode glyph: / \ needles
// P.firTree(x, y, o)   small whole fir (x,y = base centre, o.h height): stepped tiers with sawtooth hems, dithered
//                      shade side, trunk; o.ornaments n; o.star. mode glyph: the programmer's ASCII tree (/ \ * |)
// P.holly(x, y, o)     o.leaves 2|3 spiky holly leaves (real outline with points, midrib) + berry cluster
// P.berry / P.berries  dithered sphere(s), 1–2 px specular highlight
// P.bulb(x, y, o)      C9 light bulb hanging from (x,y): green socket, dithered body, highlight; o.lit 0..1, o.glow px halo
// P.star(x, y, o)      o.points 5 | 8 | 'rayed' | 'glyph'; faceted (one half of every arm dithered), o.twinkle 0..1 sparkle rays, o.glow
// P.snow(t, o)         falling flakes: mode pixel (1px, checker-dithered 3×3, plus, 5×5 flake) | glyph (* . + ') | mix;
//                      o.box [x0,y0,x1,y1], o.loop T (flakes wrap a whole number of times in T), o.avoid(x,y) mask
// P.drift(o)           snow line: o.y crest, o.x0..x1, o.depth; snow ink body, crest keyline, Bayer stipple in hollows;
//                      progress = build-up (the drift rises). mode glyph: crest typed from _ - / \ with . stipple
// P.cord(a, b, o)      hanging cord (catenary sag) as a 1-px stair line; returns {at(u)} to hang things on it
// P.ribbon(pts, o)     ribbon band: keyline edges, twist shading bands in Bayer, sheen pixels
// P.bow(x, y, o)       two loops + knot + notched tails, inner-loop shade in Bayer
// P.cap(x, y, o)       bauble cap (ribbed) + wire hook; P.bauble(x, y, o) cap + hook + dithered sphere
// P.heart(x, y, o), P.leaf(x, y, o) (o.clover: 3 or 4 heart leaflets + stem)
// P.glyph(ch, px, py, ink, cell) one ROM-font glyph at any device pixel; P.halo(cx, cy, r, ink, o) dithered light spill
(function(){
const B8=(()=>{let m=[[0]];for(let n=1;n<8;n*=2){const r=[];for(let y=0;y<2*n;y++){r.push([]);for(let x=0;x<2*n;x++){const q=4*m[y%n][x%n];r[y].push(q+[[0,2],[3,1]][(y>=n)|0][(x>=n)|0])}}m=r}return m.flat().map(v=>(v+.5)/64)})();
const cl=x=>x<0?0:x>1?1:x;
function Props(D){
  const P={bold:1},H=D.hash;
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In dither the
  // mark is the pixel, so the pieces are drawn on a coarser grid of `P.block()` × `P.block()` device pixels:
  // block = round(.6 × mark × res / 500) (2 at res 270, 4 at res 540) so a piece pixel, a keyline, a Bayer step, a glyph
  // stroke is still a visible pixel at a 160 px thumbnail; the logo keeps the device grid. bold 0 = device pixels (old look).
  // Positions with device:true are in piece pixels (P.res() across), not device pixels.
  P.mark=(S=0)=>P.bold*Math.max(6,S/16);
  const B=()=>Math.max(1,Math.round(.6*P.mark()*D.res()/500));P.block=B;
  const res=()=>Math.floor(D.res()/B()),q=()=>res()/500;P.res=res;
  const dset=(x,y,ink)=>{const b=B();if(b===1)return D.set(x,y,ink);for(let j=0;j<b;j++)for(let i=0;i<b;i++)D.set(x*b+i,y*b+j,ink)};
  const th=(x,y)=>B8[((y&7)<<3)|(x&7)];
  P.threshold=th;
  // draw-on: a pixel with growth order `ord` shows once the front (progress) has passed it; the front is dithered
  const see=(x,y,ord,o)=>{const p=o.progress??1;if(p>=1)return true;if(p<=0)return false;const s=o.soft??.18;return (p*(1+s)-ord)/s>th(x,y)};
  const put=(x,y,ink,ord,o)=>{if(ink==null)return;if(see(x,y,ord,o))dset(x,y,ink)};
  P.put=put;P.see=see;
  const dev=(x,y,o)=>o.device?[Math.round(x),Math.round(y)]:[Math.round(x*q()),Math.round(y*q())];
  const dl=(v,o)=>o.device?v:v*q();
  // Bresenham in device px, order interpolated along the line
  const line=(x0,y0,x1,y1,ink,o0,o1,o)=>{x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,n=Math.max(dx,-dy)||1;let e=dx+dy,a=x0,b=y0,i=0;
    for(;;){put(a,b,ink,o0+(o1-o0)*i/n,o);if(a===x1&&b===y1)break;const e2=2*e;if(e2>=dy){e+=dy;a+=sx}if(e2<=dx){e+=dx;b+=sy}i++}};
  P.line=line;
  // ---- rasterising (aliased, cached). Shapes are built in device px around a local origin.
  const cv=document.createElement('canvas'),cg=cv.getContext('2d',{willReadFrequently:true}),cache=new Map();
  const raster=(key,w,h,draw)=>{if(cache.has(key))return cache.get(key);w=Math.max(1,w|0);h=Math.max(1,h|0);cv.width=w;cv.height=h;
    cg.setTransform(1,0,0,1,0,0);cg.clearRect(0,0,w,h);cg.fillStyle='#fff';cg.strokeStyle='#fff';draw(cg);
    const d=cg.getImageData(0,0,w,h).data,m=new Uint8Array(w*h);for(let i=0;i<w*h;i++)m[i]=d[i*4+3]>127?1:0;
    const r={m,w,h};if(cache.size>600)cache.clear();cache.set(key,r);return r};
  const implicit=(key,w,h,test)=>{if(cache.has(key))return cache.get(key);const m=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)m[y*w+x]=test(x+.5,y+.5)?1:0;const r={m,w,h};cache.set(key,r);return r};
  // paint a mask at device (x0,y0): body ink, Bayer shade from tone(), keyline on edge pixels, highlight pixels
  const paint=(R,x0,y0,o,f={})=>{const{m,w,h}=R;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!m[y*w+x])continue;const X=x0+x,Y=y0+y,u=(x+.5)/w,v=(y+.5)/h;
      const ord=f.order?f.order(u,v,x,y):v;if(!see(X,Y,ord,o))continue;
      const edge=x===0||y===0||x===w-1||y===h-1||!m[y*w+x-1]||!m[y*w+x+1]||!m[(y-1)*w+x]||!m[(y+1)*w+x];
      let ink=o.ink??'fg';
      if(edge&&o.keyline!=null&&!(f.noKey&&f.noKey(u,v)))ink=o.keyline;
      else{const s=f.tone?f.tone(u,v,x,y):0;if(s>th(X,Y))ink=o.shade??'fg';if(o.hi!=null&&f.hi&&f.hi(u,v,x,y))ink=o.hi}
      dset(X,Y,ink)}};
  P.paint=paint;
  // sphere shading: light from upper-left; returns tone (0 lit .. 1 dark) and specular test
  const LV=(()=>{const l=[-.55,-.62,.56],n=Math.hypot(...l);return l.map(v=>v/n)})();
  const sphere=(depth=.75,base=0)=>({tone:(u,v)=>{const nx=(u-.5)*2,ny=(v-.5)*2,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),lam=nx*LV[0]+ny*LV[1]+nz*LV[2];return cl(base+(.62-lam)*depth*1.5)},
    hi:(u,v)=>{const nx=(u-.5)*2,ny=(v-.5)*2,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));return nx*LV[0]+ny*LV[1]+nz*LV[2]>.955}});
  // dithered light spill (a halo carried by pixel density, not alpha)
  const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
  P.halo=(cx,cy,r,ink,o={})=>{const amt=o.amount??.4,skip=o.skip;for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
    const d=Math.hypot(x+.5-cx,y+.5-cy)/r;if(d>=1)continue;if(skip&&skip(x,y))continue;if(Math.pow(1-d,1.6)*amt>B4[((y&3)<<2)|(x&3)])dset(x,y,ink)}};
  // ---- glyphs: ROM-font cells thresholded to device pixels (same look as D.text), placeable at any device pixel
  const atl={};
  // a few hand-set ROM cells (5 wide) where a thresholded font glyph turns to a blob at this size
  const ROM={'*':['.....','..#..','#.#.#','.###.','#.#.#','..#..'],'o':['.....','.....','.###.','#...#','#...#','.###.'],
    '+':['.....','.....','..#..','.###.','..#..','.....'],'^':['.....','..#..','.#.#.','#...#','.....','.....'],"'":['..#..','..#..','.....','.....','.....','.....']};
  const glyphBits=(ch,cw,chh)=>{const key=cw+'x'+chh;const A=atl[key]||(atl[key]={c:document.createElement('canvas'),m:{}});if(A.m[ch])return A.m[ch];
    if(ROM[ch]&&cw===5&&chh>=6){const b=new Uint8Array(cw*chh),off=Math.max(0,chh-7);ROM[ch].forEach((r,y)=>{for(let x=0;x<5;x++)if(r[x]==='#'&&y+off<chh)b[(y+off)*cw+x]=1});return A.m[ch]=b}
    const sc=8,c=A.c;c.width=cw*sc;c.height=chh*sc;const x=c.getContext('2d',{willReadFrequently:true});x.clearRect(0,0,c.width,c.height);
    x.fillStyle='#000';x.textAlign='center';x.textBaseline='alphabetic';x.font=`${chh*sc}px ${D.cfg.font}`;x.fillText(ch,c.width/2,c.height*.8);
    const d=x.getImageData(0,0,c.width,c.height).data,b=new Uint8Array(cw*chh);
    for(let gy=0;gy<chh;gy++)for(let gx=0;gx<cw;gx++){let s=0;for(let yy=0;yy<sc;yy++)for(let xx=0;xx<sc;xx++)s+=d[((gy*sc+yy)*c.width+gx*sc+xx)*4+3];b[gy*cw+gx]=s/(sc*sc*255)>.34?1:0}
    return A.m[ch]=b};
  P.glyph=(ch,px,py,ink='fg',cell=[5,8],bgInk)=>{if(!ch||ch===' ')return;const[cw,chh]=cell,b=glyphBits(ch,cw,chh);
    for(let y=0;y<chh;y++)for(let x=0;x<cw;x++){if(b[y*cw+x])dset(px+x,py+y,ink);else if(bgInk!=null)dset(px+x,py+y,bgInk)}};
  // build-up: a glyph is typed through the density ramp before it locks (e<0 nothing, then '.', ':', glyph)
  const RAMP=['.',':'];
  P.lock=(ch,ord,o)=>{const p=o.progress??1;if(p>=1)return ch;const w=o.soft??.12,e=(p*(1+w)-ord)/w;if(e<=0)return null;if(e<1/3)return RAMP[0];if(e<2/3)return RAMP[1];return ch};

  // ---------------- FIR ----------------
  // bough along pts (500 units or device): stem wire, needles pairs angled toward the tip, side shoots
  P.fir=(pts,o={})=>{const s=o.device?1:q(),pp=pts.map(p=>[p[0]*s,p[1]*s]),seed=o.seed??1,ink=o.ink??'b',dark=o.shade??'fg';
    const nl=(o.needle??(o.device?6:6/q()))*(o.device?1:q()),gap=o.gap??2;
    if((o.mode||'pixel')==='glyph')return firGlyph(pp,o);
    const walk=(path,o0,o1,len,depth,sd)=>{const seg=[];let T=0;for(let i=1;i<path.length;i++){const d=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);seg.push(d);T+=d}
      // stem first (darker wire)
      for(let i=1;i<path.length;i++){const a=seg.slice(0,i-1).reduce((x,y)=>x+y,0)/T,b=(a*T+seg[i-1])/T;line(path[i-1][0],path[i-1][1],path[i][0],path[i][1],o.stem??dark,o0+(o1-o0)*a,o0+(o1-o0)*b,o)}
      let acc=0,k=0;
      for(let i=1;i<path.length;i++){const[ax,ay]=path[i-1],[bx,by]=path[i],d=seg[i-1],tx=(bx-ax)/(d||1),ty=(by-ay)/(d||1);
        for(let l=0;l<d;l+=gap,k++){const u=(acc+l)/T,x=ax+tx*l,y=ay+ty*l,taper=1-.55*u*u,L=len*taper*(.8+.4*H(sd*13+k*1.7));
          for(const side of[-1,1]){const ang=side*(o.spread??.95),ca=Math.cos(ang),sa=Math.sin(ang),nx=tx*ca-ty*sa,ny=tx*sa+ty*ca;
            const ex=x+nx*L,ey=y+ny*L,ni=H(sd*7+k*3.1+side)<(o.darkMix??.28)?dark:ink;line(x,y,ex,ey,ni,o0+(o1-o0)*u,o0+(o1-o0)*Math.min(1,u+.05),o)}}
        acc+=d}
      // side shoots (one level)
      if(depth<1){const n=o.shoots??Math.max(2,Math.round(T/(len*3.2)));for(let j=0;j<n;j++){const u=(j+.6)/(n+.4),sgn=j%2?1:-1;
        let a2=u*T,i=1;while(i<path.length-1&&a2>seg[i-1]){a2-=seg[i-1];i++}const[ax,ay]=path[i-1],[bx,by]=path[i],d=seg[i-1]||1,tx=(bx-ax)/d,ty=(by-ay)/d;
        const x=ax+tx*a2,y=ay+ty*a2,ang=sgn*.62,nx=tx*Math.cos(ang)-ty*Math.sin(ang),ny=tx*Math.sin(ang)+ty*Math.cos(ang),sl=T*.32*(1-.5*u);
        walk([[x,y],[x+nx*sl*.5,y+ny*sl*.5+sl*.04],[x+nx*sl,y+ny*sl+sl*.1]],o0+(o1-o0)*u,o0+(o1-o0)*Math.min(1,u+.3),len*.72,depth+1,sd+j*11)}}};
    walk(pp,0,1,nl,o.shootsOff?1:0,seed)};
  const firGlyph=(pp,o)=>{const cell=o.cell||[5,8],ink=o.ink??'b';let T=0;const seg=[];for(let i=1;i<pp.length;i++){seg.push(Math.hypot(pp[i][0]-pp[i-1][0],pp[i][1]-pp[i-1][1]));T+=seg[seg.length-1]}
    let acc=0;for(let i=1;i<pp.length;i++){const[ax,ay]=pp[i-1],[bx,by]=pp[i],d=seg[i-1],tx=(bx-ax)/(d||1),ty=(by-ay)/(d||1);
      for(let l=0;l<d;l+=cell[0]){const u=(acc+l)/T,x=ax+tx*l,y=ay+ty*l,w=Math.round((o.width??2)*(1-.6*u));
        for(let s=-w;s<=w;s++){const gx=x-ty*s*cell[1]*.9,gy=y+tx*s*cell[1]*.9;const ch=s===0?(Math.abs(tx)>Math.abs(ty)?'-':'|'):(s<0?'/':'\\');
          const c=P.lock(ch,u,o);if(c)P.glyph(c,Math.round(gx-cell[0]/2),Math.round(gy-cell[1]/2),s===0?(o.stem??'fg'):ink,cell)}}acc+=d}};
  // small whole fir tree: x,y = base centre
  P.firTree=(x,y,o={})=>{const[bx,by]=dev(x,y,o),h=Math.round(dl(o.h??120,o)),ink=o.ink??'b',sh=o.shade??'fg',seed=o.seed??2;
    if((o.mode||'pixel')==='glyph'){const cell=o.cell||[5,8],rows=o.rows??Math.max(3,Math.round(h/cell[1])-1),top=by-(rows+1)*cell[1];
      for(let r=0;r<rows;r++){const n=r,ord=r/(rows+1);for(let c=-n;c<=n;c++){let ch=c===-n?'/':c===n?'\\':(H(seed*5+r*13+c*7)<(o.orn??.18)?'o':'^'),ik=ch==='o'?(o.ornInk??'a'):ink;
        if(r===0)ch='^';const cc=P.lock(ch,ord,o);if(cc)P.glyph(cc,bx+c*cell[0]-(cell[0]>>1),top+(r)*cell[1]+cell[1],ik,cell)}}
      const cc=P.lock('*',0,o);if(cc)P.glyph(cc,bx-(cell[0]>>1),top,o.starInk??'a',cell);
      const t=P.lock('|',.98,o);if(t){P.glyph(t,bx-cell[0]-(cell[0]>>1)+cell[0],top+(rows+1)*cell[1],o.trunk??'fg',cell)}return}
    const tiers=o.tiers??3,trH=Math.max(2,Math.round(h*.12)),W=Math.round(h*.36),top=by-h;
    const trunkW=Math.max(2,Math.round(W*.22));
    for(let yy=by-trH;yy<by;yy++)for(let xx=bx-(trunkW>>1);xx<bx-(trunkW>>1)+trunkW;xx++)put(xx,yy,(xx-bx>=0&&((xx+yy)&1))?sh:(o.trunk??'fg'),.95,o);
    const body=h-trH;
    for(let i=0;i<tiers;i++){const t0=top+Math.round(body*(i*.26)),t1=top+Math.round(body*(.42+i*.29)),hw=Math.round(W*(.5+.5*(i+1)/tiers)),hh=t1-t0,teeth=3+i;
      const R=raster(`tier${hw}_${hh}_${teeth}`,hw*2+2,hh+2,c=>{c.beginPath();c.moveTo(hw+1,0);c.lineTo(hw*2+1,hh-2);for(let k=teeth;k>=0;k--){const xx=1+hw*2*k/teeth;c.lineTo(xx,hh+1);if(k)c.lineTo(xx-hw/teeth,hh-2)}c.lineTo(1,hh-2);c.closePath();c.fill()});
      paint(R,bx-hw-1,t0,Object.assign({},o,{ink,shade:sh,hi:null}),{order:(u,v)=>(t0-top+v*hh)/h,
        tone:(u,v)=>cl((u-.52)*2.4)*.62+(i&&v<.22?.45:0)});
      if(o.ornaments){const n=Math.round(o.ornaments/tiers)||1;for(let k=0;k<n;k++){const rv=.45+.45*H(seed*3+i*17+k*5),ru=(H(seed*11+i*7+k*3)-.5)*1.4*rv,
        ox=bx+Math.round(ru*hw),oy=t0+Math.round(rv*hh*.9),ord=(oy-top)/h;for(const[dx,dy]of[[0,0],[1,0],[0,1],[1,1]])put(ox+dx,oy+dy,(dx||dy)?(o.ornInk??'a'):(o.hi??'bg'),ord,o)}}}
    if(o.star)P.star(bx,top-2,{device:true,points:'rayed',r:Math.max(4,Math.round(h*.09)),ink:o.starInk??'a',progress:o.progress==null?1:cl((o.progress-.85)/.15),twinkle:o.twinkle??0})};

  // ---------------- HOLLY + BERRIES ----------------
  const leafPath=(c,L,w,spikes,seed)=>{c.beginPath();c.moveTo(0,0);
    for(const side of[-1,1]){const pts=[];for(let i=1;i<=spikes;i++){const t=i/(spikes+1),wt=w*Math.pow(Math.sin(Math.PI*Math.min(.97,t+.04)),.75);
        pts.push([t*L-L/(spikes+1)*.45,side*wt*.62]);pts.push([t*L,side*wt*1.12*(1+.1*(H(seed+i*3+side)-.5))])}
      const seq=side<0?pts:pts.reverse();if(side>0)c.lineTo(L,0);for(const p of seq)c.lineTo(p[0],p[1])}
    c.closePath()};
  P.holly=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),L=Math.max(8,Math.round(dl(o.size??60,o))),w=L*.3,n=o.leaves??2,seed=o.seed??4,spikes=o.spikes??(L>22?4:3);
    const base=o.angle??-Math.PI*.15,angs=n===3?[base-1.1,base+1.1,base-Math.PI/2-.05]:[base-.45-Math.PI*.15,base+Math.PI+.45+Math.PI*.15];
    angs.forEach((a,i)=>{const pad=Math.ceil(L+w*1.3)+2,S=pad*2;
      const R=raster(`holly${L}_${spikes}_${(a*100)|0}_${seed}`,S,S,c=>{c.translate(pad,pad);c.rotate(a);leafPath(c,L,w,spikes,seed+i);c.fill()});
      const ca=Math.cos(a),sa=Math.sin(a);
      paint(R,cx-pad,cy-pad,o.leaf||{ink:o.ink??'b',shade:o.shade??'fg',keyline:o.keyline,progress:o.progress,soft:o.soft},{
        order:(u,v)=>{const lx=(u*S-pad)*ca+(v*S-pad)*sa;return cl(lx/L)*.8+i*.05},
        tone:(u,v)=>{const lx=(u*S-pad),ly=(v*S-pad),side=-lx*sa+ly*ca;return side>0?.55:.08}});
      // midrib: a 1-px Bresenham line in the shade ink
      line(cx+ca*2,cy+sa*2,cx+ca*L*.82,cy+sa*L*.82,o.rib??(o.shade??'fg'),.1,.8,o)});
    const r=Math.max(2,Math.round(L*.13));P.berries(cx,cy,{device:true,r,n:o.berries??3,ink:o.berryInk??'a',shade:o.shade??'fg',hi:o.hi??'bg',seed,progress:o.progress==null?1:cl((o.progress-.55)/.45),soft:o.soft})};
  P.berry=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),r=o.device?(o.r??3):Math.max(1.5,dl(o.r??6,o)),d=Math.round(r*2);
    const R=implicit(`disc${d}`,d,d,(a,b)=>Math.hypot(a-d/2,b-d/2)<=d/2+.02);
    const sp=sphere(o.depth??.8);paint(R,cx-(d>>1),cy-(d>>1),{ink:o.ink??'a',shade:o.shade??'fg',hi:o.hi,keyline:o.keyline,progress:o.progress,soft:o.soft},
      {order:(u,v)=>Math.hypot(u-.5,v-.5)*1.4,tone:sp.tone,hi:d<=4?((u,v)=>u<.5&&v<.5&&u>.2&&v>.2):sp.hi})};
  P.berries=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),r=o.device?(o.r??3):Math.max(1.5,dl(o.r??6,o)),n=o.n??3;
    const offs=[[0,0],[-1.6,.9],[1.5,1.1],[-.2,2.1],[2.2,-.6]].slice(0,n).map(([a,b])=>[a*r*.95,b*r*.95]);
    offs.reverse().forEach(([a,b],i)=>P.berry(cx+a,cy+b,Object.assign({},o,{device:true,r,progress:o.progress==null?1:cl((o.progress||0)*n-i)})))};

  // ---------------- BULB (C9 Christmas light) ----------------
  // (x,y) = top of the socket; body hangs down. o.size = body width (device px, odd reads best), o.lit 0..1, o.glow halo px
  P.bulb=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),s=o.size??5,up=o.dir==='up',sw=Math.max(1,s-2),sk=Math.max(1,Math.round(s*.25)),bh=Math.round(s*1.35);
    const lit=o.lit??1,ink=o.ink??'a';
    const R=implicit(`bulb${s}_${bh}`,s,bh,(a,b)=>{const v=b/bh,r=(v<.55?Math.sqrt(Math.max(0,1-Math.pow((.55-v)/.66,2))):Math.pow(Math.max(0,Math.cos((v-.55)/.47*Math.PI/2)),.7))*s/2;return Math.abs(a-s/2)<=r+.08});
    const x0=cx-(s>>1),yb=up?cy-sk-bh:cy+sk;
    if(o.glow&&lit>.5)P.halo(cx+.5,yb+bh*.55,o.glow,ink,{amount:o.glowAmt??.38,skip:o.glowSkip});
    // socket: a ribbed little block (fir green by default, like real C9 sockets)
    for(let yy=0;yy<sk;yy++)for(let xx=0;xx<sw;xx++)put(x0+((s-sw)>>1)+xx,up?cy-1-yy:cy+yy,(xx&1)&&o.socketShade!==false?(o.socketShade??o.socket??'b'):(o.socket??'b'),0,o);
    const sp=sphere(.55,0);
    paint(R,x0,yb,{ink,shade:o.shade??'fg',hi:lit>.5?(o.hi??'bg'):null,progress:o.progress,soft:o.soft},{
      order:(u,v)=>up?1-v:v,
      tone:(u,v)=>lit>.5?sp.tone(u,up?1-v:v)*.7:.5+.25*sp.tone(u,v),
      hi:(u,v)=>{const vv=up?1-v:v;return s<=5?(Math.floor(u*s)===1&&Math.floor(vv*bh)===2):(u>.18&&u<.45&&vv>.22&&vv<.42&&(Math.floor(u*s)+Math.floor(vv*bh))%3!==2)}})};

  // ---------------- STAR ----------------
  P.star=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),r=Math.max(3,Math.round(o.device?(o.r??8):dl(o.r??30,o))),pts=o.points??5,ink=o.ink??'a',sh=o.shade??'fg',tw=o.twinkle??0;
    if(o.glow)P.halo(cx+.5,cy+.5,o.glow,ink,{amount:o.glowAmt??.3,skip:o.glowSkip});
    if(pts==='glyph'){const cell=o.cell||[5,8],c=P.lock('*',0,o);if(c)P.glyph(c,cx-(cell[0]>>1),cy-(cell[1]>>1),ink,cell);return}
    if(pts==='rayed'){const n=o.rays??8;for(let i=0;i<n;i++){const a=i/n*Math.PI*2-Math.PI/2,long=i%2===0,L=r*(long?1:.55)*(1+(long?.25*tw*Math.sin(i+tw*6):0));
        // ray: solid near the centre, tapering out through a checker dither (every other pixel) toward its tip
        const ex=cx+Math.cos(a)*L,ey=cy+Math.sin(a)*L,N=Math.max(1,Math.round(L));for(let k=0;k<=N;k++){const px=Math.round(cx+(ex-cx)*k/N),py=Math.round(cy+(ey-cy)*k/N),f=k/N;
          if(f>.62&&((px+py)&1))continue;put(px,py,ink,f*.9,o)}}
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)put(cx+dx,cy+dy,dx||dy?ink:(o.hi??'bg'),0,o);return}
    const n=pts,inner=o.inner??(n===5?.44:.5),S=r*2+3,rot=o.rot??-Math.PI/2;
    const R=raster(`star${n}_${r}_${inner}_${(rot*100)|0}`,S,S,c=>{c.beginPath();for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n,rr=i%2?r*inner:r;c.lineTo(S/2+Math.cos(a)*rr,S/2+Math.sin(a)*rr)}c.closePath();c.fill()});
    paint(R,cx-(S>>1),cy-(S>>1),{ink,shade:sh,hi:o.hi??'bg',keyline:o.keyline,progress:o.progress,soft:o.soft},{
      order:(u,v)=>Math.hypot(u-.5,v-.5)*1.5,
      // facets: in every arm the half on the far side from the light is dithered (a bevelled pixel-art star)
      tone:(u,v)=>{const seg=Math.PI*2/n,rel=Math.atan2(v-.5,u-.5)-rot+seg/2+20*Math.PI,f=(rel%seg)/seg;return f>.5?(o.facet??.55):.05},
      hi:(u,v)=>Math.abs(u-.5)<.5/S*1.01&&Math.abs(v-.5)<.5/S*1.01});
    if(tw>0){const L=Math.round(r*(.35+.75*tw));for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])for(let k=r+2;k<r+2+L;k++)if((k<r+2+L*.6||((cx+dx*k+cy+dy*k)&1))&&!(o.glowSkip&&o.glowSkip(cx+dx*k,cy+dy*k)))put(cx+dx*k,cy+dy*k,o.sparkle??ink,1,o)}};

  // ---------------- SNOW ----------------
  const FLAKES=[['#'],['#.#','.#.','#.#'],['.#.','###','.#.'],['..#..','#.#.#','.###.','#.#.#','..#..']];
  P.snow=(t,o={})=>{const n=o.n??60,ink=o.ink??'bg',seed=o.seed??7,box=o.box||[0,0,500,500],s=o.device?1:q(),
    x0=box[0]*s,y0=box[1]*s,W=(box[2]-box[0])*s,Ht=(box[3]-box[1])*s,mode=o.mode||'pixel',cell=o.cell||[5,8],sp=(o.speed??30)*s,p=o.progress??1;
    if(o.fps)t=Math.floor(t*o.fps)/o.fps;
    for(let i=0;i<n;i++){const h1=H(seed+i*1.7),h2=H(seed*3+i*2.3),h3=H(seed*5+i*.7),h4=H(seed*9+i*1.3);
      if(h4>p)continue;                                  // density builds with progress (flakes join one by one)
      let v=sp*(.55+h3*.9);if(o.loop){const laps=Math.max(1,Math.round(o.loop*v/Ht));v=laps*Ht/o.loop}
      const y=y0+((h2*Ht+t*v)%Ht),sw=o.loop?Math.sin(2*Math.PI*(t/o.loop)*Math.max(1,Math.round(o.loop*.4))+i)*2.5*h3:Math.sin(t*1.3+i)*2.5*h3,
        x=x0+((h1*W+sw)%W+W)%W,px=Math.round(x),py=Math.round(y);
      if(o.avoid&&o.avoid(px,py))continue;
      const big=h3,g=mode==='glyph'||(mode==='mix'&&h1>.5);
      if(g){const ch=big>.72?'*':big>.45?'+':big>.2?'.':"'";P.glyph(ch,px-(cell[0]>>1),py-(cell[1]>>1),ink,cell)}
      else{const F=FLAKES[big>.86?3:big>.62?2:big>.38?1:0];F.forEach((row,ry)=>{for(let rx=0;rx<row.length;rx++)if(row[rx]==='#')dset(px+rx-(row.length>>1),py+ry-(F.length>>1),ink)})}}};
  // snow line / drift. progress = build-up (the drift rises from its floor to full depth)
  P.drift=(o={})=>{if((o.progress??1)<=0)return;const s=o.device?1:q(),X0=Math.round((o.x0??0)*s),X1=Math.round((o.x1??500)*s),Y=(o.y??440)*s,depth=(o.depth??20)*s,amp=(o.amp??4)*s,
    seed=o.seed??5,ink=o.ink??'bg',key=o.keyline??'fg',sh=o.shade??'fg',bottom=Math.round((o.bottom??500)*s),p=o.progress??1,
    f1=.05+H(seed)*.04,f2=.13+H(seed*2)*.06,ph=H(seed*3)*6;
    const crest=xx=>Math.round(Y+depth*(1-p)+(amp*(.65*Math.sin(xx*f1/s*q()+ph)+.35*Math.sin(xx*f2/s*q()+ph*2)))*p*(o.edge?Math.min(1,Math.min(xx-X0,X1-xx)/(12*s)):1)+(o.taper?depth*p*(1-Math.pow(cl(Math.min(xx-X0,X1-xx)/(o.taper*s)),.6)):0));
    if((o.mode||'pixel')==='glyph'){const cell=o.cell||[5,8];for(let c=X0;c+cell[0]<=X1;c+=cell[0]){const a=crest(c),b=crest(c+cell[0]),cy=Math.round((a+b)/2/cell[1])*cell[1];
        if(cy>=bottom)continue;const ch=b<a-1?'/':b>a+1?'\\':((c/cell[0])%3?'_':'-');P.glyph(ch,c,cy-cell[1]+(ch==='_'?0:1),o.glyphInk??key,cell);
        for(let r=cy+cell[1];r<bottom;r+=cell[1])if(H(seed+c*.37+r*1.9)<.32*(1-(r-cy)/(bottom-cy+1)))P.glyph('.',c,r-cell[1]+2,o.glyphInk??key,cell)}return}
    for(let xx=X0;xx<X1;xx++){const c=crest(xx),cp=crest(xx-1),cn=crest(xx+1);for(let yy=c;yy<bottom;yy++){let ik=ink;
        // while it builds (p<1) the crest and stipple settle in through a Bayer threshold: landed flakes join into a line
        const settled=p>=.75||th(xx,yy)<p*1.35;
        if(yy===c||yy<Math.max(cp,cn)&&yy>=Math.min(c,Math.min(cp,cn))){if(settled)ik=key}          // crest keyline (stairs joined)
        else{const slope=(cn-cp)/2,d=yy-c,tone=cl(.5-d*.09)*cl(Math.abs(slope)*1.2+.25)*(o.stipple??1)*Math.min(1,p*1.4);if(tone>th(xx,yy))ik=sh}
        dset(xx,yy,ik)}}};

  // ---------------- CORD / RIBBON / BOW ----------------
  P.cord=(a,b,o={})=>{const s=o.device?1:q(),A=[a[0]*s,a[1]*s],B=[b[0]*s,b[1]*s],sag=(o.sag??20)*s,n=Math.max(4,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/3));
    const at=u=>[A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u+sag*4*u*(1-u)];
    for(let i=1;i<=n;i++){const p0=at((i-1)/n),p1=at(i/n);line(p0[0],p0[1],p1[0],p1[1],o.ink??'fg',(i-1)/n,i/n,o)}
    if(o.twist)for(let i=0;i<n;i+=2){const p=at(i/n);put(Math.round(p[0]),Math.round(p[1])+1,o.twist,i/n,o)}
    return{at:u=>{const p=at(u);return o.device?p:[p[0]/s,p[1]/s]}}};
  P.ribbon=(pts,o={})=>{const s=o.device?1:q(),pp=pts.map(p=>[p[0]*s,p[1]*s]),w=Math.max(3,Math.round(o.device?(o.w??6):(o.w??14)*s)),
    xs=pp.map(p=>p[0]),ys=pp.map(p=>p[1]),bx=Math.floor(Math.min(...xs)-w),by=Math.floor(Math.min(...ys)-w),BW=Math.ceil(Math.max(...xs)+w)-bx,BH=Math.ceil(Math.max(...ys)+w)-by;
    const R=raster(`rib${pp.map(p=>p.map(Math.round).join(',')).join(';')}_${w}`,BW,BH,c=>{c.lineWidth=w;c.lineCap='butt';c.lineJoin='round';c.beginPath();pp.forEach(p=>c.lineTo(p[0]-bx,p[1]-by));c.stroke()});
    let T=0;const cum=[0];for(let i=1;i<pp.length;i++){T+=Math.hypot(pp[i][0]-pp[i-1][0],pp[i][1]-pp[i-1][1]);cum.push(T)}
    const param=(X,Y)=>{let best=1e9,bu=0;for(let i=1;i<pp.length;i++){const[ax,ay]=pp[i-1],[cx2,cy2]=pp[i],dx=cx2-ax,dy=cy2-ay,L2=dx*dx+dy*dy||1,t=cl(((X-ax)*dx+(Y-ay)*dy)/L2),ex=ax+dx*t-X,ey=ay+dy*t-Y,d=ex*ex+ey*ey;if(d<best){best=d;bu=(cum[i-1]+t*(cum[i]-cum[i-1]))/T}}return bu};
    const per=o.period??(w*5);
    paint(R,bx,by,{ink:o.ink??'a',shade:o.shade??'fg',keyline:o.keyline??(o.shade??'fg'),hi:o.hi??'bg',progress:o.progress,soft:o.soft},{
      order:(u,v)=>param(bx+u*BW,by+v*BH),
      tone:(u,v)=>{const a=param(bx+u*BW,by+v*BH)*T/per;return .55*Math.pow(.5+.5*Math.cos(a*Math.PI*2),3)},
      hi:(u,v,x,y)=>{const a=param(bx+u*BW,by+v*BH)*T/per,ph=((a%1)+1)%1;return ph>.4&&ph<.6&&((x+y)&1)===0}})};
  P.bow=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),sz=Math.max(5,Math.round(o.device?(o.size??10):dl(o.size??34,o))),S=sz*4+4,c0=S>>1,ink=o.ink??'a',sh=o.shade??'fg';
    const base={ink,shade:sh,keyline:o.keyline??sh,hi:o.hi??'bg',progress:o.progress,soft:o.soft};
    const loops=raster(`bowL${sz}`,S,S,c=>{for(const sg of[-1,1]){c.beginPath();c.moveTo(c0,c0);c.bezierCurveTo(c0+sg*sz*.6,c0-sz*1.15,c0+sg*sz*1.9,c0-sz*.9,c0+sg*sz*1.55,c0+sz*.05);c.bezierCurveTo(c0+sg*sz*1.3,c0+sz*.55,c0+sg*sz*.5,c0+sz*.3,c0,c0);c.fill()}});
    const tails=raster(`bowT${sz}`,S,S,c=>{for(const sg of[-1,1]){c.beginPath();c.moveTo(c0-sg*sz*.15,c0);c.lineTo(c0+sg*sz*.35,c0);c.lineTo(c0+sg*sz*1.0,c0+sz*1.45);c.lineTo(c0+sg*sz*.68,c0+sz*1.2);c.lineTo(c0+sg*sz*.48,c0+sz*1.52);c.closePath();c.fill()}});
    const knot=raster(`bowK${sz}`,S,S,c=>{const k=Math.max(3,Math.round(sz*.42));c.fillRect(c0-k/2,c0-k/2-.5,k,k)});
    paint(tails,cx-c0,cy-c0,base,{order:(u,v)=>.35+cl((v-.5)*2.2)*.65,tone:(u,v)=>u<.5?.12:.5});
    paint(loops,cx-c0,cy-c0,base,{order:(u,v)=>Math.hypot(u-.5,v-.5)*2.2,tone:(u,v)=>cl(.62-Math.abs(u-.5)*S/sz*.45)+(v>.5?.2:0),hi:(u,v,x,y)=>v<.42&&Math.abs(u-.5)*S/sz>.7&&Math.abs(u-.5)*S/sz<1.1&&((x+y)&1)});
    paint(knot,cx-c0,cy-c0,base,{order:()=>0,tone:(u,v)=>u>.5?.3:0})};

  // ---------------- BAUBLE CAP + HOOK ----------------
  P.cap=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),w=Math.max(3,Math.round(o.device?(o.w??7):dl(o.w??22,o))),h=Math.max(2,Math.round(w*.5)),ink=o.ink??'fg',sh=o.shade??'bg';
    // (x,y) = bottom centre of the cap (where it meets the ornament). Ribbed: every other column dithered.
    const x0=cx-(w>>1);for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const edge=xx===0||xx===w-1||yy===0;put(x0+xx,cy-h+yy,!edge&&(xx%2===1)&&((yy+xx)&1)?sh:ink,.35+.15*(1-yy/h),o)}
    // hook: a 1-px wire loop above the cap (pixel ring) with an open hook
    const hr=Math.max(2,Math.round(w*.32)),hy=cy-h-hr;for(let i=0;i<28;i++){const a=i/28*Math.PI*2;if(a>.2&&a<1.2)continue;put(Math.round(cx+Math.cos(a)*hr),Math.round(hy+Math.sin(a)*hr),o.hook??ink,(1-i/28)*.35,o)}
    return [cx,hy-hr]};
  P.bauble=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),r=Math.max(3,Math.round(o.device?(o.r??10):dl(o.r??34,o))),d=r*2+1;
    const top=P.cap(cx,cy-r+1,{device:true,w:Math.max(3,Math.round(r*.7)),ink:o.capInk??'fg',shade:o.capShade??'bg',hook:o.hook,progress:o.progress,soft:o.soft});
    const R=implicit(`disc${d}`,d,d,(a,b)=>Math.hypot(a-d/2,b-d/2)<=d/2+.02),sp=sphere(o.depth??.85);
    paint(R,cx-r,cy-r,{ink:o.ink??'a',shade:o.shade??'fg',hi:o.hi??'bg',keyline:o.keyline,progress:o.progress,soft:o.soft},{order:(u,v)=>.3+v*.7,tone:sp.tone,
      hi:(u,v,x,y)=>sp.hi(u,v)||(o.band&&Math.abs(v-.5)<.07&&((x+y)&1))});
    return top};

  // ---------------- HEART / LEAF / CLOVER ----------------
  const heartPath=(c,cx,cy,s,a=0)=>{c.save();c.translate(cx,cy);c.rotate(a);c.beginPath();c.moveTo(0,s*.95);c.bezierCurveTo(-s*1.25,s*.05,-s*.95,-s*.95,0,-s*.38);c.bezierCurveTo(s*.95,-s*.95,s*1.25,s*.05,0,s*.95);c.fill();c.restore()};
  P.heart=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),s=Math.max(4,Math.round(o.device?(o.size??10):dl(o.size??40,o))),S=s*3;
    const R=raster(`heart${s}`,S,S,c=>heartPath(c,S/2,S/2,s));const sp=sphere(.7);
    paint(R,cx-(S>>1),cy-(S>>1),{ink:o.ink??'a',shade:o.shade??'fg',hi:o.hi??'bg',keyline:o.keyline,progress:o.progress,soft:o.soft},{
      order:(u,v)=>cl((v-.28)/.5),tone:(u,v)=>sp.tone(.5+(u-.5)*1.4,.5+(v-.5)*1.4),hi:(u,v)=>{const a=u-.37,b=v-.38;return a*a+b*b<.0025*(30/s)}})};
  P.leaf=(x,y,o={})=>{const[cx,cy]=dev(x,y,o),s=Math.max(5,Math.round(o.device?(o.size??12):dl(o.size??44,o))),S=s*3+4,ink=o.ink??'b',sh=o.shade??'fg',ang=o.angle??-Math.PI/2;
    const base={ink,shade:sh,keyline:o.keyline,hi:o.hi,progress:o.progress,soft:o.soft};
    if(o.clover){const n=o.clover===4?4:3;const R=raster(`clover${n}_${s}`,S,S,c=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2+(n===3?0:Math.PI/4);heartPath(c,S/2+Math.sin(a)*s*.5,S/2-Math.cos(a)*s*.5,s*.56,a+Math.PI)}});
      line(cx,cy,cx+s*.35,cy+s*1.35,o.stem??sh,.0,.3,o);
      paint(R,cx-(S>>1),cy-(S>>1),base,{order:(u,v)=>.2+Math.hypot(u-.5,v-.5)*1.6,tone:(u,v)=>{const a=Math.atan2(v-.5,u-.5),k=((a+Math.PI*2+(n===3?Math.PI/2:Math.PI/4))%(Math.PI*2/n))/(Math.PI*2/n);return k>.5?.5:.06}});
      for(let i=0;i<n;i++){const a=i/n*Math.PI*2+(n===3?0:Math.PI/4);line(cx,cy,cx+Math.sin(a)*s*.62,cy-Math.cos(a)*s*.62,o.rib??sh,.3,.8,o)}return}
    const R=raster(`leaf${s}_${(ang*100)|0}`,S,S,c=>{c.translate(S/2,S/2);c.rotate(ang);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(s*.5,-s*.42,s*1.2,0);c.quadraticCurveTo(s*.5,s*.42,0,0);c.fill()});
    const ca=Math.cos(ang),sa=Math.sin(ang);
    paint(R,cx-(S>>1),cy-(S>>1),base,{order:(u,v)=>cl((((u-.5)*ca+(v-.5)*sa)*S)/(s*1.2)),tone:(u,v)=>(-(u-.5)*sa+(v-.5)*ca)>0?.5:.05});
    line(cx-ca*s*.25,cy-sa*s*.25,cx+ca*s*1.05,cy+sa*s*1.05,o.rib??sh,0,1,o)};
  return P}
window.DitherProps=Props;
if(window.Dither&&!window.Dither.__props){const base=window.Dither;const W=function(c,o){const D=base(c,o);D.props=Props(D);return D};Object.assign(W,base);W.__props=true;window.Dither=W}
})();
