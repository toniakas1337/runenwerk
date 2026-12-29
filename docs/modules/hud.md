# rw-hud

State: Place, time, money, balance, house and the voice range have been checked in the game. The lower part with spells, health and potions has not: which parts of the game's display it hides is only known from their names. The restart announcement has not been confirmed either.

The display during the game: place and time, character and house, money, voice range, hunger and thirst, spells, health and potions. It also announces restarts and sends messages from the host.

Requires `characters`, `house`, `money`. Optional: `needs` (hunger and thirst), `permissions` (`/restart`).

Players switch the parts on and off in the main menu of `rw-menu`. The voice range changes with B.

## Settings (`data/rw-hud.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `key` | `"b"` | key for the voice range |
| `notice` | `""` | line in the chat for every character that enters the world, at most 200 characters |
| `hide` | `autosave`, `missionbanner`, `xpmeter`, `challenge`, `companionlevel`, `hinthud` | parts of the game's display that are hidden |
| `places` | castle, Hogsmeade, grounds | maps the start of a region id to a key in `places` of the language file, or to a name |
| `native.spells`, `native.health` | groups of the game | parts of the game's display that are replaced. An empty list switches the own part off. |
| `order` | `[1, 2, 3, 4]` | spell slot per segment, clockwise from the top |
| `lowHealth` | `0.35` | share at which health turns red |
| `keys.slots`, `keys.sets`, `keys.potion` | `1` to `4`, `F1–F4`, `G` | key hints that are shown |
| `device`, `spellsOnly`, `healthOnly` | | place and size as shares of the screen height |
| `map.ring`, `tool.frame` | `false` | a frame around the map and around the tool of the game |

A region without an entry in `places` is shown with its id and written into the log once.

## Restart

| Command | Permission | Meaning |
| --- | --- | --- |
| `/restart <minutes> [reason]` | `restart` | announces a restart in 1 to 180 minutes |
| `/restart cancel` | `restart` | calls it off |

The announcement is repeated 30, 15, 10, 5, 3 and 1 minutes before. At the end the module stops the server process. Whatever runs your server has to start it again.

A script on the host can announce a restart as well, and send messages to everybody: see [Files a script on the host can write](../services.md#files-a-script-on-the-host-can-write).
