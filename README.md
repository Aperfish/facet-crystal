# Facet crystal

Obsidian Prism's four themes and horizon glow, ported to the Claude Code desktop app as a mod.

> Facet crystal (plugin id `facet`, command `/facet`) is a derivative of [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by **RMvdesi**, licensed GPL-3.0-only.
> It is not an official Obsidian Prism release and is not affiliated with or endorsed by RMvdesi, Anthropic or Google.
> See [NOTICE](./NOTICE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## Test release

Facet is a mod for the **Code** tab in Claude Desktop. The test target is Claude Code **2.1.334**, which Desktop ships separately from any terminal installation. Check the version from `/status` in the Code tab.

1. Download the plugin ZIP from [Releases](https://github.com/Aperfish/facet-test/releases) and extract it into a new `facet` directory under `~/.claude/skills/` for Desktop. On Windows, the manifest should be at `%USERPROFILE%\.claude\skills\facet\.claude-plugin\plugin.json`. For a source checkout, clone into a working directory and use that checkout or copy it into the same skills directory. Keep only one Facet instance enabled.
2. Start a new local session in the Code tab. Confirm Facet is enabled in `/plugin`, then try `/facet obsidian-dark`, `/facet settings`, and `/facet usage`.
3. Check the backdrop and glass, the footer and transcript styling, and the two companions above the prompt. In the settings pane, try switching a look, then copying and reimporting the settings.

For this ZIP installation, open Facet's settings with `/facet settings` in the Code tab. The Desktop path **Settings → Plugins → Facet → Settings** requires a marketplace installation.

To develop against the cloned folder, run the following from the checkout using Claude Code 2.1.334.

```sh
claude plugin validate --strict .
claude plugin test .
claude --plugin-dir .
```

The first two commands run locally. A development session loaded with `--plugin-dir` writes the version-matched SDK declarations into `.claude-plugin/types/`. To reproduce the bundled Claude蟹 and Gemini猫 art, run `python -I tools/build_facet_pets.py hooks/clean-pixels.js`.

### Companions

Claude蟹 is a tall terracotta pixel crab with slim vertical eyes, and Gemini猫 is a purple cat. Use
`/facet pets duo` for both companions (the default) or `/facet pets shard`
for Claude蟹 alone. Older `prism` and `clawd` settings select these modes,
respectively.

With Pillow installed, render the bundled dark and light sprite atlases to
an existing output directory.

```sh
python tools/preview_facet_pets.py PATH_TO_OUTPUT_DIRECTORY
```

## Looks

| `/facet …` | Dark | Light |
| --- | --- | --- |
| `obsidian` (default) | Obsidian Dark | Daylight Crystal |
| `warm` | Warm Charcoal | Warm Alabaster |
| `obsidian-dark` | Obsidian Dark (pinned) | |
| `daylight-crystal` | | Daylight Crystal (pinned) |
| `warm-charcoal` | Warm Charcoal (pinned) | |
| `warm-alabaster` | | Warm Alabaster (pinned) |

Other commands: `/facet` lists the looks, `/facet motion off|subtle|standard|ultra` sets how much the horizon glow backdrop moves (`on` is `ultra`), `/facet fps 30|60` caps its frame rate, `/facet menu on|off` adds or removes Facet's right-click entries, `/facet glass <10-90>` sets how opaque the sidebar and other frosted panels are over the glow (default 40; lower shows more glow), and `/facet about` shows the credits.

More look settings, all kept across sessions and also in the settings pane (`/facet settings`):
- `/facet blur <0-64>`: how far the glow blurs behind the frosted panels.
- `/facet rim default|warm|cobalt|iris|amber|mono`: the colour of the light round the message box.
- `/facet aura <0-100>`: how strong the backdrop glow is (0 turns it off).
- `/facet accent follow|cobalt|iris|amber|mono`: the accent colour of the whole look.
- `/facet corner sharp|balanced|soft`: how round your message bubbles and the tool rows are.
- `/facet sound on|off` and `/facet sound tool on|off`: quiet crystal chimes, and a soft tick as a tool starts.
- `/facet fold on|off` and `/facet toolrows on|off`: long-output folding, and the tool rows' dot and badges.
The choice is saved across sessions.

- `/facet bubble classic|prism|aura`: faceted message bubbles, smoked glass, with a prism edge, or with an accent aura.
- `/facet ripple off|home|on`: where a press ripples the backdrop; `home` (the default, as Prism's) ripples only on an empty conversation.
- `/facet wallpaper <file.svg>|off` and `/facet wallpaper opacity|blur|dim|scrim <n>`: your own wallpaper under the glow. The app draws no pictures, so first turn your picture into a vector SVG: `python -I tools/vectorize_wallpaper.py "<picture>" "<out.svg>"` (Pillow needed), then `/facet wallpaper "<out.svg>"`. Opacity, dim and scrim are percents, blur is px.

### With Anthropic's theme-examples plugin

Facet works beside the official `theme-examples` plugin. Pick a backdrop with `/custom-theme <name>` and Facet keeps its colors, faceted bubbles, tool rows, footer and companions on top of it. After a `/facet` change, Facet asks `theme-examples` to show the same scene again for this session (its command appears in the transcript). `/custom-theme off` brings Facet's own prism backdrop back.
The choice is saved across sessions.

## What is ported

- The four palettes from Prism's `style.css`, mapped onto the desktop app's colors: surfaces, text, accent, danger, success, warning.
- Prism's message bubble color and its 6 px / 10 px radii.
- The horizon glow and dot field, redrawn as an SVG backdrop with slow motion. The animation stops when the system's reduced-motion setting is on.

- Speed and token figures on the footer's own row, beside the model and effort: turns and steps, tok/s (over streamed time), time to first token, tokens and cache hit rate, centered under the message box on a wide window. Context and quota, with a time-to-limit guess, are in the usage pane (`/facet usage`). A prism rim line on the message box shimmers while Claude works. `/facet hud on|off`.
- Two pixel companions above the message box. Claude蟹 acts out the turn, then idles, looks around and dozes. Gemini猫 follows its own idle and sleep cycle. Click one for a pat or a spin hop, or click four times for a tickle. Toggle the companions with `/facet pets on|off`.
- Long code blocks in replies (48 lines or more) get a fold pill, as in Prism.
- A turning prism crystal as the working indicator. `/facet spinner on|off`.
- Right-click selected text → "/btw 追问选中内容", which starts a side question about it.

Not ported: anything specific to Antigravity, such as CDP injection, the model picker, the effort slider, Swarm, localization and picture/video wallpapers (the app takes vector backdrops only).

## License

GPL-3.0-only. See [LICENSE](./LICENSE).
