# Sol — WebODM site-estimation integration

This package runs the Sol backend and connects to WebODM. It can connect to WebODM in Docker on the same computer as the user. The public SolarSim GitHub Pages frontend can then call the local connector at `127.0.0.1:5000`; the browser uploads to Sol, and only Sol talks to WebODM. It accepts **at least five overlapping photos**, submits them to WebODM project `3`, polls the asynchronous task, and returns a normalized digital site model with estimated terrain, usable area, panel count, and exposure data.

This package is **digital-model-only**. It does not connect to servos, relays, valves, pumps, LED hardware, or any other physical actuator.

## Cross-device production architecture

For local-processing mode, `localhost` means the user’s own device. Every user must install Docker/WebODM and run Sol locally; GitHub Pages cannot launch those applications automatically:

```text
SolarSim GitHub Pages
        │ local HTTPS-page request to 127.0.0.1:5000
        ▼
User’s Sol connector
        │ localhost
        ▼
User’s WebODM in Docker
```

For a zero-install public service, use this topology instead:

```text
User browser (phone/laptop/tablet)
        │ HTTPS upload to Sol
        ▼
Public Sol API (server/VPS/container)
        │ private server-to-server request
        ▼
WebODM on the same server/network
```

The frontend uses local Sol at `http://127.0.0.1:5000` when it is opened from GitHub Pages, and uses the Vite `/api` proxy during local development. Never put `WEBODM_TOKEN` in frontend configuration. Set `WEBODM_URL`, `WEBODM_TOKEN`, `WEBODM_PROJECT_ID`, and `SOL_ALLOWED_ORIGINS` only in the Sol environment. Add the exact SolarSim origin to `SOL_ALLOWED_ORIGINS`:

```env
SOL_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,https://colinhuiscience-svg.github.io
```

## Prerequisites

- macOS with Python 3.11 or newer.
- Docker Desktop running WebODM.
- WebODM reachable at `http://localhost:8000`.
- A WebODM API token and project ID `3`.
- At least five overlapping JPG, PNG, or WEBP photos of the same site. More overlapping views and consistent lighting generally improve photogrammetry.

## 1. Install and configure

From Terminal, extract the ZIP and enter the package directory:

```bash
cd /path/to/sol
python3 --version
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
cp -n .env.example .env
```

Open `.env`:

```bash
nano .env
```

Replace only this value with your token:

```env
WEBODM_TOKEN=paste-your-token-here
```

The expected local settings are:

```env
WEBODM_URL=http://localhost:8000
WEBODM_PROJECT_ID=3
SOL_HOST=127.0.0.1
SOL_PORT=5000
```

Save the file, then restrict its permissions:

```bash
chmod 600 .env
```

The token is read only by the Python backend. It is never returned to the browser and must not be committed to Git or pasted into SolarSim frontend code.

## 2. Verify WebODM connectivity

First verify that Docker/WebODM responds:

```bash
curl -i http://localhost:8000/
```

A reachable installation should return an HTTP response, commonly `200`, `301`, `302`, or an authentication-related response. Then verify access to project `3` using the token:

```bash
set -a
source .env
set +a
curl -fsS \
  -H "Authorization: JWT $WEBODM_TOKEN" \
  "$WEBODM_URL/api/projects/$WEBODM_PROJECT_ID/"
```

A successful response is JSON describing project `3`. If you receive `401` or `403`, the token is missing, expired, or lacks access to that project.

## 3. Start Sol locally

With the virtual environment active and `.env` configured:

```bash
python app.py
```

Expected startup behavior is a Flask service listening at:

```text
http://127.0.0.1:5000
```

Leave this Terminal window running. Open a second Terminal window and check health:

```bash
curl http://127.0.0.1:5000/api/health
```

Expected response:

```json
{"schemaVersion":1,"service":"sol-analysis","status":"ok","webodmConfigured":true}
```

When you open the GitHub Pages SolarSim site, the Site Import panel performs the same local health check and explains whether Sol and the WebODM configuration are ready. Use **Help** there for the installation and five-photo walkthrough.

## 4. Run the five-photo WebODM test

Put at least five overlapping photos in a folder. For a five-photo test, use these names:

```text
photos/photo-01.jpg
photos/photo-02.jpg
photos/photo-03.jpg
photos/photo-04.jpg
photos/photo-05.jpg
```

Run the included test script:

