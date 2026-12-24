# Game Jolt publishing

Spectrum Game Maker's Game Jolt page is live at <https://gamejolt.com/games/spectrum-game-maker/1135457> (Early Access, All Ages), with version **0.1.0** published: a Browser **HTML** build for **Play** and `Spectrum-Game-Maker-Windows.zip` for the Windows **Download**. The repository builds both from source on GitHub Actions and keeps the latest zips on the `gamejolt-build` branch for Game Jolt to fetch. The repository is public so the zips kept on the `gamejolt-build` branch can be fetched from `raw.githubusercontent.com` by the Game Jolt dashboard.

## Game Jolt page

| Item | Value |
| --- | --- |
| Game page | <https://gamejolt.com/games/spectrum-game-maker/1135457> (game ID `1135457`) — published |
| Package | Spectrum Game Maker (`1169492`), free, primary |
| Release | `0.1.0` (release ID `1584420`) — published with 2 builds |
| Maturity | All Ages |
| Thumbnail | uploaded (1280×720 PNG) on the Design tab |
| Repository | <https://github.com/christopherstones57-tech/Spectrum-Game-Maker> (public) |
| Website link | <https://christopherstones57-tech.github.io/Spectrum-Game-Maker/> |
| Browser build | `Spectrum-Game-Maker-browser.zip`, 167 KB, `HTMLActive` at **1000 × 750** |
| Windows download | `Spectrum-Game-Maker-Windows.zip`, 7 MB, with `Spectrum Game Maker.exe` at the root, `DownloadableActive` for **Windows** and **Windows 64-bit**, launch option `Spectrum Game Maker.exe` |
| Latest zips | <https://raw.githubusercontent.com/christopherstones57-tech/Spectrum-Game-Maker/gamejolt-build/Spectrum-Game-Maker-browser.zip> and <https://raw.githubusercontent.com/christopherstones57-tech/Spectrum-Game-Maker/gamejolt-build/Spectrum-Game-Maker-Windows.zip> |
| Repository secrets | `GAMEJOLT_GAME_ID` (`1135457`) and `GAMEJOLT_PACKAGE_ID` (`1169492`) are defaulted in the workflow; `GJPUSH_TOKEN` still needed for automatic GJPush uploads |

## What the workflow does

`.github/workflows/gamejolt.yml` runs on every push to `main` that touches the app, the launcher or the workflow, and on **Actions → Publish to Game Jolt → Run workflow**. It has three jobs:

- **windows** (windows-latest) — runs the launcher tests in `windows/`, builds `SGM.exe` from `windows/` with Go (`GOOS=windows GOARCH=amd64`, no console window), checks that it starts with the `MZ` program header, and attaches it to the run as the `sgm-windows-exe` artifact.
- **publish** (ubuntu, after **windows**) — packs the app's own files listed in `scripts/gamejolt-files.txt` twice:
  - `Spectrum-Game-Maker-browser.zip`: `index.html`, its scripts, its stylesheet and the icons, with `index.html` at the root. This is the build Game Jolt plays in the page.
  - `Spectrum-Game-Maker-Windows.zip`: the same files plus `Spectrum Game Maker.exe` at the root, stored whole. This is the download Windows players unzip and run.
  - It checks that `index.html` is at the root of the browser zip and `Spectrum Game Maker.exe` is at the root of the Windows zip, writes `SHA256SUMS.txt`, attaches the two zips and the checksums to the run as the `gamejolt-browser-build`, `gamejolt-windows-build` and `gamejolt-checksums` artifacts, and force-pushes the zips to the one-commit `gamejolt-build` branch so `raw.githubusercontent.com` serves them to the Game Jolt dashboard (CORS `*`).
- **upload** (ubuntu, after both) — when `GJPUSH_TOKEN` is set, downloads the two zips and uploads both to the same Game Jolt release with Game Jolt's official [GJPush](https://github.com/gamejolt/cli) CLI. The browser zip goes first with `--browser` (creating the release); the Windows zip follows without `--browser`, which is GJPush's downloadable build mode. The release version is `0.1.<run number>` automatically, or the `release` input given when the workflow is run by hand. Without the secret the job stays green and prints a notice, and the zips remain on the `gamejolt-build` branch and in the run's artifacts.

## Repository secret

Add **GJPUSH_TOKEN** at <https://github.com/christopherstones57-tech/Spectrum-Game-Maker/settings/secrets/actions>:

| Secret | Value | Notes |
| --- | --- | --- |
| `GJPUSH_TOKEN` | GJPush service API token | required for automatic GJPush uploads |
| `GAMEJOLT_GAME_ID` | `1135457` | optional: the workflow already defaults to this game ID |
| `GAMEJOLT_PACKAGE_ID` | `1169492` | optional: the workflow already defaults to this package ID |

GJPush is Game Jolt's experimental upload CLI. Its token is handed out by Game Jolt (yariv@gamejolt.com); a normal Game Jolt API key is not the same thing. Tokens are requested with the Game Jolt profile and game page links — for this game, <https://gamejolt.com/@Stonky73> and <https://gamejolt.com/games/spectrum-game-maker/1135457>. Release `0.1.0` was uploaded from the `gamejolt-build` zips through the dashboard because the token is not set yet; once the token is in the secret, the next push or **Run workflow** uploads both builds automatically.

## Build cards

