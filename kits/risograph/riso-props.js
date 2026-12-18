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
    if(extra.shade&&o.shade){const G=g(o.shade);if(extra.clip){G.save();G.clip(shift(body,m[0]+2.6,m[1]+2.2),'nonzero')}
      put(extra.shade,o.shade,o,box,o.shadeD??.55,o.shadeScreen||'line',m[0]+2.6,m[1]+2.2,extra.clip?'evenodd':'nonzero');if(extra.clip)G.restore()}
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


  // ---------- Lunar New Year ----------
  // 福 (fu, "good fortune"): outline from Noto Serif CJK Bold (SIL OFL), in a 100-unit box centred on 0, y down.
  const FU_D='M-9.9 -40.7 -9 -37.8H46C47.5 -37.8 48.5 -38.4 48.8 -39.5C44.7 -43.2 37.9 -48.5 37.9 -48.5L32 -40.7ZM-4.7 -28.6V-4.1H-2.6C3 -4.1 6.4 -5.8 6.4 -6.7V-8.8H29.7V-5.1H31.8C37.6 -5.1 41.3 -7 41.3 -7.4V-24.9C43.5 -25.4 44.4 -26 45.1 -26.8L34.7 -34.6L29.3 -28.6H7.5L-4.7 -33.3ZM6.4 -11.7V-25.7H29.7V-11.7ZM1.6 21.5H12.5V37.8H1.6ZM1.6 18.6V3.6H12.5V18.6ZM34.2 21.5V37.8H23.2V21.5ZM34.2 18.6H23.2V3.6H34.2ZM-47.2 -27.8 -46.3 -24.8H-24.3C-28.9 -12.2 -39.1 3.6 -50 14L-49.1 15C-44.2 12.2 -39.3 8.6 -34.7 4.7V48.6H-32.6C-26.9 48.6 -23.2 45.8 -23.2 45.1V-4C-20.9 -0.3 -18.7 4.3 -18.1 8.2C-14 11.3 -10.1 9.1 -9.6 5.4V48.2H-7.6C-1.9 48.2 1.6 46.2 1.6 45.4V40.9H34.2V47.5H36.2C42.1 47.5 45.8 45.3 45.8 44.7V4.5C48.2 4.2 49.3 3.4 50 2.5L39.4 -5.6L33.8 0.7H2.7L-9.6 -4.1V3.5C-10.1 -0.1 -13.7 -4.5 -22.6 -7.4C-18.3 -12.3 -14.7 -17.5 -12 -22.2C-9.6 -22.6 -8.3 -22.8 -7.4 -23.7L-17.3 -34L-23.2 -28.4V-44.5C-20.5 -44.9 -19.6 -45.9 -19.4 -47.4L-34.3 -48.6V-27.8Z';
  function fuPath(x,y,size,rot=0){const P=new Path2D();P.addPath(new Path2D(FU_D),new DOMMatrix().translate(x,y).rotate(rot*180/Math.PI).scale(size/100));return P}
  const at=(x,y,a)=>new DOMMatrix().translate(x,y).rotate((a||0)*180/Math.PI);
  const tr=(P,M)=>{const q=new Path2D();q.addPath(P,M);return q};
  const rrect=(x0,y0,x1,y1,r)=>{const P=new Path2D();P.roundRect?P.roundRect(x0,y0,x1-x0,y1-y0,r):P.rect(x0,y0,x1-x0,y1-y0);return P};
  // a rect around a centre line from a to b, width w (for rotated bars without a matrix)
  const bar=(a,b,w)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*w/2,ny=dx/L*w/2;
    return poly(new Path2D(),[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]])};
  // tassel: bead, bound head, flared skirt; threads are paper gaps (>= .4 mark), a paper binding band.
  // (x,y) = where it hangs from; len = total length; o.ang swings it about (x,y) (radians); o.bead plate for the knot
  function tasselParts(len,o){const MKs=MK(len),W=Math.max(len*.3,3.2*MKs),r=Math.max(len*.055,.75*MKs),hy=2*r,hh=len*.15,yS=hy+hh;
    const body=new Path2D(),bead=circ(0,r,r),paper=new Path2D(),sh=new Path2D();
    body.addPath(rrect(-W*.3,hy-1,W*.3,yS+1,W*.12));
    const sk=[[-W*.36,yS],[W*.36,yS]],nB=7;for(let i=0;i<=nB;i++){const u=i/nB;sk.push([W*.56-u*W*1.12,len+(i%2?-len*.025:0)])}
    body.addPath(poly(new Path2D(),sk));
    const n=Math.max(2,Math.min(7,Math.floor(W*1.05/(2*MKs))));
    for(let i=1;i<n;i++){const u=i/n-.5;paper.addPath(bandB([[u*W*.62,yS+len*.09],[u*W*1.05,len+3]],v=>.45*MKs*(.6+.4*v)))}
    paper.addPath(bandB([[-W*.4,yS+len*.035],[W*.4,yS+len*.035]],()=>.45*MKs));
    sh.addPath(poly(new Path2D(),[[W*.05,yS],[W*.36,yS],[W*.56,len],[W*.12,len]]));
    return{body,bead,paper,sh,W}}
  function tassel(x,y,len,o={}){const M=at(x,y,o.ang),T=tasselParts(len,o),box=[x-T.W*.7,y-2,x+T.W*.7,y+len+4];
    piece(tr(T.body,M),o,box,{shade:tr(T.sh,M),paper:tr(T.paper,M)});
    put(tr(T.bead,M),o.bead||o.ink,o,box,1,null,...misOf(o));return tr(T.body,M)}
  // round palace lantern: body ellipse (width s), paper ribs (meridians), trim caps top and bottom, a short
  // hanging loop and a tassel. o.trim plate for caps (default o.shade), o.ang swing about the hang point,
  // o.tassel:false to leave it off. Returns {path, hang:[x,y], foot:[x,y]}.
  function lantern(x,y,s,o={}){const MKs=MK(s),rx=s/2,ry=s*.43,ch=Math.max(s*.1,1.3*MKs),cw=s*.44,a=o.ang||0;
    const L0=new DOMMatrix().translate(x,y).rotate(a*180/Math.PI); // centre-of-body frame
    const body=new Path2D();body.ellipse(0,0,rx,ry,0,0,Math.PI*2);
    const ribs=new Path2D(),n=Math.max(3,Math.min(8,Math.round(s/(2.6*MKs))));
    for(let i=1;i<n;i++){const f=Math.sin(-Math.PI/2+Math.PI*i/n),pts=[];for(let k=0;k<=20;k++){const v=-1+2*k/20;pts.push([rx*f*Math.sqrt(1-v*v*.97),v*ry*.97])}
      ribs.addPath(bandB(pts,u=>.42*MKs*(.55+.45*Math.sin(Math.PI*u))))}
    const sh=new Path2D();sh.ellipse(0,0,rx,ry,0,0,Math.PI*2);sh.ellipse(-rx*.3,-ry*.05,rx*.92,ry*1.02,0,0,Math.PI*2);
    const caps=new Path2D();caps.addPath(rrect(-cw/2,-ry-ch+1,cw/2,-ry+ch*.55,1.5));caps.addPath(rrect(-cw/2,ry-ch*.55,cw/2,ry+ch-1,1.5));
    const capGr=new Path2D();for(const yy of[-ry-ch*.2,ry+ch*.2])capGr.addPath(bandB([[-cw*.42,yy],[cw*.42,yy]],()=>.42*MKs));
    const loop=new Path2D();loop.addPath(bandB([...Array(17)].map((_,i)=>{const q=Math.PI*(1.1+.8*i/16);return[Math.cos(q)*s*.07,-ry-ch-s*.06+Math.sin(q)*s*.07]}),()=>.5*MKs));
    const box=[x-rx-6,y-ry-ch-s*.15,x+rx+6,y+ry+ch+4];
    piece(tr(body,L0),o,box,{shade:tr(sh,L0),paper:tr(ribs,L0),clip:true});
    const trim=o.trim||o.shade||o.ink,m=misOf(o);
    put(tr(caps,L0),trim,o,box,1,null,-m[0]*.6,-m[1]*.6);put(tr(loop,L0),trim,o,box,1,null,-m[0]*.6,-m[1]*.6);
    knockIn(tr(capGr,L0),trim,o,box,[-m[0]*.6,-m[1]*.6]);
    const foot=L0.transformPoint(new DOMPoint(0,ry+ch-1));
    if(o.tassel!==false)tassel(foot.x,foot.y,o.tasselLen??s*.8,Object.assign({},o,{ink:o.tasselInk||o.ink,bead:trim,seed:(o.seed||1)+7,ang:a*1.6}));
    const hp=L0.transformPoint(new DOMPoint(0,-ry-ch-s*.13));
    return{path:tr(body,L0),hang:[hp.x,hp.y],foot:[foot.x,foot.y]}}
  // plum blossom: an angular branch (tapered, o.w) with side twigs, five-petal flowers (o.flower ink) with a paper
  // eye and a stamen dot (o.stamen ink), buds. o.flowers [[u, r],..] along the branch (u 0..1), o.buds [[u,r],..]
  function plum(pts,o={}){const r0=rng(o.seed||21),MKs=MK(80),w=Math.max(o.w??7,1.3*MKs);
    const zig=[];const{out}=walk(pts,14);out.forEach((q,i)=>{const j=(i%2?1:-1)*(i&&i<out.length-1?3.5:0);zig.push([q.p[0]+q.n[0]*j,q.p[1]+q.n[1]*j])});
    const br=new Path2D(),bs=new Path2D();br.addPath(bandB(zig,u=>w*(1-.62*u)));
    const tw=[];for(const[u,sd,len]of(o.twigs||[[.32,1,.32],[.6,-1,.26]])){const q=out[Math.floor(u*(out.length-1))],T=walk(pts,50).T*len;
      const a=.75*sd,dx=q.t[0]*Math.cos(a)+q.n[0]*Math.sin(a),dy=q.t[1]*Math.cos(a)+q.n[1]*Math.sin(a);
      const tp=[q.p,[q.p[0]+dx*T*.55+q.n[0]*sd*2,q.p[1]+dy*T*.55+q.n[1]*sd*2],[q.p[0]+dx*T,q.p[1]+dy*T]];br.addPath(bandB(tp,v=>w*.55*(1-.6*v)));tw.push(tp[2])}
    bs.addPath(bandB(zig.map(p=>[p[0]+w*.18,p[1]+w*.22]),u=>w*.45*(1-.6*u)));
    const box=grow(boxOf(zig.concat(tw)),40);piece(br,o,box,{shade:bs});
    const fl=new Path2D(),eye=new Path2D(),st=new Path2D(),fs=new Path2D();
    const spots=(o.flowers||[[.22,15],[.5,13],[.78,12],[1,11]]).map(([u,r])=>{const q=out[Math.floor(cl(u)*(out.length-1))];return[q.p[0],q.p[1],r]});
    tw.forEach((p,i)=>spots.push([p[0],p[1],11-i]));
    spots.forEach(([cx,cy,r],k)=>{r=Math.max(r,1.6*MKs);const ph=r0()*6.28;
      for(let i=0;i<5;i++){const a=ph+i/5*Math.PI*2;fl.addPath(circ(cx+Math.cos(a)*r*.52,cy+Math.sin(a)*r*.52,r*.46));if(i<2)fs.addPath(circ(cx+Math.cos(a)*r*.52,cy+Math.sin(a)*r*.52,r*.46))}
      fl.addPath(circ(cx,cy,r*.4));eye.addPath(circ(cx,cy,Math.max(r*.26,.55*MKs)));st.addPath(circ(cx,cy,Math.max(r*.13,.4*MKs)))});
    for(const[u,r]of(o.buds||[[.9,6],[.4,5]])){const q=out[Math.floor(u*(out.length-1))];fl.addPath(circ(q.p[0]+q.n[0]*w,q.p[1]+q.n[1]*w,Math.max(r,1.1*MKs)))}
    const fo=Object.assign({},o,{ink:o.flower||o.ink,shade:o.flowerShade??o.shade,seed:(o.seed||1)+3});
    piece(fl,fo,box,{shade:fs});knockIn(eye,fo.ink,fo,box,misOf(fo));
    if(o.stamen)put(st,o.stamen,fo,box,1,null,...misOf(fo));return br}
  // firecracker string: a cord down from (x,y) with n pairs of crackers angled off it, each red (o.ink) with a
  // gold end band (o.trim) and a paper wrapper seam; o.len cracker length, o.ang swing
  function firecrackers(x,y,n=5,o={}){const L=o.len??34,MKs=MK(L),w=Math.max(L*.3,1.5*MKs),step=w*1.25,M=at(x,y,o.ang),
      body=new Path2D(),trim=new Path2D(),seam=new Path2D(),sh=new Path2D(),cord=new Path2D();
    const H=10+n*step*2;cord.addPath(bandB([[0,0],[0,H-step*.6]],()=>.55*MKs));
    for(let i=0;i<n*2;i++){const sd=i%2?1:-1,yy=10+i*step+step*.5,a=sd*(.42+.06*Math.sin(i*1.7)),dx=Math.sin(a)*sd,dy=Math.cos(a);
      const A=[sd*w*.2,yy-dy*0],B=[A[0]+sd*Math.cos(.42)*L,yy+Math.sin(.42)*L*.55];
      body.addPath(bar(A,B,w));const u=.8;trim.addPath(bar([A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u],B,w*1.04));
      seam.addPath(bandB([[A[0]+(B[0]-A[0])*.1,A[1]+(B[1]-A[1])*.1-w*.18],[A[0]+(B[0]-A[0])*.72,A[1]+(B[1]-A[1])*.72-w*.18]],()=>.42*MKs));
      const C=[(A[0]+B[0])/2,(A[1]+B[1])/2+w*.22];sh.addPath(bar(A.map((v,j)=>v+(j?w*.25:0)),B.map((v,j)=>v+(j?w*.25:0)),w*.5))}
    const box=[x-L-6,y-4,x+L+6,y+H+L*.4];
    put(tr(cord,M),o.trim||o.shade||o.ink,o,box,1,null,0,0);
    piece(tr(body,M),o,box,{shade:tr(sh,M),paper:tr(seam,M)});
    const m=misOf(o);put(tr(trim,M),o.trim||o.shade,o,box,1,null,-m[0]*.5,-m[1]*.5);return tr(body,M)}
  // coin: round with a square hole (paper, knocked out of o.hole plates too), raised rims as paper rings, four
  // blocky character marks; o.ink gold/yellow, o.shade a screened crescent
  function coin(x,y,r,o={}){const MKs=MK(r*2),q=r*.27,body=new Path2D(),rims=new Path2D(),sh=new Path2D(),hole=new Path2D();
    body.ellipse(x,y,r,r,0,0,Math.PI*2);hole.addPath(poly(new Path2D(),[[x-q,y-q],[x+q,y-q],[x+q,y+q],[x-q,y+q]]));body.addPath(hole);
    const rw=.45*MKs,ring=[...Array(41)].map((_,i)=>[x+Math.cos(i/40*6.2832)*(r-rw*2.2),y+Math.sin(i/40*6.2832)*(r-rw*2.2)]);rims.addPath(bandB(ring,()=>rw));
    const sq=q+rw*1.8;rims.addPath(bandB([[x-sq,y-sq],[x+sq,y-sq],[x+sq,y+sq],[x-sq,y+sq],[x-sq,y-sq]],()=>rw));
    const cm=(r-rw*3.2+sq+rw)/2;for(const[dx,dy]of[[0,-1],[0,1],[-1,0],[1,0]]){const cx=x+dx*cm,cy=y+dy*cm,c=Math.max(r*.13,.8*MKs);
      rims.addPath(bandB([[cx-c,cy-c*.5],[cx+c,cy-c*.5]],()=>rw));rims.addPath(bandB([[cx,cy-c],[cx,cy+c]],()=>rw));rims.addPath(bandB([[cx-c*.8,cy+c*.55],[cx+c*.8,cy+c*.55]],()=>rw))}
    sh.ellipse(x,y,r,r,0,0,Math.PI*2);sh.ellipse(x-r*.22,y-r*.22,r*.95,r*.95,0,0,Math.PI*2);
    const box=[x-r-4,y-r-4,x+r+4,y+r+4];
    knock(body,o.knock,o,box,o.choke??1);const m=misOf(o);
    put(body,o.ink,o,box,o.d??1,o.screen,m[0],m[1],'evenodd');
    if(o.shade){const G=g(o.shade);G.save();G.clip(shift(body,m[0]+2,m[1]+2),'evenodd');put(sh,o.shade,o,box,o.shadeD??.5,o.shadeScreen||'line',m[0]+2,m[1]+2,'evenodd');G.restore()}
    for(const n of[o.ink,o.shade].filter(Boolean))knockIn(rims,n,o,box,m);
    if(o.hole)knock(hole,o.hole,o,box,0);return body}
  // doufang: a square set on its point (s = point to point), red, a paper border line inset, 福 upright in o.glyph
  // ink (default o.shade); o.upside:true hangs it upside down (倒 "upside down" sounds like 到 "arrived")
  function fu(x,y,s,o={}){const MKs=MK(s),h=s/2,dia=k=>poly(new Path2D(),[[x,y-h*k],[x+h*k,y],[x,y+h*k],[x-h*k,y]]);
    const body=dia(1),bd=new Path2D(),k=.86,bw=.5*MKs;bd.addPath(bandB([[x,y-h*k],[x+h*k,y],[x,y+h*k],[x-h*k,y],[x,y-h*k],[x+h*k*.2,y-h*k*.8]],()=>bw));
    const G=fuPath(x,y,s*(o.glyphSize??.5),o.upside?Math.PI:0),box=[x-h-4,y-h-4,x+h+4,y+h+4];
    piece(body,o,box,{paper:bd});const gi=o.glyph||o.shade;if(gi){const m=misOf(o);put(G,gi,o,box,1,null,-m[0]*.7+1,-m[1]*.7+1)}
    return{path:body,glyph:G}}

  const Pr={fir,tree,holly,berries,star,starPath:(x,y,r,o={})=>starPath(x,y,r,o),snow,drift,cord,ribbon,bow,cap,heart,leaf,clover,put,knock,mark:MK,cell:cellOf,
    lantern,tassel,plum,firecrackers,coin,fu,fuPath};
  Object.defineProperty(Pr,'bold',{get:()=>BO.bold,set:v=>{BO.bold=v},enumerable:true});return Pr};
})();
