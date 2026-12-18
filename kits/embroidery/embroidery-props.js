// Embroidery kit: occasion pieces, sewn with the kit's own stitches (never flat fills).
// Load after embroidery.js. Every Embroidery(canvas, opts) instance gets E.props.
//
// Each piece queues real stitches (fly stitch, fishbone, satin, padded satin, French knots, couching, seed stitch)
// and returns a handle {group, from, to}. Two ways to draw a piece on:
//   1. in sewing order: E.sew(t,{count}) with count between handle.from and handle.to (E.props.count(h,p) helps);
//   2. by its own progress: give the piece a group (opts.group, default = its name) and call
//      E.sew(t,{groups:{fir:.4, star:1}}): each group is sewn to its own fraction, in its own stitching order.
// Common opts: seed, scale, group, and colours (thread names from E.cfg.threads or hex). Palette defaults below.
(function(){
const base=window.Embroidery;if(!base)throw new Error('load embroidery.js first');
const PAL={fir:'#2b5e3e',fir2:'#3f7a4f',firdk:'#1d4530',tip:'#79a35e',silver:'#8fae94',bark:'#5a4330',
  holly:'#1f4d33',holly2:'#2f6a45',vein:'#9cbf7a',red:'#b3242c',redhi:'#e0645c',redsh:'#6e1218',gold:'#c9a24a',
  star:'#e0b752',couch:'#7d5f2a',snow:'#f6f3ec',snow2:'#e3e6ea',pink:'#c8354a',clover:'#3b8a45',clover2:'#5aa556',ribbon:'#b3242c',
  red2:'#8f1520',lantern:'#c41e2e',plum:'#e7a3b6',plum2:'#f6d3dc',plumdk:'#b5486a',branch:'#6a4a36',stamen:'#e2b84e',paper:'#d8452f',fu:'#d9ad4f'};
const H=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const cl=x=>x<0?0:x>1?1:x,mix=(a,b,f)=>a+(b-a)*f;
// a path: polyline [[x,y],..] or function u→[x,y]; returns arc-length sampler
function track(P){const pts=typeof P==='function'?Array.from({length:97},(_,i)=>P(i/96)):P;
  const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const tot=L[L.length-1]||1;
  const at=s=>{s=Math.max(0,Math.min(tot,s));let i=1;while(i<pts.length-1&&L[i]<s)i++;const f=(s-L[i-1])/((L[i]-L[i-1])||1),a=pts[i-1],b=pts[i];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;return{x:mix(a[0],b[0],f),y:mix(a[1],b[1],f),tx:dx/d,ty:dy/d}};
  return{pts,tot,at,u:u=>at(u*tot)}}
const rot=(tx,ty,a)=>[tx*Math.cos(a)-ty*Math.sin(a),tx*Math.sin(a)+ty*Math.cos(a)];
const circle=(x,y,r,n=40,sy=1)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*6.2832)*r,y+Math.sin(i/n*6.2832)*r*sy]);

