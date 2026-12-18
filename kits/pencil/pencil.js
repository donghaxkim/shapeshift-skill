// Pencil kit: graphite on toothy drawing paper, in code.
// Two parts, like the real thing:
//   1. MARKS  — you draw: every mark is a pencil stroke (a polyline the tip travels) with pressure that
//               varies along it. Strokes land light, press, and flick off. Marks write *pressure*, not colour.
//   2. PROCESS — K.process(t) lays the pressure onto paper: graphite only catches the paper's tooth where
//               the pressure reaches it (a real height field: felted bumps + fibres), layers build tone,
//               stumped areas fill the valleys, darkest graphite turns silvery (sheen), coloured pencil is waxy.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of t and seeds.
//
// const K = Pencil(canvas, {paper:'#f1ece2', graphite:'#2e2f31', accent:'#3f7fd0'});
// K.begin(t)                       clear (and pick the boil drawing for time t: the hand redraws every 1/boilFps s)
// K.fill(pts|Path2D, p, ch)        flat pressure in a shape (the clean logo at k=0, or a ghost underlay)
// K.stroke(pts, o)                 one stroke along a polyline. o: {p, w, grade, grow, ch, id, taper}
// K.line(a, b, o)                  a freehand straight line; o.over=[before,after] overshoot, o.bow arc
// K.construct(a, b, o)             light 2H construction line, long overshoot (left in, like a real study)
// K.circle(c, r, o)                freehand circle drawn in one go; the ends overlap
// K.outline(pts, o)                closed shape, edge by edge: crossed overshooting corners + a restated (doubled) pass
// K.hatch(shape, o)                hatching inside a shape. Parallel (o.angle) or following the form
//                                  (o.from=[p,q], o.to=[r,s]: lines run between two edges). o.tone(x,y), o.zig
// K.smudge(shape, o)               stump / finger blend: soft graphite pushed into the tooth valleys
// K.erase(pts, o)                  eraser lift along a path (leaves a ghost on the paper's peaks)
// K.process(t, {k})                k = 0: the clean flat original (pressure shown as flat ink); 1: full pencil
// Presets: K.grades = {'2H','HB','2B','6B'} — width, pressure, how dark it can go.
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const n1=(x,s)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return mix(hash(i*7.13+s*31.7),hash((i+1)*7.13+s*31.7),u)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};

