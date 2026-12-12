# Mevein Gold Tracker

A lightweight Chrome extension that measures live gold per hour in the browser MMORPG [Mevein](https://mevein.com/play). The overlay follows your wallet while you play. Inventory and Character can both stay closed.

## Install

Choose either installation method. The tracker currently supports desktop browsers.

### Chrome extension

1. Open [Releases](https://github.com/kidev27/mevein-gold-tracker/releases/latest) and download **Source code (zip)** under **Assets**. If you are working from the source repository, you can also use **Code → Download ZIP** and extract it.
2. Extract the archive into a folder you can leave in place.
3. In desktop Chrome, open `chrome://extensions` and enable **Developer mode**.
4. Select **Load unpacked**, then choose the extracted folder that contains `manifest.json`.
5. Reload the Mevein play tab and enter the game. **Gold Tracker** appears at the top of the page.

Chrome loads the extension from that folder. If you move it, remove the old entry in Chrome and load it again from the new location.

### Tampermonkey

1. Install Tampermonkey from its official browser store if you do not already have it.
2. Open the [v0.2.0 userscript](https://raw.githubusercontent.com/kidev27/mevein-gold-tracker/v0.2.0/mevein-gold-tracker.user.js), then click **Install** in Tampermonkey.
3. Reload Mevein. If the link opens as plain text, use Tampermonkey’s **Utilities → Import from file** with `mevein-gold-tracker.user.js` from the release ZIP.

## Use the tracker

| Control | Behavior |
|---|---|
| **Start** | Records the current wallet and starts the session clock. |
| **Pause / Resume** | Freezes the total and timer. Resuming starts from the current wallet, so changes made while paused are excluded. |
| **End** | Freezes the final figures until you start another session. |
| **Minimize** | Keeps the hourly rate and elapsed time visible in a smaller overlay. |
| **Move / resize** | Drag the title bar or the bottom-right grip. The tracker remembers its position and size and fits within the browser window. |

The rate is the **net wallet change divided by active session hours**. If you gain 18,000 gold during a 15-minute session, the estimated rate is 72,000 gold/hour. Purchases, sales, transfers, and gold lost on death also count toward the wallet change. Opening the personal or account vault pauses a running session. Close the vault and click **Resume** after transferring gold. Pause manually around other wallet activity when comparing farming routes.

For a farming-only total, compare **Character → Statistics → More → Gold from monsters** before and after a run. Mevein’s stat includes Rift Stone gold. [Tracker behavior and troubleshooting](docs/tracker.md)

## Privacy and permissions

The extension runs only on Mevein’s play page. It reads the HUD and keeps one session in the tab’s browser storage. It makes no network requests of its own and sends no game data to a server. It does not automate movement, combat, looting, or trading.

## Development

The extension uses plain JavaScript and CSS with Chrome Manifest V3. The Chrome extension needs no build step or dependencies. Load this directory as an unpacked extension during development. After edits, reload it at `chrome://extensions`, then reload the game tab.

| File | Purpose |
|---|---|
| [manifest.json](manifest.json) | Extension metadata and page scope. |
| [layout.js](layout.js) | Moves and resizes the desktop panel and remembers its placement. |
| [tracker.js](tracker.js) | Reads the HUD and manages session state and controls. |
| [tracker.css](tracker.css) | Styles the overlay. |
| [docs/tracker.md](docs/tracker.md) | Data source, edge cases, and manual verification. |
| [CHANGELOG.md](CHANGELOG.md) | Version history. |

After editing the extension, run `node scripts/build-userscript.cjs` to regenerate the Tampermonkey file. Run the same command with `--check` to check that the generated file matches its sources.
