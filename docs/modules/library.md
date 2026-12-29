# rw-library: the library and the Forbidden Section

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself. This repository contains one sample book; the textbooks of our server are not included.

Staff set bookshelves in the world and put books on them. Ordinary shelves hold short books anybody can read. Forbidden shelves are chained by day. During curfew a character can read there, one sitting a night, and has to keep the book from slamming shut. Whoever finishes such a book has learned what it teaches.

A shelf is used with F. The own reading list opens from the radial menu under School or with `/library list`, the staff page from the staff panel (F7), section "Manage", or with `/library manage`. The chat commands are the silent fallback. `/library` alone opens the shelf in front of the character, or the list if there is none.

Next to the short books there are long ones with chapters: textbooks for each subject and class, history, reference works and stories. They are JSON files in `resources/rw-library/books/`, their format is in [library-books.md](library-books.md).

Provides `library`. Requires `characters`, `db`, `notify`, `spells`, `world`. Optional: `permissions` (staff page), `curfew` (night and catchers), `groups` and `jobs` (catchers without the service of rw-curfew), `school` (what was learned in class counts), `downed`, `chronicle`.

## Reading a forbidden book

- A book can only be read at a shelf it stands on, during curfew, by one character at a time.
- Every sitting has quiet stretches in which the text writes itself onto the page, and in between the book tries something. It wants to slam shut (hold the space bar or the mouse button until the ring is closed), it whispers (repeat the runes that lit up in the same order), or it snaps (press when the ring touches the rune). The server draws the order and the values, checks the time that really passed, and decides.
- One mistake is forgiven, the second ends the sitting. No progress is lost, but the night is used up.
- Closing the window or walking away ends the sitting as well. It counts as no progress, uses up the night and leaves the book open, but makes no noise.
- A book of a higher step only opens once the character has finished one of the step below, or knows its spell from school.
- The night is checked when a sitting starts. A sitting that runs past the end of the curfew may be finished.

A failed sitting makes noise. Characters within `noise.radiusM` read that something slammed shut close by. Whoever may catch during curfew reads that something is stirring in the library. Neither names anybody. The module punishes nobody, that stays with rw-curfew and the players.

## What the books teach

The step says how dangerous a book is. The spell names are those of the catalogue of `hmp-spells`, the damage is the engine's own price for a hit on a player.

| Book | Step | Teaches | Nights | Hit on a player | On by default |
| --- | --- | --- | --- | --- | --- |
| `register` | 1 disreputable | knowledge only | 2 | | yes |
| `cutting` | 1 disreputable | Diffindo (`Diffindo`) | 2 | 45 | yes |
| `blasting` | 2 dangerous | Confringo (`Confringo`) | 3 | 25 | yes |
| `shattering` | 2 dangerous | Bombarda (`Bombarda`, lock `Spell_Expulso`) | 3 | 35 | yes |
| `cursedfire` | 3 dark | Fiendfyre (`FiendFyre`) | 4 | 25 | yes |
| `puppets` | 4 unforgivable | Imperio (`Imperius`) | 6 | effect only | with the switch |
| `torment` | 4 unforgivable | Crucio (`Crucio`) | 6 | 4 a second for 20 seconds | with the switch |
| `lastlight` | 4 unforgivable | Avada Kedavra (`AvadaKedavra`) | 6 | lethal | with the switch |
| `silence` | 1 | Silencio (`Silencio`) | 2 | not documented | no |
| `confusion` | 2 | Confundo (`Confundo`) | 3 | not documented | no |
| `ropes` | 2 | Incarcerous (`Incarcerous`) | 3 | not documented | no |
| `forgetting` | 3 | Obliviate (`Obliviate`) | 4 | not documented | no |

- Diffindo, Confringo and Bombarda are also taught by rw-school, in years 4, 5 and 6. The books are the forbidden short cut to them. To close it, set `isEnabled` to `false` for these books.
- Fiendfyre is in the engine's list of spells with a lock for players. The host refuses it as the base of a self-made spell with the words "not a player spell", so whether a player can really cast it has to be tried in the game.
- The four books that are off name spells that exist in the catalogue, but not in the engine's list for players. Try the spell in the game before turning its book on.
- A learned spell stays with the character. It still has to be put into a slot in the spell menu. If a grant is lost, the next login makes up for it.

### The switch for the Unforgivable Curses

