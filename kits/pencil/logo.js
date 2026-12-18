// Shared logo helper for every style kit. Load the data from logo_prep.py (<script src="logo.js">, which sets
// window.LOGO), then:  const L = Logo(window.LOGO)
//   L.path            Path2D of the whole mark (evenodd: holes stay holes). Fill it with ctx.fill(L.path,'evenodd').
//   L.parts[i]        {outer:[[x,y]..], holes:[[[x,y]..]..], path:Path2D, area, box, centroid}  largest first
//   L.box, L.color, L.background, L.strokeWidth (small = thin-line logo: draw along it, don't fill it)
//   L.polys()         every ring (outers and holes) as point lists, for kits whose marks follow edges
//   L.inside(x,y)     point-in-mark test (evenodd), for kits that scatter marks inside the shape
//   L.sample(ring,n)  n points evenly along a ring (for stitching, cutting, tracing along the outline)
// All coordinates are in the kits' 500x500 drawing space.
(function(){
window.Logo=function(D){
  const ring=pts=>{const p=new Path2D();pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  const parts=D.parts.map(P=>{const path=new Path2D();path.addPath(ring(P.outer));P.holes.forEach(h=>path.addPath(ring(h)));
    const xs=P.outer.map(p=>p[0]),ys=P.outer.map(p=>p[1]);
    return Object.assign({},P,{path,box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
      centroid:[xs.reduce((a,b)=>a+b,0)/xs.length,ys.reduce((a,b)=>a+b,0)/ys.length]})});
  const path=new Path2D();parts.forEach(p=>path.addPath(p.path));
  const inRing=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  const polys=()=>parts.flatMap(p=>[p.outer,...p.holes]);
  const inside=(x,y)=>{let c=false;for(const r of polys())if(inRing(x,y,r))c=!c;return c};
  const sample=(r,n)=>{const L=[0];for(let i=1;i<=r.length;i++){const a=r[i-1],b=r[i%r.length];L.push(L[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
    const T=L[L.length-1],out=[];let j=0;for(let k=0;k<n;k++){const s=k/n*T;while(L[j+1]<s)j++;const a=r[j],b=r[(j+1)%r.length],u=(s-L[j])/((L[j+1]-L[j])||1);out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out};
  return {path,parts,box:D.box,color:D.color,background:D.background,strokeWidth:D.strokeWidth,polys,inside,sample,data:D};
};
})();