// ---------- paper: a tileable height field (felted bumps at 3 scales + embossed fibres), rank-normalised ----------
const PN=1024, PU=512;           // 1024 texels cover 512 units: one texel = 0.5 unit
let PAPER=null;
function makePaper(seed){
  const N=PN,h=new Float32Array(N*N);
  // value noise on a wrapping grid (G cells across the tile): soft irregular grain
  const vnoise=(G,w,sd)=>{const c=N/G,V=new Float32Array(G*G);for(let i=0;i<G*G;i++)V[i]=hash(i*1.37+sd);
    for(let y=0;y<N;y++){const fy=y/c,j=Math.floor(fy),ty=fy-j,uy=ty*ty*(3-2*ty),j1=(j+1)%G;for(let x=0;x<N;x++){const fx=x/c,i=Math.floor(fx),tx=fx-i,ux=tx*tx*(3-2*tx),i1=(i+1)%G;
      h[y*N+x]+=w*mix(mix(V[j*G+i],V[j*G+i1],ux),mix(V[j1*G+i],V[j1*G+i1],ux),uy)}}};
  // pits: little hollows where the felt pressed in (the white specks that survive heavy graphite)
  const pits=(G,w,sd)=>{const c=N/G,px=new Float32Array(G*G*2),rr=new Float32Array(G*G);
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){const k=j*G+i;px[2*k]=(i+hash(k*3.1+sd))*c;px[2*k+1]=(j+hash(k*5.7+sd+.3))*c;rr[k]=.25+.75*hash(k*7.9+sd)}
    for(let y=0;y<N;y++){const cj=Math.floor(y/c);for(let x=0;x<N;x++){const ci=Math.floor(x/c);let v=0;
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){let I=ci+di,J=cj+dj,ox=0,oy=0;if(I<0){I+=G;ox=-N}else if(I>=G){I-=G;ox=N}if(J<0){J+=G;oy=-N}else if(J>=G){J-=G;oy=N}
        const k=J*G+I,dx=px[2*k]+ox-x,dy=(px[2*k+1]+oy-y)*1.35,d=Math.sqrt(dx*dx+dy*dy)/(c*.55*rr[k]);if(d<1)v=Math.max(v,1-d*d)}
      h[y*N+x]-=w*v}}};
  vnoise(340,.30,seed);vnoise(170,.30,seed+3);vnoise(80,.16,seed+5);vnoise(30,.06,seed+7);pits(200,.38,seed+9);
  // fibres: short curved strands pressed into the sheet (drawn, then added as ridges)
  const fc=document.createElement('canvas');fc.width=fc.height=N;const f=fc.getContext('2d');f.fillStyle='#000';f.fillRect(0,0,N,N);f.lineCap='round';
  for(let i=0;i<2600;i++){const x=hash(i*1.7+seed)*N,y=hash(i*2.9+seed+1)*N,a=hash(i*4.3+seed)*Math.PI*2,L=8+hash(i*6.1)*40,bw=(hash(i*8.3)-.5)*L*.5;
    f.strokeStyle=`rgba(255,255,255,${.10+hash(i*9.7)*.22})`;f.lineWidth=.8+hash(i*3.3)*1.4;
    for(const ox of[-N,0,N])for(const oy of[-N,0,N]){const X=x+ox,Y=y+oy;if(X<-60||X>N+60||Y<-60||Y>N+60)continue;
      f.beginPath();f.moveTo(X,Y);f.quadraticCurveTo(X+Math.cos(a)*L/2-Math.sin(a)*bw,Y+Math.sin(a)*L/2+Math.cos(a)*bw,X+Math.cos(a)*L,Y+Math.sin(a)*L);f.stroke()}}
  const fd=f.getImageData(0,0,N,N).data;for(let i=0;i<N*N;i++)h[i]+=fd[i*4]/255*.28;
  // rank-normalise: height is uniform on 0..1, so pressure p catches about a fraction p of the paper
  const idx=new Uint32Array(N*N);for(let i=0;i<idx.length;i++)idx[i]=i;idx.sort((a,b)=>h[a]-h[b]);
  const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N);
  for(let r=0;r<idx.length;r++){const v=Math.round(r/(idx.length-1)*255),o=idx[r]*4;im.data[o]=im.data[o+1]=im.data[o+2]=v;im.data[o+3]=255}
  g.putImageData(im,0,0);return c}

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m,pt;uniform float k,s,tooth,sheen;uniform vec3 P,G,A;
float H(vec2 q){return texture2D(pt,q/${PU}.).r;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=u*500.;vec3 c0=texture2D(m,u).rgb;
 vec3 bl=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785+.4;bl+=texture2D(m,u+vec2(cos(a),sin(a))*(2.4/500.)).rgb;}bl/=8.;
 float h=H(q),hx=H(q+vec2(.5,0.))-H(q-vec2(.5,0.)),hy=H(q+vec2(0.,.5))-H(q-vec2(0.,.5));
 float S=c0.g, soft=smoothstep(.0,.45,S);
 // graphite: deposit reaches down from the peaks as pressure rises; smudged graphite is softened
 float D=mix(c0.r,bl.r,soft*.75)*(1.+S*.4);
 float thr=1.-D*1.55, wv=.06+.06*tooth;
 float cov=smoothstep(thr-wv,thr+wv,h+(h1(floor(q*1.3))-.5)*.025);
 float tn=clamp(.16+.95*D,0.,1.);
 float gt=tn*(cov+(1.-cov)*.22*smoothstep(.0,.3,D))*smoothstep(.0,.05,D);
 // stump: rubbed graphite sits in the valleys too: much less tooth, a little still shows
 float st=S*(.72+.28*smoothstep(.15,.85,h));
 float g=1.-(1.-gt)*(1.-st*.9);
 // coloured pencil: waxy, same tooth model, never dark
 float Dc=c0.b,ta=1.-Dc*1.5,cA=smoothstep(ta-.08,ta+.08,h),ca=clamp(.25+.8*Dc,0.,1.)*(cA+(1.-cA)*.2)*smoothstep(.0,.05,Dc);
 // paper: off-white with a faint raking-light relief
 float rel=(-hx*.7-hy*.7),mot=vn(q*.012+3.)*.6+vn(q*.035+17.)*.4;
 vec3 paper=P*(1.+rel*.012*tooth+(mot-.5)*.03);
 vec3 col=paper*mix(vec3(1.),A,ca*.92);
 // graphite colour: dark grey, and the heaviest areas turn silvery where the tooth faces the light (sheen)
 float spec=smoothstep(.0,.25,rel+.06);vec3 gc=mix(G,G+vec3(.13,.135,.15),sheen*g*g*(.35+.65*spec));
 col=mix(col,gc,g*.84);
 vec3 fl=mix(vec3(1.),vec3(0.),clamp((c0.r-.12)/.88,0.,1.))*mix(vec3(1.),A,clamp((c0.b-.12)/.88,0.,1.));
 gl_FragColor=vec4(mix(fl,col,k),1.);}`;

window.Pencil=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas'),g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f1ece2',graphite:'#2e2f31',accent:'#3f7fd0',boilFps:8,boilDrawings:3,tooth:1,sheen:1,hand:1,seed:1},opts);
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const tex=(unit,wrap)=>{gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[a,b]of[[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};
  const un=n=>gl.getUniformLocation(pg,n);
  const tM=tex(0,gl.CLAMP_TO_EDGE);tex(1,gl.REPEAT);
  if(!PAPER)PAPER=makePaper(cfg.seed*13.7);
  gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,PAPER);
  gl.uniform1i(un('m'),0);gl.uniform1i(un('pt'),1);

  const K={g,U,cfg,hash,paper:PAPER};
  K.grades={'2H':{w:1.1,p:.4},'HB':{w:1.5,p:.55},'2B':{w:1.9,p:.75},'6B':{w:2.6,p:1.0}};
  let boil=0;
  K.resize=n=>{canvas.width=canvas.height=M.width=M.height=n};
  K.begin=(t=0)=>{boil=Math.floor(t*cfg.boilFps)%cfg.boilDrawings;const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.filter='none';
    g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,U,U);g.globalCompositeOperation='lighter'};
  K.boil=()=>boil;
  const CH={g:[1,0,0],s:[0,1,0],c:[0,0,1]};
  const col=(ch,v)=>{const c=CH[ch]||CH.g,x=Math.round(cl(v)*255);return`rgb(${c[0]*x},${c[1]*x},${c[2]*x})`};
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  K.path=toPath;
  K.fill=(s,p=1,ch='g')=>{if(p<=0)return;g.fillStyle=col(ch,p);g.fill(toPath(s))};

  // resample a polyline every ~step units (Catmull-Rom through the points)
  const resample=(P,step=2)=>{if(P.length===2){const L=Math.hypot(P[1][0]-P[0][0],P[1][1]-P[0][1]),n=Math.max(2,Math.ceil(L/step));
      return Array.from({length:n+1},(_,i)=>[mix(P[0][0],P[1][0],i/n),mix(P[0][1],P[1][1],i/n)])}
    const out=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)],L=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]),n=Math.max(1,Math.ceil(L/step));
      for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t;out.push([0,1].map(d=>.5*(2*p1[d]+(-p0[d]+p2[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*t2+(-p0[d]+3*p1[d]-3*p2[d]+p3[d])*t3)))}}
    out.push(P[P.length-1]);return out};
  // ---- the one primitive: a pencil stroke ----
  // pressure lands light, presses (with a slow wandering of the hand), then lifts off in a flick.
  // The hand wobbles the path a little; the wobble is redrawn every boil.
  K.stroke=(P0,o={})=>{const gr=K.grades[o.grade||'HB'],grow=o.grow??1;if(grow<=0)return;
    const id=(o.id??1)+boil*101.3,wob=(o.wobble??.55)*cfg.hand,w0=(o.w??gr.w),p0=(o.p??gr.p),ch=o.ch||'g',tin=(o.taper||[5,12])[0],tout=(o.taper||[5,12])[1];
    const P=resample(P0,1.6),n=P.length,S=[0];for(let i=1;i<n;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=S[n-1]||1,end=L*cl(grow);
    // displaced points (hand wobble along the normal) + pressure
    const Q=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,s=S[i];
      const off=wob*((n1(s/38,id)-.5)*2.2+(n1(s/9,id+5)-.5)*.6);return[p[0]-dy/d*off,p[1]+dx/d*off]});
    const pr=s=>{const env=cl(.25+.75*s/tin)*(s>L-tout?mix(.12,1,cl((L-s)/tout)):1),hn=.78+.44*n1(s/22,id+11);return p0*env*hn*(o.pfn?o.pfn(s/L):1)};
    g.lineCap='butt';g.lineJoin='round';
    const CHK=2;for(let i=0;i<n-1&&S[i]<end;i+=CHK){const j=Math.min(n-1,i+CHK),sm=(S[i]+S[j])/2,p=pr(sm),w=w0*(.72+.45*cl(p/p0));
      // core + soft shoulder: the graphite tip's profile (edges carry less pressure, so the tooth breaks them up)
      // the tip has facets: three sub-lines whose pressures drift independently give the lengthwise striations
      const a=Q[i],b=Q[j],dx=b[0]-a[0],dy=b[1]-a[1],dd=Math.hypot(dx,dy)||1,nx=-dy/dd,ny=dx/dd;
      for(const[ww,vv,of]of[[w,p*.34,0],[w*.4,p*.42*(.65+.7*n1(sm/16,id+21)),-w*.27],[w*.4,p*.42*(.65+.7*n1(sm/16,id+23)),0],[w*.4,p*.42*(.65+.7*n1(sm/16,id+27)),w*.27]]){
        g.strokeStyle=col(ch,vv);g.lineWidth=ww;g.beginPath();g.moveTo(Q[i][0]+nx*of,Q[i][1]+ny*of);
        for(let m=i+1;m<=j;m++){if(S[m]>end){const f=(end-S[m-1])/(S[m]-S[m-1]);g.lineTo(mix(Q[m-1][0],Q[m][0],f)+nx*of,mix(Q[m-1][1],Q[m][1],f)+ny*of);break}g.lineTo(Q[m][0]+nx*of,Q[m][1]+ny*of)}g.stroke()}}};
  // a freehand straight line: slight arc, overshoot at both ends, boiled endpoints
  K.line=(a,b,o={})=>{const id=(o.id??1),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,ov=o.over||[2,4],j=(o.jitter??.6)*cfg.hand;
    const e=(k,s)=>(hash(id*13+k+boil*7.7)-.5)*2*s;
    const A=[a[0]-ux*ov[0]+e(1,j),a[1]-uy*ov[0]+e(2,j)],B=[b[0]+ux*ov[1]+e(3,j),b[1]+uy*ov[1]+e(4,j)],bow=(o.bow??(hash(id*3.3)-.5)*.012*L);
    const M2=[(A[0]+B[0])/2-uy*bow,(A[1]+B[1])/2+ux*bow];K.stroke([A,M2,B],Object.assign({},o,{id}))};
  K.construct=(a,b,o={})=>K.line(a,b,Object.assign({grade:'2H',over:[14,22],wobble:.35,taper:[10,20]},o));
  K.circle=(c,r,o={})=>{const id=o.id??1,a0=o.start??(hash(id)*6.28),sweep=o.sweep??(Math.PI*2+.35),n=Math.ceil(r*sweep/4),P=[];
    for(let i=0;i<=n;i++){const a=a0+sweep*i/n,rr=r*(1+(n1(i/n*5,id+boil)-.5)*.025+(i/n)*.008);P.push([c[0]+Math.cos(a)*rr,c[1]+Math.sin(a)*rr*(o.squash??1)])}
    K.stroke(P,Object.assign({wobble:.3},o,{id}))};
  // closed shape edge by edge: each edge its own line, crossing at the corners; then a restated pass on some edges
  K.outline=(pts,o={})=>{const n=pts.length,grow=o.grow??1,id=o.id??1,re=o.restate??.6;
    for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],gi=cl(grow*(n*(1+re))-i);if(gi<=0)break;
      K.line(a,b,Object.assign({over:[3+hash(id+i)*4,5+hash(id*2+i)*7]},o,{id:id*17+i,grow:gi}))}
    if(re>0)for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],gi=cl(grow*(n*(1+re))-n-i*re);if(gi<=0)break;
      // the restatement: sits a hair off the first line, a little heavier, doesn't run the full length
      const nx=-(b[1]-a[1]),ny=b[0]-a[0],d=Math.hypot(nx,ny),off=(hash(id*5+i)-.3)*1.1,s0=hash(id*7+i)*.12,s1=1-hash(id*9+i)*.1;
      const A=[mix(a[0],b[0],s0)+nx/d*off,mix(a[1],b[1],s0)+ny/d*off],B=[mix(a[0],b[0],s1)+nx/d*off,mix(a[1],b[1],s1)+ny/d*off];
      K.line(A,B,Object.assign({over:[0,2]},o,{id:id*29+i,grow:gi,p:(o.p??K.grades[o.grade||'HB'].p)*1.15}))}};
  // line ∩ convex polygon → [t0,t1] along the line (o + d·t)
  const clipLine=(poly,o,d)=>{let t0=-1e9,t1=1e9;const n=poly.length;let cx=0,cy=0;poly.forEach(p=>{cx+=p[0]/n;cy+=p[1]/n});
    for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n];let nx=-(b[1]-a[1]),ny=b[0]-a[0];if(nx*(cx-a[0])+ny*(cy-a[1])<0){nx=-nx;ny=-ny}
      const den=nx*d[0]+ny*d[1],num=nx*(a[0]-o[0])+ny*(a[1]-o[1]);if(Math.abs(den)<1e-9){if(num>0)return null;continue}const t=num/den;if(den>0)t0=Math.max(t0,t);else t1=Math.min(t1,t)}
    return t1>t0?[t0,t1]:null};
  // hatching. Parallel: o.angle (rad), o.spacing. Following the form: o.from=[p,q], o.to=[r,s], o.n lines between two edges.
  // o.tone(x,y) 0..1 scales pressure (and drops strokes in light areas); o.zig alternates direction like a fast hand;
  // o.grow draws the lines on in order; o.clip keeps the hatching inside the shape (default true).
  K.hatch=(shape,o={})=>{const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,tone=o.tone||(()=>1),gr=K.grades[o.grade||'HB'],p0=o.p??gr.p,segs=[];
    if(o.from){const[p,q]=o.from,[r,s]=o.to,n=o.n??30;for(let i=0;i<n;i++){const u=(i+.5+(hash(id*3+i)-.5)*.5)/n;const u2=u+(hash(id*17+i)-.5)*.6/n;segs.push([[mix(p[0],q[0],u),mix(p[1],q[1],u)],[mix(r[0],s[0],u2),mix(r[1],s[1],u2)]])}}
    else{const a=o.angle??-.9,d=[Math.cos(a),Math.sin(a)],nn=[-d[1],d[0]],sp=o.spacing??4;let cx=0,cy=0;shape.forEach(p=>{cx+=p[0]/shape.length;cy+=p[1]/shape.length});
      for(let r=-400,i=0;r<400;r+=sp*(.6+.8*hash(id*23+i)),i++){const aj=a+(hash(id*19+i)-.5)*.09,dj=[Math.cos(aj),Math.sin(aj)],oo=[cx+nn[0]*r,cy+nn[1]*r],tt=clipLine(shape,oo,dj);if(!tt)continue;
        segs.push([[oo[0]+dj[0]*tt[0],oo[1]+dj[1]*tt[0]],[oo[0]+dj[0]*tt[1],oo[1]+dj[1]*tt[1]]])}}
    g.save();if(o.clip!==false){g.clip(toPath(shape))}
    const N=segs.length;segs.forEach(([a,b],i)=>{const gi=cl(grow*N*1.0-i);if(gi<=0)return;const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],tv=cl(tone(m[0],m[1]));
      if(tv<.04||hash(id*11+i)>tv*1.6+.2)return;
      let A=a,B=b;if(o.zig!==false&&i%2)[A,B]=[B,A];const L=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/L,uy=(B[1]-A[1])/L,
        rg=o.ragged??5,sh=hash(id*31+i),s0=(hash(id*7+i)-.35)*rg+(sh<.25?L*hash(id*37+i)*.45:0),s1=(hash(id*9+i)-.25)*rg+(sh>.8?L*hash(id*41+i)*.4:0);
      K.line([A[0]+ux*s0,A[1]+uy*s0],[B[0]-ux*s1,B[1]-uy*s1],{id:id*1000+i,grade:o.grade,w:o.w,p:p0*(.55+.45*tv)*(.85+.3*hash(id*13+i)),over:[0,0],grow:gi,jitter:.5,wobble:.4,taper:[3,9],ch:o.ch})});
    g.restore()};
  // stump / finger: soft graphite rubbed into the paper (fills the valleys). o.p strength, o.blur units, o.from/o.to fade
  K.smudge=(shape,o={})=>{const p=(o.p??.4)*(o.grow??1);if(p<=0)return;const q=M.width/U,id=o.id??1,sm=o.smear||[6,-2],N=4;g.save();
    // a stump never lays an even tone: several passes, each a little off, dragged along o.smear
    for(let k=0;k<N;k++){const f=k/(N-1),dx=sm[0]*f+(hash(id*3+k)-.5)*3,dy=sm[1]*f+(hash(id*5+k)-.5)*3;g.filter=`blur(${(o.blur??6)*(.6+.6*hash(id*7+k))*q}px)`;
      const pk=p*(k?.38:.55)*(1-f*.3);let fs=col('s',pk);if(o.from){const gg=g.createLinearGradient(o.from[0],o.from[1],o.to[0],o.to[1]);gg.addColorStop(0,col('s',pk));gg.addColorStop(1,col('s',pk*(o.fade??0)));fs=gg}
      g.fillStyle=fs;g.translate(dx,dy);g.fill(toPath(shape));g.translate(-dx,-dy)}
    g.restore()};
  // eraser lift along a path: multiplies every layer down (plastic eraser: fairly crisp; leaves a ghost on the peaks)
  K.erase=(P0,o={})=>{const grow=o.grow??1;if(grow<=0)return;const P=resample(P0,2),n=P.length,last=Math.max(1,Math.floor((n-1)*cl(grow))),s=cl(o.strength??.85),q=M.width/U;
    g.save();g.globalCompositeOperation='multiply';g.filter=`blur(${(o.soft??.6)*q}px)`;const v=Math.round((1-s)*255),vc=Math.round((1-s*.55)*255);
    g.strokeStyle=`rgb(${v},${v},${vc})`;g.lineWidth=o.w??10;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(P[0][0],P[0][1]);for(let i=1;i<=last;i++)g.lineTo(P[i][0],P[i][1]);g.stroke();g.restore()};
  K.process=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tM);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),boil);gl.uniform1f(un('tooth'),cfg.tooth);gl.uniform1f(un('sheen'),cfg.sheen);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('G'),hex(cfg.graphite));gl.uniform3fv(un('A'),hex(cfg.accent));gl.drawArrays(gl.TRIANGLES,0,3)};
  K.resample=resample;
  return K};
})();
