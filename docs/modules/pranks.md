# rw-pranks: the prank kit

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Characters carry joke goods, throw them or lay them as traps, and for a short while afterwards they can be caught red-handed. Whoever gets away earns a reputation. Whoever is caught loses a little of it, costs their house points and has to polish trophies before the next prank.

Provides no service. Requires `characters`, `groups`, `db`, `notify`, `world`. Optional: `inventory` (without it nothing can be carried, so there are no pranks), `money` (without it the goods are free), `permissions` (without it nobody can place spots), `admin`, `house`, `housepoints`, `jobs`, `school`, `downed`, `chronicle`.

## The goods

| Item | Kind | What it shows |
| --- | --- | --- |
| `prank-dungbomb` | thrown | a stink cloud 3 m ahead, green fog and tint for 12 s for everybody inside, victims cough with a disgusted face for 8 s and may walk on |
| `prank-bats` | thrown | a swarm of bats for 8 s, victims start back in fear until they walk |
| `prank-raincloud` | aimed | a personal rain cloud over the character in view, 12 s or until they walk, with thunder |
| `prank-slippowder` | trap | a dust cloud, the victim slips and lands on the floor |
| `prank-dancedust` | trap | blue butterflies, the victim dances for 8 s or until they walk |
| `prank-toadbox` | trap | a jewellery box lies on the floor, whoever comes close is a toad for 9 s and cannot cast meanwhile |

Powder traps are marked by a faint swarm of fireflies, so an attentive character can avoid them. The box is its own bait.

## How it works

- An item is used from the inventory of the game or from the page. If a rule refuses, the item is not used up.
- Thrown goods hit everybody in the radius, aimed goods the one closest to the middle of the view. Without a target an aimed prank is refused.
- A trap is armed after `traps.armS` seconds and disappears after `traps.lastMin` minutes, when its owner leaves or when its owner is caught. The owner never triggers it. A character who is spared walks through and the trap stays armed.
- A victim learns that it was a prank, not who did it. The server log names both.

Not hit, and not able to set a prank: unconscious or dead characters, characters in a duel, in a fight within the last `rules.fightPauseS` seconds, in a running lesson, in the hospital wing or near a quiet spot. Characters under noclip, on a beast or in animal form are not hit either. An attack or a new group (a duel starts) ends the effect on a victim at once.

In a running lesson pranks are off by default. A lesson is short, it teaches spells and holds examinations, and one dungbomb would cost the whole class. `rules.inClass` allows them.

The pauses for victims and the cap per pair are read from the database at the start, a restart does not reset them.

## Getting caught

- Red-handed is whoever set off a prank within the last `catching.redHandedS` seconds, also if it hit nobody.
- Catching works as in rw-curfew: teachers, prefects and the caretaker on duty, close, with the prankster in view, checked on the server. A miss costs a short pause.
- The menu entry appears for a catcher while somebody red-handed is within `catching.noticeM`. It does not tell who.
- One catch covers all open pranks of the character, costs points once and clears their armed traps.
- Points follow `points.steps` by the number of catches this school year, never more than `points.perDay` a day and never more than the house has.
- Whoever leaves the server while red-handed gets no reputation for that prank.

## Detention

The staff places a detention spot. There the character polishes `detention.cups` trophies by rubbing them clean with the mouse. The server checks the place and that each one took `detention.cupS` seconds. Finished trophies count when the character walks away and comes back. Until the last one shines, only pranks are blocked, nothing else.

Detention lapses after `detention.lapseHours`. While no spot is set, it is only a pause of `detention.withoutPlaceMin` minutes.

## Reputation

A prank that hit somebody and was not caught earns the `fame` of its item plus `reputation.perExtraVictim` for each further victim, up to `reputation.extraMax`. It counts for the school year, without rw-school for the last `reputation.days` days.

The page lists the most notorious pranksters by name, from the rank `fame.fromRank` on. Being named is the fame, and it gives teachers somebody to watch. Beginners stay unknown. The list shows ranks only, no points and no single pranks. `fame.showsNames: false` hides the names.

## Joke shop and staff page

The staff page places three kinds of spots where the staff stands: a counter that sells all goods, a detention spot, and a quiet spot without pranks. It also clears all traps nearby. The counter is where goods enter the game. Players can resell them at counters of rw-trade or trade them by hand.

## Settings (`data/rw-pranks.json`)

`goods` is an object by item id. Values you set replace single defaults, `null` removes an item, a new id adds one.

| Item | `price` | `fame` | `radiusM` | `throwM` | `victim.seconds` |
| --- | --- | --- | --- | --- | --- |
| `prank-dungbomb` | `6` | `1` | `4` | `3` | `8` |
| `prank-bats` | `8` | `1` | `4` | `1.5` | `5` |
| `prank-raincloud` | `10` | `1` | `6` | | `12` |
| `prank-slippowder` | `12` | `2` | `1.1` | | `4` |
| `prank-dancedust` | `14` | `2` | `1.1` | | `8` |
| `prank-toadbox` | `20` | `3` | `1.1` | | `9` |

Further fields of an item: `kind` (`thrown`, `aimed`, `trap`), `name`, `text`, `hit` (what the victim reads; the language files hold them for the default items), `effect { path, scale, seconds }`, `sound`, `fog { seconds, density, color, tint }`, `sign { path, scale }` and `bait { path, scale }` for traps, `victim { seconds, face, clips, upperBody, ability, activity, variant, animal, animalSize }`. `victim.seconds` is at most 15.

