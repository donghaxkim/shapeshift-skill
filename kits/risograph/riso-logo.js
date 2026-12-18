// Risograph kit — any logo. Separates a Logo (../logo/logo.js) into riso plates the way a riso designer would, from
// the brand's own colours, and prints it. Load after riso.js and logo.js.
//
// const P = Riso.logo(canvas, Logo(window.LOGO), {mark, ground, paper, accent, shadow, thin})
// P.draw(t, {k, enter, leave})   k: 0 flat logo .. 1 riso print; enter 0..1 feeds the accent plates in one by one;
//                                leave 0..1 shrinks their dots away again. P.R is the underlying Riso (P.R.resize(n)).
// P.plan                         what it chose: {mode:'knockout'|'ink', thin, inks, paper}
//
// Separation rules (all overridable through opts):
//   light mark on a coloured ground (e.g. white on blue)  → 'knockout': the ground is a solid plate of the brand
//       colour with the mark knocked out, so the mark is bare paper. It prints inside a paper margin (riso can't
//       bleed), with the plate's dots opening up toward the bottom. One plate defines the mark, so misregistration
//       can never close a thin white stroke.
//   dark or coloured mark                                 → 'ink': the mark is a solid plate in the brand colour on
//       off-white stock; a light accent prints a halftone pool behind it; a thick mark also gets an off-set
//       line-screen shadow in a second ink (knocked out of the mark, so register slips show as slivers).
//   thin strokes (L.strokeWidth < thin, default 40)       → the mark stays one solid plate (never screened), its drum
//       sits almost in register (reg .25), no shadow; tone lives only around it.
(function(){
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const toHex=c=>'#'+c.map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
const lum=h=>{const c=hex(h);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const sat=h=>{const c=hex(h);return Math.max(...c)-Math.min(...c)};
const mixHex=(a,b,k)=>toHex(hex(a).map((x,i)=>x+(hex(b)[i]-x)*k));
const warm=h=>{const[r,g,b]=hex(h);return r>b+.15};
const cl=x=>x<0?0:x>1?1:x,ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)};
// riso house inks
const INK={yellow:'#ffe800',fpink:'#ff48b0',blue:'#0078bf',cornflower:'#62a8e5',teal:'#00838a',black:'#1d1d22'};

Riso.logo=function(canvas,L,o={}){
  const mark=o.mark||L.color||'#000',ground=o.ground||L.background||null;
  const thin=L.strokeWidth<(o.thin??40);
  const knockout=!!ground&&lum(mark)>lum(ground)+.25;
  const STOCK='#f2ede1';
  let inks,paper,flat={};
  if(knockout){
    paper=o.paper||mixHex(mark,STOCK,.55);          // the mark is the paper: the light mark colour, warmed to stock
    inks={ground};flat={ground};
  }else{
    paper=o.paper||(ground&&lum(ground)>.8?mixHex(ground,STOCK,.55):STOCK);
    const acc=o.accent||(warm(mark)?INK.yellow:sat(mark)<.15?INK.cornflower:INK.fpink);
    inks={tint:acc,mark};flat={mark};
    if(!thin&&o.shadow!==false)inks.shadow=o.shadow||(warm(mark)?INK.blue:INK.black);
  }
  const R=Riso(canvas,Object.assign({paper,inks,flat,angles:{tint:15,mark:0,shadow:75,ground:45},
    reg:thin?{mark:.25}:{}},o.riso||{}));
  const [x0,y0,x1,y1]=L.box,cx=(x0+x1)/2,cy=(y0+y1)/2,ext=Math.max(x1-x0,y1-y0);
  const sl=(w,dx,dy)=>[dx*(1-w)*(1-w),dy*(1-w)*(1-w)];
  const rect=m=>[[m,m],[500-m,m],[500-m,500-m],[m,500-m]];
  // the shadow: the mark shifted down-right by a fraction of its own stroke weight
  const sh=Math.max(5,Math.min(14,L.strokeWidth*.22));
  const shadowPath=new Path2D();shadowPath.addPath(L.path,new DOMMatrix().translate(sh,sh));
  const draw=(t,a={})=>{
    const k=a.k??1,en=a.enter??1,lv=a.leave??0;
    const e1=ss(en/.6),e2=ss((en-.4)/.6),out=1-ss(lv);
    R.begin();
    const wipe={},slide={};
    if(knockout){
      // ground plate: solid brand colour inside a paper margin, dots opening toward the foot, mark knocked out
      const m=22*k,tone=e1*out;
      R.ramp(rect(m),'ground',[250,y1-40,1],[250,500-m,1-.34*tone],'dot');
      R.knock(L.path,'ground');
    }else{
      // tint: a halftone pool behind the mark (dots largest at the centre, fading out past the mark)
      const r0=ext*.62;
      R.pool(rect(0),'tint',[cx,cy,0,.62*e1*out],[r0,0],'dot');
      wipe.tint=Math.min(1,en/.6+.001)*(lv>=1?0:1);slide.tint=sl(e1,-9,11);
      // the mark: solid brand ink; a thick mark eases to heavy dots at its foot (thin marks stay solid)
      if(thin)R.fill(L.path,'mark',1);
      else R.ramp(L.path,'mark',[cx,y0,1],[cx,y1,1-.2*k],'dot');
      if(inks.shadow){
        R.fill(shadowPath,'shadow',.55*e2*out,'line');R.knock(L.path,'shadow');
        wipe.shadow=cl((en-.4)/.6);slide.shadow=sl(e2,12,-8);
      }
    }
    R.print(t,{k,wipe,slide});
  };
  return {R,draw,plan:{mode:knockout?'knockout':'ink',thin,inks,paper}};
};
})();
