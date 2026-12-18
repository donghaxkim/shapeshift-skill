// Block print kit: woodblock / linocut relief printing in code.
// Two parts, like the real craft:
//   1. MARKS  — you carve: draw onto flat ink separations with gouge cuts (BP.cut, BP.carve, BP.rod, BP.bough ...).
//   2. PRESS  — BP.press(t) prints the separations onto paper: per-ink misregistration, patchy coverage,
//               flecks where ink didn't take, rough edges, paper fibre, overprinting inks multiply.
// Units: a 500×500 drawing space, whatever the canvas size. Everything is a pure function of t (seeded).
//
// const BP = BlockPrint(canvas, {paper:'#f3ecdd', inks:{key:'#151416', a:'#db7a40', b:'#dc3321', c:'#4f8066'}});
// BP.clear('key')            fill the block with one ink ('paper' = no ink)
// BP.fill(path2D|pts, ink)   solid shape in an ink
// BP.cut(x0,y0,x1,y1,w,ink,bow)      one push of the gouge (thin → swell → lift out)
// BP.carve(shape, opts)      clear rows of gouge cuts inside a shape: texture and tone (see below)
// BP.rod(p,q,r,id,opts)      a cylinder (stalk, straw, branch) with highlight and shading cuts
// BP.bough(pts,opts)         a fir bough: spine + paired needles, each needle one cut
// BP.line(pts,w,ink)         a smooth inked line with a dark keyline under it (cord, ribbon)
// BP.press(t,{k,jitterFps}) print. k = 0 shows the clean digital separations, 1 = full print (animate it to
//                            go from the original flat logo into print and back).
(function(){
const cl=x=>x<0?0:x>1?1:x, mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const x=Math.sin(i*127.1+3.7)*43758.5;return x-Math.floor(x)};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
// separations: each ink is one pure channel combination of the offscreen canvas
const CODE={paper:'#000',key:'#f00',a:'#0f0',b:'#00f',c:'#0ff'};

const VS='attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D m;uniform float k,s,reg,grainAmt;
uniform vec3 P,K,A,B,Cc;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){p=mat2(.8,.6,-.6,.8)*p;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return v(p)*.5+v(p*2.1+7.)*.3+v(p*4.3+3.)*.2;}
vec4 inks(vec2 q){vec3 c=texture2D(m,q).rgb;float g=min(c.g,c.b);return vec4(c.r,c.g-g,c.b-g,g);}
void main(){vec2 q=u*500.;vec2 w=vec2(fb(q*.22+s*17.),fb(q*.22+40.+s*11.))-.5;vec2 d=(w*1.5+(vec2(v(q*1.3+s),v(q*1.3+9.+s))-.5)*.55)/500.*k;
 float R=reg*k/500.;
 float kk=inks(u+d).r, a1=inks(u+d+vec2(.75,-.45)*R).g, b1=inks(u+d+vec2(-.5,.6)*R).b, c1=inks(u+d+vec2(.5,.7)*R).a;
 vec4 I=vec4(kk,a1,b1,c1);
 float rough=(fb(q*1.7)-.5)*.34*k;vec4 a=smoothstep(.5-.16,.5+.16,I+rough*step(.02,I));a=mix(I,a,k);
 float grain=fb(q*2.6+3.),fleck=smoothstep(.80,.88,v(mat2(.83,.56,-.56,.83)*q*1.25+11.))*smoothstep(.5,.72,fb(mat2(.6,.8,-.8,.6)*q*.045+2.)),roll=fb(q*vec2(.035,.012)+5.);
 a.r*=1.-k*(fleck*.75*grainAmt);a.gba*=1.-k*(smoothstep(.6,.8,grain)*.3*grainAmt);
 float fib=fb(q*vec2(.9,.14))*.5+fb(q*vec2(.12,1.1)+30.)*.5;vec3 paper=mix(vec3(1),P-(fib-.5)*.05-(h(q*3.)-.5)*.018,k);
 vec3 c=paper;c*=mix(vec3(1),A,a.g);c*=mix(vec3(1),Cc,a.a);c*=mix(vec3(1),B,a.b);
 vec3 blk=mix(vec3(0),K+(roll-.5)*.045+(grain-.5)*.03,k);c=mix(c,blk,a.r);
 float e=(inks(u+d+vec2(1.1)/500.).r-inks(u+d-vec2(1.1)/500.).r)*k;c+=e*.045*(1.-a.r)+max(0.,-e)*.05*a.r;gl_FragColor=vec4(c,1);}`;

window.BlockPrint=function(canvas,opts={}){
  const U=500, M=document.createElement('canvas'), g=M.getContext('2d');
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  const cfg=Object.assign({paper:'#f3ecdd',registration:1,grain:1,jitterFps:8},opts);
  cfg.inks=Object.assign({key:'#151416',a:'#dba040',b:'#dc3321',c:'#4f8066'},opts.inks||{});
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const un=n=>gl.getUniformLocation(pg,n);
  const BP={g,U,ink:n=>CODE[n]||n,cfg};
  BP.resize=(n)=>{canvas.width=canvas.height=M.width=M.height=n;};
  BP.begin=(bg='paper')=>{const q=M.width/U;g.setTransform(q,0,0,q,0,0);g.globalCompositeOperation='source-over';g.fillStyle=BP.ink(bg);g.fillRect(0,0,U,U);};
  BP.clear=BP.begin;
  const toPath=s=>{if(s instanceof Path2D)return s;const p=new Path2D();s.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p};
  BP.path=toPath;
  BP.fill=(s,ink)=>{g.fillStyle=BP.ink(ink);g.fill(toPath(s));};
  // one push of the gouge: enters thin, swells, lifts out
  BP.cut=(x0,y0,x1,y1,w,ink='paper',bow=0)=>{const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,mx=mix(x0,x1,.42)+nx*bow,my=mix(y0,y1,.42)+ny*bow;
    g.fillStyle=BP.ink(ink);g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(mx+nx*w,my+ny*w,x1,y1);g.quadraticCurveTo(mx-nx*w,my-ny*w,x0,y0);g.fill()};
  // Carve a shape: rows of gouge cuts that clear ink, the woodcut way of making tone and texture.
  //  angle: cut direction (rad); spacing: row gap; tone(x,y)→0..1 how much ink stays (1 = solid, 0 = cleared);
  //  len: [min,max] cut length; ink: what the cuts reveal ('paper' or another ink); seed; wobble.
  BP.carve=(shape,o={})=>{const p=toPath(shape),ang=o.angle??-.5,sp=o.spacing??5,tone=o.tone||(()=>.6),ink=o.ink||'paper',seed=o.seed||1,
      L0=(o.len||[8,26])[0],L1=(o.len||[8,26])[1],wob=o.wobble??.8,wmax=o.width??sp*.6;
    g.save();g.clip(p);const c=Math.cos(ang),s=Math.sin(ang),R=U*.75;
    for(let r=-R,row=0;r<R;r+=sp,row++){let x=-R+hash(seed*13+row)*L1;while(x<R){const h=hash(seed*7+row*131+Math.floor(x)),l=mix(L0,L1,h);
        const cx=250+c*(x+l/2)-s*r,cy=250+s*(x+l/2)+c*r,tv=cl(tone(cx,cy)),w=wmax*(1-tv)*(.75+h*.5);
        if(w>.25){const x0=250+c*x-s*r,y0=250+s*x+c*r,x1=250+c*(x+l)-s*r,y1=250+s*(x+l)+c*r;BP.cut(x0,y0,x1,y1,w,ink,(h-.5)*wob*2)}
        x+=l+mix(2,7,hash(seed*3+row*17+Math.floor(x)))}}
    g.restore()};
  // Carve the outline: short cuts that follow the edge just inside it (a white keyline)
  BP.edge=(pts,o={})=>{const ink=o.ink||'paper',inset=o.inset??4,w=o.width??1.1,n=pts.length,cx=pts.reduce((a,p)=>a+p[0],0)/n,cy=pts.reduce((a,p)=>a+p[1],0)/n;
    for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(2,Math.round(L/16));
      for(let j=0;j<k;j++){const u0=(j+.12)/k,u1=(j+.88)/k,P=u=>{const x=mix(a[0],b[0],u),y=mix(a[1],b[1],u),dx=cx-x,dy=cy-y,d=Math.hypot(dx,dy);return[x+dx/d*inset,y+dy/d*inset]};
        const p0=P(u0),p1=P(u1);BP.cut(p0[0],p0[1],p1[0],p1[1],w*(.8+hash(i*37+j)*.5),ink,(hash(i*7+j)-.5))}}};
  // smooth inked line with a keyline (cord, ribbon, thread)
  BP.line=(pts,w,ink)=>{g.lineCap='round';g.lineJoin='round';for(const[cc,ww]of[['key',w+2.6],[ink,w]]){g.strokeStyle=BP.ink(cc);g.lineWidth=ww;g.beginPath();g.moveTo(...pts[0]);
      for(let i=1;i<pts.length-1;i+=2)g.quadraticCurveTo(...pts[i],...pts[i+1]);if(pts.length===2)g.lineTo(...pts[1]);g.stroke()}};
  // a rod in 2D: body ink, one long highlight cut, short shading cuts on the dark side. a,b: [x,y]; r: radius.
  BP.rod=(a,b,r,id,o={})=>{const body=o.body||'a',hi=o.hi||'paper',back=!!o.back,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<1||r<.15)return;
    let nx=-dy/L,ny=dx/L;if(nx*-.5+ny*-.86<0){nx=-nx;ny=-ny}const at=(u,o2)=>[mix(a[0],b[0],u)+nx*r*o2,mix(a[1],b[1],u)+ny*r*o2];
    const poly=(g0,c)=>{g.fillStyle=BP.ink(c);g.beginPath();const N=7;for(let i=0;i<=N;i++){const u=i/N,w=1+g0/r+(hash(id*9+i)-.5)*.16,k=at(u,w);g[i?'lineTo':'moveTo'](k[0],k[1])}
      for(let i=N;i>=0;i--){const u=i/N,w=1+g0/r+(hash(id*9+i+40)-.5)*.16,k=at(u,-w);g.lineTo(k[0],k[1])}g.fill()};
    poly(1.7,'key');poly(0,body);
    const n=Math.max(2,Math.round(L/(back?3.6:6.2)));for(let i=0;i<n;i++){const h=hash(id*31+i),u=(i+.2+h*.6)/n,s=at(u,-1.12),d=(back?1.75:.95)+h*.5,e=at(u+(2.6+h*2)/L,-1.12+d);BP.cut(s[0],s[1],e[0],e[1],(.62+h*.35)*Math.min(1,r/3),'key')}
    if(!back){const k=hash(id+5)*.12,s1=at(.05+k,.42),e1=at(.56+k,.5),s2=at(.62+k,.45),e2=at(.93,.4);BP.cut(...s1,...e1,r*.34,hi);BP.cut(...s2,...e2,r*.26,hi)}};
  // fir bough along a polyline: dark spine, needles as single cuts in 'needle' ink, some cut away to paper on top
  BP.bough=(P,o={})=>{const len0=o.len??18,w0=o.width??2,id=o.id??1,needle=o.needle||'c',spine=o.spine||'a',n=P.length;
    const dirAt=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];return Math.atan2(b[1]-a[1],b[0]-a[0])};
    g.lineJoin='round';g.lineCap='round';g.strokeStyle=BP.ink('key');g.lineWidth=w0*2+4;g.beginPath();P.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke();
    for(let i=1;i<n;i++){const u=i/(n-1),a=dirAt(i);for(const sd of[-1,1]){const h=hash(id*97+i*2+sd),h2=hash(id*57+i*3+sd),l=len0*(.86+h*.3)*(1-.5*Math.pow(u,3)),an=a+sd*(.86-.42*u+h2*.16),
        x=P[i][0],y=P[i][1],ex=x+Math.cos(an)*l,ey=y+Math.sin(an)*l+1.5,top=Math.sin(an)<.05;BP.cut(x,y,ex,ey,1.75+h*.5,top&&h2>.35?'paper':needle,sd*1.6)}}
    for(let i=1;i<n;i++){const u=i/(n-1);if(i%5===4)continue;BP.cut(P[i-1][0],P[i-1][1],P[i][0],P[i][1],w0*(1-u*.6),spine)}};
  // print the separations onto paper
  BP.press=(t,o={})=>{const k=o.k??1;gl.viewport(0,0,canvas.width,canvas.height);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,M);
    gl.uniform1f(un('k'),k);gl.uniform1f(un('s'),Math.floor(t*(o.jitterFps??cfg.jitterFps))%4);gl.uniform1f(un('reg'),cfg.registration);gl.uniform1f(un('grainAmt'),cfg.grain);
    gl.uniform3fv(un('P'),hex(cfg.paper));gl.uniform3fv(un('K'),hex(cfg.inks.key));gl.uniform3fv(un('A'),hex(cfg.inks.a));gl.uniform3fv(un('B'),hex(cfg.inks.b));gl.uniform3fv(un('Cc'),hex(cfg.inks.c));
    gl.drawArrays(gl.TRIANGLES,0,3)};
  BP.hash=hash;
  return BP};
})();
