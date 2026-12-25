# SolarSim

SolarSim (also called Sol) simulates solar panel output for a site.

**Status: imported.** The app code now lives in this repo. It is a Vite + Three.js
web app. Run it with the commands below. The optional Python + WebODM backend
lives under `integrations/sol/` and is not required for the demo.

## Run the web app

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Other scripts:

```bash
npm run build       # production build
npm run preview     # serve the production build
npm run check:secrets  # check that no secret is tracked by Git
```

## Layout

```
index.html        Vite entry point
src/              app code (JS, CSS)
public/           static assets
integrations/sol/ optional Python + WebODM backend
backend/          reserved slot (see docs/migration.md)
docs/             migration checklist and handover notes
scripts/          small helper scripts
.env.example      variable names only, no values
```

## Environment

Copy `.env.example` to `.env.local` and fill in your own values. Never commit
`.env.local`. Real secrets go in the host's secret settings. The optional
`VITE_SOL_API_BASE` variable points the browser at a separate Sol API.

## Optional backend

The Python backend with WebODM is optional. The demo works without it. If it
ships, see `integrations/sol/README.md` and `docs/migration.md`.

## Docs

- [docs/migration.md](docs/migration.md) — drop-in checklist for the export
- [docs/handover.md](docs/handover.md) — what Colin must give
- [LOCAL_DEMO.md](LOCAL_DEMO.md) — exact local demo setup
