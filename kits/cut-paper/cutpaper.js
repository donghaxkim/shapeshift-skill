// Cut paper kit: layered paper-cut (jianzhi, Zim&Zou-style stacked card, Reiniger silhouettes) in code.
// Two parts, like the real craft:
//   1. MARKS — you cut: draw paper pieces onto up to 4 stacked layers and cut windows out of them with a knife
//              (K.sheet, K.window, K.crescent, K.teeth, K.punch, K.score ...). Every edge is a knife edge:
//              short straight facets with tiny deflections, and overcuts (the slit a blade leaves past a corner).
//   2. LIGHT — K.light(t,{k}) photographs the stack: one light from one side, every layer casts a shadow whose
//              offset and softness grow with its height above whatever it falls on, cut edges show the paper's
//              thickness (bright core on the lit side, dark on the far side), matte fibre and tone per sheet,
//              slight warp. Or backlit (silhouette / shadow-theatre): light comes through the paper instead.
// Units: a 500×500 drawing space whatever the canvas size. Everything is a pure function of t and seeds.
//
// const K = CutPaper(canvas, {card:'#eee6d6', light:[-.7,-.75]});
// K.resize(px)                 canvas + layer size in pixels
// K.begin()                    clear all layers (only needed when the cut-out changes; layers are cached)
// K.layer(i)                   pick the layer the next marks go on (0 = lowest, 3 = top). Paint order = layer order.
// K.sheet(shape, colour)       a piece of paper, knife-cut to shape (pts array or Path2D; pts get knife edges)
// K.window(pts,{overcut})      cut a window (negative shape) out of the current layer, with overcut slits
// K.crescent(p,q,b1,b2)        a "moon-tooth" window: the jianzhi crescent between two arcs P→Q (bulges b1 > b2)
// K.teeth(p,q,{n,depth,side})  a row of sawtooth windows along P→Q (the jianzhi sawtooth line)
// K.punch(x,y,r)               a round punched hole
// K.score(p,q)                 a score / fold line on the current layer (a crease catching the light)
// K.poly.tri/ngon/circle/inset helpers returning point lists
// K.light(t,{k, h:[..], move:[..], fold:[..], backlit})
//   k     0 = the flat clean digital original (no shadows, no paper), 1 = full medium. Animate it to go from the logo
//         into paper and back.
//   h     height of each layer above the card, in drawing units (0..~12). Shadows offset and soften with height.
//   move  per layer [dx,dy,angle,scale] placement (slide a piece in, nudge it between stop-motion frames)
//   fold  per layer 0..1 fold-in about its pivot's horizontal axis (1 = flat, 0 = edge-on), darkens as it tilts
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const NL=4, CH=['#f00','#0f0','#00f','#fff'];

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;
uniform sampler2D L0,L1,L2,L3,SA,SB;uniform float k,px,backlit,s;uniform vec2 lt;uniform vec3 card,glow;
uniform float H[4];uniform vec4 MV[4];uniform vec2 PV[4];uniform float FD[4];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.1+7.)*.27+v(p*4.3+3.)*.15+v(p*8.7+1.)*.08;}
// layer i placement: drawing-space point q -> layer texture uv
vec2 place(int i,vec2 q){vec4 m;vec2 pv;float fd;
 if(i==0){m=MV[0];pv=PV[0];fd=FD[0];}else if(i==1){m=MV[1];pv=PV[1];fd=FD[1];}else if(i==2){m=MV[2];pv=PV[2];fd=FD[2];}else{m=MV[3];pv=PV[3];fd=FD[3];}
 vec2 d=q-pv-m.xy;d.y/=max(fd,.002);float c=cos(-m.z),sn=sin(-m.z);d=mat2(c,sn,-sn,c)*d/m.w;return (d+pv)/500.;}
