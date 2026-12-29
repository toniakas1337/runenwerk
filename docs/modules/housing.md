# rw-housing: rooms and flats for rent

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

The staff sets up lodgings behind doors in the world. A character rents one by the week, gets in through its door, shares keys and keeps things in a chest.

Provides no service. Requires `characters`, `db`, `notify`, `inventory`, `money`, `world`. Optional: `permissions` (without it nobody can set up or inspect lodgings), `groups` and `jobs` (who may rent; `groups` also: no way in during a duel), `downed` (no way in while unconscious), `alchemy` (names of ingredients and potions), `chronicle` (entry for every move).

## Interior and lodging

| | What it is | Set by |
| --- | --- | --- |
| interior | the spot where people arrive and the spot of the chest, in any room the game has | standing inside |
| lodging | a door outside, a title, a kind (`room` or `flat`), a rent and an interior | standing in front of the door |

- Several lodgings can lead to the same interior. Each has a virtual world of its own, `400000 + lodging id`. People in different worlds neither see nor hear each other.
- Door and interior must be in the same area, because the teleport of the game only works within one map.
- An interior needs a chest before a lodging can use it. It cannot be changed while somebody is inside, and not removed while a door leads to it.
- The kind sets the room in the chest and the number of keys. The rent can be chosen for each lodging.

## At the door

| Who presses the interact key | What happens |
| --- | --- |
| anybody, lodging is free | the lease opens and can be signed |
| tenant or holder of a key | goes in |
| everybody else | knocks. The residents inside get a question, one yes is enough. Nobody in, no answer or a no: stays outside |

Nobody gets in while unconscious, held, in a duel or within `door.fightPauseSeconds` of a fight. The way out is always open, so nobody can be trapped.

Inside are two prompts, the way out and the chest. A tenant can send all guests out. A key that is taken back turns its holder into a guest, they are not thrown out.

Who logs off inside comes back inside if they still have a key, otherwise in front of the door. The same happens when the module restarts. Whoever is taken further than `door.leaveM` from the entrance by something else returns to the common world.

## Rent

- The first rent is paid on signing and covers `rent.days` real days, the next one is due after that. Times are shown in the time zone of the server.
- The bank account pays. If it does not hold enough and `rent.takesPouch` is on, the pouch pays while the character is in the game. Never both together.
- The tenancy keeps the rent it was signed for. A change by the staff counts for the next tenant.
- Tenants can pay ahead for `rent.aheadWeeks` rents. Without enough money they get a reminder `rent.remindHours` before.
- If a rent cannot be paid, the tenant is told and has `rent.graceDays` from that moment. Every check tries again, so the rent is settled as soon as there is money. After that the tenancy ends.
- Notice can be given at any time and taken back. The tenancy then ends when the paid time is over.
- The staff can end a tenancy at once with a reason. The unused share of the rent goes to the bank account.

Each payment has a row in `rw_housing_rent` before money moves. If the server stops in the middle, the next check looks the reference up in the bank: booked counts as paid, not booked is tried again. A payment from the pouch that was cut off counts as paid, in favour of the tenant. A lease whose first payment never went through is taken back.

## When a tenancy ends

Everybody inside is put in front of the door, all keys are gone, and the chest is emptied into storage. Stored things belong to the tenant without a time limit, also what holders of a key had put in. They are collected at the door of any lodging or inside one, or anywhere if there are no lodgings left. Offline tenants are told at their next login.

