<div align="center">
  <img src="assets/icon.png" alt="MindFlow App Icon" width="84" height="84" />
  <h1>MindFlow</h1>
  <p><strong>Local-first E-Ink mind mapping &amp; pen-and-paper sketch studio for macOS — zero motion, zero shadows, crisp 1px rules, tactile freehand ink, and a live TypeScript plugin system.</strong></p>

  <p>
    <a href="https://github.com/mcrimi/mindflow/actions/workflows/ci.yml"><img src="https://github.com/mcrimi/mindflow/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1B1B19.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/platform-macOS%20(Apple%20Silicon%20%26%20Intel)-1B1B19.svg" alt="macOS" />
    <img src="https://img.shields.io/badge/storage-local--first%20.mindflow.json-1B1B19.svg" alt="Local-First" />
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/hero-eink-warm.png" alt="MindFlow — Warm E-Ink Paper Studio" width="100%" />
</p>

**MindFlow** is an open-source, 100% local desktop mind mapping and freehand sketching studio built with Electron, React, and TypeScript. Designed to bring the calm tactility of an e-ink tablet and paper notebook directly to your laptop: no SaaS, no accounts, no cloud fonts, and no telemetry. Maps and drawings are saved together in human-readable, git-friendly `.mindflow.json` files on your machine, and every workflow is extensible via drop-in runtime `.ts` / `.js` plugins.

---

## Highlights

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/eink-draw-mode.png" alt="Pen & Paper Freehand Drawing Mode" />
      <p align="center"><sub><strong>Pen &amp; Paper Draw Mode</strong> — Fountain pen, fineliner, textured pencil, highlighter, shapes, lasso &amp; eraser</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/eink-aa-popover.png" alt="Aa E-Ink Paper & Display Settings" />
      <p align="center"><sub><strong><code>Aa</code> E-Ink Display Panel</strong> — Typeface, Warm/Grey/Night paper, surfaces, refresh flash &amp; ghosting</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/eink-ruled-drawers.png" alt="Ruled Notebook Paper with Outline & Inspector Drawers" />
      <p align="center"><sub><strong>Ruled Notebook &amp; Drawers</strong> — Seamless ruled branches, subtle e-ink ghosting, Outline &amp; Inspector</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/eink-night-mode.png" alt="Night E-Ink Mode with Semantic Ink Inversion" />
      <p align="center"><sub><strong>Night E-Ink</strong> — Inverted dark paper with automatic semantic ink adaptation across nodes and sketches</sub></p>
    </td>
  </tr>
</table>

### Authentic E-Ink Paper & Calm Studio UI
- **Three Faithful E-Ink Paper Surfaces**: **Warm Paper** (`#ECEBE6`), **Grey Carta** (`#E2E2DF`), and **Night E-Ink** (`#161615`), plus an optional **Editorial Red Ink** proofreading accent (`#B22820` / `#D9483B`) or pure monochrome B&W mode.
- **No Motion, No Shadows, 1px Rules**: Instant hard black/white button inversions, sharp `0px` editorial node plates, a `40px` top bar, a `30px` tabular-monospace e-reader bottom status bar, and collapsible Outline (`⌘⇧1`) & Inspector (`⌘⇧2`) drawers so the canvas opens as a serene sheet of paper.
- **E-Ink Display Physics (`Aa`)**: Configure **Page Refresh** waveform flashes (`Frequent` / `Subtle` / `Off`) with a one-click manual **Refresh (`↻`)** trigger, subtle lingering **Ghosting** (`On` / `Off`), **Paper Surface** (`Blank`, `Dots`, `Ruled`, `Grid`), tactile **Paper Grain** (`On` / `Off`), and **Text Size** (`Small` / `Medium` / `Large`).
- **Offline Bundled Book Typography**: Self-hosted WOFF2 **Literata**, **EB Garamond**, **Source Sans 3**, and **IBM Plex Mono** plus native macOS **Charter**, **Baskerville**, **American Typewriter**, and **Noteworthy** — zero external font requests.