vec4 tex(int i,vec2 uv){if(i==0)return texture2D(L0,uv);if(i==1)return texture2D(L1,uv);if(i==2)return texture2D(L2,uv);return texture2D(L3,uv);}
float ch(vec4 c,int i){if(i==0)return c.r;if(i==1)return c.g;if(i==2)return c.b;return c.a;}
float Hh(int i){if(i==0)return H[0];if(i==1)return H[1];if(i==2)return H[2];return H[3];}
// sheet i warp: a sheet is never perfectly flat or perfectly placed
vec2 warp(int i,vec2 q){float f=float(i)*13.1+3.;return vec2(fb(q*.011+f)-.5,fb(q*.011+f+21.)-.5)*1.6*k;}
float alphaAt(int i,vec2 q){return tex(i,place(i,q+warp(i,q))).a;}
// shadow falling on a surface at height hr, from layer j (if it is above)
float sf(int j,vec2 q,float hr){float dh=(Hh(j)-hr)*k;if(dh<=.05)return 1.;
  vec2 o=q+lt*dh*1.1+warp(j,q);vec2 uv=place(j,o);float a=mix(ch(texture2D(SA,uv),j),ch(texture2D(SB,uv),j),clamp(dh/9.,0.,1.));
  // contact shadow: a thin dark line hugging the edge when the sheet lies close
  float c=ch(texture2D(SA,place(j,q+lt*.6*min(dh,1.5)+warp(j,q))),j);
  return 1.-a*mix(.58,.42,clamp(dh/14.,0.,1.))-c*.16*(1.-clamp(dh/4.,0.,1.));}
float shade(vec2 q,float hr){return sf(0,q,hr)*sf(1,q,hr)*sf(2,q,hr)*sf(3,q,hr);}
float Fd(int i){if(i==0)return FD[0];if(i==1)return FD[1];if(i==2)return FD[2];return FD[3];}
vec3 sheetOver(int i,vec2 q,vec3 col){vec2 qw=q+warp(i,q);vec2 uv=place(i,qw);vec4 c=tex(i,uv);
  float ed=(fb(q*2.4+float(i)*5.)-.5)*.22*k;float a=mix(c.a,smoothstep(.5-.13,.5+.13,c.a+ed*step(.01,c.a)*step(c.a,.99)),k);
  if(a<.003)return col;
  float fi=float(i)*17.3;
  float fib=fb(q*.32+fi)*.5+fb(q*1.5+fi+3.)*.3+fb(mat2(.8,.6,-.6,.8)*q*vec2(2.6,.7)+fi)*.2,tone=fb(q*.03+fi)-.5,grain=h(q*3.1+fi)-.5;
  vec3 pc=c.rgb*(1.-(fib-.5)*.12-tone*.07-grain*.035)+((fib-.5)*.022+tone*.018)*(1.-c.rgb);
  float wf=float(i)*13.1+3.;
  vec2 wg=vec2(fb((q+vec2(4,0))*.011+wf)-fb((q-vec2(4,0))*.011+wf),fb((q+vec2(0,4))*.011+wf)-fb((q-vec2(0,4))*.011+wf));
  pc=pc*(1.+dot(wg,-lt)*.9*k)+dot(wg,-lt)*.05*k;
  // the cut wall: paper has thickness. The wall facing the lamp shows the paper's lighter core; the far wall sits in shade.
  float w=.85,lw=a*(1.-alphaAt(i,q+lt*w)),dw=a*(1.-alphaAt(i,q-lt*w));float lum=dot(c.rgb,vec3(.3,.59,.11));
  vec3 core=mix(vec3(.93,.91,.86),c.rgb*1.2+.06,.3+.45*lum);
  pc=mix(pc,core,clamp(lw,0.,1.)*.8*k);pc*=1.-clamp(dw,0.,1.)*.3*k;
  pc*=shade(q,Hh(i));pc*=.5+.5*Fd(i);
  return mix(col,mix(c.rgb,pc,k),a);}
