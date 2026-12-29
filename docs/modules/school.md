# rw-school

State: Not confirmed in live play yet. This includes the drawing game, flying lessons, exams, reports and moving up a year. The server part has been tested with stand-ins for the game and the database, including the end of a school year.

Lessons, a timetable, seven years, exams and reports. All characters share one school calendar.

Provides `school`. Requires `characters`, `db`, `notify`, `spells`, `world`. Optional: `permissions` (staff page), `inventory` (brooms), `house` (house cup at the end of a year), `meta` (loan brooms), `homework` (weighs into the grades).

The schoolbook opens with F8 or `/school`.

## How it works

- **Calendar.** A school year has `weeks` weeks in two terms. The last `examDays` days are the exam time. The calendar runs in real time from `schoolYear.start` on, years follow each other without a break.
- **Teachers.** The staff allow a character to teach a subject, on the staff page of the schoolbook or in the staff panel. A teacher plans lessons and exams, starts them and lets the class practise.
- **Lessons.** Students of the right year sign up. Whoever is near the teacher for `lesson.presentMin` minutes has attended.
- **Learning.** A topic is a spell, a recipe, knowledge or flying. It is learned in the drawing game of Hogwarts Legacy. A learned spell can be cast from then on.
- **Study desk.** One topic of the own year per day can be learned alone, with `selfStudy.attemptsPerDay` attempts. Secret subjects and flying are not offered there.
- **Exams.** A teacher holds the exam and gives the grade, or the student goes to the exam desk in the exam time. A grade from a teacher is not replaced by one from the desk.
- **Reports.** After the first term there is an interim report, at the end of the year the annual report. A character moves up with a passing grade in every compulsory subject and enough lessons attended. Only lessons that really took place are required. After the seventh year it graduates.

A subject is compulsory in a year if it is marked so and the curriculum has a topic for that year. The default curriculum has 30 topics in seven subjects, one of them secret.

## Places

The study desk (learning alone) and the exam desk (exams without a teacher) are set in the staff panel, section "Places". Lessons need no place: they happen where the teacher stands.

## Settings (`data/rw-school.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `key` | `"f8"` | key of the schoolbook |
| `schoolYear.start` | `"2027-01-04"` | first day of the first school year. **Set your own date before the first lesson** and do not change it later. |
| `schoolYear.weeks`, `schoolYear.termWeeks`, `schoolYear.examDays` | `8`, `4`, `7` | length of the year, of the first term and of the exam time |
| `promotion.lessonsPerTerm` | `2` | lessons per subject and term needed to move up |
| `promotion.passed` | `["O", "E", "A"]` | grades that pass |
| `homework.weight`, `homework.maxSteps`, `homework.least` | `0.25`, `1`, `2` | how homework moves a grade, needs `rw-homework` |
| `lesson.durations` | `[30, 45, 60, 90]` | lengths in minutes a teacher can choose |
| `lesson.maxSeats` | `30` | most seats |
| `lesson.planAheadDays` | `14` | how far ahead lessons can be planned |
| `lesson.earlyMin`, `lesson.lateMin`, `lesson.overrunMin` | `10`, `30`, `30` | how early and late a lesson can start, how long it can run over |
| `lesson.nearM` | `25` | metres from the teacher that count as present |
| `lesson.presentMin` | `10` | minutes needed to have attended |
| `lesson.minDurationMin` | `15` | shorter lessons do not count |
| `lesson.teacherAwayMin` | `5` | minutes a teacher may be gone before the lesson ends |
| `difficulty.lesson`, `difficulty.selfStudy`, `difficulty.exam` | `8`, `4`, `4` | how the drawing game is set for each occasion |
| `selfStudy.rounds`, `selfStudy.attemptsPerDay` | `3`, `3` | rounds per topic, attempts per day |
| `exam.rounds`, `exam.attempts`, `exam.grades` | `5`, `2`, `O E A M S T` | rounds, attempts, grades from best to worst |
| `flying.fromYear` | `2` | year in which a character gets a broom of its own |
| `flying.loanBroom`, `flying.ownBroom` | `BroomFlyingClass1` | item ids of the brooms |
| `rooms` | 8 rooms | list of `{ id, name }` |
| `subjects` | 7 subjects | list of `{ id, name, compulsory, secret }` |
| `topics` | 30 topics | list of `{ id, kind, subject, year, name, spell, item }`. `kind` is `spell`, `recipe`, `knowledge` or `flight`, `spell` a name from the spell catalogue. |
| `paths` | 7 paths | shapes to draw |

`name` is optional for the default ids, their names are in the language file. Unusable entries are dropped with a line in the log. The defaults are in `server/defaults.js`.

## Tables

`rw_school_student` (year of each character), `rw_school_learned`, `rw_school_teaching` (who may teach what), `rw_school_lesson`, `rw_school_enrolment`, `rw_school_exam`, `rw_school_self_study`, `rw_school_report`, `rw_school_closing` (finished terms), `rw_school_place` (desks).
