# rw-rumors: the rumour mill

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Anonymous notes, notice boards and gossip in the corridors. Everything happens at a place: a note lies where it was left, a notice hangs on a board, a rumour is whispered where somebody told it.

Provides `rumors: ["suspension"]`. `suspension(account)` returns a Promise for the writing ban of an account, `{ reason, until }` with `until` in milliseconds, or `null`. Modules in which players write ask for it. Requires `characters`, `db`, `notify`, `world`. Optional: `permissions` (without it there is no staff page and nobody can set up boards), `groups` and `jobs` (who may tear down notices), `downed`, `school` and `admin` (who cannot listen right now), `chronicle` (two private entries).

Anonymous means anonymous to players. The page never receives the author of an unsigned text, only whether it is one's own. The staff sees the author of every text, and the page says so where players write.

## Notes

- A note is written in the book and lies in the writer's pocket first. Three handwritings are offered, so the hand gives nobody away.
- It can be left at the feet of the character, pushed under a door, slipped to somebody or torn up. Whoever holds a note can do all of that, not only its author.
- A lying note is a spot with a prompt. Only one person can pocket it. It is gone after `notes.lieDays`, a carried one after `notes.keepDays`.
- "Under the door" puts the spot `doorM` ahead of the character. The game has no doors we could ask for, so nothing checks whether there is one.
- Near a notice board no notes can be left.
- A slipped note arrives after a random delay. With `slip.noticePercent` the receiver notices at once who did it, and the writer is told.

There is no paper on the floor by default, only the prompt: no mesh for a sheet has been confirmed yet. Set `notes.model` to an asset path to change that.

## Notice boards

- The staff sets a board up where they stand. It can stand on its own (mesh `boards.model`, placed one metre ahead, turned in steps of 45 degrees) or be only a spot in front of something that is already on the wall.
- Notices have a heading and a text and may be signed with the name of the character. They hang for `boards.days`.
- Authors take their own notices down. Teachers, prefects and a caretaker on duty (`boards.wardens`) can tear down any notice. It goes into their pocket, and a scrap of paper stays on the board for `boards.scrapHours`.

## Gossip

- A rumour is started at a place and hangs there for `talk.placeHours`. A character who stays within `talk.reachM` for `talk.seconds` picks it up: a notice shows it, and it is kept in the book. Nobody hears it while walking past, unconscious, invisible or in a running lesson.
- Whoever knows a rumour can pass it on at another place, at least `talk.apartM` from where it is already whispered, `talk.tellsPerRumor` times.
- Every telling costs words (`talk.lossPerTelling`), and so does the age of the rumour (`talk.lossByAge`). Lost words show as "…". The same words are missing for everybody who hears the same version.
- After `talk.lifeDays` it is forgotten everywhere. A character who forgets a rumour does not pick it up again.
- The author sees roughly how far it has spread, nobody sees where it came from.

## Moderation

- Texts are cleaned of control characters, limited in length and checked for web addresses and blocked words. The words come from the shared filter of rw-core (`Core.isBlocked`) and from `blockedWords`.
- Limits per day and per hour count for the account, so a second character does not get round them.
- Readers can report every text. The reporter no longer sees it. After `reports.hideAt` reports from different accounts nobody sees it until the staff decides. The staff online is told about each report, whoever joins later hears how many texts are reported.
- The staff page (`/rumors manage`) shows open reports, all texts with a search, and for each text the author with account, the place and everything that happened to it.
- Removing takes a reason. It can include a writing ban for the account and everything else that account has in the game. The author is told the reason, at the next visit if they are not in the game. Keeping a reported text and lifting a ban take a reason, too. Every step is in the log table and on the console.
- Staff members cannot decide about texts of their own account, and they do not see who reported those.
- A banned account can still read and listen.
- Texts that are over are deleted after `keepDays`, together with their log.

