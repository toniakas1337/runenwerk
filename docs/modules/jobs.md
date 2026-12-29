# rw-jobs

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Registers the jobs of the server and pays salaries. Who has which job is stored by Foundations.

Requires `characters`, `groups`, `jobs`, `permissions`.

## How it works

- The staff give a job in the staff panel or with `/job`. The highest grade of a job is registered in Foundations as one that may hire others. Runenwerk has no window for that.
- A salary is paid to the bank account every `payIntervalMin` minutes on duty.
- The job `teacher` also puts the character into the group `teacher`. Many modules ask for this group: house points, curfew, homework, the club.

## Commands

| Command | Permission | Meaning |
| --- | --- | --- |
| `/job` | | shows the own jobs |
| `/duty [job]` | | goes on or off duty |
| `/job <who> <job> <grade>` | `jobs` | hires or changes the grade |
| `/job <who> <job> off` | `jobs` | dismisses |

`<who>` is a nickname, `#` with the player number, or `me`.

## Settings (`data/rw-jobs.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `payIntervalMin` | `60` | minutes on duty for one salary |
| `jobs.<id>.grades` | see below | rows of `[grade, salary, name]`, the name is optional |
| `jobs.<id>.name` | language file | name of the job |

| Job | Grades with salary |
| --- | --- |
| `teacher` | 0: 10, 10: 14 |
| `healer` | 0: 6, 5: 10, 10: 12 |
| `alchemist` | 0: 4, 5: 6, 10: 8 |
| `innkeeper` | 0: 4, 5: 6, 10: 8 |
| `caretaker` | 0: 8, 5: 11, 10: 13 |

New jobs are added next to these. Give them a `name` and names for the grades, because the language file does not know them.
