<div align="center">
  <br />
  <img src="assets/icon-eink.png" alt="MindFlow — E-Ink Thinking Studio" width="96" height="96" />
  <h1>MindFlow</h1>
  <p><em>A subdued, opinionated thinking experience for macOS.</em></p>
  <p>
    <code>WARM PAPER #ECEBE6</code> &nbsp;·&nbsp;
    <code>CHARCOAL INK #1B1B19</code> &nbsp;·&nbsp;
    <code>LOCAL-FIRST .MINDFLOW.JSON</code> &nbsp;·&nbsp;
    <code>ZERO TELEMETRY</code>
  </p>
  <p>
    <a href="https://github.com/mcrimi/mindflow/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mcrimi/mindflow/ci.yml?style=flat-square&label=build&labelColor=ECEBE6&color=1B1B19" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1B1B19?style=flat-square&labelColor=ECEBE6" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/platform-macOS-1B1B19?style=flat-square&labelColor=ECEBE6" alt="macOS" />
    <img src="https://img.shields.io/badge/fonts-offline%20WOFF2-1B1B19?style=flat-square&labelColor=ECEBE6" alt="Offline Fonts" />
  </p>
  <br />
</div>

---

> Most tools for thinking behave like tools for entertainment — rainbow branch palettes, frosted glass, spring animations, AI popups, cloud sync spinners, and dozens of styling knobs that turn a quiet outline into a formatting chore.
>
> **MindFlow takes the opposite view.** It brings the calm, ink-on-paper restraint of an E-Ink tablet to your laptop: warm matte paper, charcoal ink, `1px` rules, zero drop shadows, zero motion by default, and offline book typography. Open it, think clearly, close it. Your files stay on your disk.

<br />

<p align="center">
  <img src="docs/screenshots/hero-eink-warm.png" alt="Plate I — MindFlow Warm Paper Studio" width="100%" />
