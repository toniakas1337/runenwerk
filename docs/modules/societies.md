# rw-societies: secret societies

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

A few characters found a society together, take others in, hide an entrance in the castle that only they can see and use, and have a room of their own behind it.

Provides no service and fires no shared event: another module could otherwise learn who belongs to what. Requires `characters`, `db`, `notify`, `money`, `world`. Optional: `permissions` (without it nobody has the staff page), `groups` (without it duels do not hold anybody back), `downed`, `admin` (flying through walls), `pvp` (without it people can hurt each other in the room), `chronicle`.

## What stays secret

- The menu entry, the page and `/society sign` look and answer the same for everybody.
- A refused invitation, one that ran out and one that failed because the other character is already in too many societies give the same answer to the person who asked. Only the character asked learns about the limit.
- An invitation does not contain the name of the society.
- Two societies may have the same name, and two entrances may lie next to each other. A refusal would give the other one away.
- The entrance is not a spot of the `world` service, because that service sends every spot to every client. The server sends sign and position only to members within `entrance.showM`.
- Knocking always gives the same answer, whether the word was wrong, nobody is inside or nobody opens.
- The id of a room is a random word. Bank entries say "private expense".
- The staff sees everything. Each time somebody of the staff opens a society, it is written down.

## Founding

The founder chooses a name, one of twelve signs and exactly `founding.founders` minus one characters who stand nearby. Everybody is asked. When all have accepted, still stand together and are below the limit, the founder pays and the society exists. The founder becomes its head, the others right hands.

The pouch pays if it holds enough, otherwise the account. The society is written down as `open`, then paid, `paid`, and `active` once the members are stored. If that fails, the fee goes to the account, also when the pouch paid, and it is `undone`. After a restart everything that is `paid` is refunded to the account, once. What is still `open` and was to be paid from the account is refunded if the booking went through. A payment from the pouch cannot be checked, so it becomes `broken` and is written into the log.

## Ranks

1 novice, 2 member, 3 right hand, 4 head. There is always exactly one head. `ranks` sets the lowest rank for each right. Nobody can expel or change somebody of the same or a higher rank. Right hands can take down notes of others.

The head hands the lead over before leaving. The last member who leaves dissolves the society. If the head has not been seen for `members.leaderAwayDays`, the member with the highest rank takes over, among equals the one who joined first, and only somebody who has been seen in that time. If nobody has been seen for `members.abandonedDays`, the society is dissolved. This is checked at the start and every six hours.

## Entrance and room

The head stands in the castle, writes a hint for the others and hides the entrance there. Members see the sign glowing in front of the wall and go in with the interact key. The entrance can be moved again after `entrance.moveDays`.

The room is a Room of Requirement of the engine, one per society, loaded when somebody enters and dropped when it is empty. It cannot be furnished. Inside, everybody is in the virtual world 73000 plus the id of the society, so distance checks of other modules do not mix up rooms. The interact key where one arrived, or the page, leads back to the entrance. Whoever takes the game's own way out lands at the castle door and is brought to the entrance from there.

Entering is refused while unconscious, weakened, in a duel, held in place, flying through walls, and `room.fightPauseSeconds` after a fight. Nobody can be hurt inside while `room.peace` is on.

Guests stand at the entrance, open the page and whisper the password. If it is right, every member inside is asked, and the first yes opens. When the last member leaves, guests are brought out after `room.guestSeconds`.

Whoever logs out inside gets the usual choice of places at the next login.

## Recognition sign

Fellow members within `sign.distanceM` see the sign glow above the character for a moment and get a short notice. Nobody else sees anything.

