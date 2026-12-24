# Dashboard frontend

The public page for the SOC Detection Lab: React 18, Vite, TypeScript (strict) and Tailwind. It is a
static site. It makes no API calls, because the honeypot run it describes is finished.

## Where the numbers come from

Everything on the page is read from `src/data/run.json`, which is built from the archived run by
[`elastic/soc_elastic/export_dashboard.py`](../../elastic/soc_elastic/export_dashboard.py). Do not edit
the JSON by hand. To rebuild it, from `elastic/`:

```bash
PYTHONPATH=../dashboard:. python -m soc_elastic.export_dashboard \
  --cowrie <cowrie-archive> --haproxy <haproxy-archive> \
  --geoip-dir ../dashboard/functions/layers/geolite2 \
  --alerts evidence/alerts.ndjson --out ../dashboard/web/src/data/run.json
```

(On Windows the `PYTHONPATH` separator is `;`.) Passwords outside the public dictionary never reach the
file (ADR-005), and passwords the attackers set are redacted.

The written analysis lives in `src/data/content.ts`. Its sources are the write-ups in
[`docs/investigations`](../../docs/investigations).

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install dependencies |
| `npm run dev` | Local server with hot reload |
| `npm test` | Unit tests, including checks that the data adds up and matches the published totals |
| `npm run lint` | ESLint, no warnings allowed |
| `npm run map` | Rebuild `src/data/map.json`, the dotted world map and country positions, if the list of countries changes |
| `npm run build` | Type-check and build to `dist/` |

A push to `main` that touches `dashboard/web/**` deploys through
`.github/workflows/dashboard-frontend-deploy.yml`.

## Layout

```
scripts/          builds the dotted world map
src/
├── art/          Earth images (Solar System Scope, CC BY 4.0, resized)
├── globe/        the WebGL scene behind the opening graphic, loaded after the page
├── data/         run.json, timeline.json, map.json, their types, and the written analysis
├── components/   one file per page section, plus shared pieces in ui.tsx
├── lib/          formatting, theme, timeline data for the globe
└── styles/       theme colors for light and dark
```