| Key | Default | Meaning |
| --- | --- | --- |
| `carried.weight` | `0.2` | weight of one item |
| `carried.maxStack` | `5` | items in one slot |
| `throwing.ability` | throwing gesture | gesture when a prank is set, empty for none |
| `traps.armS` | `4` | seconds until a trap is armed |
| `traps.lastMin` | `10` | minutes a trap stays armed |
| `traps.perCharacter` | `2` | traps of one character at a time |
| `traps.perArea`, `traps.areaM` | `3`, `15` | traps within this many metres |
| `traps.total` | `40` | traps on the server |
| `rules.pauseS` | `20` | seconds between two pranks of a character |
| `rules.victimPauseMin` | `10` | minutes a victim cannot be hit again, by anybody |
| `rules.samePairPerDay` | `2` | how often a prankster can hit the same character per real day |
| `rules.maxVictims` | `8` | victims of one prank |
| `rules.aimDegrees` | `45` | how far from the middle of the view an aimed prank finds its target |
| `rules.fightPauseS` | `20` | seconds after a hit in which a character is spared |
| `rules.inClass` | `false` | pranks in a running lesson |
| `rules.groups` | `["duelist"]` | groups that are spared |
| `rules.regions` | `["hospital"]` | words in a region id where there are no pranks |
| `rules.quietM` | `15` | radius of a quiet spot |
| `catching.redHandedS` | `90` | seconds a prankster can be caught |
| `catching.radiusM`, `heightM`, `viewDegrees` | `4`, `2`, `60` | reach and view for catching |
| `catching.missPauseS` | `8` | pause after a miss |
| `catching.noticeM` | `12` | distance at which the menu entry appears |
| `catchers.groups`, `jobs`, `onlyOnDuty` | `["teacher", "prefect"]`, `["caretaker"]`, `true` | who may catch |
| `points.steps` | `[3, 5, 10]` | house points for the first, second and every further catch, `[]` for none |
| `points.perDay` | `20` | points a character can cost per day |
| `reputation.ranks` | `[0, 5, 15, 30, 60, 100]` | points for the six ranks |
| `reputation.perExtraVictim`, `extraMax` | `1`, `2` | extra reputation for further victims |
| `reputation.perDay` | `15` | reputation a character can earn per day |
| `reputation.loss` | `2` | reputation a catch costs, never below zero |
| `reputation.days` | `90` | season without rw-school |
| `fame.rows`, `fromRank`, `showsNames` | `10`, `3`, `true` | the list of the notorious |
| `detention.cups`, `cupS` | `3`, `6` | trophies and least seconds for each |
| `detention.lapseHours` | `48` | hours until detention lapses |
| `detention.withoutPlaceMin` | `15` | pause while no detention spot is set |
| `detention.clip` | table cleaning | animation while polishing, empty for none |
| `spots.limit`, `reachM`, `hasMarkers` | `30`, `3`, `true` | spots on the server, their radius, markers on the map |
| `record.entries` | `30` | pranks shown in the own record |
| `record.keepHitsDays` | `30` | days it is kept who hit whom |
| `staff.permission` | `"world"` | permission for the staff page |
| `staff.clearM` | `30` | radius in which traps are cleared |

A value that is not usable is replaced by its default with a warning in the log. An item that is not usable is left out.

Names of the ranks: `page.ranks.r1` to `r6` in the language files.

## Tables

| Table | Content |
| --- | --- |
| `rw_pranks_prank` | every prank that went off, `outcome` `open`, `escaped`, `quiet` (nobody hit), `left` or `caught`; pranks of one catch share `catch_id` |
| `rw_pranks_hit` | who hit whom and when |
| `rw_pranks_detention` | every detention, `ending` `done` or `lapsed` |
| `rw_pranks_spot` | spots, `kind` `shop`, `detention` or `quiet` |

Reference of the house points: `rw-pranks:<catch id>`.

## Shared events

| Event | Payload |
| --- | --- |
| `rw:pranks:wentOff` | `{ prankId, characterId, good, victims }`, `victims` is a list of character ids. Server only, it names the prankster. |
| `rw:pranks:escaped` | `{ characterId, prankId, good, victims, reputation }`, `victims` is a number |
| `rw:pranks:caught` | `{ characterId, catcherId, role, house, points, count, hasDetention }` |
| `rw:pranks:detentionDone` | `{ characterId }` |

Chronicle entries, kind `prank`: `chronicle.firstPrank`, `chronicle.firstDetention`, each once per character.

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-pranks:open` | to the client | `{ locale, texts, view }` |
| `rw-pranks:view` | to the client | `{ view, text }` |
| `rw-pranks:refused` | to the client | `{ text }` |
| `rw-pranks:rights` | to the client | `{ canCatch }` |
| `rw-pranks:close` | both | `{}` |
| `rw-pranks:do` | to the server | `{ action, … }` |
| `rw-pranks:catch`, `rw-pranks:ready` | to the server | `{}` |

A view has `mode` `book`, `shop`, `detention` or `staff`. Actions: book `use { id }`; shop `buy { id }`; detention `polish`; staff `place { kind }`, `remove { id }`, `clear`.

In the client, for rw-menu: `rw-pranks:query` is answered with `rw-pranks:state { canCatch }`, which is also sent on every change. `rw-pranks:act { action: "catch" }` catches.

## Commands

`/pranks` opens the prank box, `/pranks catch` catches, `/pranks manage` opens the staff page. All of them are only the fallback: the prank box is in the radial menu under Belongings, catching under Actions, the staff page in the staff panel (F7), section "Manage".