</p>
<p align="center">
  <sub><strong>Plate I — Default Sheet.</strong> Warm Paper (<code>#ECEBE6</code>), Literata serif, uniform charcoal ink branches, and drawers folded out of sight.</sub>
</p>

---

## Five Opinions

### I. Stillness over spectacle
No blurred translucency, no drop shadows, no decorative motion. Controls invert cleanly from paper to ink; focus is marked with a single `1px` rule or an optional drop of Editorial Red proofreading ink (`#B22820`). Even E-Ink hardware details — subtle waveform page refreshes, optional faint afterimage ghosting, paper grain, and Blank / Dots / Ruled / Grid sheets — are configurable in **`Aa Style`**.

### II. Consistent from the first node
Mind maps get messy when every branch invents a new color and every tweak drifts away from the rest of the tree. MindFlow unifies branch ink out of the box, persists your preferred **Map Preset** for every New Map (`⌘N`), and whenever you adjust a node's ink, fill, shape, or typeface, quietly offers one-click propagation to the **Branch**, **Same Level**, or **Whole Map** — all undoable in a single `⌘Z`. If a map ever drifts, **Unify All Nodes** restores order in one click.

### III. Thought at keyboard speed
Auto-tidy layout keeps the tree balanced while you work. Start typing on any selected node to rename it immediately; press `Tab` mid-edit to branch a child, `⌘⏎` to stack siblings, `↑ ↓ ← →` to traverse spatially (auto-unfolding collapsed branches as you enter them), and `⌥` + arrows to reorder or flip branch sides.

### IV. Quiet surface, full depth underneath
By default, MindFlow opens as an uninterrupted sheet of paper with four calm controls in the top bar and a `30px` e-reader status bar along the bottom. Everything you expect from a serious desktop outliner lives one keystroke away: collapsible **Outline** (`⌘⇧1`) and progressive-disclosure **Inspector** (`⌘⇧2`) drawers, **Quick Entry** (`⌘⇧E`), **Focus Mode** (`⌘⇧F`), tasks with clickable parent progress rings (`Simple` or `4-State` workflow), Markdown margin notes, visual tag filters, glyph marks, images, and curved cross-connections (`⌘L`).

### V. Local files, open code, your rules
No accounts, no cloud, no remote fonts, no telemetry. Maps save as clean, diffable `.mindflow.json` files with atomic crash/update autosave recovery. Import `.mindnode`, `.opml`, `.md`, and `.mm` FreeMind documents; export to standalone vector `.svg`, 2× `.png`, `.pdf`, Markdown, OPML, or Mermaid `.mmd`. Extend or override workflows anytime by dropping a `.ts` file into your local plugins folder.

---

## Specimen Plates

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/eink-style-scope-bar.png" alt="Plate II — Style Scope Bar" />
      <p align="center"><sub><strong>Plate II — Scope Propagation.</strong> Edit one node; apply to <em>Branch</em>, <em>Same Level</em>, or <em>Whole Map</em> in one click.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/eink-aa-popover.png" alt="Plate III — Aa Style Panel" />
      <p align="center"><sub><strong>Plate III — <code>Aa Style</code>.</strong> Five cohesive presets, paper tones, offline book typefaces, E-Ink physics &amp; <em>Unify All Nodes</em>.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/eink-ruled-drawers.png" alt="Plate IV — Ruled Manuscript with Outline and Inspector" />
      <p align="center"><sub><strong>Plate IV — Ruled Manuscript.</strong> Seamless underlined branches on ruled paper with synced Outline &amp; progressive Inspector.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/eink-night-mode.png" alt="Plate V — Night Folio" />
      <p align="center"><sub><strong>Plate V — Night Folio.</strong> Inverted charcoal paper (<code>#161615</code>) with warm off-white ink (<code>#E4E2DB</code>) for late-night reading.</sub></p>
    </td>
  </tr>
</table>

---

## Paper, Ink & Preset Specimen

| Preset | Paper | Ink | Typeface | Surface & Structure |
| :--- | :--- | :--- | :--- | :--- |
| **Editorial Plates** | Warm Paper `#ECEBE6` | `#1B1B19` + `#B22820` | Literata | Blank · `0px` Plates · Organic |
| **Ruled Manuscript** | Warm Paper `#ECEBE6` | `#1B1B19` + `#B22820` | Literata | Ruled · Underlined · Organic |
| **Carta Minimal** | Grey Carta `#E2E2DF` | `#1B1B19` + `#AD2620` | Charter | Dot Grid · `0px` Plates · Organic |
| **Architect Mono** | Grey Carta `#E2E2DF` | `#1B1B19` (Pure B&W) | IBM Plex Mono | Graph Grid · Dashed · Elbow |
| **Night Folio** | Night E-Ink `#161615` | `#E4E2DB` + `#D9483B` | Literata | Blank · `0px` Plates · Organic |

<sub>Bundled offline WOFF2 typefaces: <strong>Literata</strong>, <strong>EB Garamond</strong>, <strong>Source Sans 3</strong>, and <strong>IBM Plex Mono</strong>, alongside native macOS <strong>Charter</strong>, <strong>Baskerville</strong>, <strong>American Typewriter</strong>, and <strong>Noteworthy</strong>.</sub>

---

## Install on macOS

### Build from Source (Recommended for In-App Git Updates)

Requires macOS and **Node.js 20+**.

```bash
git clone https://github.com/mcrimi/mindflow.git
cd mindflow
npm install
npm run package:mac
```

Open `release/MindFlow-1.0.0-arm64.dmg` — or copy `release/mac-arm64/MindFlow.app` straight into `/Applications`.

For local development:

```bash
npm run dev:mac       # Live Vite renderer + Electron desktop shell
npm run dev:renderer  # Browser-only preview at http://localhost:5173
```

### One-Click In-App Updates

From any build created out of your local clone, open **MindFlow → Check for Updates…** (or press `⌘K` → **App: Check for Updates**). MindFlow snapshots any unsaved draft, pulls fast-forward updates from `origin/main`, rebuilds `MindFlow.app`, swaps the bundle, and relaunches right back into your map.

### Prebuilt Releases

When published on [GitHub Releases](https://github.com/mcrimi/mindflow/releases), download `MindFlow-*-arm64.dmg`, drag **MindFlow.app** to `/Applications`, and on first launch right-click → **Open** (or run `xattr -cr /Applications/MindFlow.app` for unsigned community builds).

---

## Keyboard Reference

| Action | Shortcut |
| :--- | :--- |
| Command Palette | `⌘K` |
| Quick Entry Outline | `⌘⇧E` |
| Add Child (works while editing) | `Tab` |
| Add Sibling Below / Above | `Return` / `⇧Return` |
| Rapid-Fire Next Sibling (while editing) | `⌘Return` |
| Rename Selected Node | Start typing · `F2` · Double-Click |
| Spatial Tree Navigation (auto-unfolds) | `↑` `↓` `←` `→` |
| Reorder Siblings / Flip Branch Side | `⌥↑` `⌥↓` / `⌥←` `⌥→` |
| Toggle Task Checkbox | `⌘T` |
| Fold / Unfold Branch | `⌘.` |
| Add Cross-Connection | `⌘L` |
| Focus Mode | `⌘⇧F` |
| Find in Map | `⌘F` |
| Outline / Inspector / Minimap | `⌘⇧1` / `⌘⇧2` / `⌘⇧M` |
| Reorganize Auto-Layout / Fit to Screen | `⌘⌥L` / `⌘0` |
| Pan / Zoom Around Cursor | `Space` + Drag / `⌘` + Scroll |
| Undo / Redo | `⌘Z` / `⌘⇧Z` |
| Delete / Delete Keeping Children | `⌫` / `⇧⌫` |

---

## Local TypeScript Plugins

Drop any `.ts` or `.js` file into your local plugins folder (`~/Library/Application Support/MindFlow/plugins`, or open via **Inspector → Map → Feel, Plugins & Updates**). MindFlow transpiles and loads it at startup via `esbuild` with no build step:

```ts
import type { MindFlowPlugin } from '../../src/plugins/types';

const myPlugin: MindFlowPlugin = {
  id: 'editorial-mark',
  name: 'Editorial Mark',
  version: '1.0.0',
  description: 'Flags selected nodes for review with an editorial badge.',
  setup(api) {
    api.registerCommand({
      id: 'flag-review',
      title: 'Flag Selected Node for Review',
      category: 'Workflow',
      shortcut: '⌥⇧R',
      run(ctx) {
        const id = ctx.getSelectedNodeIds()[0];
        if (!id) return;
        ctx.updateNode(id, { metadata: { review: true } });
        ctx.notify('Flagged for review', 'success');
      },
    });

    api.registerNodeDecorator({
      id: 'review-badge',
      renderBadge(node) {
        if (!node.metadata?.review) return null;
        return { text: 'REVIEW', color: '#B22820', background: '#ECEBE6' };
      },
    });
  },
};

export default myPlugin;
```

See working examples in [`examples/plugins/`](examples/plugins/).

---

## Verification

```bash
npm run typecheck          # TypeScript check (renderer + Electron main/preload)
npm run test:unit          # Vitest unit & integration suite
npm run build              # Production Vite renderer + Electron esbuild bundle
npm run test:e2e:web       # Playwright Web E2E suite
npm run test:e2e:electron  # Playwright Electron desktop E2E suite
npm run test:all           # Run every check end-to-end
```

---

<div align="center">
  <sub>
    MIT License · See <a href="CONTRIBUTING.md">CONTRIBUTING.md</a>, <a href="SECURITY.md">SECURITY.md</a>, and <a href="CODE_OF_CONDUCT.md">CODE_OF_CONDUCT.md</a>.<br />
    <em>MindNode is a registered trademark of IdeasOnCanvas GmbH. MindFlow is an independent open-source project and is not affiliated with or endorsed by IdeasOnCanvas GmbH.</em>
  </sub>
</div>
