# Gear export

Open **Copy ▾** beside the tool slot. **Copy Character** includes the character and equipped gear for `/playerstats`. **Copy Gear Only** includes gear, mount and pet for `/viewgear` even with the Character window closed.

In **Inspect**, the same button copies the inspected player's visible equipment. It reads their name, level and class from Inspect alone. The code omits allocated points, Glory and guild perks because Inspect does not show them. If character details cannot be decoded, the gear alone can still be used with `/viewgear`.

## What it reads

The game's equipment squares don't say which item they hold, but each item's tooltip lists everything about it. When you select an export, the toolkit shows the tooltip of each worn gear slot, the mount and the pet for an instant, reads it, and puts the tooltip back as it was. It never clicks, moves, equips or sells an item. The whole capture happens at once, so the game can't change your gear partway through.

From each gear tooltip it takes the item, quality, upgrade level, corruption, each bonus line with its value and roll, and each jewel with its level and value. Mounts and pets have no quality, base stats or jewels: from a mount it takes the item, its upgrade level ("Level +5 / +9") and each bonus line; from a pet, the item and each bonus line. A pet can carry a name its owner gave it, shown as the tooltip title; the item's own name is on the next line, and that is the one the toolkit reads. Values are kept as shown in the game, so the bot doesn't recalculate them.

From the Character window it takes your name, level, class, the points you put into each attribute (each attribute's tooltip says "246 points put in"), your glory, which sets your headgear tier, and your guild's Lucky rank (the LUCK tooltip says "Guild Lucky perk: +3%"). The game updates that window only while it is open, so the Character window (<kbd>C</kbd>) and your inventory must both be open for **Copy Character**. If the Character window is closed, a red note says to open it, and nothing is copied.

The tooltip says how many bonuses and jewels the item holds ("Bonuses 4 / 4" on mounts and pets). If the toolkit reads a different number of lines, it stops and copies nothing. It also copies nothing if any slot can't be read. It never fills in a value it couldn't read.

## Limits

- The game must be in English. Stat names are translated, and the toolkit matches the English ones.
- The Character window shows no other guild perks. Set Vitality, Fury and Bulwark with `/playerstats` options.
- The seven gear slots, the mount and the pet are exported. The tool and wedding wear are skipped.
- Ancient bonuses (✸) are exported with their values, but the share code has no ancient marker, so the bot shows them as ordinary bonuses.
- Item names and IDs come from a copy of the bot's catalog, [gear-export-data.js](../src/gear/gear-export-data.js). Gear the game adds later is refused with "isn't in the toolkit's item list yet" until that copy is refreshed. A mount or pet it adds later is left out instead, and a note says so.

## Format

The copied line starts with `/playerstats code:` and a character code, or just `mv1:` for gear alone. Each worn item adds a space-separated share code.

```text
/playerstats code:mvc1:sigil:l83:int246:glory3:perk-luck3:name-legend27 mv1:sword_15:q100:u7:c5:bfind@74=0.231:jsapphire+4=27 mv1:helmet_15:q97:u5:bcrit@61=0.017 mv1:mount_firewolf:u5:bsta@53=14 mv1:pet_werewolf:bint@96=10
```

- The character code is `mvc1:<class id>:l<level>`, then `<attribute><points>` for each attribute with points put in (`str`, `sta`, `dex`, `int`, `wis`, `luck`), `glory<tier>` when you wear glory headgear, `perk-luck<rank>` for the guild Lucky perk and `name-<URL-encoded name>`. It is the same code a MeveinX sheet's **Share code** button gives.
- Then come the items in this order: `weapon`, `helmet`, `armor`, `boots`, `ring`, `necklace`, `cape`, `mount`, `pet`. An empty slot is skipped. Each is a MeveinX `mv1` share code: `mv1:<item id>:q<quality>:u<upgrade>`, then `:c<corruption>` when it isn't 0. A mount's code has no quality (`mv1:<item id>:u<upgrade>`) and a pet's has neither (`mv1:<item id>`). Then come `:b<stat>@<roll>=<value>` per bonus line and `:j<jewel>+<level>=<value>` per jewel, in tooltip order. Percent values are fractions, so "+1.4%" is `0.014`.

Toolkit 0.4 and 0.5 copied a JSON object (`"format": "mevein-loadout"`) holding the same share codes; the bot still reads it. [test/fixtures/loadout-v2.json](../test/fixtures/loadout-v2.json) is that export of real equipped gear, mount and pet ([test/fixtures/companion-tooltips.json](../test/fixtures/companion-tooltips.json) holds the mount and pet tooltips), and the tests check that today's copy holds the same share codes.

## Update the item list

The item list is generated from a local copy of the bot repository:

```sh
node scripts/import-gear-catalog.cjs path/to/mevein-item-bot
node --test
```

## Manual verification

1. Open your inventory. Check that a **Copy** button sits in the empty square to the right of the tool slot.
2. With the Character window closed, choose **Copy Character**. Check that a red note says to open the Character window and that nothing was copied.
3. Open the Character window (<kbd>C</kbd>) and choose **Copy Character** again. Check that it turns green, says "Copied", and turns back to "Copy" after a moment.
4. Paste into a text editor. Check that the text starts with `/playerstats code:mvc1:` followed by your class, level, the points you put in each attribute, your glory tier and your name, and that each worn gear item, the mount and the pet follow with codes matching their tooltips. Paste into Discord and check the sheet against the Character window.
5. Close Character and choose **Copy Gear Only**. Check for `mv1:` without a command prefix or character record. Paste directly into the `/viewgear` dialog. Check that the item's tooltip still behaves normally afterwards and nothing moved.
6. Take off a piece of gear and copy again. Check that its slot is left out.
7. Press <kbd>]</kbd>, turn off **Gear Export**, and check that the button disappears.
8. Repeat steps 1 to 4 with the Tampermonkey script and the unpacked extension disabled.
