// Cut paper kit: layered paper-cut (jianzhi, scherenschnitte, stacked card, Reiniger silhouettes) in code.
// Two parts, like the real craft:
//   1. MARKS — you cut: put pieces of paper on up to 4 stacked layers and cut windows out of them with a knife
//              (K.sheet, K.window, K.lace, K.motif, K.crescent, K.teeth, K.punch, K.score). Every edge is a knife
//              edge (short facets, tiny deflections, overcuts past corners). K.lace cuts a dense, freehand, organic
//              lace into ANY shape (any logo: curves, holes, several parts) from a distance field.
//   2. LIGHT — K.light(t,{k}) photographs the stack under one lamp: each sheet has a height map (its spacer height
//              plus curl: free tips, corners and thin lace lift), shadows are contact-hardening (crisp and dark where
//              paper is close, wider and softer with height, density varies), ambient occlusion halo, a bright lit
//              rim on cut walls facing the lamp and a dark rim on the far side, fibre fuzz on edges, tooth that
//              catches the raking light, tone mottle, sag, lamp pool, sensor grain. Or backlit (shadow theatre).
// Units: a 500×500 drawing space whatever the canvas size. Everything is a pure function of t and seeds.
//
// const K = CutPaper(canvas, {card:'#eee6d6', light:[-.7,-.75]});
// K.resize(px)                 canvas + layer size in pixels
// K.begin()                    clear all layers (only when the cut-out changes; layers are cached)
// K.layer(i)                   pick the layer the next marks go on (0 = lowest, 3 = top)
// K.sheet(shape, colour, o)    paper cut to shape: pts (knife edges), Path2D, or a Logo (o.rule 'evenodd' default
//                              for Logo/Path2D). o.exact keeps pts exact. o.grow=d dilates (+) or erodes (−) by d units.
// K.window(pts,{overcut})      cut a window out of the current layer, with overcut slits
// K.field(shape)               signed distance field of a shape (Logo, Path2D or pts): F.at(x,y) (+inside), F.grad
// K.lace(F,{...})              freehand lace windows packed into the shape → array of {pts,c}; cut with K.cut(list,n)
// K.motif(type,c,len,wid,θ,bend,seed)  one freehand window outline: leaf|drop|crescent|slit|dot
// K.crescent/lens/teeth/punch/score, K.poly helpers (as before)
// K.light(t,{k, h:[..], move:[..], fold:[..], cam:[x,y], curl, backlit})
//   k     0 = the flat clean digital original, 1 = full medium
//   h     height of each layer above the card in drawing units (0..~14)
//   move  per layer [dx,dy,angle,scale]; fold per layer 0..1; cam = camera drift (parallax: shifts ∝ height)
//   curl  how much free tips/corners/thin lace lift (default cfg.curl)
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const NL=4;

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;
uniform sampler2D L0,L1,L2,L3,SA,SB,SC,RL;uniform float k,backlit,s,curl,grainA,shK,rlK;uniform vec2 lt,cam;uniform vec3 card,glow;
uniform float H[4];uniform vec4 MV[4];uniform vec2 PV[4];uniform float FD[4];uniform float US[4];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.1+7.)*.27+v(p*4.3+3.)*.15+v(p*8.7+1.)*.08;}
float Hh(int i){if(i==0)return H[0];if(i==1)return H[1];if(i==2)return H[2];return H[3];}
float Fd(int i){if(i==0)return FD[0];if(i==1)return FD[1];if(i==2)return FD[2];return FD[3];}
float Us(int i){if(i==0)return US[0];if(i==1)return US[1];if(i==2)return US[2];return US[3];}
vec2 place(int i,vec2 q){vec4 m;vec2 pv;float fd;
 if(i==0){m=MV[0];pv=PV[0];fd=FD[0];}else if(i==1){m=MV[1];pv=PV[1];fd=FD[1];}else if(i==2){m=MV[2];pv=PV[2];fd=FD[2];}else{m=MV[3];pv=PV[3];fd=FD[3];}
 vec2 d=q-pv-m.xy-cam*Hh(i)*k;d.y/=max(fd,.002);float c=cos(-m.z),sn=sin(-m.z);d=mat2(c,sn,-sn,c)*d/m.w;return (d+pv)/500.;}
vec4 tex(int i,vec2 uv){if(i==0)return texture2D(L0,uv);if(i==1)return texture2D(L1,uv);if(i==2)return texture2D(L2,uv);return texture2D(L3,uv);}
float ch(vec4 c,int i){if(i==0)return c.r;if(i==1)return c.g;if(i==2)return c.b;return c.a;}
// a sheet is never perfectly flat or placed: low-frequency sag
vec2 warp(int i,vec2 q){float f=float(i)*13.1+3.;return vec2(fb(q*.011+f)-.5,fb(q*.011+f+21.)-.5)*1.3*k;}
float alphaAt(int i,vec2 q){return tex(i,place(i,q+warp(i,q))).a;}
// extra height from curl: where little paper surrounds a point (tips, corners, thin bridges of lace) it lifts;
// only some tips curl (noise), as with real hand-cut paper.
float lift(int j,vec2 q){float c=ch(texture2D(SC,place(j,q)),j);float m=fb(q*.017+float(j)*9.1);
 return curl*k*smoothstep(.85,.2,c)*(.15+1.3*m*m);}
// shadow on a surface at height hr from sheet j (if above): contact-hardening, density varies, plus ambient occlusion
float sf(int j,vec2 q,float hr){if(Us(j)<.5)return 1.;float base=Hh(j)-hr;if(base<=.05)return 1.;
 float dh=(base+lift(j,q+lt*base))*k;if(dh<=.02)return 1.;
 vec2 uv=place(j,q+lt*dh*1.45+warp(j,q));
 float a0=ch(texture2D(SA,uv),j),a1=ch(texture2D(SB,uv),j),a2=ch(texture2D(SC,uv),j);
 float b=dh*.42;float a=b<1.?mix(a0,a1,b):mix(a1,a2,clamp((b-1.)/2.2,0.,1.));
 float dens=min(.95,mix(.72,.40,clamp(dh/13.,0.,1.))*(.82+.36*fb(q*.045+float(j)*3.))*shK);
 float ao=ch(texture2D(SC,place(j,q)),j)*.2*clamp(dh/2.,0.,1.);
 return (1.-a*dens)*(1.-ao);}
