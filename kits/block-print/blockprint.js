// Block print kit: woodblock / linocut relief printing in code.
// Two parts, like the real craft:
//   1. MARKS  — you carve: draw onto flat ink separations with gouge cuts (BP.cut, BP.carve, BP.rod, BP.bough ...).
//   2. PRESS  — BP.press(t) prints the separations onto paper: per-ink misregistration, patchy coverage,
//               flecks where ink didn't take, rough edges, paper fibre, overprinting inks multiply.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of t (seeded).
//
// const BP = BlockPrint(canvas, {paper:'#f3ecdd', inks:{key:'#151416', a:'#db7a40', b:'#dc3321', c:'#4f8066'}});
// BP.clear('key')            fill the block with one ink ('paper' = no ink)
// BP.fill(path2D|pts, ink)   solid shape in an ink
// BP.cut(x0,y0,x1,y1,w,ink,bow)      one push of the gouge (thin → swell → lift out)
// BP.carve(shape, opts)      clear rows of gouge cuts inside a shape: texture and tone (see below)
// BP.rod(p,q,r,id,opts)      a cylinder (stalk, straw, branch) with highlight and shading cuts
// BP.bough(pts,opts)         a fir bough: spine + paired needles, each needle one cut
// BP.line(pts,w,ink)         a smooth inked line with a dark keyline under it (cord, ribbon)
// opts.flatGround: true → at k=0 the paper shows cfg.paper (the brand ground) instead of pure white; a colour string
//                            → that colour at k=0 (e.g. the brand background), easing into the paper as k rises.
// BP.press(t,{k,jitterFps}) print. k = 0 shows the clean digital separations, 1 = full print (animate it to
//                            go from the original flat logo into print and back).
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k, ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
// separations: each ink is one pure channel combination of the offscreen canvas
const CODE={paper:'#000',key:'#f00',a:'#0f0',b:'#00f',c:'#0ff'};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,s,reg,grainAmt,fg;
uniform vec3 FG;
uniform vec3 P,K,A,B,Cc;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){p=mat2(.8,.6,-.6,.8)*p;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.1+7.)*.3+v(p*4.3+3.)*.2;}
vec4 inks(vec2 q){vec3 c=texture2D(m,q).rgb;float g=min(c.g,c.b);return vec4(c.r,c.g-g,c.b-g,g);}
void main(){vec2 q=u*500.;vec2 w=vec2(fb(q*.22+s*17.),fb(q*.22+40.+s*11.))-.5;vec2 d=(w*1.5+(vec2(v(q*1.3+s),v(q*1.3+9.+s))-.5)*.55)/500.*k;
 float R=reg*k/500.;
 float kk=inks(u+d).r, a1=inks(u+d+vec2(.75,-.45)*R).g, b1=inks(u+d+vec2(-.5,.6)*R).b, c1=inks(u+d+vec2(.5,.7)*R).a;
 vec4 I=vec4(kk,a1,b1,c1);
 float rough=(fb(q*1.7)-.5)*.34*k;vec4 a=smoothstep(.5-.16,.5+.16,I+rough*step(.02,I));a=mix(I,a,k);
 float grain=fb(q*2.6+3.),fleck=smoothstep(.80,.88,v(mat2(.83,.56,-.56,.83)*q*1.25+11.))*smoothstep(.5,.72,fb(mat2(.6,.8,-.8,.6)*q*.045+2.)),roll=fb(q*vec2(.035,.012)+5.);
 a.r*=1.-k*(fleck*.75*grainAmt);a.gba*=1.-k*(smoothstep(.6,.8,grain)*.3*grainAmt);
 float fib=fb(q*vec2(.9,.14))*.5+fb(q*vec2(.12,1.1)+30.)*.5;vec3 paper=mix(mix(vec3(1),FG,fg),P-(fib-.5)*.05-(h(q*3.)-.5)*.018,k);
 vec3 c=paper;c*=mix(vec3(1),A,a.g);c*=mix(vec3(1),Cc,a.a);c*=mix(vec3(1),B,a.b);
 vec3 blk=K+k*((roll-.5)*.045+(grain-.5)*.03);c=mix(c,blk,a.r);
 float e=(inks(u+d+vec2(1.1)/500.).r-inks(u+d-vec2(1.1)/500.).r)*k;c+=e*.045*(1.-a.r)+max(0.,-e)*.05*a.r;gl_FragColor=vec4(c,1);}`;

window.BlockPrint=function(canvas,opts={}){
  const U=500, M=document.createElement('canvas'), g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f3ecdd',registration:1,grain:1,jitterFps:8},opts);
  cfg.inks=Object.assign({key:'#151416',a:'#dba040',b:'#dc3321',c:'#4f8066'},opts.inks||{});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const un=n=>gl.getUniformLocation(pg,n);
  const BP={g,U,ink:n=>CODE[n]||n,cfg};
  BP.resize=(n)=>{canvas.width=canvas.height=M.width=M.height=n;};
  BP.begin=(bg='paper')=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='source-over';g.fillStyle=BP.ink(bg);g.fillRect(0,0,U,U);};
  BP.clear=BP.begin;
  // shapes: a Logo (from ../logo/logo.js), a Path2D (evenodd), one ring [[x,y]..] or a list of rings (holes, parts)
  const isLogo=s=>s&&s.parts&&s.path instanceof Path2D;
  const ringP=r=>{const p=new Path2D();r.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  const toPath=s=>{if(isLogo(s))return s.path;if(s instanceof Path2D)return s;if(s.path instanceof Path2D)return s.path;
    const rings=Array.isArray(s[0][0])?s:[s],p=new Path2D();rings.forEach(r=>p.addPath(ringP(r)));return p};
  BP.path=toPath;
  BP.fill=(s,ink)=>{g.fillStyle=BP.ink(ink);g.fill(toPath(s),'evenodd');};
  // one push of the gouge: enters thin, swells, lifts out
  BP.cut=(x0,y0,x1,y1,w,ink='paper',bow=0)=>{const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,mx=mix(x0,x1,.42)+nx*bow,my=mix(y0,y1,.42)+ny*bow;
    g.fillStyle=BP.ink(ink);g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(mx+nx*w,my+ny*w,x1,y1);g.quadraticCurveTo(mx-nx*w,my-ny*w,x0,y0);g.fill()};
  // Carve a shape: rows of gouge cuts that clear ink, the woodcut way of making tone and texture.
  //  angle: cut direction (rad); spacing: row gap; tone(x,y)→0..1 how much ink stays (1 = solid, 0 = cleared);
  //  len: [min,max] cut length; ink: what the cuts reveal ('paper' or another ink); seed; wobble.
  BP.carve=(shape,o={})=>{const p=toPath(shape),ang=o.angle??-.5,sp=o.spacing??5,tone=o.tone||(()=>.6),ink=o.ink||'paper',seed=o.seed||1,
      L0=(o.len||[8,26])[0],L1=(o.len||[8,26])[1],wob=o.wobble??.8,wmax=o.width??sp*.6;
    g.save();g.clip(p,'evenodd');const c=Math.cos(ang),s=Math.sin(ang),R=U*.75;
    for(let r=-R,row=0;r<R;r+=sp,row++){let x=-R+hash(seed*13+row)*L1;while(x<R){const h=hash(seed*7+row*131+Math.floor(x)),l=mix(L0,L1,h);
        const cx=250+c*(x+l/2)-s*r,cy=250+s*(x+l/2)+c*r,tv=cl(tone(cx,cy)),w=wmax*(1-tv)*(.75+h*.5);
        if(w>.25){const x0=250+c*x-s*r,y0=250+s*x+c*r,x1=250+c*(x+l)-s*r,y1=250+s*(x+l)+c*r;BP.cut(x0,y0,x1,y1,w,ink,(h-.5)*wob*2)}
        x+=l+mix(2,7,hash(seed*3+row*17+Math.floor(x)))}}
    g.restore()};
  // ---- Any shape: a signed distance field (units, + outside, - inside) and its iso-lines. Cached per shape.
  //  Edge-following marks (keylines, echoes, cuts along strokes) are laid along these iso-lines, so curves,
  //  holes and several parts all work, with no hand-written vertices.
  const FIELDS=new WeakMap();
  const edt1=(f,n,d,v,z)=>{let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;for(let q=1;q<n;q++){let s;while(true){const p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p);if(s<=z[k]){k--;continue}break}
      k++;v[k]=q;z[k]=s;z[k+1]=1e20}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;const p=v[k];d[q]=(q-p)*(q-p)+f[p]}};
  const edt=(mask,N,target)=>{const INF=1e10,o=new Float32Array(N*N),f=new Float32Array(N),d=new Float32Array(N),v=new Int32Array(N),z=new Float32Array(N+1);
    for(let i=0;i<N*N;i++)o[i]=mask[i]===target?0:INF;
    for(let x=0;x<N;x++){for(let y=0;y<N;y++)f[y]=o[y*N+x];edt1(f,N,d,v,z);for(let y=0;y<N;y++)o[y*N+x]=d[y]}
    for(let y=0;y<N;y++){for(let x=0;x<N;x++)f[x]=o[y*N+x];edt1(f,N,d,v,z);for(let x=0;x<N;x++)o[y*N+x]=d[x]}return o};
  BP.field=(s)=>{const key=typeof s==='object'?s:null;if(key&&FIELDS.has(key))return FIELDS.get(key);
    const N=U,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.fillStyle='#000';x.fill(toPath(s),'evenodd');
    const a=x.getImageData(0,0,N,N).data,m=new Uint8Array(N*N);for(let i=0;i<N*N;i++)m[i]=a[i*4+3]>127?1:0;
    const dO=edt(m,N,1),dI=edt(m,N,0),D0=new Float32Array(N*N),D=new Float32Array(N*N);
    for(let i=0;i<N*N;i++)D0[i]=m[i]?-(Math.sqrt(dI[i])-.5):Math.sqrt(dO[i])-.5;
    for(let y=0;y<N;y++)for(let x2=0;x2<N;x2++){let s2=0,n=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x2+i,Y=y+j;if(X>=0&&Y>=0&&X<N&&Y<N){s2+=D0[Y*N+X];n++}}D[y*N+x2]=s2/n}
    const F={N,D,iso:new Map(),at:(px,py)=>{const i=Math.max(0,Math.min(N-1,Math.round(px-.5))),j=Math.max(0,Math.min(N-1,Math.round(py-.5)));return D[j*N+i]}};
    if(key)FIELDS.set(key,F);return F};
  // iso-line of the field at distance v: a list of polylines {p:[[x,y]..], s:[cumulative length], L, closed}
  BP.iso=(s,v)=>{const F=s.D?s:BP.field(s);v=Math.round(v*4)/4;if(F.iso.has(v))return F.iso.get(v);const{N,D}=F,pts=new Map(),adj=new Map();
    const link=(a,b)=>{if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a)};
    for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=D[j*N+i]-v,b=D[j*N+i+1]-v,c=D[(j+1)*N+i+1]-v,d=D[(j+1)*N+i]-v;
      const A=a>0,B=b>0,C=c>0,Dd=d>0;if(A===B&&B===C&&C===Dd)continue;const e=[];
      const T=(j*N+i)*2,R=(j*N+i+1)*2+1,Bo=((j+1)*N+i)*2,Le=(j*N+i)*2+1;
      if(A!==B){e.push(T);pts.set(T,[i+.5+a/(a-b),j+.5])}if(B!==C){e.push(R);pts.set(R,[i+1.5,j+.5+b/(b-c)])}
      if(Dd!==C){e.push(Bo);pts.set(Bo,[i+.5+d/(d-c),j+1.5])}if(A!==Dd){e.push(Le);pts.set(Le,[i+.5,j+.5+a/(a-d)])}
      if(e.length===2)link(e[0],e[1]);else if(e.length===4){const ctr=(a+b+c+d)/4>0;if(ctr===A){link(T,R);link(Bo,Le)}else{link(T,Le);link(R,Bo)}}}
    const seen=new Set(),out=[];
    const walk=(k0)=>{const P=[k0];seen.add(k0);let cur=k0,closed=false;while(true){const nb=adj.get(cur).filter(q=>!seen.has(q));if(!nb.length){closed=adj.get(cur).includes(k0)&&P.length>2;break}cur=nb[0];seen.add(cur);P.push(cur)}
      let p=P.map(k=>pts.get(k));if(p.length<4)return;
      for(let it=0;it<2;it++)p=p.map((q,i)=>{const a=p[closed?(i-1+p.length)%p.length:Math.max(0,i-1)],b=p[closed?(i+1)%p.length:Math.min(p.length-1,i+1)];return[(a[0]+2*q[0]+b[0])/4,(a[1]+2*q[1]+b[1])/4]});
      if(closed)p.push(p[0]);const S=[0];for(let i=1;i<p.length;i++)S.push(S[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));out.push({p,s:S,L:S[S.length-1],closed})};
    for(const[k,n]of adj)if(n.length===1&&!seen.has(k))walk(k);for(const k of adj.keys())if(!seen.has(k))walk(k);
    F.iso.set(v,out);return out};
  // the stretch of a polyline between arc lengths s0..s1
  const span=(l,s0,s1)=>{const{p,s}=l,o=[];let i=0;while(i<s.length-1&&s[i+1]<s0)i++;
    const at=(t)=>{while(i<s.length-2&&s[i+1]<t)i++;const u=(t-s[i])/((s[i+1]-s[i])||1);return[p[i][0]+(p[i+1][0]-p[i][0])*u,p[i][1]+(p[i+1][1]-p[i][1])*u]};
    o.push(at(s0));for(let t=s0+1.5;t<s1;t+=1.5)o.push(at(t));o.push(at(s1));return o};
  // one push of the gouge along a curved path: enters thin, swells (at 42%), lifts out. pts: [[x,y]..]
  BP.cutAlong=(pts,w,ink='paper',jag=0)=>{const n=pts.length;if(n<2)return;const Lp=[],Rp=[];
    for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,u=i/(n-1),
      pr=Math.pow(u<.42?Math.sin(u/.42*Math.PI/2):Math.cos((u-.42)/.58*Math.PI/2),.75),ww=w*pr*(1+jag*(hash(i*7.3+pts[0][0])-.5));
      Lp.push([pts[i][0]-dy/l*ww,pts[i][1]+dx/l*ww]);Rp.push([pts[i][0]+dy/l*ww,pts[i][1]-dx/l*ww])}
    g.fillStyle=BP.ink(ink);g.beginPath();Lp.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));for(let i=n-1;i>=0;i--)g.lineTo(Rp[i][0],Rp[i][1]);g.fill()};
  // Echo cuts: rows of gouge cuts that follow the shape's outline at growing distances, the classic woodcut way of
  // carving the ground around a form (side 'out') or modelling inside a form along its strokes (side 'in').
  //  from: first distance; gap: between rows; count; width; len:[min,max]; gapLen:[min,max] between cuts in a row;
  //  fade: 0..1, how much rows thin out and break up with distance; amount: 0..1 carving progress (rows cut in
  //  outward, each cut pushes in over its own moment); clip: Path2D to keep cuts inside (e.g. the block).
  BP.echo=(shape,o={})=>{const F=BP.field(shape),side=o.side==='in'?-1:1,from=o.from??4,gap=o.gap??6,count=o.count??8,w0=o.width??1.3,
      L0=(o.len||[10,26])[0],L1=(o.len||[10,26])[1],G0=(o.gapLen||[2,7])[0],G1=(o.gapLen||[2,7])[1],fade=o.fade??.6,amt=o.amount??1,seed=o.seed||1,ink=o.ink||'paper';
    if(amt<=0)return;if(o.clip){g.save();g.clip(o.clip,'evenodd')}
    for(let r=0;r<count;r++){const d=side*(from+r*gap),lines=BP.iso(F,d),fr=count>1?r/(count-1):0;
      lines.forEach((l,li)=>{let s=hash(seed*13+r*7+li)*L1,ci=0;while(s<l.L-2){const h=hash(seed*31+r*101+li*17+ci),h2=hash(seed*5+r*53+li*11+ci*3);ci++;
        let len=Math.min(mix(L0,L1,h)*(1-fade*fr*.45),l.L-s);if(!l.closed&&s+len>l.L)len=l.L-s;
        const keep=h2>fade*fr*fr*.8,t0=(r/count)*.7+h*.3,pr=cl((amt-t0*.82)/.18);
        if(keep&&pr>0&&len>3){const e=s+len*pr,pts=span(l,s,Math.min(e,l.L));const ww=w0*(1-fade*fr*.5)*(.72+h2*.56);if(pts.length>1)BP.cutAlong(pts,ww,ink,.25)}
        s+=len+mix(G0,G1,hash(seed*3+r*17+ci))*(1+fade*fr*1.5)}})}
    if(o.clip)g.restore()};
  // Carve the outline: short cuts that follow every edge just inside it (a white keyline), holes and curves included.
  BP.edge=(shape,o={})=>BP.echo(shape,{side:'in',from:o.inset??4,count:1,width:o.width??1.1,len:o.len||[10,18],gapLen:o.gapLen||[1.5,3.5],fade:0,ink:o.ink,seed:o.seed,amount:o.amount});
  // A clear channel around the shape (the carver frees the form from the ground): width d
  BP.halo=(shape,d,ink='paper')=>{g.save();g.lineJoin='round';g.strokeStyle=BP.ink(ink);g.lineWidth=d*2;g.stroke(toPath(shape));g.restore()};
  // a hand-cut block: a slightly irregular rectangle [x0,y0,x1,y1] as a Path2D
  BP.block=(r,seed=3,j=1.2)=>{const[x0,y0,x1,y1]=r,p=new Path2D(),P=[];const side=(a,b,n,k)=>{for(let i=0;i<n;i++){const u=i/n;P.push([mix(a[0],b[0],u)+(hash(seed*9+k*31+i)-.5)*j,mix(a[1],b[1],u)+(hash(seed*7+k*17+i)-.5)*j])}};
    const c=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];for(let k=0;k<4;k++)side(c[k],c[(k+1)%4],8,k);P.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  // long axis of a ring (radians), for laying tone cuts along a bar
  BP.axis=(ring)=>{let mx=0,my=0;ring.forEach(p=>{mx+=p[0];my+=p[1]});mx/=ring.length;my/=ring.length;let a=0,b=0,c=0;ring.forEach(p=>{const x=p[0]-mx,y=p[1]-my;a+=x*x;b+=x*y;c+=y*y});return .5*Math.atan2(2*b,a-c)};
  // ---- A whole logo as a block print, any logo. st: {ink 0..1 (ground block inked, a wipe), carve 0..1}
  //  mode 'thick' : the mark is a block of its own ink; tone cuts carved inside each part along its long axis + edge keyline.
  //  mode 'thin'  : strokes too thin to carve: the mark prints solid, a ground block in a tint ink is carved around it
  //                 (clear channel, then echo cuts that follow every stroke, hole and part outward).
  //  mode 'reverse': a light mark on a coloured ground (white-line print): the ground ink is the block, the mark is
  //                 carved out of it to paper, echo cuts ring the mark inside the ground.
  BP.logo=(L,st={})=>{const m=cfg.mode||BlockPrint.mode(L),ink=cl(st.ink??1),cv=cl(st.carve??1),sd=cfg.seed||7,sw=L.strokeWidth||20,
      B=cfg.blockRect||[44,44,456,456],markInk=cfg.markInk||(m==='reverse'?'paper':'key'),ground=cfg.groundInk||'a';
    const wipe=(f)=>{if(ink<=0)return;if(ink>=1){f();return}const x=mix(B[0]-30,B[2]+30,ss(ink)),p=new Path2D();p.moveTo(-10,-10);
      for(let y=-10;y<=510;y+=20)p.lineTo(x+(hash(y*.37+sd)-.5)*10+(y-250)*.08,y);p.lineTo(-10,510);p.closePath();g.save();g.clip(p);f();g.restore()};
    if(m==='reverse'){BP.begin(ground);const blk=BP.block(B.map((v,i)=>mix(i<2?-8:508,v,ss(ink))),sd,1.4*ink);
      if(ink>0){g.save();BP.fill([[-9,-9],[509,-9],[509,509],[-9,509]],'paper');BP.fill(blk,ground);g.restore()}
      BP.echo(L,{from:Math.max(6,sw*.32),gap:cfg.gap??7.5,count:cfg.rows??6,width:1.3,len:[14,34],gapLen:[3,9],amount:cv,fade:.75,seed:sd,clip:blk});
      if(cv>0)BP.carve(blk,{angle:-.42,spacing:9,len:[6,16],tone:(x,y)=>{const d=BP.field(L).at(x,y);return 1-cv*.3*cl((d-(Math.max(6,sw*.32)+(cfg.rows??6)*(cfg.gap??7.5)))/50)},seed:sd+3});
      BP.fill(L,'paper');return m}
    BP.begin('paper');
    if(m==='thin'||cfg.ground){const blk=BP.block(B,sd,1.4);wipe(()=>{BP.fill(blk,ground);
        if(cv>0){BP.halo(L,mix(.5,Math.max(2.4,sw*.3),ss(cl(cv*3))));
          BP.echo(L,{from:Math.max(5.5,sw*.3+3),gap:cfg.gap??6,count:cfg.rows??10,width:1.2,amount:cv,fade:.7,seed:sd,clip:blk})}})}
    if(m==='thick'){BP.fill(L,markInk);if(cv>0){L.parts.forEach((P,i)=>{const a=BP.axis(P.outer),[cx,cy]=P.centroid,nx=-Math.sin(a),ny=Math.cos(a),hw=Math.max(10,sw*.6);
        const base=[.55,.75,.42,.65][i%4];
        BP.carve(P.path,{angle:a+.08,spacing:Math.max(4.6,sw*.1),len:[10,Math.max(26,sw*.7)],width:Math.max(2.6,sw*.055),seed:sd+i*5,
          tone:(x,y)=>{const across=cl(.5+((x-cx)*nx+(y-cy)*ny)/(hw*2));return 1-(1-cl(mix(base+.35,base-.2,across)))*cv}})});
      BP.edge(L,{inset:Math.max(3,sw*.06),width:1.2,len:[28,60],gapLen:[2,5],amount:cv})}}
    else BP.fill(L,markInk);
    return m};
  // smooth inked line with a keyline (cord, ribbon, thread)
  BP.line=(pts,w,ink)=>{g.lineCap='round';g.lineJoin='round';for(const[cc,ww]of[['key',w+2.6],[ink,w]]){g.strokeStyle=BP.ink(cc);g.lineWidth=ww;g.beginPath();g.moveTo(...pts[0]);
      for(let i=1;i<pts.length-1;i+=2)g.quadraticCurveTo(...pts[i],...pts[i+1]);if(pts.length===2)g.lineTo(...pts[1]);g.stroke()}};
  // a rod in 2D: body ink, one long highlight cut, short shading cuts on the dark side. a,b: [x,y]; r: radius.
  BP.rod=(a,b,r,id,o={})=>{const body=o.body||'a',hi=o.hi||'paper',back=!!o.back,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<1||r<.15)return;
    let nx=-dy/L,ny=dx/L;if(nx*-.5+ny*-.86<0){nx=-nx;ny=-ny}const at=(u,o2)=>[mix(a[0],b[0],u)+nx*r*o2,mix(a[1],b[1],u)+ny*r*o2];
    const poly=(g0,c)=>{g.fillStyle=BP.ink(c);g.beginPath();const N=7;for(let i=0;i<=N;i++){const u=i/N,w=1+g0/r+(hash(id*9+i)-.5)*.16,k=at(u,w);g[i?'lineTo':'moveTo'](k[0],k[1])}
      for(let i=N;i>=0;i--){const u=i/N,w=1+g0/r+(hash(id*9+i+40)-.5)*.16,k=at(u,-w);g.lineTo(k[0],k[1])}g.fill()};
    poly(1.7,'key');poly(0,body);
    const n=Math.max(2,Math.round(L/(back?3.6:6.2)));for(let i=0;i<n;i++){const h=hash(id*31+i),u=(i+.2+h*.6)/n,s=at(u,-1.12),d=(back?1.75:.95)+h*.5,e=at(u+(2.6+h*2)/L,-1.12+d);BP.cut(s[0],s[1],e[0],e[1],(.62+h*.35)*Math.min(1,r/3),'key')}
    if(!back){const k=hash(id+5)*.12,s1=at(.05+k,.42),e1=at(.56+k,.5),s2=at(.62+k,.45),e2=at(.93,.4);BP.cut(...s1,...e1,r*.34,hi);BP.cut(...s2,...e2,r*.26,hi)}};
  // fir bough along a polyline: dark spine, needles as single cuts in 'needle' ink, some cut away to paper on top
  // o.nw: needle cut width (the props pass the mark rule's width, see blockprint-props.js)
  BP.bough=(P,o={})=>{const len0=o.len??18,w0=o.width??2,id=o.id??1,needle=o.needle||'c',spine=o.spine||'a',n=P.length;
    const dirAt=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];return Math.atan2(b[1]-a[1],b[0]-a[0])};
    g.lineJoin='round';g.lineCap='round';g.strokeStyle=BP.ink('key');g.lineWidth=w0*2+4;g.beginPath();P.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke();
    for(let i=1;i<n;i++){const u=i/(n-1),a=dirAt(i);for(const sd of[-1,1]){const h=hash(id*97+i*2+sd),h2=hash(id*57+i*3+sd),l=len0*(.86+h*.3)*(1-.5*Math.pow(u,3)),an=a+sd*(.86-.42*u+h2*.16),
        x=P[i][0],y=P[i][1],ex=x+Math.cos(an)*l,ey=y+Math.sin(an)*l+1.5,top=Math.sin(an)<.05;BP.cut(x,y,ex,ey,(o.nw??1.75)+h*.5,top&&h2>.35?'paper':needle,sd*1.6)}}
    for(let i=1;i<n;i++){const u=i/(n-1);if(i%5===4)continue;BP.cut(P[i-1][0],P[i-1][1],P[i][0],P[i][1],w0*(1-u*.6),spine)}};
  // print the separations onto paper
  BP.press=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),Math.floor(t*(o.jitterFps??cfg.jitterFps))%4);gl.uniform1f(un('reg'),cfg.registration);gl.uniform1f(un('grainAmt'),cfg.grain);
    const fgc=cfg.flatGround;gl.uniform1f(un('fg'),fgc?1:0);gl.uniform3fv(un('FG'),hex(typeof fgc==='string'?fgc:cfg.paper));gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('K'),hex(cfg.inks.key));gl.uniform3fv(un('A'),hex(cfg.inks.a));gl.uniform3fv(un('B'),hex(cfg.inks.b));gl.uniform3fv(un('Cc'),hex(cfg.inks.c));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  BP.hash=hash;
  return BP};
// Inks, paper and mode for any logo from its own colours: BlockPrint(canvas, BlockPrint.forLogo(L,{paper,ground,...}))
const lum=h=>{const c=hex(h);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const mixHex=(a,b,k)=>{const A=hex(a),B=hex(b);return'#'+A.map((v,i)=>Math.round((v+(B[i]-v)*k)*255).toString(16).padStart(2,'0')).join('')};
window.BlockPrint.mode=(L)=>{const c=L.color||'#151416';if(L.background&&lum(c)>.6)return'reverse';return(L.strokeWidth||99)<36?'thin':'thick'};
window.BlockPrint.forLogo=(L,o={})=>{const mode=o.mode||window.BlockPrint.mode(L),c=L.color||'#151416',paper=o.paper||(mode==='reverse'?'#f2f0ea':'#f2eee6');
  const inks={};if(mode==='reverse'){inks.a=L.background}
  else if(lum(c)<.25){inks.key=c;inks.a=o.groundColor||mixHex('#ffffff',c,.26)}
  else{inks.key='#18171a';inks.b=c;inks.a=o.groundColor||mixHex('#ffffff',c,.2)}
  const markInk=mode==='reverse'?'paper':(lum(c)<.25?'key':'b');
  return Object.assign({paper,mode,markInk,groundInk:'a',ground:mode==='thin'},o,{inks:Object.assign(inks,o.inks||{})})};
})();
