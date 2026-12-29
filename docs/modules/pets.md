# rw-pets: a pet of your own

State: Setting up a shop and buying an owl that sits on the shoulder have been checked in the game. Everything else has not been confirmed there.

Every character can have one animal. It is bought at a pet shop, rides on the shoulder or walks alongside, is fed now and then, and an owl carries its owner's letters.

Provides no service. Requires `characters`, `db`, `notify`, `inventory`, `money`, `world`. Optional: `permissions` (without it nobody can set up shops or rename animals of others), `post` (the owl carries letters), `downed` and `school` (the animal keeps away), `chronicle` (entry for the first animal). The groups event of `rw-duel` is used as it comes.

## How the animal is shown

| Place | Engine | What it does |
| --- | --- | --- |
| `shoulder` | `player.setPerch` | sits on the shoulder, seen by everyone, stays there while walking, casting and flying |
| `follow` | `Beast.create` and `beast.follow` | walks behind its owner, can wait in one place, seen by everyone |

- The kinds and looks come from `Player.perches()` and `Beast.catalog()` when the module starts. A kind the game cannot show is left out with a warning. Looks with a special effect are not offered. If a kind can use both places, only looks known in both are offered.
- `Toad` and `Rat` exist only for the shoulder. The owl is limited to the shoulder by our setting, so that it does not have to follow through rooms.
- There are no name tags. The page lists the animals nearby with name, kind and owner. "Introduce" sends a notice to everyone close by.
- An animal that walks is a real beast of the game. It does not cross maps, so the module creates it again after a change of area. Others may brush it, that has no effect on our side.
- If somebody else's animal already sits on the shoulder, for example the owl of rw-post, ours waits until it is gone.

The animal is put away while its owner is in a duel, unconscious, in a running lesson, invisible or in animal form, and while an owl is out with a letter. An animal that walks is also put away on a broom or on a beast. The server cannot see the broom, so the client reports it once a second while an animal walks. It comes back by itself.

## Getting and giving away

- The staff sets up a shop where they stand (staff panel, section "Places" or "Manage", or `/pet manage`). It is a spot with a prompt and a marker on the map.
- In the shop a look is tried on the own shoulder, visible to everyone, until the window closes or `tryOnSeconds` are over.
- The price is taken from the pouch, then the animal is saved. If saving fails, the galleons go back. The price the buyer saw is sent along, a changed price refuses the purchase.
- Handing back pays `refundPercent` of the price paid, rounded down. If the pouch refuses, the galleons go to the bank account.
- Giving away needs the consent of the other character, who must have no animal. Both must be close at the question and at the answer. The price paid moves along with the animal.
- An animal whose owl is out with a letter can be neither handed back nor given away.

## Care

Satiety runs from 100 to 0. It only sinks while the animal is shown, and by `letterCost` for each letter. Sent away or offline it costs nothing, so a week off changes nothing. Below `hungryBelow` there is one notice. At 0 the animal stays away until it is fed. Nothing worse ever happens.

Food is any item in `care.food`. `pet_treat` is registered by this module and sold in the shops. Using a treat from the bag feeds too.

## Names

Latin letters, with single spaces, hyphens and apostrophes in between. The first renaming is free, after that the name stays for `renameDays`. The staff can rename every animal. The owner is told, and the waiting time starts again.

## Post

The module registers the carrier `own-owl` at `post` with priority 100. It applies to kinds with `carriesPost`, if the animal is not starving and not already out. The own owl replaces the picture of the plain one, and the flight time is divided by `post.speed`. The owl is back when the letter is delivered, at the latest after `awayMinutes`.

