// Dither kit: 1-bit / few-colour screens and printouts in code (classic Mac, terminal, e-ink, thermal receipt).
// Three parts, like the real thing:
//   1. SOURCE  — you draw a clean picture (flat logo, tone ramps) in a 500×500 space with Canvas 2D (D.g, D.fill, D.ramp).
//   2. MARKS   — the picture becomes device pixels on a fixed screen grid of `res`×`res`: ordered or error-diffusion
//                dithering (D.dither), ASCII glyph cells (D.ascii), hand-placed pixel sprites (D.sprite), 8×8 fill
//                patterns (D.pattern), Bresenham lines (D.line), bitmap terminal text (D.text / D.type).
//   3. DISPLAY — D.display(t,{k}) shows the device pixels through a medium (WebGL): 'crt' (gaussian beam spots that
//                bloom and merge along the scanline, beam width grows with brightness, scanline gaps, aperture grille,
//                curvature, rolling refresh), 'lcd' (square cells, gap grid, cast shadow on the backplane),
//                'eink' (reflective paper, soft mottled ink particles, refresh flash), 'thermal' (round heater dots,
//                head banding, dead elements, warm paper). k=0 shows the clean source, 1 the full medium.
// Everything is a pure function of t and seeds (no Math.random).
//
// const D = Dither(canvas, {res:270, medium:'crt', palette:{bg:'#f2f1ea', fg:'#0b0b0c', a:'#e2572b', b:'#3c7bd6'}});
// D.begin()                       clear source to bg (and the screen)
// D.fill(shape, ink) / D.ramp(shape, x0,y0,x1,y1, v0,v1, inkFrom, inkTo)  source drawing (500 units). ink: 'bg','fg','a','b' or a tone 0..1 (fg on bg)
// D.dither({method:'atkinson'|'fs'|'bayer4'|'bayer8'|'threshold', block, noise, rows:[y0,y1], frame})   source → device pixels
// D.ascii({cell:[w,h], ramp, edges, scramble:(col,row)=>0..1, frame, rows})     source → glyph cells (bitmap font)
// D.sprite(rows, x, y, map)       pixel art, one char per device pixel ('#':fg, '+':a, '*':b, 'o':bg, else transparent)
// D.pattern(shape, name, ink)     classic 8×8 fill patterns: 'gray','light','dark','diag','bricks','dots','weave','scales'
// D.line(x0,y0,x1,y1,ink)         Bresenham line in 500 units, snapped to device pixels; D.outline(pts, ink)
// D.text(str, col, row, ink) / D.type(str, col, row, n, t, ink)   bitmap terminal text in glyph cells, typing + block cursor
// D.burst(x,y,u,{n,r,ink,seed}) firework whose trail fades through Bayer; D.snow(t,{n,speed,ink}); D.icon(name,x,y,scale) 1-bit icons:
//   heart, star, clover, bat, pumpkin, diya, snowflake (D.SPRITES)
// D.display(t,{k, wipe, flash})   show it. wipe: 0..1 beam row (scanline wipe glow), flash: e-ink refresh 0..1
(function(){
const cl=x=>x<0?0:x>1?1:x;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const B8=(()=>{let m=[[0]];for(let n=1;n<8;n*=2){const r=[];for(let y=0;y<2*n;y++){r.push([]);for(let x=0;x<2*n;x++){const q=4*m[y%n][x%n];r[y].push(q+[[0,2],[3,1]][(y>=n)|0][(x>=n)|0])}}m=r}return m.flat()})();
// classic 8×8 fill patterns (one byte per row, MSB = left pixel)
const PAT={gray:[0xAA,0x55,0xAA,0x55,0xAA,0x55,0xAA,0x55],light:[0x88,0x00,0x22,0x00,0x88,0x00,0x22,0x00],dark:[0x77,0xFF,0xDD,0xFF,0x77,0xFF,0xDD,0xFF],
  diag:[0x80,0x40,0x20,0x10,0x08,0x04,0x02,0x01],bricks:[0xFF,0x80,0x80,0x80,0xFF,0x08,0x08,0x08],dots:[0x00,0x00,0x18,0x18,0x00,0x00,0x00,0x00],
  weave:[0x88,0x54,0x22,0x45,0x88,0x15,0x22,0x51],scales:[0x81,0x42,0x24,0x18,0x18,0x24,0x42,0x81],stars:[0x10,0x38,0x10,0x00,0x01,0x00,0x00,0x00],
  hlines:[0xFF,0x00,0x00,0x00,0xFF,0x00,0x00,0x00],vlines:[0x88,0x88,0x88,0x88,0x88,0x88,0x88,0x88]};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;
uniform sampler2D S,M;uniform float res,k,fr,med,curv,mask,wipe,flash,bloomAmt,glow,scan;uniform vec3 BG,FG,OUT;uniform vec2 px;uniform float ppd;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.03+7.)*.3+v(p*4.1+3.)*.2;}
vec3 cell(vec2 c){return texture2D(S,(c+.5)/res).rgb;}
float cl01(float x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// CRT: each device pixel is a gaussian beam spot; spots merge along the scanline, gaps between lines;
// bright lines widen (beam blooming); light bleeds into dark pixels so black pixels round off.
vec3 crt(vec2 q){vec2 p=q*res-.5,c=floor(p),f=p-c;vec3 acc=vec3(0),flt=vec3(0);
  for(int j=-1;j<=2;j++){vec3 row=vec3(0);float ws=0.;
    for(int i=-1;i<=2;i++){float dx=f.x-float(i);float w=exp(-dx*dx/(2.*.42*.42));row+=cell(c+vec2(i,j))*w;ws+=w;}
    row/=ws;float L=lum(row),lo=mix(.30,.55,cl01((4.5-ppd)/3.)),sy=mix(lo,max(lo,.36),sqrt(L))*mix(1.,1.5,1.-k);float dy=f.y-float(j);acc+=row*exp(-dy*dy/(2.*sy*sy))*(.93/(sy*2.5066));
    flt+=row*max(0.,1.-abs(dy));}
  // scanline depth: gaps between beam lines are kept shallow (scan<1) and fade out at low output density, so the
  // picture does not moire when the output is shown scaled down (a 4 px line pitch viewed at 1/2 or 1/3 size)
  acc=mix(flt*.93,acc,scan*cl01((ppd-1.6)/1.6));
  // halation / bloom: light scattered in the glass
  vec3 bl=vec3(0);for(int i=0;i<12;i++){float a=float(i)*2.39996,r=1.6+mod(float(i),3.)*1.4;bl+=cell(floor(q*res+vec2(cos(a),sin(a))*r));}
  acc+=bl/12.*bloomAmt;
  // aperture grille: vertical RGB stripes at output-pixel scale
  float m=mod(floor(gl_FragCoord.x),3.);vec3 g=m<.5?vec3(1.,.55,.55):m<1.5?vec3(.55,1.,.55):vec3(.55,.55,1.);acc*=mix(vec3(1),g*1.38,mask);
  // phosphor floor (screen is never black) + flicker + rolling refresh band
  float roll=exp(-pow(fract(q.y-fr*.031)-.5,2.)*40.)*.05;acc=acc*(1.-.025*h(vec2(fr,1.))+roll)+glow*vec3(.85,.9,.95);
  return acc;}
vec3 lcd(vec2 q){vec2 p=q*res,c=floor(p),f=fract(p);vec3 back=BG*.93;vec3 col=cell(c);
  float on=step(.07,f.x)*step(f.x,.93)*step(.07,f.y)*step(f.y,.93);
  // dark cells cast a soft shadow onto the backplane (offset down-right)
  vec2 s=p-vec2(.18);vec3 sc=cell(floor(s));float sh=(1.-lum(sc)/max(lum(BG),.01))*.10;
  vec3 o2=mix(back*(1.-sh),col,on*.97);o2*=.97+.06*v(q*res*.5);return o2;}
vec3 reflective(vec2 q,float therm){vec2 p=q*res-.5,c=floor(p),f=p-c;float cov=0.;vec3 ink=vec3(0);float wsum=0.;
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){vec2 cc=c+vec2(i,j);vec3 col=cell(cc);float d=1.-lum(col)/max(lum(BG),.01);
    vec2 dd=f-vec2(i,j);float r2=therm>.5?dot(dd*vec2(1.,.8),dd*vec2(1.,.8)):dot(dd,dd);
    float heat=therm>.5?(.85+.3*v(vec2(cc.y*.9,fr*.0))-step(.996,h(vec2(cc.x,3.)))*.6):1.;
    float w=exp(-r2/(2.*.36*.36))*d*heat;cov+=w;ink+=col*w;wsum+=w;}
  ink/=max(wsum,1e-4);vec2 o=q*res*4.;float n=fb(o*.7)-.5;
  float edge=therm>.5?.36:.42;float a=smoothstep(edge-.12,edge+.12,cov+n*.35);
  vec3 paper=BG*(1.-(fb(q*vec2(900.,140.))-.5)*.05-(h(q*1700.)-.5)*.03);
  if(therm<.5)paper*=1.-(fb(q*res*.35)-.5)*.06;
  vec3 inkc=mix(ink,ink+vec3(.07,.07,.1),therm)*(1.+(fb(o*1.3)-.5)*.25);
  return mix(paper,inkc,a*mix(.97,.92+.08*v(vec2(q.y*res*.25,1.)),therm));}
