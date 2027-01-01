# Mevein Toolkit

A lightweight Chrome extension for the browser MMORPG [Mevein](https://mevein.com/play), also available for Tampermonkey. The tools appear only after you enter the game. Press <kbd>]</kbd> or use the sliders in any panel header to open settings.

- **Gold / XP Tracker** measures live gold and XP per hour, and shows your Item Find in its title bar. It follows your wallet and XP bar while you play, so Inventory and Character can both stay closed.
- **Upgrade Planner** shows the gold and materials the next upgrade and the rest of the way to +9 take, what you have, and what you still need. You can keep it open while farming, away from the blacksmith.
- **Boss Timers** tracks your Werewolf hunt cooldown and estimates when the Crypt reopens after a Demonic Reaper defeat, and when Archangel Seraphiel is back.

## Install

Choose either installation method. The toolkit currently supports desktop browsers.

### Chrome extension

1. Open [Releases](https://github.com/kidev27/mevein-toolkit/releases/latest) and download **Source code (zip)** under **Assets**. If you are working from the source repository, you can also use **Code → Download ZIP** and extract it.
2. Extract the archive into a folder you can leave in place.
3. In desktop Chrome, open `chrome://extensions` and enable **Developer mode**.
4. Select **Load unpacked**, then choose the extracted folder that contains `manifest.json`.
5. Reload the Mevein play tab and enter the game. **Gold / XP Tracker** appears at the top of the page, **Boss Timers** on the left and **Upgrade Planner** on the right.

Chrome loads the extension from that folder. If you move it, remove the old entry in Chrome and load it again from the new location.

### Tampermonkey

1. Install Tampermonkey from its official browser store if you do not already have it.
2. Open the [v0.35.0 userscript](https://raw.githubusercontent.com/kidev27/mevein-toolkit/v0.35.0/mevein-toolkit.user.js), then click **Install** in Tampermonkey.
3. Reload Mevein. If the link opens as plain text, use Tampermonkey’s **Utilities → Import from file** with `mevein-toolkit.user.js` from the release ZIP.

Upgrading from Mevein Gold Tracker 0.2.x: the script was renamed, so Tampermonkey installs it as a new script. Delete the old **Mevein Gold Tracker** script in Tampermonkey’s dashboard. Your gold session and panel position are kept.

## Customize the Toolkit

- **Tools** turns Gold / XP Tracker, Boss Timers, Upgrade Planner, Gear Export, Tooltip Images and Chat Copy on or off individually. Turning off Gold / XP Tracker pauses a running session. You can also right-click a panel (Gold / XP Tracker, Boss Timers, Upgrade Planner) to minimize, expand or hide it; a hidden panel comes back with its switch here.
- **Layout** chooses which panels start minimized on the next load. **Snap to grid** shows a 16-pixel grid while dragging or resizing panels and customized chat. **Lock panel positions** also hides the chat handles. Settings can still be moved while locked.
- **Chat** customizes the existing desktop chat window. Enable **Customize chat** to get started.
- **Loot** highlights selected drops on the ground. Enable **Highlight ground loot** to get started.
- **Alerts** controls Boss Timers reminders and optional sound.
- **Updates** checks the latest published Toolkit release when you enter the game after each login and every 24 hours while playing. Resuming a tab after a reload or switching characters reuses the cached result until the next check is due. **Check now** refreshes immediately. The check never installs software.

When an update is available, a gold dot appears on the settings buttons. Choose **What's new** for release notes, **Later** to dismiss the popup for this tab session, or **Skip this version** in Updates to hide reminders for that release. Checks continue. **Update** opens the tagged script in Tampermonkey or the GitHub release for unpacked Chrome extensions. For Chrome, extract the source ZIP over your installed files and reload the extension in `chrome://extensions`. Refresh Mevein after updating.

Drag a header to move a panel. Use the lower-right corner to resize it. The minus and plus buttons minimize and expand a panel. Press <kbd>Esc</kbd> to close settings. Your preferences stay in this browser.

## Settings profiles and share codes

Press <kbd>]</kbd> and choose **Profiles** in the settings footer.

- Enter a name such as Farming or Bosses and choose **Save new**. Each profile is a local snapshot. Change your setup and choose **Update** to replace the selected snapshot. You can also rename or delete it.
- **Apply** switches to a saved setup immediately. **Undo apply** restores the previous setup, including after a page reload. Applying a profile that disables Gold / XP Tracker pauses a running session.
- **Copy current settings** exports your live setup. **Copy selected profile** exports a saved snapshot. Save the code outside your browser as a backup or send it to another player.
- Paste an `mtk1:` code into Profiles, choose **Preview**, then **Apply code**. To keep it as a named profile, use **Save new** after applying. If clipboard access is blocked, copy the selected text manually.

Snapshots include tool switches, panel positions and sizes, current and startup minimization, locking, grid snapping, opacity, chat settings and geometry, boss alert options, loot rules, planner item, upgrade level and smith, the combat bar's switch and position, and the wider zoom and change character keys. Layouts fit the receiving viewport. The next launch uses the saved startup options.

Codes contain one setup without the profile name, other profiles, character names, bag counts, gold sessions, boss observations or update history. Encoding is local and does not encrypt the settings. The format version is independent of the Toolkit release. Older codes use defaults for missing settings, unknown fields are ignored, and unsupported formats are rejected before applying.

## Customize chat

Press <kbd>]</kbd> and open **Chat**. Turn on **Customize chat**, then close settings. Move chat by dragging the four-way arrow or an empty area of the tab bar. Drag any edge or corner to resize it. If the handles are hidden, turn off **Layout → Lock panel positions**. With either handle focused, use the arrow keys for fine adjustments or hold Shift for larger steps.

Turn on **Always show chat** to keep messages visible when chat is idle. Choose font size, spacing, background color and opacity. Set separate colors for zone, party, guild, whispers, global, loot and system messages. Click **×** beside a color to restore the game’s colors. Item links retain their original colors. Optional timestamps show local arrival times for new lines observed while customization is enabled. Existing history stays undated. Scroll up to read older messages and click **↓ Latest** to return to the bottom.

**Reset layout** resets chat position and dimensions while keeping appearance preferences. **Reset all chat** also clears these preferences and turns customization off. Temporarily turn off **Customize chat** to use native chat without losing your changes. The Toolkit leaves chat alone during Mevein’s layout editor and on touch layouts.

## Chat emojis

Type a code such as `:skull:` in chat, or `:skull` as a word of its own. Everyone with the Toolkit sees 💀, in every channel. The message is still sent as text, so players without the Toolkit see the code, and so does the speech bubble above your character. Open **Chat → Emojis** in settings for the full list.

## Copy chat messages

Right-click a message in chat and choose **Copy message** for only what was said, or **Copy with name** for the whole line, such as `[Guild] [WOOF] Foli: selling [Abyssal Wyrmstring Bow +6] pm me`. Item links keep their brackets, and the local time comes first when chat timestamps are on. Right-clicking a sender's name still opens the game's player menu, with the same two options at the bottom. Item links keep their own menu.

## Highlight ground loot

Press <kbd>]</kbd> and open **Loot**. Turn on **Highlight ground loot** to add click-through rings and labels. Choose colors for boss-flagged drops, rare loot (mounts, pets and boss capes) and upgrade materials used for Red gear and above. Search by English name or item ID to highlight individual items or exclude them. Individual rules take priority over presets. Minimum quality applies only to known quality values.

