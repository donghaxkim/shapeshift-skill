"""Small shared helpers for the Python scripts: find the tools they call and say how to get them if missing.

    from deps import need, node_js, page_url
"""
import os, re, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

HOW = {
    'node': 'Install Node.js 20+ (https://nodejs.org), then in the skill folder run `npm install` and '
            '`npx playwright install chromium`.',
    'ffmpeg': 'Install ffmpeg and put it on PATH: macOS `brew install ffmpeg`, Ubuntu/Debian `sudo apt install ffmpeg`, '
              'Windows `winget install ffmpeg` (or https://ffmpeg.org/download.html). Or set FFMPEG to its full path.',
}


def need(cmd):
    """Full path of a command line tool, or exit with how to install it. FFMPEG / NODE env vars override."""
    p = os.environ.get(cmd.upper()) or shutil.which(cmd)
    if not p:
        sys.exit(f'{cmd} was not found on PATH. {HOW.get(cmd, "")}')
    return p


def page_url(page):
    """page.html[?query][#hash] -> file:// URL with `still` added to the query (works on Windows paths too)."""
    m = re.match(r'^([^?#]*)(\?[^#]*)?(#.*)?$', page)
    if not os.path.exists(m[1]):
        sys.exit(f'no such page: {m[1]}')
    return Path(m[1]).resolve().as_uri() + ((m[2] + '&still') if m[2] else '?still') + (m[3] or '')


def node_js(body, *args, timeout=600):
    """Run an ES-module snippet with `launch` (Playwright's chromium.launch, found by scripts/pw.mjs) in scope.
    Raises RuntimeError with node's own message (e.g. how to install Playwright) if it fails."""
    js = f"import {{launch}} from {(HERE / 'pw.mjs').as_uri()!r};import fs from 'node:fs';" + body
    r = subprocess.run([need('node'), '--input-type=module', '-e', js, *map(str, args)],
                       capture_output=True, text=True, timeout=timeout)
    if r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip() or f'node exited with {r.returncode}')
    return r.stdout