void main(){vec2 q=u;
  // screen curvature (CRT only)
  vec2 cc=q-.5;float bend=curv*k*step(med,.5);q=.5+cc*(1.+bend*dot(cc,cc)*1.6)/(1.+bend*.4);
  vec3 clean=texture2D(M,u).rgb;
  vec3 c=med<.5?crt(q):med<1.5?lcd(q):reflective(q,med>2.5?1.:0.);
  if(med<.5){float vg=smoothstep(.75,.38,length((q-.5)*vec2(1.,1.06)))*mix(1.,.9,curv);c*=mix(1.,vg,k*.38);
    vec2 e=step(vec2(0),q)*step(q,vec2(1));c=mix(OUT,c,e.x*e.y);
    // glass: faint diagonal reflection
    c+=k*.025*smoothstep(.2,0.,abs(u.x+u.y-.55))*vec3(1);}
  // scanline wipe: bright beam row
  if(wipe>=0.){float d=(q.y-wipe)*res;c+=vec3(.9,.95,1.)*exp(-d*d*.35)*.6+vec3(.5)*smoothstep(-6.,0.,d)*step(d,0.)*.12;}
  c=mix(c,vec3(1.)-c*.8,flash);
  gl_FragColor=vec4(mix(clean,c,smoothstep(0.,.45,k)),1);}`;

window.Dither=function(canvas,opts={}){
  const U=500;
  const cfg=Object.assign({res:270,medium:'crt',curvature:0,mask:0,bloom:.12,glow:.0,scan:.45,fps:12,font:'"DejaVu Sans Mono","Geist Mono",ui-monospace,monospace',outside:'#0b0b0c'},opts);
  cfg.palette=Object.assign({bg:'#f2f1ea',fg:'#0b0b0c',a:'#e2572b',b:'#3c7bd6'},opts.palette||{});
  const NAMES=['bg','fg','a','b'];
  let PAL=NAMES.map(n=>hex(cfg.palette[n]));
  const M=document.createElement('canvas'),g=M.getContext('2d',{willReadFrequently:true});
  const Q=document.createElement('canvas'),qg=Q.getContext('2d',{willReadFrequently:true});
  let res=cfg.res,S,src;
  const setRes=n=>{res=n;Q.width=Q.height=n;S=new Uint8Array(n*n);};setRes(res);
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const mkTex=(unit,filter)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};
  const TS=mkTex(0,gl.NEAREST),TM=mkTex(1,gl.LINEAR);
  const un=n=>gl.getUniformLocation(pg,n);gl.uniform1i(un('S'),0);gl.uniform1i(un('M'),1);
  const D={g,U,cfg,hash,PAT};
  const inkCss=i=>typeof i==='number'?toneCss(i):(cfg.palette[i]||i);
  const toneCss=v=>{const a=PAL[0],b=PAL[1],c=a.map((x,i)=>Math.round((x+(b[i]-x)*cl(v))*255));return`rgb(${c})`};
  const idx=i=>typeof i==='number'?i:Math.max(0,NAMES.indexOf(i));
  D.palette=p=>{Object.assign(cfg.palette,p);PAL=NAMES.map(n=>hex(cfg.palette[n]))};
  D.setRes=setRes;D.res=()=>res;
  D.resize=n=>{canvas.width=canvas.height=M.width=M.height=n};
  D.begin=(bg='bg')=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle=inkCss(bg);g.fillRect(0,0,U,U);S.fill(idx(bg)===-1?0:idx(bg));src=null};
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  D.path=toPath;
  D.fill=(s,ink)=>{g.fillStyle=inkCss(ink);g.fill(toPath(s));src=null};
  // a tone ramp for the dither to carry (source only: never shown as a gradient, the dither turns it into marks)
  D.ramp=(s,x0,y0,x1,y1,v0,v1,from='bg',to='fg')=>{const gr=g.createLinearGradient(x0,y0,x1,y1),A=hex(inkCss(from).startsWith('#')?inkCss(from):cfg.palette.bg),B=hex(inkCss(to).startsWith('#')?inkCss(to):cfg.palette.fg);
    const c=v=>`rgb(${A.map((x,i)=>Math.round((x+(B[i]-x)*cl(v))*255))})`;gr.addColorStop(0,c(v0));gr.addColorStop(1,c(v1));g.fillStyle=gr;g.fill(toPath(s));src=null};
  D.radial=(cx,cy,r0,r1,v0,v1,from='bg',to='fg',shape)=>{const gr=g.createRadialGradient(cx,cy,r0,cx,cy,r1),A=hex(cfg.palette[from]||from),B=hex(cfg.palette[to]||to);
    const c=v=>`rgb(${A.map((x,i)=>Math.round((x+(B[i]-x)*cl(v))*255))})`;gr.addColorStop(0,c(v0));gr.addColorStop(1,c(v1));g.fillStyle=gr;if(shape)g.fill(toPath(shape));else g.fillRect(0,0,U,U);src=null};
  // read the source at device resolution (cached until the source changes)
  const read=()=>{if(src)return src;qg.setTransform(1,0,0,1,0,0);qg.imageSmoothingEnabled=true;qg.imageSmoothingQuality='high';qg.drawImage(M,0,0,res,res);
    const d=qg.getImageData(0,0,res,res).data,f=new Float32Array(res*res*3);for(let i=0;i<res*res;i++){f[i*3]=d[i*4]/255;f[i*3+1]=d[i*4+1]/255;f[i*3+2]=d[i*4+2]/255}return src=f};
  const nearest=(r,gg,b,n)=>{let bi=0,bd=1e9;for(let i=0;i<n;i++){const p=PAL[i],d=(r-p[0])**2*.3+(gg-p[1])**2*.59+(b-p[2])**2*.11;if(d<bd){bd=d;bi=i}}return bi};
  const nInk=()=>Object.keys(opts.palette||{}).length>2||cfg.colors>2?Math.min(4,cfg.colors||4):2;
  // SOURCE → DEVICE PIXELS. Error diffusion runs serially like the real algorithms (serpentine for FS).
  D.dither=(o={})=>{const m=o.method||'atkinson',blk=Math.max(1,o.block|0||1),fr=o.frame||0,noise=o.noise||0,n=o.colors||nInk(),y0=(o.rows||[0,1])[0]*res|0,y1=Math.ceil((o.rows||[0,1])[1]*res);
    const f=read(),W=Math.ceil(res/blk),E=new Float32Array(W*W*3);
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const sx=Math.min(res-1,x*blk+(blk>>1)),sy=Math.min(res-1,y*blk+(blk>>1)),i=(sy*res+sx)*3,j=(y*W+x)*3;E[j]=f[i];E[j+1]=f[i+1];E[j+2]=f[i+2]}
    const out=new Uint8Array(W*W),ed=m==='fs'||m==='atkinson';
    for(let y=0;y<W;y++){const rev=m==='fs'&&(y&1),xs=rev?W-1:0,xe=rev?-1:W,st=rev?-1:1;
      for(let x=xs;x!==xe;x+=st){const j=(y*W+x)*3;let r=E[j],gg=E[j+1],b=E[j+2];
        let c;
        if(m.startsWith('bayer')||m==='threshold'){const th=m==='bayer4'?(B4[(y&3)*4+(x&3)]+.5)/16:m==='bayer8'?(B8[(y&7)*8+(x&7)]+.5)/64:.5;
          // ordered dither between the two palette colours that bracket this tone (never sprinkles unrelated accents)
          let c1=0,c2=0,d1=1e9,d2=1e9;for(let i=0;i<n;i++){const p=PAL[i],d=(r-p[0])**2+(gg-p[1])**2+(b-p[2])**2;if(d<d1){d2=d1;c2=c1;d1=d;c1=i}else if(d<d2){d2=d;c2=i}}
          const p1=PAL[c1],p2=PAL[c2],vx=p2[0]-p1[0],vy=p2[1]-p1[1],vz=p2[2]-p1[2],L2=vx*vx+vy*vy+vz*vz||1,f2=cl(((r-p1[0])*vx+(gg-p1[1])*vy+(b-p1[2])*vz)/L2);
          c=f2>th?c2:c1}
        else c=nearest(r,gg,b,n);
        if(noise>0&&hash(x*7.13+y*131.7+fr*17.3+1)<noise)c=hash(x*3.1+y*91.3+fr*5.7)<.5?0:1;
        out[y*W+x]=c;
        if(ed){const p=PAL[c],er=[r-p[0],gg-p[1],b-p[2]];const push=(dx,dy,w)=>{const xx=x+dx*st,yy=y+dy;if(xx<0||xx>=W||yy>=W)return;const q=(yy*W+xx)*3;E[q]+=er[0]*w;E[q+1]+=er[1]*w;E[q+2]+=er[2]*w};
          if(m==='fs'){push(1,0,7/16);push(-1,1,3/16);push(0,1,5/16);push(1,1,1/16)}
          else{const w=1/8;push(1,0,w);push(2,0,w);push(-1,1,w);push(0,1,w);push(1,1,w);push(0,2,w)}}}}
    for(let y=y0;y<y1&&y<res;y++)for(let x=0;x<res;x++)S[y*res+x]=out[((y/blk)|0)*W+((x/blk)|0)];};
  // GLYPHS: a bitmap font rasterised once per cell size (thresholded to device pixels, like a terminal ROM font)
  const atlases={};
  const atlas=(cw,ch)=>{const key=cw+'x'+ch;if(atlases[key])return atlases[key];const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),sc=8;
    c.width=cw*sc;c.height=ch*sc;const map={};
    const glyph=chr=>{if(map[chr])return map[chr];x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.fillStyle='#000';x.textBaseline='alphabetic';x.textAlign='center';
      const fs=ch*sc*1.0;x.font=`${fs}px ${cfg.font}`;x.fillText(chr,c.width/2,c.height*.80);const d=x.getImageData(0,0,c.width,c.height).data,b=new Uint8Array(cw*ch);
      for(let gy=0;gy<ch;gy++)for(let gx=0;gx<cw;gx++){let s=0;for(let yy=0;yy<sc;yy++)for(let xx=0;xx<sc;xx++)s+=d[((gy*sc+yy)*c.width+gx*sc+xx)*4+3];b[gy*cw+gx]=s/(sc*sc*255)>.34?1:0}
      return map[chr]=b};return atlases[key]={glyph,cw,ch}};
  const blit=(bits,cw,ch,px,py,ink)=>{for(let y=0;y<ch;y++){const yy=py+y;if(yy<0||yy>=res)continue;for(let x=0;x<cw;x++){const xx=px+x;if(xx<0||xx>=res)continue;if(bits[y*cw+x])S[yy*res+xx]=ink}}};
  // SOURCE → ASCII: density picks the glyph; with edges on, strong local gradients pick a slope glyph (/ \ | _ -) like a hand ASCII artist
  D.ascii=(o={})=>{const[cw,ch]=o.cell||[5,9],ramp=o.ramp||' .\':-=+*#%@',A=atlas(cw,ch),fr=o.frame||0,sc=o.scramble,f=read(),cols=Math.floor(res/cw),rows=Math.floor(res/ch),ox=(res-cols*cw)>>1,oy=(res-rows*ch)>>1;
    const y0=(o.rows||[0,1])[0],y1=(o.rows||[0,1])[1],bgI=idx(o.bg||'bg'),BGc=PAL[bgI],FGc=PAL[1],tl=(r,g2,b)=>{const L=r*.3+g2*.59+b*.11,Lb=BGc[0]*.3+BGc[1]*.59+BGc[2]*.11,Lf=FGc[0]*.3+FGc[1]*.59+FGc[2]*.11;return cl((L-Lb)/(Lf-Lb||1e-3))};
    const noiseG='!#$%&*+/<=>?@[]^{}|~0123456789ABCDEFXZ';
    for(let r=0;r<rows;r++){const cy=(r+.5)/rows;if(cy<y0||cy>y1)continue;for(let c=0;c<cols;c++){
      let sum=0,gx=0,gy=0,acc=[0,0,0,0];const px=ox+c*cw,py=oy+r*ch;
      for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((py+y)*res+px+x)*3,v=tl(f[i],f[i+1],f[i+2]);sum+=v;gx+=v*(x-(cw-1)/2);gy+=v*(y-(ch-1)/2);acc[nearest(f[i],f[i+1],f[i+2],nInk())]++}
      const n=cw*ch,den=sum/n;let ink=1;if(acc[2]+acc[3]>acc[1]*.6)ink=acc[2]>=acc[3]?2:3;
      let chr=ramp[Math.min(ramp.length-1,Math.floor(Math.pow(den,o.gamma||.8)*(ramp.length-.01)))];
      if(o.edges!==false&&den>.12&&den<.88){const gm=Math.hypot(gx/cw,gy/ch)/n;if(gm>(o.edgeMin??.06)){const a=Math.atan2(gy/ch,gx/cw);const s=Math.abs(Math.cos(a)),t2=Math.abs(Math.sin(a));
          chr=t2>.85?(gy>0?'_':'-'):s>.85?'|':(gx*gy>0?'/':'\\');}}
      if(sc){const s=sc(c,r)*(chr===' '?(o.bgScramble??.12):1);if(s>0&&hash(c*13.1+r*71.7+fr*3.3)<s)chr=noiseG[Math.floor(hash(c*5.3+r*17.9+fr*9.1)*noiseG.length)]}
      for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)S[(py+y)*res+px+x]=bgI;
      if(chr!==' ')blit(A.glyph(chr),cw,ch,px,py,ink)}}};
  // pixel art, device pixels (x,y in device pixels)
  D.sprite=(rows,x0,y0,map={'#':1,'+':2,'*':3,'o':0})=>{rows.forEach((s,y)=>{for(let x=0;x<s.length;x++){const v=map[s[x]];if(v===undefined)continue;const xx=x0+x,yy=y0+y;if(xx>=0&&yy>=0&&xx<res&&yy<res)S[yy*res+xx]=v}})};
  // shapes in 500 units rasterised to device pixels (aliased, like QuickDraw)
  const mask=s=>{qg.setTransform(res/U,0,0,res/U,0,0);qg.clearRect(0,0,U,U);qg.fillStyle='#fff';qg.fill(toPath(s));const d=qg.getImageData(0,0,res,res).data,m=new Uint8Array(res*res);for(let i=0;i<res*res;i++)m[i]=d[i*4+3]>127?1:0;qg.setTransform(1,0,0,1,0,0);src=null;return m};
  D.pattern=(s,name,ink='fg',bgInk)=>{const m=mask(s),P=Array.isArray(name)?name:PAT[name]||PAT.gray,I=idx(ink),Bk=bgInk===undefined?-1:idx(bgInk);
    for(let y=0;y<res;y++)for(let x=0;x<res;x++)if(m[y*res+x]){if((P[y&7]>>(7-(x&7)))&1)S[y*res+x]=I;else if(Bk>=0)S[y*res+x]=Bk}};
  D.solid=(s,ink='fg')=>{const m=mask(s),I=idx(ink);for(let i=0;i<res*res;i++)if(m[i])S[i]=I};
  D.line=(x0,y0,x1,y1,ink='fg')=>{const q=res/U;let a=Math.round(x0*q),b=Math.round(y0*q);const c=Math.round(x1*q),d=Math.round(y1*q),dx=Math.abs(c-a),dy=-Math.abs(d-b),sx=a<c?1:-1,sy=b<d?1:-1;let e=dx+dy;const I=idx(ink);
    for(;;){if(a>=0&&b>=0&&a<res&&b<res)S[b*res+a]=I;if(a===c&&b===d)break;const e2=2*e;if(e2>=dy){e+=dy;a+=sx}if(e2<=dx){e+=dx;b+=sy}}};
  D.outline=(pts,ink='fg')=>{for(let i=0;i<pts.length;i++){const p=pts[i],n=pts[(i+1)%pts.length];D.line(p[0],p[1],n[0],n[1],ink)}};
  D.text=(str,col,row,ink='fg',cell=[5,9])=>{const A=atlas(cell[0],cell[1]);for(let i=0;i<str.length;i++)if(str[i]!==' ')blit(A.glyph(str[i]),cell[0],cell[1],(col+i)*cell[0],row*cell[1],idx(ink))};
  D.type=(str,col,row,n,t,ink='fg',cell=[5,9])=>{const s=str.slice(0,Math.max(0,Math.floor(n)));D.text(s,col,row,ink,cell);
    if(Math.floor(t*2.2)%2===0||n<str.length){const x=(col+s.length)*cell[0],y=row*cell[1];for(let yy=1;yy<cell[1]-1;yy++)for(let xx=0;xx<cell[0]-1;xx++)if(x+xx<res&&y+yy<res)S[(y+yy)*res+x+xx]=idx(ink)}};
  D.get=(x,y)=>S[y*res+x];D.set=(x,y,ink)=>{if(x>=0&&y>=0&&x<res&&y<res)S[y*res+x]=idx(ink)};
  // MOTION MARKS (all pure functions of the arguments)
  // firework: particles burst from (x,y) (500 units); u = 0..1 life. Each spark is a Bresenham trail; old trail
  // pixels drop out through a Bayer threshold, so the fade is carried by the dither, not by alpha.
  D.burst=(x,y,u,o={})=>{const n=o.n||28,r=o.r||110,ink=o.ink||'fg',seed=o.seed||1,q=res/U,grav=o.gravity??60;
    const P=(i,uu)=>{const a=i/n*Math.PI*2+hash(seed*31+i)*.3,sp=r*(.75+hash(seed*7+i)*.35),e=1-Math.pow(1-uu,2.2);return[x+Math.cos(a)*sp*e,y+Math.sin(a)*sp*e+grav*uu*uu]};
    for(let i=0;i<n;i++){const steps=9;for(let s2=0;s2<steps;s2++){const uu=u-s2*.035;if(uu<0)break;const age=s2/steps+Math.max(0,u-.6)*2.2,p=P(i,uu),px=Math.round(p[0]*q),py=Math.round(p[1]*q);
      if(px<0||py<0||px>=res||py>=res)continue;if(age>=(B4[(py&3)*4+(px&3)]+.5)/16)continue;S[py*res+px]=idx(ink);if(s2===0&&u<.7){for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])D.set(px+dx,py+dy,ink)}}}};
  // snowfall / starfield: deterministic flakes; size 1–2 device pixels, drift with t
  D.snow=(t,o={})=>{const n=o.n||90,ink=o.ink||'fg',sp=o.speed||40,seed=o.seed||3,q=res/U;for(let i=0;i<n;i++){const h1=hash(seed+i*1.7),h2=hash(seed*3+i*2.3),h3=hash(seed*5+i*.7),
    y=((h2*U+t*sp*(.6+h3*.8))%U),x=(h1*U+Math.sin(t*1.3+i)*6*h3+U)%U,px=Math.round(x*q),py=Math.round(y*q);if(o.mask&&!o.mask(x,y))continue;D.set(px,py,ink);if(h3>.7){D.set(px+1,py,ink);D.set(px,py+1,ink);D.set(px+1,py+1,ink)}}};
  // a small library of hand-pixelled 1-bit icons for occasions ('#' fg, '+' accent a, '*' accent b)
  D.SPRITES={
    heart:['.##...##.','#++#.#++#','#+++#+++#','#+++++++#','.#+++++#.','..#+++#..','...#+#...','....#....'],
    star:['....#....','....#....','...###...','#########','.#######.','..#####..','..##.##..','.##...##.','.#.....#.'],
    clover:['...###.###...','..#+++#+++#..','..#+++#+++#..','...#++#++#...','.##.#####.##.','#++#+++++#++#','#+++++++++++#','#++#+++++#++#','.##.##+##.##.','......#......','.......#.....','........#....'],
    bat:['#.............#','##....#.#....##','###...###...###','####.#####.####','###############','.#############.','..##..###..##..','........#......'],
    pumpkin:['.....#.....','.....#.....','..#######..','.#+++#+++#.','#++#+#+#++#','#+++###+++#','#++#####++#','#+++++++++#','.#+++#+++#.','..#######..'],
    diya:['.....+.....','....+*+....','....+*+....','.....+.....','#.........#','##.......##','.#########.','..#######..'],
    snowflake:['....#....','..#.#.#..','...###...','#.#.#.#.#','.#######.','#.#.#.#.#','...###...','..#.#.#..','....#....']};
  D.icon=(name,x,y,scale=1,map)=>{const R=D.SPRITES[name];if(!R)return;const q=res/U,x0=Math.round(x*q-R[0].length*scale/2),y0=Math.round(y*q-R.length*scale/2);
    const m=map||{'#':1,'+':2,'*':3};R.forEach((row,ry)=>{for(let rx=0;rx<row.length;rx++){const v=m[row[rx]];if(v===undefined)continue;for(let a=0;a<scale;a++)for(let b=0;b<scale;b++)D.set(x0+rx*scale+b,y0+ry*scale+a,v)}})};
  // ANY LOGO. D.useLogo(L) takes a Logo object (../logo/logo.js) and rasterises it on the device grid. With res:'auto'
  // it picks the smallest grid (of `candidates`, default 270/360/540 = 4/3/2 output px per device px at 1080) at which
  // the device-pixel mark has exactly the logo's topology (same number of parts, every hole still open) and strokes
  // are >= 3 device px, so thin-stroke logos stay crisp and complete. Returns {res, thin, mask, edge, solid, moat}.
  //   thin = strokes under ~9 device px: the mark is drawn solid (no room for texture inside); the dither lives on the
  //          ground (shadow/glow, ASCII aura) and never inside holes.
  // D.logoFill(ink) / D.logoShade(angle, lo, hi) / D.logoShadow(angle, amt, dist, blur) / D.logoAura(amt, blur): source drawing.
  // D.logoClip({moat, keyline}) after D.dither: the silhouette is re-imposed exactly: mask pixels on the edge become a
  //   1-px keyline, thin marks are solid, holes and a `moat` (px) around the mark are cleared to the ground.
  // D.logoAscii(asciiOpts): ASCII text mode for a logo — glyphs on the ground (follow the aura's contours), cells fully
  //   inside a thick mark get knocked-out glyphs by tone, the mark itself stays exact device pixels.
  let LG=null;
  const ringPath=pts=>{const p=new Path2D();pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  const rast=(n,path,rule)=>{const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});
    x.setTransform(n/U,0,0,n/U,0,0);x.fillStyle='#fff';x.fill(path,rule);const d=x.getImageData(0,0,n,n).data,m=new Uint8Array(n*n);for(let i=0;i<n*n;i++)m[i]=d[i*4+3]>=128?1:0;return m};
  const comps=(m,n,val,eight)=>{const seen=new Uint8Array(n*n),st=new Int32Array(n*n);let count=0;
    const nb=eight?[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]];
    for(let s0=0;s0<n*n;s0++){if(seen[s0]||m[s0]!==val)continue;count++;let sp=0;st[sp++]=s0;seen[s0]=1;
      while(sp){const i=st[--sp],x=i%n,y=(i/n)|0;for(const[dx,dy]of nb){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=n||yy>=n)continue;const j=yy*n+xx;if(!seen[j]&&m[j]===val){seen[j]=1;st[sp++]=j}}}}return count};
  const dilate=(m,n,r)=>{let a=m;for(let k=0;k<r;k++){const b=new Uint8Array(a),eight=k%2===1;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;if(a[i])continue;
    if((x>0&&a[i-1])||(x<n-1&&a[i+1])||(y>0&&a[i-n])||(y<n-1&&a[i+n])||(eight&&((x>0&&y>0&&a[i-n-1])||(x<n-1&&y>0&&a[i-n+1])||(x>0&&y<n-1&&a[i+n-1])||(x<n-1&&y<n-1&&a[i+n+1]))))b[i]=1}a=b}return a};
  D.useLogo=(L,o={})=>{const want=o.res??'auto',cands=want==='auto'?(o.candidates||[270,360,540]):[want];
    const parts=L.parts.length,holes=L.parts.reduce((a,p)=>a+p.holes.length,0);let n=cands[cands.length-1],m=null,ok=false;
    for(const c of cands){if(L.strokeWidth*c/U<(o.minStroke??3)&&c!==cands[cands.length-1])continue;const mm=rast(c,L.path,'evenodd');
      if(comps(mm,c,1,false)===parts&&comps(mm,c,0,true)===holes+1){n=c;m=mm;ok=true;break}m=mm;n=c}
    setRes(n);const solidP=new Path2D();L.parts.forEach(p=>solidP.addPath(ringPath(p.outer)));const solid=rast(n,solidP,'nonzero');
    const edge=new Uint8Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;if(!m[i])continue;if(x===0||y===0||x===n-1||y===n-1||!m[i-1]||!m[i+1]||!m[i-n]||!m[i+n])edge[i]=1}
    const sw=L.strokeWidth*n/U,thin=o.thin??(sw<(o.thinBelow??9));
    LG={L,res:n,mask:m,edge,solid,solidPath:solidP,thin,strokePx:sw,topologyOk:ok,moats:{}};return LG};
  D.logoInfo=()=>LG;
  const moat=r=>LG.moats[r]||(LG.moats[r]=dilate(LG.solid,LG.res,r));
  D.logoFill=(ink='fg')=>{g.fillStyle=inkCss(ink);g.fill(LG.L.path,'evenodd');src=null};
  // light from `angle` (radians, screen space): the lit side is at tone hi, the far side lo (1 = full mark colour)
  D.logoShade=(angle,lo,hi=1)=>{const b=LG.L.box,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,r=Math.hypot(b[2]-b[0],b[3]-b[1])/2,dx=Math.cos(angle)*r,dy=Math.sin(angle)*r;
    const gr=g.createLinearGradient(cx+dx,cy+dy,cx-dx,cy-dy);gr.addColorStop(0,toneCss(hi));gr.addColorStop(1,toneCss(lo));g.fillStyle=gr;g.fill(LG.L.path,'evenodd');src=null};
  const blurred=(amt,blur,dx,dy)=>{g.save();g.filter=`blur(${Math.max(.1,blur*M.width/U).toFixed(2)}px)`;g.globalAlpha=cl(amt);g.translate(dx,dy);g.fillStyle=inkCss('fg');g.fill(LG.solidPath);g.restore();src=null};
  D.logoShadow=(angle,amt=.5,dist=12,blur=6)=>blurred(amt,blur,-Math.cos(angle)*dist,-Math.sin(angle)*dist);
  D.logoAura=(amt=.6,blur=22)=>blurred(amt,blur,0,0);
  D.logoClip=(o={})=>{const n=res,m=LG.mask,e=LG.edge,R=moat(o.moat??2),F=idx(o.ink||'fg'),Bg=idx(o.bg||'bg'),kl=o.keyline!==false,solidIn=o.solid??LG.thin;
    for(let i=0;i<n*n;i++){if(m[i]){if(solidIn||(kl&&e[i]))S[i]=F}else if(R[i])S[i]=Bg}};
  D.logoAscii=(o={})=>{D.ascii(Object.assign({edges:true},o));const n=res,m=LG.mask,R=moat(o.moat??2),F=idx(o.ink||'fg'),Bg=idx(o.bg||'bg');
    for(let i=0;i<n*n;i++)if(R[i])S[i]=m[i]?F:Bg;
    if(!LG.thin){const[cw,ch]=o.cell||[5,9],A=atlas(cw,ch),f=read(),cols=Math.floor(n/cw),rows=Math.floor(n/ch),ox=(n-cols*cw)>>1,oy=(n-rows*ch)>>1,kr=o.knock||' .:-=+*#',fc=PAL[F],bc=PAL[Bg];
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const px=ox+c*cw,py=oy+r*ch;let all=true,tone=0;
        // a cell is knocked out only if it and a 1-px ring around it are mark (glyphs never touch the silhouette)
        for(let y=-1;y<=ch&&all;y++)for(let x=-1;x<=cw;x++){const xx=px+x,yy=py+y;if(xx<0||yy<0||xx>=n||yy>=n||!m[yy*n+xx]||(x>=0&&y>=0&&x<cw&&y<ch&&LG.edge[yy*n+xx])){all=false;break}}
        if(!all)continue;for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((py+y)*n+px+x)*3,l=f[i]*.3+f[i+1]*.59+f[i+2]*.11,lb=bc[0]*.3+bc[1]*.59+bc[2]*.11,lf=fc[0]*.3+fc[1]*.59+fc[2]*.11;tone+=cl((l-lb)/((lf-lb)||1e-3))}
        tone/=cw*ch;let chr=kr[Math.min(kr.length-1,Math.floor(Math.pow(1-tone,.8)*kr.length*1.6))];
        if(o.scramble){const s2=o.scramble(c,r);if(s2>0&&hash(c*13.1+r*71.7+(o.frame||0)*3.3)<s2*.6)chr='!#$%&*+/<=>?@'[Math.floor(hash(c*5.3+r*17.9+(o.frame||0)*9.1)*13)]}
        if(chr!==' ')blit(A.glyph(chr),cw,ch,px,py,Bg)}}};
  D.screen=()=>S;
  const MED={crt:0,lcd:1,eink:2,thermal:3};
  D.display=(t,o={})=>{const k=o.k??1;const rgb=new Uint8Array(res*res*3);const P8=PAL.map(p=>p.map(x=>Math.round(x*255)));
    for(let i=0;i<res*res;i++){const p=P8[S[i]];rgb[i*3]=p[0];rgb[i*3+1]=p[1];rgb[i*3+2]=p[2]}
    gl.viewport(0,0,canvas.width,canvas.height);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TS);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,res,res,0,gl.RGB,gl.UNSIGNED_BYTE,rgb);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,TM);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,o.clean||M);
    const med=MED[o.medium||cfg.medium]??0;
    gl.uniform1f(un('res'),res);gl.uniform1f(un('ppd'),canvas.width/res);gl.uniform1f(un('k'),k);gl.uniform1f(un('fr'),Math.floor(t*(o.fps??cfg.fps)));gl.uniform1f(un('med'),med);
    gl.uniform1f(un('curv'),o.curvature??cfg.curvature);gl.uniform1f(un('mask'),(o.mask??cfg.mask)*k);gl.uniform1f(un('wipe'),o.wipe??-1);gl.uniform1f(un('flash'),o.flash||0);
    gl.uniform1f(un('scan'),o.scan??cfg.scan);gl.uniform1f(un('bloomAmt'),(o.bloom??cfg.bloom)*k);gl.uniform1f(un('glow'),(o.glow??cfg.glow)*k);
    gl.uniform3fv(un('BG'),PAL[0]);gl.uniform3fv(un('FG'),PAL[1]);gl.uniform3fv(un('OUT'),hex(cfg.outside));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  return D};
// brand palette from a logo: mark colour as ink, its ground (or a sensible one) as paper/phosphor floor
Dither.logoPalette=(L,ground)=>{const c=hex(L.color||'#000'),l=c[0]*.3+c[1]*.59+c[2]*.11;return{bg:ground||L.background||(l<.55?'#f3f3ef':'#121212'),fg:L.color||'#000'}};
})();
