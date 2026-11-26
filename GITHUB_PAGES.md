# SolarSim GitHub Pages and public Sol setup

## What GitHub Pages provides

GitHub Pages hosts the SolarSim frontend only. It cannot run Flask, WebODM, Docker, Python, or photogrammetry jobs. The Pages site must call a separate public HTTPS Sol API, and Sol must be able to reach WebODM server-to-server.

## Configure the Pages build

After creating the repository, open **Settings → Secrets and variables → Actions → Variables → New repository variable** and create:

```text
Name: VITE_SOL_API_BASE
Value: https://your-public-sol-api.example.com
```

This value is a public API origin, not a secret. Do not put `WEBODM_TOKEN` here. The included workflow reads this variable at build time. If it is blank, the frontend still builds but WebODM imports will not work from GitHub Pages because `/api` would point to the static Pages host.

## Deploy Sol

Deploy `integrations/sol` using its included `Dockerfile` on a server or container platform. Set these runtime variables in that platform's secret/environment settings:

```text
WEBODM_URL=https://your-webodm.example.com
WEBODM_TOKEN=your-token
WEBODM_PROJECT_ID=3
SOL_ALLOWED_ORIGINS=https://colinhuiscience-svg.github.io
SOL_MAX_UPLOAD_BYTES=104857600
SOL_MAX_WEBODM_PHOTOS=40
SOL_SCAN_COOLDOWN_SECONDS=30
PORT=5000
```

If the repository is named `solarsim`, the default Pages URL is:

```text
https://colinhuiscience-svg.github.io/solarsim/
```

Set `SOL_ALLOWED_ORIGINS` to the exact origin only; do not include the path `/solarsim/` in the CORS origin. If GitHub Pages uses a custom domain, use that domain instead.

## Deploy WebODM

A WebODM service running on your Mac at `http://localhost:8000` is not reachable by GitHub Pages users. Choose one of these approaches:

1. Run WebODM on the same VPS/private network as Sol and use its private or internal URL in `WEBODM_URL`.
2. Run WebODM on a managed server and expose it through an authenticated HTTPS endpoint reachable by Sol.
3. Use a secure private network/tunnel so only the Sol server can reach WebODM. Do not expose the WebODM token or admin UI to the browser.

The Sol backend must be able to call:

```text
GET  WEBODM_URL/
GET  WEBODM_URL/api/projects/3/
POST WEBODM_URL/api/projects/3/tasks/
GET  WEBODM_URL/api/projects/3/tasks/<task-id>/
```

## Verify

```bash
curl https://your-public-sol-api.example.com/api/health
```

Then open the Pages URL, select at least five overlapping photos in the Controls drawer, and start the WebODM scan. The browser uploads only to Sol; Sol submits the photos and token to WebODM; the completed terrain model is returned to SolarSim and replaces the default mainstage simulation.
