<div align="center">
  <img src="assets/icon.png" alt="MindFlow App Icon" width="84" height="84" />
  <h1>MindFlow</h1>
  <p><strong>Local-first, zero-cloud mind mapping studio for macOS — crafted with minimalist precision, tactile organic curves, and a live TypeScript plugin system.</strong></p>

  <p>
    <a href="https://github.com/mcrimi/mindflow/actions/workflows/ci.yml"><img src="https://github.com/mcrimi/mindflow/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/platform-macOS%20(Apple%20Silicon%20%26%20Intel)-black.svg" alt="macOS" />
    <img src="https://img.shields.io/badge/storage-local--first%20.mindflow.json-22c55e.svg" alt="Local-First" />
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/hero-monochrome-cosmos.png" alt="MindFlow — Monochrome Red Cosmos & Underline Skin" width="100%" />
</p>

**MindFlow** is an open-source, 100% local desktop mind mapping studio built with Electron, React, and TypeScript. There is no SaaS, no account, and no telemetry: your maps are saved as clean, human-readable, git-friendly `.mindflow.json` files directly on your machine, and every workflow is extensible via drop-in runtime `.ts` / `.js` plugins.

---

## Highlights

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/starlight-bw-multiselect.png" alt="Starlight B&W Theme & Multi-Node Batch Styling" />
      <p align="center"><sub><strong>Starlight B&amp;W Cosmic Theme</strong> + multi-node batch styling &amp; floating toolbar</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/nordic-underline-skin.png" alt="Nordic Slate with Seamless Underline Branches" />
      <p align="center"><sub><strong>Nordic Slate</strong> with seamless continuous underline curves &amp; live width handles</sub></p>
    </td>
  </tr>
</table>

### Effortless Thinking & Navigation
- **Auto-Tidy Smart Layout**: Self-organizing, balanced trees by default across 4 layout modes (Horizontal Balanced, Horizontal Right, Horizontal Left, Top-Down), with optional Freeform mode, live reflow drag-and-drop, and one-click Reorganize (`⌘⌥L`).
- **Zero-Friction Live Editing**: Just start typing on any selected node to rename it immediately; hit `Tab` mid-edit to branch a child, `⌘⏎` to rapid-fire siblings, or `⇧⏎` to insert a sibling above.
- **120Hz GPU Canvas**: Direct `translate3d` GPU compositing for buttery pan/zoom, spatial arrow-key tree traversal (`↑↓←→` with cousin jumping, last-visited child memory, and auto-unfold), `⌥↑↓←→` sibling reordering & branch side flipping, marquee selection, and an interactive minimap.
- **Floating Contextual Toolbar**: Instant one-click Color, Shape, Child, Task, Note, Fold, Cross-Connect, and Delete controls right above single or multi-node selections.

### Craft, Styling & Typography
- **16 Curated Themes**: Including deep-space cosmic themes (**Starlight B&W**, **Monochrome Red**, **Red Giant**, **Deep Orbit**) alongside **Obsidian**, **Graphite Studio**, **Abyss Marine**, **Espresso Noir**, **Nordic Slate**, **Botanical**, **Paper**, **Alabaster**, **Warm Parchment**, **Sage Studio**, and **Blueprint Draft** — plus custom plugin themes.
- **14 Native macOS Typography Presets**: SF Pro, Futura, DIN Alternate, Avenir Next, Optima, SF Rounded, New York Serif, Baskerville, Editorial Pairing, Didot Luxe, Rockwell Slab, SF Mono, Typewriter, and Noteworthy — usable both map-wide and per-node/selection, and preserved in SVG export.
- **4 Style Skins & 3 Canvas Surfaces**: Seamless continuous **Underline** curves, **Cards**, **Soft Tinted Pills**, and **Wireframe** skins across **Clean**, **Dots**, and **Cosmos** starfield surfaces, with Compact / Balanced / Airy spacing densities.
- **Multi-Node Batch Styling & Style Inheritance**: Shift-click or marquee-select multiple nodes to style them together in a single undoable step (Font, Size, Weight, Width, Text Align, Shape, Branch Color, Node Fill, Line Style, Tasks, Tags, Stickers). New children automatically inherit their parent's visual styles and task state by default, with one-click **Apply to children** for existing subtrees.
- **Live Corner Width Control**: Drag the selected node's corner handle horizontally to wrap text cleanly or double-click to snap back to Auto.

