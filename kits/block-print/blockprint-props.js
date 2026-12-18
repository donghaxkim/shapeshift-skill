// Block print kit: occasion pieces, carved and printed like the logo (never clean vector fills).
// Load after blockprint.js. Every BlockPrint(canvas) instance then has BP.props:
//
//   const P = BP.props;
//   P.fir(pts,{seed,progress,len,width,needle,spine,shoots})   bough along a path (spine, side shoots, needle cuts)
//   P.firTree(cx,baseY,h,{seed,progress,ink,trunk,snow})        whole tree: rough tiers, white chevron cuts, shade cuts
//   P.hollyLeaf(cx,cy,ang,len,{seed,progress,ink,width})        spiny leaf: rough outline, midrib + veins gouged, half shaded
//   P.berries(pts,r,{seed,progress,ink})                        berries: key rim, ink body, gouged highlight crescent
//   P.holly(cx,cy,{seed,progress,size,leaves:[angles],berries}) sprig = leaves + a berry cluster
//   P.star(cx,cy,r,{points:5|8,seed,progress,ink,inner})        faceted star: ridge cut down each ray, shade cuts on one half
//   P.rayStar(cx,cy,r,{rays,seed,progress,ink})                 rayed star: a stabbed centre and gouge-stroke rays
//   P.snow(rect,{count,seed,progress,ink,size})                 falling flakes: paper showing through (cut asterisks + stabs)
//   P.drift(x0,x1,y,{depth,amp,seed,progress,ink,shade})        snow line: ground cleared to paper under a rough crest, shade cuts
//   P.cord(a,b,{sag,w,ink,seed,progress})                       hanging cord: keylined band with diagonal twist cuts (a rope)
//   P.ribbon(pts,{w,ink,seed,progress})                         ribbon band: keyline, two edge cuts, fold shading
//   P.bow(cx,cy,size,{ink,seed,progress})                       bow: two loops, knot, two tails, fold cuts along the loops
//   P.cap(cx,cy,w,{ink,seed,progress}) → {hook:[x,y]}            bauble cap (fluted) + hook loop; hang a shape from it
//   P.heart(cx,cy,size,{ink,seed,progress})                     heart, keylined, edge cuts + tone cuts on the shaded half
//   P.leaf(cx,cy,ang,len,{ink,seed,progress,width})             plain leaf with midrib and veins
//   P.clover(cx,cy,size,{leaves:3|4,ink,seed,progress})         clover: heart leaflets on a stem, each with a centre cut
//   Lunar New Year:
//   P.rope(pts,{w,ink,seed,progress})                           cord along any path (keylined band, twist cuts)
//   P.knot(cx,cy,s,{ink,w,rough,seed,progress}) → {top,bottom}   (rough: cord edge wander, default .4)        Chinese (pan chang) knot: 45° lattice, ear loops, hanging loop
//   P.tassel(cx,cy,len,{w,ink,capInk,swing,seed,progress})      bead, bound neck, skirt of threads (thread cuts, ragged fringe)
//   P.lantern(cx,cy,r,{ink,capInk,tasselInk,swing,tassel,seed,progress}) → {hook}   round palace lantern: ribs, caps, tassel
//   P.blossom(cx,cy,s,{ink,heartInk,rotation,seed,progress})    plum flower: five petals, gold heart, stamen stabs
//   P.plum(pts,{flowers:[[u,size]..],size,width,twigs,ink,woodInk,seed,progress})   plum branch with flowers and buds
//   P.firecrackers(a,b,{size,angle,ink,bandInk,lit,seed,progress})  firecracker string (herringbone); lit burns it up
//   P.coin(cx,cy,r,{ink,holeInk,seed,progress})                 round coin, square hole, raised rims, stamped marks
//   P.doufang(cx,cy,s,{ink,borderInk,charInk,fu,upside,seed,progress})   diamond-set 福 panel (fu:false = empty panel)
//
// progress 0..1 (default 1) draws a piece on the block-print way: first the block is INKED (a roller wipe across the
// piece, ~0..0.5), then the gouge CUTS go in one after another (~0.35..1), each cut pushing in over its own moment.
// Ink names are the kit's separations: 'key', 'a', 'b', 'c', 'paper'. Units: the kit's 500×500 space; the current
// canvas transform applies, so pieces can be moved, rotated and swung with g.translate/rotate.
// Geometry is cached per (piece, params, seed), so animating progress is cheap; only the clip and cut counts change.
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k, ss=x=>{x=cl(x);return x*x*(3-2*x)};
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const vn=(x,s)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return mix(hash(i*1.7+s*13.1),hash((i+1)*1.7+s*13.1),u)};