The Toolkit uses the game’s filtered ground list, ignores locked drops and currency, and never picks up items. It draws up to 64 markers at a time and omits labels when there is no room. The layer depends on the client exposing its camera and ground list. See [ground loot limitations](docs/ground-loot.md).

## Use the tracker

| Control | Behavior |
|---|---|
| **Start** | Records the current wallet and starts the session clock. |
| **Pause / Resume** | Freezes the total and timer. Resuming starts from the current wallet, so changes made while paused are excluded. |
| **End** | Freezes the final figures until you start another session. |
| **Minimize** | Keeps the gold and XP rates and elapsed time visible in a smaller overlay. |
| **Move / resize** | Drag the title bar or the bottom-right grip. The tracker remembers its position and size and fits within the browser window. |

The rate is the **net wallet change divided by active session hours**. If you gain 18,000 gold during a 15-minute session, the estimated rate is 72,000 gold/hour. Purchases, sales, transfers, and gold lost on death also count toward the wallet change. Opening the personal or account vault pauses a running session. Close the vault and click **Resume** after transferring gold. Pause manually around other wallet activity when comparing farming routes.

The **Experience** section counts XP over the same active time: XP per hour, XP this session, the estimated time to your next level, levels gained, and XP lost on death. XP earned while paused is left out. It starts showing only XP per hour and Next level; **Show** opens the full section and **Hide** folds it again.

