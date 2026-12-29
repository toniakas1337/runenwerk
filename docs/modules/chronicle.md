# rw-chronicle: the chronicle of a character

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Every character has a journal. Most of it writes itself: the module listens to the shared events of the other modules and decides which moments are worth a line. Players add a few short lines of their own, hide single entries, and may leaf through the journal of somebody who stands next to them. It opens in the radial menu under Personal. `/chronicle` is the silent fallback.

Provides `chronicle`. Requires `characters`, `db`, `notify`. Optional: `school` (chapters by school year, year among the milestones), `house` (crest), `jobs` (names of jobs and grades), `permissions` (removing entries).

## How it works

- The other modules do not know the chronicle. A missing module only means that its moments never come.
- An entry is stored without language: kind, text key, values, time, visibility. The text is put together when somebody reads it, in the language of the server.
- "First of something" is a mark, unique per character. The database refuses the second one, so nothing doubles after a restart.
- Moments of one character are written in the order they happened. What happens before the tables are ready waits.
- The chapter of an entry is the school year of the calendar when it is written. Without rw-school everything is one chapter.
- The numbers for spells and duels are counted in a table of their own, so clearing old entries does not change them.
- The chronicle starts when the module is first installed. It does not know what happened before.

## Reading and hiding

- Readers see public entries only. Entries from the server are public, own lines are private unless the player switches that when writing.
- Another chronicle opens only within `reading.radiusM`, in the same area and the same virtual world. The server checks again for every chapter and every removal. The owner gets a notice.
- Staff with the permission `warn` can remove entries, in their own chronicle or in one they are reading. A removed entry stays in the table with the visibility `removed`, so that its mark is not written again. Nobody sees it any more, the owner gets a notice, the log names both characters and the staff account.

## Settings (`data/rw-chronicle.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `notes.perDay` | `3` | own lines per character and calendar day, `0` switches them off |
| `notes.maxLength` | `240` | characters of a line, at most 500 |
| `notes.isPublic` | `false` | how the switch "Others may read it" stands when the book opens |
| `reading.radiusM` | `4` | metres within which another chronicle can be read |
| `reading.tellsOwner` | `true` | whether the owner gets a notice |
| `reading.tellPauseMin` | `10` | minutes before the same reader is announced again |
| `reading.maxEntries` | `400` | newest entries sent per chapter, also the most `list` returns |
| `routine.perDay` | `3` | a routine entry is only written while the character has fewer than this many entries of its kind on that day |
| `routine.keepDays` | `60` | days until routine entries may be cleared |
| `routine.keepNewest` | `10` | newest routine entries of a kind that always stay |
| `routine.sweepHours` | `24` | hours between two sweeps, one runs at the start |

An unusable value is reported in the log and replaced by its default.

## Tables

`rw_chronicle_entry`, indexed by character and time:

| Column | Content |
| --- | --- |
| `id`, `character_id` | |
| `module` | module whose language file holds the text |
| `kind` | decides the seal on the page, see the list of events |
| `text_key` | full key in that language file |
| `data` | JSON object with the values |
| `happened_at` | server time |
| `school_year` | number of the school year, `0` before the first one, `NULL` without rw-school |
| `year` | year of the character at that moment, `8` after graduation |
| `visibility` | `public`, `private` or `removed` |
| `is_routine` | `1` for entries the sweep may clear |
| `mark` | `<module>:<mark>`, unique per character, or `NULL` |

`rw_chronicle_tally`: `character_id`, `name` (`spells`, `duels`, `duelsWon`), `amount`.

## Service `chronicle`

```js
const Chronicle = Core.service("chronicle");

await Chronicle.add(characterId, {
  module: "rw-pets",
  kind: "pet",
  key: "chronicle.firstPet",
  values: { pet: "Mimi" },
  mark: "firstPet",
});
```

| Field | Default | Meaning |
| --- | --- | --- |
| `module` | `rw-chronicle` | whose `locales/*.json` holds the key |
| `kind` | | short word, letters, digits and `-`, at most 24 characters. An unknown kind gets a plain seal. |
| `key` | | key in the language file |
| `values` | `{}` | at most 16 texts, numbers or booleans, texts up to 500 characters |
| `at` | now | milliseconds |
| `mark` | none | the entry exists only once per character and mark |
| `routine` | `false` | limited per day and cleared after a while |
| `visibility` | `public` | `public` or `private` |

