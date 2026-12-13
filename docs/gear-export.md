# Gear export

The **Copy** button in the empty square beside the tool slot of your inventory copies your equipped gear as text. Run `/item import` in Discord and paste it, and the MeveinX bot posts a collage of your gear as item cards.

## What it reads

The game's equipment squares don't say which item they hold, but each item's tooltip lists everything about it. When you click **Copy**, the toolkit shows the tooltip of each worn gear slot for an instant, reads it, and puts the tooltip back as it was. It never clicks, moves, equips or sells an item. The whole capture happens at once, so the game can't change your gear partway through.

From each tooltip it takes the item, quality, upgrade level, corruption, each bonus line with its value and roll, and each jewel with its level and value. Values are kept as shown in the game, so the bot doesn't recalculate them.

The tooltip says how many bonuses and jewels the item holds. If the toolkit reads a different number of lines, it stops and copies nothing. It also copies nothing if any slot can't be read. It never fills in a value it couldn't read.

## Limits

- The game must be in English. Stat names are translated, and the toolkit matches the English ones.
- Only the seven gear slots are exported: weapon, helmet, armor, boots, ring, necklace and cape. The mount, pet and tool are skipped, because the bot can't show mount and pet bonuses yet.
- Ancient bonuses (✸) are exported with their values, but the share code has no ancient marker, so the bot shows them as ordinary bonuses.
- Item names and IDs come from a copy of the bot's catalog, [gear-export-data.js](../gear-export-data.js). Gear the game adds later is refused with "isn't in the toolkit's item list yet" until that copy is refreshed.

## Format, version 1

The copied text is one JSON object:

```json
{
  "format": "mevein-loadout",
  "version": 1,
  "equipment": [
    { "slot": "weapon", "code": "mv1:sword_15:q100:u7:c5:bfind@74=0.231:bsta@67=30:bdefense@70=64:bint@61=29:jsapphire+4=27:jsapphire+3=22.5" },
    { "slot": "helmet", "code": "mv1:helmet_15:q97:u5:bcrit@61=0.017:bmindmg@75=7:bmaxdmg@79=9" }
  ]
}
```

- `format` is always `mevein-loadout`. A reader rejects any other value.
- `version` is `1`. A reader rejects a version it doesn't know.
- `equipment` lists one entry per worn gear slot, in this order: `weapon`, `helmet`, `armor`, `boots`, `ring`, `necklace`, `cape`. An empty slot has no entry. Each slot appears at most once. The game has one ring slot.
- `code` is a MeveinX `mv1` share code for the item in that slot: `mv1:<item id>:q<quality>:u<upgrade>`, then `:c<corruption>` when it isn't 0, then `:b<stat>@<roll>=<value>` per bonus line and `:j<jewel>+<level>=<value>` per jewel, in tooltip order. Percent values are fractions, so "+1.4%" is `0.014`.

[test/fixtures/loadout-v1.json](../test/fixtures/loadout-v1.json) is a complete example, read from real equipped gear. The bot accepts every code in it, and its cards match the game's tooltips line for line.

## Update the item list

The item list is generated from a local copy of the bot repository:

```sh
node scripts/import-gear-catalog.cjs path/to/mevein-item-bot
node --test
```

## Manual verification

1. Open your inventory. Check that a **Copy** button sits in the empty square to the right of the tool slot.
2. Click it. Check that it turns green, says "Copied to clipboard", and that the message fades after a moment.
3. Paste into a text editor. Check that each worn gear item is listed, and that its code matches its tooltip.
4. Hover an item, click **Copy**, and check that the item's tooltip still behaves normally afterwards and nothing moved.
5. Take off a piece of gear and copy again. Check that its slot is left out.
6. Press <kbd>]</kbd>, turn off **Gear Export**, and check that the button disappears.
7. Repeat steps 1 to 3 with the Tampermonkey script and the unpacked extension disabled.
