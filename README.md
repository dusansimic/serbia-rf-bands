# Serbia RF Bands

An unofficial, informational web app for browsing radio frequency allocations in Serbia, with a
focus on amateur radio bands: allocation ranges by decade, ham band plans, repeater/simplex
channels, footnotes and frequency search. English and Serbian (Latin script).

Production: <https://serbia-rf-bands.dusansimic.me>

## Features

- Log-scale spectrum overview (3 kHz to 3 THz) on every page, with amateur band ticks and a marker
  for the searched frequency.
- Decade views with an allocation bar and ranges table: service group filters, primary-only,
  ham-only, linear or equal-width scale, applications per row and footnote popovers/drawers.
- Amateur band pages: mode-coloured segment bar, spots, class rights, channel plans (simplex,
  repeaters, digital) with RATEL availability flags, virtualised for 70 cm.
- Command-palette search (see below), English and Serbian (Latin) UI, dark (default), light and
  system themes. All filter and view state lives in the URL, so back/forward and shared links work;
  language, theme, ham-only default and scale default are remembered locally.

### Search

Open with `Ctrl+K` / `Cmd+K`, with `/` (when not typing in a field) or by clicking the header search
box. `Enter` opens the selected result.

| Input                       | Meaning                                                           |
| --------------------------- | ----------------------------------------------------------------- |
| `145.500`, `433.5M`, `2.4G` | Frequency. No unit means MHz; suffix `k`, `M`, `G`, optional `Hz` |
| `7074`, `14200`             | Integer of 1000 or more without a unit is kHz                     |
| `145`, `433`                | Integer below 1000 without a unit is MHz                          |
| `2m`, `70cm`, `40 m`        | Amateur band (a lowercase `m` after a number means metres)        |
| `RV48`, `R0`, `RU2`, `U280` | Channel designator or legacy alias; ambiguous ones list all       |
| `5.149`, `SRB34AA`, `ECA12` | Footnote (opens the footnote drawer on the current page)          |
| `HF`, `vhf`, `UHF`          | Decade                                                            |

A frequency inside an amateur band opens the band page with the nearest channel highlighted;
anything else opens the decade page with the matching row highlighted.

## Structure

```
apps/web/     Vite + React + TypeScript SPA (Tailwind v4, shadcn/ui, React Router, Zustand)
pipeline/     uv CLI project (`rfdata`): fetches sources, emits versioned static JSON
research/     local only, gitignored
SOURCES.md    sources actually used, acknowledgements, licensing notes
```

The pipeline output (`apps/web/public/data/v{N}/`) is committed, so building the web app needs no
Python. Downloaded PDFs and other source assets are never committed; only URLs and checksums.

## Running

Requirements: Node 22+, [pnpm](https://pnpm.io), [uv](https://docs.astral.sh/uv/), optionally
[mprocs](https://github.com/pvolok/mprocs).

```sh
pnpm install

# web app (dev server)
pnpm dev                      # or: pnpm --filter web dev

# everything under mprocs (web dev server + vitest watch)
mprocs

# data pipeline (regenerates apps/web/public/data)
cd pipeline && uv run rfdata all
```

Checks:

```sh
pnpm lint
pnpm typecheck
pnpm test                     # vitest
pnpm --filter web test:e2e    # Playwright incl. axe accessibility checks (builds and previews)
pnpm build
```

## Deploy

Cloudflare Pages, deployed from GitHub Actions (`.github/workflows/deploy.yml`): pushes to `main`
deploy production, pull requests get preview deployments. The deploy step is skipped when the
Cloudflare secrets are not available.

One-time setup:

1. Add repository secrets `CLOUDFLARE_API_TOKEN` (scope: Account, Cloudflare Pages, Edit) and
   `CLOUDFLARE_ACCOUNT_ID`.
2. Create the project: `wrangler pages project create serbia-rf-bands --production-branch=main`.
3. Attach the custom domain `serbia-rf-bands.dusansimic.me` in the Pages dashboard (CNAME to
   `serbia-rf-bands.pages.dev`).

`apps/web/public/_headers` sets immutable caching for `/data/*` and `/assets/*`.

## Sources and license

See [SOURCES.md](SOURCES.md) for the data sources and acknowledgements. Code is licensed under
[BSD-2-Clause](LICENSE); data remains subject to its original publishers' terms.

Deferred ideas are tracked as [GitHub issues](https://github.com/dusansimic/serbia-rf-bands/issues).