On the Game Jolt dashboard release edit page (<https://gamejolt.com/dashboard/games/1135457/packages/1169492>):

- Browser build: **Browser** / **HTML**, **Width `1000`**, **Height `750`** (`HTMLActive`).
- Windows build: **Windows** and **Windows 64-bit** ticked (the ZIP is portable, so **Is Installer?** stays off), launch option **`Spectrum Game Maker.exe`** (`DownloadableActive`).

GJPush does not set platform ticks or HTML embed sizes itself, so after a future automatic upload those fields belong on the new release's build cards.

## Uploading without the token

The latest zips are always on `gamejolt-build`, and every workflow run also attaches the browser zip, the Windows zip and `SHA256SUMS.txt` under **Actions → Publish to Game Jolt → latest run → Artifacts**. Because the repository is public, `raw.githubusercontent.com` serves those zips to the Game Jolt dashboard tab (CORS `*`); fetch them in the release edit page with `eval` and hand them to the page's upload inputs:

```js
const base = 'https://raw.githubusercontent.com/christopherstones57-tech/Spectrum-Game-Maker/gamejolt-build/';
async function uploadZip(name, input) {
  const r = await fetch(base + name);
  if (!r.ok) throw new Error(name + ' ' + r.status);
  const file = new File([await r.blob()], name, { type: 'application/zip' });
  const dt = new DataTransfer(); dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
const inputs = document.querySelectorAll('input[type=file]');
await uploadZip('Spectrum-Game-Maker-browser.zip', inputs[1]); // Upload Browser Build
```

The browser build goes into the **Upload Browser Build** input (width `1000`, height `750`), the Windows zip into **Upload Downloadable Build** (tick **Windows** and **Windows 64-bit**, leave **Is Installer?** off, launch option `Spectrum Game Maker.exe`). Click **Save Release** / **Publish Release**, and publish the game page itself once the thumbnail and details are filled in.

## Windows launcher

`windows/` holds a small Go program that serves the app's own files on `127.0.0.1` and opens them in Edge, Chrome or Brave in a window with no address bar (`--app=`). The ports are 47831–47836, and the window keeps its own profile in `%LocalAppData%\Spectrum Game Maker` so the games being built stay in the window. If no Edge, Chrome or Brave is found, the address is handed to the default browser and the program serves the files for 30 minutes after the last request. `windows/main.go` only serves files inside the unpacked folder; every request is read as a path inside it. `Spectrum Game Maker.exe` is at the root of the Windows zip, and the app's files are beside it.

The program is not code-signed, so Windows SmartScreen shows an "Unknown publisher" warning on first run: choose **More info → Run anyway**. The folder unzipped from the Windows zip is the whole app; no internet is needed.

## Listing copy

**Title:** Spectrum Game Maker

**Short description:** A block-based ZX Spectrum game maker in your browser: paint rooms, draw sprites, write beeper sounds, play it with keyboard, touch or a wired or Bluetooth joypad, and export a real .tap, .sna or standalone HTML game. No install, no ROMs, no account, no uploads.

**Tags:** `#zxspectrum #spectrum #gamedev #maker #pixelart #retro #8bit #platformer #windows #browser`

**Long description:**

A block-based ZX Spectrum game maker in the spirit of Arcade Game Designer, running entirely in the browser. Everything stays on your device. Draw 8x8 tiles and sprites, paint rooms up to three screens wide, link rooms with doors, place bad guys with patrol, chase, jump, shooter and static behaviours, give sounds a beep pattern with the square-wave beeper, set lives, pickup score, jump and walk speed, stomping bad guys and an optional title screen, then play the game right there and export a real .tap tape, .sna snapshot or standalone HTML game.

Features
- Blocks: empty, solid, ladder, hazard, pickup, exit, door, key, locked, crumbling, conveyor, moving, appearing and spring blocks, drawn in an 8x8 pixel editor with flip, mirror and zoom.
- Bad Guys: the hero and enemies drawn as 8x8 sprites with up to four frames each; behaviours patrol, chase, jump, shoot and static.
- Level: paint 32x24 rooms, 1 to 3 screens wide with smooth scrolling, set the start point, doors that link rooms and a doors list that warns when a door leads nowhere.
- Map: a card per room showing its thumbnail and every link, with broken doors in red.
- Sounds: a short beeper pattern for bad guy, pickup, jump, death and exit, played with a square-wave oscillator and carried into the .tap and .sna exports.
- Play: run the game in the editor with on-screen pad, keyboard or a wired or Bluetooth joypad — left stick or D-pad moves, A jumps, X fires. Lives, keys held and score show in the HUD.
- Game settings: starting lives, pickup score, jump, walk, stomp bad guys and an optional title screen built from one of your rooms.
- Tape test: run the assembled Z80 program in the app's own emulator inside a grey TV-style frame.
- Save: memory map for 48K or 128K, project download/upload, named saves, and export to a real .tap, a .sna snapshot or a standalone playable HTML file.
- Memory meter: see what the finished game costs on a real 48K or 128K Spectrum: 6912 bytes of screen, engine and stack, blocks, sprites, sounds and 768 bytes per room.

Controls
Play tab and standalone HTML: arrow keys or A/D walk, up or space jumps, up/down climb ladders, X or SHOOT fires. On a wired or Bluetooth joypad: left stick or D-pad moves, A jumps, X, B, Y, shoulder or trigger fires. Exported tape: O/P walk, Q/A climb, SPACE jumps, X fires.

Good to know
- The app runs entirely in the browser and works on phone, tablet or desktop. No boot ROMs needed to build, test or export.
- The Windows download is not code-signed, so Windows SmartScreen may ask you to confirm before running it. The Windows app opens in a window of Edge, Chrome or Brave and serves its own files on 127.0.0.1; no internet is needed.
