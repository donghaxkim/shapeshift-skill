// Shared helpers for every script that drives a browser (shoot.mjs, export_svg.py, foley_score.py).
//   import {chromium, launch, fileUrl} from './pw.mjs';
// Playwright is looked for, in order:
//   1. $PLAYWRIGHT_PATH (a node_modules folder that holds playwright, or the playwright package folder itself)
//   2. <skill root>/node_modules   (`npm install` in the skill folder; found from this file, not from the cwd)
//   3. <cwd>/node_modules
//   4. the global npm root (`npm root -g`, i.e. `npm install -g playwright`)
//   5. /opt/npm-tools/node_modules (some sandboxes)
// If none has it, or Chromium was never downloaded, it exits with one message that says how to fix it.
import {createRequire} from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import {execSync} from 'node:child_process'; import {fileURLToPath, pathToFileURL} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const req = createRequire(import.meta.url);
const HOW = `Install it once in the skill folder (${root}):\n` +
  `    npm install                      # installs playwright from package.json\n` +
  `    npx playwright install chromium  # downloads the browser it drives\n` +
  `or point PLAYWRIGHT_PATH at a node_modules folder that already holds playwright.`;
function fail(msg) { console.error(`${msg}\n${HOW}`); process.exit(1); }

// candidate folders; npm root -g is only asked for when the cheaper ones miss (it takes ~0.3 s)
function* candidates() {
  if (process.env.PLAYWRIGHT_PATH) yield ['PLAYWRIGHT_PATH', process.env.PLAYWRIGHT_PATH];
  yield ['skill folder', path.join(root, 'node_modules')];
  yield ['current folder', path.join(process.cwd(), 'node_modules')];
  let g = null; try { g = execSync('npm root -g', {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000}).trim(); } catch (e) {}
  if (g) yield ['global npm', g];
  yield ['sandbox', '/opt/npm-tools/node_modules'];
}
function tryDir(dir) {
  for (const p of [path.join(dir, 'playwright'), dir]) {           // a node_modules folder, or the package folder itself
    if (!fs.existsSync(path.join(p, 'package.json'))) continue;
    try { const m = req(p); if (m && m.chromium) return m; } catch (e) {}
  }
  return null;
}
export let found = null;                                            // {where, dir}: which candidate supplied playwright
function load() {
  const tried = [];
  for (const [label, dir] of candidates()) {
    const m = tryDir(dir); if (m) { found = {where: label, dir}; return m; }
    if (label === 'PLAYWRIGHT_PATH') console.error(`warning: PLAYWRIGHT_PATH=${dir} holds no playwright; looking elsewhere`);
    tried.push(`  ${label}: ${dir}`);
  }
  fail(`Playwright was not found. Looked in:\n${tried.join('\n')}`);
}
export const playwright = load();
export const chromium = playwright.chromium;

// chromium.launch() with a clear message when the browser binary is missing
export async function launch(opts = {}) {
  try { return await chromium.launch(opts); }
  catch (e) {
    const m = String(e && e.message || e);
    if (/Executable doesn't exist|playwright install|browserType\.launch/i.test(m))
      fail(`Playwright is installed but could not start Chromium:\n  ${m.split('\n')[0]}`);
    throw e;
  }
}

// page path (may carry ?query and #hash, e.g. demo-logo.html?logo=name) -> file:// URL with `still` added
export function fileUrl(page) {
  const m = page.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);
  return pathToFileURL(path.resolve(m[1])).href + (m[2] ? m[2] + '&still' : '?still') + (m[3] || '');
}