```bash
./scripts/test_webodm.sh photos/photo-01.jpg photos/photo-02.jpg photos/photo-03.jpg photos/photo-04.jpg photos/photo-05.jpg
```

The script submits five or more photos to Sol, prints the queued WebODM task ID, and polls until the task completes or fails.

You can also submit manually:

```bash
curl -sS -X POST http://127.0.0.1:5000/api/webodm/scan \
  -F "images=@photos/photo-01.jpg" \
  -F "images=@photos/photo-02.jpg" \
  -F "images=@photos/photo-03.jpg" \
  -F "images=@photos/photo-04.jpg" \
  -F "images=@photos/photo-05.jpg"
```

The initial successful response has this shape:

```json
{"projectId":"3","status":"queued","taskId":12345,"webodm":{...}}
```

Poll the returned task ID, replacing `12345`:

```bash
curl -sS http://127.0.0.1:5000/api/webodm/scan/12345
```

While WebODM is processing, the response has `status: "running"`. On success, it has `status: "completed"` and a `siteModel` containing:

- `site` dimensions and confidence metadata;
- `terrain.heightsM` with 64 normalized terrain samples;
- `terrain.bounds` where available;
- `estimate.usableAreaM2`;
- `estimate.panelCount`;
- `estimate.systemSizeKw`;
- WebODM task and source metadata;
- solar exposure values where the configured analysis can provide them.

Photogrammetry may take several minutes or longer depending on the number and resolution of photos and the WebODM processing node.

## 5. Run the local contract tests

```bash
python -m pytest -q tests/test_contracts.py
```

The current tests verify the bounded simulation packet contract. They do not energize or connect to physical hardware.

## Troubleshooting

### `Connection refused` on port 8000

Check Docker Desktop and WebODM containers:

```bash
docker ps
docker compose ps
```

Then retry:

```bash
curl -i http://localhost:8000/
```

### `401` or `403` from WebODM

Confirm the token is in `.env`, that it has not expired, and that it can access project `3`:

```bash
printf 'Token length: '
printf '%s' "$WEBODM_TOKEN" | wc -c
curl -fsS -H "Authorization: JWT $WEBODM_TOKEN" "$WEBODM_URL/api/projects/3/"
```

Do not print the token itself.

### Sol says at least five photos are required

The browser and backend intentionally reject fewer than five images. Use five or more valid JPG, PNG, or WEBP files.

### The scan fails after being queued

Inspect the WebODM task directly in the WebODM UI and check that the photos have sufficient overlap, consistent focus, and useful viewpoint variation. Also check the Sol Terminal log for the task ID and WebODM error response.

### What to send back for debugging

Send:

- the HTTP status code;
- the JSON error message with any token removed;
- the command used, replacing photo paths and tokens with placeholders;
- the output of `docker ps`;
- the output of `curl -i http://localhost:8000/`;
- the Sol Terminal traceback if one appears.

Never send `.env`, the raw token, or private photos unless you explicitly intend to share them.


## Cross-device production deployment

For remote users, deploy the Sol backend with the included `Dockerfile` on a public HTTPS-capable server or container platform. Run WebODM on that server or on a private network reachable by the Sol container. Do not point a public deployment at `http://localhost:8000` unless WebODM is inside the same server/container network.

Set these variables in the server environment or secret manager, never in SolarSim source or browser code:

```text
WEBODM_URL=https://webodm.example.com
WEBODM_TOKEN=<server-side token>
WEBODM_PROJECT_ID=3
SOL_ALLOWED_ORIGINS=https://sol.example.com
SOL_MAX_UPLOAD_BYTES=104857600
SOL_MAX_WEBODM_PHOTOS=40
SOL_SCAN_COOLDOWN_SECONDS=30
PORT=5000
```

Serve the SolarSim frontend at `https://sol.example.com` and route `/api/*` to the Sol container. This recommended same-origin setup needs no API URL at build time. If the frontend and Sol API are on different origins, set `VITE_SOL_API_BASE=https://sol-api.example.com` from `.env.public.example` during the Vite build, use HTTPS for both origins, and set `SOL_ALLOWED_ORIGINS` to the exact frontend origin.

Verify `GET https://sol.example.com/api/health` (or the separate API origin) returns JSON with `status: "ok"` before uploading photos. The API enforces the five-photo minimum, upload size, maximum photo count, and a basic per-client cooldown because WebODM jobs are expensive. For high traffic, add account authentication/quota and a shared gateway rate limiter; the in-process cooldown is a safety baseline, not a complete abuse-prevention system.
