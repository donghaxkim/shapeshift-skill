// Ink brush kit: sumi-e / East Asian brush ink in code.
// Two parts, like the real craft:
//   1. MARKS — you paint: every mark is a loaded brush. IB.stroke() drags N bristles along a spine: pressure swells and
//              tapers the width, each bristle carries its own ink load that runs out (dry-brush "flying white", 飛白),
//              blunt pressed starts pool ink, tapered exits leave a point. Washes, dots, enso and a carved seal too.
//   2. SOAK  — IB.soak(t,{k,soak}) lets the ink sink into xuan paper: long paper fibres wick a feathered halo out of
//              wet marks (not a blur), wet washes dry with a darker rim, diluted ink granulates, the seal paste
//              prints patchy on the paper's tooth.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of its inputs (seeded).
//
// const IB = InkBrush(canvas, {paper:'#f0e8d6', ink:'#121214', seal:'#c4371f'});
// IB.begin()                          blank sheet (no ink)
// IB.flat(shape, ink=1, water=0)      flat fill (the clean logo at k=0, or a ghost underlay)
// IB.stroke(pts, o)                   one brush stroke along a polyline (spline through pts). o: see below
// IB.wash(shape, o)                   diluted, very wet ink laid flat (dries with a rim, granulates)
// IB.dot(x,y,r,o)                     one pressed dab
// IB.enso(cx,cy,r,o)                  the zen circle: one stroke, blunt start, runs dry, sharp release
// IB.seal(x,y,size,o)                 carved red seal stamp (text or a carve(g,s) callback), o.p = how far pressed
// IB.clip(shape) / IB.unclip()        restrict marks to a shape (keep a logo silhouette exact)
// IB.rough(pts, amp, seed)            polygon → hand-cut polygon (edges wander by ±amp units)
// IB.brushT(t,t0,t1)                  0..1 progress at brush speed (slow entry, fast middle, slow exit)
// IB.soak(t,{k,soak})                 render. k: 0 = clean flat digital, 1 = ink on paper. soak: 0..1 how far the
//                                     ink has bled into the fibres (animate up after strokes land).
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k, ss=x=>{x=cl(x);return x*x*(3-2*x)};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const h2=(x,y)=>hash(x*157.31+y*311.77+.13);
const vn=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  return mix(mix(h2(ix,iy),h2(ix+1,iy),sx),mix(h2(ix,iy+1),h2(ix+1,iy+1),sx),sy)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};