## Settings (`data/rw-housing.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permissions.manage` | `"world"` | permission for interiors, lodgings and ending tenancies |
| `permissions.inspect` | `"audit"` | permission for looking into a lodging and going in |
| `limits.lodgings` | `100` | lodgings on the server |
| `limits.rooms` | `50` | interiors on the server |
| `limits.perCharacter` | `1` | lodgings one character can rent, those with notice given do not count |
| `tenants.groups` | `[]` | groups that may rent |
| `tenants.jobs` | `[]` | jobs that may rent. Both lists empty: everybody |
| `kinds.room` | `{ "rent": 10, "pieces": 150, "keys": 3 }` | suggested rent, pieces in the chest, keys to give away |
| `kinds.flat` | `{ "rent": 25, "pieces": 400, "keys": 6 }` | the same for a flat |
| `rent.days` | `7` | days one rent covers |
| `rent.graceDays` | `7` | days between the first failed payment and the end |
| `rent.aheadWeeks` | `4` | rents that can be paid ahead |
| `rent.remindHours` | `24` | hours before the due time for the reminder |
| `rent.checkMinutes` | `5` | time between two checks |
| `rent.max` | `1000` | highest rent |
| `rent.takesPouch` | `true` | the pouch pays if the account is not enough |
| `rent.refundsOnEviction` | `true` | unused rent goes back when the staff ends a tenancy |
| `door.reachM` | `2` | radius of the prompts; actions are refused beyond twice the distance |
| `door.leaveM` | `40` | distance from the entrance that still counts as inside |
| `door.fightPauseSeconds` | `10` | pause after a hit |
| `keys.distanceM` | `3` | distance for giving a key |
| `knock.answerSeconds` | `20` | time to answer the door |
| `knock.pauseSeconds` | `10` | pause between two knocks |
| `chest.maxKinds` | `40` | different things in one chest |
| `chest.blocked` | `[]` | item ids that cannot be put into a chest |
| `logDays` | `90` | days the history is kept, older lines are deleted at the start |

A value that is not usable is replaced by its default with a warning in the log.

## Tables

| Table | Content |
| --- | --- |
| `rw_housing_room` | interiors with entrance and chest |
| `rw_housing_lodging` | lodgings with door, kind, rent and interior |
| `rw_housing_tenancy` | all tenancies, also ended ones. `open_lodging_id` is unique, so a lodging has one tenant at most. `refund_due` is what an evicted tenant still gets back, paid at the next start if it failed |
| `rw_housing_key` | keys of running tenancies, `can_chest` opens the chest |
| `rw_housing_rent` | every rent, `status` `open` or `paid` |
| `rw_housing_item` | things in chests; rows without `tenancy_id` are stored for `character_id` |
| `rw_housing_inside` | who is inside, for the way back after a disconnect |
| `rw_housing_log` | history of a lodging: chest, keys, moves, inspections |

References of the money service: `rw-housing:rent:<rent id>`, `rw-housing:refund:<tenancy id>`, with `:2`, `:3` and so on after a failed attempt.

## Shared events

| Event | Payload |
| --- | --- |
| `rw:housing:rented` | `{ characterId, lodgingId, tenancyId, title, rent }` |
| `rw:housing:ended` | `{ characterId, lodgingId, tenancyId, reason }`, `reason` is `left`, `arrears` or `evicted` |

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-housing:open` | to the client | `{ locale, texts, view }` |
| `rw-housing:state` | to the client | `{ view, text, error }` |
| `rw-housing:settled` | to the client | `{ text }`, the last order is through |
| `rw-housing:close` | both | `{}` |
| `rw-housing:do` | to the server | `{ action, … }` |

A view has `mode` `home`, `offer`, `chest` or `staff`. Actions: home `look`, `pay { id }`, `notice { id, isLeaving }`, `giveKey { id, to }`, `takeKey { id, from }`, `returnKey { id }`, `allowChest { id, to, isAllowed }`, `turnOut { id }`, `way { id }`, `fetch { id, amount }`; offer `rent { id, rent }`; chest `put { item, amount }`, `take { id, amount }`; staff `createRoom { title }`, `moveEntry { id }`, `placeChest { id }`, `removeRoom { id }`, `create { title, kind, roomId, rent }`, `change { id, title, rent }`, `moveDoor { id }`, `end { id, reason }`, `remove { id, reason }`, `inspect { id, reason }`, `visit { id, reason }`, `closeInspection`.

## Permissions

| Permission | For |
| --- | --- |
| `world` | interiors, lodgings, ending a tenancy |
| `audit` | contents of the chest, history, going in without a key. Asks for a reason and writes it into the history |

## Commands

`/lodging` opens the book, `/lodging manage` the staff pages. `/lodgings` is the same. Both are only the fallback: the book is in the radial menu under Personal, the staff pages open from the staff panel (F7), section "Manage".

## Registered

Spots `housing:door:<lodging id>`, `housing:exit:<lodging id>` and `housing:chest:<lodging id>`, the last two only while somebody is inside. Marker `way:<player id>`, only for the player who asked for it.

The spots pass `world`, the virtual world they belong to, so a prompt only shows where it can be used. The module still goes by where the player really is: the door used from inside leads out, and an inside prompt used from outside is refused.
