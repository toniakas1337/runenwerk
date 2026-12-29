# rw-homework: homework from the books of the library

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself. Homework needs books with questions. The sample book has some but is no textbook, so you have to write textbooks of your own.

Students read a chapter, answer questions about it and, if the teacher asks for one, write a short essay. Teachers set homework for a subject and a class. If nobody has set anything in a school week, the school calendar does it.

The exercise book opens from the radial menu under School, `/homework` is the silent fallback. The staff also finds it in the staff panel (F7), section "Manage". Students see `open` and `done`, teachers and staff see `works` and `set`.

Requires `characters`, `db`, `notify`, `school` (with `subjects` and `grades`) and `library`. Optional: `groups` (who is a teacher), `permissions` (staff), `housepoints`, `chronicle`.

## Who gets homework

Everybody in class 1 to 7, except characters who teach a subject or belong to a group in `exemptGroups`. rw-school keeps every character as a student of class 1 until someone changes that, so teachers have to be told apart here.

A character gets a piece of homework the first time they are in the game while it runs. Whoever was never there during that time is not marked as missing. The same goes for homework that arrived less than `missed.leastHours` before the end, and for a class that changed in the meantime.

## How a piece of homework runs

1. **Read.** The button opens the chapter in the reader of rw-library and leads back afterwards. The chapter counts as read after the time the library asks for.
2. **Questions.** The server shuffles questions and answers and checks the picks. The right answers never leave it. A wrong answer is marked as wrong without naming the right one. The best try counts.
3. **Essay**, only if the teacher asked a question. The draft is saved while typing and survives closing and disconnecting. Nobody else can read it before it is handed in, and a draft that was never handed in stays private after the deadline.
4. **Hand in.** Without an essay the grade is there at once. With an essay the teacher grades it. If nobody does within `essay.waitDays`, the grade from the questions counts. Without an answered question, because the book is gone, the piece is excused.

When the time is up, finished homework is handed in by itself. The rest counts as missed.

## The calendar

After `calendar.afterDays` days of a school week it sets chapter N of the textbook in week N, for every subject and class without homework in that week. It leaves out secret subjects, electives (`calendar.compulsoryOnly`), subjects without a topic in that class, and subjects without a textbook. A teacher's homework replaces that of the calendar for the same week, as long as nobody has started on it. If the teacher withdraws it again, the calendar sets its own once more.

## Effects

- **Report.** rw-school asks `results` and moves the exam grade, see `homework.*` in its settings.
- **House points** by grade, at most `points.perWeek` per account and school week, paid once. A later change of the grade does not change them. No points while a detention is open.
- **Weekly task** of the houses: `rw:homework:done` feeds the task `homework` of rw-housetasks.
- **Missed** homework stays in the exercise book and counts like the worst grade. The teacher can excuse it.
- **Detention** is a record with a reason. The student sees it, and it lasts until a teacher of the subject or the staff lifts it. Its homework stays in the list of the teacher until then. No other module enforces it yet.
- **Own characters:** nobody can grade or excuse a character of their own account, give it detention or lift it.
- **Chronicle:** the first homework a character hands in.

## Texts written by players

Lengths, blocked words and rate limits are checked on the server. The words come from the shared filter of rw-core (`Core.isBlocked`) and from `blocked`. The page inserts all of it as text. Staff with the permission `permission` can open every essay with its author and remove it with a reason. The removed text, the reason, the name and the account go to `rw_homework_removed`, and a line goes to the server log.

## Settings (`data/rw-homework.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permission` | `"school"` | staff: can do everything a teacher of any subject can, and removes essays |
| `exemptGroups` | `["teacher"]` | groups that get no homework |
| `calendar.isOn` | `true` | the calendar sets homework |
| `calendar.afterDays` | `2` | days of the week it leaves to the teachers |
| `calendar.leastDaysLeft` | `2` | it sets nothing with less time left |
| `calendar.compulsoryOnly` | `true` | only compulsory subjects |
| `questions.tries` | `2` | tries per piece |
| `questions.pauseMinutes` | `10` | pause between two tries |
| `questions.readFirst` | `true` | questions open only after reading |
| `marks.shares` | `[1, 0.8, 0.6, 0.4, 0.2]` | least share of right answers for each grade from the best down |
| `essay.min`, `essay.max` | `200`, `3000` | characters |
| `essay.waitDays` | `7` | after that the questions decide |
| `teacher.questionMax`, `teacher.remarkMax` | `300`, `300` | characters |
| `teacher.weeksAhead` | `2` | how many weeks after the running one can be chosen as the end |
| `teacher.leastHours` | `12` | least time until the end |
| `teacher.openMax` | `12` | running pieces per teacher |
| `points.byGrade` | `[3, 2, 1]` | house points from the best grade down |
| `points.perWeek` | `8` | most per account and school week |
| `missed.leastHours` | `24` | who had less time is not marked as missing |
| `record.entries` | `40` | entries in the lists |
| `blocked` | `[]` | more words no text may contain, on top of the list in rw-core. An entry means the whole word, `*` at the start or end allows more letters there |
| `notices` | `true` | short messages about new, graded and missed homework |

## Service `homework`

`results(schoolYear, characterId = 0)` gives `[{ characterId, subject, year, grades, missed }]`, one entry per character, subject and class. `grades` holds the grades of all pieces that count, essays without a grade with the one from their questions. `0` means all characters.

## Events

| Event | Payload |
| --- | --- |
| `rw:homework:set` | `{ taskId, teacherId, subject, year, book, chapter, dueAt }`, only from teachers |
| `rw:homework:done` | `{ characterId, taskId, subject, year, book, chapter, grade, hasEssay }`, once per piece, `grade` is `null` while an essay waits |
| `rw:homework:detention` | `{ characterId, teacherId, taskId, reason }` |

## Tables

- `rw_homework_task`: what was set, for whom and until when.
- `rw_homework_work`: one row per character and piece with tries, essay, grade, remark and points.
- `rw_homework_detention`: detentions with reason and who lifted them.
- `rw_homework_removed`: removed essays with reason and account.
