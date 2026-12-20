# Boss Timers

Use the English game UI. Press `]` to switch the panel on or off. Drag or resize it like the other panels. Minimize keeps both countdowns visible.

## Werewolf

The visible **Your next hunt** countdown in Ravenmoor Graveyard takes priority over estimates. The panel also recognizes your character's name in the system message announcing a hunt start and uses the observed one-hour cooldown. Another player's hunt, kill progress, the portal and the fight timer do not set your cooldown. An ended personal cooldown does not guarantee another hunt can start.

## Demonic Reaper

The confirmed announcement “The Demonic Reaper has been slain by {player}!” starts a one-hour estimate from when the Toolkit observes the defeat. This applies to your own and other players' announcements. The parser also accepts the party variant and the local line “The Demonic Reaper falls. The Crypt is still.” Both still need live confirmation. If neither appears, set the minutes manually.

The Toolkit listens for newly added system lines, banners and toasts. It ignores player chat and existing chat history. A duplicate announcement during the cooldown cannot extend the first observation. A banner can add the killer's name after a local defeat. Walking away, dying, a closed Crypt, the cold wind message and the Reaper retreating do not start the clock.

An altar that burns or a walking Demonic Reaper is evidence that the Crypt has reopened. The panel ends the estimate when it sees this change. A dash means no active countdown is known. A missed defeat cannot be recovered from chat history. After expiry, the last observed defeat remains visible when known. Summoning still requires six souls.

## Archangel Seraphiel

When the Archangel falls in the Orrery, the way to the Fallen Angel opens. A chat or banner line announcing that the Fallen Angel's portal opened starts an estimated 20-minute countdown to the Archangel's return. Twenty minutes is the respawn the game client lists for her; the live server may use another, so the estimate needs checking against a real kill. Until the exact wording is confirmed in game, any system line that names the Fallen Angel and an opening counts. If you see her fall without the message, choose Archangel in **Adjust timers** and click **Start now**.

## Local data and alerts

Timers use absolute local expiry times. They persist across maps and reloads, keyed by the displayed login label. Without that label they use the character name. The Toolkit stores timer details, including a reported killer, on this device. It does not save chat logs or send new game requests. Observations can be missed while offline or disabled.

Open **Adjust timers**, choose the boss, enter 1–60 minutes remaining and click **Set**. **Reset** clears that timer. A new personal countdown from the game can replace a manual correction. Enable alerts in **Settings → Alerts**. Panel alerts appear for ten seconds at five minutes, one minute and expiry. Sound needs a browser interaction. Paused tabs may miss alerts. Old alerts are skipped after a long gap.

## Live checks

- Compare the Graveyard countdown before and after changing maps, switching characters on the same account and reloading.
- Check a personal Reaper kill, another player's kill and a party defeat. Confirm the local and party wording and verify that overlapping signals start only one countdown.
- Test both install methods, including manual reset, minimized alerts, a missed announcement and the next confirmed Crypt opening.
