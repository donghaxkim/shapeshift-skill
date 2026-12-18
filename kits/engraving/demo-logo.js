// Engraving kit · any logo. The plain mark turned into an engraved mark: flat logo → damp paper → the burin opens the
// solid into contour lines that run parallel to the mark's own edges (lit like a raised relief, light from the upper
// left), an echo of lines round the outline and into the holes (its cast shadow), a ruled vignette ground knocked out
// round the mark, and a ruled border. Hold. A tarlatan wipe takes the ornament off and the lines swell back to the flat
// logo. Thin-stroke marks (L.strokeWidth < 16) keep their strokes solid and are engraved around instead.
(function(){
const NAME=window.LOGO_NAME;
const BR={ // brand inks and grounds per test logo; any other logo falls back to its own L.color / L.background
  mercury:{paper:'#f4f5f9',key:'#272735',a:'#4a4d66',flatPaper:'#f4f5f9',ground:.36},
  exa:{paper:'#1018EB',key:'#ffffff',a:'#9aa0ff',flatPaper:'#1018EB'},
  whop:{paper:'#f8f3ea',key:'#FA4616',a:'#141212',flatPaper:'#ffffff',ground:.22},
}[NAME]||{};
const L=Logo(window.LOGO),F=Engraving.form(L),FO=Engraving.form(L,{outer:true,res:1});
const T=6,C=document.getElementById('c');
const key=BR.key||L.color||'#1c1916',paper=BR.paper||L.background||'#f1e6cc';
const E=Engraving(C,{paper,inks:{key,a:BR.a||key},flat:{paper:BR.flatPaper||L.background||'#ffffff',key},plate:[24,24,476,476]});
const cl=x=>x<0?0:x>1?1:x,ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)},win=(t,a,b,c,d)=>ss((t-a)/(b-a))*(1-ss((t-c)/(d-c))),mix=(a,b,k)=>a+(b-a)*k;
const hexL=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));return(.3*v[0]+.59*v[1]+.11*v[2])/255};
const light=hexL(key)>hexL(paper);   // a light mark on a dark/brand ground (Exa)
const sw=L.strokeWidth,thin=sw<16,sp=thin?1.9:Math.max(1.8,Math.min(2.5,sw/12));
const [bx0,by0,bx1,by1]=L.box,cx=(bx0+bx1)/2,cy=(by0+by1)/2,bh=by1-by0;
const Lx=-.62,Ly=-.78;                                   // toward the light (upper left)
const HALO=light?Math.min(10,sw*.35):thin?Math.min(16,sw*1.6):Math.min(16,sw*.45),GAP=thin?1.6:1.4,nH=Math.max(3,Math.round(HALO/sp));
const KO=HALO+7;                                           // ground knocked out this far round the mark
const rx=Math.min(214,Math.max(bx1-bx0,by1-by0)/2+58),ry=rx;
function draw(t){t=((t%T)+T)%T;
  const k=win(t,.5,1.0,5.3,5.85);
  const open=cl((t-.85)/1.25),halo=cl((t-1.4)/1.0),ground=cl((t-1.15)/1.5),frame=cl((t-1.0)/1.2);
  const wipe=cl((t-4.15)/1.1),front=wipe*1.4-.2;
  const swell=(x,y)=>wipe<=0?0:ss(((front-(x+y)/1000))/.18);
  const op=y=>cl((open*1.25-(y-by0)/bh)/.25);
  E.begin();
  const wipePoly=wipe>0?[[-10,(front*1000)+10],[(front*1000)+10,-10],[600,-10],[600,600],[-10,600]]:null;
  const W=f=>wipePoly?E.clip(wipePoly,f):f();
  // ruled vignette ground: horizontal lines in the second ink, tone falling off toward an oval, broken (tapered)
  // where they meet the knock-out round the mark
  if(k>0&&ground>0)W(()=>{const f=()=>E.rule([[0,0],[500,0],[500,500],[0,500]],{angle:0,spacing:2.3,ink:'a',seed:21,step:1.6,ends:3,
      tone:(x,y)=>{const r=Math.hypot((x-cx)/rx,(y-cy)/ry);const v=(BR.ground??(light?.32:.27))*(1-ss((r-.8)/.2));return v*ss((FO.d(x,y)-KO)/5)},
      cut:s=>cl(ground*1.6-Math.abs(s-.5)*1.2)});
    if(ground>=1)E.cached('ground',f);else f()});
  // ruled border: a heavy rule and a hairline, drawn on
  if(k>0&&frame>0)W(()=>{const R=(m,w,i)=>{const P=[[m,m],[500-m,m],[500-m,500-m],[m,500-m]];E.outline(P,w,i,frame)};R(42,.9,'a');R(48,.28,'a')});
  // echo lines round the outline and into the holes: the mark's cast shadow, heavier down-right, fading outward
  if(k>0&&halo>0)W(()=>E.contours(F,{levels:Array.from({length:nH},(_,j)=>GAP+sp*(j+.5)),spacing:sp,seed:9,ends:3,
      tone:(x,y,d,nx,ny)=>{const sh=cl(.5-.62*(nx*Lx+ny*Ly)*(light?-1:1)),f=1-(d-GAP)/(HALO+sp);return (thin?.62:light?.4:.55)*Math.pow(cl(f),1.3)*(.08+.92*sh)},
      cut:(s,P,d)=>cl(halo*1.6-(d-GAP)/HALO*.6)}));
  // the mark. Thick marks: contour hatching inside, parallel to the edges, lit like a raised relief.
  // The solid underlay stays wherever the lines are meant to be merged (not yet opened / already swollen back).
  const g=E.g;g.save();g.clip(L.path,'evenodd');
  if(thin||open<1){const y0=thin?-10:by0+bh*open*1.25+1;E.fill([[0,y0],[500,y0],[500,500],[0,500]],'key')}
  if(!thin&&wipe>0){const f=(front-.17)*1000;E.fill([[-10,-10],[f+10,-10],[-10,f+10]],'key')}
  if(!thin&&k>0)E.contours(F,{from:-90,to:0,spacing:sp,seed:3,ends:2.5,
    tone:(x,y,d,nx,ny)=>{const lit=(nx*Lx+ny*Ly)*(light?-1:1),depth=cl(-d/(sw*.5));
      const v=(light?.64:.56)-.34*lit-.1*depth+.1*(1-depth)*(lit<0?1:0);return Math.max(swell(x,y),mix(1,cl(v),ss(op(y))))}});
  g.restore();
  // the keyline holds the exact silhouette: every outer edge and every hole
  if(k>0)E.keyline(F,thin?.45:.55,'key',thin?1:cl(open*3));
  E.print(t,{k,wipe});
}
let now=0;window.__setT=t=>{now=t;draw(t)};
function size(){E.resize(Math.min(1400,Math.round(C.clientWidth*Math.min(2,devicePixelRatio||1))));draw(now)}
size();addEventListener('resize',size);
if(!location.search.includes('still')){let t0;requestAnimationFrame(function f(n){t0??=n;draw(Math.floor((n-t0)/1000*24)/24);requestAnimationFrame(f)})}
})();
