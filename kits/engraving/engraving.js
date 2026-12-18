// Engraving kit: copperplate / steel engraving and banknote line work in code.
// Two parts, like the real craft:
//   1. MARKS — you engrave the plate: burin lines that swell and taper (E.burin), families of lines that follow a form
//              and carry tone by their width (E.engrave / E.courses / E.rule), dot-and-flick work (E.stipple) and
//              rose-engine lathe work (E.guilloche, E.lathe). Every line's half-width is set by the tone it must carry.
//   2. PRINT — E.print(t) pulls the plate onto damp paper: ink spreads a hair into the paper, thin lines hold less ink,
//              a faint wiped film of plate tone, the plate's bevel embossed into the sheet, laid paper.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of its arguments (seeded).
//
// const E = Engraving(canvas, {paper:'#efe6d2', inks:{key:'#1d1a17', a:'#2f5a45'}, plate:[26,26,474,474]});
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
// inks are channels of the offscreen plate drawing, composited additively
const CODE={key:'#ff0000',a:'#00ff00'};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,s,tone,wipe,res;
uniform vec3 P,K,A;uniform vec4 pl;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.03+7.1)*.28+v(p*4.11+3.3)*.14+v(p*8.3+1.7)*.08;}
vec2 tx(vec2 q){return texture2D(m,q).rg;}
float box(vec2 q,vec4 r,float rad){vec2 c=(r.xy+r.zw)*.5,e=(r.zw-r.xy)*.5-rad;vec2 d=abs(q-c)-e;return length(max(d,0.))+min(max(d.x,d.y),0.)-rad;}
void main(){vec2 q=u*500.;
 // tiny wander of the sheet against the plate (damp paper), then ink spread into the fibres
 vec2 w=(vec2(fb(q*.9+s),fb(q*.9+19.+s))-.5)*.22*k/500.;vec2 uv=u+w;
 vec2 c0=tx(uv);vec2 sp=vec2(0.);float R1=.55/500.,R2=1.25/500.;vec2 sb=vec2(0.);
 for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec2 o=vec2(cos(a),sin(a));sp+=tx(uv+o*R1);sb+=tx(uv+o*R2);}sp/=8.;sb/=8.;
 float fn=fb(q*2.7+s*3.),ff=v(q*6.5+s*5.);
 vec2 base=mix(c0,c0*.55+sp*.45,k);
 vec2 cov=smoothstep(.5-.25,.5+.25,base+(fn-.5)*.32*k+(ff-.5)*.16*k);cov=mix(c0,cov,k);
 // thin lines hold less ink; wide lines and dense areas print full and slightly glossy-dark
 vec2 dens=mix(vec2(1.),.66+.34*smoothstep(.12,.7,sb)+(fn-.5)*.12,k);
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
 vec3 c=mix(vec3(1.),paper,k);
 c*=1.-k*(film*.07+bevel*.22)*(vec3(1.)-K*.6);
 c+=k*(lit*vec3(.16)+(1.-inside)*.01);
 // ink: key then accent, multiply like overprint, ink colour varies a touch with load
 vec3 kc=mix(vec3(0.),K*(1.+(fn-.5)*.1),k),ac=mix(vec3(0.,.55,.3),A*(1.+(fn-.5)*.1),k);
 c*=mix(vec3(1.),ac,cov.g*dens.g);
 c=mix(c,c*kc*1.4+kc*.3,cov.r*dens.r);c=mix(c,kc,cov.r*dens.r*.55);
 gl_FragColor=vec4(c,1);}`;

window.Engraving=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas');let g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#efe6d2',plate:[26,26,474,474],plateTone:1,jitterFps:6},opts);
  cfg.inks=Object.assign({key:'#1d1a17',a:'#2f5a45'},opts.inks||{});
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
  E.burin=(pts,w,i='key',ends)=>{if(pts.length<2)return;if(pts.length<6)pts=resample(pts,1.2);const n=pts.length;const L=[0];for(let j=1;j<n;j++)L.push(L[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));
    const tot=L[n-1]||1,wf=typeof w==='function'?w:()=>w,te=ends??Math.max(2,(typeof w==='number'?w:1)*5);
    const left=[],right=[];for(let j=0;j<n;j++){const a=pts[Math.max(0,j-1)],b=pts[Math.min(n-1,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
      const e=Math.min(1,L[j]/te,(tot-L[j])/te),ww=wf(L[j]/tot)*Math.pow(cl(e),.8);left.push([pts[j][0]+nx*ww,pts[j][1]+ny*ww]);right.push([pts[j][0]-nx*ww,pts[j][1]-ny*ww])}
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
  E.print=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),Math.floor(t*(o.jitterFps??cfg.jitterFps))%3*.37);gl.uniform1f(un('tone'),cfg.plateTone*(o.tone??1));gl.uniform1f(un('wipe'),o.wipe??0);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('K'),hex(cfg.inks.key));gl.uniform3fv(un('A'),hex(cfg.inks.a));gl.uniform4fv(un('pl'),cfg.plate);
    gl.drawArrays(gl.TRIANGLES,0,3)};
  return E};
})();