`add` answers with the id, or with `null` if the mark exists or the day has enough routine entries. `list(characterId, { withPrivate, limit })` returns `{ id, module, kind, key, values, at, schoolYear, year, visibility }`, newest first. `milestones(characterId)` returns `{ year, hasGraduated, spells, duels, duelsWon, days }`.

Some value names are translated before they reach the text: `house` and `previous` (house ids), `topic` and `subject` (ids of rw-school), `job` with `grade` (names of the job). `count` picks the plural form, the key then needs `one` and `other`. Everything else goes in as it is. Names of characters are stored as they were at that moment, with the id next to them (`opponent`, `opponentId`).

## Shared event

`rw:chronicle:added` `{ characterId, id, module, kind, key, values, at, visibility, schoolYear, year }` after every new entry. For a private entry `values` is empty.

## Moments

| Event | Entry | Kind |
| --- | --- | --- |
| `rw:character:ready` | first day, once | `arrival` |
| `rw:arrival:wand` | the wand, once | `wand` |
| `rw:house:changed` | sorted, once per house; moved to another house | `house` |
| `rw:arrival:sorted` | turns "sorted" into "as I wished" or "not as I wished" | `house` |
| `rw:groups:changed` | prefect badge received, handed back | `prefect` |
| `rw:jobs:changed` | hired, promoted, one step back, left | `job` |
| `rw:jobs:paid` | first wages, once | `pay` |
| `rw:school:learned` | first spell, every further spell, recipe, piece of knowledge, flying, once per topic | `learned` |
| `rw:school:promoted` | promoted, year repeated, graduated | `school` |
| `rw:duel:ended` | first duel; first win; further wins as routine. Losses and draws after the first duel are only counted. | `duel` |
| `rw:combat:downed` | first time unconscious; first win in a fight for the attacker | `combat` |
| `rw:combat:revived` | first time in the hospital wing; first time helped up; with `helper` first time helped somebody | `help` |
| `rw:housepoints:awarded` | first house points; further ones won or lost as routine | `points` |
| `rw:post:read` | first letter read, once | `post` |
| `rw:post:howler` | first howler received, once | `post` |
| `rw:alchemy:brewed` | first potion brewed, once | `potion` |

Not listened to: `rw:school:yearEnd` (the promotion says the same) and `rw:money:account` (routine).

`rw:housepoints:awarded` comes from the service `housepoints` of rw-housepoints. Points that go to a house without naming a character (`/housepoints`, rw-panel, the weekly task of rw-housetasks) do not reach the chronicle.

Other modules add their own entries through `chronicle.add`: rw-curfew with the kind `curfew`, rw-club with `duel`, rw-travel with `travel` (first floo journey), rw-pranks with `prank` (first prank, first detention), rw-pets with `pet` (first animal), rw-library with `library` (first forbidden book, private), rw-housing with `home` (first lodging), rw-societies with `society` (private), rw-rumors with `rumor` (private), rw-housetasks with `house` (first task, then each week as routine), rw-paper with `paper` (first printed article, private under a pen name) and rw-homework with `homework` (first piece of homework). All of these kinds except `homework` have a seal of their own in `page/binding.js`; `homework` gets the plain one.

## Net events

To the client: `rw-chronicle:open` `{ locale, texts, view }`, `rw-chronicle:view` `{ action, text, view }`, `rw-chronicle:refusal` `{ text }`, `rw-chronicle:close`.

From the client: `rw-chronicle:close` and `rw-chronicle:do` with

| `action` | Fields | |
| --- | --- | --- |
| `own` | | back to the own chronicle |
| `read` | `characterId` | open the chronicle of somebody nearby |
| `turn` | `schoolYear` | another chapter |
| `note` | `text`, `isPublic` | write a line |
| `show` | `id`, `isPublic` | hide or show an own entry |
| `remove` | `id` | staff only |

At most 20 orders in ten seconds per account, one at a time.

## Page

An open book: person, milestones, chapters and the people nearby on the left, the entries on a thread on the right. Arrow keys turn the pages, Escape closes. `page/index.html#own`, `#reader`, `#staff`, `#empty` and `#noschool` show the variants outside the game.
