# rw-menu

State: The main menu, holding X for the radial menu, stowing the wand and changing the gait have been checked in the game. The emote screen on F6 did not work in an earlier version. It has been rewritten since and not been confirmed. The five emotes and their aliases depend on your Foundations settings.

Three windows: a radial menu while X is held, the main menu on F2 and the emote screen on F6. The menus are the main way to what the other modules offer; chat commands are the fallback.

Requires `characters`. Optional: `permissions`, `keys`, `house`, `money`, `jobs`, `emotes`.

An entry sends a chat command or starts an action of the menu. If you leave out a module, remove its entries here, because the menu does not know which commands exist.

## Settings (`data/rw-menu.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `keys.wheel`, `keys.menu`, `keys.emotes`, `keys.stopEmote` | `x`, `f2`, `f6`, `c` | keys, `""` for none |
| `sections` | `personal`, `school`, `belongings`, `emotes`, `actions`, `options` | up to six sections of the wheel, `{ id, name }` |
| `entries` | see `server/defaults.js` | entries of the wheel |
| `shortcuts` | handbook, emotes, staff panel, schoolbook | entries of the main menu, `key` is only shown |
| `emotes` | `wave`, `bow`, `clap`, `laugh`, `sit` | name of the emote in Foundations for each of the five entries |
| `emoteLabels` | `{}` | text shown for an emote name on the emote screen |

`sections`, `entries` and `shortcuts` are lists: a list in the file replaces the default one completely.

An entry:

| Field | Meaning |
| --- | --- |
| `id` | lower case, digits and hyphens |
| `section` | id of a section |
| `name` | text, at most 32 characters. Without it the text comes from `entries.<id>` in the language file. An entry without a text is dropped. |
| `command` | chat command to send, for example `"/lodging"` |
| `emote` | instead of `command`: one of the keys of `emotes` |
| `action` | instead of `command`: `main-menu`, `emotes`, `hud`, `voice`, `stop-emote`, `wand`, `gait` or one of the duel and catch actions |
| `staffOnly` | `true` shows it to staff only |

A section shows at most eight entries at a time. The five emotes need aliases in Foundations, see [Foundations settings](../foundations-settings.md#emotes).
