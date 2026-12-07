# SolarSim local demo on macOS

This package replaces the earlier demo ZIP. The interactive simulation, presets, technical dashboard, cost receipt and CSV export work without Docker, WebODM, a token or physical hardware. Real photo mapping and trusted weather retrieval use the optional local Sol backend.

## 1. Run the demo

Install Node.js 20 or 22 LTS if it is not already installed. Extract the ZIP into a new folder named `solarsim-local-demo` in Downloads. Keep your existing working Sol folder and private `.env` unchanged until you have confirmed this version works.

Open Terminal and run:

```bash
cd "$HOME/Downloads/solarsim-local-demo"
npm ci
npm run dev
```

Leave Terminal open and visit **http://localhost:3000** in your browser. If the guide appears, choose **Explore demo**. Try **Run model**, **Controls**, a scenario preset, **Technical dashboard**, the cost printer and **Export CSV**. Drag to orbit, right-drag or use a two-finger gesture to pan, and scroll/pinch to zoom. The percentage reset button returns to the fitted overview (100%).

Stop with Control+C. To run again, return to the folder and use `npm run dev`. If port 3000 is occupied by your older SolarSim process, stop that Terminal process first; do not run both versions on the same port.

`npm ci` needs internet for the first dependency installation. The interface uses Google Fonts with local system-font fallbacks. After dependencies are installed, the built-in simulation does not require an external API. Optional WebODM scans remain local; weather retrieval requires internet.

## 2. Optional: connect your existing local Sol/WebODM

If your current Sol backend already works, keep using it on port 5000. The new frontend proxies `/api` requests to **http://127.0.0.1:5000**. Open Controls and choose **Check again**. The built-in demo remains usable if the connection card reports that WebODM is not ready.

For a fresh backend setup, follow `integrations/sol/README.md`. A typical direct-macOS setup in a second Terminal is:

```bash
cd "$HOME/Downloads/solarsim-local-demo/integrations/sol"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
cp -n .env.example .env
chmod 600 .env
open -e .env
```

Keep `WEBODM_URL=http://localhost:8000` and `WEBODM_PROJECT_ID=3`. Replace only the `WEBODM_TOKEN` placeholder with your own token in this backend `.env`, save as plain text, and close the editor. Never paste the token into frontend files, GitHub or this chat. Then run:

```bash
python app.py
```

Leave Docker/WebODM running at **http://localhost:8000**, the backend at port 5000, and the frontend at port 3000. In another Terminal, inspect connectivity:

```bash
curl -s http://127.0.0.1:5000/api/health
```

A functioning service reports `service: "sol-analysis"` and `status: "ok"`. The WebODM fields depend on your actual configuration and whether Docker/WebODM is running. For the exact five-photo scan command and expected outputs, follow the backend README and `integrations/sol/scripts/test_webodm.sh`. Choose at least five clear, overlapping photos in the UI. This visual pass did not run your real WebODM scan or activate any hardware.

## Changes in this demo

The editorial identity and model-first design are retained. The menu and introduction no longer collide with the scene; HUD/zoom instruments are readable in both themes; mobile targets and drawer text are larger; help and receipts remain scroll-safe; inactive layers are keyboard-inert; the camera fits portrait/landscape and zooms about the panned target; reset displays 100%; blue PV cell faces are no longer hidden by frames. Full-screen blur effects were removed, and drag damping settles without permanent idle rendering.

The source includes previously saved CAD assets for continuity, but the active demo does not connect to or control them. Estimates remain educational and are not a site survey or bankable yield study.