### Workflows, Safety & Portability
- **Tasks & Interactive Parent Progress**: Leaf checkboxes (Circle, Square, Diamond, Radial Fill) with Simple (`todo ↔ done`) or 4-State (`todo → in-progress → done → cancelled`) workflow. Parent task groups display a single clickable progress indicator (Ring, Pie, Fraction Pill, or Bottom Bar) that toggles all subtasks cleanly.
- **Quick Entry (`⌘⇧E`) & Synced Outline Sidebar (`⌘⇧1`)**: Rapid keyboard-indented outline capture, real-time collapsible tree with `All` / `Tasks` / `Notes` tabs, instant search (`⌘F`), Visual Tag filters, Focus Mode (`⌘⇧F`), Markdown notes, stickers, images, and curved Cross-Connections (`⌘L`).
- **Zero-Data-Loss Temp Autosave & Pre-Update Recovery**: Debounced atomic disk autosave (`recovery-session.json`) protects unsaved drafts across crashes and automatically backs up & restores your exact map, viewport, and dirty state across in-app updates.
- **Pure-Git In-App Self-Updater**: Check `origin/main`, inspect incoming commits, pull fast-forward updates, rebuild `MindFlow.app`, swap it cleanly, and relaunch — all locally with zero update servers.
- **Import & Export**:
  - **Native Format**: Git-friendly `.mindflow.json`.
  - **Import**: Legacy `.mindnode` archives (`contents.xml`), OPML (`.opml`), Markdown (`.md`), and FreeMind (`.mm`).
  - **Export**: Markdown (`.md`), OPML (`.opml`), standalone Vector SVG (`.svg`), 2× Retina PNG (`.png`), Vector PDF (`.pdf`), and Mermaid Flowcharts (`.mmd`).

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
npm run dev:mac     # Live Vite renderer + Electron desktop shell
npm run dev:renderer  # Browser-only preview at http://localhost:5173
```

#### One-Click In-App Git Updates
Once built from your local clone, open **MindFlow → Check for Updates…** (or press `⌘K` → **App: Check for Updates**). MindFlow backs up any unsaved work, pulls fast-forward commits from `origin/main`, rebuilds `MindFlow.app`, swaps the bundle, and relaunches right back into your open map.

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Command Palette | `⌘K` |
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
| Toggle Outline / Inspector | `⌘⇧1` / `⌘⇧2` |
| Reorganize Auto-Layout | `⌘⌥L` |
| Fit Map to Screen | `⌘0` |
| Undo / Redo | `⌘Z` / `⌘⇧Z` |
| Delete / Delete Keeping Children | `⌫` / `⇧⌫` |

---

## Runtime TypeScript Plugin SDK

MindFlow scans your local plugins folder on launch (macOS: `~/Library/Application Support/MindFlow/plugins`, or open via **Plugins → Open Plugins Folder**). Drop any `.ts` or `.js` file exporting a default `MindFlowPlugin` object — MindFlow transpiles and executes it at runtime via `esbuild` with zero separate build step:

```ts
import type { MindFlowPlugin } from 'mindflow';

const myPlugin: MindFlowPlugin = {
  id: 'my-custom-workflow',
  name: 'My Custom Workflow',
  version: '1.0.0',
  description: 'Adds custom commands, node badges, exporters, and themes.',
  setup(api) {
    api.registerCommand({
      id: 'stamp-date',
      title: 'Append Date Child Node',
      category: 'Plugins',
      run(ctx) {
        const target = ctx.getSelectedNodeIds()[0] ?? ctx.getDocument().roots[0];
        ctx.addChild(target, { title: new Date().toLocaleDateString() });
        ctx.notify('Added date node', 'success');
      },
    });

    api.registerNodeAction({
      id: 'mark-urgent',
      label: 'Mark Urgent',
      run(nodeIds, ctx) {
        for (const id of nodeIds) {
          ctx.updateNode(id, { metadata: { urgent: true } });
        }
      },
    });

    api.registerNodeDecorator({
      id: 'urgent-badge',
      renderBadge(node) {
        if (!node.metadata?.urgent) return null;
        return { text: 'URGENT', color: '#FCA5A5', background: 'rgba(239,68,68,0.18)' };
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
npm run test:e2e:web       # Playwright Web E2E suite
npm run test:e2e:electron  # Playwright Electron desktop E2E suite (plugins, IPC, updater, recovery)
npm run test:all           # Run every check end-to-end
```

---

## Contributing & License

Contributions, bug reports, themes, and example plugins are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) to get started, [SECURITY.md](SECURITY.md) for our privacy & security policy, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community guidelines.

Licensed under the [MIT License](LICENSE).

<sub>*MindNode is a registered trademark of IdeasOnCanvas GmbH. MindFlow is an independent open-source project and is not affiliated with or endorsed by IdeasOnCanvas GmbH.*</sub>
