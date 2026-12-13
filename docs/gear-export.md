# Gear export

The **Copy** button in the empty square beside the tool slot of your inventory copies your equipped gear as text. Run `/viewgear` in Discord and paste it, and the MeveinX bot posts a collage of your gear as item cards.

## What it reads

The game's equipment squares don't say which item they hold, but each item's tooltip lists everything about it. When you click **Copy**, the toolkit shows the tooltip of each worn gear slot, the mount and the pet for an instant, reads it, and puts the tooltip back as it was. It never clicks, moves, equips or sells an item. The whole capture happens at once, so the game can't change your gear partway through.

From each gear tooltip it takes the item, quality, upgrade level, corruption, each bonus line with its value and roll, and each jewel with its level and value. Mounts and pets have no quality, base stats or jewels: from a mount it takes the item, its upgrade level ("Level +5 / +9") and each bonus line; from a pet, the item and each bonus line. A pet can carry a name its owner gave it, shown as the tooltip title; the item's own name is on the next line, and that is the one the toolkit reads. Values are kept as shown in the game, so the bot doesn't recalculate them.

The tooltip says how many bonuses and jewels the item holds ("Bonuses 4 / 4" on mounts and pets). If the toolkit reads a different number of lines, it stops and copies nothing. It also copies nothing if any slot can't be read. It never fills in a value it couldn't read.

## Limits

- The game must be in English. Stat names are translated, and the toolkit matches the English ones.
- The seven gear slots, the mount and the pet are exported. The tool and wedding wear are skipped.
- Ancient bonuses (✸) are exported with their values, but the share code has no ancient marker, so the bot shows them as ordinary bonuses.
- Item names and IDs come from a copy of the bot's catalog, [gear-export-data.js](../gear-export-data.js). Gear the game adds later is refused with "isn't in the toolkit's item list yet" until that copy is refreshed.

## Format, version 2

The copied text is one JSON object:

```json
{
  "format": "mevein-loadout",
  "version": 2,
  "equipment": [
    { "slot": "weapon", "code": "mv1:sword_15:q100:u7:c5:bfind@74=0.231:bsta@67=30:bdefense@70=64:bint@61=29:jsapphire+4=27:jsapphire+3=22.5" },
    { "slot": "helmet", "code": "mv1:helmet_15:q97:u5:bcrit@61=0.017:bmindmg@75=7:bmaxdmg@79=9" },
    { "slot": "mount", "code": "mv1:mount_firewolf:u5:bmp@39=43:bsta@53=14:bdefense@54=31:bcrit@69=0.018" },
    { "slot": "pet", "code": "mv1:pet_werewolf:bsta@98=10:bmaxdmg@67=4:bmindmg@49=2:bint@96=10" }
  ]
}
```

- `format` is always `mevein-loadout`. A reader rejects any other value.
- `version` is `2`. A reader rejects a version it doesn't know. Version 1 was the same without the `mount` and `pet` slots.
- `equipment` lists one entry per worn gear slot, in this order: `weapon`, `helmet`, `armor`, `boots`, `ring`, `necklace`, `cape`, `mount`, `pet`. An empty slot has no entry. Each slot appears at most once. The game has one ring slot.
- `code` is a MeveinX `mv1` share code for the item in that slot: `mv1:<item id>:q<quality>:u<upgrade>`, then `:c<corruption>` when it isn't 0. A mount's code has no quality (`mv1:<item id>:u<upgrade>`) and a pet's has neither (`mv1:<item id>`). Then come `:b<stat>@<roll>=<value>` per bonus line and `:j<jewel>+<level>=<value>` per jewel, in tooltip order. Percent values are fractions, so "+1.4%" is `0.014`.

[test/fixtures/loadout-v2.json](../test/fixtures/loadout-v2.json) is a complete example, read from real equipped gear, mount and pet ([test/fixtures/companion-tooltips.json](../test/fixtures/companion-tooltips.json) holds the mount and pet tooltips). [test/fixtures/loadout-v1.json](../test/fixtures/loadout-v1.json) is the same gear in version 1.

## Update the item list

The item list is generated from a local copy of the bot repository:

```sh
node scripts/import-gear-catalog.cjs path/to/mevein-item-bot
node --test
```

## Manual verification

1. Open your inventory. Check that a **Copy** button sits in the empty square to the right of the tool slot.
2. Click it. Check that it turns green, says "Copied", and turns back to "Copy" after a moment.
3. Paste into a text editor. Check that each worn gear item, the mount and the pet are listed, and that each code matches its tooltip.
4. Hover an item, click **Copy**, and check that the item's tooltip still behaves normally afterwards and nothing moved.
5. Take off a piece of gear and copy again. Check that its slot is left out.
6. Press <kbd>]</kbd>, turn off **Gear Export**, and check that the button disappears.
7. Repeat steps 1 to 3 with the Tampermonkey script and the unpacked extension disabled.
