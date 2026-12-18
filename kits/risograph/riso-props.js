// Risograph kit — occasion pieces, separated into plates like everything else in the kit. Load after riso.js.
//
// const Pr = Riso.props(R)        R = a Riso instance (its plates are your inks)
// Every piece is drawn ONLY as riso plate marks: flat solid ink shapes, a second ink as an off-set line/dot screen
// for shade (it overprints and multiplies), paper knocked out of a plate for highlights, veins, snow and creases.
// No gradients of colour, no vector strokes on top: R.print() turns it all into ink on paper.
//
// Common options (all pieces):
//   ink:'plate'        the solid ink plate                     shade:'plate'|null  second ink, screened, off-set
//   knock:['plate'..]  plates to knock the piece out of, so it prints on paper instead of overprinting a ground
//   choke:1            widen that knockout (trap)               mis:[dx,dy]  extra off-register of the ink vs. its
//                      knockout (units; default a seeded ~2.5u slip so a paper sliver shows on one side and the ink
//                      overprints the ground on the other — set [0,0] for perfect register)
//   seed, d:1 (ink density; <1 = screened tone), screen:'dot'|'line'|'grain'
//   progress 0..1      PRINTED IN: the piece feeds through the drum top→bottom of its own box with a ragged leading
//                      edge, ink starved into dots near the front, while the plate slides into register.
//                      (snow: the stencil opens, flakes grow; drift: the bank rises and its dots open up.)
//
// Pieces (units: the kit's 500×500 space)
//   Pr.fir(pts, o)                 bough along a polyline: stem, side shoots, needles; o.needle (len 13), o.w (stem 3)
//   Pr.tree(x, yBase, h, o)        whole fir tree: 3 jagged tiers + trunk (o.trunk plate), o.snow:true paper snow caps
//   Pr.holly(x, y, s, ang, o)      one spiky holly leaf (real points), paper midrib; o.flip
//   Pr.berries(x, y, r, n, o)      berry cluster, paper highlight, shade crescent overprint
//   Pr.star(x, y, r, o)            o.points 5 | 8 | 'rays' ; o.rays [[angleRad, lenFactor],..] for custom rays;
//                                  o.inner, o.rot, o.halo {r, d} dot pool in the same ink, o.open {plates, r} opens
//                                  the dots of a ground plate around the star (its light is paper)
//   Pr.snow(t, o) -> Path2D        falling flakes knocked out of o.knock (paper showing), re-cut every sheet at o.fps
//                                  (10 = stop-motion fall); o.area [x0,y0,x1,y1], o.n, o.size, o.speed, o.avoid(x,y)
//   Pr.drift(o) -> Path2D          paper snow line: o.x0,o.x1,o.y (base line), o.h (ridge), o.band (dot band above it
//                                  where the plate's dots open into the bank), o.knock plates
//   Pr.cord(a, b, o)               hanging twisted cord a→b, o.sag, o.w; twist ticks knocked to paper
//   Pr.ribbon(pts, o)              ribbon band along a polyline, o.w, line-screen stripe in o.shade
//   Pr.bow(x, y, s, o)             simple bow: 2 loops, knot, notched tails, paper creases
//   Pr.cap(x, y, s, o)             bauble cap (grooves knocked) + hook loop; hang any shape under (x, y+.4s)
//   Pr.heart(x, y, s, o)           heart, paper highlight
//   Pr.leaf(x, y, s, ang, o)       leaf with paper veins;   Pr.clover(x, y, s, o)  4-leaf clover (o.leaves 3|4)
(function(){
const cl=x=>x<0?0:x>1?1:x, ss=x=>{x=cl(x);return x*x*(3-2*x)};
const SCREEN={dot:0,line:128,grain:255};
const col=(d,scr)=>`rgb(${Math.round(cl(d)*255)},${SCREEN[scr||'dot']??0},0)`;
const rng=s=>{let a=(s*2654435761>>>0)||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const poly=(p,pts)=>{pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
const shift=(P,dx,dy)=>{if(!dx&&!dy)return P;const q=new Path2D();q.addPath(P,new DOMMatrix().translate(dx,dy));return q};
const xform=(P,x,y,a=0,s=1)=>{const q=new Path2D();q.addPath(P,new DOMMatrix().translate(x,y).rotate(a*180/Math.PI).scale(s));return q};
// resample a polyline at a fixed step: [{p,t:[tx,ty],n:[nx,ny],u}]
function walk(pts,step){const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const T=L[L.length-1],out=[];let j=0;for(let s=0;s<=T+1e-6;s+=step){while(j<pts.length-2&&L[j+1]<s)j++;
    const a=pts[j],b=pts[j+1],seg=(L[j+1]-L[j])||1,u=(s-L[j])/seg,tx=(b[0]-a[0])/seg,ty=(b[1]-a[1])/seg;
    out.push({p:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],t:[tx,ty],n:[-ty,tx],u:s/(T||1)})}return{out,T}}
// a closed band around a polyline, width w(u)
function band(pts,w){const{out}=walk(pts,2);const A=out.map(o=>[o.p[0]+o.n[0]*w(o.u)/2,o.p[1]+o.n[1]*w(o.u)/2]),
  B=out.map(o=>[o.p[0]-o.n[0]*w(o.u)/2,o.p[1]-o.n[1]*w(o.u)/2]).reverse();return poly(new Path2D(),[...A,...B])}
const quad=(a,c,b,n=24)=>[...Array(n+1)].map((_,i)=>{const t=i/n;return[(1-t)*(1-t)*a[0]+2*t*(1-t)*c[0]+t*t*b[0],(1-t)*(1-t)*a[1]+2*t*(1-t)*c[1]+t*t*b[1]]});
const circ=(x,y,r)=>{const p=new Path2D();p.moveTo(x+r,y);p.arc(x,y,r,0,Math.PI*2);return p};

Riso.props=function(R){
  const g=n=>R.ctx(n);
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In riso the
  // marks are plate marks: the misregistration sliver (≥ .45 mark), every band, rib, vein, needle and paper knockout
  // (≥ .4 mark wide at its widest, tapers kept), needle spacing (≥ .9 mark). The halftone cell is the sheet's, set at
  // print: R.print(t,{cell:Pr.cell()}) = 1.15 mark (≈7 units), so the dots and lines stay dots and lines at a 160 px
  // thumbnail. bold 0 = the old fine plates (cell 5).
  const BO={bold:1},MK=(S=0)=>BO.bold*Math.max(6,S/16);
  // the sheet's halftone cell for the mark rule: pass it to R.print(t,{cell:Pr.cell()}) on a sheet that carries pieces
  const cellOf=()=>Math.max(5,1.15*MK());
  const bandB=(pts,w)=>{const w0=Math.max(1e-3,w(0),w(.5)),k=Math.max(1,.4*MK()/w0);return band(pts,u=>w(u)*k)};
  // the drum front for progress p across box: everything above a ragged line is printed
  const front=(box,p,seed)=>{const[x0,y0,x1,y1]=box,y=y0-10+(y1-y0+24)*p;const r=rng(seed*7+3),pts=[[x0-30,-50]];
    for(let x=x0-30;x<=x1+30;x+=3)pts.push([x,y+(r()-.5)*5+Math.sin(x*.09+seed)*2.2]);pts.push([x1+30,-50]);return{clip:poly(new Path2D(),pts),y}};
  const slideOf=(p,seed)=>{const e=(1-ss(p))**2;return[e*(hash(seed+1)-.5)*16,e*(6+hash(seed+2)*6)]};
  const misOf=o=>{if(o.mis)return o.mis;const k=Math.max(1,.45*MK()/1.6);return[(hash((o.seed||1)*3.1)>.5?1:-1)*(1.6+hash((o.seed||1)*5.7))*k,-(1.2+hash((o.seed||1)*9.3)*1.2)*k]};
  // put one shape on one plate, honouring progress (feed + starve + slide) — nonzero fill so overlapping parts add
  function put(P,plate,o,box,d=1,scr,dx=0,dy=0,rule='nonzero'){if(!plate)return;const p=o.progress??1;if(p<=0)return;
    const G=g(plate);const[sx,sy]=p<1?slideOf(p,o.seed||1):[0,0];const Q=shift(P,dx+sx,dy+sy);
    if(p>=1){G.fillStyle=col(d,scr);G.fill(Q,rule);return}
    const F=front(box,p,o.seed||1);G.save();G.clip(F.clip);const gr=G.createLinearGradient(0,F.y-30,0,F.y);
    gr.addColorStop(0,col(d,scr||'dot'));gr.addColorStop(1,col(d*.25,scr||'dot'));G.fillStyle=gr;G.fill(Q,rule);G.restore()}
  // knock a shape out of plates (paper), same progress front so paper appears as the ink arrives
  function knock(P,plates,o,box,choke=0,dx=0,dy=0){const p=o.progress??1;if(p<=0||!plates)return;
    for(const n of[].concat(plates)){const G=g(n);G.save();if(p<1){G.clip(front(box,p,o.seed||1).clip)}const Q=shift(P,dx,dy);
      G.fillStyle='#000';G.fill(Q,'nonzero');if(choke>0){G.strokeStyle='#000';G.lineWidth=choke*2;G.lineJoin='round';G.stroke(Q)}G.restore()}}
  // the standard three-plate piece: knockout from the ground (in register), ink on top (slipped by mis),
  // shade as a screened second ink further off, paper details (veins, highlights) knocked out of the ink
  function piece(body,o,box,extra={}){const m=misOf(o);
    knock(body,o.knock,o,box,o.choke??1);
    put(body,o.ink,o,box,o.d??1,o.screen,m[0],m[1]);
    if(extra.shade&&o.shade)put(extra.shade,o.shade,o,box,o.shadeD??.55,o.shadeScreen||'line',m[0]+2.6,m[1]+2.2);
    if(extra.paper)for(const n of[o.ink,o.shade].filter(Boolean))knockIn(extra.paper,n,o,box,m)}
  function knockIn(P,n,o,box,m){const p=o.progress??1;if(p<=0)return;const G=g(n),[sx,sy]=p<1?slideOf(p,o.seed||1):[0,0];
    G.save();if(p<1)G.clip(front(box,p,o.seed||1).clip);G.fillStyle='#000';G.fill(shift(P,m[0]+sx,m[1]+sy),'nonzero');G.restore()}
  const boxOf=pts=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
  const grow=(b,e)=>[b[0]-e,b[1]-e,b[2]+e,b[3]+e];

  // ---------- fir ----------
  function needles(pts,o,r,len,lean,side){const P=new Path2D(),S=new Path2D();const{out}=walk(pts,Math.max(o.gap??2.6,.9*MK()));
    out.forEach((q,i)=>{if(q.u<.04)return;const f=(1-.55*q.u)*(.75+.5*r());for(const s of side){
      const a=(lean+(r()-.5)*.35),dx=q.t[0]*Math.cos(a)+q.n[0]*Math.sin(a)*s,dy=q.t[1]*Math.cos(a)+q.n[1]*Math.sin(a)*s,l=len*f,
        bw=Math.max(1.05,.3*MK()),tip=[q.p[0]+dx*l,q.p[1]+dy*l],nx=-dy,ny=dx;
      const N=poly(new Path2D(),[[q.p[0]+nx*bw,q.p[1]+ny*bw],tip,[q.p[0]-nx*bw,q.p[1]-ny*bw]]);P.addPath(N);
      if((s>0)===(q.n[1]>0))S.addPath(N)}});   // shade: the needles hanging on the lower side
    const tip=pts[pts.length-1];return{P,S,box:grow(boxOf(pts),len+4)}}
  function fir(pts,o={}){const r=rng(o.seed||1),len=Math.max(o.needle??13,2.2*MK()),w=o.w??3;const body=new Path2D(),shade=new Path2D();
    const add=(pp,l,ww)=>{body.addPath(bandB(pp,u=>ww*(1-.6*u)));const n=needles(pp,o,r,l,.95,[1,-1]);body.addPath(n.P);shade.addPath(n.S)};
    add(pts,len,w);
    if(o.shoots!==false){const{out}=walk(pts,2);[.28,.5,.7].forEach((u,i)=>{const q=out[Math.floor(u*(out.length-1))],s=i%2?1:-1,a=.62*s;
      const dx=q.t[0]*Math.cos(a)+q.n[0]*Math.sin(a)*1,dy=q.t[1]*Math.cos(a)+q.n[1]*Math.sin(a)*1,L=walk(pts,50).T*(.34-.08*i);
      const sp=[q.p,[q.p[0]+dx*L*.5+q.t[0]*3,q.p[1]+dy*L*.5+q.t[1]*3],[q.p[0]+dx*L,q.p[1]+dy*L]];add(sp,len*.78,w*.6)})}
    piece(body,o,grow(boxOf(pts),len*2.4),{shade});return body}
  function tree(x,yb,h,o={}){const r=rng(o.seed||2),w=h*.62,P=new Path2D(),S=new Path2D(),snow=new Path2D();
    const tiers=[[0,.42,1],[.3,.7,.78],[.56,1,.54]];   // [bottom frac, top frac, width frac]
    tiers.forEach(([b,t,wf],i)=>{const yB=yb-h*.1-b*h*.9,yT=yb-h*.1-t*h*.9-(i==2?h*.02:0),hw=w/2*wf,teeth=6-i,pts=[[x,yT]];
      for(let k=0;k<=teeth;k++){const u=k/teeth,xx=x+hw-2*hw*u;pts.push([xx+(r()-.5)*2,yB+(k%2?-h*.035:h*.012)+(r()-.5)*2]);if(k<teeth)pts.push([xx-hw/teeth,yB-h*.05])}
      const Q=poly(new Path2D(),[[x,yT],[x+hw*.98,yB+h*.01],...pts.slice(1),[x-hw*.98,yB+h*.01]]);P.addPath(Q);
      S.addPath(poly(new Path2D(),[[x+1,yT+3],[x+hw,yB],[x+2,yB-h*.03]]));
      if(o.snow){const sp=[];for(let k=0;k<=10;k++){const u=k/10,xx=x-hw*.62+hw*1.24*u;sp.push([xx,yT+(yB-yT)*(.55+.35*Math.abs(u-.5))+Math.sin(u*9+i)*1.6])}
        snow.addPath(bandB(sp,u=>2.2+1.6*Math.sin(u*Math.PI)))}});
    const trunk=poly(new Path2D(),[[x-h*.05,yb-h*.13],[x+h*.05,yb-h*.13],[x+h*.055,yb],[x-h*.055,yb]]);
    const box=[x-w/2-4,yb-h-6,x+w/2+4,yb+4];
    piece(P,o,box,{shade:S,paper:o.snow?snow:null});
    const m=misOf(o);put(trunk,o.trunk||o.shade||o.ink,o,box,1,'dot',m[0]*.4,m[1]*.4);if(o.knock)knock(trunk,o.knock,o,box,1);return P}

  // ---------- holly ----------
  function hollyLocal(L,r){const W=L*.3,prof=u=>Math.pow(Math.sin(Math.PI*Math.min(1,u*1.05)),.75)*W,sp=[.14,.36,.58,.8],P=[[0,0]];
    for(const s of[-1,1]){const side=[];let pu=0;for(const u of[...sp,1]){const mu=(pu+u)/2;
        side.push(...quad([pu*L,pu?-s*prof(pu)*1.22:0],[mu*L,-s*prof(mu)*.5],[u*L,u<1?-s*(prof(u)*1.22+(r()-.5)*L*.02):0],8).slice(1));pu=u}
      if(s<0)P.push(...side);else P.push(...side.reverse())}
    return poly(new Path2D(),P)}
  function holly(x,y,s,ang,o={}){const r=rng(o.seed||3);let P=hollyLocal(s,r);const fl=o.flip?-1:1;
    const M=new DOMMatrix().translate(x,y).rotate(ang*180/Math.PI).scale(1,fl);const body=new Path2D();body.addPath(P,M);
    body.addPath(bandB([[x,y],[x-Math.cos(ang)*s*.12,y-Math.sin(ang)*s*.12]],()=>2.4));
    const half=new Path2D();half.addPath(poly(new Path2D(),[[0,0],[s,0],[s*.9,s*.4],[s*.1,s*.4]]),M);
    const sh=new Path2D();{const c=document.createElement('canvas');}  // shade = leaf ∩ lower half: draw leaf then knock upper half later
    const rib=new Path2D();rib.addPath(bandB([[s*.05,0],[s*.55,s*.012],[s*.92,0]],u=>1.7*(1-u*.7)),M);
    const box=grow(boxOf([[x,y],[x+Math.cos(ang)*s,y+Math.sin(ang)*s]]),s*.4);
    const m=misOf(o);knock(body,o.knock,o,box,o.choke??1);put(body,o.ink,o,box,o.d??1,o.screen,m[0],m[1]);
    if(o.shade){const G=g(o.shade);G.save();G.clip(shift(body,m[0]+2.4,m[1]+2),'nonzero');put(half,o.shade,o,box,o.shadeD??.5,'line',m[0]+2.4,m[1]+2);G.restore()}
    for(const n of[o.ink,o.shade].filter(Boolean))knockIn(rib,n,o,box,m);return body}
  function berries(x,y,rad,n=3,o={}){const r=rng(o.seed||4),body=new Path2D(),hi=new Path2D(),sh=new Path2D();
    const C=[[0,0],[rad*1.7,rad*.5],[rad*.5,rad*1.65],[-rad*1.3,rad*1.1],[rad*1.9,-rad*1.2]].slice(0,n);
    for(const[dx,dy]of C){const rr=rad*(.9+r()*.2),cx=x+dx,cy=y+dy;body.addPath(circ(cx,cy,rr));
      hi.addPath(circ(cx-rr*.36,cy-rr*.38,rr*.27));
      const cr=new Path2D();cr.moveTo(cx+rr,cy);cr.arc(cx,cy,rr,0,Math.PI*2);cr.moveTo(cx+rr*.55,cy-rr*.35);cr.arc(cx-rr*.3,cy-rr*.35,rr*.85,0,Math.PI*2,true);sh.addPath(cr)}
    const box=[x-rad*2.6,y-rad*2.4,x+rad*3,y+rad*3];
    const m=misOf(o);knock(body,o.knock,o,box,o.choke??1);put(body,o.ink,o,box,o.d??1,o.screen,m[0],m[1]);
    if(o.shade)put(sh,o.shade,o,box,o.shadeD??.6,o.shadeScreen||'dot',m[0]+1.8,m[1]+1.6,'evenodd');
    for(const n2 of[o.ink,o.shade].filter(Boolean))knockIn(hi,n2,o,box,m);return body}

  // ---------- star ----------
  function starPath(x,y,rad,o){const P=new Path2D(),pts=o.points??5,rot=o.rot??-Math.PI/2;
    if(pts==='rays'||o.rays){const rays=o.rays||[...Array(12)].map((_,i)=>[i/12*Math.PI*2+rot,i%2?.55:1]);
      for(const[a,l]of rays){const dx=Math.cos(a),dy=Math.sin(a),w=rad*(o.rayW??.13)*(l>.8?1:.8),L=rad*l;
        poly(P,[[x-dy*w,y+dx*w],[x+dx*L,y+dy*L],[x+dy*w,y-dx*w]])}
      P.moveTo(x+rad*(o.core??.22),y);P.arc(x,y,rad*(o.core??.22),0,Math.PI*2);return P}
    const inner=o.inner??(pts===5?.42:.5),Q=[];for(let i=0;i<pts*2;i++){const a=rot+i/(pts*2)*Math.PI*2,rr=i%2?rad*inner:rad;Q.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr])}
    return poly(P,Q)}
  function star(x,y,rad,o={}){const P=starPath(x,y,rad,o),box=[x-rad-6,y-rad-6,x+rad+6,y+rad+6];
    const p=o.progress??1;
    if(o.open&&p>0)for(const n of[].concat(o.open.plates)){const G=g(n),rr=o.open.r??rad*1.8,e=ss(p);G.save();G.globalCompositeOperation='darken';
      const gr=G.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,col(1-.85*e,'dot'));gr.addColorStop(.55,col(1-.35*e,'dot'));gr.addColorStop(1,col(1,'dot'));
      G.fillStyle=gr;G.fillRect(x-rr,y-rr,rr*2,rr*2);G.restore()}
    if(o.halo&&p>0){const G=g(o.ink),e=ss(p),hr=(o.halo.r??rad*1.6)*(.6+.4*e),m=misOf(o);
      const gr=G.createRadialGradient(x+m[0],y+m[1],0,x+m[0],y+m[1],hr);gr.addColorStop(0,col((o.halo.d??.65)*e,'dot'));gr.addColorStop(1,col(0,'dot'));
      G.fillStyle=gr;G.fillRect(x-hr+m[0],y-hr+m[1],hr*2,hr*2)}
    // shade: one flank of every point (a folded, faceted star), screened in the second ink
    const sh=new Path2D();if(o.shade&&o.points!=='rays'&&!o.rays){const n=o.points??5,rot=o.rot??-Math.PI/2,inner=o.inner??(n===5?.42:.5);
      for(let i=0;i<n;i++){const a=rot+i/n*Math.PI*2,b=a+Math.PI/n;poly(sh,[[x,y],[x+Math.cos(a)*rad,y+Math.sin(a)*rad],[x+Math.cos(b)*rad*inner,y+Math.sin(b)*rad*inner]])}}
    piece(P,o,box,{shade:o.shade?sh:null});return P}

  // ---------- snow ----------
  function snow(t,o={}){const[x0,y0,x1,y1]=o.area||[20,20,480,480],n=o.n??80,fps=o.fps??10,fr=Math.floor(t*fps)/fps,amt=o.progress??1,seed=o.seed||5;
    const P=new Path2D();if(amt<=0)return P;const span=y1-y0;
    for(let i=0;i<n;i++){const h=k=>hash(i*13+k+seed*101);const rr=(o.size??3)*(.45+h(3)**2*1.1)*amt;if(rr<.35)continue;
      const y=y0+((h(2)*span+fr*(.55+h(7)*.6)*(o.speed??26))%span),x=x0+4+h(1)*(x1-x0-8)+Math.sin(fr*1.3+h(11)*6.28)*4;
      if(o.avoid&&o.avoid(x,y))continue;const ph=h(11)*6.28;
      for(let j=0;j<7;j++){const a=j/7*Math.PI*2+ph,q=.7+hash(i*31+j+seed)*.5,px=x+Math.cos(a)*rr*q,py=y+Math.sin(a)*rr*q;j?P.lineTo(px,py):P.moveTo(px,py)}P.closePath()}
    for(const pl of[].concat(o.knock||[])){const G=g(pl);G.fillStyle='#000';G.fill(P,'nonzero')}
    if(o.ink){const G=g(o.ink);G.fillStyle=col(o.d??1);G.fill(shift(P,...misOf(o)),'nonzero')}
    return P}
  function drift(o={}){const x0=o.x0??20,x1=o.x1??480,y=o.y??480,p=o.progress??1,h=(o.h??24)*ss(p),bd=(o.band??18)*ss(p),seed=o.seed||6;
    const r=rng(seed),ph=[r()*6,r()*6,r()*6];const ridge=dy=>{const pts=[[x0,600]];
      for(let x=x0;x<=x1;x+=3)pts.push([x,y-dy-h*(.55+.3*Math.sin(x*.017+ph[0])+.12*Math.sin(x*.043+ph[1])+.03*Math.sin(x*.15+ph[2]))]);
      pts.push([x1,600]);return poly(new Path2D(),pts)};
    const P=ridge(0);if(p<=0)return P;
    for(const pl of[].concat(o.knock||[])){const G=g(pl);G.save();G.beginPath();G.rect(x0,0,x1-x0,600);G.clip();
      // the dot band: stepped tint above the ridge (riso screens step), dots shrinking into the bank
      const N=10;G.globalCompositeOperation='darken';
      for(let i=N;i>=1;i--){G.fillStyle=col((o.dmin??.18)+(1-(o.dmin??.18))*(i-1)/N,'dot');G.fill(ridge(bd*i/N))}
      G.globalCompositeOperation='source-over';G.fillStyle='#000';G.fill(P);G.restore()}
    return P}

  // ---------- cord, ribbon, bow, cap ----------
  function cord(a,b,o={}){const sag=o.sag??18,w=o.w??3.4,c=[(a[0]+b[0])/2,(a[1]+b[1])/2+sag*2];const pts=quad(a,c,b,30);
    const body=bandB(pts,()=>w);const tick=new Path2D();const{out}=walk(pts,o.twist??4.2);
    out.slice(1,-1).forEach(q=>{const d=[q.t[0]*.7+q.n[0]*.7,q.t[1]*.7+q.n[1]*.7];poly(tick,[[q.p[0]-d[0]*w*.5,q.p[1]-d[1]*w*.5],[q.p[0]+d[0]*w*.5+q.t[0]*.9,q.p[1]+d[1]*w*.5+q.t[1]*.9],[q.p[0]+d[0]*w*.5+q.t[0]*1.6,q.p[1]+d[1]*w*.5+q.t[1]*1.6]])});
    piece(body,o,grow(boxOf(pts),w+4),{paper:w>1.8?tick:null});return body}
  function ribbon(pts,o={}){const w=o.w??14,body=bandB(pts,()=>w),stripe=bandB(pts,()=>w*.34),edge=new Path2D();
    edge.addPath(bandB(pts.map(p=>p),()=>w*.6));
    piece(body,o,grow(boxOf(pts),w),{shade:stripe});return body}
  function bow(x,y,s,o={}){const body=new Path2D(),crease=new Path2D(),sh=new Path2D();
    for(const sd of[-1,1]){const L=[[x,y],0,[x+sd*s*.92,y-s*.5],[x+sd*s*1.02,y+s*.12]];
      poly(body,[...quad(L[0],[x+sd*s*.35,y-s*.72],L[2],12),...quad(L[2],[x+sd*s*1.3,y-s*.22],L[3],10).slice(1),...quad(L[3],[x+sd*s*.5,y+s*.38],L[0],12).slice(1)]);
      crease.addPath(bandB(quad([x+sd*s*.12,y-s*.02],[x+sd*s*.5,y-s*.18],[x+sd*s*.82,y-s*.16],12),u=>1.6*(1-u)));
      poly(sh,[...quad([x,y],[x+sd*s*.5,y+s*.3],[x+sd*s*.98,y+s*.05],10),[x+sd*s*.6,y+s*.14]]);
      const tp=[[x+sd*s*.08,y+s*.08],[x+sd*s*.3,y+s*.7],[x+sd*s*.48,y+s*1.05]];
      poly(body,[[tp[0][0]-sd*s*.06,tp[0][1]],[tp[2][0]-sd*s*.14,tp[2][1]],[tp[2][0]-sd*s*.02,tp[2][1]-s*.09],[tp[2][0]+sd*s*.1,tp[2][1]+s*.02],[tp[0][0]+sd*s*.14,tp[0][1]]])}
    const knot=new Path2D();knot.addPath(circ(x,y+s*.02,s*.15));body.addPath(knot);
    const box=[x-s*1.1,y-s*.7,x+s*1.1,y+s*1.15];piece(body,o,box,{shade:sh,paper:crease});
    if(o.shade){const m=misOf(o);put(knot,o.shade,o,box,.7,'dot',m[0]+1.5,m[1]+1.5)}return body}
  function cap(x,y,s,o={}){const body=new Path2D(),gr=new Path2D(),w=s,h=s*.42;
    poly(body,[[x-w/2,y-h*.1],[x+w/2,y-h*.1],[x+w*.47,y+h*.9],[x-w*.47,y+h*.9]]);
    for(let i=1;i<6;i++){const xx=x-w/2+w*i/6;gr.addPath(bandB([[xx,y],[xx,y+h*.82]],()=>Math.max(1.1,w*.045)))}
    const ring=[...Array(29)].map((_,i)=>{const a=Math.PI*.5+i/28*Math.PI*2*.92+Math.PI*.04;return[x+Math.cos(a)*s*.26,y-h*.1-s*.3+Math.sin(a)*s*.3]});
    body.addPath(bandB(ring,()=>Math.max(2,s*.08)));
    const box=[x-w/2-4,y-s*.75,x+w/2+4,y+h+4];piece(body,o,box,{paper:gr});
    if(o.shade){const m=misOf(o);put(poly(new Path2D(),[[x+w*.1,y-h*.1],[x+w/2,y-h*.1],[x+w*.47,y+h*.9],[x+w*.1,y+h*.9]]),o.shade,o,box,.5,'line',m[0]+2,m[1]+2)}
    return{path:body,hang:[x,y+h*.9]}}

  // ---------- basics for other occasions ----------
  function heartPath(x,y,s){const P=new Path2D();P.moveTo(x,y+s*.42);P.bezierCurveTo(x-s*.95,y-s*.12,x-s*.42,y-s*.78,x,y-s*.28);
    P.bezierCurveTo(x+s*.42,y-s*.78,x+s*.95,y-s*.12,x,y+s*.42);P.closePath();return P}
  function heart(x,y,s,o={}){const P=heartPath(x,y,s),hi=new Path2D(),sh=new Path2D();
    hi.addPath(bandB(quad([x-s*.5,y-s*.18],[x-s*.48,y-s*.42],[x-s*.28,y-s*.48],10),u=>s*.07*Math.sin(Math.PI*(.2+u*.8))));
    sh.addPath(heartPath(x+s*.1,y+s*.08,s*.82));
    piece(P,o,[x-s*.75,y-s*.6,x+s*.75,y+s*.5],{shade:sh,paper:hi});return P}
  function leafLocal(s){const P=new Path2D();P.moveTo(0,0);P.bezierCurveTo(s*.3,-s*.34,s*.75,-s*.3,s,0);P.bezierCurveTo(s*.75,s*.3,s*.3,s*.34,0,0);P.closePath();return P}
  function leaf(x,y,s,ang,o={}){const M=new DOMMatrix().translate(x,y).rotate(ang*180/Math.PI),body=new Path2D(),v=new Path2D(),sh=new Path2D();
    body.addPath(leafLocal(s),M);body.addPath(bandB([[x,y],[x-Math.cos(ang)*s*.2,y-Math.sin(ang)*s*.2+s*.03]],()=>2.2));
    const V=new Path2D();V.addPath(bandB([[s*.04,0],[s*.9,0]],u=>1.8*(1-u*.7)));
    for(const u of(MK()*6>s*.6?[.3,.6]:[.25,.45,.65]))for(const sd of[-1,1])V.addPath(bandB([[s*u,0],[s*(u+.16),sd*s*.16]],q=>1.1*(1-q*.6)));v.addPath(V,M);
    sh.addPath(poly(new Path2D(),[[0,0],[s,0],[s*.7,s*.25],[s*.3,s*.25]]),M);
    piece(body,o,grow(boxOf([[x,y],[x+Math.cos(ang)*s,y+Math.sin(ang)*s]]),s*.4),{shade:sh,paper:v});return body}
  function clover(x,y,s,o={}){const n=o.leaves??4,body=new Path2D(),v=new Path2D(),sh=new Path2D();
    for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*Math.PI*2+(n===3?0:Math.PI/n),cx=x+Math.cos(a)*s*.27,cy=y+Math.sin(a)*s*.27;
      const H=new Path2D();H.addPath(heartPath(0,0,s*.52),new DOMMatrix().translate(cx,cy).rotate(a*180/Math.PI-90+180));body.addPath(H);
      v.addPath(bandB([[x+Math.cos(a)*s*.06,y+Math.sin(a)*s*.06],[x+Math.cos(a)*s*.34,y+Math.sin(a)*s*.34]],u=>1.6*(1-u*.6)));
      if(i%2)sh.addPath(H)}
    body.addPath(bandB(quad([x,y],[x+s*.15,y+s*.45],[x+s*.05,y+s*.72],12),u=>2.6*(1-u*.3)));
    piece(body,o,[x-s*.6,y-s*.6,x+s*.6,y+s*.8],{shade:sh,paper:v});return body}

  const Pr={fir,tree,holly,berries,star,starPath:(x,y,r,o={})=>starPath(x,y,r,o),snow,drift,cord,ribbon,bow,cap,heart,leaf,clover,put,knock,mark:MK,cell:cellOf};
  Object.defineProperty(Pr,'bold',{get:()=>BO.bold,set:v=>{BO.bold=v},enumerable:true});return Pr};
})();
