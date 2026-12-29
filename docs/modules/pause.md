# rw-pause

State: Opening with Esc and quitting through the question have been checked in the game. The other entries, the locked pages, the keys and the fallback to the menu of the game have not been confirmed.

Replaces the pause menu of the game. Esc shows a letter to the character with map, inventory, gear, the books of the other modules, the handbook, settings and quit. The envelope and a slip show house, year, place, time, players online, purse, the next lesson and a coming restart.

Requires `characters`. Optional: `house`, `school`, `money`. If the page does not answer, Esc is meant to open the menu of the game.

The entry for the map opens the map of the game. A module that provides the client service `map` can take its place, see [Services](../services.md#map).

## Settings (`data/rw-pause.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `entries` | four groups | pages of the game (`map`, `inventory`, `gear`, `talents`, `quests`, `collections`, `challenges`, `mail`, `settings`), windows of modules as `module/id`, and `quit` |
| `lockedPages` | `talents`, `quests`, `collections`, `challenges`, `mail` | pages of the game nobody can open |
| `keys` | `{ "map": "m", "inventory": "i", "gear": "" }` | default keys, players can change them |
| `live.<line>` | `true` | `house`, `year`, `place`, `online`, `purse`, `lesson`, `restart`: what is shown |

Windows of modules that are not running are left out.
