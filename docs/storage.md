# Storage Search

Open the bag and pause briefly on each page. At a Storage Keeper, visit **Character**, **Character II**, **Account** and **Account II**. Open **Scan details** to see which pages still need a visit. The Toolkit reads visible squares and their English tooltips. It never changes pages or moves an item for you.

Type part of a name to search while away from town. Click a row for locations, slot numbers, quantities and local observation times. Select the star to pin an item for this character. Clear the search to see pins, including items you have used up. Search groups stacks and equipment by displayed name, ignoring the upgrade suffix. It excludes worn gear, guild storage and Lost & Found. Icons come from the game's visible canvases and are kept in memory for this session.

## Reading a count

| Label | Meaning |
| --- | --- |
| Recent | Observed within five minutes |
| Cached | Older than five minutes, up to an hour |
| Outdated | Older than one hour |
| Unknown | No reliable observation |
| Refresh | A move or failed tooltip read needs a recheck |

Partial totals include the last quantities seen on cached and outdated pages. Pages marked **Refresh** are excluded to avoid counting the same item twice. Zero requires a recent scan of every page in that location. Revisit a flagged page to refresh it. After a withdrawal, sort or bulk transfer, check every affected bag page because the game can choose a hidden destination.

The Upgrade Planner uses recent observations. **Ready** means the bag covers the materials and you have enough gold. **In storage** lists the withdrawals needed. **Missing** means there is a confirmed shortage of gold or materials. **Unconfirmed** means there is insufficient evidence to decide. A partial bag can still prove you have enough if recent pages alone cover the attempt and no bag transfers are pending. A typed or blacksmith count applies to the planner only. It expires after five minutes or the next bag scan.

## Data and limits

The public game client (build `3bab18485f8b`) assigns the bag on inventory updates. It replaces the character and account vault arrays only when those fields are present. The Toolkit shares one page scanner between both panels and reads the rendered UI without opening another connection. Inventory redraws, page changes and opening a game window trigger a scan. Opening the search panel alone does not change stored timestamps. Reloads keep original times unless the game shows the page again. Changes made while the Toolkit cannot observe the game may go unnoticed until the next scan.

Page contents and timestamps use local storage on the game site. Account tabs use the login label displayed on the character selection screen. Pins, the bag and personal tabs also use the character name. Without a readable login label, the account tabs stay separate per character. Clearing site data removes these records. Disable both Storage Search and Upgrade Planner to stop scanning.

## Manual checks

1. Scan a single stack of 100. Drag it across pages, then deposit and withdraw it. Revisit the flagged pages in different orders. No confirmed total should exceed 100. Add another identical stack and verify 200.
2. Pin an item, use the last one, scan all pages and reload. Confirm the pin remains at zero. Switch characters and check that only the account tabs carry over.
3. Check the planner with enough gold and a bag short of one material. Verify that a known vault supply shows the withdrawal. Revisit the bag after withdrawing and check Ready. Repeat with insufficient gold.
4. Repeat in the Chrome extension and the generated userscript. Verify that a blocked hover marks the page for refresh, and that drag, resize, minimize and the settings switch work.
