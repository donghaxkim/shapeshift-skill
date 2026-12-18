// Engraving kit · occasion pieces. Every piece is cut with the kit's own marks (burin lines that swell and taper,
// tone by line width, dot-and-flick, keylines) and printed by E.print like everything else: no fills, no gradients.
// Load after engraving.js; every Engraving(...) instance then has E.props:
//
//   const P = E.props;
//   P.fir(path, o)               bough along a path (polyline or (u)=>[x,y]): stem, side shoots, needles as lozenges
//   P.firTree(cx, baseY, h, o)   whole small fir: leader, drooping tiers of needled branches, trunk
//   P.holly(cx, cy, len, ang, o) one holly leaf from its stalk at (cx,cy): spiked outline, midrib, vein-hatched halves
//   P.leaf(cx, cy, len, ang, o)  a plain leaf (holly without spikes)
//   P.berries(cx, cy, r, o)      a cluster of o.n berries: curved courses round a sphere, the highlight left as paper
//   P.star(cx, cy, r, o)         o.points 5 | 8: faceted star (each ray a lit and a shaded facet). o.rayed: glory rays
//   P.flake(x, y, r, o)          one snowflake: broken six-armed crystal (r ≥ 3.5) or a stipple tuft (smaller)
//   P.snowfall(flakes, o)        many flakes [[x,y,r],...] · P.falling(t, T, o) → seamless looping flake positions
//   P.drift(top, o)              snow line / drift: ruled shading below a top edge; the snow is the paper left bare
//   P.cord(a, b, o)              a twisted two-strand cord from a to b (o.sag), grows from a
//   P.ribbon(path, o)            a ribbon band along a path, lines running along it, shaded by its turn to the light
//   P.bow(cx, cy, size, o)       two loops, two tails and a knot
//   P.cap(cx, topY, w, o)        bauble cap (fluted metal) + wire hook; returns {hook:[x,y]} (tie the cord there)
//   P.heart(cx, cy, size, o)     contour-hatched relief (the same lit relief the kit gives logos)
//   P.clover(cx, cy, size, o)    three heart leaflets and a stem, contour-hatched
//
// Common options: o.progress 0..1 (the piece is cut in: keyline / main stroke first, then the hatching course by
// course, then the flicks; 0 = nothing, 1 = finished), o.seed, o.ink ('key' | 'a' | 'b' or a code), o.light
// ([lx,ly], default upper left). Sizes are in the kit's 500-unit space; pieces honour the current canvas transform
// (E.g.translate/rotate to swing a piece) and the current clip (so a tarlatan wipe takes them off).
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k, ss=x=>{x=cl(x);return x*x*(3-2*x)};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const st=(p,a,b)=>cl((p-a)/(b-a));                      // a stage of the progress
const toPoly=(p,n=120)=>typeof p==='function'?Array.from({length:n+1},(_,i)=>p(i/n)):p;
const lens=P=>{const L=[0];for(let j=1;j<P.length;j++)L.push(L[j-1]+Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1]));return L};
const along=P=>{const L=lens(P),T=L[L.length-1]||1;let q=0;
  return {len:T,at:u=>{const s=cl(u)*T;q=Math.min(q,P.length-2);while(q>0&&L[q]>s)q--;while(q<P.length-2&&L[q+1]<s)q++;
    const a=P[q],b=P[q+1],f=(s-L[q])/((L[q+1]-L[q])||1),d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return {x:mix(a[0],b[0],f),y:mix(a[1],b[1],f),tx:(b[0]-a[0])/d,ty:(b[1]-a[1])/d}}}};
const lens0=u=>Math.pow(Math.sin(Math.PI*Math.min(1,u*1.15)),.5);  // needle / flick profile: swells, closes to a point