`"unforgivables": true` puts the three books of step 4 into the catalogue. The default is `false`: the books cannot be put on a shelf, are not shown and teach nothing. Turning the switch off again also takes the curse, at the next login, from everybody who learned it here.

What a curse does to another player under the rules in force:

| Place | Result |
| --- | --- |
| Inside the castle | Nothing. The rule `castle-peace` of rw-combat drops the hit. |
| Inside the castle, both in the same lesson | The hit counts, but never takes the victim below 1 health. |
| In a duel between the two | The hit counts and the duel ends with a kneel. The engine lets even the Killing Curse end in a kneel there, so it wins a duel with one hit. |
| Outside the castle | The hit counts. Avada Kedavra knocks the victim out at once: unconscious for five minutes, others can help, otherwise the character wakes up in the hospital wing and is weak for a while. Nobody dies. Crucio takes up to 80 health in 20 seconds. Imperio does no damage, only its effect. |

The game only casts the three curses at a target it is locked onto. The engine rule `curses: "off"` would keep all three from players on the whole server, whatever a character has learned.

## Learning from a teacher

The module works with the Forbidden Section alone. The way through a teacher belongs into rw-school, as an elective subject `dark_arts` with the mark `secret`. The staff appoint its teacher on the page they already use for every other subject, no new permission is needed. A secret subject stays off the study desk and off the overview of the students, and a lesson in it shows only the name of the subject, which is therefore something harmless.

The library already asks `school.knows(characterId, topic)` for every book with a `topic`. rw-school has the topic `fiendfyre` in this subject, so whoever learned it in class sees the book as known, and it opens the next step. The Unforgivable Curses are deliberately no topic of the school.

## Ordinary shelves

`dittany` and `horklump` hint at where an ingredient grows, `houses` and `staircases` are about the castle, `duelling` and `owls` about manners and the post. They can be read at any time of day. A book counts as read after `reading.plainSeconds`.

All texts of all books were written for this module. Nothing is quoted or retold from the novels, the films or the game. They use names of the world such as houses, plants and spells. The texts are in `locales/<code>.json` under `books.<id>` with `title`, `about`, `page1`, `page2` and so on. The hints about ingredients describe the kind of place, not a spot, because the staff decide where ingredients grow.

## Long books

- **At a shelf.** On the staff page an open shelf has four more switches, one for each kind: textbooks, history, reference works, stories. A kind puts all its books on the shelf, also those added later. Such a shelf opens the reader, with one bookmark for each kind. A shelf without a kind looks as before.
- **On the go.** `/library list` opens the own books. A character carries the textbooks of their own class, teachers carry all of their subjects. Other books that were started are listed there, but can only be read at a shelf.
- A chapter counts as read after its number of words divided by `longBooks.wordsPerMinute`, but not before `longBooks.leastSeconds`. The server measures it. Time already spent on a chapter counts until the character leaves the game.
- The bookmark remembers chapter and leaf of every book.
- A broken file is named in the server log with its first mistake and stays out. A book without `en` is shown in German.

## Traces

- A book that slammed shut or was abandoned lies open at the shelf for `shelves.lyingMinutes`. Everybody who uses the shelf sees its title, and also that a book is being read right now. There is never a name. This list lives in memory and is empty after a restart.
- Staff with the permission `traces` see on the staff page who read which forbidden book, when and how far, and can make a character forget it. That takes the spell away, at the next login if the character is offline, unless the school taught it as well.
- The first finished forbidden book becomes a private entry in the character's chronicle.
- Nothing marks a character in public.

