# rw-housetasks: the weekly task of the houses

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Every week the four houses get one shared task. It is made of things characters do anyway, such as brewing, duelling or writing letters. What a house achieves brings points for the house cup.

Provides no service. Requires `characters`, `db`, `notify`, `house`. Optional: `groups` and `school` (who is left out), `permissions` (without it nobody can redraw), `chronicle` (entries).

## The week

- All houses have the same task, so they can be compared and everybody talks about the same thing.
- The week turns on Sunday at 20:00 in Europe/Berlin. A task ends at the first turn that is at least `week.minDays` away, so a task that starts on a Friday runs until the Sunday of the next week.
- A turn that fell into a downtime is made up for once, right after the start. The first tick comes 45 seconds after the start, so that all modules are loaded.
- Deeds, draws and turns run one after another. A deed in the moment of the turn belongs to the new week.
- If the server stops halfway through a turn, the next start finishes it.

## Which task is drawn

A task can be drawn when its module is running and the thing it counts has happened within `draw.seenDays`. A task whose fireplace, cauldron or event does not exist is therefore never drawn. Tasks of the last `draw.pauseWeeks` weeks pause, and the same deed never comes twice in a row.

If nothing is left, for example in the first week, duels or letters are drawn, because they need no setup. Only when nothing else is possible does a task repeat. If no module with something to count is running, there is no task, and the page says so.

## Tasks

`goal` is counted per active member, `perDay` is the most one character can add in a day.

| Id | Deed | Event | `goal` | `perDay` | Counts |
| --- | --- | --- | --- | --- | --- |
| `lessons` | `lesson` | `rw:school:attended` | 1 | 2 | each lesson once |
| `topics` | `topic` | `rw:school:learned` | 1 | 2 | each topic once, not if given by staff |
| `brewing` | `potion` | `rw:alchemy:brewed` | 4 | 3 | each brew |
| `gathering` | `ingredient` | `rw:alchemy:gathered` | 10 | 6 | the amount gathered |
| `duels` | `duel` | `rw:duel:ended` | 2 | 2 | both sides, each opponent once a week, no broken off duel and no forfeit in the first seconds |
| `evening` | `evening` | `rw:club:evening` | 0.25 | 1 | each tournament once |
| `letters` | `letter` | `rw:post:read` | 2 | 2 | for the sender once the letter is opened, each recipient once a week, not to oneself |
| `reading` | `book` | `rw:library:finished` | 1 | 1 | open books, finished for the first time |
| `homework` | `homework` | `rw:homework:done` | 2 | 2 | each piece of homework once, when it is handed in |
| `meals` | `meal` | `rw:needs:changed` with the reason `meal:<id>` | 4 | 2 | each meal once a day |
| `pets` | `pet` | `rw:pets:fed` | 2 | 1 | each pet once a day |
| `journeys` | `journey` | `rw:travel:arrived` | 2 | 2 | each destination once a day |

`rw:school:attended` comes at the end of a lesson for each participant who was present, `rw:club:evening` when a tournament has finished, for everybody who was signed up. The tasks `lessons` and `evening` can only be drawn once their event has been heard for the first time, until then the staff section shows them as not available.

## Fairness

- The goal of a house is `goal` times its active members, rounded up, at least 2. Active is who was seen within `members.activeDays`. At least `members.least` members are assumed. Until the module has watched for that long, the member count of the house applies if it is higher.
- The goal is fixed when the task is drawn.
- One character adds at most `perDay` a day and `share.perWeek` times `goal` a week, rounded up. A single player can therefore not carry a house.
- The best house is the one furthest relative to its goal, also above it. It needs at least `rewards.bestFrom` of the goal. Several houses at the same level all count as best.
- Characters in `members.exemptGroups` do not count, nor do graduates. Teachers would otherwise decide about the lessons their own house needs.
- A contribution stays with the house the character had at that moment.

## Points

Settled once, when the week turns: `rewards.goal` for every house that reached its goal, `rewards.best` on top for the best. They are booked with `house.award` and the reference `rw-housetasks:<week>:<house>`, which the house service books only once. A booking that fails is tried again every hour and after a restart.

