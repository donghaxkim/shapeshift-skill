// Shared 6 s timeline for any logo (used by demo-logo.html, test-*.html and demo-vercel.html).
//   DitherLogoDemo(canvas, L, {palette, medium, prompt, curvature, bloom, res})   → sets window.__setT, runs unless ?still
// 0–0.5 s flat logo; the screen comes on and the picture resolves coarse → fine out of static; light swings across:
// thick marks are shaded inside by Atkinson dither (keyline keeps the exact silhouette), every mark casts a dithered
// shadow/glow on the ground; 3.65–4.65 s a scanline wipe into ASCII text mode (glyph aura that follows the logo's
// contours, knocked-out glyphs inside thick marks); wipe back, coarsen, settle into the flat logo.
window.DitherLogoDemo=function(C,L,o={}){
  const T=6,pal=o.palette||Dither.logoPalette(L);
  const D=Dither(C,{res:270,medium:o.medium||'crt',curvature:o.curvature??.05,mask:0,bloom:o.bloom??.16,fps:12,outside:o.outside||'#0c0d0d',palette:pal,scan:o.scan??.45});
  const info=D.useLogo(L,{res:o.res||'auto'});
  window.__logoInfo={res:info.res,thin:info.thin,strokePx:+info.strokePx.toFixed(1),topologyOk:info.topologyOk};
  const cl=x=>x<0?0:x>1?1:x,ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)},win=(t,a,b,c,d)=>ss((t-a)/(b-a))*(1-ss((t-c)/(d-c)));
  function scene(shade,lightA,aura){
    D.begin('bg');
    if(shade>0)D.radial(250,250,200,380,0,.10*shade);          // faint vignette: sparse dots in the corners
    if(aura>0)D.logoAura(.75*aura,26);                          // text mode: a glyph aura around the mark
    if(shade>0)D.logoShadow(lightA,(info.thin?.72:.55)*shade,(info.thin?17:13)*shade,5); // dithered shadow cast away from the light
    if(info.thin||shade<=0)D.logoFill('fg');else D.logoShade(lightA,1-.42*shade,1);
  }
  function draw(t){t=((t%T)+T)%T;
    const k=win(t,.5,1.0,5.35,5.85),fine=win(t,.65,1.45,4.95,5.6),shade=win(t,1.45,2.15,4.3,4.9);
    const lightA=Math.PI*(1.15+.7*ss((t-1.3)/3.2));             // light from upper-left swinging to upper-right
    scene(shade,lightA,0);
    const lv=[8,4,2,1],blk=lv[Math.min(3,Math.floor(fine*3.999))],fr=Math.floor(t*12);
    const noise=blk===1?(1-ss((t-1.0)/.5))*.12*(t<3?1:0):0;
    D.dither({method:'atkinson',block:blk,noise,frame:fr});
    if(blk===1&&k>.05)D.logoClip({moat:3});
    let wipe=-1;
    if(t>=3.65&&t<4.95){
      const wi=cl((t-3.65)/.3),wo=cl((t-4.6)/.3);
      const lock=(c,r)=>{const l=3.8+r*.012+D.hash(c*7.7+r*3.1)*.35;return cl((l-t)/.3)};
      const before=new Uint8Array(D.screen());scene(shade,lightA,1);
      D.logoAscii({cell:[5,8],ramp:" .:-=+*%#@",scramble:lock,frame:fr,gamma:.9});
      if(o.prompt){const typed=cl((t-3.95)/.45)*o.prompt.length;D.type(o.prompt,3,2,typed,t)}
      const S=D.screen(),R=D.res(),yIn=Math.floor(wi*R),yOut=Math.floor(wo*R);
      for(let y=0;y<R;y++){if(y>=yIn||y<yOut)for(let x=0;x<R;x++)S[y*R+x]=before[y*R+x]}
      if(wi<1)wipe=wi;else if(wo>0&&wo<1)wipe=wo;
    }
    D.display(t,{k,wipe});
  }
  let now=0;window.__setT=t=>{now=t;draw(t)};
  function size(){D.resize(Math.min(1400,Math.round(C.clientWidth*Math.min(2,devicePixelRatio||1))));draw(now)}
  size();addEventListener('resize',size);
  if(!location.search.includes('still')){let t0;requestAnimationFrame(function f(n){t0??=n;draw(Math.floor((n-t0)/1000*12)/12);requestAnimationFrame(f)})}
  return D;
};
// brand grounds for the test logos (the loader only knows a background when the SVG had one)
window.DITHER_BRANDS={mercury:{bg:'#f4f5f9'},exa:{},whop:{bg:'#141212'}};
