# rw-needs: eating and drinking

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Every character has two values, hunger and thirst, from 0 to 100. Both sink slowly while the character is played. Being well fed helps a little, being hungry or thirsty weakens a little, and nobody dies or faints from it. Players eat what they carry, at a table in the Great Hall or at an inn. During the shared meals the Great Hall fills everybody up. The window opens in the radial menu under Belongings and with F at a table. `/eat` is the silent fallback.

Provides `needs`. Requires `characters`, `meta`, `db`, `notify`, `world`. Optional: `inventory` (food to carry), `money` (prices at an inn, without it everything is free), `downed` (no sinking while unconscious), `permissions` (setting tables).

## How it works

- The values sink once per tick for every character that is played right now, not while it lies unconscious. They never sink below `floor`.
- The state is `low` if hunger or thirst is below `lowBelow`, `fed` if both are at least `fedFrom` or a shared meal still lasts, otherwise `normal`.
- `fed` and `low` scale the damage the character takes from other players and from creatures (`player.setDamageTakenMultiplier`). Falls stay as they are. The damage a character deals and the health recovery are left alone, rw-combat uses both for the weakness after unconsciousness.
- A notice comes when hunger or thirst becomes low and when the character becomes well fed, not in between and not again while it stays that way. A character that logs in hungry is told once.
- The values are stored in the metadata key `rw-needs:state` of the character: when it is put away, every `saveMin` minutes while it changes, and when the module stops.
- Eating and drinking play a gesture of the game, see `gestures`.

## Food and drink

- `items` maps an item id to what it restores. An id the game's catalogue knows is taken from the game's inventory. Every other id is registered at the Foundations inventory through `inventory.register`, with name and description from the language file (`items.<id>.name`, `items.<id>.text`) or from `name` and `text` in the settings, which win.
- A registered item can be used from the window of this module and from the Foundations inventory alike. An item of the game counts only when it is eaten from the window.
- `false` instead of an object removes a default item.

## Tables

Staff with the permission `world` set tables where a character can eat, in the staff panel (F7) under "Places", on the page "Tables" under "Manage", or with `/table`. A table is the place where the staff member stands. The panel has a name field and `/table set <kind> <name>` takes a name of its own, several words included; left empty, the table is named automatically (`hall-1`, `inn-2`), as on the page.

| Kind | What it does |
| --- | --- |
| `hall` | Free. Between the meals it fills hunger and thirst up to `tables.snackUpTo`. During a meal it fills both completely and keeps the character fed for `meal.bonusMin` minutes. |
| `inn` | Sells every item of `items` for its `price` in galleons from the pouch, to eat at the table or to take along. What costs nothing is served at the table only. |

During a meal everybody within `tables.hallRadiusM` of a `hall` table is served once, without doing anything. The start of a meal is announced to the characters inside the castle (`castle`), as long as at least one `hall` table exists.

## Meals

`meals` lists the meals of a day in the time of the server process, the same clock rw-school uses. While a meal runs the module lays its `visual` on the tables of the Great Hall (`World.setMeal`), between the meals `meal.between`. When the module stops the tables go back to the game's own schedule.

## Settings (`data/rw-needs.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `drainPerHour.hunger` | `20` | points of hunger lost per played hour |
| `drainPerHour.thirst` | `26` | points of thirst lost per played hour |
| `tickS` | `60` | seconds between two steps |
| `saveMin` | `5` | minutes between two saves of changed values |
| `start` | `80` | both values of a character that has none yet |
| `floor` | `5` | the values never sink below this |
| `fedFrom` | `70` | both values at least this high: well fed |
| `lowBelow` | `20` | one value below this: hungry or thirsty |
| `damageTaken.fed` | `0.9` | factor on the damage taken while well fed, `1` switches the bonus off |
| `damageTaken.low` | `1.1` | factor on the damage taken while hungry or thirsty, `1` switches it off |
| `gestures.eat` | `…/ABL_EatFoodSmall.ABL_EatFoodSmall_C` | ability class path played when eating, `""` for none |
| `gestures.drink` | `…/ABL_DrinkWater.ABL_DrinkWater_C` | the same for drinking |
| `items.<id>` | see below | `{ kind, hunger, thirst, price, name, text }`, `kind` is `food` or `drink` |
| `carried.weight` | `0.2` | weight of one registered item in the Foundations inventory |
| `carried.maxStack` | `10` | pieces per slot |
| `tables.limit` | `40` | tables at most |
| `tables.reachM` | `3` | metres within which a table can be used with F |
| `tables.hallRadiusM` | `10` | metres around a `hall` table in which a meal serves by itself |
| `tables.snackUpTo` | `60` | level a `hall` table fills to between the meals |
| `meals` | see below | list of `{ id, at, visual, name }`, `at` is `HH:MM`. A list in the settings replaces the whole default list. |
| `meal.durationMin` | `45` | minutes a meal lasts |
| `meal.bonusMin` | `120` | minutes a shared meal keeps a character well fed |
| `meal.between` | `"prep"` | what lies on the tables between the meals: `prep`, `none`, a meal, `game` or `""` to leave the tables to the game |
| `castle` | `{ prefixes: ["HOG_"], regions: ["Hogwarts"], areas: [] }` | where the start of a meal is announced, the same shape as in rw-combat |

Default items:

| Id | Kind | Hunger | Thirst | Price |
| --- | --- | --- | --- | --- |
| `apple` | food | 12 | 4 | 1 |
| `sandwich` | food | 30 | 0 | 1 |
| `pumpkin_pasty` | food | 35 | 0 | 1 |
| `treacle_tart` | food | 22 | 0 | 1 |
| `meat_pie` | food | 55 | 0 | 2 |
| `water` | drink | 0 | 35 | 0 |
| `tea` | drink | 0 | 40 | 1 |
| `pumpkin_juice` | drink | 5 | 45 | 1 |
| `butterbeer` | drink | 8 | 50 | 2 |

Default meals, each with a name in the language file (`meals.<id>`):

| Id | At | Visual |
| --- | --- | --- |
| `breakfast` | 08:00 | `breakfast` |
| `lunch` | 13:00 | `lunch` |
| `dinner` | 19:00 | `dinner` |
| `supper` | 22:30 | `dessert` |
| `night` | 02:00 | `dinner` |

## Table

`rw_needs_table`: `name` (key, letters, digits, spaces, `.`, `'` and `-`, at most 24 characters; a name that differs only in case or accents replaces the existing one), `kind` (`hall` or `inn`), `area_id`, `x`, `y`, `z`, `yaw`.

## Hud

rw-hud shows both values below the crest when the service `needs` exists: it reads `needs.get(player)` when the hud is shown and listens to `rw:needs:changed`. Without rw-needs the hud looks as before. The two pendants belong to the hud part `character`, there is no switch of their own.
