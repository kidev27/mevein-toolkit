# Mevein Gold Tracker

A lightweight Chrome extension that measures live gold per hour in the browser MMORPG [Mevein](https://mevein.com/play). The overlay follows your wallet while you play. Inventory and Character can both stay closed.

## Install

1. Download the extension ZIP from [Releases](https://github.com/kidev27/mevein-gold-tracker/releases). If you are working from the source repository, you can also use **Code → Download ZIP** and extract it.
2. Extract the archive into a folder you can leave in place.
3. In desktop Chrome, open `chrome://extensions` and enable **Developer mode**.
4. Select **Load unpacked**, then choose the extracted folder that contains `manifest.json`.
5. Reload the Mevein play tab and enter the game. **Gold Tracker** appears at the top of the page.

Chrome loads the extension from that folder. If you move it, remove the old entry in Chrome and load it again from the new location.

## Use the tracker

| Control | Behavior |
|---|---|
| **Start** | Records the current wallet and starts the session clock. |
| **Pause / Resume** | Freezes the total and timer. Resuming starts from the current wallet, so changes made while paused are excluded. |
| **End** | Freezes the final figures until you start another session. |
| **Minimize** | Keeps the hourly rate and elapsed time visible in a smaller overlay. |

The rate is the **net wallet change divided by active session hours**. If you gain 18,000 gold during a 15-minute session, the estimated rate is 72,000 gold/hour. Purchases, sales, transfers, and gold lost on death also count toward the wallet change. Pause around those actions if you want to compare farming routes.

For a farming-only total, compare **Character → Statistics → More → Gold from monsters** before and after a run. Mevein’s stat includes Rift Stone gold. [Tracker behavior and troubleshooting](docs/tracker.md)

## Privacy and permissions

The extension runs only on Mevein’s play page. It reads the HUD and keeps one session in the tab’s browser storage. It makes no network requests of its own and sends no game data to a server. It does not automate movement, combat, looting, or trading.

## Development

The extension uses plain JavaScript and CSS with Chrome Manifest V3. There is no build step or dependency installation. Load this directory as an unpacked extension during development. After edits, reload it at `chrome://extensions`, then reload the game tab.

| File | Purpose |
|---|---|
| [manifest.json](manifest.json) | Extension metadata and page scope. |
| [tracker.js](tracker.js) | Reads the HUD and manages session state and controls. |
| [tracker.css](tracker.css) | Styles the overlay. |
| [docs/tracker.md](docs/tracker.md) | Data source, edge cases, and manual verification. |
| [CHANGELOG.md](CHANGELOG.md) | Version history. |