## Settings (`data/rw-rumors.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permissions.texts` | `"letters"` | permission for reports, texts and bans |
| `permissions.boards` | `"world"` | permission for boards |
| `length.note`, `length.notice`, `length.title`, `length.rumor`, `length.reason` | `280`, `400`, `40`, `140`, `160` | most characters |
| `notes.perDay` | `6` | notes written per account in 24 hours |
| `notes.carried` | `8` | notes in the pocket |
| `notes.lying` | `3` | notes one account can have lying about |
| `notes.lieDays`, `notes.keepDays` | `3`, `14` | how long a note lies, how long it is carried |
| `notes.reachM`, `notes.doorReachM` | `1.5`, `1` | distance for the prompt |
| `notes.doorM` | `1.6` | how far ahead a note goes under the door |
| `notes.perPlace`, `notes.placeM` | `4`, `4` | most notes within so many metres |
| `notes.boardGapM` | `3` | no notes this close to a board |
| `notes.worldMax` | `80` | most notes lying about at once |
| `notes.model` | `""` | mesh of a lying note, empty for none |
| `slip.perDay`, `slip.perPersonDay` | `5`, `2` | notes slipped in 24 hours, and to the same character |
| `slip.reachM` | `2.5` | distance |
| `slip.delayFromSeconds`, `slip.delayToSeconds` | `20`, `90` | until the receiver finds it |
| `slip.noticePercent` | `15` | chance of being noticed |
| `boards.limit`, `boards.sheets` | `12`, `16` | most boards, most notices on one |
| `boards.reachM` | `3` | distance for the prompt |
| `boards.perCharacter`, `boards.perDay` | `2`, `3` | own notices per board, pinned in 24 hours |
| `boards.days`, `boards.scrapHours` | `7`, `12` | how long notices and scraps hang |
| `boards.mapMarker` | `false` | marker on the map |
| `boards.model` | bulletin board of the game | mesh, empty for none |
| `boards.wardens.groups` | `["teacher", "prefect"]` | groups that may tear down |
| `boards.wardens.jobs`, `boards.wardens.onlyOnDuty` | `["caretaker"]`, `true` | jobs that may, and whether only on duty |
| `talk.startsPerDay`, `talk.alive` | `2`, `2` | rumours started in 24 hours, going round at once |
| `talk.tellsPerDay`, `talk.tellsPerRumor` | `6`, `2` | passed on in 24 hours, and per rumour |
| `talk.lifeDays`, `talk.placeHours` | `3`, `6` | life of a rumour, and of one telling |
| `talk.reachM`, `talk.heightM` | `7`, `2.5` | how far it is heard, sideways and up or down |
| `talk.seconds` | `15` | how long one has to stay |
| `talk.apartM` | `25` | distance between two tellings |
| `talk.pauseMinutes`, `talk.heardPerDay` | `3`, `15` | pause between two rumours heard, most in 24 hours |
| `talk.lossPerTelling`, `talk.lossByAge`, `talk.lossMax` | `8`, `25`, `50` | lost words in percent |
| `talk.famousAt` | `15` | listeners for "half the school", `0` for never |
| `reports.perHour`, `reports.hideAt` | `5`, `3` | reports per account, reports that hide a text (`0` for never) |
| `suspensionDays` | `[1, 7, 30]` | writing bans to choose from, at most four |
| `blockedWords` | `[]` | words refused in addition to the filter of rw-core, same form (`*` at the start or end lets the word go on) |
| `blockLinks` | `true` | refuse web addresses |
| `keepDays` | `90` | days until old texts and logs are deleted |
| `chronicle` | `true` | private entries for the first rumour and the first famous one |

Days are real days, not days in the game.

## Commands

`/rumors` opens the book, `/rumors board` the board next to the character, `/rumors manage` the page of the staff. They are only the fallback: the book is in the radial menu under Belongings, the staff page opens from the staff panel (F7), section "Manage". Notice boards can also be set under "Places".

## Spots

`rumornote:<id>` and `noticeboard:<id>`. Notes have priority -10, so that they never cover the prompt of a door or a counter.

## Shared events

| Event | Data |
| --- | --- |
| `rw:rumors:started` | `{ id }` |
| `rw:rumors:famous` | `{ id, listeners }` |
| `rw:rumors:pinned` | `{ id, boardId }` |
| `rw:rumors:confiscated` | `{ id, boardId, characterId }`, the character is the one who tore it down |
| `rw:rumors:reported` | `{ id, kind }`, `kind` is `note`, `notice` or `rumor` |
| `rw:rumors:removed` | `{ id, kind }` |

None of them carries the author, so that no other module gives it away. Listens to `rw:character:ready`, `rw:character:gone` and `rw:session:gone`.

## Net events

| Event | Direction | Data |
| --- | --- | --- |
| `rw-rumors:open`, `rw-rumors:state`, `rw-rumors:settled`, `rw-rumors:close` | to the client | page |
| `rw-rumors:do` | to the server | `{ action, … }` |
| `rw-rumors:close` | to the server | |

## Tables

| Table | Holds |
| --- | --- |
| `rw_rumors_text` | every note, notice and rumour with author, state and place |
| `rw_rumors_echo` | where a rumour is whispered and how much of it is lost there |
| `rw_rumors_heard` | who knows which rumour |
| `rw_rumors_board` | the boards |
| `rw_rumors_report` | reports, one per account and text |
| `rw_rumors_log` | everything that was done with a text, by whom, with the reason |
| `rw_rumors_suspension` | writing bans |
| `rw_rumors_message` | messages of the staff for authors who are not in the game |
