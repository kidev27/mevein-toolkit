# PvP targeting

Reviewed against Mevein web build `e655c4af1511`.

## Tab targets players only

- The game's Next target (Tab) cycles monsters and the players it counts as enemies, nearest first, within your class's range. With this on, the Toolkit swaps the monster list for an empty one while the game handles that Tab press and puts it back straight after, so the game's own rules pick the player.
- Only the Tab key is changed, not other keys bound to Next target, and not while typing.
- If no enemy player is in range, the selection stays as it was.

## Not included

- An enemy alert: players on another map or layer, or out of the server's view range, never reach the client, so it could only warn about players already near you.
- Enemy skill cooldowns: other players' skills are visible only while they wind one up, and their skill levels aren't sent, so cooldowns would be guesses.
- Anything that acts for you, such as auto-targeting, auto-attacking or auto-potions.
