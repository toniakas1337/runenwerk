# rw-panel

State: Opening, travelling to a player, setting the time, the log and knocking a character out have been checked in the game. The rest of the panel, including kick, ban, settings and most pages under "Manage", has not been confirmed there.

The staff panel, opened with F7 or `/staff`. It shows only what the role of the staff member allows and what the running modules offer.

Requires `characters`, `permissions`, `admin`, `db`. Optional: `groups`, `house`, `jobs`, `money`, `needs`, `downed`, `inventory`, `school`, `paper`. The parts of a missing service do not appear.

## Sections

| Section | Content | Permission |
| --- | --- | --- |
| Players | list of players, and for each one: go there, bring, freeze, heal, warn, kick, ban, house, job, prefect, money, hunger and thirst, knock out, give items, school year, topics, subjects, editor in chief | one per action |
| Me | noclip, travel to fixed destinations | `noclip`, `travel` |
| Places | all places the modules need, what is missing, set and remove at the own position | the one of the module |
| Manage | opens the staff pages of the modules | the one of the module |
| Settings | the settings of the modules | `staff` |
| House cup | standings, award and deduct | `housepoints` |
| Server | time, weather, announcement, restart | `environment`, `announce`, `restart` |
| Log | the last actions of the staff | `audit` |

Except for travelling and healing, nobody can act against somebody whose permissions they do not have themselves, or who has the same ones. Only some actions are possible on the own character.

## Settings in the panel

A change is written into `data/<module>.json` and applies after the next start of the server. Numbers, texts and switches can be changed, lists are only shown. Keys, addresses, channels, secrets and the settings that decide who learns the author of an anonymous text never appear. Details are in [Services](../services.md#settings).

## Settings (`data/rw-panel.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `key` | `"f7"` | key of the panel |
| `jobsFrom` | `"rw-jobs"` | module whose jobs can be given |
| `pointsMax` | `500` | most house points per award |
| `moneyMax` | `10000` | most galleons per booking |
| `travel` | 16 places | list of `{ group, id, name }`, `id` is a fast travel id of the game |
| `weather` | 9 presets | list of `{ id, name }`, `id` is a weather id of the game |

## Table

`rw_panel_log`: actions with time, staff member, affected player and text. Actions of `hmp-admin` come from the log of Foundations and are shown in the same list.