**IF** in the title bar is your Item Find, read from **Character** whenever it's open. Open Character once after logging in a character to fill it; it keeps the last value after you close the sheet. Party Item Find shows in its tooltip.

For a farming-only total, compare **Character → Statistics → More → Gold from monsters** before and after a run. Mevein’s stat includes Rift Stone gold. [Tracker behavior and troubleshooting](docs/tracker.md)

## Track boss timers

Visit Ravenmoor Graveyard to synchronize **Your next hunt**. A personal hunt start also starts the one-hour cooldown. The timer follows you across maps. Other hunts and fight timers are separate.

A Demonic Reaper defeat starts an estimated one-hour countdown to the Crypt reopening. When Archangel Seraphiel falls and the Rift of the Fallen tears open, an estimated 20-minute countdown to her return starts. A dash means there is no reliable countdown. Expiry does not guarantee a boss is alive. Use **Adjust timers** to enter minutes left, start a boss's full timer from now with **Start now** (for a kill you saw), or reset a row. Open **Alerts** in settings for reminders and optional sound. [Signals and limitations](docs/timers.md)

## Plan an upgrade

1. In **Upgrade Planner**, type an item name and pick it from the list. Or, with the planner open, click a piece of gear in your bag or one you're wearing. That picks the item and its current level. While a shop, vault, trade or guild chest is open, clicks are left to the game, since there a click sells or moves the item.
2. Choose the item's current upgrade level and the blacksmith you use: a town smith, a Guild Blacksmith (less gold), or the Demon Spire's smith (half the materials, more gold).
3. **Next upgrade** lists the gold and materials for the next attempt and what a failure does. Expand **Total to +9** to add up every step from the current level.

Your gold comes from the wallet on screen. Material counts are read from your bag each time you open it, and from the blacksmith window. The bag shows one page at a time, so open each page that holds materials once. To change a count, click its number and type. Anything you don't have enough of is shown in red, and the bar at the bottom says whether you can make the next attempt.

Mevein doesn't tell players the success chances, so the totals are the minimum: what the upgrade costs if every attempt succeeds. Materials are used up whether an attempt succeeds or fails. [Planner data and limits](docs/upgrade.md)

## Copy an item code or image

Right-click gear, a tool (pickaxe or fishing rod), a pet or a mount in your bag, equipment, Inspect window, a stall or a chat link, and choose **Item image** in the menu. Choose **Copy image** and paste into Discord with Ctrl+V, or **Save PNG** if your browser blocks clipboard access. The Toolkit draws the image locally from the tooltip and never uploads it. Turn the menu options off under **Settings → Tools → Tooltip Images**.

Choose **Copy code** in the same menu to copy the item's `mv1:` code. Paste it into the `code` field of `/builditem` in Discord. The Toolkit reads matching gear, mount, pet and tool tooltips from the English game client.

## Copy your character and gear for Discord

Open **Copy ▾** beside the tool slot in Inventory or Inspect. Choose one of the following options.

