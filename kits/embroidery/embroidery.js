// Embroidery kit: satin / fill / hand stitches on linen, in code.
// Two parts, like the real craft:
//   1. MARKS — you stitch: every mark is a list of individual thread stitches (a straight piece of thread lying on
//              top of the fabric between two needle holes), queued in stitching order.
//   2. SEW   — E.sew(t,{k,progress}) lays the first `progress` of the queue into a thread G-buffer (colour, stitch
//              direction, thread height) and one WebGL pass turns it into embroidery: each stitch a twisted round
//              thread with anisotropic sheen that depends on its angle to the light, valleys between stitches,
//              padded relief with a cast shadow, linen weave underneath that puckers around dense stitching.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of t and seeds.
//
// const E = Embroidery(canvas, {fabric:'#e9e2d3', threads:{key:'#141416', gold:'#c9a24a'}, metal:'#c9a24a'});
// E.begin()                         empty hoop: clears the stitch queue and the flat layer
// E.flat(shape, colour, alpha)      flat ink printed on the fabric (the clean logo at k=0; a transfer at k=1)
// E.ink(pts, colour, w, alpha)      a pen line on the fabric (transfer marks, pattern lines)
// E.stitch(x0,y0,x1,y1,{c,w})       one stitch, the primitive
// E.satin(railIn, railOut, o)       satin column between two rails (stitch direction follows the column)
// E.border(pts, width, o)           satin border round a polygon, mitred at corners (patch edge)
// E.fill(pts, o)                    fill (tatami) stitch: staggered rows at o.angle; o.len, o.spacing
// E.satinFill(pts, o)               satin across a small shape at o.angle (petals, hearts, leaves)
// E.run(pts, o) / E.stem(pts, o) / E.split(pts, o)   running, stem and split stitch along a polyline
// E.knot(x, y, r, o)                French knot
// E.cross(pts, o)                   cross-stitch over a shape (bonus mode; o.cell)
// E.pad(pts, amount)                padding under a satin area (raises it; hidden)
// E.sew(t, {k, progress, needle, holes})  render. k=0 clean flat digital, 1 = embroidery. progress 0..1 of queue
//                                   (or o.count). needle:true draws the needle + trailing thread at the sewing point.
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;
uniform sampler2D tA,tG,tS,tL,tP;uniform float tws,k,px,sheen,weave,pucker,fuzz;uniform vec3 Fab,Met,Lt,Gr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.1+7.)*.3+v(p*4.3+3.)*.2;}
float H(sampler2D t,vec2 q){return texture2D(t,q).b;}
float cl(float x){return clamp(x,0.,1.);}
void main(){vec2 q=u*500.;vec4 A=texture2D(tA,u),G=texture2D(tG,u);
 vec2 e=vec2(px,0.);
 float hS=H(tS,u),hL=H(tL,u);
 vec2 gS=vec2(H(tS,u+e.xy)-H(tS,u-e.xy),H(tS,u+e.yx)-H(tS,u-e.yx))/(2.*px*500.);
 vec2 gL=vec2(H(tL,u+e.xy*3.)-H(tL,u-e.xy*3.),H(tL,u+e.yx*3.)-H(tL,u-e.yx*3.))/(6.*px*500.);
 vec2 gG=vec2(H(tG,u+e.xy)-H(tG,u-e.xy),H(tG,u+e.yx)-H(tG,u-e.yx))/(2.*px*500.);
 vec3 L=normalize(Lt);
 // ---- fabric: plain-weave linen, slubby threads, pulled (puckered) toward dense stitching
 float pk=pucker*hL;vec2 wr=vec2(fb(q*.045+3.),fb(q*.045+17.))-.5;
 vec2 qd=q+gL*(-8.*pucker)+wr*2.4+ (vec2(v(q*.9),v(q*.9+5.))-.5)*.25;
 vec2 gn=normalize(gL+1e-5),pp=vec2(-gn.y,gn.x);float al=dot(q,pp),ph=al*.3+fb(q*.03)*4.;
 float ring=smoothstep(.0,.3,hL)*smoothstep(.002,.012,length(gL))*(1.-smoothstep(.0,.08,hS))*smoothstep(.6,.25,hL)*(.6+.8*fb(q*.04+9.));
  float per=2.35;vec2 f=qd/per,fi=floor(f),fr=fract(f);
 float slx=.62+.7*v(vec2(fi.x*3.7,qd.y*.11))*v(vec2(fi.x*1.3,qd.y*.023)+4.),sly=.62+.7*v(vec2(qd.x*.11,fi.y*3.7+9.))*v(vec2(qd.x*.023,fi.y*1.3)+8.);
 float px_=sin(fr.x*3.14159),py_=sin(fr.y*3.14159);
 float warp=smoothstep(.05,.45,px_*slx),weft=smoothstep(.05,.45,py_*sly);
 bool wo=mod(fi.x+fi.y,2.)<1.;
 float top=wo?warp:weft,und=wo?weft:warp;
 float lift=wo?px_:py_;
 float along=wo?sin((fr.y)*3.14159):sin(fr.x*3.14159);
 vec2 fn=wo?vec2(cos(fr.x*3.14159)*.7,-cos(fr.y*3.14159)*.35):vec2(-cos(fr.x*3.14159)*.35,cos(fr.y*3.14159)*.7);
 float fl=dot(normalize(vec3(-fn,1.)),L);
 float tv=wo?h(vec2(fi.x,7.)):h(vec2(3.,fi.y));
 vec3 fab=Fab*(.88+.14*fl)*(1.+(tv-.5)*.12)*(1.+(slx+sly-1.2)*.07)*(1.+(fb(q*vec2(4.,.5))+fb(q*vec2(.5,4.))-1.)*.06);
 fab=mix(Fab*.74,fab,max(top,und*.9));
 fab*=1.-.05*(1.-along)*top;
 // pucker shading: the cloth is drawn into folds that radiate from the stitching
 fab*=1.+cos(ph)*dot(pp,normalize(L.xy))*.11*ring*pucker+(fb(q*.012)-.5)*.06*weave;
 fab*=1.+dot(-gL*7.,L.xy)*.35*pucker;
 // flat ink printed on cloth sits in the weave
 // (ink is relative to the flat ground: darker ink multiplies into the cloth, lighter ink, e.g. chalk on a dark
 //  or coloured cloth, lies on top of it)
 vec3 inkc=A.rgb;float flatOnly=1.-smoothstep(.03,.2,G.b);vec3 ir=inkc/max(Gr,vec3(.03));float hasInk=smoothstep(.01,.04,distance(inkc,Gr))*flatOnly;
 float lighter=cl((max(ir.r,max(ir.g,ir.b))-1.)*3.);
 fab=mix(fab,mix(fab*min(ir,vec3(1.)),inkc*(.8+.2*max(top,und))*(.9+.2*fl),lighter)*(.94+.06*max(top,und)),hasInk);
 // cast shadow of the raised stitching + contact darkening
 vec2 ld=normalize(L.xy);
 float occ=0.;for(int i=1;i<=4;i++){float d=float(i)*1.15;occ=max(occ,H(tS,u+ld*d/500.)-hS*.9-d*.03);}
 float soft=max(0.,H(tL,u+ld*4./500.)-hL);
 fab*=1.-cl(occ*1.6)*.62-soft*.45-hL*.12;
 // ---- thread
 vec2 d2=G.rg*2.-1.;float m=length(d2);float th=atan(d2.y,d2.x)*.5;vec2 T2=vec2(cos(th),sin(th));
 float hg=G.b,cov=smoothstep(.04,.24,hg);
 float aa=smoothstep(.5,.25,px*500.);vec4 P=texture2D(tP,u);float tw=aa*sin(dot(q,vec2(T2.x*.5-T2.y*.866,T2.y*.5+T2.x*.866))*6.2832/(2.2*tws)+P.r*6.2832);float sv=P.g-.5;
 vec3 n=normalize(vec3(-(gG*1.5+gS*1.1),1.));
 vec3 T=normalize(vec3(T2,tw*.26+(v(q*.6)-.5)*.35));
 T=normalize(T-n*dot(T,n));
 vec3 Hv=normalize(L+vec3(0,0,1));
 float TH=dot(T,Hv),TL=dot(T,L);
 float sinTH=sqrt(max(0.,1.-TH*TH));
 float bun=fb(q*.07+P.r*.6);float spec=(pow(sinTH,60.)*.85+pow(sinTH,12.)*.1)*cl(.5+sv*1.4+(bun-.5)*.7)*1.1*smoothstep(.42,.75,hg);
 float dif=mix(max(0.,dot(n,L)),sqrt(max(0.,1.-TL*TL)),.5);
 float ao=mix(.55,1.,smoothstep(.25,.9,hg));
 float metal=1.-smoothstep(.05,.14,distance(A.rgb,Met));
 float steel=1.-smoothstep(.02,.05,distance(A.rgb,vec3(.78,.79,.81)));metal=max(metal,steel);
 float fz=(fb(q*3.1)-.5)*fuzz;
 vec3 base=A.rgb*(1.+fz*.4);
 float lb=dot(base,vec3(.3,.59,.11));vec3 sc=mix(vec3(.88,.9,.95)*(.5+.4*lb+.12),mix(vec3(.9),base*1.5+.12,.45)*(.6+.3*lb),cl(length(base-vec3(lb))*3.));
 vec3 thr=base*(mix(.4,.6,lb)+.8*dif)*ao+spec*sheen*ao*mix(sc,A.rgb*1.9+.1,metal);
 thr=mix(thr,base*.15+spec*A.rgb*2.4*ao,metal*.55);
 float edge=cov*(1.+fz*.8*(1.-cov));
 vec3 emb=mix(fab,thr,cl(edge));
 gl_FragColor=vec4(mix(A.rgb,emb,k),1);}`;

window.Embroidery=function(canvas,opts={}){
  const U=500,mk=()=>{const c=document.createElement('canvas');return[c,c.getContext('2d')]};
  const[MA,a]=mk(),[MG,gG]=mk(),[MP,gP]=mk(),[MR,gR]=mk(),[MS,gS]=mk(),[ML,gL]=mk();
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({fabric:'#e8e1d2',ground:'#ffffff',sheen:1,weave:1,pucker:1,fuzz:1,light:[-.55,-.7,.62],metal:'#c9a24a',thread:1.5},opts);
  cfg.threads=Object.assign({key:'#151517',white:'#f1eee6',gold:'#c9a24a',red:'#b8262b',green:'#2f7a46',pink:'#e58aa8',blue:'#2f56a3'},opts.threads||{});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  const un=n=>gl.getUniformLocation(pg,n);
  const tex=[0,1,2,3,4].map(i=>{gl.activeTexture(gl.TEXTURE0+i);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    for(const[p,q]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,p,q);return t});
  ['tA','tG','tS','tL','tP'].forEach((n,i)=>gl.uniform1i(un(n),i));
  const E={U,cfg,hash,queue:[],flatOps:[]};E._buffers={albedo:MA,geo:MG,phase:MP,relief:MR,blurS:MS,blurL:ML};
  const col=c=>cfg.threads[c]||c;
  const rgbCache={};const rgb=c=>rgbCache[c]||(rgbCache[c]=hex(col(c)).map(x=>x*255));
  E.resize=n=>{canvas.width=canvas.height=n;for(const c of[MA,MG,MR,MS,ML,MP])c.width=c.height=n;};
  E.begin=()=>{E.queue=[];E.flatOps=[];};
  // flat layer (printed on the fabric, not stitched)
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  E.path=toPath;
  E.flat=(s,c,al=1)=>E.flatOps.push(g=>{g.globalAlpha=al;g.fillStyle=col(c);g.fill(toPath(s),'evenodd');g.globalAlpha=1});
  E.ink=(pts,c,w=1,al=1,dash)=>E.flatOps.push(g=>{g.globalAlpha=al;g.strokeStyle=col(c);g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.setLineDash(dash||[]);
    g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke();g.setLineDash([]);g.globalAlpha=1});
  // ---- the primitive: one stitch (thread lying between two needle holes)
  let sid=0;
  // groups: E.group(name) tags every following stitch; E.sew(t,{groups:{name:p}}) then sews each group to its own progress p
  let grp=null;E.group=name=>{const prev=grp;grp=name??null;return prev};
  E.stitch=(x0,y0,x1,y1,o={})=>{E.queue.push({x0,y0,x1,y1,w:o.w??cfg.thread,c:o.c||'key',id:sid++,lift:o.lift??0,g:grp});};
  E.pad=(pts,amt=.35)=>E.queue.push({pad:toPath(pts),amt,g:grp});
  const J=(id,s)=>(hash(id*s)-.5);
  // satin column: railIn/railOut are polylines sampled at matching params (same length arrays) or functions u→[x,y]
  const sampler=r=>typeof r==='function'?r:(u=>{const n=r.length-1,x=cl(u)*n,i=Math.min(n-1,Math.floor(x)),f=x-i;return[mix(r[i][0],r[i+1][0],f),mix(r[i][1],r[i+1][1],f)]});
  const plen=r=>{let L=0;for(let i=1;i<r.length;i++)L+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);return L};
  E.satin=(rin,rout,o={})=>{const A=sampler(rin),B=sampler(rout),sp=o.spacing??.95,seed=o.seed??1,w=o.w??cfg.thread,
      L=o.length??(Array.isArray(rout)?Math.max(plen(rout),Array.isArray(rin)?plen(rin):0):100),n=Math.max(2,Math.round(L/sp)),slant=o.slant??0;
    for(let i=0;i<n;i++){const id=seed*1000+i,u=(i+.5+J(id,3)*.25)/n,uo=cl(u+slant/n),p=A(u),q=B(uo);
      const dx=q[0]-p[0],dy=q[1]-p[1],D=Math.hypot(dx,dy)||1,ex=dx/D,ey=dy/D;
      // ends: needle holes wander a little (gaps / overlaps); inner end pulls in under the next column
      const ji=J(id,7)*.5,jo=(o.exact?0:J(id,11)*.35)-w*.42;
      E.stitch(p[0]-ex*ji,p[1]-ey*ji,q[0]+ex*jo,q[1]+ey*jo,{c:o.c,w:w*(.92+hash(id*5)*.18),lift:o.lift})}};
  // satin border round a closed polygon (outer edge exact; mitred corners where stitch direction turns)
  E.border=(pts,width=11,o={})=>{const n=pts.length,cx=pts.reduce((s,p)=>s+p[0],0)/n,cy=pts.reduce((s,p)=>s+p[1],0)/n;
    const inset=pts.map((p,i)=>{const a=pts[(i+n-1)%n],b=pts[(i+1)%n],e1=norm([p[0]-a[0],p[1]-a[1]]),e2=norm([b[0]-p[0],b[1]-p[1]]);
      let n1=[-e1[1],e1[0]],n2=[-e2[1],e2[0]];const toC=[cx-p[0],cy-p[1]];if(n1[0]*toC[0]+n1[1]*toC[1]<0){n1=[-n1[0],-n1[1]];n2=[-n2[0],-n2[1]]}
      const bis=norm([n1[0]+n2[0],n1[1]+n2[1]]),d=width/Math.max(.2,bis[0]*n1[0]+bis[1]*n1[1]);return[p[0]+bis[0]*d,p[1]+bis[1]*d]});
    if(o.pad!==false)E.pad([...pts],o.pad??.5);
    for(let i=0;i<n;i++){const j=(i+1)%n;E.satin([inset[i],inset[j]],[pts[i],pts[j]],Object.assign({},o,{seed:(o.seed??3)*10+i,length:Math.hypot(pts[j][0]-pts[i][0],pts[j][1]-pts[i][1])}))}
    return inset};
  const norm=v=>{const l=Math.hypot(v[0],v[1])||1;return[v[0]/l,v[1]/l]};
  // row/segment intersections of a polygon with lines at angle `ang`, offset r from centre
  // pts: one polygon, or a list of rings (outer + holes, even-odd) so shapes with holes fill correctly
  const rings=pts=>Array.isArray(pts[0][0])?pts:[pts];
  const rows=(pts,ang,sp)=>{const c=Math.cos(ang),s=Math.sin(ang),out=[];let lo=1e9,hi=-1e9;
    const RS=rings(pts).map(r=>r.map(p=>{const x=p[0]*c+p[1]*s,y=-p[0]*s+p[1]*c;lo=Math.min(lo,y);hi=Math.max(hi,y);return[x,y]}));
    for(let y=lo+sp*.5,row=0;y<hi;y+=sp,row++){const xs=[];for(const P of RS)for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];
        if((a[1]<=y)!==(b[1]<=y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
      xs.sort((p,q)=>p-q);for(let i=0;i+1<xs.length;i+=2)out.push({row,y,x0:xs[i],x1:xs[i+1]})}
    return{out,back:(x,y)=>[x*c-y*s,x*s+y*c]}};
  // fill (tatami) stitch: staggered rows of stitches, sewn back and forth
  E.fill=(pts,o={})=>{const ang=o.angle??0,sp=o.spacing??1.25,len=o.len??7,seed=o.seed??5,w=o.w??sp*1.6,stag=o.stagger??.36,inset=o.inset??0;
    const{out,back}=rows(pts,ang,sp);
    for(const r of out){const x0=r.x0+inset,x1=r.x1-inset;if(x1-x0<1)continue;const dir=r.row%2?-1:1;
      // stitch length varies ±vary around len (the stagger still leaves faint diagonals, but no regular lattice)
      const vary=o.vary??.28,wob=o.wobble??.45;
      const off=((r.row*stag+hash(seed*3+r.row)*.12)%1)*len,xs=[x0];let k=0;for(let x=x0+off;x<x1-len*.35;x+=len*(1+(hash(seed*31+r.row*17+k++)-.5)*2*vary))if(x>x0+len*.35)xs.push(x);xs.push(x1);
      const seg=[];for(let i=0;i+1<xs.length;i++)seg.push([xs[i],xs[i+1]]);if(dir<0)seg.reverse();
      // rows drift (thread tension) and each stitch tilts a little: the sheen breaks up stitch by stitch
      const dr=y=>Math.sin(y*.041+r.row*.23+seed)*wob*.7+Math.sin(y*.13+r.row*.71)*wob*.3;
      for(const[a0,a1]of seg){const id=seed*7919+r.row*131+Math.round(a0);const yj=J(id,3)*.3,tl=J(id,13)*wob*1.4,p=back(a0+J(id,5)*.4,r.y+yj+dr(a0)-tl*.5),q=back(a1+J(id,9)*.4,r.y+yj+dr(a1)+tl*.5);
        const ww=w*(.84+hash(id)*.34);dir>0?E.stitch(p[0],p[1],q[0],q[1],{c:o.c,w:ww,lift:o.lift}):E.stitch(q[0],q[1],p[0],p[1],{c:o.c,w:ww,lift:o.lift})}}};
  // satin across a small shape at one angle (stitches span the whole width)
  E.satinFill=(pts,o={})=>{const ang=o.angle??.6,sp=o.spacing??.9,seed=o.seed??9,w=o.w??cfg.thread;if(o.pad!==false)E.pad(pts,o.pad??.45);
    const{out,back}=rows(pts,ang,sp);for(const r of out){const id=seed*733+r.row,p=back(r.x0+J(id,3)*.3,r.y),q=back(r.x1+J(id,7)*.3,r.y+J(id,5)*.15);E.stitch(p[0],p[1],q[0],q[1],{c:o.c,w:w*(.92+hash(id)*.16)})}};
  // walk a polyline in steps
  const walk=(pts,step,fn)=>{let acc=0,i=0;const segs=[];for(let j=1;j<pts.length;j++){const L=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);segs.push([acc,L,j]);acc+=L}
    const at=s=>{for(const[a,L,j]of segs)if(s<=a+L||j===pts.length-1){const f=L?cl((s-a)/L):0;return[mix(pts[j-1][0],pts[j][0],f),mix(pts[j-1][1],pts[j][1],f)]}return pts[pts.length-1]};
    return{at,total:acc}};
  E.run=(pts,o={})=>{const len=o.len??5,gap=o.gap??3,{at,total}=walk(pts),seed=o.seed??2;let s=0,i=0;
    while(s<total){const id=seed*97+i++,l=len*(.85+hash(id)*.3),p=at(s),q=at(Math.min(total,s+l));E.stitch(p[0],p[1],q[0],q[1],{c:o.c,w:o.w});s+=l+gap*(.8+hash(id*3)*.4)}};
  E.stem=(pts,o={})=>{const len=o.len??5,{at,total}=walk(pts),seed=o.seed??4,w=o.w??cfg.thread*1.1,off=o.offset??.55;let s=0,i=0;
    while(s<total){const id=seed*89+i++,p=at(s),q=at(Math.min(total,s+len)),d=norm([q[0]-p[0],q[1]-p[1]]),nx=-d[1]*off,ny=d[0]*off;
      E.stitch(p[0]-nx,p[1]-ny,q[0]+nx,q[1]+ny,{c:o.c,w:w*(.92+hash(id)*.16)});s+=len*.5}};
  E.split=(pts,o={})=>{const len=o.len??4.5,{at,total}=walk(pts),seed=o.seed??6;let s=0,i=0;
    while(s<total){const id=seed*71+i++,p=at(s),q=at(Math.min(total,s+len));E.stitch(p[0]+J(id,3)*.3,p[1]+J(id,5)*.3,q[0],q[1],{c:o.c,w:o.w});s+=len*.72}};
  E.knot=(x,y,r=3,o={})=>{const seed=o.seed??(x*7+y*13),w=o.w??Math.max(cfg.thread,r*.75);
    for(let i=0;i<5;i++){const a=i*2.4+hash(seed+i)*.6,b=a+2.1,rr=r*.62;E.stitch(x+Math.cos(a)*rr,y+Math.sin(a)*rr,x+Math.cos(b)*rr,y+Math.sin(b)*rr,{c:o.c,w,lift:.25})}
    E.stitch(x-r*.25,y-r*.1,x+r*.25,y+r*.1,{c:o.c,w:w*1.1,lift:.4})};
  E.cross=(pts,o={})=>{const cell=o.cell??6,p=toPath(pts),seed=o.seed??8;let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;for(const q of pts){minx=Math.min(minx,q[0]);maxx=Math.max(maxx,q[0]);miny=Math.min(miny,q[1]);maxy=Math.max(maxy,q[1])}
    const tmp=document.createElement('canvas').getContext('2d'),r=cell*.42;
    for(let y=Math.floor(miny/cell)*cell;y<maxy;y+=cell){const row=[];for(let x=Math.floor(minx/cell)*cell;x<maxx;x+=cell)if(tmp.isPointInPath(p,x+cell/2,y+cell/2))row.push(x);
      for(const x of row){const cx=x+cell/2,cy=y+cell/2;E.stitch(cx-r,cy+r,cx+r,cy-r,{c:o.c,w:o.w??cell*.3})}
      for(const x of row.slice().reverse()){const cx=x+cell/2,cy=y+cell/2;E.stitch(cx-r,cy-r,cx+r,cy+r,{c:o.c,w:o.w??cell*.3})}}};

  // ---- any logo. L = Logo(window.LOGO) from ../logo/logo.js (or {path:Path2D(evenodd), polys:()=>rings, strokeWidth}).
  // A raster mask of the mark (4 px/unit) answers inside tests fast; rays from the edge find the opposite edge.
  E.mask=(L,res=4)=>{if(L._emask)return L._emask;const n=500*res,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});
    g.setTransform(res,0,0,res,0,0);g.fillStyle='#fff';g.fill(L.path,'evenodd');const d=g.getImageData(0,0,n,n).data;
    return L._emask=(x,y)=>{const i=Math.floor(x*res),j=Math.floor(y*res);return i>=0&&j>=0&&i<n&&j<n&&d[(j*n+i)*4]>127}};
  // distance (units) from a point inside the mark to the nearest edge: chamfer transform of the mask at 2 px/unit
  E.dist=L=>{if(L._edist)return L._edist;const ins=E.mask(L),R=2,n=500*R,D=new Float32Array(n*n),a=1/R,b=Math.SQRT2/R;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)D[j*n+i]=ins((i+.5)/R,(j+.5)/R)?1e9:0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(!D[k])continue;let v=D[k];if(i)v=Math.min(v,D[k-1]+a);if(j){v=Math.min(v,D[k-n]+a);if(i)v=Math.min(v,D[k-n-1]+b);if(i<n-1)v=Math.min(v,D[k-n+1]+b)}D[k]=v}
    for(let j=n-1;j>=0;j--)for(let i=n-1;i>=0;i--){const k=j*n+i;if(!D[k])continue;let v=D[k];if(i<n-1)v=Math.min(v,D[k+1]+a);if(j<n-1){v=Math.min(v,D[k+n]+a);if(i<n-1)v=Math.min(v,D[k+n+1]+b);if(i)v=Math.min(v,D[k+n-1]+b)}D[k]=v}
    return L._edist=(x,y)=>{const i=Math.floor(x*R),j=Math.floor(y*R);return i<0||j<0||i>=n||j>=n?0:D[j*n+i]}};
  const ringLen=r=>{let s=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=Math.hypot(b[0]-a[0],b[1]-a[1])}return s};
  const sampleRing=(r,n)=>{const Ls=[0];for(let i=1;i<=r.length;i++){const a=r[i-1],b=r[i%r.length];Ls.push(Ls[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
    const T=Ls[Ls.length-1],out=[];let j=0;for(let k=0;k<n;k++){const s=k/n*T;while(Ls[j+1]<s)j++;const a=r[j],b=r[(j+1)%r.length],u=(s-Ls[j])/((Ls[j+1]-Ls[j])||1);out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out};
  // edge frame: points every `sp` units round a ring with a smoothed normal pointing into the mark
  E.edge=(L,ring,sp,smooth=1.6)=>{const ins=E.mask(L),n=Math.max(8,Math.round(ringLen(ring)/sp)),P=sampleRing(ring,n),k=Math.max(1,Math.round(smooth/sp));
    let F=P.map((p,i)=>{const a=P[(i-k+n)%n],b=P[(i+k)%n],d=norm([b[0]-a[0],b[1]-a[1]]);return{p,n:[-d[1],d[0]]}});
    let vote=0;for(const f of F)vote+=(ins(f.p[0]+f.n[0]*.9,f.p[1]+f.n[1]*.9)?1:0)-(ins(f.p[0]-f.n[0]*.9,f.p[1]-f.n[1]*.9)?1:0);
    if(vote<0)F.forEach(f=>{f.n=[-f.n[0],-f.n[1]]});return F};
  // distance from an edge point along n until the ray leaves the mark (the opposite edge), up to max
  E.cast=(L,p,n,max)=>{const ins=E.mask(L);let s=.35;while(s<max&&ins(p[0]+n[0]*s,p[1]+n[1]*s))s+=.2;let lo=s-.2,hi=s;
    if(s>=max)return max;for(let i=0;i<5;i++){const m=(lo+hi)/2;ins(p[0]+n[0]*m,p[1]+n[1]*m)?lo=m:hi=m}return(lo+hi)/2};
  // satin that runs along the strokes of a thin logo: from every edge point a stitch crosses the stroke to the opposite
  // edge, so stitch direction follows the stroke and turns at bends and joins. Both edges of a stroke send stitches
  // (each at 2×spacing), which interleave into one column, like zig-zag satin.
  E.strokeSatin=(L,o={})=>{const sw=L.strokeWidth||10,w=o.w??cfg.thread,sp=(o.spacing??.95)*2,cap=o.maxSpan??sw*1.22,seed=o.seed??21;let r=0;
    for(const ring of L.polys()){r++;const F=E.edge(L,ring,sp);F.forEach((f,i)=>{const id=seed*100003+r*4099+i,p=f.p,n=f.n,
        // tilt a little off the normal so the columns aren't combed straight (stitches lean along the stroke)
        tl=(o.slant??.12)+J(id,17)*.12,ca=Math.cos(tl),sa=Math.sin(tl),m=[n[0]*ca-n[1]*sa,n[0]*sa+n[1]*ca],d=E.cast(L,p,m,cap);
        if(d<w*.9)return;let a1=d-w*.4+J(id,5)*.3;const a0=w*.4+J(id,3)*.25;
        // no clean opposite edge (a corner or a join): stop where the ray crosses the medial axis, i.e. once another
        // edge is nearer than our own. Neighbouring strokes then meet on a mitre line and the stitch direction turns there.
        const DT=E.dist(L);let mx=0;for(let s=0;s<d;s+=.5)mx=Math.max(mx,DT(p[0]+m[0]*s,p[1]+m[1]*s));
        if(d>=cap||d>2.24*mx+1.2){let s=w;for(;s<cap;s+=.25){if(DT(p[0]+m[0]*s,p[1]+m[1]*s)<s*.985-.6)break}a1=Math.min(s+.7,sw*(o.fanReach??.62))+J(id,5)*.5}
        if(a1-a0<.5)return;E.stitch(p[0]+m[0]*a0,p[1]+m[1]*a0,p[0]+m[0]*a1,p[1]+m[1]*a1,{c:o.c,w:w*(.9+hash(id)*.2),lift:o.lift})})}};
  // satin border along every ring (outer edges and holes), outer edge exact, width clipped where the shape is narrow
  E.edgeBorder=(L,width=7,o={})=>{const w=o.w??cfg.thread,sp=o.spacing??1.4,seed=o.seed??31;let r=0;
    for(const ring of(o.rings||L.polys())){r++;const F=E.edge(L,ring,sp,o.smooth??2.4);F.forEach((f,i)=>{const id=seed*100003+r*4099+i,p=f.p,n=f.n,
        d=Math.min(width*(1+J(id,7)*.12),E.cast(L,p,n,width*2.2)*.48);if(d<w*.8)return;const a0=w*.42+J(id,3)*.2;
        E.stitch(p[0]+n[0]*d,p[1]+n[1]*d,p[0]+n[0]*a0,p[1]+n[1]*a0,{c:o.c,w:w*(.9+hash(id)*.2),lift:o.lift})})}};
  // the whole logo, digitised the way a machine embroiderer would: thin marks → underlay + satin along the strokes;
  // bold marks → fill (tatami) per part, holes kept, then a padded satin border round every edge. Returns the mode.
  E.logo=(L,o={})=>{const sw=L.strokeWidth||40,thin=o.mode?o.mode==='satin':sw<(o.thinBelow??36),c=o.c||'key',seed=o.seed??1;
    if(thin){E.pad(L.path,o.pad??.55);
      E.fill(L.polys(),{angle:(o.angle??.4)+1.2,spacing:1.5,len:Math.max(4,Math.min(12,sw*.45)),w:cfg.thread*.95,c,seed:seed*7,stagger:.37,lift:-.2});
      E.strokeSatin(L,Object.assign({c,seed:seed*3+20},o.satin));}
    else{const bw=o.border??Math.max(4.5,Math.min(9,sw*.15));
      L.parts.forEach((P,i)=>{const rs=[P.outer,...P.holes];E.pad(P.path,o.pad??.3);
        E.fill(rs,{angle:(o.angle??-.42)+(o.partTurn??0)*i,seed:seed*13+i,len:o.len??16,spacing:o.spacing??1.5});});
      L.parts.forEach((P,i)=>E.edgeBorder(L,bw,{c,seed:seed*5+i,rings:[P.outer,...P.holes]}));}
    return thin?'satin':'fill'};

  // ---- render the queue into the G-buffer, then the material pass
  const drawStitch=(s0,f=1)=>{let s=s0,X1=mix(s.x0,s.x1,f),Y1=mix(s.y0,s.y1,f),L0=Math.hypot(X1-s.x0,Y1-s.y0);if(L0<.05)return;
    const hs=Math.min(L0*.2,s.w*.2),ux=(X1-s.x0)/L0,uy=(Y1-s.y0)/L0;s={...s0,x0:s.x0+ux*hs,y0:s.y0+uy*hs};const x1=X1-ux*hs*(f<1?0:1),y1=Y1-uy*hs*(f<1?0:1),dx=x1-s.x0,dy=y1-s.y0,L=Math.hypot(dx,dy);
    const th=Math.atan2(dy,dx),R=Math.round(127.5+127*Math.cos(2*th)),G=Math.round(127.5+127*Math.sin(2*th)),c=rgb(s.c),v=1+(hash(s.id*3.1)-.5)*.14;
    a.strokeStyle=`rgb(${c[0]*v|0},${c[1]*v|0},${c[2]*v|0})`;a.lineWidth=s.w;a.beginPath();a.moveTo(s0.x0+ux*hs*.3,s0.y0+uy*hs*.3);a.lineTo(X1-ux*hs*.3,Y1-uy*hs*.3);a.stroke();
    gP.strokeStyle=`rgb(${hash(s.id*1.7)*255|0},${hash(s.id*2.9)*255|0},0)`;gP.lineWidth=s.w;gP.beginPath();gP.moveTo(s.x0,s.y0);gP.lineTo(x1,y1);gP.stroke();
    const ex=dx/L,ey=dy/L,lift=s.lift;
    gG.strokeStyle=`rgb(${R},${G},${Math.round(110+lift*60)})`;gG.lineWidth=s.w;gG.beginPath();gG.moveTo(s.x0,s.y0);gG.lineTo(x1,y1);gG.stroke();
    const sh=Math.min(L*.3,s.w*.7);gG.strokeStyle=`rgb(${R},${G},${Math.round(200+lift*55)})`;gG.lineWidth=s.w*.5;gG.beginPath();gG.moveTo(s.x0+ex*sh,s.y0+ey*sh);gG.lineTo(x1-ex*sh,y1-ey*sh);gG.stroke();
    gG.strokeStyle=`rgb(${R},${G},255)`;gG.lineWidth=s.w*.2;gG.beginPath();gG.moveTo(s.x0+ex*sh*1.6,s.y0+ey*sh*1.6);gG.lineTo(x1-ex*sh*1.6,y1-ey*sh*1.6);if(L>sh*3.4)gG.stroke();
    // fibre fuzz: a few loose fibres stray off the stitch (lighter, fine, low) so the thread surface isn't machined
    if(f>=1&&cfg.fuzz>0&&!s.noFuzz){const nh=hash(s.id*7.31)<.38*cfg.fuzz?(hash(s.id*1.9)<.3?2:1):0;
      for(let h=0;h<nh;h++){const hu=hash(s.id*3.7+h),ha=th+(hash(s.id*5.3+h)-.5)*2.6,hl=(.9+hash(s.id*8.1+h)*2.2)*cfg.thread/2.3,
        sx=mix(s.x0,x1,hu)+(-ey)*s.w*(hash(s.id*9.7+h)-.5)*.8,sy=mix(s.y0,y1,hu)+ex*s.w*(hash(s.id*9.7+h)-.5)*.8,
        hx=sx+Math.cos(ha)*hl,hy=sy+Math.sin(ha)*hl,bx=(sx+hx)/2+Math.cos(ha+1.57)*hl*.3*(hash(s.id+h)-.5),by=(sy+hy)/2+Math.sin(ha+1.57)*hl*.3*(hash(s.id+h)-.5);
        const lc=c.map(x=>Math.min(255,x*1.18+22));a.globalAlpha=.55;a.strokeStyle=`rgb(${lc[0]|0},${lc[1]|0},${lc[2]|0})`;a.lineWidth=.32;
        a.beginPath();a.moveTo(sx,sy);a.quadraticCurveTo(bx,by,hx,hy);a.stroke();a.globalAlpha=1;
        const HR=Math.round(127.5+127*Math.cos(2*ha)),HG=Math.round(127.5+127*Math.sin(2*ha));gG.strokeStyle=`rgb(${HR},${HG},120)`;gG.lineWidth=.32;
        gG.beginPath();gG.moveTo(sx,sy);gG.quadraticCurveTo(bx,by,hx,hy);gG.stroke()}}};
  E.sew=(t,o={})=>{const k=o.k??1,n=canvas.width,q=n/U,Q=E.queue,N=Q.length;
    let cnt=o.count??(o.progress??1)*N;cnt=Math.max(0,Math.min(N,cnt));const full=Math.floor(cnt),part=cnt-full;
    for(const g of[a,gG,gR,gP])g.setTransform(q,0,0,q,0,0);gP.fillStyle='#808080';gP.fillRect(0,0,U,U);gP.lineCap='round';
    a.fillStyle=cfg.ground;a.fillRect(0,0,U,U);for(const op of E.flatOps)op(a);
    gG.fillStyle='rgb(128,128,0)';gG.fillRect(0,0,U,U);
    a.lineCap=gG.lineCap='round';
    // needle holes left by stitches not (or no longer) sewn
    if(o.holes){a.fillStyle=`rgba(40,34,28,${.35*o.holes})`;for(let i=full;i<N;i++){const s=Q[i];if(s.pad)continue;for(const[x,y]of[[s.x0,s.y0],[s.x1,s.y1]]){a.beginPath();a.arc(x,y,.42,0,7);a.fill()}}}
    const pads=[];let last=null;const SC=window.Score&&window.Score.on&&!o.silent?window.Score:null,act={};
    if(SC&&!o.groups&&o.progress==null&&cnt>0&&cnt<N){const s=Q[Math.min(N-1,full)];SC.mark('sew',cnt/N,{x:mix(s.x0,s.x1,part)/500,y:mix(s.y0,s.y1,part)/500,len:.6,kind:'stroke'})}
    E._glen=g=>{E._gl=E._gl&&E._gl.N===N?E._gl:{N};if(E._gl[g]==null){let L=0;for(const s of Q)if(s.g===g&&!s.pad)L+=Math.hypot(s.x1-s.x0,s.y1-s.y0);E._gl[g]=Math.min(500,L*.05)}return E._gl[g]};
    if(o.groups){ // per-group progress: stitch i of group g is sewn when p_g*n_g > its rank; ungrouped stitches follow count
      if(E._gN!==N){E._gN=N;const cnt0={};E._rank=Q.map(s=>s.g!=null?(cnt0[s.g]=(cnt0[s.g]||0)+1)-1:-1);E._gcount=cnt0}
      let busy=cnt<N&&cnt>0;
      for(let i=0;i<N;i++){const s=Q[i],gp=s.g!=null?o.groups[s.g]:undefined;
        const v=gp===undefined?Math.max(0,Math.min(1,cnt-i)):Math.max(0,Math.min(1,gp*E._gcount[s.g]-E._rank[i]));
        if(gp!==undefined&&gp>0&&gp<1)busy=true;
        if(v<=0){if(o.holes&&!s.pad&&gp!==undefined){a.fillStyle=`rgba(40,34,28,${.35*o.holes})`;for(const[x,y]of[[s.x0,s.y0],[s.x1,s.y1]]){a.beginPath();a.arc(x,y,.42,0,7);a.fill()}}continue}
        if(s.pad){pads.push(s);continue}drawStitch(s,v);if(v<1||!last||last[1]>=1)last=[s,v];if(SC&&gp!==undefined&&(v<1||!act[s.g]||act[s.g][1]>=1))act[s.g]=[s,v]}
      if(SC)for(const g in o.groups){const p=o.groups[g],h=act[g];if(!(g in E._gcount))continue;      // kits/score.js: the needle's own place, per group
        const x=h?mix(h[0].x0,h[0].x1,h[1]):250,y=h?mix(h[0].y0,h[0].y1,h[1]):250;SC.mark('sew:'+g,p,{x:x/500,y:y/500,len:E._glen(g)/500,kind:'stroke'})}
      if(!busy)last=null;
    }else{
    for(let i=0;i<full;i++){const s=Q[i];if(s.pad){pads.push(s);continue}drawStitch(s);last=[s,1]}
    if(full<N&&!Q[full].pad&&part>0){drawStitch(Q[full],part);last=[Q[full],part]}}
    // needle: steel, rides above the cloth; thread runs from its eye back to the last hole
    if(o.needle&&last&&(o.groups||cnt<N)){const[s,f]=last,tx=mix(s.x0,s.x1,f),ty=mix(s.y0,s.y1,f),ang=o.needleAng??(-1.05+Math.sin(t*9)*.08),L=o.needleLen??78,lift=o.needleLift??(1-Math.abs(Math.sin(cnt*.9)))*6;
      const hx=tx+Math.cos(ang)*L,hy=ty+Math.sin(ang)*L-lift;const th=ang,R=Math.round(127.5+127*Math.cos(2*th)),G=Math.round(127.5+127*Math.sin(2*th));
      // thread from eye: pulled taut as the stitch completes
      const sag=(1-f)*14+2,mx=(hx+tx)/2+10,my=(hy+ty)/2+sag;a.strokeStyle=col(s.c);a.lineWidth=s.w*.9;a.beginPath();a.moveTo(hx-2,hy+2);a.quadraticCurveTo(mx,my,tx,ty);a.stroke();
      gG.strokeStyle=`rgb(128,200,230)`;gG.lineWidth=s.w*.9;gG.beginPath();gG.moveTo(hx-2,hy+2);gG.quadraticCurveTo(mx,my,tx,ty);gG.stroke();
      for(const[w,b,cc]of[[3.6,150,'#c7c9ce'],[1.8,255,'#c7c9ce']]){a.strokeStyle=cc;a.lineWidth=w;a.beginPath();a.moveTo(tx,ty-lift*.3);a.lineTo(hx,hy);a.stroke();
        gG.strokeStyle=`rgb(${R},${G},${b})`;gG.lineWidth=w;gG.beginPath();gG.moveTo(tx,ty-lift*.3);gG.lineTo(hx,hy);gG.stroke()}}
    // relief: thread height + padding, then two blurs (stitch dome + cloth pull)
    gR.setTransform(1,0,0,1,0,0);gR.globalCompositeOperation='source-over';gR.drawImage(MG,0,0);gR.setTransform(q,0,0,q,0,0);
    gR.globalCompositeOperation='lighter';for(const p of pads){const v=Math.round(p.amt*70);gR.fillStyle=`rgb(0,0,${v})`;gR.fill(p.pad,'evenodd')}gR.globalCompositeOperation='source-over';
        for(const[g,r]of[[gS,1.3],[gL,13]]){g.setTransform(1,0,0,1,0,0);g.filter='none';g.fillStyle='#000';g.fillRect(0,0,n,n);g.filter=`blur(${r*q}px)`;g.drawImage(MR,0,0);g.filter='none'}
    gl.viewport(0,0,n,n);[MA,MG,MS,ML,MP].forEach((c,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,c)});
    gl.uniform1f(un('k'),k);gl.uniform1f(un('tws'),cfg.thread/1.5);gl.uniform1f(un('px'),1/n);gl.uniform1f(un('sheen'),cfg.sheen);gl.uniform1f(un('weave'),cfg.weave);gl.uniform1f(un('pucker'),cfg.pucker);gl.uniform1f(un('fuzz'),cfg.fuzz);
    gl.uniform3fv(un('Fab'),hex(cfg.fabric));gl.uniform3fv(un('Gr'),hex(cfg.ground));gl.uniform3fv(un('Met'),hex(col(cfg.metal)));gl.uniform3fv(un('Lt'),cfg.light);
    gl.drawArrays(gl.TRIANGLES,0,3)};
  E.count=()=>E.queue.length;
  return E};
})();