function makeProps(BP){
  const g=BP.g, ink=BP.ink, CACHE=new Map();
  const geo=(key,fn)=>{key+='|'+P.bold;if(!CACHE.has(key))CACHE.set(key,fn());return CACHE.get(key)};
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): the smallest mark a piece cuts (gouge width, the gap
  // between cuts) is mark(S) = bold × max(500/84, S/16) units for a piece of size S; key rims ≥ .6 mark. bold 1 = default;
  // 0.5 ≈ the old fine cutting (only for a piece filling most of the frame). Fewer, wider, more deliberate cuts.
  const MK=(S=0)=>P.bold*Math.max(6,S/16), RIM=()=>Math.max(1.6,.6*MK());
  const stage=p=>({ink:ss(p/.5),cut:cl((p-.35)/.65)});
  const ringPath=(r)=>{const p=new Path2D();r.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  const area=r=>{let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2};
  // hand-cut outline: resample the ring, wander along the normal (low-frequency), and nick in a few chips
  const rough=(r,seed=1,amp=.8,step=2.2)=>{const P=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/step));
      for(let j=0;j<n;j++)P.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)])}
    const sg=area(r)>0?1:-1;let s=0;return P.map((q,i)=>{const a=P[(i-1+P.length)%P.length],b=P[(i+1)%P.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
      s+=Math.hypot(q[0]-a[0],q[1]-a[1]);const nx=dy/l*sg,ny=-dx/l*sg,chip=hash(Math.floor(s/4)+seed*31)>.94?-amp*1.6:0,o=(vn(s/6,seed)-.5)*2*amp+chip;
      return[q[0]+nx*o,q[1]+ny*o]})};
  // key rim + body, like the kit's rod: a slightly bigger key shape under the ink
  const body=(r,c,rim=1.6)=>{const p=ringPath(r);if(rim>0)rim=Math.max(rim,RIM());if(rim>0){g.save();g.lineJoin='round';g.strokeStyle=ink('key');g.lineWidth=rim*2;g.stroke(p);g.restore()}g.fillStyle=ink(c);g.fill(p)};
  // roller wipe: clip to the part of the plane already inked (axis angle a, across the box centred at c, radius R)
  const wipe=(c,a,R,t,seed,fn)=>{if(t<=0)return;if(t>=1){fn();return}const ca=Math.cos(a),sa=Math.sin(a),s=mix(-R-6,R+6,t),p=new Path2D();
    const at=(u,v)=>[c[0]+ca*u-sa*v,c[1]+sa*u+ca*v];let first=true;
    for(let v=-R-8;v<=R+8;v+=4){const q=at(s+(hash(v*.37+seed)-.5)*4,v);first?p.moveTo(...q):p.lineTo(...q);first=false}
    p.lineTo(...at(-R-30,R+8));p.lineTo(...at(-R-30,-R-8));p.closePath();g.save();g.clip(p);fn();g.restore()};
  // a list of gouge cuts, cut in one after another by amount (each pushes in over its own moment)
  const cuts=(list,amt)=>{const n=list.length;if(amt<=0||!n)return;list.forEach((c,i)=>{const t0=n>1?i/(n-1)*.78:0,pr=cl((amt-t0)/.22);if(pr<=0)return;
      const[x0,y0,x1,y1,w,k,bow]=c;BP.cut(x0,y0,mix(x0,x1,pr),mix(y0,y1,pr),w*(.5+.5*pr),k,bow||0)})};
  const along=(list,amt)=>{const n=list.length;if(amt<=0||!n)return;list.forEach((c,i)=>{const t0=n>1?i/(n-1)*.78:0,pr=cl((amt-t0)/.22);if(pr<=0)return;
      const[pts,w,k]=c,m=Math.max(2,Math.round(pts.length*pr));BP.cutAlong(pts.slice(0,m),w,k,.25)})};
  const bbox=r=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;r.forEach(([x,y])=>{x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)});return{c:[(x0+x1)/2,(y0+y1)/2],R:Math.hypot(x1-x0,y1-y0)/2}};
  const P={rough,body,wipe,cuts,along,ringPath,bold:1};P.mark=MK;
  const resample=(pts,step)=>{const o=[pts[0]];let acc=0;for(let i=1;i<pts.length;i++){acc+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(acc>=step){o.push(pts[i]);acc=0}}if(o[o.length-1]!==pts[pts.length-1])o.push(pts[pts.length-1]);return o};

  // ---------- fir ----------
  // bough along a path: spine in key, side shoots (opts.shoots, default by length), needles as single gouge cuts.
  // progress grows it from the first point outward (shoots follow when the spine passes them).
  P.fir=(pts,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,mk=MK(),len=Math.max(o.len??18,3.6*mk),w=Math.max(o.width??2.2,.4*mk),needle=o.needle||'c',spine=o.spine||'key',nw=.85*mk;
    pts=resample(pts,1.2*mk);const n=pts.length,m=Math.floor(n*p);if(m>=2)BP.bough(pts.slice(0,m),{len,width:w,id:seed,needle,spine,nw});
    const ns=o.shoots??(n>12?3:0);for(let j=0;j<ns;j++){const u=.28+j/(ns)*.6,i=Math.round(u*(n-1));if(i+1>=n)continue;const sd=j%2?1:-1,a=pts[i],b=pts[i+1];
      const ang=Math.atan2(b[1]-a[1],b[0]-a[0])+sd*.55,l=(1-u)*len*2.6+len*.9,S0=[];for(let k=0;k<=24;k++){const v=k/24;S0.push([a[0]+Math.cos(ang)*l*v,a[1]+Math.sin(ang)*l*v+v*v*6])}const S=resample(S0,1.2*mk);
      const q=cl((p-u)/(1-u));const k2=Math.floor(S.length*q);if(k2>=2)BP.bough(S.slice(0,k2),{len:len*.7,width:w*.75,id:seed*10+j,needle,spine,nw})}};
  // whole fir tree: rough tiers (key rim, ink body), white chevron cuts on the lit side, key shade cuts on the other
  P.firTree=(cx,by,h,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,c=o.ink||'c',tiers=o.tiers??3,st=stage(p);
    const G=geo(`tree|${cx}|${by}|${h}|${seed}|${tiers}`,()=>{const T=[],th=h*.86/tiers;for(let i=0;i<tiers;i++){const top=by-h+i*th*.78,bot=top+th*1.25,hw=h*.36*(.55+.45*(i+1)/tiers);
        const R=[[cx,top]];const nb=5;for(let k=0;k<=nb;k++){const u=k/nb;R.push([cx+hw*(1-u*2)*-1,bot-(k%2?th*.12:0)])}  // serrated base
        const ring=[[cx,top],[cx+hw,bot]];for(let k=1;k<nb;k++){const u=k/nb;ring.push([cx+hw*(1-2*u),bot-(k%2?th*.16:0)])}ring.push([cx-hw,bot]);
        const rr=rough(ring,seed*7+i,.7,2);const lit=[],shade=[],m=MK(h);const rows=Math.max(2,Math.round(th*1.1/(2.3*m)));
        for(let j=1;j<rows;j++){const v=j/rows,y=top+th*1.25*v,half=hw*v*.92;
          lit.push([cx-1,y-1,cx-half*.85,y+half*.42,m*(.75+v*.45),'paper',.6]);if(j%2)shade.push([cx+2,y,cx+half*.7,y+half*.36,m*.6,'key',-.4])}
        T.push({rr,lit,shade,top,bot,hw})}return T});
    const tc=geo(`trunk|${cx}|${by}|${h}`,()=>rough([[cx-h*.05,by-h*.16],[cx+h*.05,by-h*.16],[cx+h*.055,by+1],[cx-h*.055,by+1]],seed+3,.5,2));
    wipe([cx,by-h/2],-Math.PI/2,h/2+4,st.ink,seed,()=>{body(tc,o.trunk||'key',0);for(let i=G.length-1;i>=0;i--)body(G[i].rr,c,1.7)});
    if(st.cut>0)G.forEach((T,i)=>{g.save();g.clip(ringPath(T.rr));cuts(T.lit,cl(st.cut*1.2-i*.1));cuts(T.shade,cl(st.cut*1.2-i*.1-.1));g.restore()});
    if(o.snow&&st.cut>0)G.forEach((T,i)=>{const cap=T.rr.filter(q=>q[1]>T.bot-T.hw*.25);cuts([[T.rr[0][0]-T.hw*.9,T.bot-1,T.rr[0][0]-T.hw*.2,T.bot-2,1.6,'paper',.3]],st.cut)})};

  // ---------- holly ----------
  const hollyRing=(len,wid,seed,spines=4)=>{const out=[];for(const side of[1,-1]){const row=[],N=80,off=side>0?0:.5/spines;
      for(let k=0;k<=N;k++){const u=k/N,env=wid*Math.pow(Math.sin(Math.PI*Math.min(1,u*1.04)),.75)*(1-.25*u);
        const ph=(u*spines+off)%1,dip=.44*Math.pow(Math.sin(Math.PI*ph),.55);const v=side*env*1.12*(1-dip)*(1+(hash(seed*5+side+Math.floor(u*spines))-.5)*.14);row.push([u*len,v+len*.06*u*u])}
      out.push(side>0?row:row.reverse())}return[...out[0],...out[1]]};
  P.hollyLeaf=(cx,cy,ang,len,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,wid=o.width??len*.3,c=o.ink||'c',st=stage(p);
    const G=geo(`holly|${cx}|${cy}|${ang}|${len}|${wid}|${seed}`,()=>{const ca=Math.cos(ang),sa=Math.sin(ang),T=([u,v])=>[cx+ca*u-sa*v,cy+sa*u+ca*v];
      const ring=rough(hollyRing(len,wid,seed).map(T),seed,.55,1.8),mid=[];for(let k=0;k<=14;k++){const u=.04+k/14*.84;mid.push(T([u*len,len*.06*u*u]))}
      const m=MK(len),veins=[],shade=[],nv=Math.max(2,Math.min(4,Math.floor(len*.75/(3*m))));for(let i=0;i<nv;i++){const u=.2+i*.62/nv;for(const sd of[-1,1]){const a=T([u*len,len*.06*u*u]),b=T([(u+.13)*len,sd*wid*.66+len*.06*u*u]);veins.push([a[0],a[1],b[0],b[1],.8*m,'paper',sd*.5])}}
      const ns=Math.max(2,Math.min(9,Math.floor(len*.75/(2.2*m))));for(let i=0;i<ns;i++){const u=.14+i*.72/ns,a=T([u*len,-wid*.12+len*.06*u*u]),b=T([(u+.08)*len,-wid*.66+len*.06*u*u]);shade.push([a[0],a[1],b[0],b[1],m*(.6+hash(seed+i)*.2),'key',.3])}
      return{ring,mid,veins,shade,stem:[T([-len*.12,0]),T([len*.05,0])]}});
    wipe([cx+Math.cos(ang)*len/2,cy+Math.sin(ang)*len/2],ang,len/2+4,st.ink,seed,()=>{BP.cut(...G.stem[0],...G.stem[1],2.2,'key');body(G.ring,c,1.6)});
    if(st.cut>0){g.save();g.clip(ringPath(G.ring));cuts(G.shade,cl(st.cut*1.4-.4));along([[G.mid,.45*MK(len),'paper']],cl(st.cut*1.6));cuts(G.veins,cl(st.cut*1.3-.2));g.restore()}};
  P.berries=(pts,r=7,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,c=o.ink||'b';
    pts.forEach((b,i)=>{const q=cl(p*1.35-i*.14),rr=r*(1+(hash(seed+i)-.5)*.16)*ss(q/.6);if(rr<=.3)return;
      const R=geo(`berry|${b}|${seed}|${i}|${r}`,()=>{const o2=[];for(let k=0;k<28;k++){const a=k/28*Math.PI*2;o2.push([Math.cos(a),Math.sin(a)])}return rough(o2.map(([x,y])=>[x*40,y*40]),seed+i,1.4,4).map(([x,y])=>[x/40,y/40])});
      const ring=R.map(([x,y])=>[b[0]+x*rr,b[1]+y*rr]);body(ring,c,1.5);const cq=cl((q-.55)/.45);
      if(cq>0){g.save();g.clip(ringPath(ring));const hl=[];for(let k=0;k<=6;k++){const a=-2.5+k/6*1.25;hl.push([b[0]+Math.cos(a)*rr*.55,b[1]+Math.sin(a)*rr*.55])}
        along([[hl,rr*.2,'paper']],cq);cuts([[b[0]+rr*.35,b[1]+rr*.62,b[0]+rr*.72,b[1]+rr*.2,rr*.09,'key',0]],cq);
        g.fillStyle=ink('key');g.beginPath();g.arc(b[0]+rr*.18,b[1]+rr*.12,rr*.12*cq,0,7);g.fill();g.restore()}})};
  P.holly=(cx,cy,o={})=>{const p=o.progress??1,s=o.size??44,seed=o.seed??1,ls=o.leaves||[Math.PI*.86,Math.PI*.12];
    ls.forEach((a,i)=>P.hollyLeaf(cx+Math.cos(a)*2,cy+Math.sin(a)*2,a,s,{seed:seed+i,progress:cl(p*1.3-i*.12),ink:o.ink||'c'}));
    const n=o.berries??3,B=[[-.2,-.12],[.17,-.2],[-.02,.14],[.2,.12],[-.22,.18]].slice(0,n).map(([x,y])=>[cx+x*s,cy+y*s]);
    P.berries(B,s*.19,{seed,progress:cl(p*1.4-.35),ink:o.berryInk||'b'})};

  // ---------- star ----------
  P.star=(cx,cy,r,o={})=>{const p=o.progress??1;if(p<=0)return;const n=o.points??5,seed=o.seed??1,c=o.ink||'a',st=stage(p),inner=o.inner??(n===5?.44:.5),rot=o.rotation??-Math.PI/2;
    const G=geo(`star|${cx}|${cy}|${r}|${n}|${seed}|${inner}`,()=>{const ring=[];for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n,rr=i%2?r*inner:r;ring.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr])}
      const rr=rough(ring,seed,.6,2),ridge=[],shade=[];for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n;ridge.push([[cx+Math.cos(a)*r*.08,cy+Math.sin(a)*r*.08],[cx+Math.cos(a)*r*.86,cy+Math.sin(a)*r*.86]]);
        const a2=a+Math.PI/n*.5;for(let k=0;k<3;k++){const u=.25+k*.2,x=cx+Math.cos(a2)*r*u*.9,y=cy+Math.sin(a2)*r*u*.9;if(k<2)shade.push([x,y,x+Math.cos(a)*r*(.32-k*.08),y+Math.sin(a)*r*(.32-k*.08),.7*MK(r*2),'key',0])}}
      return{rr,ridge:ridge.map(([a,b])=>{const P2=[];for(let k=0;k<=8;k++)P2.push([mix(a[0],b[0],k/8),mix(a[1],b[1],k/8)]);return[P2,Math.max(.42*MK(r*2),r*.05),'paper']}),shade}});
    wipe([cx,cy],o.wipeAngle??0,r+2,st.ink,seed,()=>body(G.rr,c,1.7));
    if(st.cut>0){g.save();g.clip(ringPath(G.rr));cuts(G.shade,cl(st.cut*1.3-.3));along(G.ridge,cl(st.cut*1.3));g.restore()}};
  P.rayStar=(cx,cy,r,o={})=>{const p=o.progress??1;if(p<=0)return;const n=o.rays??12,seed=o.seed??1,c=o.ink||'a';
    const core=geo(`rcore|${cx}|${cy}|${r}|${seed}`,()=>{const R=[];for(let k=0;k<20;k++){const a=k/20*Math.PI*2;R.push([cx+Math.cos(a)*r*.2,cy+Math.sin(a)*r*.2])}return rough(R,seed,.6,2)});
    const q0=ss(p/.3);if(q0>0){g.save();g.translate(cx,cy);g.scale(q0,q0);g.translate(-cx,-cy);body(core,c,1.6);g.restore()}
    for(let i=0;i<n;i++){const a=-Math.PI/2+i*2*Math.PI/n+(hash(seed+i)-.5)*.06,long=i%2?.62:1,q=cl((p-.2-i/n*.5)/.3);if(q<=0)continue;
      const x0=cx+Math.cos(a)*r*.27,y0=cy+Math.sin(a)*r*.27,L=r*long*(.9+hash(seed*3+i)*.15)*q;
      BP.cut(x0,y0,x0+Math.cos(a)*L,y0+Math.sin(a)*L,r*.07*(long<1?.8:1)+.8+.8,'key',0);BP.cut(x0,y0,x0+Math.cos(a)*L*.96,y0+Math.sin(a)*L*.96,r*.07*(long<1?.8:1)+.8,c,0)}
    if(p>.7){g.save();g.clip(ringPath(core));BP.cut(cx-r*.1,cy-r*.02,cx+r*.02,cy-r*.12,r*.04*ss((p-.7)/.3),'paper',.3);g.restore()}};

  // ---------- snow ----------
  // flakes are cut out of whatever is inked under them (paper shows through): six-arm asterisks, gouge stabs, dashes
  P.snow=(rect,o={})=>{const p=o.progress??1;if(p<=0)return;const[x0,y0,x1,y1]=rect,s0=o.size??4.5,s=Math.max(s0,1.25*MK()),n=Math.round((o.count??40)*Math.min(1,(s0/s)**2*1.4)),seed=o.seed??1,c=o.ink||'paper',aw=.42*MK();
    for(let i=0;i<n;i++){const t0=hash(seed*7+i)*.75,q=cl((p-t0)/.25);if(q<=0)continue;const x=mix(x0,x1,hash(seed*13+i*3.1)),y=mix(y0,y1,hash(seed*29+i*5.7)),k=hash(seed*3+i),sz=s*(.6+hash(i*9+seed)*.8)*ss(q);
      if(o.clip&&!o.clip(x,y))continue;
      if(k<.38){const a=hash(i+seed*5)*1;for(let j=0;j<3;j++){const b=a+j*Math.PI/3;BP.cut(x-Math.cos(b)*sz,y-Math.sin(b)*sz,x+Math.cos(b)*sz,y+Math.sin(b)*sz,Math.max(sz*.18+.35,aw),c,0)}}
      else if(k<.8){g.fillStyle=ink(c);g.beginPath();const rr=sz*.42;for(let j=0;j<7;j++){const a=j/7*Math.PI*2,w=rr*(.8+hash(i*7+j)*.4);g[j?'lineTo':'moveTo'](x+Math.cos(a)*w,y+Math.sin(a)*w)}g.fill()}
      else BP.cut(x-sz*.6,y-sz*.25,x+sz*.6,y+sz*.25,Math.max(sz*.22+.3,aw*1.3),c,.4)}};
  // snow line: clear everything below a rough crest to paper (or opts.ink); shade cuts follow under the crest
  P.drift=(x0,x1,y,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,amp=o.amp??10,depth=o.depth??80,c=o.ink||'paper',sh=o.shade||'a',st=stage(p);
    const G=geo(`drift|${x0}|${x1}|${y}|${amp}|${depth}|${seed}`,()=>{const crest=[];for(let x=x0;x<=x1+.1;x+=3){const u=(x-x0)/(x1-x0);crest.push([x,y-amp*(Math.sin(u*Math.PI*1.3+seed)*.6+vn(u*5,seed)*.8)])}
      const ring=[...crest,[x1,y+depth],[x0,y+depth]],rr=rough(ring,seed,.7,2.5);const rows=[];
      const m=MK(),rg=1.9*m;for(let r=0;r<3;r++){let x=x0+hash(seed+r)*14;while(x<x1-6){const l=3*m+hash(seed*3+r*31+x)*4*m;const S=[];for(let xx=x;xx<=Math.min(x1,x+l);xx+=2){const i=Math.min(crest.length-1,Math.round((xx-x0)/3));S.push([xx,crest[i][1]+m+r*rg])}
          if(S.length>2&&hash(seed*7+r*13+x)>r*.18)rows.push([S,m*(.5-r*.08),sh]);x+=l+m+hash(x+r)*2*m*(1+r)}}return{rr,rows}});
    wipe([(x0+x1)/2,y],0,(x1-x0)/2+4,st.ink,seed,()=>{g.fillStyle=ink(c);g.fill(ringPath(G.rr))});
    if(st.cut>0)along(G.rows,st.cut)};

  // ---------- cord / ribbon / bow ----------
  const band=(pts,w)=>{const n=pts.length,L=[],R=[];for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
      L.push([pts[i][0]-dy/l*w,pts[i][1]+dx/l*w]);R.push([pts[i][0]+dy/l*w,pts[i][1]-dx/l*w])}return[...L,...R.reverse()]};
  const quadPts=(a,c,b,n)=>{const o=[];for(let i=0;i<=n;i++){const u=i/n;o.push([(1-u)*(1-u)*a[0]+2*u*(1-u)*c[0]+u*u*b[0],(1-u)*(1-u)*a[1]+2*u*(1-u)*c[1]+u*u*b[1]])}return o};
  P.quad=quadPts;
  // hanging cord a → b (sags by opts.sag): a keylined band with diagonal paper twist cuts, so it reads as rope
  P.cord=(a,b,o={})=>{const p=o.progress??1;if(p<=0)return;const w=Math.max(o.w??5,.6*MK()),c=o.ink||'b',seed=o.seed??1,sag=o.sag??0;
    const G=geo(`cord|${a}|${b}|${w}|${sag}|${seed}`,()=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(8,Math.round(L/2.5)),m=[(a[0]+b[0])/2,(a[1]+b[1])/2+sag];
      const pts=quadPts(a,m,b,n);const tw=[];const step=Math.max(w*1.05,1.5*MK());let s=0,i=0;const S=[0];for(let k=1;k<pts.length;k++)S.push(S[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));
      for(s=step*.6;s<S[S.length-1]-1;s+=step){while(S[i+1]<s)i++;const q=pts[i],r=pts[i+1],dx=r[0]-q[0],dy=r[1]-q[1],l=Math.hypot(dx,dy)||1,tx=dx/l,ty=dy/l,nx=-ty,ny=tx;
        const u=(s-S[i])/((S[i+1]-S[i])||1),x=mix(q[0],r[0],u),y=mix(q[1],r[1],u),d=w*.62;tw.push({s,c:[x-nx*d-tx*d*.7,y-ny*d-ty*d*.7,x+nx*d+tx*d*.7,y+ny*d+ty*d*.7,Math.max(w*.17+.3,.4*MK()),'paper',.4],k:[x+nx*d*.5-tx*d*.2,y+ny*d*.5-ty*d*.2,x+nx*d+tx*d*.3,y+ny*d+ty*d*.3,Math.max(w*.1+.2,.3*MK()),'key',0]})}
      return{pts,S,tw,len:S[S.length-1]}});
    const m=Math.max(2,Math.ceil(G.pts.length*cl(p/.85))),pts=G.pts.slice(0,m),lim=G.S[m-1];const ring=rough(band(pts,w),seed,.45,2);body(ring,c,1.5);
    g.save();g.clip(ringPath(ring));G.tw.forEach(t=>{if(t.s>lim)return;BP.cut(...t.c);BP.cut(...t.k)});g.restore()};
  P.ribbon=(pts,o={})=>{const p=o.progress??1;if(p<=0)return;const w=Math.max(o.w??9,1.6*MK()),c=o.ink||'b',seed=o.seed??1,mk=MK();const m=Math.max(2,Math.ceil(pts.length*cl(p/.7))),Q=pts.slice(0,m);
    const ring=rough(band(Q,w),seed,.5,2);body(ring,c,1.6);const cq=cl((p-.5)/.5);if(cq<=0)return;
    const off=(d)=>{const n=Q.length;return Q.map((q,i)=>{const a=Q[Math.max(0,i-1)],b=Q[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[q[0]-dy/l*d,q[1]+dx/l*d]})};
    g.save();g.clip(ringPath(ring));along([[off(w*.45),.3*mk,'paper'],[off(-w*.5),.25*mk,'key']],cq);
    const sh=[];let acc=0;for(let i=2;i<Q.length-2;i++){acc+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);if(acc<2.4*mk)continue;acc=0;const q=Q[i];sh.push([q[0]-1,q[1]-w*.25,q[0]+2,q[1]+w*.45,.6*mk,'key',.3])}cuts(sh,cq);g.restore()};
  P.bow=(cx,cy,s,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'b',seed=o.seed??1;
    const G=geo(`bow|${cx}|${cy}|${s}|${seed}`,()=>{const loop=(sd)=>{const R=[];for(let k=0;k<=30;k++){const t=k/30*Math.PI*2,r=Math.sin(t/2);R.push([cx+sd*(Math.sin(t/2)**1.2)*s*1.05,cy+Math.sin(t)*s*.46*r-s*.08*Math.sin(t/2)])}return rough(R,seed+sd,.5,2)};
      const tail=(sd)=>rough([[cx+sd*s*.08,cy+s*.05],[cx+sd*s*.5,cy+s*.95],[cx+sd*s*.36,cy+s*.85],[cx+sd*s*.26,cy+s*1.02],[cx-sd*s*.08,cy+s*.12]],seed+sd*3,.4,2);
      const fold=(sd)=>{const P2=[];for(let k=0;k<=10;k++){const t=.25+k/10*.55;P2.push([cx+sd*Math.sin(t*Math.PI)*s*.75,cy-s*.06+Math.cos(t*Math.PI)*s*.12])}return P2};
      const knot=rough([[cx-s*.17,cy-s*.17],[cx+s*.17,cy-s*.17],[cx+s*.15,cy+s*.17],[cx-s*.15,cy+s*.17]],seed,.4,1.5);
      return{L:loop(-1),R:loop(1),tL:tail(-1),tR:tail(1),fL:fold(-1),fR:fold(1),knot}});
    const q=k=>cl((p-k)/.3);if(q(.1)>0)wipe([cx,cy+s*.5],Math.PI/2,s*.6,q(.1),seed,()=>{body(G.tL,c);body(G.tR,c)});
    if(q(.25)>0)wipe([cx,cy],0,s*1.1,q(.25),seed,()=>{body(G.L,c);body(G.R,c)});if(q(.4)>0)body(G.knot,c,1.6);
    const cq=cl((p-.6)/.4);if(cq>0){g.save();g.clip(ringPath(G.L));along([[G.fL,.38*MK(s*2),'paper']],cq);g.restore();g.save();g.clip(ringPath(G.R));along([[G.fR,.38*MK(s*2),'paper']],cq);g.restore();
      g.save();g.clip(ringPath(G.knot));cuts([[cx-s*.05,cy-s*.13,cx-s*.06,cy+s*.13,.6*MK(),'paper',0]],cq);g.restore()}};

  // ---------- ornament cap + hook ----------
  // cap centred at (cx,cy) = where the bauble's top is, width w; fluted with paper cuts; hook loop above. Returns {hook}.
  P.cap=(cx,cy,w,o={})=>{const p=o.progress??1,c=o.ink||'a',seed=o.seed??1,h=w*.42,hook=[cx,cy-h-w*.5];if(p<=0)return{hook};
    const G=geo(`cap|${cx}|${cy}|${w}|${seed}`,()=>{const R=[[cx-w*.42,cy-h],[cx+w*.42,cy-h],[cx+w*.5,cy]];for(let k=1;k<6;k++){const u=k/6;R.push([cx+w*.5-u*w,cy+(k%2?w*.1:0)])}R.push([cx-w*.5,cy]);
      const fl=[],nf=Math.max(2,Math.min(5,Math.floor(w*.8/(1.8*MK()))));for(let k=1;k<=nf;k++){const x=cx-w*.4+k*w*.8/(nf+1);fl.push([x,cy-h+2,x+(k-nf/2)*.5,cy-1,.6*MK(),k<=nf/2?'paper':'key',0])}
      const loop=[];for(let k=0;k<=24;k++){const a=Math.PI/2+k/24*Math.PI*2*.92;loop.push([cx+Math.cos(a)*w*.22,cy-h-w*.26-Math.sin(a)*w*.26])}return{ring:rough(R,seed,.4,1.6),fl,loop}});
    const lp=cl(p/.4);if(lp>0){const m=Math.max(2,Math.ceil(G.loop.length*lp)),pts=G.loop.slice(0,m);g.save();g.lineCap='round';g.lineJoin='round';
      for(const[k,lw]of[['key',w*.13+2.4],[c,w*.13]]){g.strokeStyle=ink(k);g.lineWidth=lw;g.beginPath();pts.forEach((q,i)=>g[i?'lineTo':'moveTo'](...q));g.stroke()}g.restore();
      if(lp>.6)BP.cut(G.loop[3][0],G.loop[3][1],G.loop[8][0],G.loop[8][1],w*.025+.4,'paper',.8)}
    wipe([cx,cy-h/2],0,w*.55,cl((p-.2)/.4),seed,()=>body(G.ring,c,1.6));const cq=cl((p-.55)/.45);if(cq>0){g.save();g.clip(ringPath(G.ring));cuts(G.fl,cq);g.restore()}return{hook}};

  // ---------- other occasions: heart, leaf, clover ----------
  const heartRing=(cx,cy,s)=>{const R=[];for(let k=0;k<72;k++){const t=k/72*Math.PI*2,x=16*Math.sin(t)**3,y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));R.push([cx+x/17*s,cy+y/17*s])}return R};
  P.heart=(cx,cy,s,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'b',seed=o.seed??1,st=stage(p);
    const G=geo(`heart|${cx}|${cy}|${s}|${seed}`,()=>{const rr=rough(heartRing(cx,cy,s),seed,.7,2),path=ringPath(rr);return{rr,path}});
    wipe([cx,cy],-Math.PI/2+.3,s*1.05,st.ink,seed,()=>body(G.rr,c,1.8));
    const m=MK(s*2);if(st.cut>0){BP.edge(G.path,{inset:Math.max(2.6,s*.09,.9*m),width:.45*m,len:[3*m,6*m],gapLen:[.6*m,m],amount:st.cut,seed});
      BP.carve(G.path,{angle:-.9,spacing:Math.max(2*m,s*.09),len:[2*m,4*m],width:Math.max(1.4,s*.04,.9*m),seed,tone:(x,y)=>1-st.cut*cl(((x-cx)+(y-cy)*.4)/s*1.3+.15)*.9})}};
  P.leaf=(cx,cy,ang,len,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,wid=o.width??len*.26,c=o.ink||'c',st=stage(p);
    const G=geo(`leaf|${cx}|${cy}|${ang}|${len}|${wid}|${seed}`,()=>{const ca=Math.cos(ang),sa=Math.sin(ang),T=([u,v])=>[cx+ca*u-sa*v,cy+sa*u+ca*v];const R=[];
      for(let k=0;k<=40;k++){const u=k/40;R.push([u*len,wid*Math.pow(Math.sin(Math.PI*u),.85)*(1-.2*u)])}for(let k=40;k>=0;k--){const u=k/40;R.push([u*len,-wid*Math.pow(Math.sin(Math.PI*u),.85)*(1-.2*u)])}
      const mk=MK(len),nv=Math.max(2,Math.min(5,Math.floor(len*.7/(3*mk))));const mid=[];for(let k=0;k<=12;k++)mid.push(T([(.05+k/12*.85)*len,0]));const veins=[];for(let i=0;i<nv;i++){const u=.18+i*.62/nv;for(const sd of[-1,1]){const a=T([u*len,0]),b=T([(u+.15)*len,sd*wid*.72*(1-u*.5)]);veins.push([a[0],a[1],b[0],b[1],.75*mk,sd<0?'paper':'key',sd*.5])}}
      return{ring:rough(R.map(T),seed,.5,1.8),mid,veins,stem:[T([-len*.18,len*.02]),T([len*.06,0])]}});
    wipe([cx+Math.cos(ang)*len/2,cy+Math.sin(ang)*len/2],ang,len/2+4,st.ink,seed,()=>{BP.cut(...G.stem[0],...G.stem[1],2,'key');body(G.ring,c,1.5)});
    if(st.cut>0){g.save();g.clip(ringPath(G.ring));along([[G.mid,.42*MK(len),'paper']],cl(st.cut*1.5));cuts(G.veins,cl(st.cut*1.3-.25));g.restore()}};
  P.clover=(cx,cy,s,o={})=>{const p=o.progress??1;if(p<=0)return;const n=o.leaves??3,c=o.ink||'c',seed=o.seed??1;
    const sq=cl(p/.3);if(sq>0){const S=[];for(let k=0;k<=10;k++){const u=k/10;S.push([cx+Math.sin(u*2.2)*s*.18,cy+u*s*1.1])}BP.cutAlong(S.slice(0,Math.max(2,Math.ceil(11*sq))).reverse(),2.4,'key');}
    for(let i=0;i<n;i++){const a=-Math.PI/2+i*2*Math.PI/n+(n===3?0:Math.PI/4),q=cl((p-.15-i*.12)/.5);if(q<=0)continue;
      const G=geo(`clv|${cx}|${cy}|${s}|${i}|${n}|${seed}`,()=>{const hx=cx+Math.cos(a)*s*.5,hy=cy+Math.sin(a)*s*.5,R=heartRing(0,0,s*.52).map(([x,y])=>{const yy=y+s*.1,r=a+Math.PI/2;return[hx+Math.cos(r)*x-Math.sin(r)*yy,hy+Math.sin(r)*x+Math.cos(r)*yy]});
        return{rr:rough(R,seed+i,.5,1.8),v:[cx+Math.cos(a)*s*.12,cy+Math.sin(a)*s*.12,cx+Math.cos(a)*s*.72,cy+Math.sin(a)*s*.72],hx,hy}});
      wipe([G.hx,G.hy],a,s*.55,ss(q/.6),seed+i,()=>body(G.rr,c,1.5));const cq=cl((q-.5)/.5);if(cq>0){g.save();g.clip(ringPath(G.rr));cuts([[...G.v,.7*MK(),'paper',0]],cq);
        cuts([[G.hx+Math.cos(a+1.9)*s*.12,G.hy+Math.sin(a+1.9)*s*.12,G.hx+Math.cos(a+1.9)*s*.3+Math.cos(a)*s*.1,G.hy+Math.sin(a+1.9)*s*.3+Math.sin(a)*s*.1,.55*MK(),'key',.4]],cq);g.restore()}}};

  // ---------- Lunar New Year: rope, knot, tassel, lantern, plum blossom, firecrackers, coin, doufang (福) ----------
  // Same rules as above: hand-cut outlines, a key rim under every ink, gouge cuts for modelling, the mark rule for
  // every cut (MK), inked by a roller wipe first and cut second (progress). Default inks follow the kit's sheet:
  // 'b' red, 'a' gold, 'key' black; pass ink/capInk/... to remap (e.g. keep 'b' for a brand colour, red on 'c').
  const dense=(pts,step=2)=>{const o=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let k=1;k<=n;k++)o.push([mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])}return o};
  const ptsLen=pts=>{const S=[0];for(let k=1;k<pts.length;k++)S.push(S[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));return S};
  const circ=(cx,cy,rx,ry,n=40,a0=0)=>{const R=[];for(let k=0;k<n;k++){const a=a0+k/n*Math.PI*2;R.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*(ry??rx)])}return R};
  const arcPts=(cx,cy,r,a0,a1,n=16)=>{const R=[];for(let k=0;k<=n;k++){const a=mix(a0,a1,k/n);R.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}return R};
  // rope along any path: keylined band with diagonal paper twist cuts (P.cord's look on a free path). progress grows it.
  P.rope=(pts,o={})=>{const p=o.progress??1;if(p<=0||pts.length<2)return;const w=Math.max(o.w??4,.6*MK()),c=o.ink||'b',seed=o.seed??1;
    const G=geo(`rope|${pts.length}|${pts[0]}|${pts[pts.length-1]}|${pts[pts.length>>1]}|${w}|${seed}`,()=>{const Q=dense(pts,1.5),S=ptsLen(Q),tw=[],step=Math.max(w*1.05,1.5*MK());let i=0;
      for(let s=step*.6;s<S[S.length-1]-1;s+=step){while(S[i+1]<s)i++;const q=Q[i],r=Q[i+1],dx=r[0]-q[0],dy=r[1]-q[1],l=Math.hypot(dx,dy)||1,tx=dx/l,ty=dy/l,nx=-ty,ny=tx,u=(s-S[i])/((S[i+1]-S[i])||1),x=mix(q[0],r[0],u),y=mix(q[1],r[1],u),d=w*.62;
        tw.push({s,c:[x-nx*d-tx*d*.7,y-ny*d-ty*d*.7,x+nx*d+tx*d*.7,y+ny*d+ty*d*.7,Math.max(w*.17+.3,.4*MK()),'paper',.4]})}return{Q,S,tw}});
    const m=Math.max(2,Math.ceil(G.Q.length*cl(p))),lim=G.S[m-1],ring=rough(band(G.Q.slice(0,m),w),seed,o.rough??.4,2);body(ring,c,1.4);
    g.save();g.clip(ringPath(ring));G.tw.forEach(t=>{if(t.s<=lim)BP.cut(...t.c)});g.restore()};

  // Chinese (pan chang) knot: a diamond lattice of cord at 45°, an ear loop on each side, a hanging loop on top and the
  // cord leaving at the bottom. (cx,cy) centre, s half-diagonal. Returns {top:[x,y], bottom:[x,y]} to hang things from.
  P.knot=(cx,cy,s,o={})=>{const p=o.progress??1,c=o.ink||'b',seed=o.seed??1,w=Math.max(o.w??s*.085,.75*MK()),top=[cx,cy-s*1.32],bottom=[cx,cy+s*1.08];if(p<=0)return{top,bottom};
    const G=geo(`knot|${cx}|${cy}|${s}|${w}|${seed}`,()=>{const a=s*.7,R=(u,v)=>[cx+(u-v)*Math.SQRT1_2,cy+(u+v)*Math.SQRT1_2],L=[],n=3;
      for(let i=0;i<n;i++){const k=-a+(i+.5)*2*a/n,A=[],B=[];for(let j=0;j<=10;j++){const t=-a+j/10*2*a;A.push(R(k,t));B.push(R(t,k))}L.push(A,B)}
      const frame=[];for(let j=0;j<=40;j++){const t=j/40*4,sd=Math.floor(t)%4,f=t-Math.floor(t),C=[[-a,-a],[a,-a],[a,a],[-a,a],[-a,-a]];frame.push(R(mix(C[sd][0],C[sd+1][0],f),mix(C[sd][1],C[sd+1][1],f)))}
      const ears=[[s,0],[0,s],[-s,0]].map(([dx,dy])=>{const ang=Math.atan2(dy,dx);return arcPts(cx+dx*.98,cy+dy*.98,s*.2,ang-2.3,ang+2.3,14)});
      const hang=arcPts(cx,cy-s*1.12,s*.2,Math.PI*.72,Math.PI*2.28,16),tail=[[cx,cy+s*.95],[cx,bottom[1]]];
      return{L,frame,ears,hang,tail}});
    const st=stage(p),q=k=>cl((st.ink-k)/.4),rr=o.rough;
    // tied in the order a knotter works: the hanging loop and the outer frame as one continuous cord, the lattice
    // strands across it, the ear loops pulled out last (no stray fragments early on)
    if(q(0)>0){P.rope(G.hang,{w,rough:rr,ink:c,seed,progress:q(0)});P.rope(G.frame,{w,rough:rr,ink:c,seed:seed+5,progress:q(.05)})}
    if(q(.2)>0)G.L.forEach((l,i)=>P.rope(l,{w,rough:rr,ink:c,seed:seed+10+i,progress:q(.2+i*.05)}));
    if(q(.45)>0)G.ears.forEach((e,i)=>P.rope(e,{w,rough:rr,ink:c,seed:seed+i,progress:q(.45+i*.04)}))
    if(st.cut>0){P.rope(G.tail,{w,rough:rr,ink:c,seed:seed+30,progress:st.cut});  // over-under: redraw short pieces of one family over the other
      const a=s*.7,n=3;for(let i=0;i<n;i++)for(let j=0;j<n;j++){if((i+j)%2)continue;const u=-a+(i+.5)*2*a/n,v=-a+(j+.5)*2*a/n,R=(u,v)=>[cx+(u-v)*Math.SQRT1_2,cy+(u+v)*Math.SQRT1_2];
        P.rope([R(u,v-w*1.6),R(u,v+w*1.6)],{w,rough:rr,ink:c,seed:seed+40+i*3+j,progress:cl(st.cut*1.5-(i+j)*.12)})}}
    return{top,bottom}};

  // tassel hanging from (cx,cy): a bead, a bound neck, then a skirt of threads (paper thread cuts down its length,
  // ragged fringe at the foot). len = total length; w = skirt width at the foot; swing (rad) bends the skirt (lag it
  // behind the thing it hangs from for follow-through). progress: bead stamped, neck bound, skirt inked downward, threads cut.
  P.tassel=(cx,cy,len,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'b',ci=o.capInk||'a',seed=o.seed??1,mk=MK(len),w=Math.max(o.w??len*.34,4*mk),sw=o.swing??0;
    const rb=Math.max(w*.24,1.2*mk),y0=cy+rb*1.9,nh=Math.max(w*.2,1.1*mk),y1=y0+nh,L=Math.max(len-(y1-cy),3*mk);
    const bend=d=>Math.sin(sw)*d*(.55+.45*d/L);  // how far the skirt is pushed sideways at depth d (more at the foot)
    const G=geo(`tassel|${len}|${w}|${seed}|${P.bold}`,()=>{const nt=Math.max(3,Math.min(14,Math.floor(w*.9/(1.7*mk)))),th=[];
      for(let i=0;i<nt;i++){const u=(i+.5)/nt-.5;th.push({u,len:.82+hash(seed*7+i)*.2,w:.42*mk*(.9+hash(seed+i*3)*.25)})}
      const fr=[];for(let i=0;i<=nt;i++)fr.push(hash(seed*11+i));return{nt,th,fr}});
    const bq=cl(p/.25),nq=cl((p-.15)/.2),kq=cl((p-.25)/.45),cq=cl((p-.5)/.5);
    if(bq>0){const R=geo(`tbead|${cx}|${cy}|${rb}|${seed}`,()=>rough(circ(cx,cy+rb*.95,rb,rb,24),seed,.4,1.5));g.save();g.translate(cx,cy+rb);g.scale(ss(bq),ss(bq));g.translate(-cx,-cy-rb);body(R,ci,1.4);
      if(bq>.7)BP.cut(cx-rb*.45,cy+rb*.55,cx-rb*.05,cy+rb*.3,.4*mk,'paper',.3);g.restore()}
    // skirt outline at the current swing (not cached: it moves)
    const skirt=(dmax)=>{const Lp=[],Rp=[],n=14;for(let k=0;k<=n;k++){const d=k/n*dmax,hw=mix(w*.22,w*.5,Math.pow(d/L,.7));Lp.push([cx+bend(d)-hw,y1+d]);Rp.push([cx+bend(d)+hw,y1+d])}
      const foot=[];for(let i=G.nt;i>=0;i--){const u=i/G.nt-.5,d=dmax*(dmax>=L*.99?(.9+G.fr[i]*.1):1);foot.push([cx+bend(d)+u*w,y1+d])}return[...Lp,...foot.slice(1,-1),...Rp.reverse()]};
    if(kq>0){const dm=L*ss(kq),ring=skirt(dm);body(ring,c,1.5);
      g.save();g.clip(ringPath(ring));G.th.forEach((t,i)=>{const q=cl(cq*1.4-i/G.nt*.4);if(q<=0)return;const S=[];for(let k=0;k<=10;k++){const d=mix(w*.12,dm*t.len,k/10)*q,hw=mix(w*.22,w*.5,Math.pow(d/L,.7));S.push([cx+bend(d)+t.u*2*hw*.92,y1+d])}
        BP.cutAlong(S,t.w,i%3===1?'key':'paper',.2)});
      if(cq>.3){const dm2=dm*.97;for(let i=1;i<G.nt;i++){const u=i/G.nt-.5,x=cx+bend(dm2)+u*w;BP.cut(x,y1+dm2+2,x+Math.sin(sw)*2,y1+dm2-L*.12*(.6+G.fr[i]*.6)*cl((cq-.3)/.5),.5*mk,'paper',0)}}
      g.restore()}
    if(nq>0){const nr=rough([[cx-w*.25,y0],[cx+w*.25,y0],[cx+w*.24,y1+1],[cx-w*.24,y1+1]],seed+2,.35,1.4);wipe([cx,(y0+y1)/2],0,w*.3,nq,seed,()=>body(nr,ci,1.4));
      if(nq>.8){g.save();g.clip(ringPath(nr));BP.cut(cx-w*.22,(y0+y1)/2,cx+w*.22,(y0+y1)/2,.38*mk,'key',.2);g.restore()}}};

  // round palace lantern: body (rx = r, ry = .82 r) in ink, gold cap and foot with flutes, ribs gouged along the
  // meridians (key), lit-side highlight cuts (paper), shade cuts on the far side, hook loop above, tassel below.
  // swing (rad) only bends the tassel; rotate the canvas about the hook to swing the lantern. Returns {hook}.
  P.lantern=(cx,cy,r,o={})=>{const p=o.progress??1,c=o.ink||'b',ci=o.capInk||'a',seed=o.seed??1,ry=r*.82,ch=r*.2,cw=r*.62,hook=[cx,cy-ry-ch-r*.32];if(p<=0)return{hook};
    const st=stage(p),mk=MK(r*2);
    const G=geo(`lant|${cx}|${cy}|${r}|${seed}`,()=>{const ring=rough(circ(cx,cy,r,ry,64,0),seed,.6,2);const nr=Math.max(3,Math.min(9,Math.floor(r*2/(2.6*mk))));
      const ribs=[],hi=[],sh=[];for(let i=1;i<nr;i++){const th=-Math.PI/2+i/nr*Math.PI,S=[];for(let k=0;k<=18;k++){const lat=-Math.PI/2*.94+k/18*Math.PI*.94;S.push([cx+Math.sin(th)*r*Math.cos(lat),cy+Math.sin(lat)*ry])}
        ribs.push([S,.48*mk,'key'])}
      for(const[f,len]of[[-.62,.62],[-.42,.38]]){const S=[];for(let k=0;k<=12;k++){const lat=-.55*len*Math.PI+k/12*len*Math.PI*1.1;S.push([cx+f*r*Math.cos(lat),cy+Math.sin(lat)*ry*.86])}hi.push([S,.6*mk,'paper'])}
      for(let k=0;k<5;k++){const lat=-.75+k*.37,x=cx+r*.93*Math.cos(lat),y=cy+ry*.93*Math.sin(lat);sh.push([x,y,x-r*.2,y-ry*.02,.6*mk,'key',.2])}
      const cap=(y,sgn)=>rough([[cx-cw/2,y],[cx+cw/2,y],[cx+cw/2*1.08,y+sgn*ch],[cx-cw/2*1.08,y+sgn*ch]],seed+(sgn>0?3:4),.35,1.5);
      const capT=cap(cy-ry+ch*.35,-1),capB=cap(cy+ry-ch*.35,1),nf=Math.max(2,Math.min(5,Math.floor(cw*.8/(1.9*mk)))),fl=[];
      for(const[y0,y1]of[[cy-ry-ch*.6,cy-ry+ch*.25],[cy+ry-ch*.25,cy+ry+ch*.6]])for(let k=1;k<=nf;k++){const x=cx-cw*.42+k*cw*.84/(nf+1);fl.push([x,y0,x,y1,.5*mk,k<=nf/2?'paper':'key',0])}
      const loop=arcPts(cx,hook[1]+r*.13,r*.13,Math.PI*.6,Math.PI*2.4,16);return{ring,ribs,hi,sh,capT,capB,fl,loop}});
    const lq=cl(p/.25);if(lq>0)P.rope(G.loop,{w:Math.max(r*.05,.6*mk),ink:ci,seed,progress:lq});
    wipe([cx,cy],-Math.PI/2,ry+4,st.ink,seed,()=>body(G.ring,c,1.8));
    const cq=cl((p-.25)/.35);if(cq>0){wipe([cx,cy-ry],0,cw*.6,cq,seed+1,()=>body(G.capT,ci,1.5));wipe([cx,cy+ry],0,cw*.6,cq,seed+2,()=>body(G.capB,ci,1.5))}
    if(st.cut>0){g.save();g.clip(ringPath(G.ring));along(G.ribs,cl(st.cut*1.3));along(G.hi,cl(st.cut*1.4-.35));cuts(G.sh,cl(st.cut*1.4-.4));g.restore();
      g.save();const cp=new Path2D();cp.addPath(ringPath(G.capT));cp.addPath(ringPath(G.capB));g.clip(cp);cuts(G.fl,cl(st.cut*1.3-.2));g.restore()}
    if(o.tassel!==false)P.tassel(cx,cy+ry+ch*.55,o.tasselLen??r*1.25,{ink:o.tasselInk||c,capInk:ci,seed:seed+9,swing:o.swing??0,progress:cl((p-.55)/.45)});
    return{hook}};

  // plum blossom: one flower (5 petals, key rim, petal ink, gold heart with key stamen stabs) and a branch with flowers.
  P.blossom=(cx,cy,s,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'b',ci=o.heartInk||'a',seed=o.seed??1,rot=o.rotation??hash(seed)*1.2,mk=MK(s*2),q=ss(cl(p/.55)),hq=cl((p-.45)/.3),sq=cl((p-.6)/.4);
    const G=geo(`bloss|${cx}|${cy}|${s}|${seed}|${rot}`,()=>{const pet=[];for(let i=0;i<5;i++){const a=rot+i*Math.PI*2/5;pet.push({a,ring:rough(circ(cx+Math.cos(a)*s*.52,cy+Math.sin(a)*s*.52,s*.46,s*.46,22),seed+i,.4,1.6)})}
      const heart=rough(circ(cx,cy,s*.24,s*.24,16),seed+7,.3,1.2);return{pet,heart}});
    G.pet.forEach((P2,i)=>{const pq=cl(q*1.6-i*.15);if(pq<=0)return;g.save();g.translate(cx,cy);g.scale(ss(pq),ss(pq));g.translate(-cx,-cy);body(P2.ring,c,1.3);
      if(pq>.8&&s>=2.2*mk){const a=P2.a,x=cx+Math.cos(a)*s*.62,y=cy+Math.sin(a)*s*.62;g.save();g.clip(ringPath(P2.ring));BP.cut(x-Math.cos(a)*s*.25,y-Math.sin(a)*s*.25,x+Math.cos(a)*s*.18,y+Math.sin(a)*s*.18,.42*mk,'paper',.2);g.restore()}g.restore()});
    if(hq>0){g.save();g.translate(cx,cy);g.scale(ss(hq),ss(hq));g.translate(-cx,-cy);body(G.heart,ci,1.2);g.restore()}
    if(sq>0)for(let i=0;i<5;i++){const a=rot+Math.PI/5+i*Math.PI*2/5,r0=s*.22,r1=s*(.3+.22*sq);BP.cut(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0,cx+Math.cos(a)*r1,cy+Math.sin(a)*r1,.42*mk,'key',0)}};
  // branch along pts (base first): gnarled key wood, tapering, a few side twigs, paper bark cuts; flowers ([[u,size]..]
  // along the branch, u 0..1) and buds open as the branch passes them. progress grows it from the base.
  P.plum=(pts,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,w0=Math.max(o.width??6,1.1*MK()),c=o.ink||'b',wood=o.woodInk||'key';
    const G=geo(`plum|${pts[0]}|${pts[pts.length-1]}|${pts.length}|${w0}|${seed}`,()=>{const Q=dense(pts,2.5).map((q,i,A)=>{const u=i/(A.length-1);return[q[0]+(vn(u*7,seed)-.5)*w0*.9,q[1]+(vn(u*7,seed+3)-.5)*w0*.9]});
      const S=ptsLen(Q),Lt=S[S.length-1],at=u=>{const s=u*Lt;let i=0;while(i<S.length-2&&S[i+1]<s)i++;return i};
      const twigs=[];const nt=o.twigs??2;for(let j=0;j<nt;j++){const u=.35+j*.5/Math.max(1,nt),i=at(u),a=Q[i],b=Q[Math.min(Q.length-1,i+1)],sd=j%2?1:-1,ang=Math.atan2(b[1]-a[1],b[0]-a[0])+sd*.75,l=Lt*(.28-.06*j),T=[];
        for(let k=0;k<=10;k++){const v=k/10;T.push([a[0]+Math.cos(ang+sd*.25*v)*l*v,a[1]+Math.sin(ang+sd*.25*v)*l*v])}twigs.push({u,T})}
      const fl=(o.flowers||[[.45,1],[.72,.9],[1,.75]]).map(([u,sz],k)=>{const i=at(u),q=Q[i];return{u,x:q[0],y:q[1],s:(o.size??18)*sz,seed:seed*10+k}});
      twigs.forEach((t,j)=>fl.push({u:t.u+.25,x:t.T[10][0],y:t.T[10][1],s:(o.size??18)*.7,seed:seed*20+j}));
      const buds=[];twigs.forEach((t,j)=>{const q=t.T[5];buds.push({u:t.u+.12,x:q[0],y:q[1]})});return{Q,S,Lt,twigs,fl,buds}});
    const taper=(Q,w,u0)=>Q.map((q,i)=>[q,w*(1-.6*(u0+i/(Q.length-1)*(1-u0)))]);
    const limb=(Q,w,pr,u0,sd)=>{const m=Math.max(2,Math.ceil(Q.length*pr));if(m<2)return;const Z=Q.slice(0,m),n=Z.length,Lp=[],Rp=[];for(let i=0;i<n;i++){const a=Z[Math.max(0,i-1)],b=Z[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,ww=w*(1-.65*(u0+i/(Q.length-1)*(1-u0)))*(.85+vn(i*.6,sd)*.3);
        Lp.push([Z[i][0]-dy/l*ww,Z[i][1]+dx/l*ww]);Rp.push([Z[i][0]+dy/l*ww,Z[i][1]-dx/l*ww])}const ring=rough([...Lp,...Rp.reverse()],sd,.35,1.6);body(ring,wood,0);
      if(w>=1.4*MK()){g.save();g.clip(ringPath(ring));for(let i=3;i<m-3;i+=5){const q=Z[i],r=Z[i+2];BP.cut(q[0],q[1]-w*.2,r[0],r[1]-w*.25,.38*MK(),'paper',.3)}g.restore()}};
    limb(G.Q,w0,cl(p/.6),0,seed);G.twigs.forEach((t,j)=>{const q=cl((p/.6-t.u)/(1-t.u+.01));if(q>0)limb(t.T,w0*.55,q,.3,seed+j+1)});
    G.buds.forEach((b,i)=>{const q=cl((p-.35-b.u*.4)/.25);if(q>0){const R=geo(`bud|${b.x}|${b.y}|${seed}`,()=>rough(circ(b.x,b.y,(o.size??18)*.24,(o.size??18)*.24,14),seed+i,.3,1.2));g.save();g.translate(b.x,b.y);g.scale(ss(q),ss(q));g.translate(-b.x,-b.y);body(R,c,1.2);g.restore()}});
    G.fl.forEach(f=>P.blossom(f.x,f.y,f.s,{seed:f.seed,ink:c,heartInk:o.heartInk||'a',progress:cl((p-.3-f.u*.35)/.4)}))};

  // firecracker string hanging from a to b: a key fuse cord, crackers in a herringbone (alternate sides, angled down
  // ±ang), each a keylined red tube with a gold band and a paper highlight cut. lit 0..1 burns it from the foot up: the
  // lit crackers are gone, a rayed flash at the front, paper chips below. progress grows the string from a.
  P.firecrackers=(a,b,o={})=>{const p=o.progress??1;if(p<=0)return;const seed=o.seed??1,c=o.ink||'b',bi=o.bandInk||'a',lit=o.lit??0,mk=MK();
    const Lc=Math.max(o.size??24,4.2*mk),Wc=Math.max(Lc*.36,1.8*mk),ang=o.angle??.85;
    const G=geo(`fc|${a}|${b}|${Lc}|${seed}`,()=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/L,ty=(b[1]-a[1])/L,step=Wc*.62,n=Math.max(2,Math.floor((L-Lc*.3)/step)),C=[];
      for(let i=0;i<n;i++){const s=Lc*.25+i*step,sd=i%2?1:-1,x=a[0]+tx*s,y=a[1]+ty*s,da=Math.atan2(ty,tx)+sd*ang+(hash(seed+i)-.5)*.12,ux=Math.cos(da),uy=Math.sin(da),nx=-uy,ny=ux;
        const x0=x+ux*Wc*.15,y0=y+uy*Wc*.15,x1=x0+ux*Lc,y1=y0+uy*Lc,hw=Wc/2,R=rough([[x0+nx*hw,y0+ny*hw],[x1+nx*hw,y1+ny*hw],[x1-nx*hw,y1-ny*hw],[x0-nx*hw,y0-ny*hw]],seed+i,.3,1.4);
        C.push({s,u:s/L,R,band:[x0+ux*Lc*.74+nx*hw,y0+uy*Lc*.74+ny*hw,x0+ux*Lc*.74-nx*hw,y0+uy*Lc*.74-ny*hw],hi:[x0+ux*Lc*.12+nx*hw*.35,y0+uy*Lc*.12+ny*hw*.35,x0+ux*Lc*.62+nx*hw*.35,y0+uy*Lc*.62+ny*hw*.35],end:[x1,y1]})}
      return{L,C,tx,ty}});
    const grow=cl(p/.8),cutq=cl((p-.4)/.6),gone=1-lit;
    const fuse=[a,[a[0]+G.tx*G.L*grow*Math.min(1,gone+.04),a[1]+G.ty*G.L*grow*Math.min(1,gone+.04)]];if(grow>0)P.rope(fuse,{w:Math.max(1.2*mk*.5,Wc*.16),ink:'key',seed,progress:1});
    G.C.forEach((k,i)=>{if(k.u>grow||k.u>gone)return;const q=cl((grow-k.u)*6);g.save();const cxp=k.R[0][0],cyp=k.R[0][1];g.translate(cxp,cyp);g.scale(ss(q),ss(q));g.translate(-cxp,-cyp);body(k.R,c,1.3);
      g.clip(ringPath(k.R));if(cutq>0){BP.cut(...k.band,Math.max(.7*mk,Wc*.18),bi,0);if(cutq>.3)BP.cut(...k.hi,.42*mk,'paper',0)}g.restore()});
    if(lit>0&&lit<1){const s=G.L*gone,x=a[0]+G.tx*s,y=a[1]+G.ty*s,fl=Lc*(.9+.3*hash(Math.floor(lit*40)+seed));P.rayStar(x,y,fl,{rays:10,seed:seed+Math.floor(lit*12),ink:bi,progress:1});
      for(let i=0;i<10;i++){const h=hash(seed*5+i+Math.floor(lit*24)),x2=x+(h-.5)*Lc*2.4,y2=y+Lc*.4+hash(seed+i*7)*Lc*2.2*lit+i*3;if(y2>b[1]+Lc*2)continue;const rr=Math.max(mk*.6,Wc*.35)*(0.6+h*.6),r2=rough(circ(x2,y2,rr,rr*.6,6,h*3),seed+i,.3,1);body(r2,c,0)}}};

  // coin (round, square hole): key rim, gold body, a raised inner rim cut to paper, the square hole cut through
  // (holeInk, default paper) with its own rim, four stamped "character" marks round the hole, shade cuts on one half.
  P.coin=(cx,cy,r,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'a',seed=o.seed??1,st=stage(p),h=r*.3,mk=MK(r*2);
    const G=geo(`coin|${cx}|${cy}|${r}|${seed}`,()=>{const ring=rough(circ(cx,cy,r,r,48),seed,.45,1.8),hole=rough([[cx-h,cy-h],[cx+h,cy-h],[cx+h,cy+h],[cx-h,cy+h]],seed+1,.25,1.2),hr=h+Math.max(.9*mk,r*.12);
      const rim=arcPts(cx,cy,r*.8,0,Math.PI*2,40),marks=[];const ga=r*.58;
      for(let k=0;k<4;k++){const a=k*Math.PI/2-Math.PI/2,x=cx+Math.cos(a)*ga,y=cy+Math.sin(a)*ga,nx=-Math.sin(a),ny=Math.cos(a),d=r*.11;
        marks.push([x-nx*d,y-ny*d,x+nx*d,y+ny*d,.55*mk,'key',0]);marks.push([x-Math.cos(a)*d*.8,y-Math.sin(a)*d*.8,x+Math.cos(a)*d*.8,y+Math.sin(a)*d*.8,.5*mk,'key',.3])}
      const sh=[];for(let k=0;k<4;k++){const a=.1+k*.32,x=cx+Math.cos(a)*r*.9,y=cy+Math.sin(a)*r*.9;sh.push([x,y,x-Math.cos(a)*r*.16,y-Math.sin(a)*r*.16,.5*mk,'key',0])}
      return{ring,hole,hr,rim,marks,sh}});
    wipe([cx,cy],-.6,r+3,st.ink,seed,()=>body(G.ring,c,1.6));
    if(st.cut>0){g.save();g.clip(ringPath(G.ring));const m=Math.max(2,Math.ceil(G.rim.length*cl(st.cut*1.5)));BP.cutAlong(G.rim.slice(0,m),.42*mk,'paper',.15);
      const hq=cl(st.cut*1.6-.2);if(hq>0){const s=G.hr*ss(hq);g.fillStyle=ink('key');g.fillRect(cx-s,cy-s,s*2,s*2);g.save();g.translate(cx,cy);g.scale(ss(hq),ss(hq));g.translate(-cx,-cy);g.fillStyle=ink(o.holeInk||'paper');g.fill(ringPath(G.hole));g.restore()}
      cuts(G.marks,cl(st.cut*1.4-.4));cuts(G.sh,cl(st.cut*1.3-.3));g.restore()}};

  // doufang: the diamond-set square paper pasted on doors at New Year, with 福 (fu, good fortune). (cx,cy) centre, s =
  // half-diagonal. Red body, key rim, a gold inner border cut along it, the character as carved relief strokes in
  // charInk (default key). fu:false leaves the panel empty (to hang something else there), upside:true = 倒福 (fortune
  // has arrived). progress: inked, border cut, then the character stroke by stroke in writing order.
  const FU=[[[.17,.04],[.23,.15]],[[.05,.3],[.3,.3],[.07,.63]],[[.19,.44],[.19,.97]],[[.23,.56],[.34,.67]],[[.47,.08],[.96,.08]],
    [[.55,.18],[.55,.39]],[[.55,.18],[.88,.18],[.88,.39]],[[.55,.38],[.88,.38]],[[.5,.5],[.5,.97]],[[.5,.5],[.94,.5],[.94,.97]],[[.72,.5],[.72,.96]],[[.5,.73],[.94,.73]],[[.5,.96],[.94,.96]]];
  P.doufang=(cx,cy,s,o={})=>{const p=o.progress??1;if(p<=0)return;const c=o.ink||'b',bi=o.borderInk||'a',ci=o.charInk||'key',seed=o.seed??1,st=stage(p),mk=MK(s*2);
    const G=geo(`dou|${cx}|${cy}|${s}|${seed}|${o.upside?1:0}`,()=>{const ring=rough([[cx,cy-s],[cx+s,cy],[cx,cy+s],[cx-s,cy]],seed,.7,2),bd=[],i=s*.84;
      for(let k=0;k<=4;k++){const a=-Math.PI/2+k*Math.PI/2;bd.push([cx+Math.cos(a)*i,cy+Math.sin(a)*i])}
      const half=s*.4,sg=o.upside?-1:1,strokes=FU.map(st=>resample(st.flatMap((q,j)=>{if(!j)return[q];const a=st[j-1],R=[];for(let k=1;k<=8;k++)R.push([mix(a[0],q[0],k/8),mix(a[1],q[1],k/8)]);return R}),.02)
        .map(([x,y])=>[cx+sg*(x-.5)*2*half,cy+sg*(y-.5)*2*half]));return{ring,bd,strokes}});
    wipe([cx,cy],-Math.PI/4,s+4,st.ink,seed,()=>body(G.ring,c,1.8));
    if(st.cut>0){g.save();g.clip(ringPath(G.ring));const m=Math.max(2,Math.ceil(G.bd.length*cl(st.cut*2)));if(cl(st.cut*2)>0){const B=resample(G.bd.flatMap((q,j)=>{if(!j)return[q];const a=G.bd[j-1],R=[];for(let k=1;k<=12;k++)R.push([mix(a[0],q[0],k/12),mix(a[1],q[1],k/12)]);return R}),2);
        const mm=Math.max(2,Math.ceil(B.length*cl(st.cut*2)));g.save();g.lineJoin='round';g.lineCap='round';g.strokeStyle=ink(bi);g.lineWidth=Math.max(.7*mk,s*.035);g.beginPath();B.slice(0,mm).forEach((q,j)=>g[j?'lineTo':'moveTo'](...q));g.stroke();g.restore()}
      g.restore();
      if(o.fu!==false){const n=G.strokes.length,lw=Math.max(1.05*mk,s*.075);g.save();g.lineJoin='round';g.lineCap='round';G.strokes.forEach((S,i)=>{const q=cl((st.cut-.15-i/n*.6)/.22);if(q<=0)return;const m2=Math.max(2,Math.ceil(S.length*q));
          g.strokeStyle=ink(ci);g.lineWidth=lw*(1+(hash(seed+i)-.5)*.16);g.beginPath();S.slice(0,m2).forEach((q2,j)=>g[j?'lineTo':'moveTo'](q2[0]+(vn(j*.4,seed+i)-.5)*lw*.18,q2[1]+(vn(j*.4,seed+i+9)-.5)*lw*.18));g.stroke()});g.restore()}}};
  return P}

// attach to every BlockPrint instance
const Base=window.BlockPrint;if(!Base)throw new Error('load blockprint.js before blockprint-props.js');
window.BlockPrint=function(canvas,opts){const BP=Base(canvas,opts);BP.props=makeProps(BP);return BP};
Object.assign(window.BlockPrint,Base);window.BlockPrint.makeProps=makeProps;
})();
