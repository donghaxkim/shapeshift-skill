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
// IB.lift(draw,amt)                 take ink off (reserved paper, white spatter) where draw(g) paints
// IB.trim(shape,d,fn)                paint fn() freely, then shave only what overshoots the shape by more than d units
// IB.plan(L) / IB.paintPlan(L,plan,t,o)  any logo: medial-axis strokes (one per strut/ring/bar), painted in order
// IB.clip(shape) / IB.unclip()        hard clip (avoid for logos: it hides the strokes' own edges)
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
  const d=[],n=pts.length,dim=pts[0]&&pts[0].length>2?3:2;
  if(n<2)return{P:[pts[0]],L:0};
  for(let i=0;i<n-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(n-1,i+2)];
    const m=Math.max(2,Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/step*2));
    for(let j=0;j<m;j++){const t=j/m,t2=t*t,t3=t2*t,f=k=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);d.push(dim>2?[f(0),f(1),mix(p1[2],p2[2],t)]:[f(0),f(1)])}}
  d.push(pts[n-1]);
  const P=[d[0]];let acc=0,need=step;
  for(let i=1;i<d.length;i++){let a=d[i-1];const b=d[i];let seg=Math.hypot(b[0]-a[0],b[1]-a[1]);
    while(acc+seg>=need){const r=(need-acc)/seg;a=dim>2?[mix(a[0],b[0],r),mix(a[1],b[1],r),mix(a[2],b[2],r)]:[mix(a[0],b[0],r),mix(a[1],b[1],r)];P.push(a);seg=Math.hypot(b[0]-a[0],b[1]-a[1]);acc=0;need=step}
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
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,soak,sd,fibAmt,px,reach;uniform vec3 P,I,R,P0,I0;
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
 float halo=0.,avg=0.,avs=0.,rmax=(.8+7.*soak)*k*reach;
 for(int i=0;i<12;i++){float a=float(i)*.5236+.26*mod(float(i),2.);float r=rmax*(.3+.35*mod(float(i),3.));
   vec3 s=texture2D(m,u+d+vec2(cos(a),sin(a))*r/500.).rgb;halo=max(halo,s.r*(.3+.7*s.g)*(1.-.75*r/(rmax+1e-3)));
   avg+=texture2D(m,u+d+vec2(cos(a),sin(a))*(2.5+4.5*soak)*k*reach/500.).r;
   avs+=texture2D(m,u+d+vec2(cos(a),sin(a))*1.1*k/500.).r;}
 avg/=12.;avs/=12.;
 float spread=halo*(.12+.88*wick)*(.35+.65*soak)*k*(.8+.4*v(q*.7));
 float a=max(ink,spread*.62);
 a+=max(0.,mix(ink,avs,.8)-avg)*(.2+wet)*.9*k*(.4+.6*soak);         // (stroke-scale, not hair-scale)                  // pigment pushed to the drying edge (rim)
 float dil=smoothstep(.02,.18,a)*(1.-smoothstep(.5,.92,a));        // diluted ink granulates and mottles
 a*=mix(1.,(.62+.62*fb(q*1.7+sd)*(.5+.6*pulp)+(h(q*1.3)-.5)*.16)*(.72+.56*fb(q*.035+sd+2.)),dil*k);
 a*=1.-k*fibAmt*.08*fl*(1.-smoothstep(.9,1.2,ink));               // fibres resist ink a little
 a=clamp(a,0.,1.);
 float dens=mix(a,1.-pow(1.-a,1.5),k);
 vec3 paper=mix(P0,P+(pulp-.5)*.055+fl*.012*fibAmt+hair*.006-(1.-v(q*.9))*.012+(h(q*1.7)-.5)*.014,k);
 vec3 Ik=mix(I0,I,k);
 // dark ink multiplies into the paper (diluted sumi reads warm-grey); a light ink on a dark/coloured paper
 // (white gofun on indigo, Exa) lays on top like body colour: same tone logic, mixed instead of multiplied
 float lightInk=step(dot(P,vec3(.3,.59,.11))+.05,dot(I,vec3(.3,.59,.11)));
 vec3 dilC=vec3(.58,.57,.55)*mix(vec3(1.),I*1.6+.2,.25);
 vec3 tone=mix(vec3(1.),mix(dilC,Ik,smoothstep(.3,1.,a)),dens);
 vec3 c=mix(paper*tone,mix(paper,mix(mix(paper,Ik,.55),Ik,smoothstep(.15,.95,a)),dens),max(lightInk,1.-k));
 c+=(fb(q*.32+5.)-.5)*.035*dens*k*smoothstep(.7,1.,a);            // dried loaded ink: faint sheen/variance
 // seal paste: rough-edged, patchy where the paper's tooth didn't take it
 vec2 ds=d*.8+(vec2(v(q*1.6+3.),v(q*1.6+44.))-.5)*.7*k/500.;
 float sv=texture2D(m,u+ds).b;
 float sc=smoothstep(.36,.64,sv+((fb(q*1.2+sd*3.)-.5)*.3+(h(q)-.5)*.1)*k*step(.02,sv));sc=mix(sv,sc,k);
 float tooth=smoothstep(.6,.82,fb(q*2.4+11.)*.7+pulp*.35)*.6+smoothstep(.66,.86,fb(q*.21+4.))*.45+smoothstep(.75,.95,h(q*.9))*.25;
 sc*=1.-k*clamp(tooth,0.,1.);
 vec3 Rk=R*mix(1.,.93+.12*fb(q*.5),k);
 c=mix(c,Rk*mix(vec3(1.),paper,.25*k)*(1.-.25*dens),sc);
 gl_FragColor=vec4(c,1);}`;

window.InkBrush=function(canvas,opts={}){
  const U=500,M=document.createElement('canvas'),G0=M.getContext('2d');let g=G0;
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f0e8d6',ink:'#121214',seal:'#c4371f',fibre:1,flatPaper:'#ffffff',flatInk:'#000000'},opts);
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const un=n=>gl.getUniformLocation(pg,n);
  const IB={g:G0,U,cfg,hash,noise:vn};
  // ink map: R = sumi (black ink amount), G = water (how wet: drives bleed and rims), B = seal paste
  const col=(ink,water,ch)=>{const r=Math.round(cl(ink)*255),w=Math.round(cl(water)*255);return ch==='seal'?`rgb(0,${w},${r})`:`rgb(${r},${w},0)`};
  IB.resize=n=>{canvas.width=canvas.height=M.width=M.height=n};
  IB.begin=()=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,U,U);g.globalCompositeOperation='lighter'};
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  IB.path=toPath;
  IB.clip=s=>{g.save();g.clip(toPath(s))};IB.unclip=()=>g.restore();
  // TRIM. IB.trim(shape, d, fn): fn() paints marks on a separate layer; anything more than d units outside the shape
  // (Path2D filled evenodd, or a polygon) is removed, then the layer is added to the ink map. Not a clip of the
  // fill: the strokes' own edges still make the silhouette wherever they fall inside the margin — the trim only
  // takes off overshoot (stroke ends past a corner, hairs crossing into a hole), so corners and holes stay exact.
  let TL=null;
  IB.trim=(s,d,fn)=>{if(!TL){TL=document.createElement('canvas')}if(TL.width!==M.width||TL.height!==M.height){TL.width=M.width;TL.height=M.height}
    const tg=TL.getContext('2d'),q=M.width/U,G=g;tg.setTransform(1,0,0,1,0,0);tg.globalCompositeOperation='source-over';tg.clearRect(0,0,TL.width,TL.height);
    tg.fillStyle='#000';tg.fillRect(0,0,TL.width,TL.height);tg.setTransform(q,0,0,q,0,0);tg.globalCompositeOperation='lighter';
    g=tg;try{fn()}finally{g=G}
    const pth=toPath(s);tg.globalCompositeOperation='destination-in';tg.fillStyle='#fff';tg.strokeStyle='#fff';tg.lineJoin='round';
    // mask = shape grown by d (fill + a stroke of width 2d on every ring)
    const mk=document.createElement('canvas');mk.width=mk.height=TL.width;const mg=mk.getContext('2d');mg.setTransform(q,0,0,q,0,0);
    mg.fillStyle='#fff';mg.fill(pth,'evenodd');if(d>0){mg.strokeStyle='#fff';mg.lineWidth=2*d;mg.lineJoin='round';mg.stroke(pth)}
    tg.setTransform(1,0,0,1,0,0);tg.drawImage(mk,0,0);
    g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='lighter';g.drawImage(TL,0,0);g.restore()};
  // LIFT (reserved paper / white spatter). IB.lift(draw, amt): draw(g) paints shapes in the current layer's units; wherever
  // it paints, the ink already laid in this layer is taken off by amt (0..1): blotted with paper, or spattered gofun white.
  // Snow in sumi-e is the paper left bare, so lifts only show where there is ink or wash under them.
  IB.lift=(draw,amt=1)=>{if(amt<=0)return;g.save();g.globalCompositeOperation='destination-out';g.fillStyle=g.strokeStyle=`rgba(255,255,255,${cl(amt)})`;draw(g);
    g.globalCompositeOperation='destination-over';g.setTransform(1,0,0,1,0,0);g.fillStyle='#000';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore()};
  // RAW (for props): IB.raw(fn) calls fn(g, col) on the current layer (inside trim too), additive; col(ink,water,ch) is the
  // ink-map colour. Use only for marks the stroke model can't make (a written character's body), never for fills.
  IB.raw=fn=>{g.save();fn(g,col);g.restore()};
  IB.flat=(s,ink=1,water=0,ch)=>{g.fillStyle=col(ink,water,ch);g.fill(toPath(s),'evenodd')};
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
      start=o.start||'blunt',end=o.end||'taper',ch=o.ink||'sumi',n=o.bristles??Math.round(Math.max(10,Math.min(110,w*1.3))),p=cl(o.p??1),
      streak=o.streak??.35,pmin=o.pressMin??0;
    const S=spline(pts,1),P=S.P,N=P.length;if(N<2)return;const upto=Math.floor((N-1)*p);if(upto<1)return;
    const press0=o.press||(u=>profile(u,start,end,sd)),press=u=>pmin+(1-pmin)*press0(u),W=[],T=[];
    for(let i=0;i<N;i++){const a=P[Math.max(0,i-2)],b=P[Math.min(N-1,i+2)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;T.push([(b[0]-a[0])/L,(b[1]-a[1])/L]);W.push((P[i].length>2?P[i][2]:w)*press(i/(N-1)))}
    // the wet body: a loaded wet brush leaves a continuous film between its hair tracks (dry strokes leave none), so
    // grey wash strokes read as tone, not as a bundle of lines
    const body=o.body??cl(water*(1-dry*1.3))*.9;
    if(body>.01){const L=[],R=[],hw=i=>W[i]*.47;for(let i=0;i<=upto;i++){const f=Math.min(1,(upto-i)/(W[upto]*.5+1),start==='sharp'?1:(i+2)/(W[0]*.4+2));
        const e=hw(i)*Math.sqrt(Math.max(0,f))*(1+.06*(vn(i*.05+sd,sd)-.5)),c=side?side*W[i]*.5:0,x=P[i][0],y=P[i][1],nx=-T[i][1],ny=T[i][0];
        L.push([x+nx*(c-e),y+ny*(c-e)]);R.push([x+nx*(c+e),y+ny*(c+e)])}
      g.fillStyle=col(body*Math.pow(tone,1.6)*.9,water,ch);g.beginPath();[...L,...R.reverse()].forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.fill()}
    g.lineCap='butt';g.lineJoin='round';
    const dryK=Math.min(1,dry*1.6);
    for(let j=0;j<n;j++){const hj=hash(sd*91+j*7.3),hk=hash(sd*13+j*3.9),oj=-1+2*(j+.5)/n+(hj-.5)*1.3/n;let ao=Math.abs(oj);
      // streak: each bristle is its own track — thinner lines with gaps between them and its own ink strength,
      // so the hair marks show inside the stroke instead of melting into a flat fill
      const hs=hash(sd*5.1+j*11.7);if(side)ao=(oj+1)/2;   // side mode: the brush belly presses on the pts edge (it stays firm), the far side frays
      const Lj=load*(1-.38*ao*ao)*(.82+.36*hk),bw0=(3.3-1.1*streak)/n,c0=.44*Math.pow(tone,1.6)*(1.08-streak*.7*hs*hs)*(1+.3*streak)*(1-.75*body*(1-tone*.6));
      let run=[],ra=-1;
      const flush=()=>{if(run.length>1){g.strokeStyle=col(c0*(ra===.01?.9:ra),water*(.5+.5*ra),ch);let lw=0;for(const r of run)lw+=r[2];g.lineWidth=Math.max(.45,lw/run.length);
          g.beginPath();g.moveTo(run[0][0],run[0][1]);for(let i=1;i<run.length;i++)g.lineTo(run[i][0],run[i][1]);g.stroke()}run=[]};
      for(let i=0;i<=upto;i++){const u=i/(N-1),s=i,wi=W[i];
        // ink left in this bristle: depletes along the stroke, faster at the edges and in the fast middle
        const R=W[upto]*.5,R0=W[0]*.55,f=((p<1&&i>upto-R)?Math.sqrt(Math.max(0,1-Math.pow((i-upto+R)/R,2))):1)*((start==='blunt'&&i<R0)?Math.sqrt(Math.max(.04,1-Math.pow((R0-i)/R0,2))):1);   // rounded wet head while the brush is still moving
        const dep=dry*(.62*u+.55*Math.pow(Math.sin(Math.PI*u),2))*(.75+.5*hj)*(1+.8*ao);
        const stk=vn(oj*7.5+sd*3.1,s*.011+sd)*.65+vn(oj*16+sd,s*.03)*.35,fine=vn(j*7.31,s*.09);
        let ink=Lj-dep+(stk-.5)*1.25*dryK+(fine-.5)*.15*dryK;
        if(ao>press(u)*1.05+.15||ao>f*1.02)ink=0;                      // light pressure lifts the outer hairs; round head/start                      // light pressure: outer hairs lift off
        // a bristle running dry doesn't vanish at once: it scratches a hairline first (the texture inside flying white)
        const hairline=ink<=.2&&ink>.2-.32*dryK&&vn(j*2.9+sd,s*.05)>.35;
        const a=ink>.2?cl(.55+ink*.7):hairline?.5:0;
        const off=side?(side*((oj+1)/2)*wi):(oj*wi/2);
        const wan=((vn(j*3.7+sd,s*.018)-.5)*wi*.07+(vn(j*1.3,s*.09+sd)-.5)*.5)*(.3+.7*tone);
        const x=P[i][0]-T[i][1]*(off+wan),y=P[i][1]+T[i][0]*(off+wan),bw=hairline?.4:Math.max(.5,wi*bw0*(.75+.5*hk));
        if(a<=0){if(run.length)flush();ra=-1;continue}
        const qa=hairline?.01:Math.round(a*8)/8;
        if(ra>=0&&(qa!==ra||run.length>12)){const last=run[run.length-1];flush();run.push(last)}
        ra=qa;run.push([x,y,bw])}
      flush()}
    // ink pooled where the brush pressed and paused (wet, dark-rimmed when it dries)
    const pool=(i,r,amt)=>{i=Math.max(0,Math.min(N-1,i));const so=side*W[i]*.5,c=[P[i][0]-T[i][1]*so,P[i][1]+T[i][0]*so],n2=18;g.fillStyle=col(amt*tone,Math.min(1,water+.35),ch);g.beginPath();
      for(let k=0;k<n2;k++){const an=k/n2*Math.PI*2,rr=r*(1+.18*(vn(k*.7+sd,sd*2)-.5));g[k?'lineTo':'moveTo'](c[0]+Math.cos(an)*rr*1.15-T[i][0]*r*.1,c[1]+Math.sin(an)*rr)}g.fill()};
    if(!o.noPool&&start==='blunt'&&dry<.6)pool(Math.min(upto,Math.round(N*.025+(side?W[0]*.5:0))),W[Math.round(N*.025)]*.36,.3*load*(1-dry/.6));
    if(!o.noPool&&end==='blunt'&&upto>=N-2)pool(N-1-Math.round(N*.03+(side?W[N-1]*.55:0)),W[N-1]*.34,.45*load);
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
    h.font=`${o.weight??700} ${s*(o.text&&o.text.length>1?.38:(o.glyphSize??.6))}px ${o.font??`"Noto Serif CJK SC","Noto Serif CJK JP",serif`}`;h.textAlign='center';h.textBaseline='middle';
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

  // ANY LOGO. IB.plan(L) reads a Logo (../logo/logo.js) and returns the strokes a painter would use for it:
  // the mark is rasterised, its medial axis found (distance transform + Zhang–Suen thinning), traced into paths,
  // short spurs pruned and paths joined straight through junctions. Each stroke is a centre line whose points carry
  // the local width ([x,y,w]), so one brush stroke covers one bar / ring / strut of the mark — the stroke's own edges
  // make the silhouette. Closed rings (circles, loops) become one stroke that goes round and overlaps its start.
  // Blobby parts (wider than o.mass, default 110 units, e.g. the Vercel triangle) get edge strokes laid along the
  // outline (side mode) plus a grey sweep inside. Returns [{pts,closed,len,w,part}] in painting order (top→bottom).
  IB.plan=(L,o={})=>{const sw=L.strokeWidth||20,sc=Math.max(1,Math.min(3,(o.px??20)/sw)),N=Math.round(U*sc);
    const c=document.createElement('canvas');c.width=c.height=N;const h=c.getContext('2d');h.setTransform(sc,0,0,sc,0,0);h.fillStyle='#fff';h.fill(L.path,'evenodd');
    const D=h.getImageData(0,0,N,N).data,B=new Uint8Array(N*N);for(let i=0;i<N*N;i++)B[i]=D[i*4+3]>127?1:0;
    // exact Euclidean distance transform (Felzenszwalb), in pixels
    const INF=1e12,f=new Float64Array(N*N);for(let i=0;i<N*N;i++)f[i]=B[i]?INF:0;
    const dt1=(get,set,n)=>{const v=new Int32Array(n),z=new Float64Array(n+1),d=new Float64Array(n),F=new Float64Array(n);for(let q=0;q<n;q++)F[q]=get(q);
      let k=0;v[0]=0;z[0]=-INF;z[1]=INF;for(let q=1;q<n;q++){let s2;while(true){s2=((F[q]+q*q)-(F[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);if(s2<=z[k]){k--;if(k<0){k=0;break}}else break}
        k++;v[k]=q;z[k]=s2;z[k+1]=INF}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])*(q-v[k])+F[v[k]]}for(let q=0;q<n;q++)set(q,d[q])};
    for(let x=0;x<N;x++)dt1(y=>f[y*N+x],(y,val)=>f[y*N+x]=val,N);for(let y=0;y<N;y++)dt1(x=>f[y*N+x],(x,val)=>f[y*N+x]=val,N);
    const R=i=>Math.sqrt(f[i]);
    let rmax=0;for(let i=0;i<N*N;i++)if(f[i]<INF&&f[i]>rmax*rmax)rmax=Math.sqrt(f[i]);
    // Zhang–Suen thinning
    const S=B.slice(),nb=i=>{const x=i%N,y=(i/N)|0;return[S[i-N],S[i-N+1],S[i+1],S[i+N+1],S[i+N],S[i+N-1],S[i-1],S[i-N-1]]};
    let fg=[];for(let i=0;i<N*N;i++){const x=i%N,y=(i/N)|0;if(S[i]&&x>0&&y>0&&x<N-1&&y<N-1)fg.push(i);else S[i]=S[i]&&0}
    for(let ch=1,it=0;ch&&it<200;it++){ch=0;for(const pass of[0,1]){const del=[];for(const i of fg){if(!S[i])continue;const P=nb(i);let b=0,a=0;for(let k=0;k<8;k++){b+=P[k];if(!P[k]&&P[(k+1)%8])a++}
        if(b<2||b>6||a!==1)continue;if(pass===0){if(P[0]*P[2]*P[4]||P[2]*P[4]*P[6])continue}else{if(P[0]*P[2]*P[6]||P[0]*P[4]*P[6])continue}del.push(i)}
      for(const i of del)S[i]=0;ch+=del.length}fg=fg.filter(i=>S[i])}
    // neighbours, orthogonal first (so a walk takes the staircase step before the diagonal and misses no pixel)
    const NB=[-N,1,N,-1,-N-1,-N+1,N+1,N-1],RING=[-N,-N+1,1,N+1,N,N-1,-1,-N-1],deg=i=>{let d=0;for(const o of NB)d+=S[i+o];return d};
    // a node is an end (1 neighbour) or a real junction (3+ separate branches around it); staircase pixels are not
    const isNode=i=>{const d=deg(i);if(d<=1)return true;let tr=0;for(let k=0;k<8;k++)if(!S[i+RING[k]]&&S[i+RING[(k+1)%8]])tr++;return tr>=3};
    // trace edges between nodes; leftover pixels form closed loops
    // junction clusters: neighbouring junction pixels are one junction (id = smallest pixel index in the cluster)
    const CID=new Map();for(const i of fg){if(!S[i]||CID.has(i)||deg(i)<=1||!isNode(i))continue;const st=[i],mem=[];CID.set(i,i);
      while(st.length){const c=st.pop();mem.push(c);for(const o of NB){const j=c+o;if(S[j]&&!CID.has(j)&&deg(j)>1&&isNode(j)){CID.set(j,i);st.push(j)}}}
      const id=Math.min(...mem);for(const m of mem)CID.set(m,id)}
    const cid=i=>CID.has(i)?CID.get(i):i;
    // walk from a node through 2-neighbour pixels until the next node; each non-node pixel is used once
    const seen=new Uint8Array(N*N),edges=[],NODE=new Uint8Array(N*N);for(const i of fg)if(isNode(i))NODE[i]=1;
    const walk=(a,b)=>{const path=[a];let prev=a,cur=b;
      while(true){path.push(cur);if(NODE[cur]||cur===a)break;seen[cur]=1;let nx=-1;
        for(const o of NB){const j=cur+o;if(!S[j]||j===prev)continue;if(NODE[j]&&(path.length>6||cid(j)!==cid(a))){nx=j;break}if(NODE[j])continue;if(!NODE[j]&&!seen[j]){nx=j;break}if(j===a&&path.length>3){nx=j;break}}
        if(nx<0)break;prev=cur;cur=nx}
      return path};
    for(const i of fg)if(NODE[i])for(const o of NB){const j=i+o;if(S[j]&&!NODE[j]&&!seen[j])edges.push(walk(i,j))}
    for(const i of fg)if(!NODE[i]&&!seen[i]){NODE[i]=1;let st=-1;for(const o of NB){const j=i+o;if(S[j]&&!seen[j]&&!NODE[j]){st=j;break}}
      if(st>=0){const pth=walk(i,st);if(pth.length>6)edges.push(Object.assign(pth,{loop:pth[pth.length-1]===i}))}NODE[i]=0}
    // prune: spurs (one free end) shorter than ~1.8× the local radius, and the bits inside a junction cluster
    let E=edges.filter(e=>e.length>1&&!(e.loop)&&!(cid(e[0])===cid(e[e.length-1])&&CID.has(e[0])&&e.length<8)).concat(edges.filter(e=>e.loop));
    for(let pass=0;pass<3;pass++){const cnt=new Map();for(const e of E)for(const n of[e[0],e[e.length-1]])cnt.set(cid(n),(cnt.get(cid(n))||0)+1);
      E=E.filter(e=>{if(e.loop)return true;const a=e[0],b=e[e.length-1],ra=R(a),rb=R(b),fa=deg(a)<=1,fb=deg(b)<=1;
        if(fa&&fb)return e.length>Math.max(ra,rb)*1.2;if((fa&&cnt.get(cid(b))>2&&e.length<rb*1.8+3)||(fb&&cnt.get(cid(a))>2&&e.length<ra*1.8+3))return false;return true})}
    // join paths through junctions, going straight on (smallest turn) when the turn is < 50°
    const px=i=>[i%N,(i/N)|0],dirAt=(e,atStart)=>{const n=e.length,m=Math.min(n-1,Math.max(2,Math.round(R(atStart?e[0]:e[n-1])*1.5)));const a=px(atStart?e[0]:e[n-1]),b=px(atStart?e[m]:e[n-1-m]);const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
    let paths=E.map(e=>({px:e.slice(),loop:!!e.loop}));
    for(let changed=true,guard=0;changed&&guard<500;guard++){changed=false;const ends=new Map();
      paths.forEach((p,pi)=>{if(p.loop)return;[0,1].forEach(s=>{const n=cid(s?p.px[p.px.length-1]:p.px[0]);if(!ends.has(n))ends.set(n,[]);ends.get(n).push([pi,s])})});
      let best=null;for(const[n,list]of ends){if(list.length<2)continue;for(let a=0;a<list.length;a++)for(let b=a+1;b<list.length;b++){const[pa,sa]=list[a],[pb,sb]=list[b];if(pa===pb)continue;
        const da=dirAt(paths[pa].px,!sa),db=dirAt(paths[pb].px,!sb),dot=da[0]*db[0]+da[1]*db[1];   // both point away from the node: straight = dot ≈ −1
        const ok=list.length===2?true:dot<-Math.cos(50/180*Math.PI);if(ok&&(!best||dot<best.dot))best={pa,sa,pb,sb,dot}}}
      if(best){const A=paths[best.pa].px,Bp=paths[best.pb].px,a=best.sa?A:A.slice().reverse(),b=best.sb?Bp.slice().reverse():Bp;
        paths[best.pa]={px:a.concat(b[0]===a[a.length-1]?b.slice(1):b),loop:false};paths.splice(best.pb,1);changed=true}}
    
    // to units, smoothed, with widths; open ends extended by the local radius so the stroke reaches the outline
    const out=[];for(const p of paths){let q=p.px.map(i=>{const[x,y]=px(i);return[(x+.5)/sc,(y+.5)/sc,2*R(i)/sc]});
      if(q.length<3)continue;const win=Math.max(1,Math.round(Math.min(6,sw*sc*.25)));
      q=q.map((_,i)=>{let a=[0,0,0],n=0;for(let k=-win;k<=win;k++){let j=i+k;if(p.loop)j=(j+q.length)%q.length;else if(j<0||j>=q.length)continue;a[0]+=q[j][0];a[1]+=q[j][1];a[2]+=q[j][2];n++}return a.map(v=>v/n)});
      const pts=[];for(let i=0;i<q.length;i+=Math.max(1,Math.round(sc*2)))pts.push(q[i]);if(!p.loop&&pts[pts.length-1]!==q[q.length-1])pts.push(q[q.length-1]);
      if(p.loop){const k=Math.max(2,Math.round(pts.length*.12));for(let i=0;i<k;i++)pts.push(pts[i+1]||pts[i])}   // go round and overlap the start
      else for(const s of[0,1]){const e=s?pts.length-1:0,f2=s?pts.length-2:1,a=pts[e],b=pts[f2],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1,r=a[2]*.5*(o.extend??1);
        const ex=[a[0]+(a[0]-b[0])/l*r,a[1]+(a[1]-b[1])/l*r,a[2]];if(s)pts.push(ex);else pts.unshift(ex)}
      let len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      const ws=pts.map(p=>p[2]).sort((a,b)=>a-b);if(len<Math.max(12,1.3*ws[Math.floor(ws.length*.6)]))continue;
      out.push({pts,closed:p.loop,len,w:ws[Math.floor(ws.length*.6)]})}
    // BAR parts: a solid part without holes that is close to a rectangle (Whop's bars, a stick, a slash) is one broad
    // stroke along its long axis — the medial axis of a short fat bar is mostly corner spurs, so use its shape instead.
    L.parts.forEach((part,pi)=>{if(part.holes.length)return;const r=L.sample(part.outer,240);let mx=0,my=0;r.forEach(q=>{mx+=q[0];my+=q[1]});mx/=r.length;my/=r.length;
      // long axis = the direction across which the part is thinnest (a parallelogram's long sides), not PCA
      let th=0,best=1e9;for(let k=0;k<180;k++){const an=k/180*Math.PI,cx2=Math.cos(an),sy2=Math.sin(an);let a1=1e9,a2=-1e9;for(const q of r){const n=-(q[0]-mx)*sy2+(q[1]-my)*cx2;a1=Math.min(a1,n);a2=Math.max(a2,n)}if(a2-a1<best){best=a2-a1;th=an}}
      const ux=Math.cos(th),uy=Math.sin(th);
      let lo=1e9,hi=-1e9,plo=1e9,phi=-1e9;part.outer.forEach(q=>{const t=(q[0]-mx)*ux+(q[1]-my)*uy,n=-(q[0]-mx)*uy+(q[1]-my)*ux;lo=Math.min(lo,t);hi=Math.max(hi,t);plo=Math.min(plo,n);phi=Math.max(phi,n)});
      let ar=0;const O=part.outer;for(let i=0;i<O.length;i++){const p1=O[i],p2=O[(i+1)%O.length];ar+=p1[0]*p2[1]-p2[0]*p1[1]}ar=Math.abs(ar)/2;
      const len=hi-lo,wid=phi-plo;if(ar/(len*wid)<.5)return;
      // follow the part: at each station along the axis take the local width and centre of the outline (wedges, caps)
      const RR=r.map(q=>[(q[0]-mx)*ux+(q[1]-my)*uy,-(q[0]-mx)*uy+(q[1]-my)*ux]),pts=[],M2=8;
      for(let i=0;i<=M2;i++){const t=lo+len*(.06+.88*i/M2);let n1=1e9,n2=-1e9;for(const q of RR)if(Math.abs(q[0]-t)<len/M2*.75){n1=Math.min(n1,q[1]);n2=Math.max(n2,q[1])}
        if(n2<n1){n1=plo;n2=phi}const pc=(n1+n2)/2,W=Math.max(wid*.25,(n2-n1)*1.1);pts.push([mx+ux*t-uy*pc,my+uy*t+ux*pc,W])}
      const ext=(e,f)=>{const a=pts[e],b=pts[f],d=len*.1;const l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return[a[0]+(a[0]-b[0])/l*d,a[1]+(a[1]-b[1])/l*d,a[2]]};
      pts.unshift(ext(0,1));pts.push(ext(pts.length-1,pts.length-2));
      if(pts[0][1]>pts[pts.length-1][1])pts.reverse();const W=wid;
      for(let i=out.length-1;i>=0;i--){const m=out[i].pts[Math.floor(out[i].pts.length/2)],c=document.createElement('canvas').getContext('2d');if(c.isPointInPath(part.path,m[0],m[1],'evenodd'))out.splice(i,1)}
      out.push({pts,closed:false,len:len+W*.24,w:W,bar:true})});
    out.rmax=rmax/sc;out.sw=sw;
    // MASS mode: a big solid mark (wider than o.mass units, e.g. a filled circle or triangle) has no useful centre
    // line, so it is painted the way a painter fills an area: side strokes laid along the outline (their firm belly
    // on the edge, hairs fraying inward) and a few broad slanted sweeps across the inside, paper left between them.
    if(rmax/sc*2>(o.mass??110)){out.length=0;const W=Math.min(70,rmax/sc*.8);
      for(const part of L.parts){const ring=L.sample(part.outer,Math.max(24,Math.round(part.outer.length))),n=ring.length;
        let tot=0;for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n];tot+=Math.hypot(b[0]-a[0],b[1]-a[1])}
        const segs=Math.max(3,Math.round(tot/180)),per=Math.ceil(n/segs);
        for(let k=0;k<segs;k++){const pts=[];for(let i=0;i<=per+2;i++)pts.push(ring[(k*per+i)%n]);
          const a=pts[0],b=pts[Math.min(pts.length-1,3)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,m=pts[1];
          const side=L.inside(m[0]+nx*6,m[1]+ny*6)?1:-1;let len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
          out.push({pts:pts.map(p=>[p[0],p[1],W]),closed:false,len,w:W,side})}
        const[x0,y0,x1,y1]=part.box,Ws=W*1.1;for(let y=y0+Ws*.6,r=0;y<y1-Ws*.3;y+=Ws*1.05,r++){let run=null;const tilt=(hash(r*3.1)-.5)*.12;
          for(let x=x0-2;x<=x1+2;x+=2){const yy=y+(x-(x0+x1)/2)*tilt,inn=L.inside(x,yy);if(inn&&!run)run=[[x,yy,Ws]];else if(inn)run[1]=[x,yy,Ws];
            if((!inn||x>x1)&&run){if(run[1]&&run[1][0]-run[0][0]>Ws*.6)out.push({pts:[run[0],[(run[0][0]+run[1][0])/2,(run[0][1]+run[1][1])/2+3,Ws],run[1]],closed:false,len:run[1][0]-run[0][0],w:Ws,sweep:true});run=null}}}}
      out.mass=true;return out}
    out.sort((a,b)=>Math.min(...a.pts.map(p=>p[1]))-Math.min(...b.pts.map(p=>p[1]))||a.pts[0][0]-b.pts[0][0]);
    return out};
  // paint a plan at time t. o: t0,t1 (the window the strokes are painted in), dry, tone, seed, trim (units of margin)
  // Each stroke's options come from its seed (dryness, start/end, tone), so the same logo always paints the same way.
  IB.paintPlan=(L,plan,t,o={})=>{const t0=o.t0??1.2,t1=o.t1??3.4,n=plan.length,tot=plan.reduce((a,s)=>a+Math.sqrt(s.len),0),fade=o.fade??1;
    const thin=plan.sw<16,trim=o.trim??Math.max(1,plan.sw*.12);
    IB.trim(L.path,trim,()=>{let acc=0;plan.forEach((s,i)=>{const d=Math.sqrt(s.len)/tot*(t1-t0),a=t0+acc,b=a+d*1.15;acc+=d;const p=IB.brushT(t,a,b);if(p<=0)return;
      const sd=(o.seed??1)*31+i*7.7,hh=hash(sd),dry=(o.dry??.5)*(.55+.9*hash(sd+1));
      const fat=s.bar||s.side?1:(o.fat??1.16);IB.stroke(fat===1?s.pts:s.pts.map(q=>[q[0],q[1],q[2]*fat]),{p,seed:sd,w:s.w*fat,side:s.side||0,start:s.closed||s.bar?'blunt':(hh<.6?'blunt':'sharp'),end:s.closed?'taper':s.bar?'blunt':(hash(sd+2)<.55?'taper':'blunt'),
        dry:thin?dry*.95:dry,water:(.35+.35*hash(sd+3))*fade,tone:((o.tone??1)*(hash(sd+4)<.18&&!thin?.72:1))*fade,
        pressMin:thin?.7:s.bar?.8:.72,streak:thin?.4:.4,bristles:thin?Math.max(8,Math.round(s.w*1.4)):undefined,...(s.sweep?{tone:.5*fade,dry:.3,water:.8*fade,body:1,streak:.2}:{})})})})};
  // render: the ink sinks into the paper
  IB.soak=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('soak'),o.soak??1);gl.uniform1f(un('sd'),o.seed??0);gl.uniform1f(un('fibAmt'),cfg.fibre);gl.uniform1f(un('px'),canvas.width);gl.uniform1f(un('reach'),o.reach??1);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('I'),hex(cfg.ink));gl.uniform3fv(un('R'),hex(cfg.seal));
    gl.uniform3fv(un('P0'),hex(cfg.flatPaper));gl.uniform3fv(un('I0'),hex(cfg.flatInk));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  IB.process=IB.soak;
  return IB};
})();
