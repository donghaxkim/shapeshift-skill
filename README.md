# shapeshift

Your logo, made for the moment.

![shapeshift: logos turned into Christmas, Lunar New Year, Halloween, Valentine's Day and Diwali animations](docs/demo.gif)

shapeshift is an agent skill that turns a company logo into a short looping animation for an occasion: Christmas, Lunar New Year, Halloween, a launch, an anniversary. The logo itself becomes the occasion in a crafted art style (block print, cut paper, embroidery, ink brush and more), holds, and comes home again, delivered as animated HTML, an MP4 with sound and an SVG.

## Install

```
npx skills add donghaxkim/shapeshift-skill
```

This uses the [skills CLI](https://github.com/vercel-labs/skills), which installs into Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode and other agents. Then follow [Requirements and setup](#requirements-and-setup).

### Claude Code

`npx skills add` covers it. To install by hand instead, clone the repo into your skills folder:

```
git clone https://github.com/donghaxkim/shapeshift-skill ~/.claude/skills/shapeshift
```

Invoke it with `/shapeshift`, or just ask for a holiday version of your logo.

### The Claude app

Download `shapeshift.zip` from the [Releases page](https://github.com/donghaxkim/shapeshift-skill/releases) and upload it on the Plugins page (Add, then Upload plugin), with code execution turned on. Don't use GitHub's "Download ZIP": its folder is named `shapeshift-skill-main` and won't upload. In a chat, type `/` to pick the skill, or just ask.

In the Claude app the skill runs in Claude's code sandbox. Filming the MP4 needs Node, Playwright with Chromium, and ffmpeg there, which depends on your plan's network settings and may not be available. If they can't be installed, you still get the animated HTML, and you can film it on your own computer with the scripts. For the full pipeline, use Claude Code or another coding agent.

## Use it with other coding agents

shapeshift follows the open [Agent Skills](https://agentskills.io/specification) format, so it works in any agent that reads `SKILL.md` skills. The same command installs it for one agent or several:

```
npx skills add donghaxkim/shapeshift-skill -a codex -a cursor -a gemini-cli
```

Leave out `-a` to choose from a list, and add `-g` to install for your user instead of the current project. Most agents share `.agents/skills/shapeshift`; Claude Code uses `.claude/skills/shapeshift`. If you clone by hand, name the folder `shapeshift`, not `shapeshift-skill`: agents only load a skill whose folder matches its name.

| Agent | `-a` name | How to start it |
|---|---|---|
| Claude Code | `claude-code` | `/shapeshift ...`, or just ask |
| Codex | `codex` | `$shapeshift ...`, or pick it from `/skills` |
| Cursor (Grok Build) | `cursor` | `/shapeshift ...` in Agent chat, or just ask |
| GitHub Copilot (CLI, VS Code) | `github-copilot` | `/shapeshift ...`, or just ask |
| Gemini CLI | `gemini-cli` | Ask for a holiday version of your logo, then approve the skill when Gemini asks to activate it |
| OpenCode | `opencode` | `@shapeshift ...`, or just ask |
| Windsurf (Devin Desktop) | `windsurf` | `@shapeshift ...` in Cascade, or just ask |
| Amp | `amp` | Just ask, or command palette, then "skill: invoke" |
| Goose | `goose` | "Use the shapeshift skill to ...", or `/skills shapeshift` in the CLI |

The requirements are the same in every agent; see [Requirements and setup](#requirements-and-setup). In Codex, the default sandbox has no network and can't write to `.agents/`, so run the setup commands in your own terminal or turn on `sandbox_workspace_write.network_access`.

## Requirements and setup

The skill runs local scripts to film, check and encode the animation. Run these once, in your own terminal, in the folder where the skill was installed: for example `.agents/skills/shapeshift` in your project, `~/.agents/skills/shapeshift` for a global install, or `~/.claude/skills/shapeshift` for Claude Code.

```
pip install -r requirements.txt          # Python 3.10 or newer
npm install                              # Node.js 20 or newer
npx playwright install chromium
```

You also need:

- **ffmpeg** on your PATH: `brew install ffmpeg` on macOS, `sudo apt install ffmpeg` on Debian/Ubuntu.
- **The cairo library**, for `cairosvg`: `brew install cairo` on macOS, `sudo apt install libcairo2` on Debian/Ubuntu.

To check the setup, film one frame of a style kit from the skill folder:

```
node scripts/shoot.mjs kits/pencil/demo-logo.html still check.png 4
```

It should print `ok check.png` and write a 1080 px still of the sample logo drawn in pencil.

## Usage

Give the agent your logo (an SVG is best; a PNG or your website works too) and the occasion:

```
/shapeshift here's our logo, make one for our 10-year anniversary
```

```
/shapeshift our site is example.com. Lunar New Year, for Instagram
```

```
/shapeshift make our logo do something for Halloween, fully automatic
```

In agents without slash commands, ask for it by name: "Use the shapeshift skill to make a Christmas version of this logo."

By default the agent offers three directions and builds the one you pick. Say "fully automatic" to have it choose for you.

## What you get

- **Animated HTML**: a page that loops, with every frame drawn in code.
- **MP4 with sound**: square, 1080 px by default, with music in the occasion's idiom and sound for each mark the style makes (a pencil stroke, a gouge, a stitch).
- **SVG**: the transformed logo as a flat vector, for avatars, decks and print.
- **A hero still** and a short delivery note: the idea, the directions not built, and what was measured.

## How it works

1. **Read the mark**: its parts, angles, gaps and stroke weight, and the brand's colours and ground.
2. **Three directions**: things from the occasion that the logo's shape already is (a triangle that is a lantern, a petal ring that is a wreath), each in an art style.
3. **You pick** one.
4. **Build** the hero frame, then the loop: the original logo, a transformation built from its own parts, a held themed form, and the way home.
5. **Self-checks**: a script measures that the mark is still exactly the logo, and a fresh reviewer must name the occasion at thumbnail size without being told.
6. **Sound**: material sound placed on each mark as it is made, plus music.
7. **Deliver** the HTML, MP4 and SVG.

## Art styles

Each has a style kit in `kits/` that draws with the medium's real marks:

- Block print (woodblock, linocut)
- Cut paper (layered, jianzhi, backlit)
- Dither (1-bit, ASCII, CRT, e-ink)
- Embroidery
- Engraving (banknote line work)
- Ink brush (sumi-e, seal)
- Pencil (graphite sketch)

Other authored styles (paint, felt, glass, clay, photoreal) are built from the recipes in `references/styles.md`. Clip-art is the one style never used.

## Credits

- No fonts are bundled. The dither and ink-brush kits ask the system for fonts by name (DejaVu Sans Mono, Geist Mono, DejaVu Serif) and fall back to the generic monospace or serif.
- No third-party code is bundled. The scripts use the Python packages in `requirements.txt` and Playwright.
- All sound is synthesized by `scripts/sound_kit.py` and `scripts/foley.py`; no audio samples are included. Research sources for the sound models are listed in `references/sound-research.md`.
- The sample logo in `kits/sample/` is an original mark made for this repo.

The company logos in the demo are unofficial examples. This project is not affiliated with or endorsed by those companies.

## License

[MIT](LICENSE) © 2026 Dongha Kim
