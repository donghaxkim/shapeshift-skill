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
const FS=`precision highp float;varying vec2 u;uniform sampler2D m,pt;uniform float k,s,tooth,sheen;uniform vec3 P,G,A,FI,FG;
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
 vec3 fl=mix(FG,FI,clamp((c0.r-.12)/.88,0.,1.))*mix(vec3(1.),A,clamp((c0.b-.12)/.88,0.,1.));
 gl_FragColor=vec4(mix(fl,col,k),1.);}`;

window.Pencil=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas'),g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f1ece2',graphite:'#2e2f31',accent:'#3f7fd0',flatInk:'#000000',flatGround:'#ffffff',thinBelow:36,light:[-.6,-.8],boilFps:8,boilDrawings:3,tooth:1,sheen:1,hand:1,seed:1},opts);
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
  K.fill=(s,p=1,ch='g')=>{if(p<=0)return;if(s&&s.L)s=s.L.path;else if(s&&s.path instanceof Path2D)s=s.path;g.fillStyle=col(ch,p);g.fill(toPath(s),'evenodd')};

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
  K.hatch=(shape,o={})=>{if(shape&&!Array.isArray(shape)&&!(shape instanceof Path2D))return K.hatchRings(shape,o);const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,tone=o.tone||(()=>1),gr=K.grades[o.grade||'HB'],p0=o.p??gr.p,segs=[];
    if(o.from){const[p,q]=o.from,[r,s]=o.to,n=o.n??30;for(let i=0;i<n;i++){const u=(i+.5+(hash(id*3+i)-.5)*.5)/n;const u2=u+(hash(id*17+i)-.5)*.6/n;segs.push([[mix(p[0],q[0],u),mix(p[1],q[1],u)],[mix(r[0],s[0],u2),mix(r[1],s[1],u2)]])}}
    else{const a=o.angle??-.9,d=[Math.cos(a),Math.sin(a)],nn=[-d[1],d[0]],sp=o.spacing??4;let cx=0,cy=0;shape.forEach(p=>{cx+=p[0]/shape.length;cy+=p[1]/shape.length});
      for(let r=-400,i=0;r<400;r+=sp*(.6+.8*hash(id*23+i))*(.7+.6*n1(i/6,id+3)),i++){const aj=a+(hash(id*19+i)-.5)*.09,dj=[Math.cos(aj),Math.sin(aj)],oo=[cx+nn[0]*r,cy+nn[1]*r],tt=clipLine(shape,oo,dj);if(!tt)continue;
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
  // eraser lift along a path: multiplies every layer down (plastic eraser; leaves a ghost on the peaks).
  // Soft by default: a wide faint halo, then nested passes trimmed at both ends, so the lift fades in and out.
  K.erase=(P0,o={})=>{const grow=o.grow??1;if(grow<=0)return;const P=resample(P0,2),n=P.length,last=Math.max(1,Math.floor((n-1)*cl(grow))),s=cl(o.strength??.85),q=M.width/U,w=o.w??10,sf=o.soft??.6;
    const pass=(a,b,st,ww,bl)=>{if(b-a<1||st<=0)return;const v=Math.round((1-st)*255),vc=Math.round((1-st*.55)*255);g.filter=`blur(${bl*q}px)`;
      g.strokeStyle=`rgb(${v},${v},${vc})`;g.lineWidth=ww;g.beginPath();g.moveTo(P[a][0],P[a][1]);for(let i=a+1;i<=b;i++)g.lineTo(P[i][0],P[i][1]);g.stroke()};
    g.save();g.globalCompositeOperation='multiply';g.lineCap='round';g.lineJoin='round';
    if(o.hard){pass(0,last,s,w,sf)}
    else{const st=1-Math.cbrt(1-s);pass(0,last,s*.3,w*2.2,sf*3+1.5);   // halo, then three nested passes: full strength only in the middle
      for(const f of[0,.14,.3]){const a=Math.round(f*(n-1)),b=Math.min(last,Math.round((1-f)*(n-1)));pass(a,b,st,w*(1-f*.5),sf+1-f*1.5)}}
    g.restore()};
  K.process=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tM);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),boil);gl.uniform1f(un('tooth'),cfg.tooth);gl.uniform1f(un('sheen'),cfg.sheen);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('G'),hex(cfg.graphite));gl.uniform3fv(un('A'),hex(cfg.accent));gl.uniform3fv(un('FI'),hex(cfg.flatInk));gl.uniform3fv(un('FG'),hex(cfg.flatGround));gl.drawArrays(gl.TRIANGLES,0,3)};
  // ======================= ANY LOGO =======================
  // const P = K.prep(Logo(window.LOGO))   once; caches sampled rings, inward normals, corners, part axes, a raster
  //                                       inside-test and the construction geometry. P.thin: strokes narrower than
  //                                       cfg.thinBelow units are drawn along their length instead of hatched.
  // K.constructLogo(P,o)   2H / coloured-pencil block-in: circle or box, centre axes, hull edges, part axes, ticks
  // K.outlineLogo(P,o)     every ring (outers and holes) as overlapping freehand arcs; corners cross and overshoot
  // K.alongLogo(P,o)       thin-stroke mode: confident lines run along each stroke, edge to centre, heavier in shadow
  // K.hatch(P|part,o)      hatching clipped to the real shape (holes respected); o.rel = angle relative to the part axis
  // K.shadeLogo(P,o)       form shading per part: along-axis layer, shadow-side cross layer, 6B accents, stump
  // K.highlightLogo(P,o)   soft eraser lift a little inside each part's lit edge
  // K.restateLogo(P,o)     last accent: the shadow-facing edges gone over with a soft pencil
  K.prep=L=>{if(L.__pencil)return L.__pencil;const R=1000,sc=R/U,mc=document.createElement('canvas');mc.width=mc.height=R;const mg=mc.getContext('2d');
    mg.setTransform(sc,0,0,sc,0,0);mg.fillStyle='#fff';mg.fill(L.path,'evenodd');const md=mg.getImageData(0,0,R,R).data;
    const inside=(x,y)=>{const i=Math.round(x*sc),j=Math.round(y*sc);return i>=0&&j>=0&&i<R&&j<R&&md[(j*R+i)*4]>127};
    const lt=cfg.light,ll=Math.hypot(lt[0],lt[1]),LX=lt[0]/ll,LY=lt[1]/ll;
    const per=r=>{let s=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=Math.hypot(b[0]-a[0],b[1]-a[1])}return s};
    const rings=[];L.parts.forEach((pt,pi)=>[pt.outer,...pt.holes].forEach((r0,ri)=>{const len=per(r0),n=Math.max(12,Math.round(len/2));
      let pts=L.sample(r0,n);pts=pts.map((p,i)=>{const a=pts[(i-1+n)%n],b=pts[(i+1)%n];return[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4]});   // smooth the tracer's stair-steps
      const nr=pts.map((p,i)=>{const a=pts[(i-2+n)%n],b=pts[(i+2)%n],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;return[-dy/d,dx/d]});
      let vote=0;for(let i=0;i<n;i+=3){const p=pts[i];vote+=inside(p[0]+nr[i][0]*1.5,p[1]+nr[i][1]*1.5)?1:-1}if(vote<0)nr.forEach(v=>{v[0]=-v[0];v[1]=-v[1]});   // normals point into the mark
      // corners: sharp turns (non-max suppressed); a curve is drawn as several arcs, a corner is where two lines cross
      const k=3,turn=pts.map((p,i)=>{const a=pts[(i-k+n)%n],b=pts[(i+k)%n];const a1=Math.atan2(p[1]-a[1],p[0]-a[0]),a2=Math.atan2(b[1]-p[1],b[0]-p[0]);let d=Math.abs(a2-a1);if(d>Math.PI)d=2*Math.PI-d;return d});
      const corners=[];for(let i=0;i<n;i++){if(turn[i]<.62)continue;let mx=true;for(let j=-4;j<=4;j++)if(j&&turn[(i+j+n)%n]>turn[i])mx=false;if(mx)corners.push(i)}
      // shadow facing: outward normal · away-from-light, 0..1
      const sh=nr.map(v=>cl(.5+.5*(-v[0]*-LX+-v[1]*-LY)*1.25));
      rings.push({pts,nr,n,len,part:pi,hole:ri>0,corners,sh,id:rings.length})}));
    const parts=L.parts.map((pt,pi)=>{const S=L.sample(pt.outer,200);let mx=0,my=0;S.forEach(p=>{mx+=p[0]/S.length;my+=p[1]/S.length});let a=0,b=0,c=0;S.forEach(p=>{const x=p[0]-mx,y=p[1]-my;a+=x*x;b+=x*y;c+=y*y});
      const ang=.5*Math.atan2(2*b,a-c),ax=[Math.cos(ang),Math.sin(ang)];let lo=1e9,hi=-1e9,wlo=1e9,whi=-1e9;S.forEach(p=>{const u=(p[0]-mx)*ax[0]+(p[1]-my)*ax[1],v=-(p[0]-mx)*ax[1]+(p[1]-my)*ax[0];lo=Math.min(lo,u);hi=Math.max(hi,u);wlo=Math.min(wlo,v);whi=Math.max(whi,v)});
      return{L:pt,c:[mx,my],ang,ax,len:[lo,hi],wid:[wlo,whi],elong:(hi-lo)/Math.max(1,whi-wlo),rings:[pt.outer,...pt.holes],path:pt.path}});
    const b=L.box,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;let r=0;L.parts.forEach(pt=>pt.outer.forEach(p=>r=Math.max(r,Math.hypot(p[0]-cx,p[1]-cy))));
    // convex hull (monotone chain) simplified to its few big edges: the block-in polygon an artist would rule first
    const all=L.parts.flatMap(pt=>pt.outer).slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
    const lw=[],up=[];for(const p of all){while(lw.length>1&&cr(lw[lw.length-2],lw[lw.length-1],p)<=0)lw.pop();lw.push(p)}for(const p of all.slice().reverse()){while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
    let hull=lw.slice(0,-1).concat(up.slice(0,-1));const tol=Math.max(b[2]-b[0],b[3]-b[1])*.035;
    for(let it=0;it<200&&hull.length>3;it++){let bi=-1,bd=1e9;hull.forEach((p,i)=>{const a=hull[(i-1+hull.length)%hull.length],c=hull[(i+1)%hull.length],d=Math.abs(cr(a,p,c))/(Math.hypot(c[0]-a[0],c[1]-a[1])||1);if(d<bd){bd=d;bi=i}});if(bd>tol)break;hull.splice(bi,1)}
    const aspect=(b[2]-b[0])/(b[3]-b[1]),round=aspect>.8&&aspect<1.25&&hull.length>8;
    const sw=L.strokeWidth||40;return L.__pencil={L,rings,parts,inside,sw,thin:sw<cfg.thinBelow,box:b,c:[cx,cy],r,hull,round,light:[LX,LY],path:L.path}};
  const ptsOf=X=>X.rings?X.rings.map(r=>r.pts||r):X.outer?[X.outer,...X.holes]:[X];
  // weights along a polyline → a pressure function of the stroke's length fraction
  const pfnOf=(Q,W)=>{const S=[0];for(let i=1;i<Q.length;i++)S.push(S[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));const T=S[S.length-1]||1;
    return u=>{const s=u*T;let lo=0,hi=S.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(S[m]<s)lo=m;else hi=m}return W[lo]}};
  // a ring (or an offset of it) cut into overlapping arcs. idx: list of sample indices (a run). Returns [{Q,W}].
  const arcsOf=(rg,run,closed,o)=>{const id=o.id??1,n=rg.n,mn=o.arc??80,out=[],off=o.off||0,ov=o.overlap??10,lat=o.lat??.7,shoot=o.shoot??4;
    const at=i=>{i=((i%n)+n)%n;const p=rg.pts[i],v=rg.nr[i];return[p[0]+v[0]*off,p[1]+v[1]*off]};
    // break the run at corners and into arcs of ~mn..2mn units
    const cs=new Set(rg.corners),cuts=[0];for(let j=1;j<run.length-1;j++)if(cs.has(run[j]))cuts.push(j);cuts.push(run.length-1);
    const segs=[];for(let c=0;c<cuts.length-1;c++){const a=cuts[c],z=cuts[c+1],len=(z-a)*2,m=Math.max(1,Math.round(len/(mn*(.75+.6*hash(id*7+c)))));
      for(let k=0;k<m;k++)segs.push([a+Math.round((z-a)*k/m),a+Math.round((z-a)*(k+1)/m),k===0,k===m-1])}
    if(closed&&!rg.corners.length&&segs.length===1){const s0=segs[0],h=Math.round((s0[1]-s0[0])/2);segs.splice(0,1,[s0[0],s0[0]+h,true,false],[s0[0]+h,s0[1],false,true])}
    segs.forEach(([a,z,cA,cZ],si)=>{const e=Math.round(ov/2*(.6+.8*hash(id*3+si))),lo=a-(cA?0:e),hi=z+(cZ?0:e),Q=[],W=[];
      const lo2=closed||lo>=0?lo:0,hi2=closed||hi<run.length?hi:run.length-1;const sd=(hash(id*11+si)-.5)*2*lat,dr=(o.drift||0)*(hash(id*19+si)<.5?-1:1)*(.5+hash(id*23+si)),mn0=o.minOff??-1e9,mx0=o.maxOff??1e9;
      for(let j=lo2;j<=hi2;j++){const ix=run[((j%run.length)+run.length)%run.length],p=at(ix),v=rg.nr[((ix%n)+n)%n],u=(j-lo2)/Math.max(1,hi2-lo2),e=Math.min(mx0,Math.max(mn0,off+sd+dr*(u-.5)*2))-off;Q.push([p[0]+v[0]*e,p[1]+v[1]*e]);W.push(rg.sh[((ix%n)+n)%n])}
      if(Q.length<2)return;
      // at a corner the line runs straight on past it (the crossed, overshooting corner)
      const ext=(i0,i1,f)=>{const p=Q[i0],q=Q[i1],d=Math.hypot(p[0]-q[0],p[1]-q[1])||1,s=shoot*(.5+hash(id*13+si+f));return[p[0]+(p[0]-q[0])/d*s,p[1]+(p[1]-q[1])/d*s]};
      if(cA&&shoot>0&&Q.length>3){Q.unshift(ext(0,Math.min(3,Q.length-1),1));W.unshift(W[0])}
      if(cZ&&shoot>0&&Q.length>3){Q.push(ext(Q.length-1,Math.max(0,Q.length-4),2));W.push(W[W.length-1])}
      out.push({Q,W})});
    return out};
  // run a list of strokes in order with a rolling window (several are on the go at once, like a fast hand)
  const play=(list,grow,win=4)=>{const N=list.length;list.forEach((f,i)=>{const gi=cl((grow*(N+win)-i)/win);if(gi>0)f(gi)})};
  K.outlineLogo=(P,o={})=>{const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,gr=K.grades[o.grade||'2B'],p0=o.p??gr.p,re=o.restate??.6,dark=o.dark??.5,list=[];
    const thin=P.thin,shoot=o.shoot??Math.max(1.2,Math.min(7,P.sw*.2)),off=o.inset??(thin?.8:0);
    P.rings.forEach((rg,ri)=>{const run=Array.from({length:rg.n},(_,i)=>(i+Math.floor(hash(id+ri)*rg.n))%rg.n);   // start somewhere on the ring
      arcsOf(rg,run,true,{id:id*31+ri,arc:o.arc??(thin?55:75),off,shoot,lat:o.lat??(thin?.35:.7),overlap:o.overlap??(thin?8:14)}).forEach(({Q,W},ai)=>{
        list.push(gi=>K.stroke(Q,{grade:o.grade||'2B',w:o.w,ch:o.ch,id:id*977+ri*61+ai,grow:gi,p:p0,pfn:(u=>{const f=pfnOf(Q,W);return v=>1-dark/2+dark*f(v)})(),taper:[4,9],wobble:.4}));
        if(re>0&&hash(id*41+ri*7+ai)<re){const m=Q.length,s0=Math.floor(m*hash(id*43+ai+ri)*.2),s1=m-Math.floor(m*hash(id*47+ai+ri)*.2),sd=(hash(id*53+ai+ri)-.35)*(thin?.6:1.2);
          const Q2=Q.slice(s0,s1).map((p,j)=>{const ix=s0+j,a=Q[Math.max(0,ix-1)],b=Q[Math.min(m-1,ix+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;return[p[0]-dy/d*sd,p[1]+dx/d*sd]});
          if(Q2.length>2)list.push(gi=>K.stroke(Q2,{grade:o.grade||'2B',w:o.w,ch:o.ch,id:id*1979+ri*67+ai,grow:gi,p:p0*1.12,pfn:(u=>{const f=pfnOf(Q2,W.slice(s0,s1));return v=>.7+.6*f(v)})(),taper:[6,10],wobble:.35}))}})});
    // first passes of every ring, then the restatements (the artist goes round once, then back over it)
    play(list,grow,o.win??6)};
  // thin-stroke mode: lines along each stroke from the edge in to the centre line. Both edges of a stroke reach the middle,
  // so every stroke is drawn as a bundle of 2×m confident lines; where an offset leaves the mark the line lifts off.
  K.alongLogo=(P,o={})=>{const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,gr=K.grades[o.grade||'2B'],p0=o.p??gr.p,half=P.sw/2,sp=o.spacing??Math.max(1.5,Math.min(2.1,half/2.4)),dark=o.dark??.6,list=[];
    const tone=o.tone||(()=>1);
    for(let d=o.from??1.6,lv=0;d<=half+.9;d+=sp*(.85+.3*hash(id*5+lv)),lv++)P.rings.forEach((rg,ri)=>{
      // runs of the offset curve that stay inside the mark
      const ok=rg.pts.map((p,i)=>P.inside(p[0]+rg.nr[i][0]*d,p[1]+rg.nr[i][1]*d)&&P.inside(p[0]+rg.nr[i][0]*Math.max(.5,d-sp*.5),p[1]+rg.nr[i][1]*Math.max(.5,d-sp*.5)));
      let s=ok.findIndex(v=>!v);const runs=[];if(s<0)runs.push([...Array(rg.n).keys()]);else{let cur=null;for(let j=1;j<=rg.n;j++){const ix=(s+j)%rg.n;if(ok[ix]){(cur??=[]).push(ix)}else if(cur){runs.push(cur);cur=null}}if(cur)runs.push(cur)}
      runs.forEach((run,ru)=>{if(run.length<4)return;arcsOf(rg,run,s<0,{id:id*131+ri*17+lv*7+ru,arc:(o.arc??(40+half*1.5))*(.7+.25*lv),off:d,shoot:0,lat:.25,overlap:o.overlap??8,drift:lv?(o.drift??Math.min(2.6,half*.2)):0,minOff:1.1,maxOff:half*1.15}).forEach(({Q,W},ai)=>{
        const m=Q[Math.floor(Q.length/2)],tv=cl(tone(m[0],m[1]));if(lv>1&&hash(id*17+ri+ai+lv*3)>tv*1.2+.15)return;   // light areas get fewer lines
        list.push(gi=>K.stroke(Q,{grade:o.grade||'2B',w:o.w,ch:o.ch,id:id*7919+ri*131+lv*31+ai,grow:gi,p:p0*(.55+.45*tv)*(1-lv*.04),pfn:(u=>{const f=pfnOf(Q,W);return v=>1-dark/2+dark*f(v)})(),taper:[5,10],wobble:.3}))})})});
    play(list,grow,o.win??10)};
  // general hatching over any shape (holes respected): spans of each scan line inside the rings, evenodd
  const spans=(rings,O,d)=>{const ts=[];for(const r of rings)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],ex=b[0]-a[0],ey=b[1]-a[1],den=d[0]*ey-d[1]*ex;if(Math.abs(den)<1e-9)continue;
      const ax=a[0]-O[0],ay=a[1]-O[1],t=(ax*ey-ay*ex)/den,s=(ax*d[1]-ay*d[0])/den;if(s>=0&&s<1)ts.push(t)}ts.sort((a,b)=>a-b);const out=[];for(let i=0;i+1<ts.length;i+=2)if(ts[i+1]-ts[i]>1)out.push([ts[i],ts[i+1]]);return out};
  K.hatchRings=(X,o={})=>{const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,tone=o.tone||(()=>1),gr=K.grades[o.grade||'HB'],p0=o.p??gr.p,segs=[],rings=ptsOf(X),
      a=(o.rel!=null&&X.ang!=null?X.ang+o.rel:o.angle??-.9),sp=o.spacing??4;let cx=0,cy=0,nn=0;rings[0].forEach(p=>{cx+=p[0];cy+=p[1];nn++});cx/=nn;cy/=nn;
    const d=[Math.cos(a),Math.sin(a)],nv=[-d[1],d[0]];
    for(let r=-420,i=0;r<420;r+=sp*(.6+.8*hash(id*23+i))*(.7+.6*n1(i/6,id+3)),i++){const aj=a+(hash(id*19+i)-.5)*.09,dj=[Math.cos(aj),Math.sin(aj)],O=[cx+nv[0]*r,cy+nv[1]*r];
      spans(rings,O,dj).forEach(([t0,t1])=>segs.push([[O[0]+dj[0]*t0,O[1]+dj[1]*t0],[O[0]+dj[0]*t1,O[1]+dj[1]*t1]]))}
    const clipP=X.path||(X.L&&X.L.path)||null;g.save();if(o.clip!==false){if(clipP)g.clip(clipP,'evenodd');else g.clip(toPath(rings[0]))}
    const N=segs.length;segs.forEach(([A,B],i)=>{const gi=cl(grow*N-i);if(gi<=0)return;const m=[(A[0]+B[0])/2,(A[1]+B[1])/2],tv=cl(tone(m[0],m[1]));
      const tA=cl(tone(A[0],A[1])),tB=cl(tone(B[0],B[1])),tmax=Math.max(tv,tA,tB);if(tmax<.04||hash(id*11+i)>tmax*1.6+.2)return;
      if(o.zig!==false&&i%2)[A,B]=[B,A];const L=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/L,uy=(B[1]-A[1])/L,
        rg=o.ragged??5,sh=hash(id*31+i),s0=(hash(id*7+i)-.35)*rg+(sh<.25?L*hash(id*37+i)*.45:0),s1=(hash(id*9+i)-.25)*rg+(sh>.8?L*hash(id*41+i)*.4:0);
      const P0=[A[0]+ux*s0,A[1]+uy*s0],P1=[B[0]-ux*s1,B[1]-uy*s1];
      K.line(P0,P1,{id:id*1000+i,grade:o.grade,w:o.w,p:p0*(.55+.45*tmax)*(.85+.3*hash(id*13+i)),over:[0,0],grow:gi,jitter:.5,wobble:.4,taper:[3,9],ch:o.ch,
        pfn:u=>{const x=mix(P0[0],P1[0],u),y=mix(P0[1],P1[1],u);return(.3+.7*cl(tone(x,y)))/(.3+.7*tmax)}})});   // pressure follows the tone along a long stroke
    g.restore()};
  // tone of a part: dark on the side away from the light, a little darker toward the bottom
  K.partTone=(P,pt,o={})=>{const[LX,LY]=P.light,n=[-pt.ax[1],pt.ax[0]],s=(n[0]*-LX+n[1]*-LY)>=0?1:-1,w0=pt.wid[0],w1=pt.wid[1],b=P.box;
    return(x,y)=>{const v=(-(x-pt.c[0])*pt.ax[1]+(y-pt.c[1])*pt.ax[0]),f=s>0?(v-w0)/(w1-w0):(w1-v)/(w1-w0);return cl((o.base??.2)+(o.side??.75)*f*f+(o.down??.25)*(y-b[1])/(b[3]-b[1]))}};
  K.shadeLogo=(P,o={})=>{const g1=o.grow1??1,g2=o.grow2??1,g3=o.grow3??1,g4=o.grow4??1,id=o.id??1;
    P.parts.forEach((pt,pi)=>{const tone=K.partTone(P,pt),el=pt.elong>1.4;
      // 1. light layer along the form (parallel to the part's long axis, or a steady diagonal for a compact part), optional colour pencil
      if(o.colour)K.hatchRings(pt,{rel:el?.04:null,angle:-.85,spacing:o.colourSpacing??2.6,grade:'2B',ch:'c',p:o.colour,grow:g1,id:id*100+pi,tone:(x,y)=>.8+.2*tone(x,y),ragged:3});if(o.colour)K.hatchRings(pt,{rel:el?-.5:null,angle:-.3,spacing:3,grade:'2B',ch:'c',p:o.colour*.8,grow:g2,id:id*100+50+pi,ragged:8});
      K.hatchRings(pt,{rel:el?.05:null,angle:-.9,spacing:3.8,grade:'HB',p:o.colour?.34:.45,grow:g1,id:id*100+10+pi,tone:(x,y)=>(o.colour?.05:.25)+.75*tone(x,y),ragged:6});
      // 2. shadow side: a cross layer, then 6B accents at the darkest
      K.hatchRings(pt,{rel:el?-.75:null,angle:-1.95,spacing:3.4,grade:'2B',p:o.colour?.45:.55,grow:g2,id:id*100+20+pi,tone:(x,y)=>cl(tone(x,y)*1.4-.3),ragged:30});
      K.hatchRings(pt,{rel:el?.6:null,angle:-1.2,spacing:4,grade:'6B',p:.5,grow:g3,id:id*100+30+pi,tone:(x,y)=>cl(tone(x,y)*2-1.1),ragged:40});
      // 3. stump, clipped to the part, gradient from the shadow edge
      if(g4>0){const[LX,LY]=P.light,n=[-pt.ax[1],pt.ax[0]],s=(n[0]*-LX+n[1]*-LY)>=0?1:-1,hw=(pt.wid[1]-pt.wid[0])/2,mid=(pt.wid[0]+pt.wid[1])/2;
        const at=v=>[pt.c[0]-pt.ax[1]*v,pt.c[1]+pt.ax[0]*v];g.save();g.clip(pt.path,'evenodd');
        K.smudge(pt.rings[0],{p:(o.stump??.3)*g4,blur:4,smear:[-4,6],id:id*100+40+pi,from:at(mid+s*hw),to:at(mid-s*hw*.2),fade:.1});g.restore()}})};
  K.highlightLogo=(P,o={})=>{const grow=o.grow??1;if(grow<=0)return;const d=o.inset??Math.max(2.5,P.sw*.2),list=[];
    P.rings.filter(r=>!r.hole).forEach(rg=>{let run=[];const flush=()=>{if(run.length>12)list.push(run.map(i=>[rg.pts[i][0]+rg.nr[i][0]*d,rg.pts[i][1]+rg.nr[i][1]*d]));run=[]};
      // the lit edge: where the outward normal faces the light (and isn't a corner)
      for(let j=0;j<rg.n;j++){if(rg.sh[j]<.22)run.push(j);else flush()}flush()});
    list.sort((a,b)=>b.length-a.length).slice(0,o.max??6).forEach((Q,i)=>{const m=Q.length,a=Math.floor(m*.08),z=Math.ceil(m*.92);
      K.erase(Q.slice(a,z),{w:o.w??Math.max(2.5,P.sw*.09),strength:o.strength??.55,grow:cl(grow*1.3-i*.06),soft:o.soft??.9})})};
  // last accent: the shadow-facing edges gone over once more with a soft pencil
  K.restateLogo=(P,o={})=>{const grow=o.grow??1;if(grow<=0)return;const id=o.id??1,list=[];
    P.rings.forEach((rg,ri)=>{let run=[];const flush=()=>{if(run.length>10)arcsOf(rg,run,false,{id:id*7+ri,arc:o.arc??60,off:o.inset??(P.thin?.9:.2),shoot:0,lat:.3,overlap:0}).forEach(({Q},ai)=>
        list.push(gi=>K.stroke(Q,{grade:o.grade||'6B',w:o.w,ch:o.ch,p:o.p??.5,id:id*3001+ri*37+ai,grow:gi,taper:[8,12],wobble:.3})));run=[]};
      for(let j=0;j<rg.n;j++){if(rg.sh[j]>.78)run.push(j);else flush()}flush()});
    play(list,grow,o.win??8)};
  // construction: circle (round marks) or box, centre axes, ruled hull edges, each elongated part's axis, ticks under the base
  K.constructLogo=(P,o={})=>{const grow=o.grow??1;if(grow<=0)return;const ch=o.ch??'c',pc=o.p??.45,b=P.box,[cx,cy]=P.c,list=[],id=o.id??3;
    if(P.round)list.push(gi=>K.circle([cx,cy],P.r+2,{ch,p:pc*1.1,w:1.3,grow:gi,id,start:-2.2}));
    else{list.push(gi=>K.construct([b[0],b[1]-4],[b[2],b[1]-4],{ch,p:pc*.6,id:id+1,grow:gi,over:[30,40]}));list.push(gi=>K.construct([b[0],b[3]+3],[b[2],b[3]+3],{ch,p:pc*.7,id:id+2,grow:gi,over:[34,30]}))}
    list.push(gi=>K.construct([cx,b[1]-12],[cx,b[3]+14],{ch,p:pc,id:id+3,grow:gi}));
    list.push(gi=>K.construct([b[0]-6,cy],[b[2]+6,cy],{ch,p:pc*.6,id:id+4,grow:gi,over:[10,16]}));
    if(!P.round&&P.hull.length<=9)P.hull.forEach((a,i)=>{const c=P.hull[(i+1)%P.hull.length];if(Math.hypot(c[0]-a[0],c[1]-a[1])>40)list.push(gi=>K.construct(a,c,{id:id+10+i,p:pc*.62,grow:gi,over:[16,26],ch:'g'}))});
    P.parts.forEach((pt,pi)=>{if(pt.elong<1.6)return;const A=[pt.c[0]+pt.ax[0]*pt.len[0],pt.c[1]+pt.ax[1]*pt.len[0]],B=[pt.c[0]+pt.ax[0]*pt.len[1],pt.c[1]+pt.ax[1]*pt.len[1]];
      list.push(gi=>K.construct(A,B,{id:id+30+pi,p:pc*.5,grow:gi,over:[14,18],ch:'g'}))});
    if(P.round){const r=P.r;list.push(gi=>K.circle([cx,cy],r*.5,{ch,p:pc*.55,w:1.1,grow:gi,id:id+50,start:.6,sweep:Math.PI*2+.2}))}
    const yT=b[3]+(P.round?10:9);for(let i=0;i<=4;i++){const x=mix(b[0],b[2],i/4);list.push(gi=>K.line([x,yT],[x,yT+7],{grade:'2H',p:pc*.9,id:id+60+i,over:[0,0],grow:gi,ch}))}
    play(list,grow,o.win??3)};
  // exit: the whole mark scribbled in with a soft pencil (spans respect holes and parts)
  K.scribbleLogo=(P,o={})=>K.hatchRings({rings:P.rings.map(r=>r.pts),path:P.path},Object.assign({angle:-.62,spacing:1.7,grade:'6B',p:1,ragged:2,zig:true,id:71},o));
  K.resample=resample;
  return K};
})();
