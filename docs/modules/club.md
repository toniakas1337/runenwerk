# rw-club: the duelling club

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

A ranking over the season from the duels that were really fought, the four houses compared, and club evenings with a tournament. The page opens from the radial menu under School. `/club` is the silent fallback.

Provides nothing. Requires `characters`, `groups`, `db`, `notify`. Optional: `school` (the season is the school year), `house` (colours and the comparison), `permissions` (who may lead), `chronicle` (entries), `housepoints` (points for the winner).

The module builds on `rw:duel:ended` from rw-duel. It never starts a duel itself: two players who are called challenge each other as always.

## Ranking

- Everybody starts a season with 1000. The winner takes points from the loser, more against a stronger opponent, fewer against a weaker one, at least 1 (Elo with a step of 32). A draw moves both a little towards each other. What one wins the other loses.
- A pair counts three times per calendar day. Further duels are fought and noted, but change nothing. Both are told.
- Giving up within the first 20 seconds does not count.
- A character appears on the list after three counted duels. The own rating and what is still missing are always visible to the player.
- The value of a house is the average of its best five on the list. A free place counts with the start rating, so one strong character does not carry a house alone.
- Whoever changes the house takes the rating along.

The season is the school year of rw-school. Before the first year it is called "before the first school year". Without rw-school a season lasts a fixed number of weeks. If rw-school is only missing for a while, a school season that has not ended goes on. Old seasons stay in the tables and can be opened on the page.

## Club evening

1. Somebody who may lead opens the evening under a name, at the place where they stand. One evening at a time.
2. Players within 30 metres sign up on the page. The leader cannot sign up. If nobody starts, the sign-up lapses after an hour.
3. The leader draws. Only players who are online are taken. The tree is random, with odd numbers some go straight to the second round, never two free places against each other.
4. The next pairing is called: a notice for the two, a line in the chat for everybody within 60 metres. The result comes from `rw:duel:ended`, wherever the two duel. A forfeit counts here at any time.
5. The winner moves on until one is left. The finished tree stays on the page until the next evening.

Leading is open to the permission `school` (game masters) and to the group `teacher`. Anybody with that right may help out, not only the one who opened. Nobody decides about a duel of their own.

| What happens | What the module does |
| --- | --- |
| A pairing does not fight | After 8 minutes the leader has 3 minutes to decide. Then both are out, and the opponent in the next round goes through without a duel. |
| They are still fighting when the time is up | Up to 5 more minutes. |
| Draw | They fight again with a fresh 8 minutes. After the second draw the leader decides, otherwise the lot. |
| A player leaves the tournament | The opponent moves on. |
| A player goes offline | Nothing at first. Whoever is called and stays away for 3 minutes is out. |
| The server restarts | The tree comes from the database. Called pairings get 10 minutes on top, nobody is out for being away during that time. A tournament that began more than 12 hours ago is cancelled. |
| The leader has to break off | "Cancel the evening". There is no winner then. |

Leaders may also decide a called pairing before the time is up.