// densify a polyline with Catmull-Rom, then resample uniformly by arc length
function spline(pts,step){
  const d=[],n=pts.length;
  if(n<2)return{P:[pts[0]],L:0};
  for(let i=0;i<n-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(n-1,i+2)];
    const m=Math.max(2,Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/step*2));
    for(let j=0;j<m;j++){const t=j/m,t2=t*t,t3=t2*t,f=k=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);d.push([f(0),f(1)])}}
  d.push(pts[n-1]);
  const P=[d[0]];let acc=0,need=step;
  for(let i=1;i<d.length;i++){let a=d[i-1];const b=d[i];let seg=Math.hypot(b[0]-a[0],b[1]-a[1]);
    while(acc+seg>=need){const r=(need-acc)/seg;a=[mix(a[0],b[0],r),mix(a[1],b[1],r)];P.push(a);seg=Math.hypot(b[0]-a[0],b[1]-a[1]);acc=0;need=step}
    acc+=seg}
  return{P,L:(P.length-1)*step};
}
// pressure along the stroke (0..1 of max width)
function profile(u,start,end,sd){
  const a=start==='blunt'?.74+.26*ss(u/.09)+.1*Math.exp(-Math.pow((u-.025)/.03,2)):start==='sharp'?.06+.94*ss(u/.2):1;
  const b=end==='taper'?1-.93*ss((u-.6)/.4):end==='flick'?1-.96*ss((u-.82)/.18):end==='blunt'?1-.18*ss((u-.94)/.06):1;
  return a*b*(1+.14*(vn(u*3.3+sd*7.1,sd)-.5));
}

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,soak,sd,fibAmt,px;uniform vec3 P,I,R;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.03+7.)*.3+v(p*4.1+3.)*.2;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// a paper fibre: a contour line of stretched noise = a long thin wandering strand
float strand(vec2 q,float a,vec2 sc,float w){vec2 p=rot(a)*q*sc;float n=v(p)*.65+v(p*2.3+3.1)*.35;return 1.-smoothstep(0.,w,abs(n-.5));}
void main(){vec2 q=u*500.;
 float pulp=fb(q*.55)*.55+fb(q*.07+9.)*.45;                       // cloudy formation of the sheet
 float fl=0.;fl=max(fl,strand(q,.35,vec2(.022,.38),.035));fl=max(fl,strand(q+31.,1.95,vec2(.03,.45),.03));
 fl=max(fl,strand(q+77.,-.9,vec2(.018,.33),.03));fl=max(fl,strand(q+13.,2.75,vec2(.026,.5),.03));
 fl*=smoothstep(.25,.65,v(q*.03+4.))*.8+.2;                         // long fibres, in clumps
 float hair=max(strand(q*2.2,.6,vec2(.05,.7),.05),strand(q*2.2+5.,2.25,vec2(.05,.7),.05))*(.5+.5*v(q*.2));  // short hairs
 float wick=max(fl,hair*.75);
 // ink follows the fibres a little: tiny displacement of every mark
 vec2 d=(vec2(v(q*.9),v(q*.9+19.))-.5)*1.3*k/500.+(vec2(v(q*3.1+2.),v(q*3.1+8.))-.5)*.5*k/500.;
 vec3 c0=texture2D(m,u+d).rgb;float ink=c0.r,wet=c0.g,seal=c0.b;
 // bleed: wet ink nearby wicks out along the fibres (feathered halo, only where there are fibres)
 float halo=0.,avg=0.,rmax=(.8+7.*soak)*k;
 for(int i=0;i<12;i++){float a=float(i)*.5236+.26*mod(float(i),2.);float r=rmax*(.3+.35*mod(float(i),3.));
   vec3 s=texture2D(m,u+d+vec2(cos(a),sin(a))*r/500.).rgb;halo=max(halo,s.r*(.3+.7*s.g)*(1.-.75*r/(rmax+1e-3)));
   avg+=texture2D(m,u+d+vec2(cos(a),sin(a))*(1.5+4.5*soak)*k/500.).r;}
 avg/=12.;
 float spread=halo*(.12+.88*wick)*(.35+.65*soak)*k*(.8+.4*v(q*.7));
 float a=max(ink,spread*.62);
 a+=max(0.,ink-avg)*(.35+wet)*1.1*k*(.4+.6*soak);                  // pigment pushed to the drying edge (rim)
 float dil=smoothstep(.02,.18,a)*(1.-smoothstep(.5,.92,a));        // diluted ink granulates and mottles
 a*=mix(1.,(.62+.62*fb(q*1.7+sd)*(.5+.6*pulp)+(h(q*1.3)-.5)*.16)*(.72+.56*fb(q*.035+sd+2.)),dil*k);
 a*=1.-k*fibAmt*.08*fl*(1.-smoothstep(.9,1.2,ink));               // fibres resist ink a little
 a=clamp(a,0.,1.);
 float dens=mix(a,1.-pow(1.-a,1.5),k);
 vec3 paper=mix(vec3(1.),P+(pulp-.5)*.055+fl*.012*fibAmt+hair*.006-(1.-v(q*.9))*.012+(h(q*1.7)-.5)*.014,k);
 vec3 Ik=mix(vec3(0.),I,k);
 vec3 tone=mix(vec3(1.),mix(vec3(.58,.57,.55),Ik,smoothstep(.15,.95,a)),dens);   // diluted sumi reads warm-grey
 vec3 c=paper*tone;
 c+=(fb(q*.32+5.)-.5)*.035*dens*k*smoothstep(.7,1.,a);            // dried loaded ink: faint sheen/variance
 // seal paste: rough-edged, patchy where the paper's tooth didn't take it
 vec2 ds=d*1.6+(vec2(v(q*1.6+3.),v(q*1.6+44.))-.5)*1.4*k/500.;
 float sv=texture2D(m,u+ds).b;
 float sc=smoothstep(.36,.64,sv+((fb(q*1.2+sd*3.)-.5)*.5+(h(q)-.5)*.18)*k*step(.02,sv));sc=mix(sv,sc,k);
 float tooth=smoothstep(.6,.82,fb(q*2.4+11.)*.7+pulp*.35)*.6+smoothstep(.66,.86,fb(q*.21+4.))*.45+smoothstep(.75,.95,h(q*.9))*.25;
 sc*=1.-k*clamp(tooth,0.,1.);
 vec3 Rk=R*mix(1.,.93+.12*fb(q*.5),k);
 c=mix(c,Rk*mix(vec3(1.),paper,.25*k)*(1.-.25*dens),sc);
 gl_FragColor=vec4(c,1);}`;

window.InkBrush=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas'),g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f0e8d6',ink:'#121214',seal:'#c4371f',fibre:1},opts);
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const un=n=>gl.getUniformLocation(pg,n);
  const IB={g,U,cfg,hash,noise:vn};
  // ink map: R = sumi (black ink amount), G = water (how wet: drives bleed and rims), B = seal paste
  const col=(ink,water,ch)=>{const r=Math.round(cl(ink)*255),w=Math.round(cl(water)*255);return ch==='seal'?`rgb(0,${w},${r})`:`rgb(${r},${w},0)`};
  IB.resize=n=>{canvas.width=canvas.height=M.width=M.height=n};
  IB.begin=()=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,U,U);g.globalCompositeOperation='lighter'};
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  IB.path=toPath;
  IB.clip=s=>{g.save();g.clip(toPath(s))};IB.unclip=()=>g.restore();
  IB.flat=(s,ink=1,water=0,ch)=>{g.fillStyle=col(ink,water,ch);g.fill(toPath(s))};
  // hand-cut polygon: each edge walked in 1.5-unit steps, offset by 1/f noise (±amp units)
  IB.rough=(pts,amp=.8,seed=1)=>{const out=[],n=pts.length;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L,m=Math.ceil(L/1.5);
      for(let j=0;j<m;j++){const u=j/m,s=(i*1000+j*1.5)*1,e=amp*((vn(s*.05+seed,seed)-.5)*1.4+(vn(s*.4+seed*3,seed+2)-.5)*.6)*Math.min(1,Math.min(u,1-u)*L/4+.15);out.push([mix(a[0],b[0],u)+nx*e,mix(a[1],b[1],u)+ny*e])}}return out};
  // brush speed: slow entry, fast middle, slow exit (velocity ∝ 1−cos)
  IB.brushT=(t,t0,t1)=>{const u=cl((t-t0)/(t1-t0));return .2*u+.8*(u-Math.sin(2*Math.PI*u)/(2*Math.PI))};

  // ONE BRUSH STROKE.
  //  w: max width (units)  p: 0..1 how far the brush has travelled (draw-on)  seed
  //  start: 'blunt' (pressed, hidden tip, pools) | 'sharp' (touches down on its tip) | 'none'
  //  end:   'taper' (lifts to a point) | 'flick' (late quick lift) | 'blunt' (stops, pools) | 'none'
  //  load: ink on the brush 0..1   dry: how fast it runs dry (0 wet … 1 bone-dry flying white)
  //  water: wetness 0..1 (bleed/rim)   tone: ink concentration 0..1 (1 = black, .3 = grey wash stroke)
  //  side: 0 = pts is the centre line; 1/−1 = pts is one edge and the bristles fan out to the left/right
  //  bristles: count (default from w)   press(u): custom pressure profile   ink: 'sumi' | 'seal' (red)
  IB.stroke=(pts,o={})=>{const w=o.w??20,sd=o.seed??1,load=o.load??1,dry=o.dry??.35,water=o.water??.35,tone=o.tone??1,side=o.side??0,
      start=o.start||'blunt',end=o.end||'taper',ch=o.ink||'sumi',n=o.bristles??Math.round(Math.max(14,Math.min(90,w*1.6))),p=cl(o.p??1);
    const S=spline(pts,1),P=S.P,N=P.length;if(N<2)return;const upto=Math.floor((N-1)*p);if(upto<1)return;
    const press=o.press||(u=>profile(u,start,end,sd)),W=[],T=[];
    for(let i=0;i<N;i++){const a=P[Math.max(0,i-2)],b=P[Math.min(N-1,i+2)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;T.push([(b[0]-a[0])/L,(b[1]-a[1])/L]);W.push(w*press(i/(N-1)))}
    g.lineCap='butt';g.lineJoin='round';
    const dryK=Math.min(1,dry*1.6);
    for(let j=0;j<n;j++){const hj=hash(sd*91+j*7.3),hk=hash(sd*13+j*3.9),oj=-1+2*(j+.5)/n+(hj-.5)*1.3/n,ao=Math.abs(oj);
      const Lj=load*(1-.38*ao*ao)*(.82+.36*hk),bw0=3.4/n,c0=.44*tone;
      let run=[],ra=-1;
      const flush=()=>{if(run.length>1){g.strokeStyle=col(c0*(ra===.01?.9:ra),water*(.5+.5*ra),ch);let lw=0;for(const r of run)lw+=r[2];g.lineWidth=Math.max(.45,lw/run.length);
          g.beginPath();g.moveTo(run[0][0],run[0][1]);for(let i=1;i<run.length;i++)g.lineTo(run[i][0],run[i][1]);g.stroke()}run=[]};
      for(let i=0;i<=upto;i++){const u=i/(N-1),s=i,wi=W[i];
        // ink left in this bristle: depletes along the stroke, faster at the edges and in the fast middle
        const R=W[upto]*.5,R0=W[0]*.55,f=((p<1&&i>upto-R)?Math.sqrt(Math.max(0,1-Math.pow((i-upto+R)/R,2))):1)*((start==='blunt'&&i<R0)?Math.sqrt(Math.max(.04,1-Math.pow((R0-i)/R0,2))):1);   // rounded wet head while the brush is still moving
        const dep=dry*(.62*u+.55*Math.pow(Math.sin(Math.PI*u),2))*(.75+.5*hj)*(1+.8*ao);
        const streak=vn(oj*7.5+sd*3.1,s*.011+sd)*.65+vn(oj*16+sd,s*.03)*.35,fine=vn(j*7.31,s*.09);
        let ink=Lj-dep+(streak-.5)*1.25*dryK+(fine-.5)*.15*dryK;
        if(ao>press(u)*1.05+.15||ao>f*1.02)ink=0;                      // light pressure lifts the outer hairs; round head/start                      // light pressure: outer hairs lift off
        // a bristle running dry doesn't vanish at once: it scratches a hairline first (the texture inside flying white)
        const hairline=ink<=.2&&ink>.2-.32*dryK&&vn(j*2.9+sd,s*.05)>.35;
        const a=ink>.2?cl(.55+ink*.7):hairline?.5:0;
        const off=side?(side*((oj+1)/2)*wi):(oj*wi/2);
        const wan=(vn(j*3.7+sd,s*.018)-.5)*wi*.07+(vn(j*1.3,s*.09+sd)-.5)*.5;
        const x=P[i][0]-T[i][1]*(off+wan),y=P[i][1]+T[i][0]*(off+wan),bw=hairline?.4:Math.max(.5,wi*bw0*(.75+.5*hk));
        if(a<=0){if(run.length)flush();ra=-1;continue}
        const qa=hairline?.01:Math.round(a*8)/8;
        if(ra>=0&&(qa!==ra||run.length>12)){const last=run[run.length-1];flush();run.push(last)}
        ra=qa;run.push([x,y,bw])}
      flush()}
    // ink pooled where the brush pressed and paused (wet, dark-rimmed when it dries)
    const pool=(i,r,amt)=>{const c=P[i],n2=18;g.fillStyle=col(amt*tone,Math.min(1,water+.35),ch);g.beginPath();
      for(let k=0;k<n2;k++){const an=k/n2*Math.PI*2,rr=r*(1+.18*(vn(k*.7+sd,sd*2)-.5));g[k?'lineTo':'moveTo'](c[0]+Math.cos(an)*rr*1.15-T[i][0]*r*.1,c[1]+Math.sin(an)*rr)}g.fill()};
    if(start==='blunt'&&dry<.6)pool(Math.min(upto,Math.round(N*.025)),W[Math.round(N*.025)]*.36,.3*load*(1-dry/.6));
    if(end==='blunt'&&upto>=N-2)pool(N-1-Math.round(N*.02),W[N-1]*.4,.45*load);
  };
  IB.wash=(s,o={})=>{const tone=o.tone??.22,water=o.water??.9,sd=o.seed??1,pth=toPath(o.rough===false?s:IB.rough(s,o.amp??1.6,sd));
    g.fillStyle=col(tone*.75,water,o.ink);g.fill(pth);
    // uneven loading: a few overlapping wet passes with soft irregular edges
    g.save();g.clip(pth);for(let i=0;i<5;i++){const x=hash(sd*5+i)*500,y=hash(sd*9+i*2)*500,r=50+hash(sd+i)*90;IB.dot(x,y,r,{tone:tone*.12,water:water*.25,seed:sd*11+i,ink:o.ink,squash:.6+hash(i)*.6})}g.restore()};
  IB.dot=(x,y,r,o={})=>{const sd=o.seed??1,n=26;g.fillStyle=col(o.tone??1,o.water??.6,o.ink);g.beginPath();
    for(let k=0;k<n;k++){const an=k/n*Math.PI*2,rr=r*(1+.22*(vn(k*.5+sd,sd)-.5)+.06*(hash(sd*7+k)-.5));g[k?'lineTo':'moveTo'](x+Math.cos(an)*rr,y+Math.sin(an)*rr*(o.squash??.9))}g.fill()};
  IB.enso=(cx,cy,r,o={})=>{const a0=o.a0??2.2,sw=o.sweep??5.65,n=48,pts=[];
    for(let i=0;i<=n;i++){const u=i/n,a=a0-sw*u,rr=r*(1+.035*Math.sin(u*5+1)+(o.drift??-.04)*u);pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr])}
    IB.stroke(pts,Object.assign({w:r*.28,start:'blunt',end:'taper',dry:.75,load:1,water:.4},o))};
  // carved seal. size in units. o.text: 1–4 characters (2×2 for 4), o.carve(g,s): draw your own carving (in black on a
  // s×s square), o.style: 'baiwen' (white carved into red, default) | 'zhuwen' (red characters + frame), o.p 0..1 pressed,
  // o.rot (rad), o.seed
  IB.seal=(x,y,s,o={})=>{const p=cl(o.p??1);if(p<=0)return;const sd=o.seed??3,q=M.width/U,px=Math.ceil(s*q*1.2),c=document.createElement('canvas');c.width=c.height=px;
    const h=c.getContext('2d');h.setTransform(q,0,0,q,px/2,px/2);const half=s/2,edge=[];
    for(const[a,b]of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])for(let i=0;i<12;i++){const u=i/12;
      edge.push([mix(a[0],b[0],u)*half+(hash(sd*31+edge.length)-.5)*s*.018,mix(a[1],b[1],u)*half+(hash(sd*17+edge.length)-.5)*s*.018])}
    const ep=toPath(edge),style=o.style||'baiwen';h.fillStyle='#000';
    h.font=`900 ${s*(o.text&&o.text.length>1?.4:.66)}px "Noto Serif CJK SC","Noto Serif CJK JP",serif`;h.textAlign='center';h.textBaseline='middle';
    const glyphs=()=>{if(o.carve){h.save();h.translate(-half,-half);o.carve(h,s);h.restore();return}
      const t=[...(o.text||'印')];if(t.length===1)h.fillText(t[0],0,s*.02);else{const cols=t.length>2?2:1,rows=Math.ceil(t.length/cols);
        // vertical columns, read right-to-left
        t.forEach((ch,i)=>{const cc=Math.floor(i/rows),rr=i%rows;h.fillText(ch,(cols===1?0:(cc?-1:1)*s*.21),(rr-(rows-1)/2)*s*.42+s*.01)})}};
    if(style==='baiwen'){h.fillStyle='#fff';h.fill(ep);h.globalCompositeOperation='destination-out';glyphs();
      for(let i=0;i<5;i++){h.beginPath();h.arc((hash(sd+i)-.5)*s*.95,(hash(sd*3+i)-.5)*s*.95,s*.008+hash(sd*7+i)*s*.012,0,7);h.fill()}}  // chips
    else{h.fillStyle='#fff';h.strokeStyle='#fff';h.lineWidth=s*.07;h.stroke(ep);glyphs()}
    // tint the carving into the seal channel (B), pressed amount p
    const c2=document.createElement('canvas');c2.width=c2.height=px;const h3=c2.getContext('2d');h3.drawImage(c,0,0);h3.globalCompositeOperation='source-in';h3.fillStyle=`rgb(0,0,${Math.round(255*p)})`;h3.fillRect(0,0,px,px);
    g.save();g.translate(x,y);g.rotate(o.rot??-.02);const sc=1+(1-ss(p))*.06;g.scale(sc,sc);g.drawImage(c2,-px/q/2,-px/q/2,px/q,px/q);g.restore()};

  // render: the ink sinks into the paper
  IB.soak=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('soak'),o.soak??1);gl.uniform1f(un('sd'),o.seed??0);gl.uniform1f(un('fibAmt'),cfg.fibre);gl.uniform1f(un('px'),canvas.width);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('I'),hex(cfg.ink));gl.uniform3fv(un('R'),hex(cfg.seal));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  IB.process=IB.soak;
  return IB};
})();
