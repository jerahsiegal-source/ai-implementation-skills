# Visual gate

Hard checks for social visuals (LinkedIn images and short videos). They measure the rendered page and the encoded file. They are code, not instructions, so an agent can't skim past them:

- `make-video.mjs` is the build. It **refuses to write** the video or image while any check fails, and deletes an encoded file that fails.
- Every file it builds gets a stamp, `<file>.check.json`, holding the file's sha256.
- `stop-hook.mjs` is a Claude Code / Codex **Stop hook**. The agent can't finish its turn while a visual in a watched folder has no stamp, or changed after it was stamped.

## Build a visual

```
node make-video.mjs post.html --spec ~/.ai-skills/personal/visual-spec.json --out post-video.mp4
node make-video.mjs post.html --spec ~/.ai-skills/personal/visual-spec.json --out post.png   # still image
```

Page contract: an animated page sets `window.render(t)` (t in seconds) and `window.DURATION`. A page without `render` is a still.

To check a page without building it: `node check-visual.mjs post.html --spec spec.json [--video file.mp4]`. Exit code 0 = pass, 1 = at least one FAIL.

## What it checks

| Id | Fails when |
|---|---|
| size, background | The canvas isn't the spec size, or the background isn't the spec color |
| fonts-loaded, font-family | The spec font didn't load (silent fallback), or any text uses another font |
| min-text, max-words | Text is under the minimum px, or the final frame has too many words |
| text-overlap, text-clipped, text-fits-shape | Text overlaps text, runs off the canvas, or spills out of its pill or card |
| contrast | Text is under WCAG AA against the shape behind it |
| banned-words | Slop words or an em-dash appear in the visual |
| palette | A color isn't a spec token |
| color-pop, color-max | Too few accent colors (flat, grey) or too many (rainbow) |
| duration | The animation is outside the spec length |
| no-bounce | Any element overshoots its final size or position (bouncy easing) |
| no-pop | Any element appears in one frame with no fade |
| end-hold | Something still moves in the final seconds, so people can't read it |
| video-size, video-fps, video-length, video-codec | The encoded file isn't spec size, is under the spec fps, is the wrong length, or isn't h264/yuv420p |

The spec (`spec.example.json`) holds the numbers: size, font, palette, accent counts, motion tolerances, video length and fps. Copy it to `~/.ai-skills/personal/visual-spec.json` and make it yours. Your spec is personal and never goes in this repo.

## Turn on the Stop hook

Claude Code, in `~/.claude/settings.json` (or the project's `.claude/settings.json`):

```json
{
  "hooks": {
    "Stop": [
      { "hooks": [ { "type": "command", "command": "node /path/to/design-kit/scripts/visual-gate/stop-hook.mjs /path/to/your/visuals" } ] }
    ]
  }
}
```

The hook ignores files older than 24 hours (`VISUAL_GATE_HOURS`) and old versions in `src/`, `unused/`, `old*/` and `v1/`, `v2/`... folders.

## Needs

Node 18+, Playwright (`npm i -g playwright && npx playwright install chromium`) and ffmpeg/ffprobe on the PATH. Set `CHROME_PATH` to use a specific Chromium.

## Test the gate

```
node test-visual-gate.mjs
```

`fixtures/clean.html` must pass. `fixtures/slop.html` must fail on background, text size, text spilling out, contrast, slop words, palette, flat color, duration, bounce and pop. When you add a check, add a failing case to `slop.html` and its id to the test.