- **Copy Character** copies `/playerstats code:mvc1:…` with the character and gear. Open your Character window (<kbd>C</kbd>) first for your own sheet. Inspect only shows the other player's name, class, level and gear, so points, Glory and guild perks are omitted.
- **Copy Gear Only** copies only the `mv1:` codes for equipped gear, mount and pet. Run `/viewgear` and paste them into the import box. You can leave the Character window closed.

Use the English game client. If Discord treats the character command as ordinary text, select `/playerstats` and paste the value after `code:` in its option. [Gear export format and limits](docs/gear-export.md)

## Copy several items

Click **Select** in the Inventory or Storage title bar, then click items to pick them: in your bag, in storage, or the gear you're wearing. Click a picked item again to drop it. Shift-click picks every item between the last one you clicked and this one, and **Select page** picks every gear item on the page or tab you're looking at. While Select is on, clicks only pick items: the game doesn't move, use, equip or unequip anything.

- **Copy codes** copies the picked items' `mv1:` codes. Run `/viewgear` in Discord and paste them into the import box to see them side by side.
- **Copy image** shows one picture of all the picked tooltips, laid out like the MeveinX `/viewgear` picture: same-size tiles in equipment order, each bordered in its item's rarity colour. **Copy image** or **Save PNG** it from there.

You can pick up to 25 items, the most one `/viewgear` image shows. Gear, mounts and pets can be picked; tools and other items are skipped with a note. Picks stay when you change pages or tabs, so you can collect items from several, until you click **Clear**. Click **Done** or press Escape to stop selecting. Turn it off under **Settings → Tools → Multi Copy**.

## See enemy casts and cooldowns

When an enemy player casts a skill, a bar at their feet shows the skill's name and how long is left. Under it are the skills they've used that are still on cooldown, with the seconds left, soonest first. Crowd control (stuns, freezes, roots, binds, throws and Polymorph) is in red: a red cast is one to dodge, such as a Hex Bolt or a Polymorph, and a red cooldown means that CC is down. Most CC skills are instant, so they show only in the cooldown list. The game already draws a small gold bar under every caster, without the name and only while name labels are on. Only players the game lets you attack right now get these, so friends, party members and you don't.

While you're in a fight, a thin red **combat** bar just above your skill bar empties as the fight runs out. Until it's gone, the game won't let you mount, use teleports or get the roads' bonus. The time comes from the game's own updates, so it's exact. Under **Settings → Layout → Combat bar** you can turn it off, or click **Move**, drag the bar where you want it, and click **Done**. **Reset** puts it back above the skill bar.

Cooldowns are the same at every skill level, so the times are exact, with a few exceptions:
- **Battle Cry**'s cooldown depends on the warrior's skill level, which the game doesn't send, so it shows the longest time with a **~**.
- A dodge resets a ninja's **Piercing Shot**, and the Toolkit can't see that.
- Uses from before the Toolkit loaded, or from before the enemy came into view, aren't known.

## Zoom out further

Press **H** to zoom out until the whole area the server sends you (about 1,400 px each way from your character) fits from top to bottom, and press **H** again to return to your own zoom. Scrolling the mouse wheel also ends wide view and hands the zoom back to the game. On a wide screen the edges show ground past the server's range, with no players or monsters. Change the key in **Settings → Layout → Wider zoom**. If the game already uses the key you pick, including one you changed in the game's own settings, a warning names what stops working. You can keep it anyway.

## Change character faster

Press **F2** to go to the character screen, the same as **Change character** in the game's Esc menu, so the game still doesn't allow it in a fight. There, press **1** to **8** to play the character in that slot. Change the key, or turn both off, in **Settings → Layout → Change character**.

## Put in attribute points faster

When you have attribute points to spend, the Character window shows **Add 1, 10, 50, All** above the attributes. Pick an amount, then click the **+** on an attribute. **All** asks first: click the same **+** again within five seconds to confirm. The Toolkit presses the game's own **+** for you, 10 points at a time, so a large amount takes a few seconds. Closing the window stops it.

## Move vault gold faster

The vault has a quick button under each gold control:

