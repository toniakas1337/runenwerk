# rw-alchemy: ingredients, brewing and selling potions

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Characters gather ingredients in the world, brew recipes they learned in class at a cauldron, and turn them into real potions of the game. Alchemists sell them by hand or from a shelf. The generic loot of the game stays off.

Provides `alchemy`. Requires `characters`, `db`, `notify`, `inventory`, `money`, `world`. Optional: `school` (without it every recipe is known), `jobs` (without it nobody can brew strong recipes or sell as an alchemist), `permissions` (without it nobody can set places).

## How it works

- **Places** are set by the staff where they stand: a cauldron, a potion shelf, or a patch of one ingredient. They get names like `dittany-3`. This goes in the staff panel (F7), section "Places", and at the station "Places" in the satchel, which only opens for the permission `world`.
- **Gathering.** An ingredient with `foragable: true` grows as a real plant of the game (`Lootables.place`), which the player picks up natively. If the game refuses to place it, and for all other ingredients, the patch is a spot with a prompt and a short action. A picked patch is empty for everybody until it has grown back. What a character gathers per day is limited; at the limit the plants are shown as picked to this player.
- **Brewing.** The ingredients are taken when the stirring starts. A spoon goes round once, and the player presses Space or clicks at every mark. All marks give the bonus, `needed` marks a normal brew, fewer spoil it. Closing the page or leaving spoils it as well. Afterwards the potion steeps in real time, also while the player is offline, and is bottled at the same cauldron. Each character has one brew at a time, several characters can share a cauldron.
- **Strong recipes** need the job `job` on duty.
- **Selling by hand.** The seller picks a potion, a person nearby and a price. The buyer answers a question. Money goes from pouch to pouch.
- **Shelf.** Alchemists put potions on a shelf at their own price. Anybody buys from the pouch, the income goes to the seller's bank account, also when the seller is offline. A later price applies to all bottles of that kind from the same seller on that shelf.
- **Fallback.** Anybody can sell a few potions a day to the shop at the `fallback` price. They then stand on the shelf at `price`, and what is paid for them leaves the game.

The server draws the marks and judges the presses. It checks the distance, the recipe, the job and the ingredients again for every order. The time of the presses comes from the client, so a changed client can at most always reach the bonus.

## Settings (`data/rw-alchemy.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permission` | `"world"` | permission for setting places |
| `job` | `"alchemist"` | job for strong recipes and for selling |
| `gathering.perDay` | `20` | ingredients per character and day |
| `gathering.seconds` | `4` | length of the action at a spot |
| `gathering.respawnMin` | `15` | minutes until a patch grows back |
| `gathering.clip`, `brewing.clip` | animation paths | animation meanwhile, empty for none |
| `brewing.lapSeconds` | `7` | one round of the spoon |
| `brewing.marks`, `brewing.needed` | `3`, `2` | marks, and how many have to be hit |
| `brewing.windowDegrees` | `9` | tolerance on each side of a mark |
| `brewing.bonus` | `1` | extra bottles if all marks are hit |
| `trade.onlyAlchemists` | `true` | only alchemists on duty sell by hand and stock shelves |
| `trade.maxPrice` | `50` | highest price per bottle |
| `trade.distanceM` | `4` | distance for a sale by hand |
| `trade.answerSeconds` | `30` | time for the buyer to answer |
| `trade.shopPerDay` | `6` | bottles the shop buys per character and day |
| `trade.shelfPerAlchemist` | `30` | bottles of one seller on all shelves |

`ingredients.<id>`: `item` (item id of the game), `amount` per patch, `foragable`, optional `respawnMin` and `name`.

| Id | Item | Amount | Plant of the game |
| --- | --- | --- | --- |
| `dittany` | `Dittany_Byproduct` | 2 | no |
| `horklump` | `HorklumpJuice` | 2 | yes |
| `ashwinder` | `AshwinderEggs` | 2 | yes |
| `leech` | `LeechJuice` | 2 | yes |
| `wolfhair` | `Wolf_Byproduct` | 2 | no |
| `spiderfang` | `Spider_Fang` | 2 | no |

`recipes.<id>`: `topic` (recipe topic of rw-school, empty means everybody knows it), `item`, `ingredients`, `yield`, `seconds`, `strong`, `price`, `fallback`, `carry` (most bottles a character can hold), `color`, `wheelLock` (lock of the potion in the tool wheel, opened for every player), optional `name`. At most eight recipes.

| Id | Item | Ingredients | Yield | Steeps | Strong | Price | Fallback | Carry |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `wiggenweld` | `WoundCleaning` | 1 horklump, 1 dittany | 2 | 60 s | no | 6 | 2 | 25 |
| `edurus` | `Edurus` | 1 ashwinder, 2 wolfhair | 1 | 90 s | no | 9 | 3 | 12 |
| `maxima` | `Maxima` | 1 leech, 1 spiderfang | 1 | 120 s | yes | 12 | 4 | 12 |

`fallback` always stays below `price`. Objects are merged with the defaults, so a new recipe is one more key. A default recipe cannot be removed that way; give it `"item": ""` to leave it out. Ingredients and potions the game does not know are left out at the start with a warning in the log.

`WoundCleaning` is the item rw-combat expects for helping someone up.

## Tables

| Table | Content |
| --- | --- |
| `rw_alchemy_place` | places with name, kind, area and position |
| `rw_alchemy_day` | gathered and sold per character and day, kept for 30 days |
| `rw_alchemy_brew` | steeping potions, `ready_at` in milliseconds |
| `rw_alchemy_shelf` | goods per shelf, seller and recipe, seller `0` is the shop |
| `rw_alchemy_sale` | every sale. `paid = 0` marks income that has not reached the account yet; it is paid at the next start with the reference `rw-alchemy:sale:<id>`, so never twice |

## Service and shared events

The service `alchemy` and the events `rw:alchemy:gathered`, `brewed`, `spoiled`, `sold` and `used` are in `../services.md`.

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-alchemy:open` | to the client | the whole view, `locale`, `texts` |
| `rw-alchemy:state` | to the client | the whole view, `text` |
| `rw-alchemy:error`, `rw-alchemy:spoiled` | to the client | `{ text }` |
| `rw-alchemy:stir` | to the client | `{ id, recipe, marks, window, lapMs }` |
| `rw-alchemy:gather`, `rw-alchemy:gathered` | to the client | `{ name, duration, locale, texts }`, `{}` |
| `rw-alchemy:locks` | to the client | `{ locks }` for the tool wheel |
| `rw-alchemy:close` | both | `{}` |
| `rw-alchemy:do` | to the server | `{ action, … }` |

A view has `mode` `cauldron`, `shelf` or `satchel`. Actions: cauldron `start { recipe }`, `finish { id, presses }`, `collect`; shelf `buy { id, amount, price }`, `sell { recipe, amount }`, `stock { recipe, amount, price }`, `takeBack { id, amount }`; satchel `offer { recipe, to, amount, price }`, `set { kind }`, `remove { name }`.

## Commands

`/potions` opens the satchel. `/alchemy set <kind>`, `/alchemy remove <name>` and `/alchemy list` do the same as the staff station. All of them are only the fallback for the radial menu (Belongings) and the staff panel.
