# Fly Brain for Windows and Mac

The Fly Brain desktop app. It bundles the whole open-source fly brain simulation, so it runs offline, and
adds game control: the fly watches a game window through its compound eyes, and its walking, turning and
flight neurons press your keys.

## What's inside

| file | what it does |
|---|---|
| `main.js` | Electron main process. Serves the app and the model from `flybrain://app/` with the cross-origin isolation headers the simulation needs, lists windows to capture, runs the key helper, registers F8, auto-updates from GitHub Releases. |
| `preload.js` | The small, typed bridge the UI uses to reach the native side. |
| `keys.js`, `keys.ps1`, `keys-mac.swift` | Key output. On Windows a PowerShell helper sends hardware scan codes with `SendInput`; on macOS a small Swift helper posts `CGEvent`s (built into a universal binary by `scripts/build-keys-mac.sh`). Either way keys go out only while the picked window is in front, and everything lets go when it isn't, on stop, on F8 and on exit. |
| `ui/` | The app: Apple-style shell, home, game control, key mappings, settings, command palette (Ctrl+K). `ui/drives.js` turns the fly's motor readout into key presses (with tests in `scripts/drives.test.mjs`). `ui/skin/model.css` restyles the model's own pages. |
| `scripts/build-model.mjs` | Builds [Lulzx/fly-brain](https://github.com/Lulzx/fly-brain) (MIT) at a pinned commit into `model/`, with a small patch that lets a captured game window stand in for the fly's view of the arena. |
| `scripts/smoke.mjs` | Launches the real app, wakes the brain, checks the fly lives and accepts game vision, visits every page and saves screenshots. |

## Build

Windows or macOS, Node 22:

```sh
cd desktop
npm ci
npm test
npm run model     # clones and builds the fly brain into model/ (about 90 MB)
npm start         # run the app
npm run dist      # Windows: dist/FlyBrain-Setup.exe
npm run keys:mac  # macOS: build the key helper (needs Xcode command line tools)
npm run dist:mac  # macOS: dist/FlyBrain-mac-arm64.dmg and FlyBrain-mac-x64.dmg
```

GitHub Actions (`.github/workflows/desktop.yml`) does all of this on every pull request that touches
`desktop/`, and uploads the installer and screenshots as artifacts. A push to `main` also publishes a
GitHub release `v<version>`; the website's downloads link to
`releases/latest/download/FlyBrain-Setup.exe` and `FlyBrain-mac-<arch>.dmg`, and the Windows app updates itself from it. To ship an
update, bump `version` in `package.json`.

## Notes

- The installer is not code-signed, so Windows SmartScreen shows "Windows protected your PC" the first
  time. Choose **More info**, then **Run anyway**. Signing needs a code-signing certificate.
- The Mac beta is ad-hoc signed, not notarized: the first time, macOS asks you to approve it under System Settings >
  Privacy & Security (**Open Anyway**). It can't update itself (macOS requires a Developer ID signature for that), so
  Settings > Updates checks GitHub and links to the download. Game control needs Screen Recording and Accessibility.
- F8 starts and stops game control from anywhere (fn F8 on most Mac keyboards).
- Some games ignore synthetic input or need the app to run as administrator to receive keys.