- **+1M**, under the amount, adds 1,000,000 with each click.
- **Store max**, under **Store**, fills in all the gold in your bag. Press **Store** to move it. The game's 5% fee comes out of what you store.
- **+10K**, under **Take**, adds 10,000 with each click. Press **Take** to move it.

**Sort** moves up beside **Stash** and **Retrieve**, because it sorts items.

## Time your Horn of Lure

After you or a party member blows a Horn of Lure, a small horn appears beside your buffs. From the first kill it counts down until the monsters killed from that pull are back, then glows **Ready**. It waits for 9 in 10 of them, so one late kill doesn't hold it up. Each monster's respawn time comes from the game. Changing maps clears it, and it goes away two minutes after **Ready**. It counts monsters that disappear within 1,000 px of you, so kills far away aren't included. You always blow the horn yourself.

Click **Horn spots** on the map (<kbd>M</kbd>) to see where a horn reaches the most monsters. Brighter is better, the star is the best place to stand, and the dashed circle is the horn's reach. It assumes every monster is alive and spread evenly over its area. The blue dot is you. While this tool is on, the map also opens in the Catacomb's first hall, and in both Wraith Halls without their map item. The button needs the English game client.

Turn both off under **Settings → Tools → Horn of Lure**.

## Hear the idle warning

The game logs you out when you do nothing for too long and warns you 30 seconds before. **Idle Alert** rings when that warning shows, also while you're in another tab, until you click or press a key in the game. It only reads the warning, so come back and move. Turn it off under **Settings → Tools → Idle Alert**.

**Stay Logged In** is a separate switch in the same place, off until you turn it on. When the warning shows, it takes one small step to the side and back for you, also in a background tab, and the alert stays quiet. It does nothing at any other time. The step ends AFK and reels in your fishing line. It can't step while you're dead, so the alert rings instead. Both need the English game client.

## Count Skill Books for the Librarian

The **Skill Books** panel shows the Skill Books, Soul Shards and Souls of Mastery in your bag, and what they trade for at the Librarian in the Celestial Sanctum: Skill Books for a Soul Shard, Skill Books for a Soul of Mastery, or Soul Shards for a Soul of Mastery. Each trade shows how many you can make now and how close you are to the next one. Both book trades use the same books. Like the Librarian, it counts only your bag, and not locked stacks. The prices come from the game server when you log in, so they follow any change the game makes. Minimize it to one line, or turn it off under **Settings → Tools → Skill Books**.

## Pin items

Click the pushpin in the Inventory or Storage title bar. Click items to pin or unpin them, then click the pushpin again or press Escape. Pinned items appear first in the open bag page or storage tab. Bag page one and the first Character storage tab show icon shortcuts for items on their other pages or tabs. The stack count updates as quantities change. Click an icon to jump to the item, or click it in pin mode to unpin it. The game keeps its original slot numbers. Pins do not prevent selling or dropping items. Missing items lose their pins silently.

Pins stay local to this browser and character, including markers in account storage. They follow items across sorting, page changes, reloads and signing back in to the same character. The Toolkit reads the game's loaded inventory and uses serials when available, so pinned gear also follows transfers. Items without serials, such as materials and Jewel Removers, are pinned in their place: your bag or one storage tab. The same item elsewhere doesn't block the pin and isn't pinned with it, and moving the item to another place drops its pin. Within one place, the Toolkit matches item details including stack size, so identical copies in the same bag or tab cannot be distinguished. If use, a pickup or Sort leaves one matching stack, its pin follows it. A split, upgrade or persistently ambiguous match can require re-pinning. An identical replacement between observations can look like the original. Pinned icons are cached in this browser. Existing pins can load icons from Mevein’s item wiki. Shared profiles exclude pin records.

## Privacy and permissions

