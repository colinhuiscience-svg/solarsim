# Migration: drop in the Manus export

Use this checklist when the Manus ZIP arrives. Do one step at a time and run
the check after each group of changes.

## 0. Before you start

1. Unpack the ZIP in a scratch folder outside the repo, for example
   `/tmp/manus-export`. Do not unpack it over the repo yet.
2. Look at its tree. Find the web app folder (usually the one with
   `package.json` and `app/` or `pages/`).
3. Note the Next.js version and every dependency in its `package.json`.
4. Branch the repo first: `git checkout -b import/manus-export`.

## 1. Folders the export fills

| Export folder | Goes to | Notes |
| --- | --- | --- |
| `app/`, `pages/`, `components/`, `lib/`, `hooks/`, `styles/`, `public/` | same path in repo root | app code, export wins |
| `package.json` dependencies | repo `package.json` | merge by hand, see step 3 |
| Python backend, WebODM client, `requirements.txt`, `Dockerfile` | `backend/` | only if the backend ships |
| tests, fixtures | next to the code they test | keep the export path |
| `next.config.*`, `tsconfig.json`, `middleware.ts` | repo root | ours wins, compare first |

If the export uses `src/`, keep `src/` and move our `app/` into it. Do not mix
both layouts.

## 2. Files that must be kept

These are ours. Do not overwrite them with export versions.

- `README.md`
- `docs/migration.md`, `docs/handover.md`
- `.gitignore`
- `.env.example`
- `scripts/check-secrets.sh`
- `backend/README.md` (merge the export's backend notes into it)

If the export has its own `README.md`, read it for the run steps, then keep
ours and copy any missing run step into our README.

## 3. Conflicts

Resolution order:

1. **App code** — the export wins. Its `app/`, `components/`, `lib/`, `styles/`
   and `public/` replace ours.
2. **Config** — ours wins. That means `tsconfig.json`, `next.config.ts`,
   `.gitignore`, `.env.example`, `package.json` scripts and the root layout
   choices we set. Add the export's settings only when they are needed to build.
3. **Docs** — ours wins. README, `docs/`, `backend/README.md`.
4. **Dependencies** — take the export's dependency list, keep our script names,
   then run `npm install` and let npm write the lockfile.
5. **Env names** — take the export's variable names, add them as empty entries
   to `.env.example` with one comment each. Never copy its values.

When unsure, keep ours and add the export's file under a new path. Then decide
in a follow-up.

## 4. Add the backend (only if Colin ships it)

1. Copy the Python files into `backend/`.
2. Add `requirements.txt` or `pyproject.toml` there.
3. Write the start command and the port into `backend/README.md`.
4. Add the variable names to `.env.example` — WebODM URL, WebODM token,
   backend URL. Leave the values empty.
5. Add `BACKEND_API_URL` to the web app's environment and call the backend
   from the server side only, so the token never reaches the browser.
6. Add the real values in the host's secret settings. Not in a file.
7. Check `.gitignore` covers `backend/.venv/`, uploads and WebODM output.

If Colin does not ship the backend, delete nothing. Leave `backend/` with its
README, and keep the variables in `.env.example` commented as optional.

## 5. Check after the drop-in

```bash
npm install
npm run typecheck
npm run build
npm run check:secrets
npm run dev
```

All five must pass, and the page must load. Then commit on the import branch.

## 6. Do not

- Do not commit `.env.local`, tokens or uploads.
- Do not paste a token into chat, an issue or a commit message.
- Do not deploy until the build passes and Colin confirms the host.