float shade(vec2 q,float hr){return sf(0,q,hr)*sf(1,q,hr)*sf(2,q,hr)*sf(3,q,hr);}
// paper tooth lit by a raking lamp: bump gradient dotted with the light
float tooth(vec2 q,float f,float amt){float e=.5;vec2 g=vec2(fb((q+vec2(e,0))*vec2(1.3,.5)+f)-fb((q-vec2(e,0))*vec2(1.3,.5)+f),fb((q+vec2(0,e))*vec2(1.3,.5)+f)-fb((q-vec2(0,e))*vec2(1.3,.5)+f));
 vec2 g2=vec2(v((q+vec2(e,0))*2.2+f)-v((q-vec2(e,0))*2.2+f),v((q+vec2(0,e))*2.2+f)-v((q-vec2(0,e))*2.2+f));
 return 1.+dot(g+g2*.25,lt)*amt*k;}
vec3 sheetOver(int i,vec2 q,vec3 col){if(Us(i)<.5)return col;vec2 qw=q+warp(i,q);vec2 uv=place(i,qw);vec4 c=tex(i,uv);
  if(c.a<.002)return col;float fi=float(i)*17.3;
  // fibre fuzz: the cut edge is ragged at the fibre scale
  float ed=(fb(q*2.3+fi)-.5)*.34+(v(q*7.5+fi)-.5)*.3;
  float a=mix(c.a,smoothstep(.34,.66,c.a+ed*step(.01,c.a)*step(c.a,.99)),k);
  if(a<.003)return col;
  float fib=fb(q*.32+fi)*.5+fb(q*1.5+fi+3.)*.3+fb(mat2(.8,.6,-.6,.8)*q*vec2(2.6,.7)+fi)*.2,tone=fb(q*.022+fi)-.5,grain=h(q*3.1+fi)-.5;
  vec3 pc=c.rgb*(1.-(fib-.5)*.11-tone*.12-grain*.03)+((fib-.5)*.025+tone*.02)*(1.-c.rgb);
  pc*=tooth(q,fi,.32);
  // relief: folded facets, scores and same-sheet overlap shade painted with K.tone/K.ridge/K.crease (neutral .5)
  float rv=(ch(texture2D(RL,uv),i)-.5)*2.;pc=pc*(1.+rv*rlK*k)+max(rv,0.)*rlK*.12*k*(1.-pc);
  // sag and curl tilt the sheet towards / away from the lamp
  float wf=float(i)*13.1+3.;
  vec2 wg=vec2(fb((q+vec2(4,0))*.011+wf)-fb((q-vec2(4,0))*.011+wf),fb((q+vec2(0,4))*.011+wf)-fb((q-vec2(0,4))*.011+wf));
  float lx=lift(i,q+vec2(2.5,0))-lift(i,q-vec2(2.5,0)),ly=lift(i,q+vec2(0,2.5))-lift(i,q-vec2(0,2.5));
  float tilt=dot(wg,-lt)*.9*k-dot(vec2(lx,ly),lt)*.11;
  pc=pc*(1.+tilt)+tilt*.06;
  // the cut wall: paper has thickness. Wall facing the lamp: a thin bright rim (the paper's lighter core);
  // far wall: a dark rim. Rim width wobbles with the fibres.
  float tk=.42+.22*v(q*2.7+fi),lw=a*(1.-alphaAt(i,q+lt*tk)),dw=a*(1.-alphaAt(i,q-lt*tk*1.25));
  float lum=dot(c.rgb,vec3(.3,.59,.11));vec3 core=mix(vec3(.96,.94,.9),c.rgb*1.25+.1,.25+.5*lum);
  pc=mix(pc,core,clamp(lw,0.,1.)*.85*k);pc*=1.-clamp(dw,0.,1.)*.5*k;
  pc*=shade(q,Hh(i)+lift(i,q));pc*=.5+.5*Fd(i);
  return mix(col,mix(c.rgb,pc,k),a);}
