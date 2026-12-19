# Handover: what Colin must give

Give these items to finish the import. Add secrets in your own project
settings. Do not send them in chat or email.

## 1. The project ZIP

- The project ZIP from the Manus task.
- If there is more than one version, the one you want live.
- Any note the export needs to run, for example a start command or a port.

## 2. A decision: does the backend ship now?

Choose one:

- **Demo only at first (recommended).** Import the web app, check it builds and
  runs, then decide on the backend. The `backend/` folder stays empty.
- **Backend ships now.** Add the Python code, WebODM calls and its start
  command with the ZIP.

## 3. Only if the backend ships

- The WebODM server address (a URL, for example `https://webodm.example.com`).
- A WebODM API token.
- How the backend starts: command, port and any system package it needs.

Add both values yourself in the host's secret settings, under these names:

- `WEBODM_URL`
- `WEBODM_TOKEN`

Never put them in a file, a commit or chat.

## 4. Where the app will be hosted

- The host name, for example Vercel, a VPS, or a Docker host.
- Who owns the account and the domain.
- Whether the backend runs on the same host or a different one.

## 5. Access and answers

- Repo access, if the final code goes to a Git host other than this one.
- Which Node.js version the demo runs today, if it is not the default.
- A name and contact for the person who answers questions about the demo.

## Checklist

- [ ] ZIP received and unpacked
- [ ] Backend decision made: ships / demo only
- [ ] If ships: `WEBODM_URL` added in project secrets
- [ ] If ships: `WEBODM_TOKEN` added in project secrets
- [ ] Host decided
- [ ] Build, type check and secret check pass on the import branch