### Tactile Pen & Paper Drawing
- **Docked Vertical Pen Rail**: Switch seamlessly between **Map** (`V`) and **Draw** (`D` / `⌘⇧D`) modes on an infinite world-space ink canvas that pans (`Space + Drag`) and zooms cleanly alongside your mind map.
- **Full Tactile Pen Kit**:
  - **Fountain Pen (`P`)**: Variable-width calligraphic outline tuned for MacBook trackpad velocity AND native PointerEvent Apple Pencil (Sidecar) / Wacom stylus pressure.
  - **Fineliner (`N`)**: Crisp uniform technical nib.
  - **Graphite Pencil (`C`)**: Textured organic paper-tooth graphite stroke.
  - **Highlighter (`H`)**: Wide translucent wash with multiply/screen blending over text.
  - **Shape Assist (`L`)**: Clean Lines, Arrows, Rectangles, and Ellipses (hold `⇧` to snap 15° angles or 1:1 proportions).
  - **Ink Lasso (`S`) & Stroke Eraser (`E`)**: Circle strokes to drag-move, recolor, duplicate, or delete; sweep to erase with unified `⌘Z` / `⌘⇧Z` undo/redo.
- **Semantic Ink Adaptation & Vector Export**: Strokes store semantic ink tones (`Ink`, `Graphite`, `Light`, `Editorial Red`) that automatically adapt between Warm, Grey, and Night paper, save inside `.mindflow.json`, and export cleanly to **SVG**, **2× PNG**, and **PDF**.

### Effortless Mind Mapping, Safety & Extensibility
- **Auto-Tidy Smart Layout & Zero-Friction Editing**: Self-organizing trees across 4 layout modes (Balanced, Right, Left, Top-Down), live reflow drag-and-drop, instant type-to-rename, `Tab` mid-edit child creation, `⌘⏎` rapid-fire siblings, spatial arrow navigation (`↑↓←→` with auto-unfold), and live corner width handles.
- **Multi-Node Batch Styling & Style Inheritance**: Shift-click or marquee-select multiple nodes to style them in one undoable step; new children automatically inherit parent visual styles and task status, with one-click **Apply to children**.
- **Tasks, Quick Entry & Synced Outline**: Interactive leaf checkboxes (`Simple` or `4-State` workflow), single clickable parent task progress rings, `⌘⇧E` Quick Entry outline capture, Focus Mode (`⌘⇧F`), Visual Tag filters, Markdown notes, stickers, images, and curved Cross-Connections (`⌘L`).
- **Zero-Data-Loss Temp Autosave & Pure-Git Self-Updater**: Atomic disk recovery protects unsaved maps & sketches across crashes and in-app git updates (`origin/main` pull → rebuild `MindFlow.app` → relaunch).
- **Import & Export**: `.mindflow.json`, `.mindnode`, `.opml`, `.md`, `.mm` FreeMind, standalone Vector `.svg`, 2× `.png`, `.pdf`, and Mermaid `.mmd`.

---

## Install & Run on macOS

