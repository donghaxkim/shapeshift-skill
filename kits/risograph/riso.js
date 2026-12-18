// Risograph kit: stencil-duplicator printing in code (riso zines, screen-print posters).
// Two parts, like the real craft:
//   1. PLATES — you separate: paint each spot ink's plate as grey density (0 = no ink, 1 = solid) with flat shapes,
//               ramps and pools. Tone is never drawn as colour: the screen turns density into dots / lines / grain.
//   2. PRINT  — R.print(t) runs the paper through the drums: each plate gets its own screen angle, misregistration
//               (offset + a hair of rotation), dot gain, patchy coverage, drum streaks along the feed, speckle,
//               paper fibre; inks are translucent and multiply where they overprint.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of t (seeded).
//
// const R = Riso(canvas, {paper:'#f3eee2', inks:{key:'#1d1d22', pink:'#ff48b0', blue:'#0078bf', yellow:'#ffe800'}});
//   up to 4 plates, printed in the order given (lightest first is the riso habit). Names are yours.
// R.begin()                         clear every plate
// R.fill(shape, plate, d=1, screen) flat ink shape (pts array or Path2D) at density d
// R.knock(shape, plate)             knock a shape out of a plate (paper shows through that ink)
// R.ramp(shape, plate, [x0,y0,d0], [x1,y1,d1], screen)   linear density ramp — halftoned in print
// R.pool(shape, plate, [cx,cy,r0,d0], [r1,d1], screen)    radial density ramp (sun, glow, bloom)
// R.stroke(pts, w, plate, d=1)      a flat inked line (type, outlines, rules)
// R.marks(plate)                    the corner registration crosses a riso sheet carries (optional, decorative)
//   screen: 'dot' (AM halftone, default) | 'line' (line screen) | 'grain' (stochastic / FM, the riso "grain" setting)
// R.print(t, {k, wipe:{plate:0..1}, slide:{plate:[dx,dy]}, jitterFps})
//   k = 0 shows the clean digital separations (flat colours on white), 1 = full riso print.
//   wipe: how far each plate has come through the drum (feeds top→bottom); slide: extra offset in units (a plate
//   sliding into register). Use these to print plates in one by one.
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const SCREEN={dot:0,line:128,grain:255};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;
uniform sampler2D t0,t1,t2,t3;uniform float k,s,px,grainAmt,cell,ghost,blotch;uniform vec4 W,ROT,ANG,ON,DN;uniform vec2 O0,O1,O2,O3;
uniform vec3 P,C0,C1,C2,C3,F0,F1,F2,F3;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.03+7.)*.3+v(p*4.1+3.)*.2;}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// one plate through one drum: returns ink coverage 0..1
float plate(sampler2D tx,vec2 q,vec2 off,float rot,float ang,float wipe,float sd,float dn){
  vec2 c=vec2(250.);vec2 qp=R(rot*k)*(q-c)+c-off*k;
  // the stencil's edge is not a vector edge: a little wander and tooth
  vec2 wv=(vec2(fb(qp*.9+sd*13.),fb(qp*.9+sd*7.+40.))-.5)*.9*k;
  vec4 m=texture2D(tx,(qp+wv)/500.);float d=m.r,scr=m.g;
  // screens, each plate at its own angle; cell in drawing units
  vec2 r=R(ang)*(qp)/cell;vec2 f=fract(r)-.5;
  float dotS=.5+.25*(cos(6.2832*r.x)+cos(6.2832*r.y));          // dot -> checker -> inverted dot
  float lineS=.5+.5*cos(6.2832*(r.y+ .18*(fb(qp*.12+sd)-.5)));   // line screen, slightly hand-wobbled
  float grn=v(qp*1.15+sd*17.)*.55+v(qp*2.7+sd*5.)*.25+h(floor(qp/(px*1.3))+sd)*.2;grn=clamp((grn-.5)*1.5+.5,0.,1.);      // stochastic grain
  float S=scr<.25?dotS:scr<.75?lineS:grn;
  S+=((v(qp*.75+sd*3.)-.5)*.14+(v(qp*2.6+sd*9.)-.5)*.12)*k*step(scr,.75); // mushy, rough dots
  float gain=.07+.05*(fb(qp*.05+sd*3.)-.5);                         // dot gain, a bit uneven over the sheet
  float aa=px/cell*1.6+.02;
  // pale tone: the stencil barely opens small dots, so they come out ragged, shrunken or missing altogether
  float pale=(1.-smoothstep(.15,.6,d))*step(scr,.75)*k;
  S+=(v(qp*4.3+sd*11.)-.5)*.32*pale;
  float ink=smoothstep(-aa,aa,d+gain*k*smoothstep(.0,.2,d)-(1.-S)*.98-.01);
  ink*=1.-pale*step(h(floor(r)+sd*.71),.42*(1.-smoothstep(.1,.5,d)));
  ink*=step(.004,d);
  // starved / patchy coverage: low-freq patches, drum streaks along the feed (y), speckle where ink did not take
  float patch=fb(qp*vec2(.011,.008)+sd*5.)-.5;
  float streak=fb(vec2(qp.x*.11+sd*9.,qp.y*.0045))-.5;
  float mott=fb(qp*.35+sd*21.)-.5;
  float speck=smoothstep(.83,.93,v(qp*.55+sd*31.))*smoothstep(.35,.7,fb(qp*.03+sd*2.));
  float cov=.92+patch*.42+streak*.3+mott*.18;
  // blotchy starvation: ink-hungry islands where the drum ran dry, with soft ragged rims
  float bl=fb(qp*.021+sd*8.3)+(v(qp*.19+sd*2.)-.5)*.22;
  cov-=smoothstep(.58,.8,bl)*.24*blotch;
  // ghosting: the drum still remembers the image one turn up the sheet, so solids below an inked shape print a
  // little lighter in that shape (and the shape itself leaves a faint grey trace where the plate is empty)
  float gd=texture2D(tx,(qp-vec2(3.,118.))/500.).r;
  cov-=gd*.13*ghost*step(.5,d)*smoothstep(150.,280.,qp.y);
  cov=mix(cov,1.,dn);                                               // dense: a double-hit brand solid (opts.dense)
  float pin=step(.965,h(floor(qp/(px*1.4))+sd*3.))*smoothstep(.3,.6,v(qp*.08+sd*4.)); // pinholes where the stencil skipped
  cov*=(1.-speck*.8*grainAmt)*(1.-pin*.7*grainAmt);
  // the plate coming through the drum: leading edge feeds top->bottom with a ragged front, ink thin near it
  float y=q.y/500.,front=wipe*1.25-.1+(fb(vec2(q.x*.02+sd,sd))-.5)*.06;
  float wv2=smoothstep(front,front-.035,y);float starve=smoothstep(front-.25,front,y)*(1.-step(1.,wipe));
  cov*=1.-starve*.45;
  float gh=gd*(1.-step(.004,d))*.018*ghost*k*(.6+.8*v(qp*.05+sd));
  return clamp(max(ink*mix(1.,cov,k),gh)*wv2,0.,1.);
}
void main(){vec2 q=u*500.;
  float a0=ON.x*plate(t0,q,O0,ROT.x,ANG.x,W.x,1.+s,DN.x),a1=ON.y*plate(t1,q,O1,ROT.y,ANG.y,W.y,2.+s,DN.y),
        a2=ON.z*plate(t2,q,O2,ROT.z,ANG.z,W.z,3.+s,DN.z),a3=ON.w*plate(t3,q,O3,ROT.w,ANG.w,W.w,4.+s,DN.w);
  // clean digital separations at k=0: flat density, flat colours
  vec2 c0=vec2(250.);
  float d0=texture2D(t0,u).r,d1=texture2D(t1,u).r,d2=texture2D(t2,u).r,d3=texture2D(t3,u).r;
  vec3 fl0=vec3(1);fl0*=mix(vec3(1),F0,d0*ON.x*step(.999,W.x));fl0*=mix(vec3(1),F1,d1*ON.y*step(.999,W.y));
  fl0*=mix(vec3(1),F2,d2*ON.z*step(.999,W.z));fl0*=mix(vec3(1),F3,d3*ON.w*step(.999,W.w));
  // paper: fibre, a little tooth, recycled flecks
  float fib=fb(q*vec2(.7,.12))*.5+fb(q*vec2(.1,.8)+30.)*.5;
  float fl=smoothstep(.9,.97,v(q*.7+77.))*smoothstep(.55,.75,v(q*.04+5.));
  vec3 paper=P-(fib-.5)*.045-(h(q*3.1)-.5)*.022-fl*.12*grainAmt;
  // ink is translucent: multiply each plate onto the sheet in print order
  vec3 c=paper;c*=mix(vec3(1),C0,a0);c*=mix(vec3(1),C1,a1);c*=mix(vec3(1),C2,a2);c*=mix(vec3(1),C3,a3);
  // where much ink stacks, the sheet sheens and the top ink sits a touch lighter (riso inks don't reach black)
  float stack=a0+a1+a2+a3;c=mix(c,c*.92+.025,smoothstep(1.5,3.,stack)*.5);
  gl_FragColor=vec4(mix(fl0,c,k),1);}`;

window.Riso=function(canvas,opts={}){
  const U=500;
  const cfg=Object.assign({paper:'#f3eee2',registration:1,grain:1,jitterFps:10,cell:5,ghost:1,blotch:1},opts);
  // ?noboil on the page URL freezes the sheet re-roll (registration, grain, coverage), so scripts/foley_score.py reads
  // only the marks being printed, not the 10 fps boil (which otherwise scores as hundreds of taps)
  const NOBOIL=typeof location!=='undefined'&&/[?&#]noboil/.test(location.search+location.hash);
  // per-plate registration scale (e.g. {key:.3} keeps a thin-stroke key plate nearly in register)
  cfg.reg=Object.assign({},opts.reg||{});cfg.dense=Object.assign({},opts.dense||{});   // dense:{plate:0..1} a brand solid printed double-hit: no starved patches
  cfg.inks=Object.assign({},opts.inks||{key:'#1d1d22',pink:'#ff48b0',blue:'#0078bf',yellow:'#ffe800'});
  const names=Object.keys(cfg.inks).slice(0,4);
  // flat (digital) colours each plate shows at k=0; defaults to the ink itself
  cfg.flat=Object.assign({},opts.flat||{});
  // screen angles per plate (degrees) — classic spread so the dots form rosettes, not moiré stripes
  const defAng=[15,75,0,45];cfg.angles=Object.assign({},opts.angles||{});
  const P=names.map((n,i)=>{const c=document.createElement('canvas');return{n,c,g:c.getContext('2d',{willReadFrequently:false}),i,
    ang:(cfg.angles[n]??defAng[i])*Math.PI/180,
    // each drum sits a little off: a fixed misregistration per plate (units) and a hair of rotation (rad)
    off:[(hash(i*7+1)-.5)*4.2,(hash(i*7+2)-.5)*4.2],rot:(hash(i*7+3)-.5)*.006}});
  const by=Object.fromEntries(P.map(p=>[p.n,p]));
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const un=n=>gl.getUniformLocation(pg,n);
  const tex=[0,1,2,3].map(i=>{gl.activeTexture(gl.TEXTURE0+i);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array(3));gl.uniform1i(un('t'+i),i);return t});
  const K={U,cfg,plates:names,hash};
  const pl=n=>{const p=by[n];if(!p)throw new Error('Riso: no plate '+n);return p};
  const col=(d,scr)=>`rgb(${Math.round(cl(d)*255)},${SCREEN[scr||'dot']??0},0)`;
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  K.path=toPath;
  K.resize=n=>{canvas.width=canvas.height=n;for(const p of P)p.c.width=p.c.height=n;};
  K.begin=()=>{for(const p of P){const q=p.c.width/U;p.g.setTransform(q,0,0,q,0,0);p.g.globalCompositeOperation='source-over';p.g.fillStyle='#000';p.g.fillRect(0,0,U,U)}};
  K.ctx=n=>pl(n).g;  // raw 2D context of a plate (draw in rgb(density,screen,0))
  K.fill=(s,n,d=1,scr)=>{const g=pl(n).g;g.fillStyle=col(d,scr);g.fill(toPath(s),'evenodd')};
  K.knock=(s,n,choke=0)=>{const g=pl(n).g,P=toPath(s);g.fillStyle='#000';g.fill(P,'evenodd');
    if(choke>0){g.strokeStyle='#000';g.lineWidth=choke*2;g.lineJoin='round';g.stroke(P)}};  // choke: knock out a little wider (trap)
  K.ramp=(s,n,a,b,scr)=>{const g=pl(n).g,gr=g.createLinearGradient(a[0],a[1],b[0],b[1]);gr.addColorStop(0,col(a[2],scr));gr.addColorStop(1,col(b[2],scr));g.fillStyle=gr;g.fill(toPath(s),'evenodd')};
  K.pool=(s,n,a,b,scr)=>{const g=pl(n).g,gr=g.createRadialGradient(a[0],a[1],a[2],a[0],a[1],b[0]);gr.addColorStop(0,col(a[3],scr));gr.addColorStop(1,col(b[1],scr));g.fillStyle=gr;g.fill(toPath(s),'evenodd')};
  K.stroke=(pts,w,n,d=1)=>{const g=pl(n).g;g.strokeStyle=col(d);g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke()};
  K.marks=n=>{for(const[x,y]of[[22,22],[478,22],[22,478],[478,478]]){K.stroke([[x-9,y],[x+9,y]],.9,n);K.stroke([[x,y-9],[x,y+9]],.9,n);
    const g=pl(n).g;g.strokeStyle=col(1);g.lineWidth=.9;g.beginPath();g.arc(x,y,5,0,7);g.stroke()}};
  // print: run the sheet through the drums
  K.print=(t,o={})=>{const k=o.k??1,fps=NOBOIL?0:o.jitterFps??cfg.jitterFps,fr=Math.floor(t*fps),wipe=o.wipe||{},slide=o.slide||{},reg=cfg.registration;
    gl.viewport(0,0,canvas.width,canvas.height);
    const Wv=[1,1,1,1],ROT=[0,0,0,0],ANG=[0,0,0,0],ON=[0,0,0,0];
    for(let i=0;i<4;i++){const p=P[i];if(!p)continue;ON[i]=1;
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,p.c);
      Wv[i]=cl(wipe[p.n]??1);ANG[i]=p.ang;
      // per-sheet jitter: the drum never lands twice in the same place (1 unit ≈ 2 px at 1080)
      const rg=reg*((o.reg||{})[p.n]??cfg.reg[p.n]??1);
      const jx=(hash(fr*13+i*5+1)-.5)*1.1*Math.min(1,rg),jy=(hash(fr*17+i*3+2)-.5)*1.1*Math.min(1,rg),sl=slide[p.n]||[0,0];
      gl.uniform2f(un('O'+i),(p.off[0]*rg+jx+sl[0]),(p.off[1]*rg+jy+sl[1]));
      ROT[i]=p.rot*rg+(hash(fr*7+i)-.5)*.0015*Math.min(1,rg);
      const c=hex(cfg.inks[p.n]),f=hex(cfg.flat[p.n]||cfg.inks[p.n]);gl.uniform3fv(un('C'+i),c);gl.uniform3fv(un('F'+i),f)}
    for(let i=P.length;i<4;i++){gl.uniform2f(un('O'+i),0,0);gl.uniform3fv(un('C'+i),[1,1,1]);gl.uniform3fv(un('F'+i),[1,1,1])}
    gl.uniform4fv(un('W'),Wv);gl.uniform4fv(un('ROT'),ROT);gl.uniform4fv(un('ANG'),ANG);gl.uniform4fv(un('ON'),ON);gl.uniform4fv(un('DN'),[0,1,2,3].map(i=>P[i]?cl((o.dense||{})[P[i].n]??cfg.dense[P[i].n]??0):0));
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),fr%3*0.37);gl.uniform1f(un('px'),U/canvas.width);gl.uniform1f(un('grainAmt'),cfg.grain);gl.uniform1f(un('ghost'),o.ghost??cfg.ghost);gl.uniform1f(un('blotch'),o.blotch??cfg.blotch);gl.uniform1f(un('cell'),o.cell??cfg.cell);
    gl.uniform3fv(un('P'),hex(cfg.paper).map(x=>mix(1,x,k)));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  return K};
})();
