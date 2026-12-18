// Ink brush kit: occasion pieces, painted with the kit's own marks only (IB.stroke, IB.dot, IB.wash, IB.lift).
// Load after inkbrush.js. Every InkBrush instance then has IB.props:
//   P.fir(pts,o)              a bough along a path: one stem stroke, side shoots, needles as quick flicks either side
//   P.firTree(x,base,h,o)     a whole fir: pale wash body, trunk, drooping side-loaded tiers top-down, needle flicks,
//                             o.snow: snow caps lifted out of each tier (reserved paper)
//   P.holly(x,y,s,o)          spiky leaves (each half one side-loaded stroke along the spiky edge, paper midrib left)
//                             + a berry cluster (o.berries count, 0 = none)
//   P.berries(x,y,n,r,o)      vermilion dabs, each with a blotted highlight
//   P.star(x,y,r,o)           o.points 5 | 8, o.style 'solid' (pressed petals from the centre) | 'rayed' (flicked rays)
//   P.snow(box,o)             falling snow: spatter lifted out of ink. o.wash lays the grey sky first (so the paper
//                             can show through as flakes); o.t + o.fall drift the flakes down; o.avoid(x,y) keeps clear
//   P.sky(box,o)              a grey winter sky in broad wet strokes from the ground up (snow can then be lifted out)
//   P.drift(pts,o)            snow line: a wet grey stroke whose firm belly is the drift's edge (snow = paper below it)
//   P.cord(a,b,o)             hanging cord (one thin sagging stroke) · P.ribbon(pts,o) a wide loaded band
//   P.bow(x,y,s,o)            two loop strokes, two tails, a pressed knot
//   P.bauble(x,y,r,o)         cap (one short blunt stroke), hook (a fine curl); o.ball paints the ball as an enso
//   P.heart(x,y,s,o)          two strokes from the dip to the point
//   P.leaf(x,y,len,ang,o)     one boneless stroke that swells and tapers, plus a fine vein · P.clover(x,y,s,o)
//   Lunar New Year: P.lantern(x,y,r,o) round palace lantern (ribs, caps, cord, tassel; o.rot sways it, o.body:false
//   paints only ribs/caps/tassel over your own body) · P.tassel(x,y,len,o) · P.plum(pts,o) branch + 5-petal flowers
//   · P.firecrackers(x,y,len,o) · P.coin(x,y,r,o) square hole · P.doufang(x,y,s,o) diamond-set 福 panel
// Common options: p (0..1 draw-on: strokes land in painting order at brush speed), seed, tone, ink ('sumi'|'seal'),
// water, dry, fade (multiplies tone and water, for cross-fades). Colours come from the instance palette (ink, seal).
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
// resample a polyline by arc length: returns {at(u) -> [x,y], tan(u) -> [tx,ty], len}
function track(pts){const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const T=L[L.length-1]||1;
  const at=u=>{const s=cl(u)*T;let j=0;while(j<pts.length-2&&L[j+1]<s)j++;const k=(s-L[j])/((L[j+1]-L[j])||1);return[mix(pts[j][0],pts[j+1][0],k),mix(pts[j][1],pts[j+1][1],k)]};
  const tan=u=>{const a=at(Math.max(0,u-.02)),b=at(Math.min(1,u+.02)),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
  return{at,tan,len:T}}
function install(IB){
  const bt=(p,a,b)=>IB.brushT(p,a,b), F=o=>o.fade??1;
  const P={bold:1};
  // Mark rule (kits/README.md "Marks that hold at thumbnail"): mark(S) = bold × max(500/84, S/16) units. In sumi-e the
  // mark is the stroke: no stroke is narrower than .5 mark (needle flicks, veins, cords, hooks), flicks along a bough
  // are at least .9 mark apart and 2.2 marks long, and lifted snow is at least .45 mark across. Fewer, fuller strokes,
  // the way a painter simplifies a small motif. bold 0 = the old fine brushwork.
  P.mark=(S=0)=>P.bold*Math.max(6,S/16);const MK=P.mark;
  const S=(pts,o,extra)=>{const q=Object.assign({},extra);q.w=Math.max(q.w??20,.5*MK());if(q.p===undefined||q.p>0){const f=F(o);q.tone=(q.tone??1)*f;q.water=(q.water??.35)*f;IB.stroke(pts,q)}};

  // FIR BOUGH along a path. o: size (needle length, default 10), w (stem width), shoots (side shoots, default 2),
  // density (needles per unit of needle length, default 1), p, seed, tone, dry
  P.fir=(pts,o={})=>{const p=o.p??1,sd=o.seed??1,sz=Math.max(o.size??10,2.2*MK()),tr=track(pts),tone=o.tone??1,ink=o.ink;
    const branches=[{tr,u0:0,len:tr.len,w:o.w??sz*.42,sd,t0:0}];
    const ns=o.shoots??2;for(let i=0;i<ns;i++){const u=.25+.5*(i+.5)/ns+(hash(sd+i*3)-.5)*.08,b=tr.at(u),t=tr.tan(u),dir=(i%2?1:-1)*(o.flip?-1:1),a=Math.atan2(t[1],t[0])+dir*(.55+.2*hash(sd+i)),l=tr.len*(.3+.12*hash(sd+i*5))*(1-u*.5);
      const e=[b[0]+Math.cos(a)*l,b[1]+Math.sin(a)*l],m=[mix(b[0],e[0],.5)-Math.sin(a)*l*.06*dir,mix(b[1],e[1],.5)+Math.cos(a)*l*.06*dir];
      branches.push({tr:track([b,m,e]),pts:[b,m,e],len:l,w:(o.w??sz*.42)*.6,sd:sd*7+i*13,t0:.18+.5*u})}
    // stems first (the bough's line), then the needles flicked along them from base to tip
    branches.forEach((br,bi)=>{const a=br.t0*.6,pp=bt(p,a,a+.3);if(pp>0)S(br.pts||pts,o,{p:pp,w:br.w,start:'blunt',end:'taper',dry:o.dry??.45,tone,water:.35,pressMin:.35,seed:br.sd,ink,noPool:true})});
    branches.forEach((br,bi)=>{const step=Math.max(sz*.42/(o.density??1),.9*MK()),n=Math.max(3,Math.floor(br.len/step));
      for(let i=0;i<n;i++){const u=(i+.6)/n,b=br.tr.at(u),t=br.tr.tan(u),ta=1-.55*Math.pow(u,1.6),base=Math.atan2(t[1],t[0]);
        for(const side of[-1,1]){const h=hash(br.sd*31+i*7+side),ang=base+side*(.95+.35*h),l=sz*ta*(.75+.45*hash(br.sd*17+i+side*3)),
          bx=b[0]+t[0]*sz*.08,by=b[1]+t[1]*sz*.08,cv=side*.18;
          const q=[[bx,by],[bx+Math.cos(ang-cv)*l*.5,by+Math.sin(ang-cv)*l*.5],[bx+Math.cos(ang)*l,by+Math.sin(ang)*l]];
          const a=.3+br.t0*.5+u*.45*(1-br.t0*.5)+(side>0?.03:0),pp=bt(p,a,a+.14);
          if(pp>0)S(q,o,{p:pp,w:sz*.2*(.8+.4*h),start:'blunt',end:'flick',dry:.3+.35*hash(br.sd+i*5),tone:tone*(.78+.22*h),water:.3,pressMin:.15,streak:.5,seed:br.sd*97+i*5+side,ink,noPool:true})}}})};

  // WHOLE FIR TREE standing on base (y), tip at base-h. o: width (default .72h), tiers (default 6), snow (0..1),
  // wash (tone of the pale body, default .2; 0 = none), star (draw a star on top: {r, ink, points}), p, seed
  P.firTree=(x,base,h,o={})=>{const p=o.p??1,sd=o.seed??1,W=(o.width??h*.72)/2,n=o.tiers??6,top=base-h,tone=o.tone??1;
    const lean=o.lean??0,cx=y=>x+lean*cl((base-y)/h);const tiers=[];for(let i=0;i<n;i++){const k=(i+1)/n,y=top+h*(.06+.82*Math.pow(i/n,1.05))+h*.04,hw=W*(.22+.78*k)*(.92+.16*hash(sd+i*7)),dr=h*(.04+.035*k);tiers.push({y,hw,dr,k,sd:sd*11+i*17,x:cx(y)})}
    const wp=bt(p,0,.12);
    if((o.wash??.2)>0&&wp>0){const body=[[cx(top),top+h*.02]];tiers.forEach(t=>body.push([t.x+t.hw*.98,t.y+t.dr]));{const lt=tiers[n-1];body.push([lt.x+lt.hw*.5,lt.y+lt.dr+h*.05],[lt.x-lt.hw*.5,lt.y+lt.dr+h*.05])}tiers.slice().reverse().forEach(t=>body.push([t.x-t.hw*.98,t.y+t.dr]));
      IB.wash(body,{seed:sd+3,tone:(o.wash??.2)*wp*F(o),water:.9*F(o)})}
    const trp=bt(p,.05,.22);if(trp>0)S([[cx(top),top+h*.03],[cx(top+h*.55)+h*.004,top+h*.55],[x-h*.003,base+h*.02]],o,{p:trp,w:Math.max(2.4,h*.035),start:'sharp',end:'blunt',dry:.4,tone,water:.4,pressMin:.55,seed:sd+71});
    tiers.forEach((t,i)=>{const a=.18+.62*i/n,d=.62/n*1.4,wt=Math.max(4,h/n*(.9+.25*t.k));
      const x=t.x;for(const s of[-1,1]){const j=(hash(t.sd+s)-.5)*h*.012,ex=x+s*t.hw,pts=[[x-s*1,t.y-wt*.25],[mix(x,ex,.5),t.y+t.dr*.3+j],[ex,t.y+t.dr]];
        const pp=bt(p,a+(s>0?d*.25:0),a+d+(s>0?d*.25:0));
        if(pp>0)S(pts,o,{p:pp,w:wt*(o.tierW??1),side:s<0?1:-1,start:o.boughStart??'sharp',end:'taper',dry:o.dry??.55,tone:tone*(i%2?.9:1),water:.35,pressMin:.32,streak:.65,seed:t.sd+(s>0?2:1)});
        // needle tips flicked down-and-out at the bough's end
        for(let q=0;q<3;q++){const ang=(s<0?Math.PI*.78:Math.PI*.22)+(q-1)*.32*s+(hash(t.sd*3+q+s)-.5)*.2,l=wt*(.55+.35*hash(t.sd*7+q+s)),bx=ex-s*q*wt*.5,by=t.y+t.dr-q*wt*.1;
          const np=bt(p,a+d*.7+q*.03,a+d*1.15+q*.03);if(np>0)S([[bx,by],[bx+Math.cos(ang)*l*.5,by+Math.sin(ang)*l*.5],[bx+Math.cos(ang)*l,by+Math.sin(ang)*l]],o,{p:np,w:Math.max(1.4,wt*.28),start:'blunt',end:'flick',dry:.35,tone:tone*.9,water:.3,pressMin:.2,seed:t.sd*13+q+s*5,noPool:true})}}});
    // snow caps: the paper is lifted back along the top of each tier, a soft wandering band
    const sn=(o.snow??0)*cl((p-.82)/.16);
    if(sn>0)IB.lift(g=>{tiers.forEach((t,i)=>{const wt=Math.max(4,h/n*(.9+.25*t.k))*(o.tierW??1),x=t.x;for(const s of[-1,1]){g.beginPath();const m=14;
        for(let k=0;k<=m;k++){const u=k/m,xx=mix(x+s*wt*.4,x+s*t.hw*.92,u),yy=mix(t.y-wt*.25,t.y+t.dr,Math.pow(u,1.6))+wt*.02+(hash(t.sd*5+k)-.5)*wt*.12;g[k?'lineTo':'moveTo'](xx,yy)}
        for(let k=m;k>=0;k--){const u=k/m,xx=mix(x+s*wt*.4,x+s*t.hw*.92,u),yy=mix(t.y-wt*.25,t.y+t.dr,Math.pow(u,1.6))+wt*.02+wt*(o.capW??1)*(.22+.24*Math.sin(u*Math.PI))*(.6+.6*hash(t.sd*9+k+s));g.lineTo(xx,yy)}g.fill()}})},sn*.92);
    if(o.star){const r=o.star.r??h*.13;P.star(cx(top),top-r*.55,r,Object.assign({p:cl((p-.86)/.14),seed:sd+5,fade:F(o)},o.star))}};

  // HOLLY: leaves around (x,y), size s = leaf length. o.leaves (2|3), o.angle, o.berries (count, default 3)
  P.leafHolly=(x,y,len,ang,o={})=>{const p=o.p??1,sd=o.seed??1,wd=len*.18,sp=o.spikes??4,c=Math.cos(ang),s=Math.sin(ang),loc=(u,v)=>[x+c*u*len-s*v,y+s*u*len+c*v];
    [-1,1].forEach((side,hi)=>{const e=[loc(0,0)];for(let i=0;i<sp;i++){const u0=.06+.9*i/sp,u1=.06+.9*(i+1)/sp,env=u=>Math.pow(Math.sin(Math.PI*Math.min(1,u*1.03)),.8)*wd;
        e.push(loc(mix(u0,u1,.35),side*env(mix(u0,u1,.35))*.62),loc(mix(u0,u1,.62),side*env(mix(u0,u1,.62))*.7),loc(u1+.015,side*env(u1)*1.4))}e.push(loc(1.06,0));
      const pp=bt(p,hi*.42,hi*.42+.55);if(pp>0)S(e,o,{p:pp,w:wd*.7,side:-side,start:'sharp',end:'taper',dry:o.dry??.35,tone:(o.tone??1)*(hi?.72:1),water:.45,pressMin:.55,streak:.45,seed:sd*5+hi,ink:o.ink,noPool:true})});
    // the midrib is the paper left between the two halves; a fine dark vein only at the base
    const vp=bt(p,.85,1);if(vp>0)S([loc(-.08,0),loc(.25,0)],o,{p:vp,w:1.4,start:'blunt',end:'taper',tone:o.tone??1,dry:.2,seed:sd+9,noPool:true})};
  P.berries=(x,y,n,r,o={})=>{const p=o.p??1,sd=o.seed??1,pos=[];for(let i=0;i<n;i++){const a=i*2.4+hash(sd+i)*.8,d=i?r*(1.15+.35*hash(sd*3+i)):0;pos.push([x+Math.cos(a)*d,y+Math.sin(a)*d*.9])}
    pos.forEach((b,i)=>{const pp=cl((p-i/n*.7)/.3);if(pp<=0)return;const rr=r*(.85+.3*hash(sd*7+i))*(.6+.4*pp);
      // a dab: the loaded tip pressed and turned once
      IB.dot(b[0],b[1],rr,{tone:(o.tone??1)*F(o),water:.55*F(o),seed:sd*13+i,ink:o.ink??'seal'});
      S([[b[0]-rr*.55,b[1]+rr*.2],[b[0],b[1]-rr*.35],[b[0]+rr*.55,b[1]+rr*.15]],o,{w:rr*1.3,start:'blunt',end:'blunt',dry:.15,tone:.5,water:.5,seed:sd*17+i,ink:o.ink??'seal',noPool:true});
      if(pp>.9)IB.lift(g=>{g.beginPath();g.ellipse(b[0]-rr*.32,b[1]-rr*.34,rr*.26,rr*.18,-.6,0,7);g.fill()},.8)});
    const sp=bt(p,.55,1);if(sp>0&&o.stem!==false)pos.slice(1).forEach((b,i)=>S([[x,y-r*1.5],[b[0],b[1]-r*.5]],o,{p:sp,w:1.1,start:'sharp',end:'taper',tone:.8,dry:.3,seed:sd*23+i,noPool:true}))};
  P.holly=(x,y,s,o={})=>{const p=o.p??1,sd=o.seed??1,n=o.leaves??3,a0=o.angle??-Math.PI/2,spread=o.spread??(n>2?1.05:1.4);
    for(let i=0;i<n;i++){const a=a0+(i-(n-1)/2)*spread+(hash(sd+i)-.5)*.15+Math.PI;const lp=cl((p-i*.18)/.5);
      if(lp>0)P.leafHolly(x,y,s*(.9+.2*hash(sd*3+i)),a,Object.assign({},o,{p:lp,seed:sd*7+i}))}
    const nb=o.berries??3;if(nb)P.berries(x,y,nb,s*.14,Object.assign({},o,{p:cl((p-.6)/.4),seed:sd+31,stem:false,tone:o.berryTone??1,ink:o.berryInk??'seal'}))};

  // STAR. solid: pressed petals from the centre out (5 or 8 points; for 8 the diagonals are shorter). rayed: fine
  // flicked rays of two lengths round a pressed dot.
  P.star=(x,y,r,o={})=>{const p=o.p??1,sd=o.seed??1,n=o.points??5,ink=o.ink??'seal',rot=(o.rot??0)-Math.PI/2;
    if((o.style??'solid')==='rayed'){const m=o.rays??12;for(let i=0;i<m;i++){const a=rot+i/m*Math.PI*2+(hash(sd+i)-.5)*.08,l=r*(i%2?.62:1)*(.9+.2*hash(sd*3+i)),a0=bt(p,i/m*.6,i/m*.6+.4);
        if(a0>0)S([[x+Math.cos(a)*r*.18,y+Math.sin(a)*r*.18],[x+Math.cos(a)*l*.6,y+Math.sin(a)*l*.6],[x+Math.cos(a)*l,y+Math.sin(a)*l]],o,{p:a0,w:r*.13,start:'blunt',end:'taper',dry:.35,tone:o.tone??1,ink,seed:sd*7+i,noPool:true})}
      if(p>.05)IB.dot(x,y,r*.17*cl(p*3),{tone:(o.tone??1)*F(o),water:.5*F(o),ink,seed:sd});return}
    for(let i=0;i<n;i++){const a=rot+i/n*Math.PI*2,l=r*(n===8&&i%2?.58:1),a0=bt(p,i/n*.75,i/n*.75+.3),w=r*(n===8?.42:.62)*(n===8&&i%2?.75:1);
      if(a0>0)S([[x-Math.cos(a)*r*.06,y-Math.sin(a)*r*.06],[x+Math.cos(a)*l*.45,y+Math.sin(a)*l*.45],[x+Math.cos(a)*l,y+Math.sin(a)*l]],o,{p:a0,w,start:'blunt',end:'taper',dry:o.dry??.28,tone:o.tone??1,water:.4,ink,pressMin:0,seed:sd*7+i,noPool:true,
        press:u=>u<.12?.85+u:Math.pow(1-(u-.12)/.88,1.05)})}};

  // SNOW. box [x0,y0,x1,y1]. Flakes are spatter lifted out of whatever ink is there (paper showing through), so with
  // nothing under them they don't show: o.wash (tone) lays the grey winter sky first. p: spatter lands in 3 flicks.
  P.snow=(box,o={})=>{const p=o.p??1,sd=o.seed??1,[x0,y0,x1,y1]=box,Wd=x1-x0,Ht=y1-y0,n=o.count??Math.round(Wd*Ht/900),r=Math.max(o.r??2.2,.45*MK()/2*1.6),t=o.t??0,fall=o.fall??0;
    if(o.wash){const wp=cl(p/.25);if(wp>0){const top=o.washTop??y0;IB.wash(o.ground?[[x0,top],[x1,top],...o.ground.slice().sort((a,b)=>b[0]-a[0])]:[[x0,top],[x1,top],[x1,y1],[x0,y1]],{seed:sd+7,tone:o.wash*wp*F(o),water:.85*F(o),amp:3})}}
    const amt=o.amount??1;if(amt<=0)return;
    IB.lift(g=>{for(let i=0;i<n;i++){const burst=i%3,bp=cl((p-.3-burst*.2)/.15);if(bp<=0)continue;const h=hash(sd*13+i),hx=hash(sd*7+i*3.1),hy=hash(sd*29+i*1.7);
        const rr=r*(h<.7?.35+.5*h:.9+1.1*h)*(o.wind?1:1),x=x0+hx*Wd+Math.sin(t*.9+i)*r*1.5,y=y0+((hy*Ht+fall*t*(.6+.6*h))%Ht+Ht)%Ht;
        if(o.avoid&&o.avoid(x,y))continue;g.beginPath();const m=9;for(let k=0;k<m;k++){const a=k/m*Math.PI*2,q=rr*(1+.25*(hash(i*13+k)-.5));g[k?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q*.9)}g.fill();
        if(h>.8){g.beginPath();g.arc(x+rr*2.2*(hash(i+5)-.5)*2,y+rr*2*(hash(i+9)-.5)*2,rr*.3,0,7);g.fill()}}},amt);};
  // SKY: the grey winter sky as a sumi painter lays it: broad, very wet horizontal strokes from the ground line up,
  // each paler than the one below, with ragged dry-brush ends. box [x0,y0,x1,y1]; y1 is the ground (snow line).
  // Flakes then come from P.snow(box,{...}) (lifted out of this wash). o.bands (default 3), o.tone (default .3),
  // o.shape 'cloud' (soft top edge, a vignette; default) | 'band' (full width, give a box past the frame for full bleed)
  P.sky=(box,o={})=>{const p=o.p??1,sd=o.seed??1,[x0,y0,x1,y1]=box,W=x1-x0,H=y1-y0,tone=o.tone??.3,n=o.bands??3;
    // one very wet wash with a cloud-soft top edge (the body of the sky)...
    const wp=bt(p,0,.5);if(wp>0){const band=o.shape==='band',poly=[[x0+(band?0:W*.02),y1]];for(let i=0;i<=24;i++){const u=i/24,e=band?1:Math.pow(Math.max(0,1-Math.pow(2*u-1,6)),.5),
        nz=band?1:.78+.22*IB.noise(u*5+sd,sd);poly.push([x0+u*W,y1-H*e*nz*Math.min(1,wp*1.6)])}poly.push([x1-(band?0:W*.02),y1]);
      IB.wash(poly,{seed:sd+3,tone:tone*.6*F(o),water:.9*F(o),amp:3.5})}
    // ...then a few broad wet strokes darkening it toward the ground, so the snow line below reads as bright paper
    for(let i=0;i<n;i++){const y=y1-H*(.06+.16*i),a=.3+i*.15,pp=bt(p,a,a+.4);if(pp<=0)continue;const jx=(hash(sd+i)-.5)*W*.12,dir=i%2?-1:1,ov=o.shape==='band'?-W*.08:W*.04,xa=dir>0?x0+ov+jx:x1-ov+jx,xb=dir>0?x1-ov*2:x0+ov*2;
      S([[xa,y],[mix(xa,xb,.5),y+(hash(sd*5+i)-.5)*6],[xb,y+(hash(sd*7+i)-.5)*5]],o,{p:pp,w:H*.2,start:'sharp',end:'taper',dry:.3,
        tone:tone*(.75-.18*i),water:.95,body:1,streak:.2,pressMin:.3,seed:sd*11+i,noPool:true})}};
  P.drift=(pts,o={})=>{const p=o.p??1;S(pts,o,{p:bt(p,0,1),w:o.w??26,side:o.up===false?1:-1,start:'sharp',end:'taper',dry:o.dry??.2,tone:o.tone??.32,water:.9,body:1,streak:.15,pressMin:.5,seed:o.seed??1,noPool:true})};

  // CORD, RIBBON, BOW, BAUBLE
  P.cord=(a,b,o={})=>{const sag=o.sag??Math.hypot(b[0]-a[0],b[1]-a[1])*.12,m=[(a[0]+b[0])/2,(a[1]+b[1])/2+sag];
    S([a,[mix(a[0],m[0],.5),mix(a[1],m[1],.5)+sag*.25],m,[mix(m[0],b[0],.5),mix(m[1],b[1],.5)+sag*.25],b],o,{p:bt(o.p??1,0,1),w:o.w??1.8,start:'blunt',end:'blunt',dry:o.dry??.3,tone:o.tone??1,ink:o.ink,pressMin:.7,seed:o.seed??1,noPool:true})};
  P.ribbon=(pts,o={})=>S(pts,o,{p:bt(o.p??1,0,1),w:o.w??14,start:'blunt',end:'blunt',dry:o.dry??.5,tone:o.tone??1,ink:o.ink??'seal',water:.4,pressMin:.8,streak:.6,seed:o.seed??1});
  P.bow=(x,y,s,o={})=>{const p=o.p??1,sd=o.seed??1,ink=o.ink??'seal';
    [-1,1].forEach((d,i)=>{const lp=bt(p,i*.25,i*.25+.4);if(lp>0)S([[x,y],[x+d*s*.35,y-s*.38],[x+d*s*.62,y-s*.12],[x+d*s*.45,y+s*.12],[x+d*s*.08,y+s*.02]],o,{p:lp,w:s*.17,start:'blunt',end:'taper',dry:.45,ink,water:.4,pressMin:.35,seed:sd*3+i});
      const tp=bt(p,.55+i*.15,.85+i*.15);if(tp>0)S([[x,y+s*.04],[x+d*s*.16,y+s*.35],[x+d*s*.3,y+s*.62]],o,{p:tp,w:s*.15,start:'blunt',end:'flick',dry:.5,ink,water:.4,pressMin:.3,seed:sd*5+i})});
    if(p>.45)IB.dot(x,y,s*.1*cl((p-.45)*4),{tone:F(o),water:.5*F(o),ink,seed:sd})};
  P.bauble=(x,y,r,o={})=>{const p=o.p??1,sd=o.seed??1,cy=y-r*.98;
    if(o.ball){const bp=bt(p,0,.5);if(bp>0)IB.enso(x,y,r,Object.assign({p:bp,seed:sd+3,w:r*.2,tone:F(o),water:.4*F(o),a0:-1.2,sweep:6.15},o.ball===true?{}:o.ball))}
    const cp=bt(p,.45,.7);if(cp>0)S([[x-r*.2,cy],[x+r*.2,cy+r*.01]],o,{p:cp,w:r*.2,start:'blunt',end:'blunt',dry:.25,tone:o.tone??1,pressMin:.9,seed:sd+5});
    const hp=bt(p,.65,1);if(hp>0)S([[x,cy-r*.08],[x+r*.04,cy-r*.26],[x-r*.12,cy-r*.36],[x-r*.15,cy-r*.22]],o,{p:hp,w:r*.06,start:'blunt',end:'taper',dry:.2,tone:o.tone??1,pressMin:.6,seed:sd+7,noPool:true})};

  // HEART, LEAF, CLOVER (other occasions)
  P.heart=(x,y,s,o={})=>{const p=o.p??1,sd=o.seed??1;[-1,1].forEach((d,i)=>{const hp=bt(p,i*.35,i*.35+.6);
    if(hp>0)S([[x,y-s*.18],[x+d*s*.22,y-s*.47],[x+d*s*.5,y-s*.33],[x+d*s*.42,y+s*.02],[x+d*s*.06,y+s*.42],[x,y+s*.5]],o,{p:hp,w:s*(o.wide??.22),start:'blunt',end:'taper',dry:o.dry??.4,ink:o.ink??'seal',water:.4,pressMin:.25,side:o.filled?d:0,seed:sd*3+i})})};
  P.leaf=(x,y,len,ang,o={})=>{const p=o.p??1,sd=o.seed??1,c=Math.cos(ang),s=Math.sin(ang),b=o.bend??.08,loc=(u,v)=>[x+c*u*len-s*v*len,y+s*u*len+c*v*len];
    S([loc(0,0),loc(.35,b),loc(.7,b*.8),loc(1,0)],o,{p:bt(p,0,.7),w:len*(o.wide??.36),start:'sharp',end:'taper',dry:o.dry??.3,water:.5,tone:o.tone??.85,ink:o.ink,seed:sd,noPool:true,
      press:u=>Math.pow(Math.sin(Math.PI*Math.min(1,u*1.02+.02)),.75)});
    const vp=bt(p,.65,1);if(vp>0&&o.vein!==false)S([loc(-.1,0),loc(.4,b*.9),loc(.8,b*.6)],o,{p:vp,w:1.3,start:'blunt',end:'taper',dry:.25,tone:1,ink:o.ink,seed:sd+3,noPool:true})};
  P.clover=(x,y,s,o={})=>{const p=o.p??1,sd=o.seed??1;S([[x,y],[x+s*.08,y+s*.45],[x+s*.02,y+s*.9]],o,{p:bt(p,0,.25),w:2.2,start:'blunt',end:'taper',dry:.3,tone:o.tone??1,seed:sd+1,noPool:true});
    for(let i=0;i<(o.leaves??3);i++){const a=-Math.PI/2+(i-((o.leaves??3)-1)/2)*(Math.PI*2/(o.leaves??3)),lp=cl((p-.2-i*.2)/.4);
      if(lp>0)[-.33,.33].forEach((d,k)=>P.leaf(x,y,s*.5,a+d,Object.assign({},o,{p:lp,seed:sd*7+i*2+k,wide:.62,vein:false,bend:d>0?-.05:.05})))}};

  // ---- LUNAR NEW YEAR pieces. Red is the seal-paste channel (o.ink 'seal'), so the lantern, tassel, crackers and
  // panel take the instance's seal colour; ribs, caps, cords, branches and characters are sumi. Each piece obeys the
  // mark rule (no stroke under .5 mark) and draws on with p in painting order at brush speed.
  // o.rot (rad) swings a hanging piece about its hang point (lantern, tassel, firecrackers): a slow sway for a live hold.
  const rotAbout=(cx,cy,a)=>{const c=Math.cos(a),s=Math.sin(a);return q=>{const dx=q[0]-cx,dy=q[1]-cy,r=[cx+c*dx-s*dy,cy+s*dx+c*dy];if(q.length>2)r.push(q[2]);return r}};
  const T=(f,pts)=>pts.map(f);

  // TASSEL hanging from (x,y), length len: a pressed knot, a binding band, then strands flicked downward. o.swing
  // (rad) bends the strands with lag (the free ends trail), o.strands (default from the mark rule), o.ink ('seal').
  P.tassel=(x,y,len,o={})=>{const p=o.p??1,sd=o.seed??1,ink=o.ink??'seal',f=rotAbout(x,y,o.rot??0),sw=o.swing??0,mk=MK(len),
      n=o.strands??Math.max(3,Math.min(7,Math.round(len*.3/(.9*mk)))),wS=Math.max(.5*mk,len*.055);
    const kp=bt(p,0,.2);if(kp>0)IB.dot(...f([x,y+len*.07]),Math.max(.6*mk,len*.085)*(.5+.5*kp),{tone:F(o),water:.5*F(o),ink,seed:sd});
    const bp=bt(p,.15,.35);if(bp>0)S(T(f,[[x-len*.08,y+len*.2],[x+len*.08,y+len*.205]]),o,{p:bp,w:Math.max(.7*mk,len*.1),start:'blunt',end:'blunt',dry:.2,ink,water:.4,pressMin:.9,seed:sd+3,noPool:true});
    for(let i=0;i<n;i++){const u=n>1?i/(n-1)-.5:0,a=.3+.6*i/n,pp=bt(p,a,a+.3);if(pp<=0)continue;const x0=x+u*len*.1,y0=y+len*.24,ex=x+u*len*.26+sw*len*.55,ey=y+len*(.96+.04*hash(sd+i))-Math.abs(sw)*len*.12;
      S(T(f,[[x0,y0],[mix(x0,ex,.45)+sw*len*.08,mix(y0,ey,.5)],[ex,ey]]),o,{p:pp,w:wS*(.85+.3*hash(sd*5+i)),start:'blunt',end:'flick',dry:.3+.3*hash(sd*3+i),ink,water:.35,pressMin:.4,streak:.5,seed:sd*11+i,noPool:true})}};

  // ROUND PALACE LANTERN centred (x,y), half-width r. Hangs on a cord of length o.cord (default .55r) from its hang
  // point; o.rot sways it about that point. Painted as a painter would: a pale red wash, then the body in vertical
  // red strokes between the ribs (each segment one stroke that swells with the lantern's width), sumi ribs along the
  // meridians, the top and bottom caps as broad blunt bands, the cord, then the tassel.
  // o.body:false skips the red body (paint ribs, caps, cord and tassel over a body you drew, e.g. a logo's circle).
  // o.only: ['cord','body','ribs','caps','tassel'] paints just those (e.g. the body inside IB.trim(circle), the rest outside).
  // o.ribs (default 5 inner ribs), o.squash (height / width, default .9), o.tassel (length; 0 = none).
  // o.segW (<1 leaves paper between the red body segments so sumi ribs on it stay black: the shader lays seal paste over
  // sumi, so ribs painted over red go brown; use with bodyWash:false), o.ribW (rib width x, default 1), o.ribDry, o.cap (cap size x, default 1; ~.5 on a logo dot so the circle stays a circle).
  P.lantern=(x,y,r,o={})=>{const p=o.p??1,sd=o.seed??1,mk=MK(2*r),h=2*r*(o.squash??.9),top=y-h/2,bot=y+h/2,cord=o.cord??r*.55,hx=x,hy=top-r*.06-cord,f=rotAbout(hx,hy,o.rot??0);
    const on=k=>!o.only||o.only.includes(k),cw=r*.42,v0=.5-Math.sqrt(Math.max(0,1-(cw/r)**2))/2,hw=v=>r*Math.sqrt(Math.max(0,1-(2*v-1)**2)),nr=o.ribs??5,body=o.body!==false;
    const mer=(fr,w)=>{const pts=[];for(let i=0;i<=12;i++){const v=mix(v0,1-v0,i/12);pts.push([x+fr*hw(v),top+v*h,w?w(v):undefined].filter(q=>q!==undefined))}return T(f,pts)};
    const cp=bt(p,0,.12);if(cp>0&&cord>0&&on('cord'))S(T(f,[[hx,hy],[hx,top-r*.05]]),o,{p:cp,w:.55*mk,start:'blunt',end:'blunt',dry:.25,water:.3,pressMin:.85,seed:sd+1,noPool:true});
    if(body&&on('body')){const wp=bt(p,.06,.2);if(wp>0&&o.bodyWash!==false){const el=[];for(let i=0;i<40;i++){const a=i/40*Math.PI*2;el.push(f([x+Math.cos(a)*r*.96,y+Math.sin(a)*h*.47]))}IB.wash(el,{seed:sd+2,tone:.45*wp*F(o),water:.85*F(o),ink:'seal',amp:2})}
      const segs=nr+1;for(let i=0;i<segs;i++){const f0=-1+2*i/segs,f1=-1+2*(i+1)/segs,fc=(f0+f1)/2,a=.12+.36*i/segs,pp=bt(p,a,a+.22);if(pp<=0)continue;
        S(mer(fc,v=>Math.max(.5*mk,(f1-f0)*hw(v)*(o.segW??1.12)+(o.segW?0:2))),o,{p:pp,w:(f1-f0)*r*(o.segW??1.12),start:'blunt',end:'blunt',dry:o.dry??.28,ink:o.bodyInk??'seal',water:.45,tone:.95,pressMin:.85,streak:.35,seed:sd*7+i,noPool:true})}}
    for(let i=0;i<nr;i++){const fr=-1+2*(i+1)/(nr+1),a=.5+.22*i/nr,pp=bt(p,a,a+.2);if(pp>0&&on('ribs'))S(mer(fr),o,{p:pp,w:Math.max(.6*mk,r*.07*(o.ribW??1)),start:'sharp',end:'taper',dry:o.ribDry??.45,tone:(o.ribTone??.85),water:.3,pressMin:.55,streak:.4,seed:sd*13+i,noPool:true})}
    for(const[j,yy]of[[0,top+r*.02],[1,bot-r*.02]]){const pp=bt(p,.7+j*.06,.84+j*.06);if(pp>0&&on('caps'))S(T(f,[[x-cw*1.05*(o.cap??1),yy],[x,yy+(j?1:-1)*r*.015],[x+cw*1.05*(o.cap??1),yy]]),o,{p:pp,w:Math.max(1.1*mk*Math.min(1,o.cap??1),r*.26*(o.cap??1)),start:'blunt',end:'blunt',dry:.35,water:.35,pressMin:.9,seed:sd*17+j,noPool:true})}
    const tl=o.tassel??r*1.15;if(tl>0&&on('tassel')){const b=f([x,bot+r*.08]);P.tassel(b[0],b[1],tl,Object.assign({},o,{p:cl((p-.84)/.16),seed:sd+29,rot:0,swing:o.swing??-(o.rot??0)*1.5}))}};

  // PLUM BLOSSOM (梅): an old dry branch along pts, a twig or two, then five-petal flowers as boneless red dabs with a
  // sumi heart, and buds. o.flowers (count, default from length), o.r (flower radius), o.w (branch width).
  P.plum=(pts,o={})=>{const p=o.p??1,sd=o.seed??1,tr=track(pts),mk=MK(tr.len),bw=o.w??Math.max(1.4*mk,tr.len*.05),fr=o.r??Math.max(1.6*mk,tr.len*.07);
    const bp=bt(p,0,.4);if(bp>0)S(pts,o,{p:bp,w:bw,start:'blunt',end:'flick',dry:o.dry??.62,water:.3,pressMin:.3,streak:.7,seed:sd,noPool:true});
    const tw=[];for(let i=0;i<(o.twigs??2);i++){const u=.35+.35*i+(hash(sd+i)-.5)*.1,b=tr.at(u),t=tr.tan(u),d=i%2?1:-1,a=Math.atan2(t[1],t[0])+d*(.7+.2*hash(sd*3+i)),l=tr.len*(.28-.08*i);
      const e=[b[0]+Math.cos(a)*l,b[1]+Math.sin(a)*l];tw.push(e);const pp=bt(p,.28+i*.08,.5+i*.08);if(pp>0)S([b,[mix(b[0],e[0],.5)+d*l*.06,mix(b[1],e[1],.5)],e],o,{p:pp,w:bw*.5,start:'blunt',end:'taper',dry:.55,water:.3,pressMin:.35,seed:sd*5+i,noPool:true})}
    const n=o.flowers??Math.max(2,Math.round(tr.len/(fr*3.2))),pos=[];for(let i=0;i<n;i++){const u=.18+.78*i/Math.max(1,n-1),b=tr.at(u),t=tr.tan(u),d=i%2?1:-1;pos.push([b[0]-t[1]*bw*.6*d,b[1]+t[0]*bw*.6*d,fr*(.85+.3*hash(sd*7+i))])}
    tw.forEach(e=>pos.push([e[0],e[1],fr*.8]));
    pos.forEach((q,i)=>{const fp=cl((p-.45-.45*i/pos.length)/.18);if(fp<=0)return;const rr=q[2],a0=hash(sd*11+i)*6.28;
      if(i%4===3){IB.dot(q[0],q[1],rr*.42*fp,{tone:F(o),water:.5*F(o),ink:'seal',seed:sd*13+i});return}   // a bud
      for(let k=0;k<5;k++){if(fp<k/5)break;const a=a0+k*Math.PI*2/5;IB.dot(q[0]+Math.cos(a)*rr*.52,q[1]+Math.sin(a)*rr*.52,rr*.46,{tone:.92*F(o),water:.55*F(o),ink:o.petalInk??'seal',seed:sd*17+i*5+k,squash:.95})}
      if(fp>.85){IB.dot(q[0],q[1],Math.max(.3*mk,rr*.2),{tone:F(o),water:.3*F(o),seed:sd*19+i});
        for(let k=0;k<3;k++){const a=a0+.6+k*2.1;S([[q[0],q[1]],[q[0]+Math.cos(a)*rr*.62,q[1]+Math.sin(a)*rr*.62]],o,{w:.5*mk,start:'blunt',end:'flick',dry:.3,water:.25,pressMin:.4,seed:sd*23+i*3+k,noPool:true})}}})};

  // FIRECRACKER STRING (鞭炮) hanging from (x,y), length len: a sumi cord, then crackers paired left/right down it, each
  // one short blunt red stroke (a paper cylinder) with a sumi end cap. o.size (cracker length), o.rot (sway).
  P.firecrackers=(x,y,len,o={})=>{const p=o.p??1,sd=o.seed??1,f=rotAbout(x,y,o.rot??0),mk=MK(len),cl_=o.size??Math.max(2.8*mk,len*.15),cw=Math.max(1.1*mk,cl_*.38),n=Math.max(2,Math.floor(len*.86/(cw*1.15)));
    const cp=bt(p,0,.25);if(cp>0)S(T(f,[[x,y],[x+len*.01,y+len*.5],[x,y+len]]),o,{p:cp,w:.6*mk,start:'blunt',end:'taper',dry:.3,water:.3,pressMin:.8,seed:sd,noPool:true});
    for(let i=0;i<n;i++){const d=i%2?1:-1,yy=y+len*.08+i*(len*.86/n),a=Math.PI/2-d*(.72+.12*hash(sd+i)),ix=x+d*cw*.15,ex=ix+Math.cos(a)*cl_,ey=yy+Math.sin(a)*cl_,s0=.2+.7*i/n,pp=bt(p,s0,s0+.18);if(pp<=0)continue;
      const dx=(ex-ix),dy=(ey-yy),L=Math.hypot(dx,dy);S(T(f,[[ix,yy],[ex,ey]]),o,{p:pp,w:cw,start:'blunt',end:'blunt',dry:.3+.2*hash(sd*3+i),ink:'seal',water:.4,tone:.95,pressMin:.92,streak:.45,seed:sd*7+i,noPool:true});
      if(pp>.95){const c=f([ex-dx/L*cw*.12,ey-dy/L*cw*.12]);S([[c[0]-dy/L*cw*.45,c[1]+dx/L*cw*.45],[c[0]+dy/L*cw*.45,c[1]-dx/L*cw*.45]],o,{w:Math.max(.5*mk,cw*.28),start:'blunt',end:'blunt',dry:.2,water:.3,pressMin:.9,seed:sd*11+i,noPool:true})}}};

  // COIN (round, square hole): a pale wash disc, the rim as one closed stroke, the square hole's rim in four strokes,
  // then the hole lifted back to paper. o.ink ('sumi' | 'seal').
  P.coin=(x,y,r,o={})=>{const p=o.p??1,sd=o.seed??1,mk=MK(2*r),ink=o.ink,a=r*.3;
    const wp=bt(p,0,.2);if(wp>0){const el=[];for(let i=0;i<36;i++){const t=i/36*Math.PI*2;el.push([x+Math.cos(t)*r,y+Math.sin(t)*r])}IB.wash(el,{seed:sd,tone:.38*wp*F(o),water:.8*F(o),ink,amp:1.2})}
    const rp=bt(p,.12,.6);if(rp>0)IB.enso(x,y,r*.92,{p:rp,seed:sd+3,w:Math.max(.8*mk,r*.17),a0:-2.1,sweep:6.6,dry:.45,tone:F(o),water:.35*F(o),ink,drift:0});
    const sq=[[x-a,y-a],[x+a,y-a],[x+a,y+a],[x-a,y+a]];for(let i=0;i<4;i++){const pp=bt(p,.6+i*.08,.72+i*.08);if(pp>0)S([sq[i],sq[(i+1)%4]],o,{p:pp,w:Math.max(.55*mk,r*.12),start:'blunt',end:'blunt',dry:.3,water:.3,ink,pressMin:.85,seed:sd*5+i,noPool:true})}
    const lp=cl((p-.9)/.1);if(lp>0)IB.lift(g=>{g.beginPath();g.rect(x-a*.78,y-a*.78,a*1.56,a*1.56);g.fill()},lp)};

  // 福 PANEL (doufang 斗方): a square of red paper set on its point, laid as a wash plus three broad side-loaded red
  // strokes, then a written character in sumi (o.text, default 福; o.upsideDown: 福倒 = luck has arrived). s = side.
  // The character is set from a CJK serif (o.font) and roughened by the soak pass; it is not brushed stroke by stroke.
  P.doufang=(x,y,s,o={})=>{const p=o.p??1,sd=o.seed??1,d=s/Math.SQRT2,mk=MK(s*1.4),D=[[x,y-d],[x+d,y],[x,y+d],[x-d,y]],ink=o.paperInk??'seal';
    const wp=bt(p,0,.2);if(wp>0)IB.wash(D,{seed:sd,tone:.55*wp*F(o),water:.8*F(o),ink,amp:1.4});
    const strokes=[[D[3],D[0],1],[D[2],D[1],-1],[[mix(D[3][0],D[2][0],.5),mix(D[3][1],D[2][1],.5)],[mix(D[0][0],D[1][0],.5),mix(D[0][1],D[1][1],.5)],0]];
    strokes.forEach(([a,b,sd2],i)=>{const pp=bt(p,.1+i*.14,.32+i*.14);if(pp>0)S([a,b],o,{p:pp,w:s*(sd2?.42:.5),side:sd2,start:'blunt',end:'blunt',dry:.3,ink,water:.45,tone:.95,pressMin:.9,streak:.35,seed:sd*3+i,noPool:true})});
    const gp=cl((p-.58)/.4);if(gp>0)IB.raw((g,col)=>{g.translate(x,y);if(o.upsideDown)g.rotate(Math.PI);g.beginPath();g.rect(-s*.5,-s*.5,s,s*gp*1.05);g.clip();
      const font=`900 ${s*(o.glyph??.62)}px ${o.font??'"Noto Serif CJK SC","Noto Serif CJK JP",serif'}`;g.font=font;g.textAlign='center';g.textBaseline='middle';
      // the red paste is composited over the ink, so the character's ground is cleared of paste first (written on top)
      g.globalCompositeOperation='destination-out';g.fillStyle='#fff';g.fillText(o.text??'福',0,s*.03);g.globalCompositeOperation='destination-over';g.fillStyle='#000';g.fillRect(-s,-s,2*s,2*s);g.globalCompositeOperation='lighter';
      g.fillStyle=col((o.tone??1)*F(o),.35*F(o));g.font=`900 ${s*(o.glyph??.62)}px ${o.font??'"Noto Serif CJK SC","Noto Serif CJK JP",serif'}`;g.textAlign='center';g.textBaseline='middle';g.fillText(o.text??'福',0,s*.03)})};

  IB.props=P;return IB}
const base=window.InkBrush;
window.InkBrush=function(canvas,opts){return install(base(canvas,opts))};
window.InkBrush.install=install;
})();