For comparison: a tournament win brings 20 points, being caught at curfew costs 5 to 15.

## What players see

- The own house with exact numbers, everyone who helped, and the own share of today and of the week.
- The other houses only as a constellation that fills up, without numbers. That keeps the race exciting without turning it into arithmetic. After the week everybody sees all numbers in the review.
- A notice whenever something counts, and to the house when the goal is reached. Chat lines at the end of a week. Whoever was away is told the result and the new task on return.
- Chronicle: one lasting entry for the first task helped with, and a routine entry for each week in which the own house reached its goal and the character helped.

## Staff

Holders of the permission see a third section: all houses with numbers, all tasks with the reason why one cannot be drawn, and the last redraws. A redraw needs a reason of 5 to 200 characters. It ends the running task without points, starts the new one at once and is kept with name and reason in the table and in the server log. Tasks the lot leaves out because they have not happened for long can still be chosen.

## Settings (`data/rw-housetasks.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `week.day`, `week.time`, `week.timeZone` | `"sunday"`, `"20:00"`, `"Europe/Berlin"` | when the week turns |
| `week.minDays` | `3` | shortest run of a task, 0 to 6 |
| `draw.pauseWeeks` | `3` | how many past tasks pause |
| `draw.seenDays` | `28` | how recently the deed must have happened |
| `share.perWeek` | `2` | most of a character per week, as a multiple of `goal` |
| `members.least` | `3` | smallest number of members a goal is based on |
| `members.activeDays` | `14` | who counts as active |
| `members.exemptGroups` | `["teacher"]` | groups that do not count |
| `members.graduates` | `false` | whether graduates count |
| `duel.forfeitS` | `20` | a forfeit before this does not count |
| `rewards.goal`, `rewards.best` | `30`, `20` | house points |
| `rewards.bestFrom` | `0.5` | share of the goal the best house needs |
| `announce` | `true` | chat lines at the end of a week |
| `notices` | `true` | notice when something counts |
| `permission` | `"school"` | permission for the staff section, `""` for nobody |
| `record.weeks` | `12` | weeks in the review |
| `tasks.<id>` | see above | a task, `false` removes a default one |

A task has `counts` (the deed), `goal`, `perDay` and optionally `name` (up to 60 characters), `text` (up to 200) and `only`. Without `name` and `text` the language file applies, so own tasks need both. `only` narrows the deed: `subject` and `kind` for `lesson`, `subject`, `kind` and `via` for `topic`, `recipe` and `quality` for `potion`, `ingredient` for `ingredient`, `book` for `book`, `kind` for `pet` and `journey`.

```json
{
  "tasks": {
    "journeys": false,
    "frost": {
      "counts": "ingredient",
      "goal": 6,
      "perDay": 4,
      "name": "Bevor der Frost kommt",
      "text": "Holt herein, was draußen noch wächst."
    }
  }
}
```

A running week keeps the task as it was when it was drawn. Changed settings apply from the next one.

## Tables

| Table | Content |
| --- | --- |
| `rw_housetasks_week` | a week with its task, status `draft`, `running`, `closed` or `redrawn`, times in milliseconds, and who redrew it why |
| `rw_housetasks_house` | goal, result and points of a house in a week |
| `rw_housetasks_deed` | every contribution, `mark` keeps the same deed from counting twice |
| `rw_housetasks_member` | last house, last seen, left out or not, last week told |
| `rw_housetasks_heard` | when each deed last happened |

## Events and commands

Listens to the events of the table above and to `rw:character:ready`, `rw:character:gone`, `rw:session:gone`, `rw:house:changed` and `rw:groups:changed`. Fires no shared event.

The book opens from the radial menu under School. `/housetask` is the silent fallback.

Page: `page/index.html`, view z-index 157. In a browser it shows sample data, the variant follows the hash: `week`, `lion`, `badger`, `eagle`, `start`, `guest`, `teacher`, `long`, `none`, `past`, `pastNone`, `staff`, `staffNew`.
