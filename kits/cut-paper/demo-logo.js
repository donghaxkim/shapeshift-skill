// Any-logo cut paper demo (no occasion). Needs window.LOGO (from ../logos/<name>/logo.js), logo.js, cutpaper.js.
// Picks a treatment from the logo's stroke width:
//   thin  (strokeWidth < 14, e.g. Mercury): no room for lace inside the strokes. The mark is cut exactly from the
//         brand-coloured sheet and lifted on spacers over two hand-cut mats (the logo grown outward), so it reads as
//         layered card; holes stay holes (they show the mat below).
//   lace  (strokeWidth ≥ 14, Exa, Whop, Vercel): freehand lace (K.lace) cut into the mark inside a solid frame band
//         along every edge (outer edges and holes), over an under-sheet in an accent paper, over the ground card.
(function(){
const NAME=window.LOGO_NAME||'mercury';
const GROUND={mercury:'#f4f5f9',exa:'#1018EB',whop:'#141212'};
const C=document.getElementById('c'),L=Logo(window.LOGO);
const hx=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const mixc=(a,b,t)=>{a=hx(a);b=hx(b);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lum=c=>{const[r,g,b]=hx(c);return(.3*r+.59*g+.11*b)/255};
const mark=L.color,ground=L.background||GROUND[NAME]||'#ece6da';
// paper versions of screen colours: pure white is never paper-white; keep brand hue
const paper=c=>lum(c)>.93?mixc(c,'#efe9dd',.35):c;
const card=paper(ground),ink=paper(mark);
// accent paper seen through the lace / used for mats: contrast with the mark, same family as the brand
const accent=lum(mark)>.6?mixc(ground,'#000000',.38):lum(ground)<.2?mixc(mark,'#ffd36b',.6):mixc(mark,'#ffffff',.6);
const K=CutPaper(C,{card,curl:2.2});
const sw=L.strokeWidth||40,thin=sw<14,medium=!thin&&sw<40;
const F=K.field(L),S=Math.max(.32,Math.min(1.1,sw/58)),frame=Math.max(3.2,Math.min(7,sw*.14));
const br=Math.max(1.3,Math.min(1.8,sw*.06));
// medium strokes: two rows of rice-grain windows running along each stroke (the jianzhi grain line), tiny slits between
const gw=Math.max(2.4,(F.max-1.5-frame-br-.5)/1.12);
const W=thin?[]:medium?K.lace(F,{seed:5,frame,bridge:br,size:S,border:false,bands:[['leaf',gw/.36,.36,'tan']],bandTries:60,passes:[gw*1.6,gw*1.1],types:[['slit',1]],tries:500})
  :K.lace(F,{seed:5,frame,bridge:br,size:S,rings:L.polys(),borderDepth:Math.max(3,Math.min(8.5,(F.max-frame)*.6)),tries:700});
window.__W=W;
let key='';
function build(n){if(key===n)return;key=n;K.begin();
  if(thin){K.layer(0).sheet(L,mixc(card,lum(card)>.5?'#cfd0d8':'#000000',.5),{grow:13});
    K.layer(1).sheet(L,mixc(card,'#ffffff',.6),{grow:5.5});K.layer(2).sheet(L,ink);}
  else{K.layer(0).sheet(L,accent,{grow:-frame*.45});K.layer(2).sheet(L,ink);K.cut(W,n);}}
const T=6,cl=x=>x<0?0:x>1?1:x,ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)},win=(t,a,b,c,d)=>ss((t-a)/(b-a))*(1-ss((t-c)/(d-c)));
const lift=(t,a,b)=>{const x=cl((t-a)/(b-a));return x<1?ss(x)*(1+.06*Math.sin(Math.PI*x)):1};
function draw(t){t=((t%T)+T)%T;const tf=Math.floor(t*12)/12;
  const k=win(t,.5,1.05,5.2,5.75);
  const cutIn=cl((tf-1.05)/1.1),cutOut=cl((tf-4.35)/.75);build(thin?0:Math.round(W.length*cutIn*(1-cutOut)));
  const down=ss((tf-4.0)/.6),f=Math.floor(tf*12);
  const up=[lift(tf,2.0,2.55),lift(tf,2.15,2.75),lift(tf,2.3,2.95)].map(x=>x*(1-down));
  const h=thin?[.5+1.*up[0],1.+3.*up[1],1.6+8.*up[2],0]:[.4+.8*up[0],.9+.5*up[1],1.6+8.5*up[2],0];
  const mv=[0,1,2].map(i=>{const m=Math.abs(lift(tf+1/12,2+i*.15,2.55+i*.2)-lift(tf,2+i*.15,2.55+i*.2))+(down>0&&down<1?.2:0),a=K.hash(f*7+i)-.5,b=K.hash(f*13+i)-.5;return[a*m*1.6,b*m*1.6,0,1]});mv.push([0,0,0,1]);
  const cam=[Math.sin(tf*1.1)*.09,Math.cos(tf*.8)*.06].map(x=>x*up[2]);
  K.light(t,{k,h,move:mv,cam});}
let now=0;window.__setT=t=>{now=t;draw(t)};
function size(){K.resize(Math.min(1400,Math.round(C.clientWidth*Math.min(2,devicePixelRatio||1))));key='';draw(now)}
size();addEventListener('resize',size);
if(!location.search.includes('still')){let t0;requestAnimationFrame(function f(n){t0??=n;draw((n-t0)/1000);requestAnimationFrame(f)})}
})();
