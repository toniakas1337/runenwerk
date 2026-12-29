# rw-combat

State: Knocking a character out from the staff panel has been checked in the game. Everything else has not been confirmed: fighting outside, where exactly the castle ends for this module, helping, waking in the hospital wing and the weakness.

Fighting depends on the place, and losing does not mean death. Outside the castle everybody can fight. Inside it is only possible in a duel and among those who take part in a running lesson. Whoever is beaten lies unconscious until somebody helps or the character wakes in the hospital wing.

Provides `downed`. Requires `characters`, `meta`, `db`, `notify`, `spells`, `world`, `pvp`. Optional: `permissions` (setting the hospital wing), `jobs` (healers), `inventory` (healing potion), `school` (lessons).

## How it works

- At start the module opens fighting between players for the whole server and decides about every hit by the place of both.
- An unconscious character lies for `downedMin` minutes. A healer on duty can help, or anybody with the potion `potion`, which is used up. It takes `help.durationS` seconds close by.
- Without help the character wakes in the hospital wing with `healthInHospitalWing` and is weak for `weaknessMin` minutes: it deals less damage and does not recover health by itself.
- The state is stored with the character, so leaving the game does not end it.

## Commands

| Command | Permission | Meaning |
| --- | --- | --- |
| `/revive` | | helps the unconscious character close by, same as H |
| `/hospitalwing set` | `world` | sets the place where characters wake |
| `/hospitalwing remove`, `/hospitalwing show` | `world` | removes or shows it |

## Settings (`data/rw-combat.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `castle` | `{ "prefixes": ["HOG_"], "regions": ["Hogwarts"], "areas": [] }` | what counts as the castle, by region id and area id of the game |
| `downedMin` | `5` | minutes unconscious |
| `weaknessMin` | `5` | minutes weak afterwards, `0` for none |
| `healthAfterHelp` | `0.25` | share of health after help |
| `healthInHospitalWing` | `0.4` | share of health in the hospital wing |
| `damageWhileWeak` | `0.6` | factor on the damage a weak character deals |
| `healerJob` | `"healer"` | job that helps without a potion |
| `potion` | `"WoundCleaning"` | item id of the healing potion |
| `potionName` | language file | name of the potion in the texts |
| `help.radiusM`, `help.durationS` | `3`, `6` | distance and time for helping |
| `fallback` | `"FT_HW_HospitalWing"` | fast travel id as long as no hospital wing is set |
| `key` | `"h"` | key for helping |

## Table

`rw_combat_place`: the hospital wing. The state of a character is in its metadata, key `rw-combat:state`.
