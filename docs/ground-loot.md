# Ground loot rendering

Reviewed Mevein web build `3bab18485f8b` against the hash in `scripts/import-upgrade-data.cjs`. Items and labels are painted on the game canvas. The HTML loot roll window and chat log do not represent items on the ground.

- The page exposes `m2.state.loot` after its quality filter. Use only these entries, skip currency and positive lock timers even if the owner is absent. No owner names are needed. A drop can disappear before a player reaches it.
- `item.id` identifies a catalog type. `item.q` is optional. A minimum quality can apply only to known quality values. `boss` is the client's flag, not a guarantee of the exact encounter. The rare preset is a curated watchlist of mounts, pets and boss capes. Names come from the bundled English catalog.
- Project visible positions with the client's camera formula, viewport center plus (drop minus camera) times zoom. Keep markers in a separate, unscaled, noninteractive layer below the HUD. Never change the game canvas or send requests.
- The page interface is undocumented and may change. Hide markers if absent. Do not use the unfiltered drop list or persist observations. No sound or suppression of the game's own labels.
