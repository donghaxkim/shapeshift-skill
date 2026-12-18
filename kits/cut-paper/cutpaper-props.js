// Cut paper kit: occasion pieces (props), made only with the kit's own process: every piece is CUT from a sheet of
// coloured paper (knife edges), FOLDED or SCORED (flat facets + crease lips in the relief map, so they light from the
// one lamp) and LAID on the stack (overlap shade onto paper laid before it). No vector gradients, no strokes.
// Load after cutpaper.js; every CutPaper(...) instance then has K.props. Pieces go on the current K.layer(i).
//
// Common options: seed, progress (0..1: the pieces are cut and laid one after another, the newest one still being
// pressed down: it sits a hair off and turned, then settles), colour/colour2/light (paper colours; default palette
// K.props.pal), tilt (fold steepness 0..1), shade (overlap shade strength).
//   P.fir(path,o)            bough along a polyline: stem strip, then fringed needle shoots (each centre-folded),
//                            alternating two greens, laid tip-ward as the stem grows
//   P.tree(cx,cy,size,o)     layered cut fir: trunk, then tiers bottom → top, each tier a fringe-bottomed triangle
//                            folded down its centre, each laid over the last with its shade; o.star adds a star
//   P.hollyLeaf(c,len,ang,o) real holly outline (3 spikes a side), folded on the midrib, scored vein + side veins
//   P.berries(c,r,n,o)       punched circles in a cluster, each with a smaller punched pale highlight dot glued on
//   P.holly(cx,cy,s,o)       2–3 leaves fanned + a berry cluster
//   P.star(cx,cy,r,o)        folded paper star: points 5 | 8 (o.points), mountain ridges to the tips, valleys between;
//                            o.rayed = sunburst (alternating long/short rays)
//   P.flake(cx,cy,r,o)       a cut six-arm flake (arms + side branches), arms scored
//   P.snow(box,o)            punched paper dots (+ o.flakes cut flakes) in a hand half-drop; o.fall scrolls them down;
//                            o.avoid(x,y) → true to leave a spot empty
//   P.drift(x0,x1,y,o)       snow line: a scalloped cut strip, its top lip turned up to the lamp
//   P.cord(a,b,o)            hanging paper cord a → b (o.sag), twisted: alternating facets with diagonal creases;
//                            draws on from a
//   P.ribbon(path,o)         ribbon band (o.w) along a polyline, centre-folded, ends turned down; o.from:'mid'
//                            unrolls both ways from the middle; o.pleats = [[x,y],...] gathers creases at points
//   P.bow(cx,cy,s,o)         two folded loops + notched tails + a pleated knot
//   P.bauble(x,y,r,o)        crimped cap + ring hook with its bottom-centre at (x,y); returns the hook point
//   P.dot(x,y,r,o)            punched paper dot;  P.disc(x,y,r,o) punched disc folded into a shallow cone
//   P.heart(cx,cy,s,o)       folded-and-cut heart (centre crease); P.leaf(c,len,ang,o); P.clover(cx,cy,s,o)
(function(){
const mix=(a,b,k)=>a+(b-a)*k, cl=x=>x<0?0:x>1?1:x;
const pal={green:'#2d6544',green2:'#3c7d52',dark:'#1f4a33',red:'#b5262f',red2:'#d0434a',white:'#f7f4ec',gold:'#d6a548',brown:'#6d4b2f',ice:'#e6eef4'};
function Props(K){
  const H=K.hash,P={pal,bold:1};
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In cut paper
  // the marks are the relief, not lines: the shade a piece throws (offset ≥ .55 mark, blur ≥ .3 mark), fold facets
  // (tilt × (1+bold), so the lit and shaded halves differ clearly), creases (width ≥ .25 mark), and the smallest
  // cut part (needle shoot spacing ≥ 1.5 mark, punched dots ≥ .6 mark radius). bold 0.5 ≈ the old fine look.
  const MK=(S=0)=>P.bold*Math.max(6,S/16);P.mark=MK;
  // the sheet's relief strength for the mark rule: pass it to K.light(t,{relief:P.relief()}) on a sheet with pieces
  P.relief=()=>Math.min(.75,.42+.2*P.bold);
  const TL=t=>Math.min(1,t*(1+P.bold)), lit=(x,y,t)=>K.lit(x,y,TL(t??.7));
  const fold=(pts,a,b,o={})=>K.foldPoly(pts,a,b,Object.assign({},o,{tilt:TL(o.tilt??.6),crease:o.crease===0?0:Math.min(1.6,(o.crease??.8)*1.3)}));
  const crease=(p,q,o={})=>K.crease(p,q,Object.assign({},o,{width:Math.max(o.width??.5,.25*MK()),strength:Math.min(1.4,(o.strength??1)*1.4)}));
  const rot=(p,c,a)=>{const s=Math.sin(a),co=Math.cos(a),x=p[0]-c[0],y=p[1]-c[1];return[c[0]+x*co-y*s,c[1]+x*s+y*co]};
  // ---- laying pieces one at a time (stop-motion): returns how many are down, and the newest one's settle (0..1)
  const lay=(n,p)=>{p=p??1;const f=cl(p)*n;return{n:Math.min(n,Math.ceil(f-1e-6)),u:f>=n?1:f-Math.floor(f)||1}};
  // draw fn() as a piece being pressed down: off by a hair and turned, settling as u → 1 (both colour and relief)
  const nudge=(c,u,sd,fn)=>{const k=u>=1?0:(1-u)*(1-u);if(!k)return fn();const L=K.ctx(),d=[(H(sd)-.5)*3*k,(H(sd+1)-.5)*3*k-1.5*k],a=(H(sd+2)-.5)*.12*k;
    for(const g of[L.g,L.rg]){g.save();g.translate(c[0]+d[0],c[1]+d[1]);g.rotate(a);g.translate(-c[0],-c[1])}try{fn()}finally{L.g.restore();L.rg.restore()}};
  const piece=(pts,col,o={})=>{if(o.shade!==0)K.overShade(pts,{strength:Math.max(o.shade??.7,.75),offset:Math.max(o.off??1.4,.55*MK()),blur:Math.max(o.blur??1.2,.3*MK()),rule:o.rule});K.sheet(pts,col,Object.assign({step:o.step??4,dev:o.dev??.18},o.knife||{},{seed:o.seed??1,rule:o.rule}));K.tone(pts,0,{rule:o.rule})};
  // ---- polyline helpers
  const len=pts=>{let s=0;for(let i=1;i<pts.length;i++)s+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);return s};
  const resample=(pts,step,closed)=>{const ps=closed?[...pts,pts[0]]:pts,L=[0];for(let i=1;i<ps.length;i++)L.push(L[i-1]+Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]));
    const T=L[L.length-1],n=Math.max(2,Math.round(T/step)),out=[];let j=0;for(let k=0;k<=(closed?n-1:n);k++){const s=k/n*T;while(j<L.length-2&&L[j+1]<s)j++;const u=(s-L[j])/((L[j+1]-L[j])||1);out.push([mix(ps[j][0],ps[j+1][0],u),mix(ps[j][1],ps[j+1][1],u)])}return out};
  const cut=(pts,frac)=>{if(frac>=1)return pts;const T=len(pts)*frac,out=[pts[0]];let s=0;for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    if(s+d>=T){const u=(T-s)/(d||1);out.push([mix(pts[i-1][0],pts[i][0],u),mix(pts[i-1][1],pts[i][1],u)]);break}s+=d;out.push(pts[i])}return out};
  const normals=(pts,closed)=>pts.map((p,i)=>{const n=pts.length,a=pts[closed?(i-1+n)%n:Math.max(0,i-1)],b=pts[closed?(i+1)%n:Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return[-dy/L,dx/L]});
  // a strip of paper along a centreline, folded along it (mountain): each half a run of flat facets turned to its edge.
  // w = width (number or fn of u). twist>0 = a twisted cord (facets alternate along it). Returns the outline.
  const strip=(cl0,w,o={})=>{const closed=o.closed,pts=resample(cl0,o.step??3,closed),N=normals(pts,closed),n=pts.length,W=i=>typeof w==='function'?w(i/(n-1)):w;
    const Lf=pts.map((p,i)=>[p[0]+N[i][0]*W(i)/2,p[1]+N[i][1]*W(i)/2]),Rt=pts.map((p,i)=>[p[0]-N[i][0]*W(i)/2,p[1]-N[i][1]*W(i)/2]);
    let shape;if(closed){shape=new Path2D();for(const r of[Lf,Rt]){const k=K.knife(r,{step:4,dev:.15,seed:(o.seed||1)+r.length});k.forEach((q,i)=>i?shape.lineTo(...q):shape.moveTo(...q));shape.closePath()}}
    else shape=[...Lf,...Rt.slice().reverse()];
    if(o.colour){if(o.shade!==0)K.overShade(shape,{strength:Math.max(o.shade??.6,.7),offset:Math.max(1.3,.45*MK()),blur:Math.max(1.1,.25*MK()),rule:closed?'evenodd':'nonzero'});
      K.sheet(shape,o.colour,closed?{rule:'evenodd'}:{step:4,dev:.15,seed:o.seed||1});K.tone(shape,0,{rule:closed?'evenodd':'nonzero'})}
    const tilt=o.tilt??.55,m=closed?n:n-1,clip=closed?{clip:shape,clipRule:'evenodd'}:{};
    for(let i=0;i<m;i++){const j=(i+1)%n,mid=[pts[i],pts[j]];
      if(o.twist){const ph=Math.floor(i*(o.step??3)/o.twist)%2?1:-1,t=lit(N[i][0]*ph,N[i][1]*ph,tilt);K.tone([Lf[i],Lf[j],Rt[j],Rt[i]],t,clip);continue}
      const vl=lit(N[i][0],N[i][1],tilt),vr=lit(-N[i][0],-N[i][1],tilt),grow=(a,b,c,d)=>{const cx=(a[0]+b[0]+c[0]+d[0])/4,cy=(a[1]+b[1]+c[1]+d[1])/4;return[a,b,c,d].map(p=>[p[0]+(p[0]-cx)*.08,p[1]+(p[1]-cy)*.08])};
      K.tone(grow(mid[0],mid[1],Lf[j],Lf[i]),vl,clip);K.tone(grow(mid[0],mid[1],Rt[j],Rt[i]),vr,clip)}
    if(o.twist)for(let d=0;d<len(pts);d+=o.twist){const i=Math.min(n-1,Math.round(d/(o.step??3)));if(i>0&&i<n-1)crease(Lf[i],Rt[Math.min(n-1,i+1)],{strength:.5,width:.35})}
    return{shape,pts,Lf,Rt}};
  P.strip=strip;
  // ---- fir: bough along a path
  const needleShoot=(b,ang,L,W,sd)=>{const ax=[Math.cos(ang),Math.sin(ang)],nx=[-ax[1],ax[0]],m=Math.max(4,Math.round(L/3.2)),Ls=[],Rs=[];
    for(let j=0;j<=m;j++){const t=j/m,w=W*Math.pow(Math.sin(Math.PI*Math.min(.98,.12+t*.88)),.6)*(1-.35*t),p=[b[0]+ax[0]*L*t,b[1]+ax[1]*L*t],back=W*.55;
      const jit=1+(H(sd+j)-.5)*.3;if(j===m){Ls.push([b[0]+ax[0]*L*1.06,b[1]+ax[1]*L*1.06]);break}
      // needle tip points outward and backward, notch close to the axis
      Ls.push([p[0]+nx[0]*w*jit-ax[0]*back,p[1]+nx[1]*w*jit-ax[1]*back],[p[0]+nx[0]*w*.28+ax[0]*1.2,p[1]+nx[1]*w*.28+ax[1]*1.2]);
      Rs.push([p[0]-nx[0]*w*jit-ax[0]*back,p[1]-nx[1]*w*jit-ax[1]*back],[p[0]-nx[0]*w*.28+ax[0]*1.2,p[1]-nx[1]*w*.28+ax[1]*1.2])}
    return{pts:[b,...Ls,...Rs.reverse()],tip:[b[0]+ax[0]*L,b[1]+ax[1]*L]}};
  P.fir=(path,o={})=>{const sd=o.seed??1,sz=o.size??1,pts=resample(path,2),T=len(pts),sp=Math.max((o.spacing??8)*sz,1.5*MK()),ns=Math.floor(T/sp),N=normals(pts);
    const g=lay(ns+2,o.progress),stemFrac=cl(g.n/(ns+1));
    strip(cut(pts,Math.max(.05,stemFrac)),u=>(o.stem??3)*sz*(1-.5*u),{colour:o.stemColour||o.colour2||pal.dark,seed:sd,tilt:.5});
    for(let i=0;i<Math.min(ns,g.n-1);i++){const k=Math.min(pts.length-1,Math.round((i+.6)*sp/2)),p=pts[k],side=i%2?1:-1,t=Math.atan2(pts[Math.min(pts.length-1,k+1)][1]-p[1],pts[Math.min(pts.length-1,k+1)][0]-p[0]);
      const a=t+side*(.78+(H(sd+i*3)-.5)*.25),fall=1-.55*(i/ns),Lg=(o.length??30)*sz*fall*(.85+.3*H(sd+i)),sh=needleShoot(p,a,Lg,(o.width??6)*sz*(.8+.3*fall),sd+i*17);
      nudge(p,i===g.n-2?g.u:1,sd+i*5,()=>{piece(sh.pts,i%3===1?(o.colour2||pal.green2):(o.colour||pal.green),{seed:sd+i*7,step:3,dev:.14});fold(sh.pts,p,sh.tip,{tilt:o.tilt??.55,crease:.7})})}};
  // ---- fir tree: layered cut tiers
  P.tree=(cx,cy,s,o={})=>{const n=o.tiers??4,sd=o.seed??1,top=cy-s*.55,bot=cy+s*.32,th=(bot-top)/(1+.62*(n-1)),g=lay(n+1+(o.star?1:0),o.progress);
    if(g.n>0)piece([[cx-s*.05,bot-4],[cx+s*.05,bot-4],[cx+s*.05,bot+s*.14],[cx-s*.05,bot+s*.14]],o.trunk||pal.brown,{seed:sd,step:5});
    for(let k=0;k<n&&k<g.n-1;k++){const i=n-1-k,ap=top+i*th*.62,yb=ap+th,w=s*(.17+.33*(i+1)/n)*(1+(H(sd+i)-.5)*.1),teeth=3+i;
      const pts=[[cx,ap]];for(let j=0;j<=teeth*2;j++){const u=j/(teeth*2),x=cx+w-2*w*u,y=yb+(j%2?-th*.16:0)*(j===0||j===teeth*2?0:1);pts.push([x,y+(H(sd+i*9+j)-.5)*1.2])}
      const pv=[...pts.slice(0,1),...pts.slice(1).reverse()].reverse();// keep winding simple
      nudge([cx,(ap+yb)/2],k===g.n-2?g.u:1,sd+i*3,()=>{piece(pts,i%2?(o.colour2||pal.green2):(o.colour||pal.green),{seed:sd+i*5,step:4,dev:.2,shade:o.shade??.8,off:1.8,blur:1.5});
        fold(pts,[cx,ap],[cx,yb],{tilt:o.tilt??.5,crease:.9})})}
    if(o.star&&g.n>=n+2)P.star(cx,top-1,s*.13,{points:5,colour:o.starColour||pal.gold,seed:sd+3,progress:1})};
  // ---- holly
  const hollyPts=(c,L,ang,W,sd)=>{const ax=[Math.cos(ang),Math.sin(ang)],nx=[-ax[1],ax[0]],at=(t,w)=>[c[0]+ax[0]*L*t+nx[0]*w,c[1]+ax[1]*L*t+nx[1]*w];
    const side=sg=>{const out=[],sp=[.2,.45,.7],prof=t=>W*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.05)),.7);
      out.push(at(.03,sg*W*.12));for(let k=0;k<3;k++){const t0=k?sp[k-1]:.05,t1=sp[k];for(let j=1;j<=3;j++){const t=mix(t0,t1,j/4);out.push(at(t,sg*prof(t)*(.62+.08*Math.abs(j-2))))}
        out.push(at(t1+.02,sg*(prof(t1)*1.18+1.5+(H(sd+k+sg)-.5)*1.2)))}
      for(let j=1;j<=3;j++){const t=mix(.72,.97,j/4);out.push(at(t,sg*prof(t)*.66))}return out};
    return[...side(1),at(1.06,0),...side(-1).reverse()]};
  P.hollyLeaf=(c,L,ang,o={})=>{const sd=o.seed??1,W=(o.width??.24)*L,pts=hollyPts(c,L,ang,W,sd),tip=[c[0]+Math.cos(ang)*L,c[1]+Math.sin(ang)*L];
    piece(pts,o.colour||pal.green,{seed:sd,step:3,dev:.12,shade:o.shade});fold(pts,c,tip,{tilt:o.tilt??.5,crease:1.1});
    const ax=[Math.cos(ang),Math.sin(ang)],nx=[-ax[1],ax[0]];for(const t of[.3,.55,.78])for(const sg of[1,-1]){const a=[c[0]+ax[0]*L*t,c[1]+ax[1]*L*t],b=[a[0]+(nx[0]*sg*W*.62+ax[0]*W*.4),a[1]+(nx[1]*sg*W*.62+ax[1]*W*.4)];crease(a,b,{strength:.45,width:.35})}};
  P.berries=(c,r,n,o={})=>{const sd=o.seed??1,g=lay(n,o.progress),l=K.lamp();
    for(let i=0;i<g.n;i++){const a=i*2.4+H(sd)*6,d=i?r*(i<4?1.9:2.9)*(.9+.2*H(sd+i)):0,p=[c[0]+Math.cos(a)*d,c[1]+Math.sin(a)*d],rr=r*(.9+.2*H(sd+i*7));
      nudge(p,i===g.n-1?g.u:1,sd+i,()=>{piece(K.poly.circle(p[0],p[1],rr,16),i%3===2?(o.colour2||pal.red2):(o.colour||pal.red),{seed:sd+i,step:2.2,dev:.1,shade:o.shade??.8,off:1.2});
        K.tone(K.poly.circle(p[0],p[1],rr,16),-.18);
        piece(K.poly.circle(p[0]+l[0]*rr*.38,p[1]+l[1]*rr*.42,rr*.22,10),o.light||'#f3d6cf',{seed:sd+i*3,step:1.4,dev:.06,shade:.25,off:.5,blur:.5})})}};
  P.holly=(cx,cy,s,o={})=>{const sd=o.seed??1,nl=o.leaves??3,a0=o.angle??-Math.PI/2,g=lay(nl+1,o.progress),span=o.spread??1.25;
    for(let i=0;i<Math.min(nl,g.n);i++){const a=a0+(nl>1?(i/(nl-1)-.5)*span*2:0)+(H(sd+i)-.5)*.2;
      nudge([cx,cy],i===g.n-1?g.u:1,sd+i,()=>P.hollyLeaf([cx,cy],s*(.95+.15*H(sd+i*2)),a,{seed:sd+i*11,colour:i%2?(o.colour2||pal.green2):(o.colour||pal.green)}))}
    if(g.n>nl)P.berries([cx,cy],s*.11,o.berries??3,{seed:sd+5,progress:g.u,colour:o.berryColour})};
  // ---- star: folded paper star (raised centre, mountain ridges to the tips, valleys between)
  P.star=(cx,cy,r,o={})=>{const n=o.points??5,sd=o.seed??1,ri=r*(o.inner??(n===5?.44:n===8?.5:.55)),rot=o.rotate??-Math.PI/2,h=r*(o.height??.28);
    const tips=[],vals=[];for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n,rr=o.rayed&&i%2?r*.72:r;tips.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr]);const b=a+Math.PI/n;vals.push([cx+Math.cos(b)*ri,cy+Math.sin(b)*ri])}
    const out=[];for(let i=0;i<n;i++)out.push(tips[i],vals[i]);
    const g=lay(1,o.progress);if(!g.n)return;
    nudge([cx,cy],g.u,sd,()=>{piece(out,o.colour||pal.gold,{seed:sd,step:o.rayed?3:5,dev:.15,shade:o.shade??.75,off:1.6});
      const l=K.lamp(),face=(A,B)=>{const ax=A[0]-cx,ay=A[1]-cy,bx=B[0]-cx,by=B[1]-cy;let nx=ay*0-(-h)*by,ny=(-h)*bx-ax*0,nz=ax*by-ay*bx;nx=(ay*(-h)-(-h)*by);ny=((-h)*bx-ax*(-h));
        if(nz<0){nx=-nx;ny=-ny;nz=-nz}const L=Math.hypot(nx,ny,nz)||1;return(nx*l[0]+ny*l[1])/L*(o.gain??1.25)*(1+.5*P.bold)};
      for(let i=0;i<n;i++){const A=tips[i],B=vals[i],Z=vals[(i-1+n)%n];K.tone([[cx,cy],Z,A],face(Z,A));K.tone([[cx,cy],A,B],face(A,B))}
      for(let i=0;i<n;i++){crease([cx,cy],tips[i],{strength:.9,width:.4});crease([cx,cy],vals[i],{strength:.6,width:.35,valley:1})}})};
  // ---- snow
  P.flake=(cx,cy,r,o={})=>{const sd=o.seed??1,a0=o.angle??H(sd)*1,w=r*.17,sh=new Path2D(),arms=[];
    const add=pts=>{const k=K.knife(pts,{step:2.5,dev:.08,seed:sd+arms.length});k.forEach((q,i)=>i?sh.lineTo(...q):sh.moveTo(...q));sh.closePath();arms.push(pts)};
    for(let i=0;i<6;i++){const a=a0+i*Math.PI/3,ax=[Math.cos(a),Math.sin(a)],nx=[-ax[1],ax[0]],P0=(t,s)=>[cx+ax[0]*r*t+nx[0]*s,cy+ax[1]*r*t+nx[1]*s];
      add([P0(0,-w/2),P0(.86,-w/2),P0(1,0),P0(.86,w/2),P0(0,w/2)]);
      for(const sg of[1,-1]){const b=P0(.5,0),e=[b[0]+(ax[0]*.6+nx[0]*sg*.8)*r*.36,b[1]+(ax[1]*.6+nx[1]*sg*.8)*r*.36],d=[e[0]-b[0],e[1]-b[1]],L=Math.hypot(...d),m=[-d[1]/L*w*.4,d[0]/L*w*.4];
        add([[b[0]+m[0],b[1]+m[1]],[e[0]+m[0],e[1]+m[1]],[e[0]-m[0],e[1]-m[1]],[b[0]-m[0],b[1]-m[1]]])}}
    add(K.poly.circle(cx,cy,w*1.1,10));
    K.overShade(sh,{strength:Math.max(o.shade??.6,.7),offset:Math.max(1.1,.45*MK()),blur:Math.max(.9,.25*MK())});K.sheet(sh,o.colour||pal.white,{rule:'nonzero'});K.tone(sh,0);
    for(let i=0;i<6;i++){const a=a0+i*Math.PI/3;fold(arms[i*3],[cx,cy],[cx+Math.cos(a)*r,cy+Math.sin(a)*r],{tilt:.5,crease:.7})}};
  P.snow=(box,o={})=>{const[x0,y0,x1,y1]=box,sd=o.seed??1,sp=o.spacing??34,fall=o.fall??0,list=[];
    for(let i=0;x0+i*sp<=x1;i++)for(let j=-1;y0+j*sp<=y1+sp;j++){let x=x0+i*sp+(H(sd+i*7+j)-.5)*sp*.35,y=y0+j*sp+(i%2?sp/2:0)+(H(sd+i*3+j*11)-.5)*sp*.35+fall;
      y=y0+((y-y0)%(y1-y0+sp)+(y1-y0+sp))%(y1-y0+sp);if(y>y1||x<x0||x>x1)continue;if(o.avoid&&o.avoid(x,y))continue;list.push([x,y,H(sd+i*13+j*5)])}
    const g=lay(list.length,o.progress);
    for(let i=0;i<g.n;i++){const[x,y,h]=list[i];
      nudge([x,y],i===g.n-1?g.u:1,sd+i,()=>{if(o.flakes&&h<o.flakes)P.flake(x,y,(o.flakeSize??7)*(.8+.4*H(sd+i)),{seed:sd+i*3,colour:o.colour});
        else piece(K.poly.circle(x,y,Math.max(o.dot??2.6,.6*MK())*(.75+.5*h),12),o.colour||pal.white,{seed:sd+i,step:1.8,dev:.08,shade:o.shade??.55,off:.9,blur:.7})})}};
  P.drift=(x0,x1,y,o={})=>{const sd=o.seed??1,yb=o.bottom??y+40,top=[];let x=x0;while(x<x1){const w=(o.hump??38)*(.7+.6*H(sd+x)),h=(o.height??7)*(.6+.8*H(sd+x*3));
      for(let j=0;j<=6;j++){const u=j/6;top.push([x+w*u,y-Math.sin(Math.PI*u)*h])}x+=w}
    const g=lay(1,o.progress);if(!g.n)return;const pts=[...top.map(p=>[Math.min(p[0],x1),p[1]]),[x1,yb],[x0,yb]];
    nudge([(x0+x1)/2,y],g.u,sd,()=>{piece(pts,o.colour||pal.white,{seed:sd,step:4,dev:.2,shade:o.shade??.6,off:1.6});
      const lip=top.map(p=>[p[0],p[1]+3.2]).reverse();K.tone([...top,...lip],lit(0,-1,.6));K.tone([...lip.map(p=>[p[0],p[1]]),...top.map(p=>[p[0],p[1]+6]).reverse()],-.1);
      for(let i=0;i<top.length-1;i+=1)crease(lip[lip.length-1-i],lip[lip.length-2-i]||lip[0],{strength:.4,width:.3})})};
  // ---- cord, ribbon, bow
  P.cord=(a,b,o={})=>{const sag=o.sag??18,n=24,pts=[];for(let i=0;i<=n;i++){const u=i/n;pts.push([mix(a[0],b[0],u),mix(a[1],b[1],u)+sag*4*u*(1-u)])}
    const pr=cl(o.progress??1);if(pr<=0)return;strip(cut(pts,Math.max(.02,pr)),o.w??2.2,{colour:o.colour||pal.gold,twist:o.twistLen??4,step:1.2,tilt:.55,shade:o.shade??.6,seed:o.seed})};
  P.ribbon=(path,o={})=>{const pr=cl(o.progress??1);if(pr<=0)return;let pts=resample(path,2);
    if(o.from==='mid'){const m=Math.floor(pts.length/2),k=Math.max(1,Math.round(m*pr));pts=pts.slice(m-k,m+k+1)}else pts=cut(pts,pr);
    const w=o.w??12,S=strip(pts,w,{colour:o.colour||pal.red,tilt:o.tilt??.42,shade:o.shade??.6,seed:o.seed,step:4});
    // ends turned down over an edge: a facet tipping away along the ribbon
    if(o.turn&&pr>=1)for(const[e,f]of[[0,1],[pts.length-1,pts.length-2]]){const p=pts[e],q=pts[f],d=[p[0]-q[0],p[1]-q[1]],L=Math.hypot(...d),u=[d[0]/L,d[1]/L],nn=[-u[1]*w/2,u[0]*w/2],b=[p[0]-u[0]*o.turn,p[1]-u[1]*o.turn];
      K.tone([[b[0]+nn[0]*1.2,b[1]+nn[1]*1.2],[p[0]+nn[0]*1.2,p[1]+nn[1]*1.2],[p[0]-nn[0]*1.2,p[1]-nn[1]*1.2],[b[0]-nn[0]*1.2,b[1]-nn[1]*1.2]],lit(u[0],u[1],.8)-.25);crease([b[0]+nn[0],b[1]+nn[1]],[b[0]-nn[0],b[1]-nn[1]],{strength:1})}
    // gathers: where the ribbon is pinched (under a knot or tuck) short pleat creases fan out along it
    for(const g of o.pleats||[]){let bi=0,bd=1e9;pts.forEach((p,i)=>{const d=Math.hypot(p[0]-g[0],p[1]-g[1]);if(d<bd){bd=d;bi=i}});if(bd>w)continue;
      const N=normals(pts)[bi],T=[N[1],-N[0]];for(const sgn of[1,-1])for(let k=0;k<3;k++){const off=(k-1)*w*.28,a=[g[0]+N[0]*off+T[0]*sgn*2,g[1]+N[1]*off+T[1]*sgn*2],L=(o.pleatLen??18)*(1-.25*Math.abs(k-1)),b=[a[0]+T[0]*sgn*L+N[0]*off*.5,a[1]+T[1]*sgn*L+N[1]*off*.5];
        K.pleat(a,b,{width:(o.pleatWidth??w*.16)*(1-.3*Math.abs(k-1)),valley:k!==1,tilt:o.pleatTilt??.8})}}
    return S};
  P.bow=(cx,cy,s,o={})=>{const sd=o.seed??1,a0=o.angle??0,w=s*(o.w??.16),col=o.colour||pal.red,g=lay(5,o.progress),R=p=>rot(p,[cx,cy],a0);
    const tail=sg=>{const pts=[[cx,cy],[cx+sg*s*.18,cy+s*.35],[cx+sg*s*.32,cy+s*.75]].map(R);return pts};
    for(const[i,sg]of[[0,-1],[1,1]])if(g.n>i){const t=tail(sg);nudge([cx,cy],g.n-1===i?g.u:1,sd+i,()=>{const S=strip(t,w,{colour:col,seed:sd+i,tilt:.45,shade:o.shade??.6});
      const e=t[2],q=t[1],d=[e[0]-q[0],e[1]-q[1]],L=Math.hypot(...d),u=[d[0]/L,d[1]/L];K.ctx().g.save();K.ctx().g.globalCompositeOperation='destination-out';K.ctx().g.beginPath();
      K.ctx().g.moveTo(e[0]+u[0]*.5-u[1]*w,e[1]+u[1]*.5+u[0]*w);K.ctx().g.lineTo(e[0]-u[0]*w*.7,e[1]-u[1]*w*.7);K.ctx().g.lineTo(e[0]+u[0]*.5+u[1]*w,e[1]+u[1]*.5-u[0]*w);K.ctx().g.fill();K.ctx().g.restore()})}
    for(const[i,sg]of[[2,-1],[3,1]])if(g.n>i){const pts=[];for(let j=0;j<40;j++){const t=j/40*Math.PI*2,pinch=.35+.65*Math.pow((1-Math.cos(t))/2,.7);
        pts.push(R([cx+sg*(s*.27-Math.cos(t)*s*.27),cy+Math.sin(t)*s*.2*pinch]))}
      nudge([cx,cy],g.n-1===i?g.u:1,sd+i,()=>{strip(pts,w,{closed:1,colour:col,seed:sd+i,tilt:.55,shade:o.shade??.65});
        for(const k of[-1,0,1]){const a=R([cx+sg*w*.6,cy+k*w*.35]),b=R([cx+sg*s*.2,cy+k*s*.13]);crease(a,b,{strength:.6,width:.4,valley:k!==0})}})}
    if(g.n>4)nudge([cx,cy],g.u,sd+4,()=>{const kn=[[-.55,-.6],[.55,-.6],[.62,.6],[-.62,.6]].map(([x,y])=>R([cx+x*w,cy+y*w*1.1]));piece(kn,o.colour2||col,{seed:sd+9,step:3,shade:.85,off:1.3});
      fold(kn,R([cx-w,cy]),R([cx+w,cy]),{tilt:.5,crease:.8})})};
  // ---- bauble cap + hook
  P.bauble=(x,y,r,o={})=>{const w=r*.5,h=r*.24,sd=o.seed??1,g=lay(2,o.progress),hook=[x,y-h-r*.42];
    if(g.n>0)nudge([x,y],g.n===1?g.u:1,sd,()=>{const cap=[[x-w/2,y-h],[x+w/2,y-h],[x+w/2,y+1.5],[x-w/2,y+1.5]];piece(cap,o.colour||pal.gold,{seed:sd,step:3,dev:.1,shade:.8});
      const k=6;for(let i=0;i<k;i++){const a=x-w/2+w*i/k,b=a+w/k;K.tone([[a,y-h],[b,y-h],[b,y+1.5],[a,y+1.5]],i%2?lit(1,0,.5):lit(-1,0,.5));if(i)crease([a,y-h+.6],[a,y+1],{strength:.6,width:.3,valley:i%2})}
      K.tone([[x-w/2,y-h],[x+w/2,y-h],[x+w/2,y-h+1.4],[x-w/2,y-h+1.4]],lit(0,-1,.7))});
    if(g.n>1)nudge([x,y],g.u,sd+1,()=>{const c=[x,y-h-r*.2],rr=r*.2,ring=K.poly.circle(c[0],c[1],rr,24);strip(ring,r*.07,{closed:1,colour:o.hookColour||o.colour||pal.gold,tilt:.6,shade:.6,step:1.5})});
    return hook};
  // a punched paper dot (snow, confetti) and a punched disc folded into a shallow cone (bauble body, berry, sun)
  P.dot=(x,y,r,o={})=>piece(K.poly.circle(x,y,r,12),o.colour||pal.white,{seed:o.seed??x*3.1+y,step:1.8,dev:.08,shade:o.shade??.55,off:.9,blur:.7});
  const fc={};P.disc=(x,y,r,o={})=>{const pts=K.poly.circle(x,y,r,40),kk=[x,y,r].join();piece(pts,o.colour||pal.red,{seed:o.seed??9,step:5,dev:.2,shade:o.shade??.7,off:1.6});K.ridge(fc[kk]??=K.field(pts),{tilt:TL(o.tilt??.45)})};
  // ---- other occasions: heart, leaf, clover
  const heartPts=(cx,cy,s,a=0)=>{const out=[];for(let i=0;i<48;i++){const t=i/48*Math.PI*2;out.push(rot([cx+16*Math.pow(Math.sin(t),3)*s/32,cy-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*s/32],[cx,cy],a))}return out};
  P.heart=(cx,cy,s,o={})=>{const g=lay(1,o.progress);if(!g.n)return;const a=o.angle??0,pts=heartPts(cx,cy,s,a);
    nudge([cx,cy],g.u,o.seed??1,()=>{piece(pts,o.colour||pal.red,{seed:o.seed??1,step:4,dev:.15,shade:o.shade??.75,off:1.6});fold(pts,rot([cx,cy-s*.3],[cx,cy],a),rot([cx,cy+s*.55],[cx,cy],a),{tilt:o.tilt??.5,crease:1})})};
  P.leaf=(c,L,ang,o={})=>{const sd=o.seed??1,W=(o.width??.32)*L,ax=[Math.cos(ang),Math.sin(ang)],nx=[-ax[1],ax[0]],bend=(o.bend??.08)*L,pts=[],m=16;
    for(const sg of[1,-1])for(let j=0;j<=m;j++){const t=sg>0?j/m:1-j/m,w=W*Math.pow(Math.sin(Math.PI*t),.85)*(1-.25*t),bb=bend*Math.sin(Math.PI*t);pts.push([c[0]+ax[0]*L*t+nx[0]*(sg*w/1+bb),c[1]+ax[1]*L*t+nx[1]*(sg*w+bb)])}
    const g=lay(1,o.progress);if(!g.n)return;const tip=[c[0]+ax[0]*L,c[1]+ax[1]*L];
    nudge(c,g.u,sd,()=>{piece(pts,o.colour||pal.green,{seed:sd,step:3.5,dev:.14,shade:o.shade});fold(pts,c,tip,{tilt:o.tilt??.5,crease:1});
      for(const t of[.25,.45,.65])for(const sg of[1,-1]){const a=[c[0]+ax[0]*L*t+nx[0]*bend*Math.sin(Math.PI*t),c[1]+ax[1]*L*t+nx[1]*bend*Math.sin(Math.PI*t)];crease(a,[a[0]+(ax[0]*.5+nx[0]*sg*.7)*W*.9,a[1]+(ax[1]*.5+nx[1]*sg*.7)*W*.9],{strength:.4,width:.3})}})};
  P.clover=(cx,cy,s,o={})=>{const g=lay(4,o.progress),sd=o.seed??1;
    if(g.n>0)strip(cut([[cx,cy],[cx+s*.08,cy+s*.4],[cx+s*.22,cy+s*.75]],g.n===1?g.u:1),s*.07,{colour:o.colour2||pal.green2,seed:sd,tilt:.5});
    for(let i=0;i<3&&i<g.n-1;i++){const a=-Math.PI/2+i*2*Math.PI/3,d=s*.27,c=[cx+Math.cos(a)*d,cy+Math.sin(a)*d];P.heart(c[0],c[1],s*.5,{angle:a+Math.PI/2,colour:i%2?(o.colour2||pal.green2):(o.colour||pal.green),seed:sd+i,progress:i===g.n-2?g.u:1})}};
  // ================= Lunar New Year pieces =================
  // Each is cut from paper, folded/scored and laid in hand order like the pieces above (progress 0..1, on twos).
  // o.swing (radians) hangs a piece about its top point (for a live hold: a lantern or tassel swaying in a draft).
  const around=(c,a,fn)=>{if(!a)return fn();const L=K.ctx();for(const g of[L.g,L.rg]){g.save();g.translate(c[0],c[1]);g.rotate(a);g.translate(-c[0],-c[1])}try{fn()}finally{L.g.restore();L.rg.restore()}};
  P.around=around;
  Object.assign(pal,{lred:'#c3272b',lred2:'#d9423a',plum:'#d2394a',pink:'#f2b8bd',branch:'#3b2a22',gold2:'#e6bf62',ink:'#1d1b1c'});
  // crimped paper cap (alternating facets): a band x∈[x-w/2,x+w/2], y∈[y0,y1]; flare widens the far end (a tassel cap)
  const crimp=(x,y0,y1,w,o={})=>{const fl=o.flare??0,n=Math.max(4,Math.round(w/(.9*MK()))),pts=[[x-w/2,y0],[x+w/2,y0],[x+w/2*(1+fl),y1],[x-w/2*(1+fl),y1]];
    piece(pts,o.colour||pal.gold,{seed:o.seed??1,step:3,dev:.1,shade:o.shade??.8});
    for(let i=0;i<n;i++){const a0=i/n,a1=(i+1)/n,X=(u,y)=>x-w/2*(1+fl*(y-y0)/((y1-y0)||1))+w*(1+fl*(y-y0)/((y1-y0)||1))*u;
      K.tone([[X(a0,y0),y0],[X(a1,y0),y0],[X(a1,y1),y1],[X(a0,y1),y1]],i%2?lit(1,0,.5):lit(-1,0,.5));if(i)crease([X(a0,y0)+.3,y0+.4],[X(a0,y1),y1-.4],{strength:.6,width:.3,valley:i%2})}
    K.tone([[x-w/2,y0],[x+w/2,y0],[x+w/2,y0+Math.min(2,(y1-y0)*.25)],[x-w/2,y0+Math.min(2,(y1-y0)*.25)]],lit(0,-1,.7))};
  // a diamond knot (folded on both diagonals: four facets)
  const knot=(c,r,o={})=>{const d=[[c[0],c[1]-r],[c[0]+r,c[1]],[c[0],c[1]+r],[c[0]-r,c[1]]];piece(d,o.colour||pal.gold,{seed:o.seed??3,step:2.5,dev:.08,shade:.8});
    for(let i=0;i<4;i++){const A=d[i],B=d[(i+1)%4],m=[(A[0]+B[0])/2-c[0],(A[1]+B[1])/2-c[1]];K.tone([c,A,B],lit(m[0],m[1],.6))}
    crease(d[0],d[2],{strength:.6,width:.3});crease(d[1],d[3],{strength:.6,width:.3,valley:1})};
  // ---- tassel: a small diamond knot, a crimped cap, then a red paper fringe whose slits are cut one by one.
  //      (x,y) = top (where it hangs); len = total length; o.swing hangs it; o.lag bends the fringe further (follow-through)
  P.tassel=(x,y,len,o={})=>{const sd=o.seed??1,w=o.w??len*.34,kr=Math.max(len*.07,.5*MK()),capH=len*.16,y1=y+kr*2+capH,fy=y1+len*.62,g=lay(4,o.progress),col=o.colour||pal.lred;
    around([x,y],o.swing||0,()=>{
      if(g.n>0)nudge([x,y+kr],g.n===1?g.u:1,sd,()=>{strip([[x,y-(o.cord??0)],[x,y+kr]],Math.max(1.6,.3*MK()),{colour:o.cordColour||col,twist:3,step:1,seed:sd})});
      if(g.n>1)nudge([x,y+kr],g.n===2?g.u:1,sd+1,()=>knot([x,y+kr],kr,{colour:o.knotColour||pal.gold,seed:sd+1}));
      if(g.n>2)around([x,y1],o.lag||0,()=>nudge([x,y1],g.n===3?g.u:1,sd+2,()=>{
        const fw=w*(o.flare??1.3),wt=w*.82,F=[[x-wt/2,y1-1],[x+wt/2,y1-1],[x+fw/2,fy],[x-fw/2,fy]];piece(F,col,{seed:sd+2,step:3,dev:.15,shade:.8});
        // strands: thin facets turned alternately (the fringe is a bundle, not a flat card)
        const ns=Math.max(3,Math.floor(fw/(1.1*MK())));for(let i=0;i<ns;i++){const u0=i/ns,u1=(i+1)/ns,X=(u,yy)=>mix(x-mix(w,fw,(yy-y1)/(fy-y1))/2,x+mix(w,fw,(yy-y1)/(fy-y1))/2,u);
          K.tone([[X(u0,y1),y1],[X(u1,y1),y1],[X(u1,fy),fy],[X(u0,fy),fy]],(i%2?lit(1,0,.35):lit(-1,0,.35))+(H(sd+i)-.5)*.15)}
        // slits cut up from the bottom, as many as progress allows (the last strand's cut still opening)
        const cutN=g.n>3?Math.ceil(lay(ns-1,g.u).n):0;for(let i=1;i<=Math.min(ns-1,cutN);i++){const u=i/ns,sw=Math.max(.7,.22*MK()),top=y1+(fy-y1)*(.18+.08*H(sd+i*5));
          const xa=mix(x-w/2,x-fw/2,1)+(fw)*u,xt=mix(x-w/2,x+w/2,u)+(xa-mix(x-w/2,x+w/2,u))*.18;K.window([[xt,top],[xa-sw/2,fy+2],[xa+sw/2,fy+2]],{step:6,dev:.1,overcut:0})}}));
      if(g.n>2)nudge([x,y1],g.n===3?g.u:1,sd+3,()=>crimp(x,y+kr*2-.5,y1+1,w*.78,{colour:o.capColour||pal.gold,seed:sd+3,flare:.12}))})};
  // ---- round palace lantern: the body (an ellipse of red paper) is laid, its ribs are scored as curved meridians
  //      (each gore a flat facet turned towards its side, so the body reads round), gold caps top and bottom, the
  //      hanging cord, then the tassel. (cx,cy) = body centre, r = half width. Returns the hang point.
  P.lantern=(cx,cy,r,o={})=>{const sd=o.seed??1,ry=r*(o.squash??.82),nr=o.ribs??7,col=o.colour||pal.lred,g=lay(5,o.progress),capW=r*(o.cap??.62),capH=Math.max(r*.16,1.2*MK()),top=cy-ry,bot=cy+ry,hang=[cx,top-capH-(o.hang??r*.5)];
    const meri=(th,n=18)=>{const out=[];for(let j=0;j<=n;j++){const v=-1+2*j/n,yy=cy+v*ry*.985,s=Math.sqrt(Math.max(0,1-v*v));out.push([cx+Math.sin(th)*r*s,yy])}return out};
    around(hang,o.swing||0,()=>{
      if(g.n>3)P.cord(hang,[cx,top-capH+1],{sag:0,w:Math.max(1.8,.32*MK()),colour:o.cordColour||pal.gold,progress:g.n===4?g.u:1,seed:sd});
      if(g.n>0)nudge([cx,cy],g.n===1?g.u:1,sd,()=>{const body=[];for(let i=0;i<64;i++){const a=i/64*Math.PI*2;body.push([cx+Math.cos(a)*r,cy+Math.sin(a)*ry])}
        piece(body,col,{seed:sd,step:4,dev:.18,shade:o.shade??.8,off:2});
        // gores between meridians, toned by which way they face; the ribs are scored along the meridians
        const ths=[...Array(nr+1)].map((_,i)=>-Math.PI/2+Math.PI*i/nr);
        for(let i=0;i<nr;i++){const A=meri(ths[i]),B=meri(ths[i+1]).reverse(),mid=(ths[i]+ths[i+1])/2;K.tone([...A,...B],lit(Math.sin(mid),-.18,.18+.5*Math.abs(Math.sin(mid)))+(i%2?.04:-.04),{clip:body})}
        const ribsN=g.n>1?nr-1:Math.floor((nr-1)*g.u*.999);
        for(let i=1;i<=ribsN;i++){const M=meri(ths[i],12);for(let j=0;j<M.length-1;j++)crease(M[j],M[j+1],{strength:.75,width:.42,seed:sd+i*20+j})}
        // the body's top and bottom shade under the caps (a round body turns away there)
        K.tone([[cx-r,top],[cx+r,top],[cx+r,top+ry*.18],[cx-r,top+ry*.18]],-.18,{clip:body});K.tone([[cx-r,bot-ry*.22],[cx+r,bot-ry*.22],[cx+r,bot],[cx-r,bot]],-.32,{clip:body})});
      if(g.n>2)nudge([cx,cy],g.n===3?g.u:1,sd+1,()=>{crimp(cx,top-capH,top+capH*.45,capW,{colour:o.capColour||pal.gold,seed:sd+1});crimp(cx,bot-capH*.45,bot+capH,capW,{colour:o.capColour||pal.gold,seed:sd+2})});
      if(g.n>4&&o.tassel!==false)P.tassel(cx,bot+capH-1,o.tasselLen??r*1.05,{seed:sd+5,progress:g.u,colour:o.tasselColour||col,lag:o.lag,w:r*.3})});
    return hang};
  // ---- plum blossom: five round petals laid one over the next (each turned out from the centre, so the flower is
  //      a shallow cup), a gold punched centre, stamens scored. P.plum lays a jointed branch, then flowers and buds.
  P.blossom=(cx,cy,r,o={})=>{const sd=o.seed??1,a0=o.angle??H(sd)*1.3,g=lay(o.bud?1:7,o.progress),col=o.colour||pal.plum;
    if(o.bud){if(g.n)nudge([cx,cy],g.u,sd,()=>{const pts=K.poly.circle(cx,cy,r*.5,16);piece(pts,col,{seed:sd,step:2,dev:.08,shade:.75,off:1.2});fold(pts,[cx,cy-r*.5],[cx,cy+r*.5],{tilt:.35,crease:.5})});return}
    for(let i=0;i<5&&i<g.n;i++){const a=a0+i*Math.PI*2/5,c=[cx+Math.cos(a)*r*.52,cy+Math.sin(a)*r*.52],pts=K.poly.circle(c[0],c[1],r*.46,18).map((p,j)=>{const d=Math.atan2(p[1]-cy,p[0]-cx)-a,nb=Math.cos(d)>.97?.92:1;return[c[0]+(p[0]-c[0])*nb,c[1]+(p[1]-c[1])*nb]});
      nudge(c,i===g.n-1?g.u:1,sd+i,()=>{piece(pts,i%2?(o.colour2||col):col,{seed:sd+i*3,step:2.4,dev:.1,shade:.7,off:Math.max(1,.4*MK()),blur:Math.max(.9,.22*MK())});
        K.tone(pts,lit(Math.cos(a),Math.sin(a),.35));crease([cx+Math.cos(a)*r*.2,cy+Math.sin(a)*r*.2],[cx+Math.cos(a)*r*.7,cy+Math.sin(a)*r*.7],{strength:.35,width:.3,valley:1})})}
    if(g.n>5)nudge([cx,cy],g.n===6?g.u:1,sd+7,()=>{for(let i=0;i<5;i++){const a=a0+Math.PI/5+i*Math.PI*2/5;crease([cx+Math.cos(a)*r*.18,cy+Math.sin(a)*r*.18],[cx+Math.cos(a)*r*.62,cy+Math.sin(a)*r*.62],{strength:.8,width:.35})}});
    if(g.n>6)nudge([cx,cy],g.u,sd+8,()=>{const pts=K.poly.circle(cx,cy,Math.max(r*.2,.6*MK()),12);piece(pts,o.centre||pal.gold,{seed:sd+9,step:1.6,dev:.06,shade:.6,off:.8,blur:.6});K.tone(pts,lit(-1,-1,.3))})};
  P.plum=(path,o={})=>{const sd=o.seed??1,sz=o.size??1,pts=resample(path,2),T=len(pts),N=normals(pts),fl=o.flowers??5,bd=o.buds??3,tw=o.twigs??2,g=lay(2+tw+fl+bd,o.progress);
    // the branch: a dark strip, thick at the base, kinked (plum wood is angular), scored along one side like bark
    const stemFrac=g.n>1?1:g.u;strip(cut(pts,Math.max(.04,stemFrac)),u=>Math.max((o.stem??9)*sz*(1-.6*u),.5*MK()),{colour:o.branchColour||pal.branch,seed:sd,tilt:.4,step:4});
    const twigs=[];for(let i=0;i<tw;i++){const u=.3+.45*i/Math.max(1,tw-1)+(H(sd+i)-.5)*.1,k=Math.min(pts.length-1,Math.round(u*(pts.length-1))),p=pts[k],side=i%2?1:-1,L=T*(.28+.1*H(sd+i*3));
      const a=[p[0]+N[k][0]*side*L*.5+(pts[Math.min(pts.length-1,k+4)][0]-p[0])*1.5,p[1]+N[k][1]*side*L*.5+(pts[Math.min(pts.length-1,k+4)][1]-p[1])*1.5],b=[a[0]+N[k][0]*side*L*.45+(H(sd+i*7)-.5)*L*.3,a[1]+N[k][1]*side*L*.45-L*.2];
      twigs.push(resample([p,a,b],2))}
    twigs.forEach((tp,i)=>{if(g.n>2+i||(g.n===2+i&&g.u))strip(cut(tp,g.n>2+i?1:g.u),u=>Math.max((o.stem??9)*sz*.6*(1-.5*u),.4*MK()),{colour:o.branchColour||pal.branch,seed:sd+i*9,tilt:.4,step:4})});
    // flower and bud places: along the branch and twigs, alternating sides, sitting on the wood
    const all=[pts,...twigs],spots=[];for(let i=0;i<fl+bd;i++){const line=all[i%all.length],j=Math.floor(i/all.length),m=Math.ceil((fl+bd)/all.length),u=.3+.68*((j+.5)/m)+(H(sd+i)-.5)*.08,k=Math.min(line.length-1,Math.round(u*(line.length-1)));spots.push(line[k])}
    for(let i=0;i<fl+bd;i++){const n0=2+tw+i;if(g.n<=n0)break;const p=spots[i],u=g.n===n0+1?g.u:1;
      if(i<fl)P.blossom(p[0],p[1],(o.flower??14)*sz*(.85+.3*H(sd+i*5)),{seed:sd+i*13,progress:u,colour:o.colour,colour2:o.colour2,centre:o.centre});
      else P.blossom(p[0],p[1],(o.flower??14)*sz*.62,{bud:1,seed:sd+i*13,progress:u,colour:o.colour})}};
  // ---- firecracker string: the cord draws on from the top, then crackers are laid top to bottom, alternately
  //      left and right; each is a rolled tube (three facets across: lit, flat, shaded) with a gold wrap and a fuse
  P.firecrackers=(a,n,o={})=>{const sd=o.seed??1,L=o.size??26,w=Math.max(L*.34,1.6*MK()),gap=o.gap??L*.42,b=[a[0],a[1]+gap*(n+.6)],g=lay(n+1,o.progress),col=o.colour||pal.lred;
    around(a,o.swing||0,()=>{
      P.cord(a,b,{sag:0,w:Math.max(1.8,.3*MK()),colour:o.cordColour||pal.gold,progress:g.n>1?1:g.u,seed:sd});
      for(let i=0;i<n&&i<g.n-1;i++){const side=i%2?1:-1,y=a[1]+gap*(i+.8),ang=Math.PI/2+side*(.95+(H(sd+i)-.5)*.2),ax=[Math.cos(ang),Math.sin(ang)],nx=[-ax[1],ax[0]],p0=[a[0]+ax[0]*1.5,y+ax[1]*1.5];
        const P4=(t,s)=>[p0[0]+ax[0]*L*t+nx[0]*w*s,p0[1]+ax[1]*L*t+nx[1]*w*s],tube=[P4(0,-.5),P4(1,-.5),P4(1,.5),P4(0,.5)];
        nudge(p0,i===g.n-2?g.u:1,sd+i,()=>{piece(tube,i%3===2?(o.colour2||pal.lred2):col,{seed:sd+i*5,step:3,dev:.12,shade:.8,off:Math.max(1.2,.45*MK())});
          for(const[s0,s1,v]of[[-.5,-.17,lit(nx[0],nx[1],.55)],[-.17,.17,.02],[.17,.5,lit(-nx[0],-nx[1],.55)]])K.tone([P4(0,s0),P4(1,s0),P4(1,s1),P4(0,s1)],v);
          crease(P4(.04,-.17),P4(.96,-.17),{strength:.5,width:.3});crease(P4(.04,.17),P4(.96,.17),{strength:.5,width:.3,valley:1});
          const wr=[P4(.38,-.54),P4(.56,-.54),P4(.56,.54),P4(.38,.54)];piece(wr,o.wrap||pal.gold,{seed:sd+i*7,step:2,dev:.08,shade:.6,off:.8,blur:.6});
          for(const[s0,s1,v]of[[-.54,-.17,lit(nx[0],nx[1],.55)],[-.17,.17,.05],[.17,.54,lit(-nx[0],-nx[1],.55)]])K.tone([P4(.38,s0),P4(.56,s0),P4(.56,s1),P4(.38,s1)],v);
          strip([P4(1,0),P4(1.22,.12)],Math.max(1.2,.22*MK()),{colour:pal.ink,seed:sd+i,tilt:.3,shade:0})})}})};
  // ---- coin (round, square hole): a gold disc is laid, the square hole is cut (what is under shows through), then
  //      the raised rim ring and the hole's rim are laid as thin strips; four short bars stand for the inscription.
  P.coin=(cx,cy,r,o={})=>{const sd=o.seed??1,g=lay(4,o.progress),hs=r*(o.hole??.27),col=o.colour||pal.gold,col2=o.colour2||pal.gold2,rw=Math.max(r*.13,.6*MK());
    const sq=s=>[[cx-s,cy-s],[cx+s,cy-s],[cx+s,cy+s],[cx-s,cy+s]];
    if(g.n>0)nudge([cx,cy],g.n===1?g.u:1,sd,()=>{const d=K.poly.circle(cx,cy,r,48);piece(d,col,{seed:sd,step:4,dev:.15,shade:o.shade??.8,off:Math.max(1.6,.5*MK())});K.tone(d,lit(-1,-1,.12))});
    if(g.n>1)K.window(sq(hs),{step:5,dev:.12,overcut:.7,seed:sd+3});
    if(g.n>2)nudge([cx,cy],g.n===3?g.u:1,sd+1,()=>{strip(K.poly.circle(cx,cy,r-rw/2,40),rw,{closed:1,colour:col2,tilt:.6,shade:.6,step:2,seed:sd+1});
      const s=hs+rw*.55,R4=sq(s),inner=new Path2D();[R4,sq(hs)].forEach(q=>{q.forEach((p,i)=>i?inner.lineTo(...p):inner.moveTo(...p));inner.closePath()});
      K.overShade(inner,{strength:.7,offset:Math.max(.9,.3*MK()),blur:.8,rule:'evenodd'});K.sheet(inner,col2,{rule:'evenodd'});
      for(let i=0;i<4;i++){const A=R4[i],B=R4[(i+1)%4],a=sq(hs)[i],b=sq(hs)[(i+1)%4],m=[(A[0]+B[0])/2-cx,(A[1]+B[1])/2-cy];K.tone([A,B,b,a],lit(-m[0],-m[1],.6))}});
    if(g.n>3)nudge([cx,cy],g.u,sd+2,()=>{const mid=(hs+rw*.55+r-rw)/2,bl=Math.max(r*.16,.9*MK()),bw=Math.max(r*.07,.5*MK());
      for(let i=0;i<4;i++){const a=i*Math.PI/2,c=[cx+Math.cos(a)*mid,cy+Math.sin(a)*mid],ax=[Math.sin(a),-Math.cos(a)],q=[[c[0]-ax[0]*bl/2-Math.cos(a)*bw/2,c[1]-ax[1]*bl/2-Math.sin(a)*bw/2],[c[0]+ax[0]*bl/2-Math.cos(a)*bw/2,c[1]+ax[1]*bl/2-Math.sin(a)*bw/2],[c[0]+ax[0]*bl/2+Math.cos(a)*bw/2,c[1]+ax[1]*bl/2+Math.sin(a)*bw/2],[c[0]-ax[0]*bl/2+Math.cos(a)*bw/2,c[1]-ax[1]*bl/2+Math.sin(a)*bw/2]];
        piece(q,col2,{seed:sd+i*3,step:2,dev:.06,shade:.6,off:.8,blur:.5});fold(q,[c[0]-ax[0]*bl/2,c[1]-ax[1]*bl/2],[c[0]+ax[0]*bl/2,c[1]+ax[1]*bl/2],{tilt:.4,crease:.5})}})};
  // ---- 福 doufang: a red square set on its point, folded on its diagonals (it was folded to be cut), a gold border
  //      strip laid inside its edge, then the character cut from gold paper and glued on (o.flip: upside down,
  //      "福 has arrived"). The glyph comes from the system's CJK font (o.font); it falls back to a plain diamond
  //      lattice when no CJK font is present (o.glyph:false forces that). s = half diagonal.
  P.doufang=(cx,cy,s,o={})=>{const sd=o.seed??1,g=lay(3,o.progress),col=o.colour||pal.lred,gd=o.gold||pal.gold,D=(r)=>[[cx,cy-r],[cx+r,cy],[cx,cy+r],[cx-r,cy]];
    if(g.n>0)nudge([cx,cy],g.n===1?g.u:1,sd,()=>{const d=D(s);piece(d,col,{seed:sd,step:5,dev:.2,shade:o.shade??.85,off:Math.max(1.8,.55*MK())});
      fold(d,d[0],d[2],{tilt:.22,crease:.7});crease(d[3],d[1],{strength:.45,width:.35,valley:1})});
    if(g.n>1)nudge([cx,cy],g.n===2?g.u:1,sd+1,()=>{const bw=Math.max(s*.05,.55*MK());strip(D(s*.86),bw,{closed:1,colour:gd,tilt:.55,shade:.6,step:2,seed:sd+1})});
    if(g.n>2)nudge([cx,cy],g.u,sd+2,()=>{const L=K.ctx(),fs=s*(o.size??.92),fnt=o.font||`900 ${fs.toFixed(1)}px "Noto Serif CJK SC","Noto Sans CJK SC","Source Han Serif SC","Songti SC","STSong","SimSun","Hiragino Mincho ProN",serif`;
      const probe=document.createElement('canvas').getContext('2d');probe.font=fnt;const ok=o.glyph!==false&&probe.measureText('福').width>fs*.6;
      const draw=(gc,fill,dx=0,dy=0,blur=0)=>{gc.save();gc.translate(cx+dx,cy+dy);if(o.flip)gc.rotate(Math.PI);if(blur)gc.filter=`blur(${(blur*gc.canvas.width/K.U).toFixed(1)}px)`;gc.fillStyle=fill;
        if(ok){gc.font=fnt;gc.textAlign='center';gc.textBaseline='middle';gc.fillText(o.text||'福',0,fs*.04)}
        else{const q=s*.42;gc.beginPath();for(const[x,y]of[[0,-q],[q,0],[0,q],[-q,0]]){gc.moveTo(x,y-q*.5);gc.lineTo(x+q*.5,y);gc.lineTo(x,y+q*.5);gc.lineTo(x-q*.5,y);gc.closePath()}gc.fill()}
        gc.restore()};
      const l=K.lamp(),off=Math.max(1.6,.5*MK());draw(L.rg,'rgb(38,38,38)',-l[0]*off,-l[1]*off,Math.max(1.2,.3*MK()));draw(L.g,gd);draw(L.rg,'rgb(150,150,150)');
      draw(L.rg,'rgb(205,205,205)',l[0]*.5,l[1]*.5);draw(L.rg,'rgb(150,150,150)',-l[0]*.35,-l[1]*.35);L.dirty=true})};
  return P}
window.CutPaperProps=Props;
// every CutPaper instance gets K.props
if(window.CutPaper&&!window.CutPaper.__props){const C0=window.CutPaper;window.CutPaper=function(c,o){const K=C0(c,o);K.props=Props(K);return K};window.CutPaper.__props=1}
})();