## Settings (`data/rw-societies.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `blockedWords` | `[]` | words that may not appear in names, hints, passwords, notes and reasons, in addition to the filter of rw-core (`Core.isBlocked`), same form (`*` at the start or end lets the word go on) |
| `keepDays` | `180` | days dissolved societies and the log are kept |
| `permissions.see` | `"audit"` | opens the staff page |
| `permissions.act` | `"warn"` | rename, dissolve, take down notes, needs `see` as well |
| `permissions.visit` | `"travel"` | travel to an entrance or into a room, needs `see` as well |
| `founding.founders` | `3` | founders including the one who starts it, 1 to 7 |
| `founding.distanceM` | `4` | how close they have to stand |
| `founding.fee` | `25` | galleons, 0 for free |
| `founding.takesAccount` | `true` | the account pays if the pouch is not enough |
| `founding.perCharacter` | `2` | societies a character can belong to, 1 to 5 |
| `founding.answerSeconds` | `45` | time for an answer, also for invitations |
| `members.max` | `20` | members of a society |
| `members.inviteDistanceM` | `4` | how close somebody has to stand to be taken in |
| `members.pauseMinutes` | `10` | pause before the same character can be asked again by the same one |
| `members.leaderAwayDays` | `30` | absence after which the lead passes on, 0 for never |
| `members.abandonedDays` | `120` | absence of all members after which a society is dissolved, 0 for never |
| `ranks.notice` | `2` | lowest rank for writing notes |
| `ranks.invite`, `ranks.expel`, `ranks.password`, `ranks.light` | `3` | lowest rank for each |
| `ranks.entrance`, `ranks.ranks` | `4` | lowest rank for each |
| `notices.max` | `12` | notes shown |
| `notices.length` | `400` | characters of a note |
| `notices.keepDays` | `60` | days a note stays |
| `notices.pauseSeconds` | `30` | pause between two notes of a character |
| `entrance.castleRegions`, `entrance.castlePrefixes` | `["Hogwarts"]`, `["HOG_"]` | regions that count as the castle |
| `entrance.moveDays` | `7` | days until the entrance can be moved again |
| `entrance.showM` | `10` | distance from which members see the sign |
| `entrance.reachM` | `2.5` | radius of the prompt and of knocking |
| `entrance.lookSeconds` | `1.5` | how often the server looks who is near an entrance |
| `entrance.signCm`, `entrance.aheadCm` | `45`, `30` | size of the sign and its distance in front of the spot |
| `room.expansions` | `0` | expansions of the room, 0 to 3 |
| `room.dressing` | `1` | furnishing stage of the game, 1 to 4 |
| `room.lighting` | `"Default"` | light of a new room: `Default`, `Potnr`, `Hbgst`, `Mzoo`, `Dwiz` |
| `room.peace` | `true` | no damage between people inside |
| `room.guestSeconds` | `20` | time for guests after the last member has left |
| `room.fightPauseSeconds` | `30` | pause after damage dealt or taken |
| `room.fallback` | `"FT_HW_GreatHall"` | fast travel point if there is no entrance to go back to |
| `knock.answerSeconds` | `30` | time for the members inside |
| `knock.attempts`, `knock.minutes` | `5`, `10` | knocks of an account within that time |
| `sign.distanceM`, `sign.seconds`, `sign.pauseSeconds` | `12`, `6`, `8` | range, duration and pause of the recognition sign |

A value that is not usable is replaced by its default with a warning in the log.

## Tables

| Table | Content |
| --- | --- |
| `rw_societies_society` | name, sign, room, entrance, hint, password, fee, `status` (`open`, `paid`, `active`, `gone`, `undone`, `broken`) |
| `rw_societies_member` | members with rank, joined and last seen. They stay when a society is dissolved, until `keepDays` is over |
| `rw_societies_notice` | notes |
| `rw_societies_log` | who did what, with the reason for actions of the staff |

References of the money service: `rw-societies:fee:<id>`, `rw-societies:refund:<id>`, with `:2`, `:3` and so on after a failed attempt. Payments from the pouch have no reference.

Chronicle entries have the kind `society` and are private: founded, joined, left, became head, dissolved.

The pvp rule is `society-room`, priority 3500.

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-societies:open` | to the client | `{ locale, texts, signs, limits, view }` |
| `rw-societies:state` | to the client | `{ view, text, error }` |
| `rw-societies:settled` | to the client | `{ text }`, the last order is through |
| `rw-societies:entrance` | to the client | `{ place, lines, sizeCm, aheadCm, reach, label }`, `place: null` when out of range |
| `rw-societies:exit` | to the client | `{ place, label }`, `place: null` outside |
| `rw-societies:sign` | to the client | `{ playerId, lines, yaw, showMs }` |
| `rw-societies:close` | both | `{}` |
| `rw-societies:use` | to the server | the interact key at the entrance or the exit |
| `rw-societies:do` | to the server | `{ action, … }` |

A view has `mode` `society` or `staff`. Actions for everybody: `look`, `turn { id }`, `found { name, sign, founders }`, `knock { password }`. For members, each with `society`: `signal`, `post { text }`, `unpost { id }`, `invite { to }`, `rank { id, rank }`, `handOver { id }`, `expel { id }`, `leave`, `dissolve`, `place { hint }`, `describe { hint }`, `password { password }`, `lighting { lighting }`, `enter`, `exit`. Staff: `look { id }`, `rename { name, reason }`, `dissolve { reason }`, `removeNotice { id, reason }`, `visit { isRoom }`.

## Commands

`/society` opens the book, `/society sign` gives the recognition sign, `/society manage` opens the staff page. All of them are only the fallback: the book is in the radial menu under Personal, the sign under Emotes, the staff page in the staff panel (F7), section "Manage".

## Known limits

- The interact key also triggers a spot of another module that lies in the same place. An entrance should not be hidden next to one.
- `world.send` cannot move somebody out of the room, because it stays within the current map. Modules that use it, such as the way to the hospital wing, fall back to their own second way there.
