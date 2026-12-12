# Tracker behavior

## Data source

The content script observes changes to Mevein’s HUD wallet element and reads the active character name from the same HUD. It uses the wallet value shown by the client. Access to the Character statistics panel, the game socket, or a private API is unnecessary.

While a session is running, the tracker adds each observed wallet difference to the session total. The hourly rate is the total divided by elapsed active time in hours. The display waits until at least one second has elapsed before showing a rate.

Opening the Storage Keeper vault pauses an active session before wallet updates are counted. The active timer also stops. The tracker remains paused after the vault closes, and **Resume** starts from the latest wallet balance. This covers both deposits and withdrawals, including the deposit fee. Gold earned while paused is excluded too. Guild-bank transfers and other transactions still require a manual pause.

A paused session ignores wallet changes. Resuming sets a new wallet baseline. Reloading, signing out, or switching characters pauses a running session so changes made outside that character’s active session are excluded. The current session is stored in the browser tab and can be resumed after a reload. Closing the tab ends that storage session.

## Manual verification

1. Load the extension in Chrome, enter Mevein, and start a session.
2. Close Inventory and Character. Pick up gold and confirm the wallet change increases.
3. Pause, then make a wallet change. Confirm that the paused total and elapsed time hold steady.
4. Resume, pick up another gold pile, and confirm the total includes only the new gain.
5. End the session and confirm that the final rate stays visible. Start a new one and check that the total starts from zero.
6. Reload the game during a session and check that it returns paused with its previous total.
7. Open the Storage Keeper vault, deposit gold, and then withdraw gold. Close the vault and verify the session is still paused with the same total. Resume, pick up gold, and verify that only the new pickup changes the tally.
8. Drag the title bar and resize using the bottom-right grip. Resize or zoom the browser window, then reload and verify that the panel stays within view.
9. Install the Tampermonkey package with the unpacked extension disabled and confirm the same overlay appears.

Focus the title bar or resize grip and use the arrow keys to move or resize the panel with the keyboard. Hold Shift for larger steps.

The session controls and arithmetic were tested against a simulated HUD. The Mevein wallet display was observed during live farming, but this extension version has not yet been verified end to end on the live game.

## Troubleshooting

- **The overlay does not appear.** Confirm the extension is enabled in Chrome, reload the Mevein tab, and enter the game. Unpacked installation requires desktop Chrome or a compatible Chromium browser.
- **Chrome cannot load the folder.** Extract the ZIP and select the inner directory containing `manifest.json`.
- **The total moved after buying or selling.** The live meter measures net wallet change. Personal and account vault activity pauses the session automatically. Pause manually before purchases, sales, guild-bank transfers, or other wallet activity when isolating farming income.
- **The session is paused after a reload.** Resume once the same character is back in the world. The tracker starts from the wallet value it can see at that time.