void main(){vec2 q=u*500.;
 // card: matte board, fibre, a little light falloff across it from the lamp
 float cf=fb(q*vec2(.9,.22)+5.)*.6+fb(q*vec2(.2,1.)+9.)*.4;
 vec3 col=mix(vec3(1),card*(1.-(cf-.5)*.05-(h(q*2.3)-.5)*.02)*(1.+dot(q/500.-.5,lt)*.07),k);
 if(backlit>.5){
  // shadow theatre: light comes through. Paper blocks it; fibre formation shows as clouds where light passes thin sheets.
  vec3 tr=mix(vec3(1),glow*(1.-(cf-.5)*.08)*(1.-pow(length(q/500.-.5)*1.25,2.)*.35),k);
  for(int i=0;i<4;i++){vec2 uv=place(i,q+warp(i,q));vec4 c=tex(i,uv);if(c.a<.002)continue;
   float form=fb(q*.09+float(i)*7.)*.7+fb(q*.6+float(i))*.3;vec3 through=c.rgb*mix(.42,.72,form)*mix(glow,vec3(1),.5);
   tr=mix(tr,mix(c.rgb,tr*through*1.6,k),c.a);}
  gl_FragColor=vec4(tr,1);return;}
 col*=shade(q,0.);
 col=sheetOver(0,q,col);col=sheetOver(1,q,col);col=sheetOver(2,q,col);col=sheetOver(3,q,col);
 gl_FragColor=vec4(col,1);}`;

window.CutPaper=function(canvas,opts={}){
  const U=500, gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false,premultipliedAlpha:false});
  const cfg=Object.assign({card:'#ece4d4',glow:'#ffd68a',light:[-.74,-.67],soft:[.45,2.4],backlit:false},opts);
  const Ls=[...Array(NL)].map(()=>{const c=document.createElement('canvas');return{c,g:c.getContext('2d'),dirty:true}});
  const pack=document.createElement('canvas'),tmp=document.createElement('canvas'),tg=tmp.getContext('2d',{willReadFrequently:true});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const un=n=>gl.getUniformLocation(pg,n);
  const texs=[...Array(6)].map((_,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.uniform1i(un(['L0','L1','L2','L3','SA','SB'][i]),i);return t});
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  let cur=0;const K={U,cfg,hash,layers:Ls};
  const g=()=>Ls[cur].g;
  K.resize=n=>{canvas.width=canvas.height=n;const m=Math.min(n,1400);for(const L of Ls){L.c.width=L.c.height=m;L.dirty=true}
    const b=Math.max(256,Math.round(m/2));for(const c of[pack,tmp])c.width=c.height=b;K.begin()};
  K.begin=()=>{for(const L of Ls){const q=L.c.width/U;L.g.setTransform(1,0,0,1,0,0);L.g.clearRect(0,0,L.c.width,L.c.height);L.g.setTransform(q,0,0,q,0,0);L.dirty=true}cur=0};
  K.layer=i=>{cur=i;Ls[i].dirty=true;return K};
  // ---- knife geometry: a hand-cut line is short straight facets with tiny deflections, never a perfect vector
  K.knife=(pts,o={})=>{const seed=o.seed??pts.length*7.3+pts[0][0],step=o.step??9,dev=o.dev??.32,out=[],n=pts.length;
    for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(L/step)),nx=-(b[1]-a[1])/(L||1),ny=(b[0]-a[0])/(L||1);
      for(let j=0;j<m;j++){const u=j/m,d=j?(hash(seed+i*31+j*7)-.5)*2*dev:0;out.push([mix(a[0],b[0],u)+nx*d,mix(a[1],b[1],u)+ny*d])}}
    return out};
  const toPath=(s,o)=>{if(s instanceof Path2D)return s;const p=new Path2D(),k=o&&o.exact?s:K.knife(s,o||{});k.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  K.path=toPath;
  K.sheet=(s,colour,o={})=>{const c=g();c.globalCompositeOperation='source-over';c.fillStyle=colour;c.fill(toPath(s,o));Ls[cur].dirty=true};
  // overcut: the blade runs a hair past a sharp corner. Only on windows (cut from inside a sheet), never on every corner.
  const overcut=(pts,o)=>{const c=g(),n=pts.length,seed=o.seed??pts[0][1]*3.1;c.strokeStyle='#000';c.lineCap='butt';c.lineWidth=o.slit??.42;
    for(let i=0;i<n;i++){const a=pts[(i+n-1)%n],b=pts[i],z=pts[(i+1)%n],d1=[b[0]-a[0],b[1]-a[1]],d2=[z[0]-b[0],z[1]-b[1]],l1=Math.hypot(...d1),l2=Math.hypot(...d2);
      const cv=(d1[0]*d2[0]+d1[1]*d2[1])/(l1*l2||1),turn=Math.acos(Math.max(-1,Math.min(1,cv)));
      if(turn<.6||l1<4||hash(seed+i*5.7)>(o.overcut??.55))continue;const len=1.2+hash(seed+i*9.1)*2.4,which=hash(seed+i*3.3)<.5;
      const d=which?[d1[0]/l1,d1[1]/l1]:[-d2[0]/l2,-d2[1]/l2];c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+d[0]*len,b[1]+d[1]*len);c.stroke()}};
  K.window=(pts,o={})=>{const c=g();c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#000';const k=pts instanceof Path2D?null:K.knife(pts,o);
    c.fill(k?toPath(k,{exact:1}):pts);if(k&&o.overcut!==0)overcut(pts,o);c.restore();Ls[cur].dirty=true};
  K.punch=(x,y,r)=>{const c=g();c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.restore();Ls[cur].dirty=true};
  // arc from P to Q bulging b units to the left of P→Q, as points
  const bulge=(p,q,b,n=10)=>{const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2,L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L,o=[];
    for(let i=0;i<=n;i++){const u=i/n,s=4*u*(1-u);o.push([mix(p[0],q[0],u)+nx*b*s,mix(p[1],q[1],u)+ny*b*s])}return o};
  K.crescent=(p,q,b1,b2,o={})=>{const A=bulge(p,q,b1,o.n||10),B=bulge(p,q,b2,o.n||10).reverse().slice(1,-1);K.window([...A,...B],Object.assign({step:4,dev:.18,overcut:.7},o))};
  K.lens=(p,q,b,o={})=>K.crescent(p,q,b,-b,o);
  K.teeth=(p,q,o={})=>{const n=o.n??12,dep=o.depth??8,side=o.side??1,L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L*side,ny=(q[0]-p[0])/L*side,gap=o.gap??.22;
    for(let i=0;i<n;i++){const u0=(i+gap/2)/n,u1=(i+1-gap/2)/n,uc=(i+.5)/n,j=1+(hash((o.seed||3)+i)-.5)*.14,a=[mix(p[0],q[0],u0),mix(p[1],q[1],u0)],b=[mix(p[0],q[0],u1),mix(p[1],q[1],u1)],
      c=[mix(p[0],q[0],uc)+nx*dep*j,mix(p[1],q[1],uc)+ny*dep*j];K.window([a,b,c],{step:20,dev:.15,overcut:.8,seed:(o.seed||3)*11+i})}};
  // a score line: the crease is pressed into one sheet; light side and dark side of the fold
  K.score=(p,q,o={})=>{const c=g(),L=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/L,ny=(q[0]-p[0])/L;c.save();c.globalCompositeOperation='source-atop';c.lineWidth=.5;
    const n=Math.max(2,Math.round(L/6)),st=o.strength??1,sd=o.seed??p[0]*.37+q[1];
    // a crease is not a drawn line: it catches light unevenly, stronger where the fold was pressed hardest
    for(let j=0;j<n;j++){const u0=j/n,u1=(j+1)/n,f=st*(.35+.65*hash(sd+j*1.7))*Math.sin(Math.PI*(j+.5)/n)**.5;
      for(const[s,col,al]of[[.4,'255,255,255',.2],[-.4,'0,0,0',.16]]){c.strokeStyle=`rgba(${col},${(al*f).toFixed(3)})`;c.beginPath();c.moveTo(mix(p[0],q[0],u0)+nx*s,mix(p[1],q[1],u0)+ny*s);c.lineTo(mix(p[0],q[0],u1)+nx*s,mix(p[1],q[1],u1)+ny*s);c.stroke()}}c.restore();Ls[cur].dirty=true};
  K.poly={
    ngon:(cx,cy,r,n,rot=-Math.PI/2)=>[...Array(n)].map((_,i)=>[cx+Math.cos(rot+i*2*Math.PI/n)*r,cy+Math.sin(rot+i*2*Math.PI/n)*r]),
    circle:(cx,cy,r,n=48)=>K.poly.ngon(cx,cy,r,n,0),
    // offset a convex polygon inward by d (positive) or outward (negative)
    inset:(pts,d)=>{const n=pts.length,lines=pts.map((a,i)=>{const b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L;
        const cx=pts.reduce((s,p)=>s+p[0],0)/n,cy=pts.reduce((s,p)=>s+p[1],0)/n;if((cx-a[0])*nx+(cy-a[1])*ny<0){nx=-nx;ny=-ny}return[[a[0]+nx*d,a[1]+ny*d],[b[0]-a[0],b[1]-a[1]]]});
      return lines.map((l,i)=>{const m=lines[(i+n-1)%n],[p,r]=m,[q,s]=l,den=r[0]*s[1]-r[1]*s[0],t=((q[0]-p[0])*s[1]-(q[1]-p[1])*s[0])/den;return[p[0]+r[0]*t,p[1]+r[1]*t]})},
    lerp:(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u)]};
  // ---- light: photograph the stack
  const upload=(unit,src)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texs[unit]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
  const blurPack=(r)=>{// returns canvas whose r,g,b,a = blurred coverage of layers 0..3, built pixel-exact
    const q=pack.width/U,w=pack.width;const out=new ImageData(w,w);const chans=[];
    for(let i=0;i<NL;i++){tg.setTransform(1,0,0,1,0,0);tg.globalCompositeOperation='copy';tg.filter=`blur(${(r*q).toFixed(2)}px)`;tg.drawImage(Ls[i].c,0,0,w,w);tg.filter='none';
      chans.push(tg.getImageData(0,0,w,w).data)}
    const d=out.data;for(let p=0;p<d.length;p+=4){d[p]=chans[0][p+3];d[p+1]=chans[1][p+3];d[p+2]=chans[2][p+3];d[p+3]=chans[3][p+3]}return out};
  let shadowKey='';
  K.light=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);
    let any=false;for(let i=0;i<NL;i++)if(Ls[i].dirty){upload(i,Ls[i].c);Ls[i].dirty=false;any=true}
    if(any||!shadowKey){shadowKey='1';
      // store premultiplied-safe: pass ImageData with UNPACK_PREMULTIPLY off keeps all 4 channels intact
      upload(4,blurPack(cfg.soft[0]));upload(5,blurPack(cfg.soft[1]))}
    const H=(o.h||[1,2,3,4]).slice();for(let i=1;i<NL;i++)H[i]=Math.max(H[i],H[i-1]+.4);// a sheet can't sit below the one under it
    const MVv=[],PVv=[],FDv=[];
    for(let i=0;i<NL;i++){const m=(o.move&&o.move[i])||[0,0,0,1];MVv.push(m[0],m[1],m[2],m[3]);const p=(o.pivot&&o.pivot[i])||[250,250];PVv.push(p[0],p[1]);FDv.push(o.fold?o.fold[i]??1:1)}
    gl.uniform1fv(un('H'),H);gl.uniform4fv(un('MV'),MVv);gl.uniform2fv(un('PV'),PVv);gl.uniform1fv(un('FD'),FDv);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('px'),U/Ls[0].c.width*1.2);gl.uniform1f(un('s'),t);gl.uniform1f(un('backlit'),(o.backlit??cfg.backlit)?1:0);
    const l=cfg.light,ll=Math.hypot(...l);gl.uniform2f(un('lt'),l[0]/ll,l[1]/ll);gl.uniform3fv(un('card'),hex(o.card||cfg.card));gl.uniform3fv(un('glow'),hex(cfg.glow));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  K.hash=hash;
  return K};
})();