window.Engraving.props=function(E){
  const P={bold:1},LT=[-.62,-.78];
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In engraving
  // the mark is the burin line, so every family of lines (courses, contours, rules) is spaced at least .85 mark apart
  // (fewer lines, each swelling wider: tone still = width/spacing), and single lines (keylines, outlines, flicks,
  // needles) are at least .2 mark half-width. A 160 px thumbnail of a 1080 frame then still shows separate lines.
  // bold 0 = the kit's fine banknote spacing (only for a piece that fills the frame).
  P.mark=(S=0)=>P.bold*Math.max(6,S/16);
  const MS=()=>.85*P.mark(),HW=()=>.2*P.mark(),Bx=Object.create(E);
  // fewer lines across the same extent (measured from the family itself), each wider in proportion, so the tone
  // (coverage = 2·width/spacing) is kept while the gap between lines grows to the mark size
  const fewer=(o,d,ext)=>{const sp=o.spacing??d,n=o.n??60,act=ext/Math.max(1,n);if(act>=MS()||!(ext>0))return Object.assign({},o,{hair:Math.max(o.hair??.2,.3)});
    const n2=Math.max(2,Math.round(ext/MS()));return Object.assign({},o,{n:n2,spacing:sp*n/n2,hair:Math.max(o.hair??.2,.3)})};
  const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),rl=r=>typeof r==='function'?r:(s=>[mix(r[0][0],r[1][0],s),mix(r[0][1],r[1][1],s)]);
  Bx.engrave=(fam,o={})=>E.engrave(fam,fewer(o,2.6,dist(fam(0,.5),fam(1,.5))));
  Bx.courses=(A,B,o={})=>{const a=rl(A),b=rl(B),m=s=>[(a(s)[0]+b(s)[0])/2,(a(s)[1]+b(s)[1])/2];return E.courses(A,B,fewer(o,2.6,dist(m(0),m(1))))};
  Bx.lines=(polys,o={})=>{const sp=o.spacing??2.4,k=Math.max(1,Math.round(Math.max(sp,MS())/sp));return E.lines(k>1?polys.filter((_,j)=>j%k===0):polys,Object.assign({},o,{spacing:sp*k,hair:Math.max(o.hair??.2,.3)}))};
  Bx.contours=(F,o={})=>E.contours(F,Object.assign({},o,{spacing:Math.max(o.spacing??2.4,MS())}));
  const thick=w=>typeof w==='number'?Math.max(w,HW()):w;
  Bx.burin=(pts,w,i,ends,closed)=>E.burin(pts,thick(w),i,ends,closed);
  Bx.keyline=(F,w=.6,i,sw)=>E.keyline(F,Math.max(w,HW()),i,sw);
  Bx.outline=(pts,w,i,sw)=>E.outline(pts,Math.max(w,HW()),i,sw);
  Bx.circle=(cx,cy,r,w,i,sw,a0)=>E.circle(cx,cy,r,Math.max(w,HW()),i,sw,a0);
  const lightOf=o=>{const l=o.light||LT,d=Math.hypot(l[0],l[1])||1;return[l[0]/d,l[1]/d]};
  // a partial burin: the first c of the line, its cutting front tapered
  const cutLine=(pts,c,w,ink,ends)=>{if(c<=0)return;const n=Math.max(2,Math.round((pts.length-1)*cl(c))+1);Bx.burin(pts.slice(0,n),w,ink,ends)};

  // ---------- fir ----------
  // needles: short swelling lozenges, alternating sides, angled forward; the ones that hang down are in shadow (heavier)
  function needles(pts,o){const A=along(pts),out=[],step=o.step,tot=A.len;
    for(let s=step*.5,k=0;s<tot;s+=step,k++){const p=A.at(s/tot),dir=Math.atan2(p.ty,p.tx),u=s/tot;
      for(const side of[1,-1]){const r=hash(o.seed+k*7+(side>0?3:0)),ang=dir+side*(.95+r*.35),len=o.len*(1-o.taper*Math.pow(u,1.6))*(.85+r*.3);
        const Q=[];for(let m=0;m<=6;m++){const v=m/6;Q.push([p.x+Math.cos(ang)*len*v,p.y+Math.sin(ang)*len*v+v*v*2*side*o.curl])}
        const down=Math.sin(ang)>0?1:0;out.push({P:Q,w:(.62+.38*down)*o.w,at:u})}}
    return out}
  const needled=(pts,c,o,ink)=>{for(const nd of o.nd){const cc=cl((c-nd.at)*6);if(cc>0)Bx.burin(nd.P.slice(0,Math.max(2,Math.round(6*cc)+1)),u=>nd.w*lens0(u),ink,1.5)}};
  // fir(path, {progress, seed, ink, needle (length), w (needle half-width), shoots (count), shootLen, stem})
  P.fir=(path,o={})=>{const pts=E.resample(toPoly(path),2),A=along(pts),tot=A.len,seed=o.seed??11,ink=o.ink||'a',pr=o.progress??1;
    const nl=Math.max(o.needle??Math.max(8,Math.min(21,tot*.1)),2.6*P.mark()),nw=Math.max(o.w??Math.max(.55,nl*.05),HW()*1.3),sw=o.stem??Math.max(.7,nl*.07),front=pr*1.25;
    const key=[P.bold,seed,tot.toFixed(1),nl,nw,o.shoots,o.shootLen,JSON.stringify(o.shootAt||0),pts[0][0].toFixed(1),pts[0][1].toFixed(1)].join();
    let G=P._firCache.get(key);
    if(!G){const nd=needles(pts,{seed,len:nl,step:Math.max(nl*.12,.9*P.mark()),w:nw,taper:.45,curl:1});
      // o.shootAt: [[u, side ±1, length], ...] places the side shoots by hand (keep one clear of where a cord hangs)
      const ns=o.shootAt?o.shootAt.length:o.shoots??Math.max(0,Math.round(tot/40)),shoots=[];
      for(let i=0;i<ns;i++){const sa=o.shootAt&&o.shootAt[i],u0=sa?sa[0]:(i+.55+(hash(seed+i*3.3)-.5)*.3)/ns*.92,side=sa?sa[1]:i%2?-1:1,p=A.at(u0),dir=Math.atan2(p.ty,p.tx);
        const len=sa?sa[2]:(o.shootLen??nl*3.1)*(1-.35*u0)*(.85+hash(seed*2+i)*.3);let a=dir+side*(.62+hash(seed+i)*.2);const sp=[];let x=p.x,y=p.y;
        for(let j=0;j<=24;j++){sp.push([x,y]);// droop: each step turns a little toward gravity
          const tgt=Math.PI/2,da=Math.atan2(Math.sin(tgt-a),Math.cos(tgt-a));a+=da*.022;x+=Math.cos(a)*len/24;y+=Math.sin(a)*len/24}
        shoots.push({u0,P:sp,nd:needles(sp,{seed:seed+40+i*13,len:nl*.78,step:Math.max(nl*.11,.9*P.mark()),w:nw*.92,taper:.5,curl:1})})}
      G={nd,shoots};P._firCache.set(key,G)}
    cutLine(pts,front,u=>sw*(1-.5*u),ink,4);
    needled(pts,front,{nd:G.nd},ink);
    G.shoots.forEach(sh=>{const c=cl((front-sh.u0)*3.2);if(c<=0)return;cutLine(sh.P,c,u=>sw*.7*(1-.6*u),ink,3);needled(sh.P,c,sh,ink)})};
  P._firCache=new Map();
  // firTree(cx, baseY, h, {progress, seed, ink, tiers, width (half-width at the base), trunkInk})
  P.firTree=(cx,by,h,o={})=>{const pr=o.progress??1,ink=o.ink||'a',seed=o.seed??3,n=o.tiers??5,W=o.width??h*.36,top=by-h,trunkH=h*.1,crown=h-trunkH;
    const nl=Math.max(4,Math.min(14,h*.07),2*P.mark()),tb=Math.max(2,Math.min(3,Math.round(crown/n/(1.3*P.mark()))));
    // trunk: three short courses, heavier on the shaded right
    const tp=st(pr,0,.12);for(let j=0;j<3;j++){const x=cx-h*.025+j*h*.025;cutLine([[x,by-trunkH-2],[x,by]],tp,.35+j*.25,o.trunkInk||'key',1.5)}
    // leader
    cutLine([[cx,top],[cx,by-trunkH]],st(pr,.05,.3),u=>.4+.6*u,ink,3);
    // tiers from the top down; each tier: three branches a side drooping out to the silhouette
    for(let i=0;i<n;i++){const t0=.12+i/n*.8,c=st(pr,t0,t0+.8/n+.12);if(c<=0)continue;
      for(let b=0;b<tb;b++){const f=(i+(b+1)/tb)/n,y=top+crown*f*.97,hw=W*Math.pow(f,.92)*(b===2?1:.9-.1*b);
        for(const side of[-1,1]){const L=[];for(let m=0;m<=12;m++){const v=m/12;L.push([cx+side*hw*v,y-h*.02+h*.06*v*v])}
          const k=seed*101+i*7+b*3+(side>0?1:0),nd=needles(L,{seed:k,len:nl*(.7+.3*f),step:Math.max(nl*.17,.8*P.mark()),w:Math.max(.45,nl*.07,HW()*1.2)*(side>0?1.15:.85),taper:.3,curl:.8});
          cutLine(L,c*1.2,u=>.5*(1-.5*u),ink,2);needled(L,c*1.2,{nd},ink)}}}
    if(o.star)P.star(cx,top-2,h*.08,{points:5,ink:o.starInk||'key',progress:st(pr,.85,1)})};

  // ---------- holly / leaf ----------
  // local frame: v along the midrib (0 stalk → 1 tip), w across (+ left side). Spikes: sawtooth scallops pointing forward.
  const leafShape=(len,o)=>{const k=o.spikes??4,wmax=len*(o.breadth??.27),side=[[],[]];
    for(const[si,sg]of[[0,1],[1,-1]])for(let m=0;m<=90;m++){const v=m/90,base=wmax*Math.pow(Math.sin(Math.PI*Math.min(1,v*1.02)),.75)*(1-.15*v);
      let f=1;if(k>0&&v>.08&&v<.97){const ph=(v-.08)/.89*k,fr=ph-Math.floor(ph);f=.74+.42*Math.pow(fr,2.6)}
      side[si].push([v*len,sg*base*f])}
    return {side,tip:[len*(k>0?1.07:1.0),0]}};
  // holly(cx,cy,len,ang,{progress, seed, ink, spikes, breadth, shade (which half is in shadow, auto from light)})
  P.holly=(cx,cy,len,ang,o={})=>{const g=E.g,pr=o.progress??1,ink=o.ink||'a',seed=o.seed??7,S=leafShape(len,o),ca=Math.cos(ang),sa=Math.sin(ang);
    const X=([v,w])=>[cx+ca*v-sa*w,cy+sa*v+ca*w];
    const outline=S.side[0].map(X).concat([X(S.tip)],S.side[1].slice().reverse().map(X));
    const L=lightOf(o);
    // keyline round the leaf (cut first), then the midrib
    cutLine(E.resample(outline.concat([outline[0]]),1.2),st(pr,0,.35),.42,ink,1.5);
    cutLine([X([-len*.12,0]),X([len*.98,0])],st(pr,.1,.4),u=>1.05*(1-.75*u),ink,3);
    // vein hatching, one half at a time: lines leave the midrib angled toward the tip; the shaded half is heavier
    for(const[si,sg]of[[0,1],[1,-1]]){const half=S.side[si].map(X).concat([X(S.tip)],[X([0,0])]);
      const nx=-sa*sg,ny=ca*sg,face=nx*L[0]+ny*L[1],tn=face>0?.34:.72,hp=st(pr,.3+si*.3,.75+si*.25);if(hp<=0)continue;
      Bx.engrave((s,u)=>{const v=mix(.03,.99,s)*len,ex=len*.55;return X([v+u*ex*.55,sg*u*ex])},
        {n:Math.round(len/2.1),spacing:2.1,ink,seed:seed+si,clip:half,step:1,ends:2,
         tone:(x,y,s,u)=>tn*(.55+.45*ss(u*3))*(1-.35*s),cut:s=>cl(hp*1.4-s*.4)})}};
  P.leaf=(cx,cy,len,ang,o={})=>P.holly(cx,cy,len,ang,Object.assign({spikes:0,breadth:.24},o));

  // ---------- berries ----------
  // one engraved sphere: courses curving round it, width by the light; under a hairline they break: the highlight is paper
  P.berry=(cx,cy,r,o={})=>{const pr=o.progress??1,ink=o.ink||'b',L=lightOf(o);if(pr<=0)return;
    const disc=[];for(let m=0;m<40;m++){const a=m/40*6.2832;disc.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
    const sp=Math.max(1.2,r*.22);
    Bx.engrave((s,u)=>{const y=-r+s*2*r,hx=Math.sqrt(Math.max(0,r*r-y*y))+1.5;return[cx+mix(-hx,hx,u),cy+y+r*.22*Math.sin(Math.PI*u)*(1-Math.abs(y/r))]},
      {n:Math.round(2*r/sp),spacing:sp,ink,seed:o.seed??3,clip:disc,step:.7,ends:1,
       tone:(x,y)=>{const nx=(x-cx)/r,ny=(y-cy)/r,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),lit=nx*L[0]*.7+ny*L[1]*.7+nz*.7;return cl(.98-1.25*lit+.18*(nx*nx+ny*ny))},
       cut:s=>cl(pr*1.5-s*.5)});
    Bx.circle(cx,cy,r,.3,ink,st(pr,0,.6));
    if(pr>.9)Bx.burin([[cx+r*.35,cy+r*.55],[cx+r*.5,cy+r*.72]],r*.09,'key',.5)};// the black calyx dot
  // berries(cx,cy,r,{n, progress, seed, ink}): a tight cluster, back ones first
  P.berries=(cx,cy,r,o={})=>{const n=o.n??3,pr=o.progress??1,seed=o.seed??5,pos=[];
    for(let i=0;i<n;i++){const a=i/n*6.2832+hash(seed+i)*.6-1.2,d=n>1?r*1.05:0;pos.push([cx+Math.cos(a)*d,cy+Math.sin(a)*d*.85,r*(.9+hash(seed*3+i)*.18)])}
    pos.sort((a,b)=>a[1]-b[1]).forEach((b,i)=>P.berry(b[0],b[1],b[2],Object.assign({},o,{seed:seed+i,progress:st(pr,i/n*.6,i/n*.6+.4)})))};

  // ---------- star ----------
  // star(cx,cy,r,{points:5|8, inner, progress, ink, rot, rayed, rays}): each ray is two facets hatched parallel to the
  // ray's edge, the facet facing the light thin, the other heavy (the classic cut-steel star).
  P.star=(cx,cy,r,o={})=>{const pr=o.progress??1,ink=o.ink||'key',L=lightOf(o);if(pr<=0)return;
    if(o.rayed){const n=o.rays??24,c0=st(pr,0,.25);
      if(c0>0)P.berry(cx,cy,r*.17,{ink,progress:c0,light:o.light});
      for(let i=0;i<n;i++){const a=(o.rot??-Math.PI/2)+i/n*6.2832,lng=i%2?.62:1,c=st(pr,.1+i/n*.5,.4+i/n*.5);if(c<=0)continue;
        const r0=r*.24,r1=r*lng*(.92+hash(i*1.7)*.12),w=r*(i%2?.035:.055);
        cutLine([[cx+Math.cos(a)*r0,cy+Math.sin(a)*r0],[cx+Math.cos(a)*mix(r0,r1,.5),cy+Math.sin(a)*mix(r0,r1,.5)],[cx+Math.cos(a)*r1,cy+Math.sin(a)*r1]].map((p,j,arr)=>p),c,u=>w*(1-u*.85),ink,r*.03)}
      // flicks between the rays
      for(let i=0;i<n;i++){const a=(o.rot??-Math.PI/2)+(i+.5)/n*6.2832,c=st(pr,.6,1);if(c<=0)continue;const r0=r*.3,r1=r*(.4+hash(i*3.1)*.12);
        Bx.burin([[cx+Math.cos(a)*r0,cy+Math.sin(a)*r0],[cx+Math.cos(a)*mix(r0,r1,c),cy+Math.sin(a)*mix(r0,r1,c)]],r*.014,ink,1)}
      return}
    const n=o.points??5,ri=r*(o.inner??(n===5?.43:.5)),rot=o.rot??-Math.PI/2,pts=[];
    for(let i=0;i<2*n;i++){const a=rot+i/(2*n)*6.2832,rr=i%2?ri:r;pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr])}
    Bx.outline(pts,.4,ink,st(pr,0,.3));
    for(let i=0;i<n;i++){const tip=pts[2*i];for(const sg of[-1,1]){const val=pts[(2*i+sg+2*n)%(2*n)],k=i*2+(sg>0?1:0),c=st(pr,.25+k/(2*n)*.6,.45+k/(2*n)*.55);if(c<=0)continue;
      // facet normal (outward, in the plane): perpendicular to the ridge, toward the valley
      const mx=(tip[0]+val[0])/2-cx,my=(tip[1]+val[1])/2-cy,d=Math.hypot(mx,my)||1,face=(mx/d)*L[0]+(my/d)*L[1];
      const tn=face>.15?.22:face>-.3?.5:.85;
      const hh=Math.abs((tip[0]-cx)*(val[1]-cy)-(tip[1]-cy)*(val[0]-cx))/(Math.hypot(tip[0]-val[0],tip[1]-val[1])||1);
      Bx.courses([[cx,cy],tip],[[cx,cy],val],{n:Math.max(3,Math.round(hh/1.7)),spacing:1.7,ink,seed:k+1,tone:(x,y,s,u)=>tn*(.75+.25*s),ends:1,step:.8,
        cut:s=>cl(c*1.5-(1-s)*.5)})}}};

  // ---------- snow ----------
  // flake(x,y,r,{progress, seed, ink}): r ≥ 3.5 → six arms, each a broken burin line with two barbs; smaller → a tuft of
  // engraver's flicks. Never a disc.
  P.flake=(x,y,r,o={})=>{const pr=o.progress??1,ink=o.ink||'key',seed=o.seed??1;if(pr<=0)return;
    const rot=hash(seed*1.3)*1.05,w=Math.max(.38,r*.1)*(o.weight??1);
    if(r>=3.5){for(let i=0;i<6;i++){const a=rot+i*Math.PI/3,c=cl(pr*1.3-i*.05),cx=Math.cos(a),sx=Math.sin(a),R=r*c;if(c<=0)continue;
        Bx.burin([[x+cx*r*.12,y+sx*r*.12],[x+cx*Math.min(R,r*.52),y+sx*Math.min(R,r*.52)]],w,ink,.8);
        if(R>r*.62)Bx.burin([[x+cx*r*.62,y+sx*r*.62],[x+cx*R,y+sx*R]],w*.85,ink,.6);
        if(c>.7)for(const sg of[-1,1]){const bx=x+cx*r*.48,by=y+sx*r*.48,ba=a+sg*.85,bl=r*.26;Bx.burin([[bx,by],[bx+Math.cos(ba)*bl,by+Math.sin(ba)*bl]],w*.7,ink,.5)}}}
    else{const n=4+Math.floor(hash(seed)*4);for(let i=0;i<n;i++){if(i/n>pr)break;const a=hash(seed*7+i)*6.2832,d=Math.sqrt(hash(seed*3+i))*r,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d,fa=-.6+(hash(seed+i*5)-.5)*.6,fl=Math.max(.7,r*.45);
        Bx.burin([[px-Math.cos(fa)*fl,py-Math.sin(fa)*fl],[px+Math.cos(fa)*fl,py+Math.sin(fa)*fl]],Math.max(.32,r*.16),ink,fl*.9)}}};
  P.snowfall=(fl,o={})=>{fl.forEach((f,i)=>{if(o.avoid&&o.avoid(f[0],f[1],f[2]))return;P.flake(f[0],f[1],f[2],Object.assign({},o,{seed:(o.seed??1)*97+i,progress:o.progress??1}))})};
  // falling(t,T,{n, box:[x0,y0,x1,y1], rmin, rmax, seed}): each flake falls exactly one box height per loop (seamless)
  P.falling=(t,T,o={})=>{const n=o.n??30,b=o.box||[40,20,460,480],H=b[3]-b[1],seed=o.seed??1,r0=o.rmin??1.8,r1=o.rmax??6;
    return Array.from({length:n},(_,i)=>{const x=b[0]+hash(seed+i*3.1+1)*(b[2]-b[0]),y0=hash(seed+i*5.7+2)*H,r=mix(r0,r1,Math.pow(hash(seed+i*9.3+3),2)),m=1+(i%2),ph=hash(seed+i*2.2)*6.28;
      return[x+6*Math.sin(6.2832*t/T*m+ph),b[1]+((y0+H*t/T)%H),r]})};
  // drift(top, {bottom, depth, progress, ink, seed, spacing}): ruled lines under the snow's top edge; the snow itself is
  // bare paper, the shadow under its curve is ruled heavier with depth, and a broken hairline catches the edge.
  P.drift=(top,o={})=>{const pts=E.resample(toPoly(top),2),pr=o.progress??1,ink=o.ink||'key',bot=o.bottom??Math.max(...pts.map(p=>p[1]))+30,dep=o.depth??18;if(pr<=0)return;
    const xs=pts.map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs),yAt=x=>{let j=0;while(j<pts.length-2&&pts[j+1][0]<x)j++;const a=pts[j],b=pts[j+1],f=cl((x-a[0])/((b[0]-a[0])||1));return mix(a[1],b[1],f)};
    const region=pts.concat([[x1,bot],[x0,bot]]),sp=o.spacing??2.2,ys=Math.min(...pts.map(p=>p[1]));
    Bx.engrave((s,u)=>[mix(x0,x1,u),mix(ys,bot,s)],{n:Math.round((bot-ys)/sp),spacing:sp,ink,clip:region,seed:o.seed??4,step:1.5,ends:3,
      tone:(x,y)=>{const d=y-yAt(x),slope=(yAt(x+3)-yAt(x-3))/6;return .56*ss((d-1)/dep)*(.75+.5*cl(.5+slope*2))},cut:s=>cl(pr*1.5-s*.5)});
    // the edge: broken hairline, heavier where the drift turns from the light
    const c=st(pr,0,.6);let run=[];const flush=()=>{if(run.length>2)Bx.burin(run,.38,ink,2);run=[]};
    pts.slice(0,Math.max(2,Math.round(pts.length*c))).forEach((p,j)=>{if(hash((o.seed??4)*13+Math.floor(j/5))<.72)run.push(p);else flush()});flush()};

  // ---------- cord, ribbon, bow ----------
  // cord(a,b,{sag, progress, ink, w}): two strands with the twist cut as short diagonal flicks between them
  P.cord=(a,b,o={})=>{const pr=o.progress??1,ink=o.ink||'b',w=o.w??1,sag=o.sag??0;if(pr<=0)return;
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2+sag],L=[];for(let m=0;m<=24;m++){const t=m/24*pr;L.push([mix(mix(a[0],mid[0],t),mix(mid[0],b[0],t),t),mix(mix(a[1],mid[1],t),mix(mid[1],b[1],t),t)])}
    const A=along(L),off=(d)=>L.map((p,j)=>{const q=A.at(j/(L.length-1));return[p[0]-q.ty*d,p[1]+q.tx*d]});
    if(A.len<1)return;Bx.burin(off(-1.6*w),.95*w,ink,2);Bx.burin(off(1.6*w),.75*w,ink,2);
    for(let s=3;s<A.len-2;s+=4.2*w){const q=A.at(s/A.len),nx=-q.ty,ny=q.tx;Bx.burin([[q.x-nx*2.2*w-q.tx*1.3*w,q.y-ny*2.2*w-q.ty*1.3*w],[q.x+nx*2.2*w+q.tx*1.3*w,q.y+ny*2.2*w+q.ty*1.3*w]],.42*w,ink,1)}};
  // ribbon(path,{width, progress, ink, seed}): lines along the band; tone from how far the band turns from the light
  P.ribbon=(path,o={})=>{const pts=E.resample(toPoly(path),1.5),A=along(pts),wd=o.width??12,pr=o.progress??1,ink=o.ink||'b',L=lightOf(o);if(pr<=0)return;
    const tw=o.twist??0;
    const side=(u,s)=>{const q=A.at(u),hw=wd/2*(1-tw*Math.abs(Math.sin(u*Math.PI*2)));return[q.x-q.ty*hw*(2*s-1),q.y+q.tx*hw*(2*s-1)]};
    const ne=Math.ceil(A.len/1.5),edge=s=>Array.from({length:ne+1},(_,j)=>side(j/ne,s));
    cutLine(edge(0),pr*1.2,.4,ink,1.5);cutLine(edge(1),pr*1.2,.4,ink,1.5);
    Bx.engrave((s,u)=>side(u,.08+s*.84),{n:Math.max(3,Math.round(wd/1.9)),spacing:1.9,ink,seed:o.seed??2,step:1.2,ends:3,
      tone:(x,y,s,u)=>{const q=A.at(u),face=(-q.ty)*L[0]+q.tx*L[1];return cl(.38-.3*face+.25*Math.abs(s-.5)*2-.05)},cut:s=>cl(pr*1.2-.2)})};
  // bow(cx,cy,size,{progress, ink, seed}): tails, then the two loops (concentric courses), then the knot
  P.bow=(cx,cy,size,o={})=>{const pr=o.progress??1,ink=o.ink||'b',L=lightOf(o);if(pr<=0)return;
    for(const sg of[-1,1]){const tail=[];for(let m=0;m<=16;m++){const v=m/16;tail.push([cx+sg*(size*.12+size*.42*v)+Math.sin(v*3)*size*.05*sg,cy+size*.08+size*.75*v])}
      P.ribbon(tail,{width:size*.2,ink,progress:st(pr,0,.4),light:o.light,seed:(o.seed??1)+sg})}
    for(const sg of[-1,1]){const loop=(ph,sc)=>[cx+sg*size*.5*(1-Math.cos(ph))*sc,cy-size*.3*Math.sin(ph)*sc-size*.1*(1-Math.cos(ph))*sc];
      const c=st(pr,.3,.85);if(c<=0)continue;
      const nL=Math.max(4,Math.round(size*.42/1.6)),polys=[];for(let j=0;j<nL;j++){const sc=mix(.4,1,(j+.5)/nL),Q=[];for(let m=0;m<=80;m++)Q.push(loop(m/80*6.2832,sc));polys.push(Q)}
      Bx.lines(polys,{spacing:1.6*size/44*.9,ink,seed:9+sg,ends:2,tone:(x,y,j,u)=>{const nx=sg*Math.cos(u*6.2832),ny=-Math.sin(u*6.2832),face=nx*L[0]+ny*L[1]*.5,f=(j+.5)/nL;return cl((.62-.3*face)*(.5+f*.9))},cut:s=>cl(c*1.4-(1-s)*.4)});
      cutLine(Array.from({length:61},(_,j)=>loop(j/60*6.2832,1.03)),c,Math.max(.42,size*.016),ink,0)}
    const kc=st(pr,.8,1);if(kc>0){const kw=size*.12,kh=size*.15;Bx.engrave((s,u)=>[cx+mix(-kw,kw,u),cy+mix(-kh,kh,s)],{n:Math.round(kh*2/1.5),spacing:1.5,ink,seed:4,step:.8,ends:1,
      clip:Array.from({length:24},(_,j)=>[cx+Math.cos(j/24*6.2832)*kw,cy+Math.sin(j/24*6.2832)*kh]),tone:(x,y)=>.45+.35*cl((x-cx)/kw),cut:s=>kc}); Bx.circle(cx,cy,kw*.9,.3,ink,kc)}};

  // ---------- bauble cap + hook ----------
  // cap(cx, topY, w, {progress, ink, h}): fluted metal cap sitting on an ornament at topY; returns {hook:[x,y]}
  P.cap=(cx,topY,w,o={})=>{const pr=o.progress??1,ink=o.ink||'key',h=o.h??w*.55,L=lightOf(o),x0=cx-w/2,y0=topY-h,lr=w*.24,hook=[cx,y0-lr*2];
    if(pr<=0)return {hook};
    const box=[[x0,y0],[x0+w,y0],[x0+w,topY],[x0,topY]];
    Bx.outline(box,.38,ink,st(pr,0,.3));
    // vertical flutes: a cylinder lit from the left: thin on the lit band, swelling into the shaded side
    Bx.engrave((s,u)=>[mix(x0,x0+w,s),mix(y0,topY,u)],{n:Math.max(5,Math.round(w/1.7)),spacing:w/Math.max(5,Math.round(w/1.7)),ink,seed:6,step:.6,ends:.8,clip:box,
      tone:(x)=>{const a=(x-cx)/(w/2);return cl(.2+.55*Math.pow(Math.abs(a-L[0]*.4),1.4)+.15*(a>0?a:0))},cut:s=>cl(st(pr,.2,.8)*1.4-s*.4)});
    // the crimped rim: a heavier line with small scallops
    const rc=st(pr,.6,.85);if(rc>0){const R=[];for(let m=0;m<=40;m++){const v=m/40;R.push([x0+w*v,topY+Math.abs(Math.sin(v*Math.PI*6))*-1.4])}cutLine(R,rc,.6,ink,1)}
    // the wire hook: a loop above the cap
    const hc=st(pr,.75,1);if(hc>0){const Lp=[];for(let m=0;m<=30;m++){const a=Math.PI/2+m/30*6.2832*.92;Lp.push([cx+Math.cos(a)*lr,y0-lr+Math.sin(a)*lr])}cutLine(Lp,hc,.45,ink,.8)}
    return {hook}};

  // ---------- heart, clover (contour relief, like the logo treatment) ----------
  const formCache=new Map();
  const formOf=(key,rings)=>{let F=formCache.get(key);if(F)return F;const path=new Path2D();rings.forEach(r=>{r.forEach((q,i)=>i?path.lineTo(q[0],q[1]):path.moveTo(q[0],q[1]));path.closePath()});
    F=Engraving.form({path,polys:()=>rings,strokeWidth:40},{res:1});formCache.set(key,F);return F};
  const relief=(F,size,o,ink)=>{const pr=o.progress??1,L=lightOf(o),sp=o.spacing??Math.max(1.5,size*.035),depth=size*.5;
    Bx.keyline(F,.5,ink,st(pr,0,.3));
    Bx.contours(F,{from:-depth,to:-.6,spacing:sp,ink,seed:o.seed??2,ends:2,
      tone:(x,y,d,nx,ny)=>{const f=cl(-d/depth),lit=nx*L[0]+ny*L[1];return cl((.5-.42*lit)*(1-.75*f)+.06)},
      cut:(s,P,d)=>cl(st(pr,.2,1)*1.6-cl(-d/depth)*.6)})};
  const heartPts=(cx,cy,s,ang=0)=>{const out=[],ca=Math.cos(ang),sa=Math.sin(ang);for(let m=0;m<96;m++){const t=m/96*6.2832,x=16*Math.pow(Math.sin(t),3),y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
    const X=x*s/34,Y=(y+2)*s/34;out.push([cx+X*ca-Y*sa,cy+X*sa+Y*ca])}return out};
  // heart(cx,cy,size,{progress, ink, seed}) · size = width
  P.heart=(cx,cy,size,o={})=>{const ink=o.ink||'b';if((o.progress??1)<=0)return;const F=formOf(['h',cx,cy,size].join(),[heartPts(cx,cy,size)]);relief(F,size,o,ink)};
  // clover(cx,cy,size,{progress, ink, seed, leaves:3}) · three heart leaflets meeting at the centre, a stalk below
  P.clover=(cx,cy,size,o={})=>{const ink=o.ink||'a',pr=o.progress??1,n=o.leaves??3;if(pr<=0)return;
    const rings=[];for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*6.2832,d=size*.25;rings.push(heartPts(cx+Math.cos(a)*d,cy+Math.sin(a)*d,size*.5,a+Math.PI/2).map(p=>p))}
    // heart points at -y in local space; rotate so each leaflet's point is at the centre
    const F=formOf(['c',cx,cy,size,n].join(),rings.map(r=>r));
    cutLine([[cx,cy+size*.1],[cx+size*.08,cy+size*.4],[cx+size*.2,cy+size*.62]],st(pr,0,.3),u=>size*.025*(1-.5*u),ink,2);
    relief(F,size*.55,o,ink)};
  return P};
})();
