# Contributing to MindFlow

Thanks for taking an interest in contributing to **MindFlow**! Whether you're fixing a bug, refining a theme or animation, adding a keyboard workflow, or writing an example plugin, contributions are warmly welcomed.

## Local Development Setup

### Prerequisites
- **Node.js 20+** (tested on Node 22)
- **npm 10+**
- macOS (recommended for native packaging & macOS font testing), Linux, or Windows

### Install & Run

```bash
git clone https://github.com/mcrimi/mindflow.git
cd mindflow
npm install
npm run dev:mac   # Starts Vite renderer + Electron desktop shell
```

If you only want to iterate on the renderer UI in a regular browser:

```bash
npm run dev:renderer
```

## Architecture Overview

```text
├── electron/            # Electron main process, preload IPC bridge, disk plugin loader,
│                        # pure-git updater, and atomic autosave recovery
├── src/
│   ├── model/           # Immutable MindDocument types, graph mutations, themes, fonts
│   ├── layout/          # Auto-tidy tree layout engine, Canvas 2D text measurement,
│   │                    # SVG branch/connection geometry, spatial keyboard navigation
│   ├── store/           # Zustand store with undo/redo history & batch transactions
│   ├── io/              # .mindflow.json serializer + .mindnode/OPML/Markdown/FreeMind/SVG/PNG I/O
│   ├── plugins/         # Runtime plugin registry & built-in example plugins
│   ├── components/      # Canvas, Inspector, Outline sidebar, Chrome, and Modals
│   └── styles/          # Design tokens, themes, skins, and GPU motion
├── examples/plugins/    # Ready-to-use runtime TypeScript plugin examples
└── tests/
    ├── unit/            # Vitest unit & integration tests (graph, layout, io, store, updater, recovery)
    └── e2e/             # Playwright Web E2E + Electron desktop E2E suites
```

## Design Principles

- **Local-first & zero-cloud**: No accounts, no telemetry, no remote runtime dependencies. Maps live as clean, git-friendly `.mindflow.json` files.
- **Snappy 120Hz feel**: Keep canvas panning, zooming, and node movement on GPU-composited `transform`/`opacity` paths. Avoid unnecessary React re-renders during continuous pointer motion.
- **Zero-friction keyboard flow**: Editing, creating children (`Tab`), adding siblings (`Return` / `⌘⏎`), and navigating (`↑↓←→`) should feel instantaneous and predictable.
- **Hackable by default**: Keep core graph mutations pure and immutable in `src/model/graph.ts`, and expose clean extension hooks via the runtime plugin API.

## Verification Checklist

Before opening a pull request, please run the full test suite locally:

```bash
npm run typecheck          # TypeScript check (renderer + Electron)
npm run test:unit          # Vitest unit & integration suite
npm run build              # Production Vite + Electron build
npm run test:e2e:web       # Playwright browser E2E suite
npm run test:e2e:electron  # Playwright Electron desktop E2E suite (requires xvfb on Linux)
```

Or run everything together:

```bash
npm run test:all
```

*(On macOS, run `PW_ELECTRON=1 npx playwright test tests/e2e/electron.spec.ts` instead of `xvfb-run`.)*

## Pull Request Guidelines

1. Fork the repository and create a focused branch from `main`.
2. Add or update unit/E2E tests covering your change.
3. For visual or UI changes, include a before/after screenshot in your PR description.
4. Keep commits clear and concise.

## Code of Conduct

All contributors and community members are expected to uphold our [Code of Conduct](CODE_OF_CONDUCT.md).
