// Film a page that exposes window.__setT(t) (t in seconds). Deterministic: it seeks, never waits in real time.
//   node shoot.mjs page.html sheet out.png 0,0.8,1.2,3.4 [cell=270]   contact sheet (5 per row)
//   node shoot.mjs page.html still out.png 3.4 [size=1080]            one frame
//   node shoot.mjs page.html frames outdir 144 [size=1080] [fps=24]   numbered PNG frames
// Needs Playwright with Chromium. Set PLAYWRIGHT_PATH to the node_modules folder that holds it if require fails.
import {createRequire} from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
function loadPW(){ const tries=[process.env.PLAYWRIGHT_PATH, process.cwd()+'/node_modules/', '/opt/npm-tools/node_modules/'].filter(Boolean);
  for(const p of tries){ try{ return createRequire(p.endsWith('/')?p:p+'/')('playwright'); }catch(e){} }
  try{ return createRequire(import.meta.url)('playwright'); }catch(e){ console.error('Playwright not found: npm i playwright && npx playwright install chromium'); process.exit(1);} }
const {chromium}=loadPW();
const [page,mode,out,arg,sz,fpsArg]=process.argv.slice(2);
if(!page||!mode){ console.error('usage: see header'); process.exit(1); }
// page may carry a query or hash (demo-logo.html?logo=name): kept, with still added
const m=page.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/); const url='file://'+path.resolve(m[1])+(m[2]?m[2]+'&still':'?still')+(m[3]||'');
const b=await chromium.launch(); const set=async(pg,t)=>pg.evaluate(t=>window.__setT(t),t);
const open=async s=>{ const pg=await b.newPage({viewport:{width:s,height:s}});
  pg.on('pageerror',e=>console.error('page error:',e.message)); pg.on('requestfailed',r=>console.error('failed to load:',r.url()));
  await pg.goto(url);
  try{ await pg.waitForFunction(()=>typeof window.__setT==='function',null,{timeout:15000}); }
  catch(e){ console.error('window.__setT never appeared (a script failed to load or threw: see the errors above)'); await b.close(); process.exit(1); }
  return pg; };
if(mode==='frames'){ const s=+(sz||1080), fps=+(fpsArg||24); fs.mkdirSync(out,{recursive:true}); const pg=await open(s);
  for(let f=0;f<+arg;f++){ await set(pg,f/fps); await pg.screenshot({path:`${out}/${String(f).padStart(4,'0')}.png`}); } }
else if(mode==='still'){ const pg=await open(+(sz||1080)); await set(pg,+arg); await pg.screenshot({path:out}); }
else if(mode==='sheet'){ const ts=arg.split(',').map(Number), c=+(sz||270); const pg=await open(c);
  const tmp=fs.mkdtempSync('/tmp/shoot'); const files=[];
  for(const [i,t] of ts.entries()){ await set(pg,t); const p=`${tmp}/${i}.png`; await pg.screenshot({path:p}); files.push(p); }
  execFileSync('python3',[path.join(path.dirname(new URL(import.meta.url).pathname),'tile.py'),out,'5',...files]); }
await b.close(); console.log('ok',out);
