// Shared body of demo-logo.html and test-*.html: the plain logo goes from flat into riso print and back (6 s loop).
// 0–0.4 flat; 0.4–0.9 the mark turns to riso ink on stock; 1.0–2.2 accent plates feed through the drum one by one;
// hold (sheets boil at 10 fps); 4.4–5.0 accent dots shrink away; 5.2–5.7 back to the flat logo.
const T=6,C=document.getElementById('c');
const P=Riso.logo(C,Logo(window.LOGO));
document.body.style.background=P.plan.mode==='knockout'?window.LOGO.background:'#fff';
const ss=x=>{x=x<0?0:x>1?1:x;return x*x*x*(x*(6*x-15)+10)},io=(t,a,b)=>ss((t-a)/(b-a));
function draw(t){t=((t%T)+T)%T;
  P.draw(t,{k:io(t,.4,.9)*(1-io(t,5.2,5.7)),enter:(t-1)/1.2,leave:(t-4.4)/.6});}
let now=0;window.__setT=t=>{now=t;draw(t)};
function size(){P.R.resize(Math.min(1400,Math.round(C.clientWidth*Math.min(2,devicePixelRatio||1))));draw(now)}
size();addEventListener('resize',size);
if(!location.search.includes('still')){let t0;requestAnimationFrame(function f(n){t0??=n;draw(Math.floor((n-t0)/1000*24)/24);requestAnimationFrame(f)})}