## Settings (`data/rw-pets.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permissions.shops` | `"world"` | permission for setting up and removing shops |
| `permissions.names` | `"warn"` | permission for renaming animals of others |
| `kinds.<id>` | see below | an animal for sale, `false` removes a default one |
| `looksMax` | `12` | most looks offered per kind |
| `refundPercent` | `50` | share of the price paid that comes back |
| `name.min`, `name.max` | `2`, `16` | length of a name, at most 20 |
| `name.renameDays` | `14` | days between two renamings |
| `name.blocked` | `[]` | words refused in addition to the filter of rw-core (`Core.isBlocked`), same form (`*` at the start or end lets the word go on) |
| `care.fullHours` | `10` | hours with the animal out from full to empty |
| `care.hungryBelow` | `25` | satiety for the hunger notice |
| `care.letterCost` | `3` | satiety per letter |
| `care.saveMinutes` | `5` | how often satiety is saved |
| `care.treatPrice`, `care.treatWeight`, `care.treatStack` | `1`, `0.1`, `20` | the pet treat |
| `care.food` | `pet_treat` 50, `meat_pie` 50, `sandwich` 30, `pumpkin_pasty` 25, `apple` 15 | item id and satiety |
| `company.tickSeconds` | `2` | how often the module looks after the animals |
| `company.gait` | `"jog"` | `walk`, `jog` or `sprint` |
| `company.catchUpMetres` | `25` | beyond this the animal is placed next to its owner |
| `company.stayMetres` | `30` | a waiting animal follows again beyond this |
| `company.hideInDuel`, `company.hideInClass` | `true` | keep away in duels and lessons |
| `post.speed` | `2` | divides the flight time, 0.25 to 4 |
| `post.awayMinutes` | `15` | longest absence of the owl |
| `gift.distanceMetres`, `gift.answerSeconds`, `gift.pauseSeconds` | `3`, `30`, `60` | giving away |
| `introduce.distanceMetres`, `introduce.pauseSeconds` | `6`, `30` | introducing |
| `nearMetres` | `10` | animals listed on the page |
| `shops.limit` | `10` | most shops |
| `shops.reachMetres` | `3` | distance for the prompt |
| `shops.tryOnSeconds` | `60` | longest try-on |
| `shops.mapMarker` | `true` | marker on the map |
| `shops.characterModel` | `""` | figure in the shop, empty for none |

A kind has `species`, `price`, `places`, `pose` (`stand`, `sit`, `lie`, `sleep`) and optionally `carriesPost`, `size` (shoulder), `scale` (walking), `name` and `text`. Without `name` the texts `kinds.<id>` of the language file apply.

| Kind | Species | Price | Places |
| --- | --- | --- | --- |
| `owl` | `Owl` | 30 | shoulder |
| `cat` | `GreyCat` | 20 | follow, shoulder |
| `toad` | `Toad` | 8 | shoulder |
| `rat` | `Rat` | 8 | shoulder |
| `puffskein` | `Puffskein` | 25 | shoulder, follow |

## Commands

`/pet` opens the page, `/pet call` calls or sends away, `/pet manage` opens the page of the staff. They are only the fallback for the radial menu (Belongings) and the staff panel.

## Shared events

| Event | Data |
| --- | --- |
| `rw:pets:adopted` | `{ characterId, petId, kind, via }`, `via` is `shop` or `gift` |
| `rw:pets:left` | `{ characterId, petId, kind, via }` |
| `rw:pets:fed` | `{ characterId, petId, kind, item }` |
| `rw:pets:hungry` | `{ characterId, petId, kind, mood }`, on every change downwards, `mood` is `hungry` or `starving` |

Listens to `rw:character:*`, `rw:session:gone`, `rw:groups:changed`, `rw:combat:downed`, `rw:combat:revived`, `rw:post:sent`, `rw:post:delivered`.

## Net events

| Event | Direction | Data |
| --- | --- | --- |
| `rw-pets:open`, `rw-pets:state`, `rw-pets:settled`, `rw-pets:close` | to the client | page |
| `rw-pets:walking` | to the client | `{ isWalking }` |
| `rw-pets:do` | to the server | `{ action, … }` |
| `rw-pets:close` | to the server | |
| `rw-pets:air` | to the server | `{ isFlying }` |

## Tables

`rw_pets_animal` (one row per animal, `character_id` is unique) and `rw_pets_shop`.