window.Embroidery=function(canvas,opts){const E=base(canvas,opts),C=E.cfg;
  const c=(o,k)=>typeof o[k]==='string'?o[k]:(C.threads&&C.threads[k]?k:PAL[k]);           // palette: thread name if the page defined it, else kit default
  const wrap=(name,fn)=>(...a)=>{const o=a[a.length-1]&&typeof a[a.length-1]==='object'&&!Array.isArray(a[a.length-1])&&typeof a[a.length-1]!=='function'?a[a.length-1]:{};
    const cur=E.group(null);E.group(cur);const g=o.group!==undefined?o.group:(cur??name),prev=E.group(g),from=E.count();fn(...a);E.group(prev);return{group:g,from,to:E.count()}};
  const P={bold:1};
  P.count=(h,p)=>h.from+(h.to-h.from)*cl(p);
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In embroidery
  // the mark is the stitch, so the pieces are sewn in a heavier thread: thread width = max(cfg.thread, .6 × mark)
  // (3.6 units by default, crewel wool rather than stranded cotton), and every stitch length, spacing and knot grows
  // with it, so there are fewer, fatter stitches with gaps you can see. bold 0 = the kit's thread (the old look).
  P.mark=(S=0)=>P.bold*Math.max(6,S/16);
  const TW=()=>Math.max(C.thread,.6*P.mark()),K=()=>TW()/C.thread;P.thread=TW;
  const St=Object.create(E),wk=(o,d)=>(o.w??d)*K();
  St.stitch=(x0,y0,x1,y1,o={})=>E.stitch(x0,y0,x1,y1,Object.assign({},o,{w:wk(o,C.thread)}));
  St.satin=(a,b,o={})=>E.satin(a,b,Object.assign({},o,{w:wk(o,C.thread),spacing:(o.spacing??.95)*K()}));
  St.satinFill=(pts,o={})=>E.satinFill(pts,Object.assign({},o,{w:wk(o,C.thread),spacing:(o.spacing??.9)*K()}));
  St.stem=(pts,o={})=>E.stem(pts,Object.assign({},o,{w:wk(o,C.thread*1.1),len:(o.len??5)*K(),offset:(o.offset??.55)*K()}));
  St.run=(pts,o={})=>E.run(pts,Object.assign({},o,{w:wk(o,C.thread),len:(o.len??5)*K(),gap:(o.gap??3)*K()}));
  St.split=(pts,o={})=>E.split(pts,Object.assign({},o,{w:wk(o,C.thread),len:(o.len??4.5)*K()}));
  St.knot=(x,y,r=3,o={})=>E.knot(x,y,Math.max(r,.55*P.mark()),Object.assign({},o,o.w?{w:o.w*K()}:{}));
  St.fill=(pts,o={})=>{const sp=o.spacing??1.25;return E.fill(pts,Object.assign({},o,{spacing:sp*K(),w:(o.w??sp*1.6)*K(),len:(o.len??7)*K()}))};

  // ---------- fir: fly-stitch needles in two flat combs off a stem-stitch twig, side shoots, pale new growth at tips
  const firAxis=(tr,o,sc,seed,isMain)=>{const len=(o.len??13)*sc,sp=(o.spacing??1.7)*Math.max(.7,sc)*K()*1.15,ang=o.angle??1.1;
    St.stem(tr.pts,{c:c(o,'bark'),len:4.2,w:C.thread*(isMain?1.15:.95),seed});
    let k=0;for(let s=1.5;s<tr.tot-1;s+=sp*(.85+H(seed*7+k)*.3)){const p=tr.at(s),u=s/tr.tot;
      const taper=Math.min(1,(tr.tot-s)/(len*1.6)+.3)*Math.min(1,s/(len*.8)+.6);
      for(const side of[-1,1]){const id=seed*1000+k++,l=len*taper*(.82+H(id)*.3),a=(ang+(H(id*3)-.5)*.22)*side,[nx,ny]=rot(p.tx,p.ty,a);
        // colour: shade under, silver-green underside glints, light new growth on the outer stretch
        const r=H(id*7);let col=r<.18?c(o,'firdk'):r<.62?c(o,'fir'):c(o,'fir2');if(r>.93)col=c(o,'silver');if(u>.78&&H(id*11)<.75)col=c(o,'tip');
        const x0=p.x+p.tx*.8,y0=p.y+p.ty*.8;St.stitch(x0,y0,x0+nx*l,y0+ny*l,{c:col,w:C.thread*(.85+H(id*5)*.2)})}}
    // bud at the tip
    const e=tr.at(tr.tot);St.knot(e.x+e.tx*1.5,e.y+e.ty*1.5,2.2*Math.max(.8,sc),{c:c(o,'bark'),seed:seed+5})};
  // fir(path, {shoots, shootLen, shootDown, len, spacing, angle, scale, snow})  a bough along a path with side shoots (sewn base → tip)
  P.fir=wrap('fir',(path,o={})=>{const tr=track(path),sc=o.scale??1,seed=o.seed??11;
    const shoots=[];const ns=o.shoots??Math.max(0,Math.floor(tr.tot/42));
    for(let i=0;i<ns;i++){const u=(i+.7)/(ns+.5),p=tr.at(u*tr.tot),side=i%2?1:-1,sl=Math.min(tr.tot*.32,70*sc)*(1-u*.45)*(.8+H(seed+i)*.35)*(o.shootLen??1)*(side<0?1:(o.shootDown??1));
      const a=(.72+H(seed*3+i)*.2)*side,[dx,dy]=rot(p.tx,p.ty,a);
      shoots.push(Array.from({length:13},(_,j)=>{const f=j/12,bend=Math.sin(f*Math.PI)*side*3*sc;return[p.x+dx*sl*f-dy*bend,p.y+dy*sl*f+dx*bend]}))}
    firAxis(tr,o,sc,seed,true);shoots.forEach((S,i)=>firAxis(track(S),o,sc*.78,seed*13+i,false));
    if(o.snow)P.snowOn(tr.pts,Object.assign({clumps:true},o,{group:undefined,seed:seed+90,above:o.snowSide??-1,r:(o.snowR??2.7)*sc,gap:(o.snowGap??5.5)*sc,rise:(o.len??13)*sc*.55}))});
  // firTree(cx, baseY, height, {star, tiers, trunk})  little whole tree: rows of fir branches down a stem, satin trunk
  P.firTree=wrap('firTree',(cx,by,h,o={})=>{const sc=o.scale??h/150,seed=o.seed??21,tw=h*.09,top=by-h;
    St.satinFill([[cx-tw/2,by],[cx+tw/2,by],[cx+tw/2,by-h*.14],[cx-tw/2,by-h*.14]],{angle:.25,c:c(o,'bark'),seed});
    
    const rows=o.rows??Math.max(4,Math.round(h/24));
    for(let r=rows-1;r>=0;r--){const f=(r+.5)/rows,y=top+h*.1+f*h*.76,w=(h*.08+f*h*.38)*(.9+H(seed+r)*.15);
      for(const side of[-1,1]){const pts=Array.from({length:9},(_,j)=>{const q=j/8;return[cx+side*w*q,y+q*w*.42-Math.sin(q*Math.PI)*w*.08]});
        firAxis(track(pts),Object.assign({len:11,spacing:1.8,angle:1.05},o),sc*(.8+f*.45),seed*31+r*2+(side>0),false)}}
    if(o.star!==false)P.star(cx,top+1,h*.085,Object.assign({},o,{group:undefined,seed:seed+7,c:o.starC}))});

  // ---------- holly: fishbone leaf with real spines (satin from a stem-stitched midrib to each point), padded berries
  const fish=(mid,edge,o,seed,cc,w)=>{ // alternate sides; each stitch runs from the midrib out to the edge a little nearer the tip
    const n=o.n??60,ahead=o.ahead??.07;for(let i=0;i<n;i++){for(const k of[0,1]){const u=(i+.5+k*.5)/n,id=seed*977+i*2+k;
      const p=mid(cl(u*.97)),q=edge[k](cl(u+ahead));St.stitch(p[0]+(H(id)-.5)*.5,p[1]+(H(id*3)-.5)*.5,q[0],q[1],{c:cc[k],w:w*(.9+H(id*5)*.18)})}}};
  // hollyLeaf(x, y, angle, length, {spines})  base at x,y pointing along angle
  P.hollyLeaf=wrap('holly',(x,y,ang,L,o={})=>{const seed=o.seed??31,ns=o.spines??4,W=L*.36,ca=Math.cos(ang),sa=Math.sin(ang);
    const T=(a,b)=>[x+a*ca-b*sa,y+a*sa+b*ca];
    const width=u=>Math.sin(Math.PI*Math.pow(u,.8))*W*(1-u*.15);
    const edge=side=>u=>{const sp=ns+.5,ph=u*sp,fr=ph-Math.floor(ph),notch=Math.pow(Math.sin(fr*Math.PI),.7);// scallops between spines
      const wv=width(u)*(1-.38*notch)+(fr<.08||fr>.92?W*.1*(u>.05&&u<.97?1:0):0);const tip=u>.985;return T(u*L+(fr<.1?L*.02:0),side*(tip?0:wv))};
    const mid=u=>T(u*L,0);
    // pad, then fishbone halves (two greens so the halves catch light differently), outline in split stitch, vein
    const ring=[...Array.from({length:60},(_,i)=>edge(-1)(i/59)),...Array.from({length:60},(_,i)=>edge(1)(1-i/59))];
    E.pad(ring,.4);
    fish(mid,[edge(-1),edge(1)],{n:Math.round(L/1.5)},seed,[c(o,'holly'),c(o,'holly2')],C.thread);
    St.split(ring.concat([ring[0]]),{c:c(o,'holly'),len:3.2,w:C.thread*.8,seed:seed+2});
    St.stem([T(-L*.12,0),T(L*.9,0)],{c:c(o,'vein'),len:3.5,w:C.thread*.75,seed:seed+3})});
  // berries(x, y, {n, r})  a cluster of padded satin berries, each with a seed-stitch highlight and a dark eye
  P.berries=wrap('berries',(x,y,o={})=>{const n=o.n??3,r=o.r??6,seed=o.seed??41;
    const pos=n===1?[[0,0]]:Array.from({length:n},(_,i)=>{const a=i/n*6.283+H(seed+i)*.5-1.3;return[Math.cos(a)*r*1.05,Math.sin(a)*r*1.05]});
    pos.forEach(([dx,dy],i)=>{const bx=x+dx,by=y+dy,rr=r*(.92+H(seed*3+i)*.16);
      St.satinFill(circle(bx,by,rr,28),{angle:.5+H(seed+i)*.5,c:c(o,'red'),pad:.9,spacing:.85,seed:seed*7+i});
      St.stitch(bx-rr*.5,by-rr*.38,bx-rr*.15,by-rr*.55,{c:c(o,'redhi'),w:C.thread*.9,lift:.5});
      St.knot(bx+rr*.42,by+rr*.4,1.3,{c:c(o,'redsh'),seed:seed*11+i,w:C.thread*.7})})});
  // holly(x, y, {size, angle, berries})  two leaves and a berry cluster
  P.holly=wrap('holly',(x,y,o={})=>{const s=o.size??46,a=o.angle??-Math.PI/2,seed=o.seed??51;
    P.hollyLeaf(x,y,a-.75,s,Object.assign({},o,{group:undefined,seed}));P.hollyLeaf(x,y,a+.75,s*.95,Object.assign({},o,{group:undefined,seed:seed+1}));
    if(o.berries!==false)P.berries(x,y,Object.assign({},o,{group:undefined,seed:seed+2,n:o.berries??3,r:o.r??s*.12}))});

  // ---------- star: padded satin rays, each ray two facets (stitches from the axis to the edge, chevron); or straight-stitch rays
  P.star=wrap('star',(x,y,R,o={})=>{const n=o.points??5,ri=o.inner??(n===5?.42:.5),seed=o.seed??61,cc=o.c??c(o,'star'),rot0=o.rotate??-Math.PI/2;
    if(o.type==='rays'){const m=o.rays??16;for(let i=0;i<m;i++){const a=rot0+i/m*6.283,l=R*(i%2?.55:1)*(.92+H(seed+i)*.12);
        St.stitch(x+Math.cos(a)*R*.18,y+Math.sin(a)*R*.18,x+Math.cos(a)*l,y+Math.sin(a)*l,{c:cc,w:C.thread*1.1})}
      St.knot(x,y,R*.2,{c:cc,seed});return}
    const V=i=>{const a=rot0+i/(2*n)*6.283,r=i%2?R*ri:R;return[x+Math.cos(a)*r,y+Math.sin(a)*r]};
    const ring=Array.from({length:2*n},(_,i)=>V(i));E.pad(ring,.6);
    for(let i=0;i<n;i++){const tip=V(2*i),vl=V(2*i-1+2*n),vr=V(2*i+1);
      for(const[side,v]of[[0,vl],[1,vr]]){const m=Math.max(8,Math.round(Math.hypot(tip[0]-x,tip[1]-y)/.95));
        for(let j=0;j<m;j++){const u=(j+.5)/m,id=seed*331+i*97+side*41+j;const p=[mix(x,tip[0],u),mix(y,tip[1],u)],q=[mix(v[0],tip[0],cl(u+.04)),mix(v[1],tip[1],cl(u+.04))];
          St.stitch(p[0],p[1],q[0],q[1],{c:cc,w:C.thread*(.9+H(id)*.16)})}}}});

  // ---------- snow: French knots and seed stitch; a stitched flake; a drift (white tatami under a knotted crest)
  // snow({x,y,w,h,n}) falling snow inside a box: knots of two sizes and seed-stitch pairs, sewn top to bottom
  P.snow=wrap('snow',(box,o={})=>{const n=box.n??30,seed=o.seed??71,r=o.r??2.6,avoid=o.avoid;let pts=[];
    for(let i=0;pts.length<n&&i<n*20;i++){const p=[box.x+H(seed+i*3)*box.w,box.y+H(seed+i*3+1)*box.h];
      if(avoid&&avoid(p[0],p[1]))continue;if(pts.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<(o.minGap??14)))continue;pts.push(p)}
    if(o.order!=='given')pts.sort((a,b)=>a[1]-b[1]);
    pts.forEach(([px,py],i)=>{const kind=H(seed*5+i);
      if(kind<(o.seedStitch??.3)){const a=H(seed+i)*3.14;for(const d of[-.8,.8])St.stitch(px+Math.cos(a+1.57)*d-Math.cos(a)*1.6,py+Math.sin(a+1.57)*d-Math.sin(a)*1.6,px+Math.cos(a+1.57)*d+Math.cos(a)*1.6,py+Math.sin(a+1.57)*d+Math.sin(a)*1.6,{c:c(o,'snow2'),w:C.thread*.9})}
      else St.knot(px,py,r*(kind>.8?1.35:1),{c:c(o,'snow'),seed:seed*13+i})})});
  // snowflake(x, y, r)  six straight-stitch arms with fly-stitch barbs and a knot at the heart
  P.snowflake=wrap('snowflake',(x,y,R,o={})=>{const cc=o.c??c(o,'snow'),seed=o.seed??81,w=C.thread*(o.w??.9);
    for(let i=0;i<6;i++){const a=i/6*6.283+(o.rotate??0),ex=Math.cos(a),ey=Math.sin(a);St.stitch(x+ex*R*.15,y+ey*R*.15,x+ex*R,y+ey*R,{c:cc,w});
      const b=[x+ex*R*.58,y+ey*R*.58];for(const s of[-1,1]){const[dx,dy]=rot(ex,ey,s*.75);St.stitch(b[0],b[1],b[0]+dx*R*.3,b[1]+dy*R*.3,{c:cc,w})}}
    St.knot(x,y,R*.16,{c:cc,seed})});
  // snowOn(path, {above:-1|1, r, gap})  snow resting along a line: a row of knots on one side
  P.snowOn=wrap('snow',(path,o={})=>{const tr=track(path),gap=o.gap??5,r=o.r??2.6,seed=o.seed??91,side=o.above??-1;let i=0;
    if(o.clumps){const cg=o.clumpGap??24;let k=0;for(let s=cg*(.3+H(seed)*.4);s<tr.tot-4;s+=cg*(.7+H(seed+k)*.6)){const p=tr.at(s),n=3+Math.floor(H(seed*3+k)*3),base=(o.rise??0)*(.6+H(seed*7+k)*.5);k++;
        for(let j=0;j<n;j++){const id=seed*31+k*11+j,row=j<3?0:1,dx=(row?(j-3.5)*r*1.5:(j-1)*r*1.7)+(H(id)-.5)*r*.6,dy=row*r*1.5+(H(id*3)-.5)*r*.5;
          St.knot(p.x+p.tx*dx,p.y+p.ty*dx-base-dy,r*(.85+H(id*5)*.35),{c:c(o,H(id*7)<.8?'snow':'snow2'),seed:id})}}return}
    for(let s=gap*.5;s<tr.tot;s+=gap*(.75+H(seed+i)*.6)){const p=tr.at(s),nx=-p.ty*side,ny=p.tx*side,id=seed*17+i++,lift=r*(.7+H(id)*.9);
      if(H(id*3)<(o.skip??.15))continue;const rise=(o.rise??0)*(.55+H(id*9)*.6),x=p.x+nx*lift+p.tx*(H(id*11)-.5)*2,y=p.y-Math.abs(ny*lift)-rise;St.knot(x,y,r*(.8+H(id*5)*.5),{c:c(o,H(id*7)<.8?'snow':'snow2'),seed:id})}});
  // drift(path, bottomY)  a snow line: tatami in white below the crest, crest edged in knots
  P.drift=wrap('drift',(path,by,o={})=>{const tr=track(path),crest=tr.pts,seed=o.seed??101;
    const poly=[...crest,[crest[crest.length-1][0],by],[crest[0][0],by]];
    St.fill(poly,{angle:o.angle??.08,len:o.len??9,spacing:1.4,c:c(o,'snow'),seed});
    P.snowOn(crest,{group:undefined,gap:4,r:2.4,above:-1,skip:0,seed:seed+1,rise:-1.5})});

  // ---------- cord / ribbon / bow
  // cord(path, {couch, gap})  couched metallic cord: long laid threads along the path, tied down by small crossing stitches
  P.cord=wrap('cord',(path,o={})=>{const tr=track(path),cc=o.c??c(o,'gold'),ct=o.couch??c(o,'couch'),seed=o.seed??111,lay=o.lay??26,w=C.thread*(o.w??1.3);
    for(const[pi,off]of(o.ply??[-.7,.7]).entries()){let s=pi*lay*.5,i=0;if(s>0){const p=tr.at(0),q=tr.at(s);St.stitch(p.x-p.ty*off,p.y+p.tx*off,q.x-q.ty*off,q.y+q.tx*off,{c:cc,w,lift:.3})}while(s<tr.tot){let l=Math.min(lay*(.8+H(seed+i++)*.4),tr.tot-s);const p=tr.at(s);for(;l>2.5;l*=.8){const q=tr.at(s+l);let ok=true;for(let f=.25;f<1;f+=.25){const m=tr.at(s+l*f),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1;if(Math.abs((m.x-p.x)*dy-(m.y-p.y)*dx)/d>.45){ok=false;break}}if(ok)break}const q=tr.at(s+l);
        St.stitch(p.x-p.ty*off,p.y+p.tx*off,q.x-q.ty*off,q.y+q.tx*off,{c:cc,w,lift:.3});s+=l}}
    const gap=o.gap??8;let j=0;for(let s=gap*.5+(o.gap0??0);s<tr.tot;s+=gap){const p=tr.at(s),hw=w*.75,sk=.6;
      St.stitch(p.x-p.ty*hw-p.tx*sk,p.y+p.tx*hw-p.ty*sk,p.x+p.ty*hw+p.tx*sk,p.y-p.tx*hw+p.ty*sk,{c:ct,w:C.thread*.5,lift:.5});j++}});
  // hanger(top, bottom, {loopR, sag})  a hanging cord: couched from the object up, looped over the bough, knotted at both ends
  P.hanger=wrap('hanger',(top,bot,o={})=>{const R=o.loopR??9,seed=o.seed??121,[tx,ty]=top,[bx,by]=bot;
    const line=Array.from({length:24},(_,i)=>{const f=i/23;return[mix(bx,tx,f)+Math.sin(f*Math.PI)*(o.sway??0),mix(by,ty+R,f)]});
    const loop=Array.from({length:25},(_,i)=>{const a=Math.PI/2+i/24*6.283*.97;return[tx+Math.cos(a)*R*.62+Math.sin(i/24*6.283)*R*.12,ty+Math.sin(a)*R]});
    St.knot(bx,by,3.2,{c:o.c??c(o,'gold'),seed:seed+1});
    P.cord(line.concat(loop),Object.assign({gap:10},o,{group:undefined,seed}));
  });
  // ribbon(path, width)  a ribbon band: satin across the band with a running-stitch edge on both sides
  P.ribbon=wrap('ribbon',(path,W,o={})=>{const tr=track(path),n=48,seed=o.seed??131,cc=o.c??c(o,'ribbon');
    const A=[],B=[];for(let i=0;i<=n;i++){const p=tr.at(i/n*tr.tot);A.push([p.x-p.ty*W/2,p.y+p.tx*W/2]);B.push([p.x+p.ty*W/2,p.y-p.tx*W/2])}
    E.pad([...A,...B.slice().reverse()],.3);St.satin(A,B,{c:cc,spacing:.95,length:tr.tot,seed,slant:o.slant??0});
    if(o.edge!==false){St.run(A,{c:o.edgeC??c(o,'gold'),len:3,gap:2,seed:seed+1});St.run(B,{c:o.edgeC??c(o,'gold'),len:3,gap:2,seed:seed+2})}});
  // bow(x, y, size)  two satin loops (each two padded columns), two tails, a satin knot
  P.bow=wrap('bow',(x,y,S,o={})=>{const cc=o.c??c(o,'ribbon'),seed=o.seed??141;
    for(const sd of[-1,1]){ // loop: a padded teardrop in satin, stitches across the loop; its hole a running-stitch line
      const ax=[sd*.95,-.32],al=Math.hypot(...ax),ux=ax[0]/al,uy=ax[1]/al,loop=Array.from({length:40},(_,i)=>{const a=i/40*6.283,q=(1-Math.cos(a))/2,along=S*.5*q,across=S*.34*Math.sin(a)*Math.sqrt(q);return[x+ux*(S*.05+along)-uy*across,y+uy*(S*.05+along)+ux*across]});
      St.satinFill(loop,{angle:sd*1.25,c:cc,pad:.6,spacing:.9,seed:seed+(sd>0)});
      St.run(Array.from({length:10},(_,i)=>{const f=i/9;return[x+ux*S*(.16+f*.24),y+uy*S*(.16+f*.24)]}),{c:c(o,'redsh'),len:2.5,gap:1.6,w:C.thread*.6,seed:seed+3})}
    for(const sd of[-1,1]){const tail=[[x+sd*S*.03,y+S*.04],[x+sd*S*.13,y+S*.06],[x+sd*S*.36,y+S*.62],[x+sd*S*.25,y+S*.55],[x+sd*S*.17,y+S*.64]];
      St.satinFill(tail,{angle:sd*-.35,c:cc,pad:.4,spacing:.9,seed:seed+5+(sd>0)})}
    St.satinFill(circle(x,y+S*.01,S*.1,20,1.25),{angle:.1,c:cc,pad:.9,spacing:.85,seed:seed+9})});
  // ---------- bauble: padded satin ball (two facets, so the light splits it), gold cap in vertical satin, stem-stitch hook
  P.baubleCap=wrap('bauble',(x,y,w,o={})=>{const h=w*.55,seed=o.seed??151,cc=o.c??c(o,'gold');
    St.satinFill([[x-w/2,y],[x+w/2,y],[x+w/2,y-h],[x-w/2,y-h]],{angle:Math.PI/2,c:cc,spacing:1.05,pad:.5,seed});
    St.stem([[x-w/2,y+.4],[x+w/2,y+.4]],{c:cc,len:3,w:C.thread*.8,seed:seed+1});
    const hook=Array.from({length:16},(_,i)=>{const a=Math.PI*(.95-i/15*1.25);return[x+Math.cos(a)*w*.28,y-h-w*.28+Math.sin(a)*-w*.38]});
    St.stem([[x,y-h],...hook],{c:cc,len:3,w:C.thread*.85,seed:seed+2})});
  P.bauble=wrap('bauble',(x,y,r,o={})=>{const seed=o.seed??161,cc=o.c??c(o,'red');const ring=circle(x,y,r,48);
    E.pad(ring,.9);
    St.satinFill(ring,{angle:o.angle??.35,c:cc,pad:false,spacing:.9,seed});
    if(o.band!==false)for(const dy of[-.06,.12])St.stem(Array.from({length:20},(_,i)=>{const a=Math.PI*(.06+i/19*.88);return[x-Math.cos(a)*r*.97,y+r*dy+Math.sin(a)*r*.26]}),{c:o.bandC??c(o,'gold'),len:3.4,w:C.thread*.85,seed:seed+3+dy*10});
    St.stitch(x-r*.52,y-r*.42,x-r*.25,y-r*.6,{c:o.hi??c(o,'snow'),w:C.thread*.9,lift:.6});
    St.knot(x-r*.6,y-r*.18,1.2,{c:o.hi??c(o,'snow'),seed:seed+5,w:C.thread*.7});
    if(o.cap!==false)P.baubleCap(x,y-r*.95,r*.42,Object.assign({},o,{group:undefined,c:o.capC,seed:seed+7}))});

  // ---------- other occasions
  P.heart=wrap('heart',(x,y,S,o={})=>{const seed=o.seed??171,cc=o.c??c(o,'red');
    const hp=t=>{const X=16*Math.pow(Math.sin(t),3),Y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));return[x+X*S/34,y+Y*S/34]};
    const L=Array.from({length:40},(_,i)=>hp(Math.PI*i/39)),R=L.map(([px,py])=>[2*x-px,py]);
    E.pad([...L,...R.slice().reverse()],.8);
    St.satinFill([...L,[x,y+S*.1]],{angle:o.angle??.75,c:cc,pad:false,seed});St.satinFill([...R,[x,y+S*.1]],{angle:-(o.angle??.75),c:cc,pad:false,seed:seed+1})});
  // leaf(x, y, angle, length) fishbone leaf with a stem-stitch stalk; clover(x,y,size) three heart leaflets
  P.leaf=wrap('leaf',(x,y,ang,L,o={})=>{const seed=o.seed??181,W=L*(o.width??.32),ca=Math.cos(ang),sa=Math.sin(ang),T=(a,b)=>[x+a*ca-b*sa,y+a*sa+b*ca];
    const st=L*.18,mid=u=>T(st+u*(L-st),0),ed=s=>u=>T(st+u*(L-st),s*Math.sin(Math.PI*Math.pow(u,.75))*W*.5);
    St.stem([T(0,0),T(st+2,0)],{c:c(o,'bark'),len:3,seed});
    E.pad([...Array.from({length:30},(_,i)=>ed(-1)(i/29)),...Array.from({length:30},(_,i)=>ed(1)(1-i/29))],.4);
    fish(mid,[ed(-1),ed(1)],{n:Math.round(L/1.6),ahead:.1},seed,[c(o,'clover'),c(o,'clover2')],C.thread)});
  P.clover=wrap('clover',(x,y,S,o={})=>{const seed=o.seed??191;
    St.stem(Array.from({length:12},(_,i)=>{const f=i/11;return[x+Math.sin(f*2)*S*.12,y+S*.2+f*S*.75]}),{c:c(o,'clover'),len:3.5,seed});
    for(let i=0;i<3;i++){const a=-Math.PI/2+(i-1)*2.094,hx=x+Math.cos(a)*S*.27,hy=y+Math.sin(a)*S*.27;
      // each leaflet: heart pointing in to the centre (fishbone halves)
      const hp=t=>{const X=16*Math.pow(Math.sin(t),3),Y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));return[X/34*S*.62,Y/34*S*.62]};
      const rr=a+Math.PI/2,T=([px,py])=>[hx+px*Math.cos(rr)-py*Math.sin(rr),hy+px*Math.sin(rr)+py*Math.cos(rr)];
      const Lh=Array.from({length:30},(_,j)=>T(hp(Math.PI*j/29))),Rh=Array.from({length:30},(_,j)=>{const q=hp(Math.PI*j/29);return T([-q[0],q[1]])});
      E.pad([...Lh,...Rh.slice().reverse()],.5);
      St.satinFill(Lh,{angle:a+.8,c:c(o,'clover'),pad:false,seed:seed+i*2});St.satinFill(Rh,{angle:a-.8,c:c(o,'clover2'),pad:false,seed:seed+i*2+1})}});

  // ---------- Lunar New Year: satin in silk red with gold (zari) thread, the way Suzhou / Xiang silk embroidery does it
  // satin column along a centreline polyline (each segment its own column; mitres overlap at the folds)
  const column=(pts,hw,o,seed)=>{for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d*hw,ny=dx/d*hw,ex=dx/d*hw*.5,ey=dy/d*hw*.5;
      const A=[[a[0]-ex+nx,a[1]-ey+ny],[b[0]+ex+nx,b[1]+ey+ny]],B=[[a[0]-ex-nx,a[1]-ey-ny],[b[0]+ex-nx,b[1]+ey-ny]];
      St.satin(A,B,{c:o.c,length:d+hw,seed:seed+i*7,slant:o.slant??.6,exact:true})}};
  // tassel(x, y, len, {c, capC, sway, spread, n})  hanging silk tassel: a padded gold binding (vertical satin + stem bands),
  // a French-knot head, then long straight threads fanning down; sway (units) bends the strands (pass a function of
  // the stitch's depth f 0..1 for a moving tassel). Sewn head first, then strands left to right.
  P.tassel=wrap('tassel',(x,y,len,o={})=>{const seed=o.seed??201,cc=c(o,o.c?'c':'red'),gc=o.capC??c(o,'gold'),n=o.n??Math.max(7,Math.round(len/(.55*P.mark()))),
      sw=typeof o.sway==='function'?o.sway:(f=>(o.sway??0)*f*f),bw=Math.max(len*.2,P.mark()*1.6),bh=len*.16,sp=o.spread??.55;
    St.knot(x,y+bh*.15,Math.max(bh*.4,P.mark()*.6),{c:gc,seed});
    const by=y+bh*.5,bot=by+bh;St.satinFill([[x-bw*.32,by],[x+bw*.32,by],[x+bw*.38,bot],[x-bw*.38,bot]],{angle:Math.PI/2,c:gc,pad:.5,seed:seed+1});
    St.stem([[x-bw*.4,bot-1],[x+bw*.4,bot-1]],{c:c(o,'couch'),len:3,w:C.thread*.8,seed:seed+2});
    const top=bot,L=len-(top-y);
    for(let i=0;i<n;i++){const u=n>1?i/(n-1)-.5:0,id=seed*53+i,x0=x+u*bw*.7,l=L*(.9+H(id)*.12),seg=3;let px=x0,py=top;
      for(let k=1;k<=seg;k++){const f=k/seg,qx=x0+u*bw*sp*2*f+sw(f)*(.85+H(id*3)*.3),qy=top+l*f;St.stitch(px,py,qx,qy,{c:H(id*7)<.2?c(o,'red2'):cc,w:C.thread*(.85+H(id*5)*.25)});px=qx;py=qy}}});
  // lantern(x, y, r, {ribs, c, ribC, tassel, cord})  round palace lantern centred at x,y: padded satin gores between ribs
  // (alternate gores stitched at opposite slants so they catch the light differently), gold stem-stitch ribs, satin caps
  // top and bottom, a hanging cord above and a tassel below. Sewn cord, cap, gores left to right, ribs, bottom cap, tassel.
  P.lantern=wrap('lantern',(x,y,R,o={})=>{const seed=o.seed??211,nr=o.ribs??6,rx=R,ry=R*(o.squash??.82),cw=R*.62,ch=Math.max(R*.16,P.mark()*1.3),gc=o.ribC??c(o,'gold');
    const top=y-ry,bot=y+ry;
    if(o.cord!==false)P.cord([[x,top-ch-(o.cordLen??R*.5)],[x,top-ch]],Object.assign({},o,{group:undefined,seed:seed+1}));
    St.satinFill([[x-cw/2,top-ch],[x+cw/2,top-ch],[x+cw/2*1.15,top+ch*.35],[x-cw/2*1.15,top+ch*.35]],{angle:Math.PI/2,c:gc,pad:.5,seed:seed+2});
    // gores: the body ellipse split by meridians x = x + rx*sin(phi)*sqrt(1-(dy/ry)^2)
    const mer=(ph,m=22)=>Array.from({length:m+1},(_,j)=>{const v=-1+2*j/m,yy=y+v*ry*.97;return[x+rx*Math.sin(ph)*Math.sqrt(Math.max(0,1-v*v)),yy]});
    const phis=Array.from({length:nr+1},(_,i)=>-Math.PI/2+i/nr*Math.PI);
    const ring=Array.from({length:48},(_,i)=>[x+Math.cos(i/48*6.2832)*rx,y+Math.sin(i/48*6.2832)*ry]);E.pad(ring,.9);
    for(let i=0;i<nr;i++){const A=mer(phis[i]),B=mer(phis[i+1]),poly=[...A,...B.slice().reverse()],mid=(phis[i]+phis[i+1])/2;
      St.satinFill(poly,{angle:(i%2?.32:-.32)+mid*.2,c:i%2?c(o,'red2'):(o.c??c(o,'lantern')),pad:false,spacing:.9,seed:seed+10+i})}
    for(let i=1;i<nr;i++)St.stem(mer(phis[i]),{c:gc,len:3.6,w:C.thread*.9,seed:seed+30+i});
    St.stem(ring.concat([ring[0]]).filter(p=>p[1]>y-ry*.95||true),{c:gc,len:4,w:C.thread*.8,seed:seed+40});
    St.satinFill([[x-cw/2*1.15,bot-ch*.35],[x+cw/2*1.15,bot-ch*.35],[x+cw/2,bot+ch],[x-cw/2,bot+ch]],{angle:Math.PI/2,c:gc,pad:.5,seed:seed+3});
    if(o.tassel!==false)P.tassel(x,bot+ch,o.tasselLen??R*1.1,Object.assign({},o,{group:undefined,seed:seed+50,c:o.tasselC,sway:o.sway}))});
  // plum(path, {flowers:[u..], buds, size})  winter plum (meihua): an angular branch in two stem-stitch lines with bark
  // knots, five-petal flowers in padded satin (each petal stitched toward the centre, two pinks), gold knot stamens, buds.
  // Sewn branch base to tip, then flowers along it.
  P.plumFlower=wrap('plum',(x,y,S,o={})=>{const seed=o.seed??231,rot=o.rotate??H(seed)*1.2,pr=S*.3;
    for(let i=0;i<5;i++){const a=rot+i/5*6.2832,px=x+Math.cos(a)*S*.3,py=y+Math.sin(a)*S*.3;
      const pet=Array.from({length:22},(_,j)=>[px+Math.cos(j/22*6.2832)*pr,py+Math.sin(j/22*6.2832)*pr]);
      St.satinFill(pet,{angle:a+Math.PI/2,c:i%2?c(o,'plum2'):(o.c??c(o,'plum')),pad:.6,spacing:.9,seed:seed+i})}
    St.knot(x,y,Math.max(S*.12,P.mark()*.55),{c:c(o,'plumdk'),seed:seed+7});
    const ns=o.stamens??6;for(let i=0;i<ns;i++){const a=rot+.3+i/ns*6.2832,l=S*.3;St.stitch(x+Math.cos(a)*S*.08,y+Math.sin(a)*S*.08,x+Math.cos(a)*l,y+Math.sin(a)*l,{c:c(o,'stamen'),w:C.thread*.55});
      St.knot(x+Math.cos(a)*l,y+Math.sin(a)*l,P.mark()*.32,{c:c(o,'stamen'),seed:seed+20+i})}});
  P.plum=wrap('plum',(path,o={})=>{const tr=track(path),seed=o.seed??241,S=o.size??Math.max(34,tr.tot*.22),bc=c(o,'branch');
    for(const off of[-.7,0,.7])St.stem(tr.pts.map((p,i)=>{const q=tr.u(i/(tr.pts.length-1)),taper=1-.7*(i/(tr.pts.length-1));return[p[0]-q.ty*off*P.mark()*.55*taper,p[1]+q.tx*off*P.mark()*.55*taper]}),{c:bc,len:4.5,w:C.thread*1.1,seed:seed+Math.round(off*10)});
    for(const u of o.knots??[.3,.62]){const q=tr.u(u);St.knot(q.x,q.y,P.mark()*.5,{c:bc,seed:seed+u*100})}
    (o.flowers??[.38,.72,1]).forEach((u,i)=>{const q=tr.u(u),side=i%2?1:-1,off=u>=1?0:S*.32;P.plumFlower(q.x-q.ty*off*side,q.y+q.tx*off*side,S*(u>=1?.85:1),Object.assign({},o,{group:undefined,seed:seed+10+i*13}))});
    (o.buds??[.55,.9]).forEach((u,i)=>{const q=tr.u(u),side=i%2?-1:1;St.knot(q.x-q.ty*S*.22*side,q.y+q.tx*S*.22*side,S*.13,{c:c(o,'plumdk'),seed:seed+60+i})})});
  // firecrackers(x, y, {n, len, size, aspect, droop, spark, look})  a string of firecrackers (bianpao): couched gold cord hanging from x,y
  // with n pairs of red paper tubes stacked almost level (droop .16 rad) into a dense red braid, the way a real string
  // looks and the only way it reads at 96 px (tubes angled well down read as a fir branch). Each tube is a satin column (aspect 2.6:1), ONE gold label band a little past its middle, a dark twisted-paper
  // end knot and a stem-stitch fuse leaving the outer end; the string's end is lit: a downward spray of
  // yellow/orange/red straight stitches with knot sparks (a half-burst, never a round gold star: that reads Christmas) (spark:false to leave it out). look:'spool' = the old look (short tubes, gold bands at both ends).
  P.firecrackers=wrap('firecrackers',(x,y,o={})=>{const seed=o.seed??251,n=o.n??6,len=o.len??n*26,old=o.look==='spool',
      S=o.size??Math.max(30,len/n*1.25),w=S*(old?.36:1/(o.aspect??2.6));
    P.cord([[x,y],[x+(o.curve??3),y+len*.5],[x,y+len]],Object.assign({},o,{group:undefined,seed:seed+1}));
    for(let i=0;i<n;i++){const f=(i+.6)/n,cy=y+len*f;for(const side of[-1,1]){const id=seed*31+i*2+(side>0),
        dn=old?.35:(o.droop??.16),ang=side<0?Math.PI-(dn+H(id)*.15):(dn+H(id)*.15),ux=Math.cos(ang),uy=Math.sin(ang);
        const p0=[x+ux*P.mark()*.6,cy+uy*P.mark()*.6],p1=[p0[0]+ux*S,p0[1]+uy*S],nx=-uy*w/2,ny=ux*w/2;
        St.satin([[p0[0]+nx,p0[1]+ny],[p1[0]+nx,p1[1]+ny]],[[p0[0]-nx,p0[1]-ny],[p1[0]-nx,p1[1]-ny]],{c:H(id*3)<.25?c(o,'red2'):c(o,'paper'),length:S,seed:id,exact:true});
        for(const e of(old?[.08,.92]:[.6+H(id*5)*.06])){const q=[mix(p0[0],p1[0],e),mix(p0[1],p1[1],e)],bw=old?1:1.4;
          St.stitch(q[0]+nx*1.08,q[1]+ny*1.08,q[0]-nx*1.08,q[1]-ny*1.08,{c:c(o,'gold'),w:C.thread*.9*bw,lift:.3});
          if(!old)St.stitch(q[0]+ux*2.2+nx*1.08,q[1]+uy*2.2+ny*1.08,q[0]+ux*2.2-nx*1.08,q[1]+uy*2.2-ny*1.08,{c:c(o,'gold'),w:C.thread*.9*bw,lift:.3})}
        if(!old)St.knot(p1[0]+ux*1.2,p1[1]+uy*1.2,w*.32,{c:c(o,'redsh'),seed:id+9});
        const fz=[p1[0]+ux*S*(old?.22:.2),p1[1]+uy*S*(old?.22:.2)+S*(old?.08:.1)];
        St.stem([p1,fz],{c:c(o,old?'couch':'branch'),len:3,w:C.thread*.6,seed:id+5})}}
    if(!old&&o.spark!==false){const e=[x,y+len+S*.12],sc=o.sparkR??S*.5;St.knot(e[0],y+len+2,P.mark()*.45,{c:c(o,'redsh'),seed:seed+70});
      for(let j=0;j<9;j++){const a=Math.PI/2+(j/8-.5)*Math.PI*1.1+(H(seed+j)-.5)*.25,l=sc*(.4+H(seed*3+j)*.6),r0=sc*.12;
        St.stitch(e[0]+Math.cos(a)*r0,e[1]+Math.sin(a)*r0,e[0]+Math.cos(a)*l,e[1]+Math.sin(a)*l,{c:j%3===0?c(o,'stamen'):j%3===1?c(o,'paper'):c(o,'lantern'),w:C.thread*.8,lift:.2});
        if(j%3===0)St.knot(e[0]+Math.cos(a)*(l+3),e[1]+Math.sin(a)*(l+3),P.mark()*.3,{c:c(o,'paper'),seed:seed+80+j})}}});
  // couchedBorder(pts, width, {rows, c, couchC, gap})  Chinese/zardozi metal-thread couching inside a convex polygon: `rows`
  // pairs of gold thread laid side by side round the border (each pair = one P.cord with two plies), tied down by small
  // stitches in a contrasting silk (red by default) staggered row to row in a brick pattern. The outer edge stays exact.
  // Reads as raised metallic thread, not a flat satin band: rows of light ridges with coloured ticks between.
  P.couchedBorder=wrap('couchedBorder',(pts,width,o={})=>{const n=pts.length,rows=o.rows??Math.max(2,Math.round(width/(TW()*2.1))),rw=width/rows,
      cx=pts.reduce((s,p)=>s+p[0],0)/n,cy=pts.reduce((s,p)=>s+p[1],0)/n;
    const inset=d=>{const L=pts.map((a,i)=>{const b=pts[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);let nx=-dy/l,ny=dx/l;
        if(nx*((a[0]+b[0])/2-cx)+ny*((a[1]+b[1])/2-cy)>0){nx=-nx;ny=-ny}return[[a[0]+nx*d,a[1]+ny*d],[b[0]+nx*d,b[1]+ny*d]]});
      return L.map((l,i)=>{const[a,b]=L[(i+n-1)%n],[c2,d2]=l,x1=b[0]-a[0],y1=b[1]-a[1],x2=d2[0]-c2[0],y2=d2[1]-c2[1],den=x1*y2-y1*x2,u=((c2[0]-a[0])*y2-(c2[1]-a[1])*x2)/den;return[a[0]+x1*u,a[1]+y1*u]})};
    E.pad(pts,.3);
    for(let r=0;r<rows;r++){const ring=inset(rw*(r+.5)),g=o.gap??Math.max(7,rw*1.6);
      P.cord([...ring,ring[0]],Object.assign({},o,{group:undefined,seed:(o.seed??301)+r*7,c:o.c??c(o,'gold'),couch:o.couchC??c(o,'red2'),
        ply:[-rw*.24/C.thread,rw*.24/C.thread].map(v=>v*C.thread),w:rw*.5/C.thread,gap:g,gap0:r%2?g*.5:0,lay:o.lay??18}))}});
  // coin(x, y, r, {c})  a round cash coin with a square hole: gold satin stitched radially between the rim and the hole
  // (so the light turns round it), a stem-stitch rim and a stem-stitch square round the hole, which stays open cloth.
  P.coin=wrap('coin',(x,y,R,o={})=>{const seed=o.seed??261,cc=o.c??c(o,'gold'),h=R*(o.hole??.3),n=96;
    const sq=u=>{const a=u*6.2832,cx=Math.cos(a),cy=Math.sin(a),m=Math.max(Math.abs(cx),Math.abs(cy));return[x+cx/m*h,y+cy/m*h]};
    const ci=u=>{const a=u*6.2832;return[x+Math.cos(a)*R,y+Math.sin(a)*R]};
    E.pad([...Array.from({length:48},(_,i)=>ci(i/48))],.55);
    St.satin(u=>sq(u),u=>ci(u),{c:cc,length:R*6.2832,seed,spacing:.95});
    St.stem(Array.from({length:n+1},(_,i)=>ci(i/n)),{c:c(o,'couch'),len:4,w:C.thread*.75,seed:seed+1});
    St.stem([sq(.125),sq(.375),sq(.625),sq(.875),sq(.125)],{c:c(o,'couch'),len:3.5,w:C.thread*.7,seed:seed+2})});
  // fu(x, y, size, {c})  the character 福 sewn as satin along its strokes (礻 + 畐), upright, centred at x,y
  const FU=[[[.17,.05],[.24,.15]],[[.04,.27],[.31,.27],[.05,.58]],[[.2,.43],[.2,.97]],[[.24,.53],[.34,.64]],
    [[.47,.08],[.93,.08]],[[.52,.18],[.52,.37]],[[.52,.18],[.88,.18],[.88,.37]],[[.52,.36],[.88,.36]],
    [[.46,.47],[.46,.97]],[[.46,.47],[.94,.47],[.94,.97]],[[.7,.47],[.7,.96]],[[.46,.71],[.94,.71]],[[.46,.95],[.94,.95]]];
  P.fu=wrap('fu',(x,y,S,o={})=>{const seed=o.seed??271,hw=Math.max(S*.04,P.mark()*.5),rt=o.rotate??0,cr=Math.cos(rt),sr=Math.sin(rt);
    const T=([u,v])=>{const a=(u-.5)*S,b=(v-.52)*S;return[x+a*cr-b*sr,y+a*sr+b*cr]};
    FU.forEach((st,i)=>column(st.map(T),hw,{c:o.c??c(o,'fu'),slant:.5},seed+i*17))});
  // doufang(x, y, size, {corners, holes, c, borderC, border, fu, angle})  a diamond-set square (斗方): red tatami ground,
  // a padded gold satin border mitred at the four corners (border:false to leave it out), and 福 in gold satin in the middle. corners: four [x,y] to use
  // instead of the square (e.g. a mark's own four extremes); holes: rings left open in the fill (a logo sewn on its own).
  P.doufang=wrap('doufang',(x,y,S,o={})=>{const seed=o.seed??281,h=S/2,
      Q=o.corners??[[x,y-h],[x+h,y],[x,y+h],[x-h,y]],bw=o.border??Math.max(S*.05,P.mark()*1.2);
    E.pad(Q,.25);St.fill([Q,...(o.holes??[])],{angle:o.angle??.55,len:o.len??10,spacing:1.25,c:o.c??c(o,'lantern'),seed});
    if(o.border!==false)E.border(Q,bw,{c:o.borderC??c(o,'gold'),w:TW(),spacing:.95*K(),seed:seed+3,pad:.6});
    if(o.fu!==false)P.fu(x,y,S*.42,Object.assign({},o,{group:undefined,seed:seed+9,c:o.fuC}))});
  E.props=P;return E};
})();
