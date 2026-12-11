# Fly Brain web

The Fly Brain website: an Apple-style homepage (`index.html`) and a reskinned web app (`app/`).

## How it fits together

- `index.html` is the new homepage. It is a single self-contained file (inline CSS and JS).
- `app/index.html` loads the original compiled Fly Brain app bundle, then layers `app/apple.css` (the new look) and `app/apple.js` (motion: sliding sidebar highlight, panel transitions, sentence-case labels) on top. The app's logic is unchanged.
- `vercel.json` sends every path that is not a file in this repo (`/assets`, `/model`, `/connectome`, `/downloads`, `/api`, `/account`, icons and so on) to the previous deployment at `fly-brain-web.vercel.app`, so downloads, model files and the simulation keep working. It also sets the cross-origin isolation headers the simulation needs on `/app/`.

## Deploying

Import this repository in Vercel as a static project (no build command, output directory = repo root).

## Making it independent of the old deployment

Download the old deployment's files from the Vercel dashboard (Deployment, then Source, then the output files), copy `assets/`, `model/`, `connectome/`, `downloads/`, `icons/`, `account/`, `manifest.webmanifest`, `favicon.svg` and the `api/` functions into this repo, and remove the catch-all rewrite from `vercel.json`.

## Windows and Mac apps

`desktop/` holds the Fly Brain desktop app (Electron, with the fly brain model bundled). GitHub Actions builds
`FlyBrain-Setup.exe` and the Mac beta `.dmg` files and publishes them as a GitHub release; the homepage's downloads
link to the latest release. See [desktop/README.md](desktop/README.md).