void main(){vec2 q=u*500.;
 float cf=fb(q*vec2(.9,.22)+5.)*.6+fb(q*vec2(.2,1.)+9.)*.4;
 float pool=1.-.3*smoothstep(.0,1.,length(u-vec2(.5)-lt*.42)/1.1);
 if(backlit>.5){
  vec3 tr=mix(vec3(1),glow*(1.-(cf-.5)*.08)*(1.-pow(length(q/500.-.5)*1.25,2.)*.35),k);
  for(int i=0;i<4;i++){vec2 uv=place(i,q+warp(i,q));vec4 c=tex(i,uv);if(c.a<.002)continue;
   float form=fb(q*.09+float(i)*7.)*.7+fb(q*.6+float(i))*.3;vec3 through=c.rgb*mix(.42,.72,form)*mix(glow,vec3(1),.5);
   tr=mix(tr,mix(c.rgb,tr*through*1.6,k),c.a);}
  tr+=(h(gl_FragCoord.xy*.731+fract(s))-.5)*grainA*k;
  gl_FragColor=vec4(tr,1);return;}
 vec3 cc=card*(1.-(cf-.5)*.06-(fb(q*.03+40.)-.5)*.07-(h(q*2.3)-.5)*.02)*tooth(q,77.,.16);
 vec3 col=mix(vec3(1),cc,k);
 col*=shade(q,0.);
 col=sheetOver(0,q,col);col=sheetOver(1,q,col);col=sheetOver(2,q,col);col=sheetOver(3,q,col);
 // photograph: lamp pool falloff, slight warm cast, sensor grain
 col*=mix(1.,pool,k);col*=mix(vec3(1),vec3(1.015,1.,.975),k);
 col+=(h(gl_FragCoord.xy*.731+fract(s))-.5)*grainA*k;
 gl_FragColor=vec4(col,1);}`;

// ---- exact Euclidean distance transform (Felzenszwalb) on a 500×500 mask
const dt1=(f,n,d,v,z)=>{let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;
  for(let q=1;q<n;q++){let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);while(s<=z[k]){k--;s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k])}k++;v[k]=q;z[k]=s;z[k+1]=1e20}
  k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])*(q-v[k])+f[v[k]]}};
const edt=(g,N)=>{const f=new Float64Array(N),d=new Float64Array(N),v=new Int32Array(N),z=new Float64Array(N+1);
  for(let x=0;x<N;x++){for(let y=0;y<N;y++)f[y]=g[y*N+x];dt1(f,N,d,v,z);for(let y=0;y<N;y++)g[y*N+x]=d[y]}
  for(let y=0;y<N;y++){for(let x=0;x<N;x++)f[x]=g[y*N+x];dt1(f,N,d,v,z);for(let x=0;x<N;x++)g[y*N+x]=d[x]}return g};
const pip=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};

window.CutPaper=function(canvas,opts={}){
  const U=500, gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false,premultipliedAlpha:false});
  const cfg=Object.assign({shadow:1,relief:.42,card:'#ece4d4',glow:'#ffd68a',light:[-.74,-.67],soft:[.5,2.3,6.5],curl:2.2,grain:.022,backlit:false},opts);
  const Ls=[...Array(NL)].map(()=>{const c=document.createElement('canvas'),r=document.createElement('canvas');return{c,g:c.getContext('2d'),r,rg:r.getContext('2d',{willReadFrequently:true}),dirty:true,used:false}});
  const rpack=document.createElement('canvas'),rpg=rpack.getContext('2d');
  const pack=document.createElement('canvas'),tmp=document.createElement('canvas'),tg=tmp.getContext('2d',{willReadFrequently:true});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const un=n=>gl.getUniformLocation(pg,n);
  const TN=['L0','L1','L2','L3','SA','SB','SC','RL'];
  const texs=TN.map((nm,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.uniform1i(un(nm),i);return t});
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  let cur=0;const K={U,cfg,hash,layers:Ls};
  const g=()=>Ls[cur].g;
  K.resize=n=>{canvas.width=canvas.height=n;const m=Math.min(n,1400);for(const L of Ls){L.c.width=L.c.height=L.r.width=L.r.height=m;L.dirty=true}rpack.width=rpack.height=m;
    const b=Math.max(256,Math.round(m/2));for(const c of[pack,tmp])c.width=c.height=b;K.begin()};
  K.begin=()=>{for(const L of Ls){const q=L.c.width/U;L.g.setTransform(1,0,0,1,0,0);L.g.clearRect(0,0,L.c.width,L.c.height);L.g.setTransform(q,0,0,q,0,0);L.rg.setTransform(1,0,0,1,0,0);L.rg.fillStyle='rgb(128,128,128)';L.rg.fillRect(0,0,L.r.width,L.r.height);L.rg.setTransform(q,0,0,q,0,0);L.dirty=true;L.used=false}cur=0};
  K.layer=i=>{cur=i;Ls[i].dirty=true;return K};
  // ---- knife geometry: a hand-cut line is short straight facets with tiny deflections, never a perfect vector
  K.knife=(pts,o={})=>{const seed=o.seed??pts.length*7.3+pts[0][0],step=o.step??9,dev=o.dev??.32,out=[],n=pts.length;
    for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(L/step)),nx=-(b[1]-a[1])/(L||1),ny=(b[0]-a[0])/(L||1);
      for(let j=0;j<m;j++){const u=j/m,d=j?(hash(seed+i*31+j*7)-.5)*2*dev:0;out.push([mix(a[0],b[0],u)+nx*d,mix(a[1],b[1],u)+ny*d])}}
    return out};
  const isLogo=s=>s&&s.path instanceof Path2D&&s.parts;
  const toPath=(s,o)=>{if(isLogo(s))return s.path;if(s instanceof Path2D)return s;const p=new Path2D(),k=o&&o.exact?s:K.knife(s,o||{});k.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  K.path=toPath;
  // a piece of paper. Logo / Path2D shapes fill evenodd (holes stay holes). grow>0 dilates (a mat / backing sheet
  // around a thin logo), grow<0 erodes (an under-sheet hidden just inside the top sheet's edge).
  K.sheet=(s,colour,o={})=>{const c=g(),p=toPath(s,o),rule=o.rule||((isLogo(s)||s instanceof Path2D)?'evenodd':'nonzero');c.save();c.globalCompositeOperation='source-over';c.fillStyle=colour;c.fill(p,rule);
    if(o.grow>0){c.strokeStyle=colour;c.lineJoin='round';c.lineWidth=o.grow*2;c.stroke(p)}
    if(o.grow<0){c.globalCompositeOperation='destination-out';c.strokeStyle='#000';c.lineJoin='round';c.lineWidth=-o.grow*2;c.stroke(p)}
    c.restore();Ls[cur].dirty=true;Ls[cur].used=true};
  const overcut=(pts,o)=>{const c=g(),n=pts.length,seed=o.seed??pts[0][1]*3.1;c.strokeStyle='#000';c.lineCap='butt';c.lineWidth=o.slit??.42;
    for(let i=0;i<n;i++){const a=pts[(i+n-1)%n],b=pts[i],z=pts[(i+1)%n],d1=[b[0]-a[0],b[1]-a[1]],d2=[z[0]-b[0],z[1]-b[1]],l1=Math.hypot(...d1),l2=Math.hypot(...d2);
      const cv=(d1[0]*d2[0]+d1[1]*d2[1])/(l1*l2||1),turn=Math.acos(Math.max(-1,Math.min(1,cv)));
      if(turn<.6||l1<1.2||hash(seed+i*5.7)>(o.overcut??.55))continue;const len=1.+hash(seed+i*9.1)*2.2,which=hash(seed+i*3.3)<.5;
      const d=which?[d1[0]/l1,d1[1]/l1]:[-d2[0]/l2,-d2[1]/l2];c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+d[0]*len,b[1]+d[1]*len);c.stroke()}};
  K.window=(pts,o={})=>{const c=g();c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#000';const k=pts instanceof Path2D?null:K.knife(pts,o);
    c.fill(k?toPath(k,{exact:1}):pts);if(k&&o.overcut!==0)overcut(pts,o);c.restore();Ls[cur].dirty=true};
  K.punch=(x,y,r)=>{const c=g();c.save();c.globalCompositeOperation='destination-out';c.beginPath();
    for(let i=0;i<14;i++){const a=i/14*6.283,rr=r*(1+(hash(x*3.1+y+i)-.5)*.12);i?c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):c.moveTo(x+rr,y)}c.closePath();c.fill();c.restore();Ls[cur].dirty=true};
  const bulge=(p,q,b,n=10)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L,o=[];
    for(let i=0;i<=n;i++){const u=i/n,s=4*u*(1-u);o.push([mix(p[0],q[0],u)+nx*b*s,mix(p[1],q[1],u)+ny*b*s])}return o};
  K.crescent=(p,q,b1,b2,o={})=>{const A=bulge(p,q,b1,o.n||10),B=bulge(p,q,b2,o.n||10).reverse().slice(1,-1);K.window([...A,...B],Object.assign({step:4,dev:.18,overcut:.7},o))};
  K.lens=(p,q,b,o={})=>K.crescent(p,q,b,-b,o);
  K.teeth=(p,q,o={})=>{const n=o.n??12,dep=o.depth??8,side=o.side??1,L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L*side,ny=(q[0]-p[0])/L*side,gap=o.gap??.22;
    for(let i=0;i<n;i++){const u0=(i+gap/2)/n,u1=(i+1-gap/2)/n,uc=(i+.5)/n,j=1+(hash((o.seed||3)+i)-.5)*.14,a=[mix(p[0],q[0],u0),mix(p[1],q[1],u0)],b=[mix(p[0],q[0],u1),mix(p[1],q[1],u1)],
      c=[mix(p[0],q[0],uc)+nx*dep*j,mix(p[1],q[1],uc)+ny*dep*j];K.window([a,b,c],{step:20,dev:.15,overcut:.8,seed:(o.seed||3)*11+i})}};
  K.score=(p,q,o={})=>{const c=g(),L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L;c.save();c.globalCompositeOperation='source-atop';c.lineWidth=.55;
    const n=Math.max(2,Math.round(L/6)),st=o.strength??1,sd=o.seed??p[0]*.37+q[1];
    for(let j=0;j<n;j++){const u0=j/n,u1=(j+1)/n,f=st*(.35+.65*hash(sd+j*1.7))*Math.sin(Math.PI*(j+.5)/n)**.5;
      for(const[s,col,al]of[[.4,'255,255,255',.16],[-.4,'0,0,0',.2]]){c.strokeStyle=`rgba(${col},${(al*f).toFixed(3)})`;c.beginPath();c.moveTo(mix(p[0],q[0],u0)+nx*s,mix(p[1],q[1],u0)+ny*s);c.lineTo(mix(p[0],q[0],u1)+nx*s,mix(p[1],q[1],u1)+ny*s);c.stroke()}}c.restore();Ls[cur].dirty=true};
  // ---- relief: the paper's own folds. Painted per sheet into a hidden relief map (neutral grey), used only by
  // K.light (so k=0 stays the flat original and silhouettes are untouched). v in -1..1: +1 = a facet turned to the
  // lamp, -1 = turned away. Real folded paper is flat facets, so tones are flat per facet, never airbrushed.
  const LT=()=>{const l=cfg.light,n=Math.hypot(...l);return[l[0]/n,l[1]/n]};
  const rg=()=>Ls[cur].rg, grey=v=>{const c=Math.round(128+Math.max(-1,Math.min(1,v))*120);return`rgb(${c},${c},${c})`};
  K.lamp=LT;
  K.ctx=()=>Ls[cur];   // {g, rg} of the current sheet (props use it to nudge a newly laid piece)
  // tone of a flat facet tilted towards direction (nx,ny) by `tilt` (0 = lying flat, 1 = steep)
  K.lit=(nx,ny,tilt=.7)=>{const l=LT(),n=Math.hypot(nx,ny)||1;return(nx*l[0]+ny*l[1])/n*tilt};
  K.tone=(shape,v,o={})=>{const c=rg();c.save();c.fillStyle=grey(v);const p=shape instanceof Path2D?shape:toPath(shape,{exact:1});
    if(o.clip){c.clip(o.clip instanceof Path2D?o.clip:toPath(o.clip,{exact:1}),o.clipRule||'nonzero')}c.fill(p,o.rule||'nonzero');c.restore();Ls[cur].dirty=true};
  // a polygon folded along the line a→b (mountain: both halves fall away from the crease; valley: inverse)
  K.foldPoly=(pts,a,b,o={})=>{const tilt=o.tilt??.6,sg=o.valley?-1:1,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,R=2000;
    const P=pts instanceof Path2D?pts:toPath(pts,{exact:1});
    for(const s of[1,-1]){const half=[[a[0]-dx/L*R,a[1]-dy/L*R],[b[0]+dx/L*R,b[1]+dy/L*R],[b[0]+dx/L*R+nx*s*R,b[1]+dy/L*R+ny*s*R],[a[0]-dx/L*R+nx*s*R,a[1]-dy/L*R+ny*s*R]];
      K.tone(half,K.lit(nx*s*sg,ny*s*sg,tilt)+(o.bias||0),{clip:P})}
    if(o.crease!==0)K.crease(a,b,{strength:o.crease??.8,valley:o.valley})};
  // a crease line (score + fold): one lit lip and one shaded lip, which side depends on the lamp
  K.crease=(p,q,o={})=>{const c=rg(),L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L,st=o.strength??1,w=o.width??.5,l=LT();
    const sd=(nx*l[0]+ny*l[1])>=0?1:-1,sg=o.valley?-1:1,n=Math.max(1,Math.round(L/5)),seed=o.seed??p[0]*.71+q[1]*.3;c.save();c.lineWidth=w;c.lineCap='round';
    for(let j=0;j<n;j++){const u0=j/n,u1=(j+1)/n,f=st*(.55+.45*hash(seed+j*1.3));
      for(const[s,v]of[[sd*w*.5,.9*f*sg],[-sd*w*.5,-.9*f*sg]]){c.strokeStyle=grey(v);c.beginPath();c.moveTo(mix(p[0],q[0],u0)+nx*s,mix(p[1],q[1],u0)+ny*s);c.lineTo(mix(p[0],q[0],u1)+nx*s,mix(p[1],q[1],u1)+ny*s);c.stroke()}}
    c.restore();Ls[cur].dirty=true};
  // a pleat: a gathered fold that dies out from p (width w) to nothing at q: two thin facets, one to the lamp, one away
  K.pleat=(p,q,o={})=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L,w=(o.width??5)/2,t=o.tilt??.8,sg=o.valley?-1:1;
    K.tone([p,[p[0]+nx*w,p[1]+ny*w],q],K.lit(nx*sg,ny*sg,t));K.tone([p,[p[0]-nx*w,p[1]-ny*w],q],K.lit(-nx*sg,-ny*sg,t))};
  // fold ANY shape along its medial line (a distance field from K.field): each side of the ridge tilts towards its
  // own nearest edge, so strokes become centre-scored folded strips and round parts become shallow cones.
  // o.width limits the folded band to within `width` of the edge; o.valley flips it; o.tilt sets steepness.
  K.ridge=(F,o={})=>{const c=rg(),W=c.canvas.width,q=W/U,b=F.box,tilt=o.tilt??.55,sg=o.valley?-1:1,l=LT(),wd=o.width??1e9;
    const x0=Math.max(0,Math.floor((b[0]-2)*q)),y0=Math.max(0,Math.floor((b[1]-2)*q)),x1=Math.min(W,Math.ceil((b[2]+3)*q)),y1=Math.min(W,Math.ceil((b[3]+3)*q));
    const im=c.getImageData(x0,y0,x1-x0,y1-y0),d=im.data,iw=x1-x0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const X=(x+.5)/q,Y=(y+.5)/q,dd=F.at(X,Y);if(dd<=-.5||dd>wd)continue;
      const e=.7,gx=F.at(X+e,Y)-F.at(X-e,Y),gy=F.at(X,Y+e)-F.at(X,Y-e),gl=Math.hypot(gx,gy);if(gl<.15)continue;
      const v=-(gx*l[0]+gy*l[1])/gl*tilt*sg+(o.bias||0),cv=Math.round(128+Math.max(-1,Math.min(1,v))*120),i=((y-y0)*iw+(x-x0))*4;d[i]=d[i+1]=d[i+2]=cv}
    c.putImageData(im,x0,y0);Ls[cur].dirty=true};
  // shade a piece throws on paper of the SAME sheet laid before it (pieces glued flat on one another)
  K.overShade=(shape,o={})=>{const c=rg(),l=LT(),off=o.offset??1.6,bl=o.blur??1.4,q=c.canvas.width/U;c.save();c.filter=`blur(${(bl*q).toFixed(1)}px)`;
    c.translate(-l[0]*off,-l[1]*off);c.fillStyle=grey(-(o.strength??.75));c.fill(shape instanceof Path2D?shape:toPath(shape,{exact:1}),o.rule||'nonzero');c.restore();Ls[cur].dirty=true};
  const packRelief=()=>{const w=rpack.width;const out=rpg.createImageData(w,w),d=out.data,ch=Ls.map(L=>L.rg.getImageData(0,0,w,w).data);
    for(let p=0;p<d.length;p+=4){d[p]=ch[0][p];d[p+1]=ch[1][p];d[p+2]=ch[2][p];d[p+3]=ch[3][p]}return out};
  K.poly={
    ngon:(cx,cy,r,n,rot=-Math.PI/2)=>[...Array(n)].map((_,i)=>[cx+Math.cos(rot+i*2*Math.PI/n)*r,cy+Math.sin(rot+i*2*Math.PI/n)*r]),
    circle:(cx,cy,r,n=48)=>K.poly.ngon(cx,cy,r,n,0),
    inset:(pts,d)=>{const n=pts.length,lines=pts.map((a,i)=>{const b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L;
        const cx=pts.reduce((s,p)=>s+p[0],0)/n,cy=pts.reduce((s,p)=>s+p[1],0)/n;if((cx-a[0])*nx+(cy-a[1])*ny<0){nx=-nx;ny=-ny}return[[a[0]+nx*d,a[1]+ny*d],[b[0]-a[0],b[1]-a[1]]]});
      return lines.map((l,i)=>{const m=lines[(i+n-1)%n],[p,r]=m,[q,s]=l,den=r[0]*s[1]-r[1]*s[0],t=((q[0]-p[0])*s[1]-(q[1]-p[1])*s[0])/den;return[p[0]+r[0]*t,p[1]+r[1]*t]})},
    lerp:(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u)]};

  // ---- distance field of any shape (Logo, Path2D evenodd, or pts): +inside, −outside, in drawing units
  K.field=(shape)=>{const N=U,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';
    x.fill(toPath(shape,{exact:1}),(isLogo(shape)||shape instanceof Path2D)?'evenodd':'nonzero');
    const im=x.getImageData(0,0,N,N).data,A=new Float64Array(N*N),B=new Float64Array(N*N);
    for(let i=0;i<N*N;i++){const ins=im[i*4+3]>127;A[i]=ins?1e20:0;B[i]=ins?0:1e20}edt(A,N);edt(B,N);
    const sd=new Float32Array(N*N);let mx=0;for(let i=0;i<N*N;i++){sd[i]=A[i]>0?Math.sqrt(A[i])-.5:-(Math.sqrt(B[i])-.5);if(sd[i]>mx)mx=sd[i]}
    const at=(X,Y)=>{X-=.5;Y-=.5;const x0=Math.max(0,Math.min(N-2,Math.floor(X))),y0=Math.max(0,Math.min(N-2,Math.floor(Y))),fx=cl(X-x0),fy=cl(Y-y0),i=y0*N+x0;
      return mix(mix(sd[i],sd[i+1],fx),mix(sd[i+N],sd[i+N+1],fx),fy)};
    const grad=(X,Y)=>{const gx=at(X+1,Y)-at(X-1,Y),gy=at(X,Y+1)-at(X,Y-1),l=Math.hypot(gx,gy)||1;return[gx/l,gy/l]};
    let bx=[N,N,0,0];for(let y=0;y<N;y++)for(let X=0;X<N;X++)if(sd[y*N+X]>0){bx[0]=Math.min(bx[0],X);bx[1]=Math.min(bx[1],y);bx[2]=Math.max(bx[2],X);bx[3]=Math.max(bx[3],y)}
    return{at,grad,max:mx,box:bx,shape}};

  // ---- one freehand window outline. Drawn the way a hand cuts: an axis that bends, a profile, and a wobble
  // that is never the same twice. leaf (pointed both ends), drop (round one end, point the other),
  // crescent (moon-tooth, both horns pointed), slit (thin grain), dot (wobbly punched round).
  K.motif=(type,c,len,wid,th,bend=0,sd=1)=>{const ca=Math.cos(th),sa=Math.sin(th),nx=-sa,ny=ca,out=[];
    if(type==='dot'){const n=12;for(let i=0;i<n;i++){const a=i/n*6.283,r=wid/2*(1+(hash(sd+i*2.3)-.5)*.22);out.push([c[0]+Math.cos(a)*r*1.08,c[1]+Math.sin(a)*r*.94])}
      return out.map(p=>[c[0]+(p[0]-c[0])*ca-(p[1]-c[1])*sa,c[1]+(p[0]-c[0])*sa+(p[1]-c[1])*ca])}
    const n=type==='slit'?8:14,asym=(hash(sd+.7)-.5)*.5;
    const prof=s=>type==='leaf'?Math.pow(Math.sin(Math.PI*s),.8)*(1+asym*(s-.5)*1.6)*.5:
      type==='drop'?Math.pow(s,.55)*(1-s)*1.45:type==='slit'?Math.pow(Math.sin(Math.PI*s),.7)*.5:0;
    const ax=s=>{const b=bend*len*(4*s*(1-s)),x=(s-.5)*len;return[c[0]+x*ca+b*nx,c[1]+x*sa+b*ny]};
    const wob=(i,side)=>(hash(sd+i*3.7+side*51)-.5)*.14*wid+(hash(sd+side*9.1)-.5)*.0;
    if(type==='crescent'){for(let i=0;i<=n;i++){const s=i/n,p=ax(s),o=wid*4*s*(1-s)+ (i&&i<n?wob(i,0):0);out.push([p[0]+nx*o,p[1]+ny*o])}
      for(let i=n-1;i>0;i--){const s=i/n,p=ax(s),o=wid*.38*4*s*(1-s)*(1+asym*.6)+wob(i,1)*.6;out.push([p[0]+nx*o,p[1]+ny*o])}return out}
    for(let i=0;i<=n;i++){const s=i/n,p=ax(s),o=wid*prof(s)+(i&&i<n?wob(i,0):0);out.push([p[0]+nx*o,p[1]+ny*o])}
    for(let i=n-1;i>0;i--){const s=i/n,p=ax(s),o=-wid*prof(s)+wob(i,1);out.push([p[0]+nx*o,p[1]+ny*o])}return out};

  // ---- freehand lace packed into a shape (any logo). Dart-throwing from large to small windows, each one a
  // freehand motif oriented by the flow of the outline (contour tangent + a slow swirl), never closer than
  // `bridge` to another cut and never inside the solid `frame` band along every edge (holes included), so the
  // paper stays one connected piece and the silhouette stays exact. Optional sawtooth/moon-tooth row along the
  // frame, optional fold symmetry (mirror: x of the fold axis; as cut through folded paper, halves are identical).
  K.lace=(F,o={})=>{const seed=o.seed??1,frame=o.frame??7,br=o.bridge??2.4,mir=o.mirror,S=o.size??1,tries=o.tries??700;
    let st=(Math.floor(seed*2654435761)^0x9e3779b9)>>>0;const R=()=>{st=(st+0x6D2B79F5)>>>0;let z=st;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return((z^z>>>14)>>>0)/4294967296};
    const cs=4,G=new Map(),key=(x,y)=>x*4096+y,wins=[];
    const addPts=pts=>{for(const p of pts){const k=key(Math.floor(p[0]/cs),Math.floor(p[1]/cs));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(p)}};
    const near=(p,r)=>{const x0=Math.floor((p[0]-r)/cs),x1=Math.floor((p[0]+r)/cs),y0=Math.floor((p[1]-r)/cs),y1=Math.floor((p[1]+r)/cs);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const a=G.get(key(x,y));if(a)for(const q of a)if((q[0]-p[0])**2+(q[1]-p[1])**2<r*r)return true}return false};
    const dens=pts=>{const out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],m=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5);for(let j=0;j<m;j++)out.push([mix(a[0],b[0],j/m),mix(a[1],b[1],j/m)])}return out};
    const cen=pts=>[pts.reduce((s,p)=>s+p[0],0)/pts.length,pts.reduce((s,p)=>s+p[1],0)/pts.length];
    const fits=(pts,axis)=>{const d=dens(pts),c=cen(pts);if(F.at(c[0],c[1])<frame)return false;
      for(const p of d){if(F.at(p[0],p[1])<frame)return false;if(mir!=null&&!axis&&p[0]>mir-br/2)return false;if(near(p,br))return false}
      for(const w of wins)if(Math.abs(w.c[0]-c[0])<w.r+30&&Math.abs(w.c[1]-c[1])<w.r+30&&(pip(c[0],c[1],w.pts)||pip(w.c[0],w.c[1],pts)))return false;return d};
    const add=(pts,axis,tag)=>{const d=fits(pts,axis);if(!d)return false;const c=cen(pts),r=Math.max(...pts.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])));
      wins.push({pts,c,r,tag});addPts(d);
      if(mir!=null&&!axis){const m=pts.map(p=>[2*mir-p[0],p[1]]).reverse(),md=d.map(p=>[2*mir-p[0],p[1]]);wins.push({pts:m,c:[2*mir-c[0],c[1]],r,tag,mirror:1});addPts(md)}return true};
    const flow=(x,y)=>Math.sin(x*.021+seed*1.3)*Math.cos(y*.019-seed)*.9+Math.sin((x+y)*.011+seed*2.1)*.5;
    // 1. border row along every edge (outer rings and holes): teeth / moon-teeth pointing inward
    if(o.border!==false&&F.max>frame+5){const rings=o.rings||[],dep=Math.min(o.borderDepth??8*S,(F.max-frame)*.9),sp=o.borderStep??dep*.95;
      for(const ring of rings){let Lr=0;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];Lr+=Math.hypot(b[0]-a[0],b[1]-a[1])}
        const n=Math.floor(Lr/sp),cum=[0];for(let i=1;i<=ring.length;i++){const a=ring[i-1],b=ring[i%ring.length];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
        let j=0;for(let k=0;k<n;k++){const s=(k+.5)/n*Lr;while(cum[j+1]<s)j++;const a=ring[j],b=ring[(j+1)%ring.length],uu=(s-cum[j])/((cum[j+1]-cum[j])||1),p=[mix(a[0],b[0],uu),mix(a[1],b[1],uu)];
          const gx=F.grad(p[0],p[1]),dd=frame+dep*.5+.7+(R()-.5)*.8,cc=[p[0]+gx[0]*(dd-F.at(p[0],p[1])),p[1]+gx[1]*(dd-F.at(p[0],p[1]))],ln=dep*(.9+R()*.2);
          const style=o.borderStyle||'teeth';
          if(style==='teeth')add(K.motif('drop',cc,ln,Math.min(sp-br,ln*.95)*(.92+R()*.16),Math.atan2(gx[1],gx[0])+Math.PI,0,seed*31+k*7.7),false,'border');
          else add(K.motif('crescent',[cc[0]-gx[0]*dep*.25,cc[1]-gx[1]*dep*.25],Math.min(sp*1.6,sp-br+dep),dep*.55,Math.atan2(gx[1],gx[0])+Math.PI/2*( -1),0,seed*31+k*7.7),false,'border')}}}
    // 2. bands: like real jianzhi, rows of one motif follow the outline inward (moon-teeth, grains, petals, drops),
    //    each row hand-spaced (dart-thrown onto the iso-line, so spacing and size drift), then a free centre.
    const proj=(x,y,dc)=>{for(let i=0;i<3;i++){const g=F.grad(x,y),e=dc-F.at(x,y);x+=g[0]*e;y+=g[1]*e}return[x,y]};
    const [bx0,by0,bx1,by1]=F.box,xmax=mir!=null?Math.min(bx1,mir):bx1;
    let cur=frame+(o.border!==false&&F.max>frame+5?Math.min(o.borderDepth??8*S,(F.max-frame)*.9)*1.1+1+br*1.25:0);
    const bandSet=o.bands||[['crescent',22,.55,'tan'],['leaf',28,.46,'rad'],['crescent',19,.55,'tan'],['drop',18,.6,'rad'],['leaf',22,.46,'rad'],['slit',18,.22,'tan']];
    const bandTries=o.bandTries??30;let bi=0;
    const centre=o.centre??0;
    while(bi<bandSet.length){const[ty,L0,rt,dir]=bandSet[bi],len=L0*S,wid=len*rt,w=(dir==='tan'?wid:len)*1.12+.5;
      if(cur+w+br>F.max-centre-1.5)break;const dc=cur+w/2,dp=ty==='crescent'?cur+.4:dc;
      // walk the iso-line from several seeds (several parts / holes give several loops), placing one motif per step
      const mk=(x,y,j,t)=>{const gr=F.grad(x,y),nrm=Math.atan2(gr[1],gr[0]);let th=dir==='tan'?nrm+Math.PI/2:nrm;th+=(R()-.5)*.12;
        if(ty==='crescent')th=nrm-Math.PI/2;return K.motif(ty,[x,y],len*j,wid*j,th,dir==='tan'?(R()-.5)*.08:(R()-.5)*.1,seed*700+bi*131+t*.71)};
      const pitch=(dir==='tan'?len:wid)*1.1+br*1.3;
      for(let sd=0;sd<bandTries;sd++){let x=mix(bx0,xmax,R()),y=mix(by0,by1,R());if(F.at(x,y)<frame)continue;[x,y]=proj(x,y,dp);if(Math.abs(F.at(x,y)-dp)>.8)continue;
        let j=.9+R()*.2;if(!add(mk(x,y,j,sd*50),false,'band'))continue;
        // walk both ways round the loop until blocked
        for(const sg of[1,-1]){let px=x,py=y,miss=0;for(let st2=0;st2<400&&miss<14;st2++){const g=F.grad(px,py),tx=-g[1]*sg,ty2=g[0]*sg,stp=miss?2:pitch*(.94+R()*.14);
          px+=tx*stp;py+=ty2*stp;[px,py]=proj(px,py,dp);if(mir!=null&&px>mir)break;j=.9+R()*.2;
          if(add(mk(px,py,j,sd*50+st2+(sg>0?0:200)),false,'band'))miss=0;else miss++}}}
      cur+=w+br*1.05;bi++}
    // 3. free centre and gaps: big motifs first, then smaller, then grains and dots into the gaps
    const passes=o.passes||[34,26,19,14,10,7,5].map(x=>x*S);
    const types=o.types||[['leaf',.42],['drop',.3],['crescent',.2],['slit',.08]];
    const pick=(r,small)=>{if(small)return r<.4?'dot':'slit';let a=0;for(const[t,w]of types){a+=w;if(r<a)return t}return'leaf'};
    const ratio={leaf:.38,drop:.5,crescent:.36,slit:.15,dot:1};
    passes.forEach((Lp,pi)=>{const small=pi>=passes.length-2,inner=pi<passes.length-2?cur:frame;
      for(let t=0;t<tries;t++){const x=mix(bx0,xmax,R()),y=mix(by0,by1,R()),fd=F.at(x,y),room=fd-frame;if(room<1.2||fd<inner)continue;
        const ty=pick(R(),small),wid0=Lp*ratio[ty]*(.8+R()*.4);let len=ty==='dot'?wid0:Lp*(.8+R()*.4),wid=Math.min(wid0,room*1.8);
        if(ty==='dot'){wid=Math.min(wid,3.4*S);len=wid}
        const gr=F.grad(x,y),tan=Math.atan2(gr[1],gr[0])+Math.PI/2;let th=tan+flow(x,y)*.35+(R()-.5)*.25;
        if(!small&&R()<.5)th+=Math.PI/2; // petals radiate, others follow the outline
        if(ty==='crescent'&&Math.cos(th+Math.PI/2-Math.atan2(gr[1],gr[0]))>0)th+=Math.PI;
        add(K.motif(ty,[x,y],len,wid,th,ty==='slit'||ty==='dot'?0:(R()-.5)*.22,seed*1000+pi*97+t*.37),false,'fill')}
      if(mir!=null&&pi<5)for(let t=0;t<Math.round(tries/12);t++){const y=mix(by0,by1,R()),fd=F.at(mir,y),room=fd-frame;if(room<2||fd<cur)continue;
        const ty=R()<.6?'leaf':R()<.5?'drop':'dot',wid=Math.min(Lp*ratio[ty],room*1.8,ty==='dot'?4*S:99),len=ty==='dot'?wid:Lp*(.8+R()*.4);
        add(K.motif(ty,[mir,y],len,wid,R()<.5?-Math.PI/2:Math.PI/2,0,seed*500+pi*13+t),true,'axis')}});
    return wins};
  // cut the first n windows of a lace list into the current layer
  K.cut=(list,n=list.length,o={})=>{for(let i=0;i<Math.min(n,list.length);i++){const w=list[i];K.window(w.pts,Object.assign({step:3.5,dev:.16,overcut:.6,seed:i*3.3+1},o))}};

  // ---- light: photograph the stack
  const upload=(unit,src)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texs[unit]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
  const blurPack=(r)=>{const q=pack.width/U,w=pack.width;const out=new ImageData(w,w);const chans=[];
    for(let i=0;i<NL;i++){tg.setTransform(1,0,0,1,0,0);tg.globalCompositeOperation='copy';tg.filter=`blur(${(r*q).toFixed(2)}px)`;tg.drawImage(Ls[i].c,0,0,w,w);tg.filter='none';
      chans.push(tg.getImageData(0,0,w,w).data)}
    const d=out.data;for(let p=0;p<d.length;p+=4){d[p]=chans[0][p+3];d[p+1]=chans[1][p+3];d[p+2]=chans[2][p+3];d[p+3]=chans[3][p+3]}return out};
  let shadowKey='';
  K.light=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);
    let any=false;for(let i=0;i<NL;i++)if(Ls[i].dirty){upload(i,Ls[i].c);Ls[i].dirty=false;any=true}
    if(any||!shadowKey){upload(7,packRelief());shadowKey='1';upload(4,blurPack(cfg.soft[0]));upload(5,blurPack(cfg.soft[1]));upload(6,blurPack(cfg.soft[2]))}
    const H=(o.h||[1,2,3,4]).slice();for(let i=1;i<NL;i++)H[i]=Math.max(H[i],H[i-1]+.4);
    const MVv=[],PVv=[],FDv=[];
    for(let i=0;i<NL;i++){const m=(o.move&&o.move[i])||[0,0,0,1];MVv.push(m[0],m[1],m[2],m[3]);const p=(o.pivot&&o.pivot[i])||[250,250];PVv.push(p[0],p[1]);FDv.push(o.fold?o.fold[i]??1:1)}
    gl.uniform1fv(un('H'),H);gl.uniform4fv(un('MV'),MVv);gl.uniform2fv(un('PV'),PVv);gl.uniform1fv(un('FD'),FDv);gl.uniform1fv(un('US'),Ls.map(L=>L.used?1:0));
    gl.uniform1f(un('k'),k);gl.uniform1f(un('shK'),o.shadow??cfg.shadow);gl.uniform1f(un('rlK'),o.relief??cfg.relief);gl.uniform1f(un('s'),t*.37);gl.uniform1f(un('backlit'),(o.backlit??cfg.backlit)?1:0);
    gl.uniform1f(un('curl'),o.curl??cfg.curl);gl.uniform1f(un('grainA'),o.grain??cfg.grain);gl.uniform2f(un('cam'),...(o.cam||[0,0]));
    const l=cfg.light,ll=Math.hypot(...l);gl.uniform2f(un('lt'),l[0]/ll,l[1]/ll);gl.uniform3fv(un('card'),hex(o.card||cfg.card));gl.uniform3fv(un('glow'),hex(cfg.glow));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  K.hash=hash;
  return K};
})();