The extension runs only on Mevein’s play page. Chat customization stores layout and appearance settings locally. It uses channel and sender markup without saving message text or timestamps. Ground loot uses a page-world renderer in Chrome and the unsafeWindow grant in Tampermonkey to read visible drops, camera position and zoom. Enemy Cast Bars reads nearby players and their casts the same way, and reads the game’s own skill messages to time enemy cooldowns without changing or sending anything, and Wider Zoom sets the camera zoom. The Skill Books panel reads your bag and the Librarian’s prices from the game’s login message. The Horn of Lure timer and map read nearby monsters, your party, the game’s horn messages and its map data. Ground loot saves only display preferences. It reads the HUD, displayed account label, new system messages and announcements, your bag, the blacksmith window, and visible item tooltips. Gear Export reads Character or Inspect details when you click **Copy**. It keeps the gold session in the tab’s browser storage, and boss timer observations, the upgrade plan, material counts and settings in the site’s local storage. To show item icons, the planner loads Mevein’s own item wiki page in a hidden frame and copies the icons the game draws there. Update checks request public release information from `api.github.com` without cookies or gameplay data. GitHub receives standard network information such as your IP address. Tampermonkey may ask you to allow this domain. The last result and skipped version are stored locally. It does not automate combat, looting, or trading, and it moves you only if you turn on Stay Logged In, by one step when the game’s idle warning shows.

## Development

With Playwright and Chromium available, run `node scripts/check-ui.cjs` to check login, character selection, settings, simulated update notifications, chat resizing, ground loot, profile transfers, pins and Multi Copy for both builds against a local fixture. Set `CHROMIUM_PATH` to use a system browser.

The extension uses plain JavaScript and CSS with Chrome Manifest V3. The Chrome extension needs no build step or dependencies. Load this directory as an unpacked extension during development. After edits, reload it at `chrome://extensions`, then reload the game tab.

| Path | What's in it |
|---|---|
| [manifest.json](manifest.json) | Extension metadata, and the order the files load in. |
| [mevein-toolkit.user.js](mevein-toolkit.user.js) | The Tampermonkey script, generated from `src`. Don't edit it. |
| [src/core](src/core) | Settings panel, panel layout, profiles, update checks and the shared game message reader. |
| [src/chat](src/chat) | Chat appearance and copying messages. |
| [src/characters](src/characters) | The change character key, number keys on the character screen, and adding several attribute points at once. |
| [src/vault](src/vault) | The vault's gold line and its quick buttons. |
| [src/tracker](src/tracker) | Gold and XP tracker. |
| [src/timers](src/timers) | Boss Timers, countdowns and alerts. |
| [src/upgrade](src/upgrade) | Upgrade Planner, its costs and the live server's rule changes. |
| [src/gear](src/gear) | Gear and character export, item images and Multi Copy. |
| [src/loot](src/loot) | Ground loot labels and pinned items. |
| [src/cast-bars](src/cast-bars) | Enemy casts, cooldowns and the combat bar. |
| [src/wide-zoom](src/wide-zoom) | Wider zoom. |
| [src/horn](src/horn) | Horn of Lure countdown and the best horn spots on the map. |
| [src/idle](src/idle) | Sound for the game's idle warning, and the optional step that answers it. |
| [src/skill-books](src/skill-books) | Skill Books panel. |
| [scripts](scripts) | Build, release, data import and browser checks. |
| [test](test) | Unit tests and their fixtures. |
| [docs](docs) | Data sources, limits and manual checks for each tool. |

In `src`, files ending in `-live.js`, plus `socket-watch.js`, `loot-render.js` and `pins.js`, run in the game's own page. `upgrade-live.js` is the exception: it only holds data. Files ending in `-model.js` hold logic without any page code, which the unit tests cover.

After editing the extension, run `node scripts/build-userscript.cjs` to regenerate the Tampermonkey file. Run the same command with `--check` to check that the generated file matches its sources.

Run `node --test` to check the upgrade costs and the gear export against values seen in the game (Node.js 22 or newer). To refresh the upgrade data after a game update, save the game's `main.js` and run `node scripts/import-upgrade-data.cjs path/to/main.js`. The script only accepts the reviewed client build, so a new build means reviewing its upgrade code and updating the build pinned in the script first. To publish a new version, follow [docs/releasing.md](docs/releasing.md).
