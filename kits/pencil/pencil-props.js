// Pencil kit: occasion pieces ("props"), drawn only with the kit's own marks: freehand outlines that cross at the
// corners, hatching that follows the form, a shadow-side cross layer, the stump, eraser lifts, a last soft accent.
// Load after pencil.js; every K made by Pencil(canvas,opts) then has K.props.
//
//   const R = K.props;            all coordinates in the kit's 500-unit space
//   R.hollyLeaf(base, tip, o)     spiky holly leaf (o.width, o.spikes, o.flip) along base→tip
//   R.berries(list, o)            red-pencil berries [[x,y,r],..]: hatched, shadow crescent, blossom-end dot, eraser glint
//   R.holly(node, o)              a sprig: o.leaves [[angle,len],..] from the node + o.berries cluster at the node
//   R.fir(pts, o)                 fir bough along a path: stem, swept needles both sides, side shoots (o.shoots)
//   R.firTree(base, h, o)         a small whole fir tree: trunk, drooping tiers of needles, shadow side hatched
//   R.star(c, r, o)               o.points 5|8 (faceted: alternate facets hatched) or o.rayed:true (rays + small core)
//   R.snow(box, o)                falling flakes: o.mode 'drawn' (asterisks in 2H/HB) or 'lift' (eraser lifts on tone); o.t falls
//   R.drift(pts, o)               a snow line: paper left white above, the lip shaded and stumped under it, a few lifts
//   R.cord(a, b, o)               a twisted cord hanging from a to b (o.sag): two edges + twist ticks
//   R.ribbon(pts, o)              a ribbon band along a path (o.w), hatched in o.ch, folds crossed darker
//   R.bow(c, s, o)                a simple bow: two loops, knot, two tails
//   R.cap(c, w, o)                bauble cap (fluted) + wire hook; o.angle tilts it, o.hook:false drops the hook
//   R.heart(c, s, o), R.leaf(base, tip, o), R.clover(c, s, o)
// Common options: o.progress 0..1 (each piece draws on in an artist's order: outline → tone → shadow → stump →
// eraser lift → accent), o.seed (changes the hand), o.ch 'g' graphite | 'c' the kit's coloured pencil (cfg.accent),
// o.grade, o.p (pressure scale). Pieces are pressure marks like everything else: they boil on twos with the drawing.
(function(){
const cl=x=>x<0?0:x>1?1:x,mix=(a,b,k)=>a+(b-a)*k,TAU=Math.PI*2;
const st=(p,a,b)=>cl((p-a)/(b-a));
const rot=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a)];
const nrm=v=>{const d=Math.hypot(v[0],v[1])||1;return[v[0]/d,v[1]/d]};
const centroid=P=>{let x=0,y=0;P.forEach(p=>{x+=p[0];y+=p[1]});return[x/P.length,y/P.length]};
const radius=(P,c)=>Math.max(...P.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])));
const plen=P=>{let L=0;for(let i=1;i<P.length;i++)L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return L};
const at=(P,u)=>{const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const s=cl(u)*S[S.length-1];
  let i=1;while(i<P.length-1&&S[i]<s)i++;const f=(s-S[i-1])/((S[i]-S[i-1])||1),a=P[i-1],b=P[i];return{p:[mix(a[0],b[0],f),mix(a[1],b[1],f)],d:nrm([b[0]-a[0],b[1]-a[1]])}};
const smooth=(P,n)=>{const out=[];for(let k=0;k<=n;k++)out.push(at(P,k/n).p);return out};

// Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In pencil the
// marks are the lines: hatching is laid at least .75 mark apart (fewer lines across the same form; the tone comes from
// pressure, so it stays), and no line (outline, hatch, accent) is thinner than .3 mark, i.e. a soft grade pressed
// firmly rather than a fine 2H. Eraser lifts are at least .6 mark wide. Set K.props.bold (default 1; 0 = the old
// fine drawing, only for a piece that fills the frame).
function make(K0){
  const BO={bold:1},MK=(S=0)=>BO.bold*Math.max(6,S/16),K=Object.create(K0),gw=o=>(K0.grades[o.grade||'HB']||K0.grades.HB).w;
  const thick=o=>Object.assign({},o,{w:Math.max(o.w??gw(o),.3*MK())});
  // fewer hatch lines, each wider and pressed harder in proportion (k = how many old lines one new line stands for),
  // so the piece keeps its value: a blunt soft lead, not a paler drawing
  const gp=o=>(K0.grades[o.grade||'HB']||K0.grades.HB).p;
  const hsp=(o,d)=>{const sp=o.spacing??d,o2=Object.assign({},o);let k=1;
    if(o.from&&o.to){const n=o.n??30,ext=Math.hypot(o.from[1][0]-o.from[0][0],o.from[1][1]-o.from[0][1]);o2.n=Math.max(2,Math.min(n,Math.round(ext/(.75*MK()))));k=n/o2.n}
    else{o2.spacing=Math.max(sp,.75*MK());k=o2.spacing/sp}
    o2.w=Math.max((o.w??gw(o))*Math.min(2.6,.75*k),.3*MK());o2.p=Math.min(1.25,(o.p??gp(o))*Math.min(1.6,1+.2*(k-1)));return o2};
  const firm=o=>{const o2=thick(o);o2.p=Math.min(1.25,(o.p??gp(o))*(1+.15*BO.bold));return o2};
  K.stroke=(P,o={})=>K0.stroke(P,firm(o));K.line=(a,b,o={})=>K0.line(a,b,firm(o));K.outline=(P,o={})=>K0.outline(P,firm(o));
  K.circle=(c,r,o={})=>K0.circle(c,r,thick(o));K.hatch=(s,o={})=>K0.hatch(s,hsp(o,4));K.hatchRings=(s,o={})=>K0.hatchRings(s,hsp(o,4));
  K.erase=(P,o={})=>K0.erase(P,Object.assign({},o,{w:Math.max(o.w??10,.6*MK())}));
  const H=K.hash,light=nrm(K.cfg.light||[-.6,-.8]);
  const shadowTone=(c,r,bias=0)=>(x,y)=>cl(((x-c[0])*-light[0]+(y-c[1])*-light[1])/r*1.1+.15+bias);
  const ringObj=P=>({rings:[P],path:K.path(P)});
  // an outline drawn as overlapping freehand arcs (for curved edges) — runs overlap and overshoot a little
  const arcs=(P,o)=>{const n=P.length,runs=o.runs??Math.max(2,Math.round(plen(P.concat([P[0]]))/70)),grow=o.grow??1,id=o.id??1;
    for(let r=0;r<runs;r++){const gi=cl(grow*runs-r);if(gi<=0)break;const a=Math.floor(r*n/runs)-2,b=Math.floor((r+1)*n/runs)+2+Math.round(H(id+r)*2),Q=[];
      for(let i=a;i<=b;i++)Q.push(P[((i%n)+n)%n]);K.stroke(Q,{grade:o.grade||'2B',p:o.p,ch:o.ch,grow:gi,id:id*31+r,taper:[4,8],w:o.w})}};
  // the shared "solid" treatment for any closed shape: outline, tone along o.angle, shadow-side cross layer,
  // stump, eraser lift on the lit side, a last soft accent on the shadow edge
  const solid=(P,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*97,ch=o.ch||'g',c=o.center||centroid(P),R=radius(P,c),ps=o.p??1;
    const tone=shadowTone(c,R);
    if(o.corners)K.outline(P,{grade:o.grade||'2B',p:.78*ps,ch,grow:st(pr,0,.4),id,restate:.45});else arcs(P,{grade:o.grade||'2B',p:.78*ps,ch,grow:st(pr,0,.4),id});
    K.hatchRings(ringObj(P),{angle:o.angle??-.85,spacing:o.spacing??2.1,grade:'2B',ch,p:(o.toneP??.62)*ps,grow:st(pr,.25,.65),id:id+1,ragged:2.5,tone:o.flat?undefined:(x,y)=>.55+.45*tone(x,y)});
    K.hatchRings(ringObj(P),{angle:(o.angle??-.85)+1.25,spacing:2.4,grade:ch==='c'?'2B':'HB',ch:o.shadeCh||ch,p:.62*ps,grow:st(pr,.45,.8),id:id+2,ragged:3,tone:(x,y)=>tone(x,y)*1.2-.35});
    if(o.stump!==false)K.smudge(P,{p:(o.stumpP??.12)*st(pr,.6,.85),blur:2.5,smear:[2,2],id:id+3});
    if(o.lift!==false){const a=[c[0]+light[0]*R*.45,c[1]+light[1]*R*.45];const t=rot(light,Math.PI/2);
      K.erase([[a[0]-t[0]*R*.22,a[1]-t[1]*R*.22],[a[0]+t[0]*R*.22,a[1]+t[1]*R*.22]],{w:Math.max(2,R*.12),strength:.75,grow:st(pr,.78,.95),soft:.5})}
    if(o.accent!==false){const sp=P.filter(p=>tone(p[0],p[1])>.75);if(sp.length>3){const k=P.findIndex(p=>tone(p[0],p[1])>.75),Q=[];
      for(let i=0;i<P.length;i++){const q=P[(k+i)%P.length];if(tone(q[0],q[1])>.7)Q.push(q);else if(Q.length)break}
      if(Q.length>2)K.stroke(Q,{grade:'6B',p:.55*ps,ch,grow:st(pr,.85,1),id:id+4,taper:[6,10]})}}};
  const R={solid,arcs};Object.defineProperty(R,'bold',{get:()=>BO.bold,set:v=>{BO.bold=v},enumerable:true});R.mark=MK;

  // ---------- holly ----------
  R.hollyShape=(b,tp,o={})=>{const ax=[tp[0]-b[0],tp[1]-b[1]],L=Math.hypot(ax[0],ax[1]),u=[ax[0]/L,ax[1]/L],nv=[-u[1],u[0]],W=(o.width??.42)*L/2,n=o.spikes??3,sd=o.seed??1;
    const pt=(s,w)=>[b[0]+u[0]*s+nv[0]*w,b[1]+u[1]*s+nv[1]*w];const prof=s=>Math.pow(Math.sin(Math.PI*cl(s)),.75);
    const side=sg=>{const Q=[];const s0=.1,s1=.9;for(let i=0;i<=n;i++){const sa=mix(s0,s1,i/n);
        // spike: points outward and forward
        if(i>0&&i<=n){}
        const ws=W*prof(sa)*(o.spike??1.2)+(H(sd*7+i*3+sg)-.5)*W*.12;Q.push(pt(L*(sa+.04),sg*ws));
        if(i<n){const sb=mix(s0,s1,(i+1)/n);for(const f of[.3,.5,.72]){const sm=mix(sa,sb,f),dip=W*prof(sm)*((o.dip??.55)+.2*Math.abs(f-.5)*2);Q.push(pt(L*sm,sg*dip))}}}
      return Q};
    const A=side(1),B=side(-1).reverse();
    return[pt(0,0),pt(L*.04,W*.18),...A,pt(L*.97,W*.12),pt(L*1.06,0),pt(L*.97,-W*.12),...B,pt(L*.04,-W*.18)]};
  R.hollyLeaf=(b,tp,o={})=>{const pr=o.progress??1;if(pr<=0)return;const sd=o.seed??1,id=o.id??sd*131,ch=o.ch||'g',ps=o.p??1;
    const P=R.hollyShape(b,tp,o),ax=nrm([tp[0]-b[0],tp[1]-b[1]]),L=Math.hypot(tp[0]-b[0],tp[1]-b[1]),c=[mix(b[0],tp[0],.5),mix(b[1],tp[1],.5)],nv=[-ax[1],ax[0]];
    // light half / shadow half across the midrib (holly is folded along it: one half catches the light)
    const lit=(nv[0]*light[0]+nv[1]*light[1])>0?1:-1;
    const half=(x,y)=>((x-c[0])*nv[0]+(y-c[1])*nv[1])*lit<0;   // true on the shadow half
    K.outline(P,{grade:o.grade||'2B',p:.82*ps,ch,grow:st(pr,0,.38),id,restate:.35,jitter:.4});
    const aa=Math.atan2(ax[1],ax[0]);
    K.hatchRings(ringObj(P),{angle:aa+.75*lit,spacing:2,grade:'2B',ch,p:.66*ps,grow:st(pr,.25,.6),id:id+1,ragged:2});
    K.hatchRings(ringObj(P),{angle:aa-.75*lit,spacing:1.9,grade:'2B',ch,p:.72*ps,grow:st(pr,.42,.75),id:id+2,ragged:2,tone:(x,y)=>half(x,y)?1:.2});
    K.hatchRings(ringObj(P),{angle:aa+.1,spacing:2.4,grade:'6B',ch,p:.45*ps,grow:st(pr,.55,.8),id:id+3,ragged:3,tone:(x,y)=>half(x,y)?.9:0});
    K.smudge(P,{p:.14*st(pr,.6,.8),blur:2,smear:[1.5,1.5],id:id+4});
    // midrib lifted with the eraser, a sheen lifted on the lit half
    const mr=[];for(let i=0;i<=8;i++){const s=i/8;mr.push([b[0]+ax[0]*L*s*.95+nv[0]*Math.sin(s*Math.PI)*L*.02,b[1]+ax[1]*L*s*.95+nv[1]*Math.sin(s*Math.PI)*L*.02])}
    K.erase(mr,{w:Math.max(1.6,L*.028),strength:.92,grow:st(pr,.72,.88),soft:.35,hard:true});
    const sh=[[c[0]-ax[0]*L*.22-nv[0]*lit*L*.1,c[1]-ax[1]*L*.22-nv[1]*lit*L*.1],[c[0]+ax[0]*L*.2-nv[0]*lit*L*.11,c[1]+ax[1]*L*.2-nv[1]*lit*L*.11]];
    K.erase(sh,{w:L*.07,strength:.55,grow:st(pr,.8,.93),soft:1.2});
    // spike tips restated with a soft pencil: each tip gets a short flick (what makes it read as holly at a glance)
    if(pr>.85)P.forEach((q,i)=>{const d=Math.hypot(q[0]-c[0],q[1]-c[1]),prv=P[(i-1+P.length)%P.length],nx=P[(i+1)%P.length];
      const out=Math.hypot(q[0]-c[0],q[1]-c[1])-(Math.hypot(prv[0]-c[0],prv[1]-c[1])+Math.hypot(nx[0]-c[0],nx[1]-c[1]))/2;
      if(out>L*.035)K.stroke([[mix(prv[0],q[0],.45),mix(prv[1],q[1],.45)],q,[q[0]+(q[0]-c[0])/d*2.5,q[1]+(q[1]-c[1])/d*2.5]],{grade:'6B',p:.7*ps,ch,grow:st(pr,.85,1),id:id+50+i,taper:[3,2]})});
    return P};
  R.berry=(b,o={})=>{const pr=o.progress??1;if(pr<=0)return;const[x,y,r]=b,id=o.id??(o.seed??1)*53,ch=o.ch||'c',ps=o.p??1;
    const ring=[];for(let i=0;i<36;i++)ring.push([x+Math.cos(i/36*TAU)*r,y+Math.sin(i/36*TAU)*r]);
    const tone=shadowTone([x,y],r);
    K.circle([x,y],r,{ch,grade:'2B',p:.95*ps,w:1.5,grow:st(pr,0,.35),id,start:-2+H(id)*2});
    K.hatch(ring,{angle:-.85,spacing:1.25,grade:'2B',ch,p:.95*ps,grow:st(pr,.2,.6),id:id+1,ragged:1.5,tone:(x,y)=>.6+.4*tone(x,y)});
    K.hatch(ring,{angle:.6,spacing:1.6,grade:'2B',ch,p:.8*ps,grow:st(pr,.4,.75),id:id+2,ragged:2,tone:(x,y)=>tone(x,y)*1.3-.1});
    // graphite shadow crescent (the berry is round) and the blossom-end dot
    K.hatch(ring,{angle:-2,spacing:1.7,grade:'HB',p:.6*ps,grow:st(pr,.55,.85),id:id+3,ragged:2,tone:(x,y)=>tone(x,y)*1.6-.75});
    const be=[x-light[0]*r*.38,y-light[1]*r*.38];K.circle(be,Math.max(.9,r*.12),{grade:'6B',p:.9*ps,w:1.2,grow:st(pr,.8,.95),id:id+4});
    // a crisp eraser glint (round wax highlight)
    const gl=[x+light[0]*r*.45,y+light[1]*r*.45],t=rot(light,Math.PI/2);
    K.erase([[gl[0]-t[0]*r*.18,gl[1]-t[1]*r*.18],[gl[0]+t[0]*r*.18,gl[1]+t[1]*r*.18]],{w:Math.max(1.8,r*.28),strength:.95,grow:st(pr,.85,1),soft:.3,hard:true})};
  R.berries=(list,o={})=>{const pr=o.progress??1,n=list.length;list.forEach((b,i)=>R.berry(b,Object.assign({},o,{id:(o.id??(o.seed??1)*71)+i*17,progress:cl(pr*(1+n*.35)-i*.35)})))};
  R.holly=(node,o={})=>{const pr=o.progress??1,sd=o.seed??1;const leaves=o.leaves||[[-2.2,90],[-.9,90],[-1.55,70]],n=leaves.length;
    leaves.forEach(([a,L,w],i)=>{const gp=o.gap??.06,b=[node[0]+Math.cos(a)*L*gp,node[1]+Math.sin(a)*L*gp],tp=[node[0]+Math.cos(a)*L,node[1]+Math.sin(a)*L];
      R.hollyLeaf(b,tp,Object.assign({},o,{width:w??o.width,seed:sd*7+i,id:(o.id??sd*400)+i*40,progress:cl(pr*1.6-i*.18)}))});
    if(o.berries!==false){const bs=o.berries||[[0,0,9],[11,-5,8.5],[3,-14,8]],bp=cl(pr*1.8-.6);
      // the berries sit in front: the graphite under them is lifted first so the red stays clean
      if(bp>0)bs.forEach(([dx,dy,r])=>K.erase([[node[0]+dx-r*.3,node[1]+dy],[node[0]+dx+r*.3,node[1]+dy]],{w:r*2.1,strength:.97,soft:.4,hard:true,grow:1}));
      R.berries(bs.map(([dx,dy,r])=>[node[0]+dx,node[1]+dy,r]),Object.assign({},o,{id:(o.id??sd*400)+300,progress:cl(pr*1.8-.6)}))}};

  // ---------- fir ----------
  R.fir=(pts,o={})=>{const pr=o.progress??1;if(pr<=0)return;const sd=o.seed??1,id=o.id??sd*211,ch=o.ch||'g',ps=o.p??1,P=smooth(pts,40),L=plen(P),nl=o.needle??Math.max(7,L*.16);
    K.stroke(P,{grade:'2B',p:.8*ps,ch,grow:st(pr,0,.35),id,taper:[3,10],w:o.stemW??2.2});
    const step=o.step??2.6,N=Math.floor(L/step);
    for(let k=1;k<N;k++){const u=k/N,{p,d}=at(P,u);const gi=st(pr,.1+u*.5,.3+u*.55);if(gi<=0)continue;
      const env=Math.pow(Math.sin(Math.PI*Math.min(1,u*.9+.1)),.5)*(1-u*.35);
      for(const sg of[-1,1]){const hh=H(id+k*3+sg);if(hh<.12)continue;const a=sg*(.95+(H(id*2+k+sg)-.5)*.5),v=rot(d,a),len=nl*env*(.75+.5*H(id*5+k*7+sg));
        const sh=(sg*(d[1]*light[0]-d[0]*light[1]))>0;   // the needles on the shadow side are darker
        const e=[p[0]+v[0]*len,p[1]+v[1]*len],m=[mix(p[0],e[0],.5)+d[0]*len*.08,mix(p[1],e[1],.5)+d[1]*len*.08];
        K.stroke([p,m,e],{grade:sh?'2B':'HB',p:(sh?.8:.6)*ps,ch,grow:gi,id:id*7+k*13+sg,taper:[2,5],w:sh?1.5:1.2})}}
    if(o.shoots!==false&&L>60){const sh=o.shoots||[[.3,.62,.45],[.52,-.6,.4],[.7,.55,.3]];
      sh.forEach(([u,a,f],i)=>{const{p,d}=at(P,u),v=rot(d,a),Ls=L*f,q=[[p[0],p[1]],[p[0]+v[0]*Ls*.5+d[0]*Ls*.1,p[1]+v[1]*Ls*.5+d[1]*Ls*.1],[p[0]+v[0]*Ls+d[0]*Ls*.25,p[1]+v[1]*Ls+d[1]*Ls*.25]];
        R.fir(q,Object.assign({},o,{shoots:false,id:id+500+i*97,needle:nl*.85,progress:st(pr,.2+u*.4,1),stemW:1.6}))})}
    if(o.stump!==false&&pr>.7){const Q=P.filter((_,i)=>i%2===0);const band=[...Q.map(q=>[q[0]-light[0]*2,q[1]-light[1]*2])];K.stroke(band,{grade:'HB',ch:'s',p:.25*st(pr,.7,1),w:nl*.8,id:id+9,taper:[10,20]})}};
  R.firTree=(base,h,o={})=>{const pr=o.progress??1;if(pr<=0)return;const sd=o.seed??1,id=o.id??sd*307,ch=o.ch||'g',ps=o.p??1,W=h*(o.ratio??.36),tiers=o.tiers??5;
    const top=[base[0],base[1]-h],tb=base[1]-h*.12;
    K.stroke([[base[0],base[1]],[base[0],tb]],{grade:'2B',p:.7*ps,ch,grow:st(pr,0,.15),id,w:h*.05,taper:[1,1]});
    K.hatch([[base[0]-h*.04,base[1]],[base[0]+h*.04,base[1]],[base[0]+h*.04,tb],[base[0]-h*.04,tb]],{angle:1.3,spacing:1.6,grade:'2B',ch,p:.7*ps,grow:st(pr,.05,.2),id:id+1});
    K.construct(top,[base[0],tb],{p:.25,grow:st(pr,0,.15),id:id+2,over:[8,4],ch:o.constructCh});
    for(let i=0;i<tiers;i++){const f0=i/tiers,f1=(i+1)/tiers,y0=top[1]+(tb-top[1])*f0*.9,y1=top[1]+(tb-top[1])*f1,w=W*(.2+.8*f1)*(1+(H(id+i)-.5)*.1);
      const gi=st(pr,.1+i*.1,.45+i*.1);if(gi<=0)continue;
      for(const sg of[-1,1]){const pts=[[base[0],y0+(y1-y0)*.15],[base[0]+sg*w*.5,y0+(y1-y0)*.62],[base[0]+sg*w,y1+h*.015]];
        R.fir(pts,{seed:sd*13+i*2+sg,id:id+30+i*60+(sg+1)*20,ch,p:ps*(sg*light[0]>0?.75:1),progress:gi,shoots:false,stump:false,needle:h*.06*(1+f1*.6),step:2.4,stemW:1.3})}}
    // shadow side of the whole tree: a hatch layer and stump inside the cone
    const cone=[top,[base[0]+W*1.02,tb+h*.02],[base[0]-W*1.02,tb+h*.02]];
    K.hatch(cone,{angle:-1.2,spacing:2.3,grade:'HB',ch,p:.5*ps,grow:st(pr,.6,.9),id:id+5,ragged:3,tone:(x,y)=>cl(((x-base[0])*-light[0])/W*1.4+.1)});
    K.smudge(cone,{p:.08*st(pr,.75,1),blur:4,smear:[3,1],id:id+6})};

  // ---------- star ----------
  R.starShape=(c,r,o={})=>{const n=o.points??5,ri=r*(o.inner??(n===5?.42:n===8?.5:.45)),a0=o.angle??-Math.PI/2,P=[];
    for(let i=0;i<n*2;i++){const a=a0+i*Math.PI/n,rr=i%2?ri:r;P.push([c[0]+Math.cos(a)*rr,c[1]+Math.sin(a)*rr])}return P};
  R.star=(c,r,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*61,ch=o.ch||'g',ps=o.p??1;
    if(o.rayed){const n=o.rays??16;K.circle(c,r*.13,{ch,grade:'2B',p:.9*ps,grow:st(pr,0,.2),id});
      for(let i=0;i<n;i++){const a=(o.angle??-Math.PI/2)+i*TAU/n,lg=i%4===0?1:i%2===0?.62:.38,L=r*lg*(.9+.2*H(id+i)),gi=st(pr,.1+.4*H(id*3+i),.5+.4*H(id*3+i));
        K.stroke([[c[0]+Math.cos(a)*r*.2,c[1]+Math.sin(a)*r*.2],[c[0]+Math.cos(a)*L,c[1]+Math.sin(a)*L]],{grade:i%4===0?'2B':'HB',ch,p:(i%4===0?.85:.6)*ps,grow:gi,id:id+10+i,taper:[2,14]})}
      K.erase([[c[0]-r*.05,c[1]-r*.05],[c[0]+r*.03,c[1]-r*.03]],{w:r*.08,strength:.8,grow:st(pr,.9,1),soft:.3});return}
    const P=R.starShape(c,r,o),n=P.length/2;
    if(o.construct!==false)K.circle(c,r,{grade:'2H',ch:o.constructCh||ch,p:.22,grow:st(pr,0,.25),id:id+1,w:1});
    K.outline(P,{grade:o.grade||'2B',p:.82*ps,ch,grow:st(pr,.05,.45),id,restate:.4,jitter:.35});
    // facets: each point is two triangles (centre, tip, inner corner); light one side, dark the other: a carved, folded star
    for(let i=0;i<n;i++){const tip=P[i*2],a=P[(i*2-1+P.length)%P.length],b=P[i*2+1];
      for(const[q,dark]of[[a,true],[b,false]]){const tri=[c,tip,q],fc=centroid(tri),face=((fc[0]-c[0])*-light[0]+(fc[1]-c[1])*-light[1])/r;
        const dk=dark?.55+face*.6:.12+face*.5;
        K.hatch(tri,{angle:Math.atan2(tip[1]-c[1],tip[0]-c[0])+(dark?.35:-.35),spacing:dark?1.8:2.6,grade:'2B',ch,p:cl(dk)*.9*ps+.1,grow:st(pr,.35+i*.04,.7+i*.04),id:id+20+i*2+(dark?1:0),ragged:2})}
      K.line(c,tip,{grade:'HB',ch,p:.45*ps,grow:st(pr,.6,.85),id:id+60+i,over:[0,1]})}
    K.smudge(P,{p:.08*st(pr,.7,.9),blur:2,smear:[1,1],id:id+5});
    K.erase([[c[0]+light[0]*r*.35,c[1]+light[1]*r*.35],[c[0]+light[0]*r*.1,c[1]+light[1]*r*.1]],{w:r*.07,strength:.7,grow:st(pr,.85,1),soft:.4})};

  // ---------- snow ----------
  R.snow=(box,o={})=>{const pr=o.progress??1;if(pr<=0)return;const[x0,y0,x1,y1]=box,n=o.n??40,sd=o.seed??1,t=o.t??0,sp=o.speed??18;
    for(let i=0;i<n;i++){const h1=H(sd*17+i),h2=H(sd*29+i),h3=H(sd*41+i);if(h3>pr*1.3)continue;const r=(o.size??3.2)*(.6+.8*h3);
      let y=y0+((h2*(y1-y0)+t*sp*(.6+.6*h3))%(y1-y0)),x=x0+h1*(x1-x0)+Math.sin(t*1.3+i)*3*h3;
      if(o.mode==='lift'){K.erase([[x-r*.3,y-r*.1],[x+r*.3,y+r*.1]],{w:r*1.4,strength:.9,soft:.4,hard:true,grow:1})}
      else{const id=(o.id??sd*89)+i*5,a0=H(id)*1.05;for(let k=0;k<3;k++){const a=a0+k*Math.PI/3,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
          K.stroke([[x-dx,y-dy],[x+dx,y+dy]],{grade:o.grade||'HB',ch:o.ch,p:(o.p??.6),w:1,grow:1,id:id+k,taper:[1,1]})}
        if(r>3)for(let k=0;k<6;k++){const a=a0+k*Math.PI/3,m=[x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6];for(const s of[-1,1]){const b=a+s*.8;K.stroke([m,[m[0]+Math.cos(b)*r*.3,m[1]+Math.sin(b)*r*.3]],{grade:'2H',ch:o.ch,p:.5,w:.8,id:id+30+k*2+s,taper:[1,1]})}}}}};
  R.drift=(pts,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*73,ch=o.ch||'g',ps=o.p??1,P=smooth(pts,60),dep=o.depth??16;
    K.stroke(P,{grade:'HB',ch,p:.6*ps,grow:st(pr,0,.4),id,taper:[10,18]});
    const lower=P.map(p=>[p[0],p[1]+dep]).reverse(),band=[...P,...lower];
    K.hatchRings(ringObj(band),{angle:-.3,spacing:2,grade:'HB',ch,p:.55*ps,grow:st(pr,.3,.75),id:id+1,ragged:3,tone:(x,y)=>{let best=1e9;for(const q of P)if(Math.abs(q[0]-x)<4)best=Math.min(best,y-q[1]);return cl(1-best/dep)}});
    K.smudge(band,{p:.16*st(pr,.6,.9),blur:3,smear:[0,4],id:id+2,from:[0,P[0][1]],to:[0,P[0][1]+dep],fade:0});
    // sparkle: a few small eraser dabs along the lip
    for(let i=0;i<6;i++){const q=at(P,.1+i*.15).p;K.erase([[q[0]-1,q[1]+2],[q[0]+1,q[1]+2.3]],{w:2,strength:.8,soft:.3,hard:true,grow:st(pr,.85+i*.02,.95+i*.01)})}};

  // ---------- cord, ribbon, bow ----------
  R.cord=(a,b,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*43,ch=o.ch||'g',ps=o.p??1,w=o.w??3,sag=o.sag??.15;
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=[mix(a[0],b[0],.5),mix(a[1],b[1],.5)+L*sag],P=[];for(let i=0;i<=30;i++){const u=i/30;P.push([(1-u)*(1-u)*a[0]+2*u*(1-u)*m[0]+u*u*b[0],(1-u)*(1-u)*a[1]+2*u*(1-u)*m[1]+u*u*b[1]])}
    const off=s=>P.map((p,i)=>{const{d}=at(P,i/30);return[p[0]-d[1]*s,p[1]+d[0]*s]});const g=st(pr,0,.6);
    K.stroke(off(w/2),{grade:'2B',ch,p:.7*ps,grow:g,id,taper:[2,2],w:1.2});K.stroke(off(-w/2),{grade:'2B',ch,p:.8*ps,grow:g,id:id+1,taper:[2,2],w:1.2});
    const len=plen(P),n=Math.floor(len/(w*.9));for(let i=1;i<n;i++){const u=i/n,gi=st(pr,.2+u*.5,.3+u*.6);if(gi<=0)continue;const{p,d}=at(P,u),nv=[-d[1],d[0]];
      K.stroke([[p[0]-nv[0]*w*.5-d[0]*w*.35,p[1]-nv[1]*w*.5-d[1]*w*.35],[p[0]+nv[0]*w*.5+d[0]*w*.35,p[1]+nv[1]*w*.5+d[1]*w*.35]],{grade:'2B',ch,p:.75*ps,grow:gi,id:id+10+i,taper:[1,1],w:1.1})}
    return P};
  R.ribbon=(pts,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*37,ch=o.ch||'c',ps=o.p??1,w=o.w??14,P=smooth(pts,40);
    const side=s=>P.map((p,i)=>{const{d}=at(P,i/40);return[p[0]-d[1]*s,p[1]+d[0]*s]});const A=side(w/2),B=side(-w/2);
    K.stroke(A,{grade:'2B',ch,p:.85*ps,grow:st(pr,0,.4),id,taper:[3,3]});K.stroke(B,{grade:'2B',ch,p:.85*ps,grow:st(pr,.05,.45),id:id+1,taper:[3,3]});
    const band=[...A,...B.slice().reverse()],d0=at(P,.5).d;
    K.hatchRings(ringObj(band),{angle:Math.atan2(d0[1],d0[0])+.15,spacing:1.5,grade:'2B',ch,p:.85*ps,grow:st(pr,.3,.7),id:id+2,ragged:2});
    // where the band turns, the fold is crossed darker (graphite) and the outer lip lifted
    (o.folds||[]).forEach((u,i)=>{const{p,d}=at(P,u),nv=[-d[1],d[0]],q=[[p[0]-nv[0]*w*.6-d[0]*4,p[1]-nv[1]*w*.6-d[1]*4],[p[0]+nv[0]*w*.6-d[0]*4,p[1]+nv[1]*w*.6-d[1]*4],[p[0]+nv[0]*w*.6+d[0]*4,p[1]+nv[1]*w*.6+d[1]*4],[p[0]-nv[0]*w*.6+d[0]*4,p[1]-nv[1]*w*.6+d[1]*4]];
      K.hatch(q,{angle:Math.atan2(nv[1],nv[0])+.3,spacing:1.4,grade:'2B',p:.6*ps,grow:st(pr,.6,.85),id:id+20+i})});
    K.erase(A.slice(4,-4),{w:w*.18,strength:.5,grow:st(pr,.8,1),soft:.6})};
  R.bow=(c,s,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*29,ch=o.ch||'c',ps=o.p??1,P=[];
    const loop=sg=>{const Q=[];for(let i=0;i<=24;i++){const a=i/24*TAU,r=Math.sin(a/2);Q.push([c[0]+sg*(Math.sin(a/2)*s*.95+Math.sin(a)*s*.08),c[1]+Math.sin(a)*s*.42*r])}return Q};
    const tail=sg=>[[c[0]+sg*s*.06,c[1]+s*.05],[c[0]+sg*s*.38,c[1]+s*.75],[c[0]+sg*s*.2,c[1]+s*.82],[c[0]+sg*s*.3,c[1]+s*1.0],[c[0]+sg*s*.1,c[1]+s*.75],[c[0]-sg*s*.04,c[1]+s*.1]];
    [-1,1].forEach((sg,i)=>solid(loop(sg),{ch,progress:cl(pr*1.4-i*.2),id:id+i*20,angle:sg*.5+1.57,p:ps,accent:false}));
    [-1,1].forEach((sg,i)=>solid(tail(sg),{ch,progress:cl(pr*1.4-.3-i*.1),id:id+60+i*20,angle:sg*-.4+1.57,p:ps,corners:true,lift:false,accent:false}));
    const kn=[];for(let i=0;i<20;i++){const a=i/20*TAU;kn.push([c[0]+Math.cos(a)*s*.16,c[1]+Math.sin(a)*s*.2])}
    solid(kn,{ch,progress:cl(pr*1.4-.4),id:id+120,p:ps*1.1,lift:false,accent:false})};

  // ---------- bauble cap + hook ----------
  R.cap=(c,w,o={})=>{const pr=o.progress??1;if(pr<=0)return;const id=o.id??(o.seed??1)*19,ch=o.ch||'g',ps=o.p??1,a=o.angle??0,h=w*.55;
    const T=p=>{const q=rot(p,a);return[c[0]+q[0],c[1]+q[1]]};
    const box=[[-w/2,0],[w/2,0],[w*.46,-h],[-w*.46,-h]].map(T);
    K.outline(box,{grade:'2B',ch,p:.85*ps,grow:st(pr,0,.35),id,restate:.4});
    const nf=Math.max(4,Math.round(w/4));for(let i=1;i<nf;i++){const x=-w/2+w*i/nf;K.line(T([x,-1]),T([x*.92,-h+1]),{grade:i/nf>.6?'2B':'HB',ch,p:(.5+.3*(i/nf))*ps,grow:st(pr,.25+i*.03,.5+i*.03),id:id+10+i,over:[0,0]})}
    K.hatch(box,{angle:a+1.3,spacing:1.6,grade:'2B',ch,p:.6*ps,grow:st(pr,.45,.75),id:id+2,tone:(x,y)=>cl(((x-c[0])*-light[0]+(y-c[1])*-light[1])/w*2+.3)});
    K.erase([T([-w*.3,-h*.3]),T([-w*.3,-h*.75])],{w:2,strength:.8,grow:st(pr,.75,.9),soft:.3});
    if(o.hook!==false){const hc=T([0,-h-w*.22]);K.circle(hc,w*.2,{grade:'2B',ch,p:.8*ps,w:1.2,grow:st(pr,.55,.9),id:id+3,start:a+Math.PI/2+.4,sweep:TAU-.5});
      K.stroke([T([0,-h]),T([0,-h-w*.06])],{grade:'2B',ch,p:.8*ps,grow:st(pr,.5,.6),id:id+4,taper:[1,1]})}
    return T([0,-h-w*.42])};   // where a cord attaches

  // ---------- other occasions ----------
  R.heartShape=(c,s)=>{const P=[];for(let i=0;i<48;i++){const t=i/48*TAU,x=16*Math.pow(Math.sin(t),3),y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));P.push([c[0]+x*s/17,c[1]+y*s/17])}return P};
  R.heart=(c,s,o={})=>solid(R.heartShape(c,s),Object.assign({angle:-.9},o));
  R.leafShape=(b,tp,w=.38)=>{const ax=[tp[0]-b[0],tp[1]-b[1]],L=Math.hypot(...ax),u=[ax[0]/L,ax[1]/L],nv=[-u[1],u[0]],P=[];
    for(let i=0;i<=40;i++){const s=i/20<=1?i/20:2-i/20,sg=i<=20?1:-1,wd=Math.pow(Math.sin(Math.PI*s),.9)*(1-s*.25)*L*w/2;P.push([b[0]+u[0]*L*s+nv[0]*wd*sg,b[1]+u[1]*L*s+nv[1]*wd*sg])}P.pop();return P};
  R.leaf=(b,tp,o={})=>{const pr=o.progress??1,id=o.id??(o.seed??1)*23,ch=o.ch||'g',P=R.leafShape(b,tp,o.width??.38),aa=Math.atan2(tp[1]-b[1],tp[0]-b[0]);
    solid(P,Object.assign({angle:aa+.8,lift:false},o,{id}));const L=Math.hypot(tp[0]-b[0],tp[1]-b[1]),u=[(tp[0]-b[0])/L,(tp[1]-b[1])/L];
    K.erase([b,[b[0]+u[0]*L*.92,b[1]+u[1]*L*.92]],{w:Math.max(1.4,L*.025),strength:.85,grow:st(pr,.75,.9),soft:.3,hard:true});
    for(let i=1;i<6;i++){const s=i/6.5,p=[b[0]+u[0]*L*s,b[1]+u[1]*L*s];for(const sg of[-1,1]){const v=rot(u,sg*.75);
      K.erase([p,[p[0]+v[0]*L*.16*(1-s*.5),p[1]+v[1]*L*.16*(1-s*.5)]],{w:1.2,strength:.7,grow:st(pr,.8+i*.02,.9+i*.02),soft:.3,hard:true})}}
    K.stroke([[b[0]-u[0]*L*.12,b[1]-u[1]*L*.12],b],{grade:'2B',ch,p:.75,grow:st(pr,0,.2),id:id+90,taper:[2,2]})};
  R.clover=(c,s,o={})=>{const pr=o.progress??1,id=o.id??(o.seed??1)*17;
    K.stroke([[c[0],c[1]],[c[0]+s*.15,c[1]+s*.6],[c[0]+s*.05,c[1]+s*1.1]],{grade:'2B',ch:o.ch,p:.8,grow:st(pr,0,.25),id:id+1,taper:[2,6]});
    for(let i=0;i<3;i++){const a=-Math.PI/2+i*TAU/3,hc=[c[0]+Math.cos(a)*s*.42,c[1]+Math.sin(a)*s*.42],H0=R.heartShape([0,0],s*.5).map(p=>{const q=rot([p[0],p[1]-s*.1],a+Math.PI/2);return[hc[0]+q[0],hc[1]+q[1]]});
      solid(H0,Object.assign({},o,{id:id+20+i*20,progress:cl((pr-.1)*1.5-i*.12),angle:a+1.2}))}};
  return R}

window.PencilProps=make;
if(window.Pencil&&!window.Pencil.__props){const P0=window.Pencil;window.Pencil=function(c,o){const K=P0(c,o);K.props=make(K);return K};window.Pencil.__props=true}
})();
