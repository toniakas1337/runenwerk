# rw-travel: floo network and carriages

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Two ways to get from one place to another. Fireplaces of the floo network are quick and cost more, and a character has to have found them first. Carriages drive fixed lines between stops, are cheaper, take their time and need no discovery.

Provides no service. Requires `characters`, `db`, `notify`, `money`, `world`. Optional: `permissions` (without it nobody can set up places), `groups` (without it duels do not hold anybody back), `downed`, `admin` (flying through walls), `chronicle`.

From `downed` the module uses `is` and `isWeak`. Without `isWeak` weakened characters can travel, which is written into the log once.

## Floo network

- The staff sets up a fireplace where they stand. It is a spot with a prompt, without a marker on the map.
- A character knows a fireplace once they have stood within `reachM` of it. The staff can mark a fireplace as known to everyone.
- The interact key opens the network. The page shows the fireplaces the character knows, sorted by left and right of where they are looking, with the distance. Fireplaces they do not know are only counted. Fireplaces in another area of the game (another map) are not offered, because the engine cannot send anybody there this way.
- A journey costs galleons, not an item. No module supplies floo powder, and counters of rw-trade only sell what somebody already carries, so an item could run out for everybody. Galleons work without rw-trade and take money out of the game.

## Carriages

- The staff sets up stops and links two of them with a line. A line runs in both directions and has its own price and travel time.
- Boarding takes the character into a virtual world of the line and direction (from 71000 on), the screen shows the ride. At the end the character stands at the other stop and in their former world. The body stays at the first stop until then.
- A ride cannot be interrupted by the passenger.

## What a journey checks

Everything is checked on the server when the character sets off, and once more before they are moved:

- they still play the same character and stand within twice `reachM` of the place
- not unconscious, not weakened
- not in a duel (group `duelist`, from the countdown to the end)
- not held in place (any hold of the engine, the staff's freeze is one), not flying through walls
- no damage dealt or taken within `fightPauseSeconds`, by characters or creatures

The curfew and lessons do not hold anybody back. Only journeys that passed these checks count for `trips`.

## Payment

The pouch pays if it holds enough, otherwise the bank account, never both. The journey is written down as `open`, paid, marked `paid`, and `done` on arrival. If the character does not arrive, because they leave the server, change the character, take a hit or the engine reports a failure, the full price goes back to the pouch, or to the account if that is not possible, and the journey is `undone`.

If the server stops during a journey, the next start refunds everything that is `paid` to the account. A journey that is still `open` becomes `broken` and is written into the log, because nobody can know whether the money was already taken.

## Settings (`data/rw-travel.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permission` | `"world"` | permission for setting up places and lines |
| `reachM` | `3` | radius of the prompt and of the discovery |
| `limit` | `80` | fireplaces and stops together |
| `keepDays` | `180` | days journeys are kept |
| `takesAccount` | `true` | the bank account pays if the pouch is not enough |
| `closeMapTravel` | `false` | `true` switches off fast travel on the game's own map for everybody |
| `fightPauseSeconds` | `30` | pause after damage dealt or taken |
| `trips.amount` | `6` | journeys of an account within `trips.minutes` |
| `trips.minutes` | `10` | see above |
| `floo.price` | `3` | galleons for a floo journey |
| `floo.seconds` | `3` | time in the flames, 1 to 30 |
| `floo.lookSeconds` | `3` | how often the server looks who stands at a fireplace |
| `carriage.price` | `1` | suggested price for a new line |
| `carriage.seconds` | `60` | suggested travel time for a new line |
| `carriage.maxPrice` | `50` | highest price of a line |
| `carriage.maxSeconds` | `300` | longest travel time of a line, the shortest is 10 seconds |
| `carriage.mapMarker` | `true` | stops are marked on the map |
| `effects.fire` | the floo fire of the game | particle effect at both fireplaces, empty for none |
| `effects.fireSeconds` | `5` | how long it burns |
| `sounds.flooLeave` | `"fast_travel_start"` | sound at the first fireplace, empty for none |
| `sounds.flooArrive` | `"fast_travel_end"` | sound at the second fireplace |
| `sounds.carriage` | `"com14_wagon_rolling_lp"` | sound during the ride, only for the passenger |
| `sounds.carriageEnd` | `"com14_wagon_rolling_lp_stop"` | event that ends it |

A value that is not usable is replaced by its default with a warning in the log.

The game's own fast travel is free. As long as it is open, nobody needs this module. With `closeMapTravel` the staff's `/travel` and `/unstuck` keep working.

## Tables

| Table | Content |
| --- | --- |
| `rw_travel_place` | fireplaces and stops with position and the direction characters face on arrival |
| `rw_travel_line` | lines between two stops, the smaller id first |
| `rw_travel_known` | which character knows which fireplace |
| `rw_travel_journey` | every journey: character, kind, from, to, price, `paid_from` (`pouch`, `account`, `free`), `status` (`open`, `paid`, `done`, `undone`, `broken`) |

References of the money service: `rw-travel:journey:<id>`, `rw-travel:refund:<id>`. Payments from the pouch have no reference, they are in `rw_travel_journey`.

The first floo journey of a character becomes an entry in the chronicle, kind `travel`, mark `firstFloo`.

## Shared event

| Event | Payload |
| --- | --- |
| `rw:travel:arrived` | `{ journeyId, characterId, kind, from: { id, title }, to: { id, title }, price }`, `kind` is `floo` or `carriage` |

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-travel:open` | to the client | `{ locale, texts, view }` |
| `rw-travel:state` | to the client | `{ view, text, error }` |
| `rw-travel:settled` | to the client | `{ text }`, the last order is through |
| `rw-travel:depart` | to the client | `{ kind, from, to, durationMs }`, the ride begins |
| `rw-travel:arrive` | to the client | `{ isDone }`, the ride ends |
| `rw-travel:close` | both | `{}` |
| `rw-travel:do` | to the server | `{ action, … }` |

A view has `mode` `floo`, `stop` or `staff`. Actions: floo and stop `go { to, price }`; staff `create { kind, title, isKnown, isTurned }`, `change { id, title, isKnown }`, `move { id, isTurned }`, `remove { id }`, `link { from, to, price, seconds }`, `unlink { id }`. `kind` is `fireplace` or `stop`. A changed line price refuses the journey.

## Commands

`/floo` opens the fireplace in reach, `/carriage` the stop in reach, `/floo manage` or `/carriage manage` the staff page. All of them are only the fallback for the interact key and the staff panel (F7), sections "Places" and "Manage".
