# PvP alerts and targeting

Reviewed against Mevein web build `e655c4af1511`.

## Enemy alert

- The page exposes `m2.state`. The alert reads only players the client already has on screen: `players` (level, PvP status bits, dead), `names`, `tags` (guild tags) and `looks` (class), plus your own guild, party and open guild wars from `clan` and `party`.
- A red name is the game's fort PvP flag (status bit 2048). Guilds at war come from your guild's open wars. Watched guilds and players are matched without case or brackets.
- Your party and members of your own guild never alert. A player who stays on screen alerts once; after more than a minute off screen they alert again.
- Nothing is saved but the settings. No requests are sent. The page interface is undocumented and may change; then the alert stays silent.
- The game only sends players near you, so "on screen" is the game's own view range, not the whole map.

## Tab targets players only

- The game's Next target (Tab) cycles monsters and the players it counts as enemies, nearest first, within your class's range. With this on, the Toolkit swaps the monster list for an empty one while the game handles that Tab press and puts it back straight after, so the game's own rules pick the player.
- Only the Tab key is changed, not other keys bound to Next target, and not while typing.
- If no enemy player is in range, the selection stays as it was.

## Not included

- Enemy skill cooldowns: other players' skills are visible only while they wind one up, and their skill levels aren't sent, so cooldowns would be guesses.
- Anything that acts for you, such as auto-targeting, auto-attacking or auto-potions.