## Settings (`data/rw-library.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `unforgivables` | `false` | the three curses of step 4 |
| `permissions.shelves` | `"world"` | permission to set shelves and books |
| `permissions.traces` | `"school"` | permission to see the readers and take knowledge |
| `night.clock` | `"real"` | without the service `curfew`: `real` for the clock of the server, `world` for the game |
| `night.start`, `night.end` | `"22:00"`, `"06:00"` | without the service `curfew`; may run past midnight, the same time twice means never |
| `shelves.limit` | `40` | most shelves in the world |
| `shelves.reachM` | `2.5` | metres in which F works; reading allows 1.6 times that |
| `shelves.maxBooks` | `16` | most books on a shelf, 16 is the most the page can show |
| `shelves.mapMarker` | `false` | marker on the map |
| `shelves.lyingMinutes` | `30` | how long a book stays open |
| `reading.perNight` | `1` | forbidden sittings per character and night |
| `reading.restHours` | `12` | real hours before the same book can be read again, keeps short game nights from counting twice |
| `reading.stepByStep` | `true` | a step needs one finished book of the step below |
| `reading.plainSeconds` | `20` | least time for an ordinary book |
| `trial.maxMisses` | `1` | mistakes that are forgiven |
| `trial.holdSeconds` | `2.5` | how long a resisting book has to be held |
| `trial.whisperSeconds` | `8` | time to repeat the runes |
| `trial.graceMs` | `1200` | extra time for a slow connection |
| `steps.<1-4>.sittings` | `2`, `3`, `4`, `6` | nights a book of this step takes |
| `steps.<1-4>.seconds` | `60`, `80`, `100`, `120` | quiet reading time of one sitting, the trials come on top |
| `steps.<1-4>.beats` | `3`, `4`, `5`, `6` | trials per sitting |
| `steps.<1-4>.runes` | `3`, `4`, `4`, `5` | runes the book whispers |
| `steps.<1-4>.snapMs` | `700`, `600`, `520`, `440` | width of the right moment when it snaps |
| `noise.radiusM`, `noise.heightM` | `15`, `4` | who hears a book slam shut |
| `noise.tellsCatchers` | `true` | the hint for catchers |
| `noise.pauseSeconds` | `60` | least time between two hints from the same shelf |
| `noise.groups`, `noise.jobs` | `["teacher", "prefect"]`, `["caretaker"]` | catchers without the service `curfew`, jobs only on duty |
| `longBooks.schoolBooks` | `"own"` | textbooks a student carries: `own` class, `upTo` the own class, or `off` |
| `longBooks.wordsPerMinute` | `350` | reading speed for the least time on a chapter |
| `longBooks.leastSeconds` | `30` | least time on any chapter |
| `traces.entries` | `80` | newest entries in the list for staff |
| `books.<id>` | see above | see below |

A book is an entry in `books`. Entries are merged with the defaults by id, so a file only needs what changes:

```json
{
  "books": {
    "shattering": { "isEnabled": false },
    "silence": { "isEnabled": true },
    "marsh_letters": {
      "kind": "forbidden",
      "step": 2,
      "spell": "",
      "sittings": 5,
      "name": "Briefe aus dem Moor",
      "about": "Die Tinte ist nie ganz getrocknet.",
      "pages": ["Erste Seite.", "Zweite Seite."]
    }
  }
}
```

`kind` is `open` or `forbidden`, `step` 1 to 4, `spell` a name of the catalogue or empty for knowledge, `topic` the topic id of the school that teaches the same. `sittings` overrides the number of its step. `name`, `about` and `pages` win over the language file. Step 4 is always behind the switch. An unusable value is reported in the log and replaced by its default, an unusable book stays out.

## Tables

- `rw_library_shelf`: title, kind, books as a list of ids, place.
- `rw_library_reading`: one row per character and book with `status` (`reading`, `done`, `taken`), finished sittings, last sitting and day of finishing.
- `rw_library_chapter`: chapters a character has read.
- `rw_library_mark`: the bookmark for each character and book.

## Service `library`

| Part | Result |
| --- | --- |
| `books(filter?)` | list of books, filter `{ kind, subject, year, hasQuestions }` |
| `book(id)` | `{ id, kind, subject, year, title, author, about, chapters: [{ title, questions }] }` or `null`, also for books that are not on the open shelf, `questions` is a number |
| `isRead(characterId, book, chapter)` | Promise boolean, `chapter` counts from 0 |
| `questions(book, chapter)` | `[{ ask, answers }]` without the right answers |
| `check(book, chapter, picks)` | `[boolean]`, one for each question |
| `open(player, book, chapter)` | Promise boolean, opens the reader on this one book |

## Shared events

| Event | Payload |
| --- | --- |
| `rw:library:sitting` | `{ characterId, book, step, outcome }`, `outcome` is `passed`, `failed` or `left` |
| `rw:library:finished` | `{ characterId, book, kind, step, spell }`, also for ordinary books and for long books once all chapters are read (`kind` is `open`) |
| `rw:library:chapter` | `{ characterId, book, chapter, kind, subject, year }`, once per character and chapter |
| `rw:library:closed` | `{ characterId, source, book, chapter }`, `source` is `shelf`, `own` or `task` (opened by the service) |
| `rw:library:noise` | `{ shelfId, area, heardBy }`, deliberately without the character |