### Option 1: Download a Prebuilt Release (when published)
Download the latest `MindFlow-*-arm64.dmg` from [GitHub Releases](https://github.com/mcrimi/mindflow/releases), drag **MindFlow.app** into `/Applications`, and on first launch right-click **MindFlow.app → Open** (or run `xattr -cr /Applications/MindFlow.app` for unsigned community builds).

### Option 2: Build from Source (Recommended for Hackers & Self-Updates)

#### Prerequisites
- macOS with **Node.js 20+** (tested on Node 22)

#### Build & Install `MindFlow.app`
```bash
git clone https://github.com/mcrimi/mindflow.git
cd mindflow
npm install
npm run package:mac
```

Open `release/MindFlow-1.0.0-arm64.dmg` (or drag `release/mac-arm64/MindFlow.app` straight into `/Applications`).

#### Run in Development Mode
```bash
npm run dev:mac       # Live Vite renderer + Electron desktop shell
npm run dev:renderer  # Browser-only preview at http://localhost:5173
```

#### One-Click In-App Git Updates
Once built from your local clone, open **MindFlow → Check for Updates…** (or press `⌘K` → **App: Check for Updates**). MindFlow backs up any unsaved work, pulls fast-forward commits from `origin/main`, rebuilds `MindFlow.app`, swaps the bundle, and relaunches right back into your open map.

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Command Palette | `⌘K` |
| Toggle Draw Mode (anywhere) | `⌘⇧D` (or `D` on empty paper) |
| Return to Map Mode | `V` or `Esc` |
| Fountain Pen / Fineliner / Pencil / Highlighter | `P` / `N` / `C` / `H` |
| Shape Assist (Arrow) / Ink Lasso / Stroke Eraser | `L` / `S` / `E` |
| Snap Shape Angles / 1:1 Aspect Ratio | `⇧` + Drag |
| Pan Canvas (Map or Draw Mode) | `Space` + Drag / Trackpad Scroll |
| Quick Entry Outline | `⌘⇧E` |
| Add Child Node (also works mid-edit) | `Tab` |
| Add Sibling Below / Above | `Return` / `⇧Return` |
| Rapid-Fire Next Sibling (while editing) | `⌘Return` |
| Type to Rename Selected Node | Start typing / `F2` / Double-Click |
| Spatial Tree Navigation (auto-unfolds) | `↑` `↓` `←` `→` |
| Reorder Siblings / Flip Branch Side | `⌥↑` `⌥↓` / `⌥←` `⌥→` |
| Toggle Task Checkbox (single or multi-select) | `⌘T` |
| Fold / Unfold Branch | `⌘.` |
| Add Cross-Connection | `⌘L` |
| Focus Mode | `⌘⇧F` |
| Search in Map | `⌘F` |
| Toggle Outline / Inspector / Minimap | `⌘⇧1` / `⌘⇧2` / `⌘⇧M` |
| Reorganize Auto-Layout / Fit to Screen | `⌘⌥L` / `⌘0` |
| Undo / Redo (Nodes & Ink) | `⌘Z` / `⌘⇧Z` |
| Delete / Delete Keeping Children | `⌫` / `⇧⌫` |

---

## Runtime TypeScript Plugin SDK

MindFlow scans your local plugins folder on launch (macOS: `~/Library/Application Support/MindFlow/plugins`, or open via **Plugins → Open Plugins Folder**). Drop any `.ts` or `.js` file exporting a default `MindFlowPlugin` object — MindFlow transpiles and executes it at runtime via `esbuild` with zero separate build step:

```ts
import type { MindFlowPlugin } from '../../src/plugins/types';

const myPlugin: MindFlowPlugin = {
  id: 'my-custom-workflow',
  name: 'My Custom Workflow',
  version: '1.0.0',
  description: 'Adds a custom command and node decorator.',
  setup(api) {
    api.registerCommand({
      id: 'mark-urgent',
      title: 'Mark Selected Node Urgent',
      category: 'Workflow',
      shortcut: '⌥⇧U',
      run(ctx) {
        const id = ctx.getSelectedNodeIds()[0];
        if (!id) return;
        ctx.updateNode(id, { metadata: { urgent: true } });
        ctx.notify('Marked urgent', 'success');
      },
    });

    api.registerNodeDecorator({
      id: 'urgent-pill',
      renderBadge(node) {
        if (!node.metadata?.urgent) return null;
        return { text: 'URGENT', color: '#B22820', background: '#ECEBE6' };
      },
    });
  },
};

export default myPlugin;
```

See ready-to-use examples in [`examples/plugins/`](examples/plugins/).

---

## Testing & Verification

```bash
npm run typecheck          # TypeScript check (renderer + Electron main/preload)
npm run test:unit          # Vitest unit & integration suite
npm run build              # Production Vite renderer + Electron esbuild bundle
npm run test:e2e:web       # Playwright Web E2E suite (E-Ink studio + drawing + mind mapping)
npm run test:e2e:electron  # Playwright Electron desktop E2E suite (plugins, IPC, updater, recovery)
npm run test:all           # Run every check end-to-end
```

---

## Contributing & License

Contributions, bug reports, e-ink paper themes, and example plugins are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) to get started, [SECURITY.md](SECURITY.md) for our privacy & security policy, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community guidelines.

Licensed under the [MIT License](LICENSE).

<sub>*MindNode is a registered trademark of IdeasOnCanvas GmbH. MindFlow is an independent open-source project and is not affiliated with or endorsed by IdeasOnCanvas GmbH.*</sub>
