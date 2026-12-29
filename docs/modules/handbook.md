# rw-handbook

State: Opening with F5 and the key list have been checked in the game. `/unstuck` and `/report` have not been confirmed.

The handbook of the server on F5 or `/help`: first steps, voice, keys, commands, emotes, house points, duel, money and jobs, rules, getting help. It also takes reports to the staff and frees characters that are stuck.

Provides `keys`, the key list for `rw-menu`. Requires `characters`.

**Read the rules in the language file before you open your server.** They are a starting point and not your house rules. Change them in `data/locales/<code>/rw-handbook.json`, keys `page.chapters.rules`, or set `rulebook`. The handbook describes all modules; adapt its texts if you leave some out.

## Commands

| Command | Meaning |
| --- | --- |
| `/help [chapter]`, `/handbook [chapter]` | opens the handbook, `chapter` is an id such as `rules` or the start of a title |
| `/report <text>` | sends a report of 12 to 400 characters to the staff on Discord, needs the [Discord bridge](../discord-bridge.md) |
| `/unstuck` | takes the character to a safe place after a short wait in which it must not move |

## Settings (`data/rw-handbook.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `key` | `"f5"` | key of the handbook |
| `keys` | 18 rows | the key list, rows of `[key, text]`. `text` is a key of `keys` in the language file or free text. Change it when you change keys of other modules. |
| `report.cooldownS` | `120` | seconds between two reports |
| `report.radiusM` | `30` | characters within this distance are named in the report |
| `unstuck.waitS` | `20` | wait in seconds |
| `unstuck.cooldownMin` | `15` | minutes between two uses |
| `unstuck.toleranceM` | `3` | metres the character may move while waiting |
| `unstuck.destinations` | castle: Great Hall | maps the start of a region id to a fast travel id |
| `unstuck.fallback` | `"FT_CentralHogsmeade"` | destination everywhere else |
| `rulebook` | `""` | address of your full rules, shown in the chapter on rules |