## Settings (`data/rw-club.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `rating.start` | `1000` | rating at the beginning of a season |
| `rating.step` | `32` | the most points one duel can move |
| `rating.pairPerDay` | `3` | counted duels per pair and calendar day |
| `rating.forfeitS` | `20` | a forfeit before this many seconds does not count |
| `rating.minDuels` | `3` | counted duels before a character is on the list |
| `season.start` | `"2026-01-05"` | first day of season 1, only without rw-school |
| `season.weeks` | `8` | length of a season, only without rw-school |
| `board.rows` | `50` | places on the list |
| `board.bestOfHouse` | `5` | characters that make up the value of a house |
| `tournament.radiusM` | `30` | metres within which players can sign up |
| `tournament.earshotM` | `60` | metres within which the chat lines of the evening arrive |
| `tournament.minPlayers` | `3` | players needed for the draw |
| `tournament.maxPlayers` | `16` | places, at most 16 because the page shows no larger tree |
| `tournament.boutsAtOnce` | `1` | pairings called at the same time |
| `tournament.boutMin` | `8` | minutes from the call to the result |
| `tournament.decideMin` | `3` | minutes the leader has afterwards |
| `tournament.overtimeMin` | `5` | minutes a running duel may go on beyond the limit |
| `tournament.awayMin` | `3` | minutes a called player may be away |
| `tournament.maxDraws` | `2` | draws before the leader or the lot decides |
| `tournament.signupMin` | `60` | minutes until a sign-up lapses |
| `tournament.resumeMin` | `10` | minutes on top after a restart |
| `tournament.staleHours` | `12` | age at which a tournament is cancelled after a restart |
| `tournament.tellsEveryone` | `true` | opening and winner in the chat for the whole server, otherwise only nearby |
| `rewards.housePoints` | `20` | house points for the winner, `0` switches them off |
| `rewards.minPlayers` | `4` | players needed for house points |
| `leaders.permission` | `"school"` | permission that may lead, `""` for none |
| `leaders.group` | `"teacher"` | character group that may lead, `""` for none |

An unusable value is reported in the log and replaced by its default.

## Tables

| Table | Content |
| --- | --- |
| `rw_club_season` | `kind` (`school` or `weeks`), `number`, `starts_at`, `ends_at` |
| `rw_club_rating` | per season and character: `house`, `rating`, `duels`, `wins`, `losses`, `draws` |
| `rw_club_duel` | every fought duel: the pair as `low_id` and `high_id`, `winner_id`, `outcome`, `seconds`, `is_counted`, the change for both |
| `rw_club_tournament` | `title`, leader, `status` (`signup`, `running`, `finished`, `cancelled`), `place` as JSON, `winner_id`, times |
| `rw_club_entry` | players of a tournament with name and house at that time, `is_out` |
| `rw_club_bout` | the tree: `round`, `slot`, `a_id`, `b_id`, `winner_id`, `status`, `result`, `draws` |

`result` is `win`, `forfeit`, `decided` (by the leader), `void` (the leader took both out), `timeout`, `lot` or `walkover`.

All changes run one after the other through one queue. A step is written to the database first and only then shown.

## Other modules

- Chronicle: `chronicle.firstTournament` for everybody who was drawn, once per character. `chronicle.wonTournament` for the winner, once per tournament. Kind `duel`.
- House points: `housepoints.award(characterId, amount, { module, actor, reason, reference })` with the reference `rw-club:tournament:<id>`. Without the service nothing happens.

Listens to `rw:duel:ended`, `rw:house:changed`, `rw:character:ready`, `rw:character:gone` and `rw:session:gone`.

Fires `rw:club:evening` `{ tournamentId, title, winner, characterIds }` when a tournament has finished, not when it is cancelled. `winner` is a character id or `null`, `characterIds` are all who were signed up. rw-housetasks counts it.

## Net events

To the client: `rw-club:open` `{ locale, texts, view }`, `rw-club:view` `{ action, text, view }` (action `refresh` when something changed on its own), `rw-club:refusal` `{ text }`, `rw-club:close`.

From the client: `rw-club:close` and `rw-club:do` with

| `action` | Fields | |
| --- | --- | --- |
| `season` | `id` | look at another season |
| `sign`, `withdraw` | | sign up, take it back or leave the running tournament |
| `open` | `title` | leaders only, 3 to 60 characters |
| `start`, `cancel` | | leaders only |
| `decide` | `tournamentId`, `round`, `slot`, `winner` | leaders only, `winner: null` takes both out |

At most 20 orders in ten seconds per account, one at a time. The server checks right, place and state again for each one.

## Page

`page/index.html#board`, `#empty`, `#signup`, `#running`, `#late`, `#finished`, `#three` and `#lead` show the variants outside the game. With more than eight players the tree shortens long first names to a letter.
