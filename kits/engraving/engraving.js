// Engraving kit: copperplate / steel engraving and banknote line work in code.
// Two parts, like the real craft:
//   1. MARKS — you engrave the plate: burin lines that swell and taper (E.burin), families of lines that follow a form
//              and carry tone by their width (E.engrave / E.courses / E.rule), dot-and-flick work (E.stipple) and
//              rose-engine lathe work (E.guilloche, E.lathe). Every line's half-width is set by the tone it must carry.
//   2. PRINT — E.print(t) pulls the plate onto damp paper: ink spreads a hair into the paper, thin lines hold less ink,
//              a faint wiped film of plate tone, the plate's bevel embossed into the sheet, laid paper.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of its arguments (seeded).
//
// const E = Engraving(canvas, {paper:'#efe6d2', inks:{key:'#1d1a17', a:'#2f5a45', b:'#9b2a2a'}, plate:[26,26,474,474]});
// three inks: key, a (second ink: green ground/fir), b (third ink: red cord/berries); any colours
// E.begin()                         blank plate (call each frame, then engrave, then print)
// E.burin(pts, w, ink)              one burin line along a polyline; w = half-width number or (u)=>half-width; lozenge ends
// E.engrave(fam, o)                 a family of lines: fam(s,u)→[x,y], s = which line 0..1, u = along it 0..1.
//                                   o.n lines, o.tone(x,y,s,u)→0..1 (1 = lines merge to solid), o.spacing (for width),
//                                   o.cut(s)→0..1 how far the burin has travelled along line s (line cutting in),
//                                   o.clip (shape), o.ink, o.seed, o.ends (taper length), o.dir (+1/-1 cutting direction),
//                                   o.pressure (0.1: the hand's slow swell along a line), o.gamma (tone curve)
// E.courses(railA, railB, o)        lines strung between two rails (polylines or (s)=>[x,y]): contour hatching on a form
// E.fan(apex, rail, o)              lines from a point out to a rail (radiating hatching, cross-hatch on a face)
// E.rule(shape, o)                  ruled tint: straight or wavy parallel lines clipped to a shape (o.angle, o.wave)
// E.stipple(shape, o)               engraver's dots and flicks, size by o.tone, o.angle flick direction, o.cut(x,y) reveal
// E.guilloche(cx,cy,o)              rose-engine rosette band between radii o.r0..o.r1, o.strands, o.petals, o.sweep 0..1
// E.lathe(cx,cy,o)                  lathe-work net: concentric wavy rings crossing (the banknote "lace" ground);
//                                   o.wave/o.waves/o.twist ripple the rings as a group (the lace's slow undulation), o.weight(f) by radius
// E.circle(cx,cy,r,w,ink,sweep)     a ruled circle
// E.cached(key,fn)                  draw fn's marks once into a cached layer, then stamp it (finished ornament, fast loops)
// E.print(t,{k,wipe})               print. k = 0 shows the clean flat drawing on white, 1 = full intaglio print.
//                                   wipe (0..1, optional) sweeps a tarlatan smear of plate tone across the sheet.
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k, ss=x=>{x=cl(x);return x*x*(3-2*x)};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
// inks are channels of the offscreen plate drawing, composited additively: key = red, a = green, b = blue
const CODE={key:'#ff0000',a:'#00ff00',b:'#0000ff'};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,s,tone,wipe,res;
uniform vec3 P,K,A,B,FP,FK;uniform vec4 pl;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.03+7.1)*.28+v(p*4.11+3.3)*.14+v(p*8.3+1.7)*.08;}
vec3 tx(vec2 q){return texture2D(m,q).rgb;}
float box(vec2 q,vec4 r,float rad){vec2 c=(r.xy+r.zw)*.5,e=(r.zw-r.xy)*.5-rad;vec2 d=abs(q-c)-e;return length(max(d,0.))+min(max(d.x,d.y),0.)-rad;}
void main(){vec2 q=u*500.;
 // tiny wander of the sheet against the plate (damp paper), then ink spread into the fibres
 vec2 w=(vec2(fb(q*.9+s),fb(q*.9+19.+s))-.5)*.22*k/500.;vec2 uv=u+w;
 vec3 c0=tx(uv);vec3 sp=vec3(0.);float R1=.55/500.,R2=1.25/500.;vec3 sb=vec3(0.);
 for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec2 o=vec2(cos(a),sin(a));sp+=tx(uv+o*R1);sb+=tx(uv+o*R2);}sp/=8.;sb/=8.;
 float fn=fb(q*2.7+s*3.),ff=v(q*6.5+s*5.);
 vec3 base=mix(c0,c0*.55+sp*.45,k);
 vec3 cov=smoothstep(.5-.25,.5+.25,base+(fn-.5)*.32*k+(ff-.5)*.16*k);cov=mix(c0,cov,k);
 // thin lines hold less ink; wide lines and dense areas print full and slightly glossy-dark
 vec3 dens=mix(vec3(1.),.66+.34*smoothstep(.12,.7,sb)+(fn-.5)*.12,k);
 // paper: cream, laid lines and chain lines, fibre, a few inclusions
 float laid=sin(q.y*6.2832/1.05+fb(q*vec2(.05,.4))*2.)*.5+.5,chain=exp(-pow(mod(q.x+fb(q*.03)*6.,38.)-19.,2.)*.08);
 float fib=fb(q*vec2(.7,.18)+40.)*.6+fb(q*vec2(.16,.8)+9.)*.4,spk=smoothstep(.93,.99,v(q*.9+77.))*smoothstep(.55,.8,fb(q*.04+3.));
 vec3 paper=P*(1.-(laid-.5)*.022-chain*.018-(fib-.5)*.06-(h(q*2.1)-.5)*.02)-spk*.12;
 // plate: pressed area, its bevel embossed into the sheet (light from upper left), plate tone left by the wipe
 float d=box(q,pl,3.5),bw=1.3,hgt=smoothstep(-bw,bw,d),dx=smoothstep(-bw,bw,box(q+vec2(.6,0),pl,3.5))-hgt,dy=smoothstep(-bw,bw,box(q+vec2(0,.6),pl,3.5))-hgt;
 float lit=(dx+dy)*.7;float inside=1.-smoothstep(-.5,.5,d);
 vec2 sw=q*.010;float swirl=fb(vec2(sw.x*1.7+sin(sw.y*3.1)*.8,sw.y*.7+cos(sw.x*2.3)*.6)*2.+11.),streak=fb(vec2(q.x*.004+q.y*.02,q.y*.004-q.x*.02)*vec2(1.,6.)+5.);
 float edgeT=exp(-max(-d,0.)/14.)*.9;
 float film=inside*tone*(pow(swirl,2.)*.7+streak*.5+edgeT)*(.8+fn*.4);
 float bevel=inside*exp(-pow(d+.9,2.)/.5)*tone;
 // the tarlatan sweep: a band of heavier smeared film along the wipe front
 float wf=(q.x+q.y)/1000.,band=wipe>0.?exp(-pow((wf-(wipe*1.4-.2))*9.,2.))*inside*(.6+fb(q*vec2(.03,.25)+20.)*.9):0.;
 film+=band*1.6;
 paper=mix(paper,P*(1.-(fib-.5)*.05),inside*.6);
 vec3 c=mix(FP,paper,k);
 c*=1.-k*(film*.07+bevel*.22)*(vec3(1.)-K*.6);
 c+=k*(lit*vec3(.16)+(1.-inside)*.01);
 // ink: key then accent, multiply like overprint, ink colour varies a touch with load
 vec3 kc=mix(FK,K*(1.+(fn-.5)*.1),k),ac=mix(vec3(0.,.55,.3),A*(1.+(fn-.5)*.1),k);
 // an ink lighter than the paper (white on a brand colour) is opaque: it covers, it doesn't multiply
 float lp=lum(mix(FP,P,k));
 if(lum(A)>lp)c=mix(c,ac,cov.g*dens.g*.92);else c*=mix(vec3(1.),ac,cov.g*dens.g);
 // third ink (b: a red for cords, berries, hearts), printed the same way
 vec3 bc=B*(1.+(fn-.5)*.1*k);
 if(lum(B)>lp)c=mix(c,bc,cov.b*dens.b*.92);else c*=mix(vec3(1.),bc,cov.b*dens.b);
 if(lum(kc)>lp)c=mix(c,kc,cov.r*mix(1.,dens.r*.96,k));
 else{c=mix(c,c*kc*1.4+kc*.3,cov.r*dens.r);c=mix(c,kc,cov.r*dens.r*.55);}
 gl_FragColor=vec4(c,1);}`;

window.Engraving=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas');let g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#efe6d2',plate:[26,26,474,474],plateTone:1,jitterFps:6},opts);
  cfg.flat=Object.assign({paper:'#ffffff',key:'#000000'},opts.flat||{});
  cfg.inks=Object.assign({key:'#1d1a17',a:'#2f5a45',b:'#9b2a2a'},opts.inks||{});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const un=n=>gl.getUniformLocation(pg,n);
  const E={g,U,cfg,hash};
  const ink=n=>CODE[n]||n;E.ink=ink;
  E.resize=n=>{canvas.width=canvas.height=M.width=M.height=n;};
  E.begin=()=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,U,U);g.globalCompositeOperation='lighter';};
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  E.path=toPath;
  E.fill=(s,i='key')=>{g.fillStyle=ink(i);g.fill(toPath(s));};
  // clip helper: run f with drawing clipped to shape (or to a half-plane function list)
  E.clip=(s,f)=>{g.save();g.clip(toPath(s));f();g.restore()};
  // One burin line: a polygon around the path whose half-width follows w(u) and closes to a point at both ends
  // (the lozenge: the burin enters at an angle, swells to full depth, and is lifted out).
  const resample=(P,st)=>{const o=[P[0]];for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],d=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.ceil(d/st));for(let q=1;q<=m;q++)o.push([mix(a[0],b[0],q/m),mix(a[1],b[1],q/m)])}return o};
  E.resample=resample;
  E.burin=(pts,w,i='key',ends,closed)=>{if(pts.length<2)return;if(pts.length<6)pts=resample(pts,1.2);const n=pts.length;const L=[0];for(let j=1;j<n;j++)L.push(L[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));
    const tot=L[n-1]||1,wf=typeof w==='function'?w:()=>w,te=ends??Math.max(2,(typeof w==='number'?w:1)*5);
    const left=[],right=[];for(let j=0;j<n;j++){const a=pts[Math.max(0,j-1)],b=pts[Math.min(n-1,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
      const e=closed?1:Math.min(1,L[j]/te,(tot-L[j])/te),ww=wf(L[j]/tot)*Math.pow(cl(e),.8);left.push([pts[j][0]+nx*ww,pts[j][1]+ny*ww]);right.push([pts[j][0]-nx*ww,pts[j][1]-ny*ww])}
    g.fillStyle=ink(i);g.beginPath();g.moveTo(...left[0]);for(let j=1;j<n;j++)g.lineTo(...left[j]);for(let j=n-1;j>=0;j--)g.lineTo(...right[j]);g.closePath();g.fill()};
  // A family of tonal lines. Width carries tone: on lines `spacing` apart, coverage = 2w/spacing, so w = tone·spacing/2.
  // Where tone falls under a hairline the line breaks, each piece tapering to a point. o.cut(s) reveals the line
  // progressively along u (the burin travelling); the cutting front tapers like the burin's point.
  E.engrave=(fam,o={})=>{const n=o.n??60,sp=o.spacing??2.6,tone=o.tone||(()=>.5),cut=o.cut||(()=>1),i=o.ink||'key',seed=o.seed??1,
      wmin=o.hair??.2,wmax=o.wmax??sp*.62,ends=o.ends??3,st=o.step??1.4,dir=o.dir??1,gam=o.gamma??1;
    const go=()=>{for(let j=0;j<n;j++){const s=(j+.5+(hash(seed*31+j)-.5)*.16)/n,c=cl(cut(s));if(c<=0)continue;
      const a=fam(s,0),b=fam(s,1),len=Math.hypot(b[0]-a[0],b[1]-a[1])+1e-6,N=Math.max(3,Math.ceil(len/st)),jw=.88+hash(seed*7+j)*.24,wob=(hash(seed*13+j)-.5)*.5;
      let run=[],rw=[];const flush=()=>{if(run.length>1){const W=rw.slice();E.burin(run,u=>{const x=u*(W.length-1),q=Math.floor(x),f=x-q;return mix(W[q],W[Math.min(W.length-1,q+1)],f)},i,ends)}run=[];rw=[]};
      for(let m=0;m<=N;m++){let u=m/N;if(dir<0)u=1-u;const prog=dir<0?1-u:u;if(prog>c+1e-9){break}
        const p=fam(s,u),bend=Math.sin(Math.PI*u)*wob;const p2=fam(s,Math.min(1,u+.01)),p1=fam(s,Math.max(0,u-.01)),dx=p2[0]-p1[0],dy=p2[1]-p1[1],d=Math.hypot(dx,dy)||1;
        const x=p[0]-dy/d*bend,y=p[1]+dx/d*bend;let tv=cl(tone(x,y,s,u));tv=Math.pow(tv,gam);
        const pr=1+(o.pressure??.1)*(Math.sin(u*len*.09+j*1.7)*.6+Math.sin(u*len*.031+j*.37)*.4);let ww=Math.min(wmax,tv*sp*.5*jw*1.08*pr);const tip=(c-prog)*len;if(c<1)ww*=Math.pow(cl(tip/4),.7);
        if(ww>wmin){run.push([x,y]);rw.push(ww)}else flush()}
      flush()}};
    if(o.clip)E.clip(o.clip,go);else go()};
  // contour lines strung between two rails (each rail: (s)=>[x,y] or [p,q] segment); o.bow bends each line
  const rail=r=>typeof r==='function'?r:(s=>[mix(r[0][0],r[1][0],s),mix(r[0][1],r[1][1],s)]);
  E.courses=(A,B,o={})=>{const ra=rail(A),rb=rail(B),bow=o.bow??0;E.engrave((s,u)=>{const a=ra(s),b=rb(s),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,bb=Math.sin(Math.PI*u)*bow*L/100;
      return[mix(a[0],b[0],u)-dy/L*bb,mix(a[1],b[1],u)+dx/L*bb]},o)};
  E.fan=(P,B,o={})=>{const rb=rail(B);E.courses(()=>P,rb,o)};
  // ruled tint (ruling machine): parallel straight or wavy lines across a shape, tone by width
  E.rule=(shape,o={})=>{const ang=o.angle??0,sp=o.spacing??2.4,wave=o.wave||0,per=o.period||24,c=Math.cos(ang),s=Math.sin(ang),R=360,n=Math.ceil(2*R/sp);
    E.engrave((q,u)=>{const r=-R+q*2*R,x=-R+u*2*R,yy=r+Math.sin(x/per*6.2832+r*.05)*wave;return[250+c*x-s*yy,250+s*x+c*yy]},Object.assign({n,spacing:sp,ends:1.5,step:2,clip:shape},o))};
  // dot and flick work: tiny lozenges on a jittered grid, size by tone. o.cut(x,y)→0..1 reveals them.
  E.stipple=(shape,o={})=>{const sp=o.spacing??3.2,tone=o.tone||(()=>.3),ang=o.angle??-.6,i=o.ink||'key',seed=o.seed??5,cut=o.cut||(()=>1),fl=o.flick??1.8;
    E.clip(shape,()=>{const b=o.bounds||[0,0,U,U];for(let y=b[1],r=0;y<b[3];y+=sp*.866,r++)for(let x=b[0]+(r%2)*sp/2;x<b[2];x+=sp){const h1=hash(seed+r*977+x*1.37),h2=hash(seed*3+r*31+x*.71);
      const px=x+(h1-.5)*sp*.5,py=y+(h2-.5)*sp*.5,tv=cl(tone(px,py)),c=cl(cut(px,py));if(tv*c<.04||h1>tv*2.2)continue;
      const r0=Math.sqrt(tv)*sp*.36*c,a=ang+(h2-.5)*.5,lx=Math.cos(a)*r0*fl,ly=Math.sin(a)*r0*fl,nx=-ly/fl*.7,ny=lx/fl*.7;
      g.fillStyle=ink(i);g.beginPath();g.moveTo(px-lx,py-ly);g.quadraticCurveTo(px+nx,py+ny,px+lx,py+ly);g.quadraticCurveTo(px-nx,py-ny,px-lx,py-ly);g.fill()}})};
  // rose-engine rosette band: `strands` copies of r(θ)=mid+amp·sin(petals·θ+phase) laid in a band, uniform machine lines
  E.guilloche=(cx,cy,o={})=>{const r0=o.r0??150,r1=o.r1??175,N=o.strands??16,P=o.petals??24,lw=o.width??.32,i=o.ink||'key',sw=cl(o.sweep??1),a0=o.start??-Math.PI/2,
      mid=(r0+r1)/2,amp=(r1-r0)/2,sec=o.second??.0,M2=o.mod??3;if(sw<=0)return;
    g.strokeStyle=ink(i);g.lineWidth=lw;g.lineJoin='round';const steps=Math.ceil(1400*sw);
    for(let j=0;j<N;j++){const ph=j/N*Math.PI*2/ (o.spread??1);g.beginPath();for(let m=0;m<=steps;m++){const th=a0+m/steps*Math.PI*2*sw,
        r=mid+amp*(1-sec)*Math.sin(P*th+ph)+amp*sec*Math.sin(P*M2*th-ph*2);const x=cx+Math.cos(th)*r,y=cy+Math.sin(th)*r;m?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}};
  // lathe-work net: concentric rings, each a gentle wave, crossing their neighbours (the lace ground of banknotes)
  E.lathe=(cx,cy,o={})=>{const r0=o.r0??40,r1=o.r1??170,n=o.rings??40,P=o.petals??30,amp=o.amp??3.2,lw=o.width??.3,i=o.ink||'key',sw=cl(o.sweep??1),a0=o.start??-Math.PI/2,
      wt=o.weight||(()=>1);if(sw<=0)return;g.strokeStyle=ink(i);
    for(let j=0;j<n;j++){const r=mix(r0,r1,j/(n-1)),ww=lw*wt(j/(n-1));if(ww<.05)continue;g.lineWidth=ww;
      for(const sgn of[1,-1]){g.beginPath();const steps=Math.ceil(r*6*sw);for(let m=0;m<=steps;m++){const th=a0+m/steps*Math.PI*2*sw,rr=r+amp*Math.sin(P*th*sgn+j*.9)+(o.wave??0)*Math.sin((o.waves??12)*th+r*(o.twist??.08));
        const x=cx+Math.cos(th)*rr,y=cy+Math.sin(th)*rr;m?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}}};
  E.circle=(cx,cy,r,w,i='key',sw=1,a0=-Math.PI/2)=>{if(sw<=0)return;const n=Math.ceil(r*2*sw)+2,pts=[];for(let m=0;m<=n;m++){const a=a0+m/n*Math.PI*2*cl(sw);pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
    if(sw>=1){g.strokeStyle=ink(i);g.lineWidth=w*2;g.beginPath();pts.forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p));g.closePath();g.stroke()}else E.burin(pts,w,i,3)};
  // outline a polygon with burin lines, one per edge, each meeting the next at the corner
  E.outline=(pts,w,i='key',sw=1)=>{const n=pts.length;for(let j=0;j<n;j++){const a=pts[j],b=pts[(j+1)%n],f=cl(sw*n-j);if(f<=0)break;
      E.burin([a,[mix(a[0],b[0],f),mix(a[1],b[1],f)]],w,i,.6)}};
  // cache a finished, unchanging group of marks (a completed lathe ground, a full rosette) and stamp it back each frame;
  // the current clip still applies, so it can be wiped. key: any string that changes when the marks change.
  const cache={};E.cached=(key,f)=>{let c=cache[key];if(!c||c.width!==M.width){c=document.createElement('canvas');c.width=c.height=M.width;
      const keep=g;const cg=c.getContext('2d');E.g=cg;g=cg;const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='lighter';f();g=keep;E.g=keep;cache[key]=c}
    g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(c,0,0);g.restore()};
  // ---- any logo: lines that follow a form given by its distance field (see Engraving.form) ----
  // E.lines(polys, o): burin lines along given polylines. o.tone(x,y,i,u)→0..1 sets the half-width (tone·spacing/2);
  // below a hairline the line breaks and tapers. o.cut(i)→0..1 how far the burin has travelled along line i.
  // polys may carry .closed=true (no end taper, the loop closes on itself).
  E.lines=(polys,o={})=>{const sp=o.spacing??2.4,tone=o.tone||(()=>.5),cut=o.cut||(()=>1),i=o.ink||'key',seed=o.seed??1,
      wmin=o.hair??.2,wmax=o.wmax??sp*.62,ends=o.ends??2.5,gam=o.gamma??1,st=o.step??1.3,n=polys.length;
    const go=()=>{for(let j=0;j<n;j++){let P=polys[j];const c=cl(cut(j/Math.max(1,n-1),P));if(c<=0||P.length<2)continue;
      const closed=P.closed&&c>=1;P=resample(closed?P.concat([P[0]]):P,st);const N=P.length;
      const Ls=[0];for(let m=1;m<N;m++)Ls.push(Ls[m-1]+Math.hypot(P[m][0]-P[m-1][0],P[m][1]-P[m-1][1]));const len=Ls[N-1]||1,jw=.9+hash(seed*7+j)*.2;
      const W=new Float32Array(N);let lim=N;
      for(let m=0;m<N;m++){const u=Ls[m]/len;if(u>c){lim=m;break}let tv=Math.pow(cl(tone(P[m][0],P[m][1],j,u)),gam);
        const pr=1+(o.pressure??.08)*(Math.sin(Ls[m]*.09+j*1.7)*.6+Math.sin(Ls[m]*.031+j*.37)*.4);let ww=Math.min(wmax,tv*sp*.5*jw*1.08*pr);
        if(c<1)ww*=Math.pow(cl((c*len-Ls[m])/4),.7);W[m]=ww}
      // whole loop above the hairline: one closed burin line; otherwise split into tapered runs
      let all=closed;if(all)for(let m=0;m<lim;m++)if(W[m]<=wmin){all=false;break}
      if(all){E.burin(P,u=>{const x=u*(N-1),q=Math.floor(x),f=x-q;return mix(W[q],W[Math.min(N-1,q+1)],f)},i,0,true);continue}
      let run=[],rw=[];const flush=()=>{if(run.length>1){const R=rw.slice();E.burin(run,u=>{const x=u*(R.length-1),q=Math.floor(x),f=x-q;return mix(R[q],R[Math.min(R.length-1,q+1)],f)},i,ends)}run=[];rw=[]};
      for(let m=0;m<lim;m++){if(W[m]>wmin){run.push(P[m]);rw.push(W[m])}else flush()}flush()}};
    if(o.clip)E.clip(o.clip,go);else go()};
  // E.contours(F, o): contour hatching on a logo form F = Engraving.form(L): lines parallel to the outline at
  // signed distances o.from..o.to (negative = inside the mark, positive = outside, holes included), o.spacing apart.
  // tone(x,y,d,nx,ny,i,u): d = the line's distance, (nx,ny) = outward normal there (for light).
  E.contours=(F,o={})=>{const sp=o.spacing??2.4,a=o.from??-60,b=o.to??0,lv=[];
    if(o.levels)lv.push(...o.levels);else for(let d=a+sp*.5;d<b;d+=sp)lv.push(d);
    const polys=[],lev=[];lv.forEach(d=>F.iso(d).forEach(p=>{polys.push(p);lev.push(d)}));
    const tn=o.tone||(()=>.5);
    E.lines(polys,Object.assign({},o,{spacing:sp,tone:(x,y,j,u)=>{const g=F.normal(x,y);return tn(x,y,lev[j],g[0],g[1],j,u)},
      cut:o.cut?(s,P)=>o.cut(s,P,lev[polys.indexOf(P)]):undefined}))};
  // E.keyline(F, w): a fine burin line round every ring of the mark (outer edges and holes): holds the exact silhouette.
  // sw 0..1 draws it on.
  E.keyline=(F,w=.6,i='key',sw=1)=>{if(sw<=0)return;F.rings.forEach(r=>{if(sw>=1){const P=r.slice();E.burin(resample(P.concat([P[0]]),1.2),w,i,0,true)}
      else{const n=Math.max(2,Math.floor(r.length*sw));E.burin(r.slice(0,n),w,i,2)}})};
  E.print=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),Math.floor(t*(o.jitterFps??cfg.jitterFps))%3*.37);gl.uniform1f(un('tone'),cfg.plateTone*(o.tone??1));gl.uniform1f(un('wipe'),o.wipe??0);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('K'),hex(cfg.inks.key));gl.uniform3fv(un('A'),hex(cfg.inks.a));gl.uniform3fv(un('B'),hex(cfg.inks.b));gl.uniform3fv(un('FP'),hex(cfg.flat.paper));gl.uniform3fv(un('FK'),hex(cfg.flat.key));gl.uniform4fv(un('pl'),cfg.plate);
    gl.drawArrays(gl.TRIANGLES,0,3)};
  // occasion pieces (engraving-props.js, if loaded): E.props.fir(...), E.props.holly(...), ...
  if(window.Engraving.props)E.props=window.Engraving.props(E);
  return E};

// Engraving.form(L, {res, outer}) — the distance field of any logo, for form-following line work.
//   L: a Logo object (../logo/logo.js), or {path:Path2D (evenodd), polys:()=>rings}.
//   F.d(x,y)       signed distance in drawing units (<0 inside the mark, >0 outside; holes count as outside)
//   F.normal(x,y)  unit vector pointing away from the mark (outward); use it for light
//   F.iso(d)       the contour at distance d as closed polylines (cached): d<0 runs inside parallel to the edge,
//                  d>0 echoes the outline outside it and into the holes
//   F.rings, F.path, F.strokeWidth, F.box
window.Engraving.form=function(L,o={}){
  const S=o.res??2,N=500*S,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
  g.setTransform(S,0,0,S,0,0);g.fillStyle='#fff';
  // o.outer: only the outer edges count (holes filled): the distance from the mark's silhouette, for grounds that
  // must stay outside it rather than show through its holes
  if(o.outer&&L.parts){L.parts.forEach(P=>{g.beginPath();P.outer.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()})}
  else g.fill(L.path,'evenodd');
  const px=g.getImageData(0,0,N,N).data,INF=1e20;
  // exact Euclidean distance transform (Felzenszwalb–Huttenlocher), once for inside and once for outside
  const edt=inside=>{const f=new Float64Array(N*N);for(let i=0;i<N*N;i++)f[i]=((px[i*4+3]>127)===inside)?INF:0;
    const z=new Float64Array(N+1),v=new Int32Array(N),d=new Float64Array(N),q=new Float64Array(N);
    const pass=(get,set)=>{for(let i=0;i<N;i++)q[i]=get(i);let k=0;v[0]=0;z[0]=-INF;z[1]=INF;
      for(let i=1;i<N;i++){let s;do{const r=v[k];s=((q[i]+i*i)-(q[r]+r*r))/(2*i-2*r);if(s<=z[k])k--;else break}while(k>=0);k++;v[k]=i;z[k]=s;z[k+1]=INF}
      k=0;for(let i=0;i<N;i++){while(z[k+1]<i)k++;const r=v[k];d[i]=(i-r)*(i-r)+q[r]}for(let i=0;i<N;i++)set(i,d[i])};
    for(let x=0;x<N;x++)pass(y=>f[y*N+x],(y,val)=>f[y*N+x]=val);
    for(let y=0;y<N;y++)pass(x=>f[y*N+x],(x,val)=>f[y*N+x]=val);return f};
  const fo=edt(false),fi=edt(true);// fo: outside pixels: squared distance to the mark; fi: inside pixels: to the ground
  let D=new Float32Array(N*N);for(let i=0;i<N*N;i++){const ins=px[i*4+3]>127;D[i]=(ins?-(Math.sqrt(fi[i])-.5):(Math.sqrt(fo[i])-.5))/S}
  // a light blur takes the pixel stairs out of the field
  for(let p=0;p<2;p++){const T=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0,n=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=N||Y>=N)continue;s+=D[Y*N+X];n++}T[y*N+x]=s/n}D=T}
  const at=(X,Y)=>D[Math.max(0,Math.min(N-1,Y))*N+Math.max(0,Math.min(N-1,X))];
  const d=(x,y)=>{const X=x*S-.5,Y=y*S-.5,x0=Math.floor(X),y0=Math.floor(Y),fx=X-x0,fy=Y-y0;
    return (at(x0,y0)*(1-fx)+at(x0+1,y0)*fx)*(1-fy)+(at(x0,y0+1)*(1-fx)+at(x0+1,y0+1)*fx)*fy};
  const normal=(x,y)=>{const e=.9,gx=d(x+e,y)-d(x-e,y),gy=d(x,y+e)-d(x,y-e),l=Math.hypot(gx,gy)||1;return[gx/l,gy/l]};
  // marching squares, chained into polylines, in drawing units
  const cache={};
  const iso=lv=>{const key=lv.toFixed(3);if(cache[key])return cache[key];
    const segs=new Map(),add=(a,b)=>{(segs.get(a)||segs.set(a,[]).get(a)).push(b);(segs.get(b)||segs.set(b,[]).get(b)).push(a)};
    const pt={};const E=(x,y,h)=>{const id=h?(y*N+x)*2:(y*N+x)*2+1;if(!(id in pt)){const a=D[y*N+x]-lv,b=(h?D[y*N+x+1]:D[(y+1)*N+x])-lv,t=a/(a-b);
        pt[id]=h?[(x+t+.5)/S,(y+.5)/S]:[(x+.5)/S,(y+t+.5)/S]}return id};
    for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const a=D[y*N+x]<lv,b=D[y*N+x+1]<lv,cc=D[(y+1)*N+x+1]<lv,dd=D[(y+1)*N+x]<lv,k=a|b<<1|cc<<2|dd<<3;
      if(k===0||k===15)continue;const T=()=>E(x,y,1),R=()=>E(x+1,y,0),B=()=>E(x,y+1,1),Lf=()=>E(x,y,0);
      switch(k){case 1:case 14:add(Lf(),T());break;case 2:case 13:add(T(),R());break;case 3:case 12:add(Lf(),R());break;case 4:case 11:add(R(),B());break;
        case 6:case 9:add(T(),B());break;case 7:case 8:add(Lf(),B());break;
        case 5:case 10:{const ctr=(D[y*N+x]+D[y*N+x+1]+D[(y+1)*N+x+1]+D[(y+1)*N+x])/4<lv;if((k===5)===ctr){add(Lf(),T());add(R(),B())}else{add(T(),R());add(B(),Lf())}}}}
    const used=new Set(),out=[];
    for(const s0 of segs.keys()){if(used.has(s0))continue;const line=[s0];used.add(s0);let cur=s0,closed=false;
      for(;;){const nb=segs.get(cur).find(n=>!used.has(n));if(nb===undefined){closed=segs.get(cur).includes(s0)&&line.length>2;break}used.add(nb);line.push(nb);cur=nb}
      if(!closed){let cur2=s0;for(;;){const nb=segs.get(cur2).find(n=>!used.has(n));if(nb===undefined)break;used.add(nb);line.unshift(nb);cur2=nb}}
      let P=line.map(i=>pt[i]);if(P.length<4)continue;
      // light smoothing (keeps corners mostly; the field is already smooth)
      const Q=P.map((p,i)=>{const a=P[closed?(i-1+P.length)%P.length:Math.max(0,i-1)],b=P[closed?(i+1)%P.length:Math.min(P.length-1,i+1)];return[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4]});
      Q.closed=closed;out.push(Q)}
    return cache[key]=out};
  const rings=(o.outer&&L.parts?L.parts.map(P=>P.outer):L.polys?L.polys():[]).map(r=>r.slice());
  return {d,normal,iso,rings,path:L.path,strokeWidth:L.strokeWidth??20,box:L.box||[0,0,500,500],N,S}};
})();
