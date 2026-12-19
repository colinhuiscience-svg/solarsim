# Backend (optional)

This folder is empty on purpose. It is the place for the optional Python
backend and its WebODM integration.

The web app in `app/` does not import anything from here. Keep the backend
self-contained so it can be added, left out or removed without changing the
web app.

If Colin ships the backend, put these files here:

- `requirements.txt` or `pyproject.toml`
- the Python source, for example `main.py`
- a `Dockerfile` if the export has one
- this README, updated with the real start command

Do not commit these:

- `.venv/`, `__pycache__/`, Python build output
- uploaded photos and WebODM output
- model files
- `.env` files with real values

The app and the backend share variable names only. See `.env.example` in the
project root.

See `docs/migration.md` for the full steps.
