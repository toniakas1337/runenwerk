# rw-curfew: curfew and caretaker

State: Not confirmed in live play yet. Whether every common room and dormitory is recognised correctly has not been checked. On our server the deduction of points is switched off until then (`points.steps: []`), and we recommend the same.

At night students belong in their common room. Teachers, prefects and the caretaker walk the corridors and may catch whoever is still out. Being caught goes into the punishment book and costs the house points. Catching is in the radial menu under Actions, the book under Personal. `/curfew` is the silent fallback.

Provides the service `curfew`: `isOn()` whether it is curfew, `since()` when the current night began in milliseconds (`0` before the module is ready, after the night the start of the last one), `isCatcher(player)` whether this player may catch right now. All three answer at once. rw-library uses them.

Requires `characters`, `groups`, `db`, `notify`. Optional: `school` (graduates, running lessons, school year), `house` (own common room, house points), `jobs` (caretaker), `admin` (staff in noclip), `permissions` (measuring places), `downed` (unconscious characters are left alone), `chronicle` (two entries), `housepoints` (books the deduction for the character, so that it also reaches the chronicle; without it `house.award` is used).

## Before it goes live

**The nights are short.** The clock is the one of the game world. With the time scale `1` a game minute is one real second, a day lasts 24 real minutes and the curfew from 22:00 to 06:00 only 8. Pauses are counted in real time, so with the defaults a student can hardly be caught twice in one night. For longer nights slow the time scale of the world down, or set `hours.clock` to `real` and pick real hours. The module logs the real length of a night at the start and warns below 30 minutes.

**The allowed places have to be measured.** The engine reports the place of a player as an area and a region. Which region ids the common rooms, dormitories and the hospital wing have is not documented. The defaults look for words such as `gryffindor` or `hospital` in the region id, which is a guess. Until it is confirmed, students may count as out of bounds in their own common room. Somebody from the staff with the permission `world` stands in each place and writes `/curfew here`: the notice shows the region and whether the character may be there, and the server log gets a ready entry for `allowed.spots`. Add `house` to the entry for a common room. Without a file the same goes in the staff panel (F7) under "Places".

## How it works

- Out of bounds is a character that is inside the castle during curfew, is not exempt and is not in an allowed place. Without rw-school every character that is not exempt counts as a student.
- Exempt are the groups and jobs in `exempt`, graduates and staff in noclip. There is no such thing as staff duty in Runenwerk, so noclip stands for it.
- The caretaker is exempt off duty too, but may only catch on duty.
- There is some grace after the bell, after arriving with a character and after a lesson. A character in a running lesson is never out of bounds. School only knows whether somebody is near the lesson, so the way to a night lesson counts as being out.
- The server picks who is caught: the character closest to the middle of the view, within a few metres, in the same area and virtual world. The client only sends that the action was used. After the database has answered, everything is checked once more.
- A character that was just caught is left alone for `catching.pauseMin`. The pause is read from the table and survives a restart.
- Whoever catches never gets a list or a marker of who is out. The hint says only that something is near, without name or direction. A miss costs a few seconds, so that the action cannot be used to feel for somebody.
- Points go through `house.award` as a negative amount. They never exceed what the house has, nor `points.perDay` per character. If the booking fails, the entry stays with 0 points and the log has the error.

## Settings (`data/rw-curfew.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `hours.clock` | `"world"` | `world` for the clock of the game, `real` for the clock of the server |
| `hours.start`, `hours.end` | `"22:00"`, `"06:00"` | may run past midnight; the same time twice switches the curfew off |
| `castle.prefixes` | `["HOG_"]` | regions that begin like this are inside the castle |
| `castle.regions`, `castle.areas` | `["Hogwarts"]`, `[]` | exact ids |
| `allowed.everyone` | `["hospital"]` | words in the region id, allowed for everybody |
| `allowed.houses` | the name of each house | words in the region id, allowed for that house |
| `allowed.spots` | `[]` | circles `{ "area", "x", "y", "z", "radiusM", "house" }`, `house` is optional. They count together with the spots allowed in the game. |
| `grace.startS` | `60` | seconds after the start |
| `grace.arrivalS` | `60` | seconds after arriving with a character |
| `grace.afterClassS` | `120` | seconds after a lesson |
| `exempt.groups`, `exempt.jobs` | `["teacher", "prefect"]`, `["caretaker"]` | may be anywhere |
| `exempt.staff` | `"noclip"` | `noclip`, `always` (every staff role) or `never` |
| `catchers.groups`, `catchers.jobs` | `["teacher", "prefect"]`, `["caretaker"]` | may catch and look up |
| `catchers.onlyOnDuty` | `true` | jobs only count on duty |
| `catching.radiusM`, `catching.heightM` | `4`, `2` | reach in metres |
| `catching.viewDegrees` | `60` | degrees to either side of the view |
| `catching.pauseMin` | `10` | real minutes before the same character can be caught again |
| `catching.missPauseS` | `8` | seconds after a miss |
| `points.steps` | `[5, 10, 15]` | first, second, every further time; `[]` for no points |
| `points.span` | `"schoolYear"` | counts within the school year, or `days` |
| `points.days` | `30` | for `days`, and without rw-school |
| `points.perDay` | `30` | most points per character and real day |
| `hint.isOn` | `true` | the quiet hint |
| `hint.radiusM`, `hint.heightM` | `10`, `3` | how close somebody has to be |
| `hint.pauseS` | `120` | seconds between two hints |
| `announce` | `true` | bell at the start and the end |
| `record.entries` | `30` | newest entries on the sheet of a character |
| `record.nightEntries` | `60` | newest entries of the night |
| `record.lookUpM` | `4` | metres within which a character can be looked up |
| `tickS` | `2` | seconds between two looks at the clock |

An unusable value is reported in the log and replaced by its default. Lists that are not lists count as empty.

## The caretaker

An ordinary job with the id `caretaker` in the settings of rw-jobs. Pay and duty are handled there.

## Table

`rw_curfew_catch`: `id`, `character_id`, `character_name`, `catcher_id`, `catcher_name`, `catcher_role` (group or job id), `house`, `points` (what was really charged), `school_year` (`NULL` without rw-school), `caught_at`. Names are stored as they were at that moment.

`rw_curfew_spot`: `id`, `title`, `house` (empty for everybody), `area_id`, `x`, `y`, `z`, `yaw`, `radius_m`. The places allowed in the game: staff panel, section Places, Curfew. Standing in a room, the section says who may be there at night, and "set here" allows the place for everybody or one house, without a restart. At most 200.

## Shared events

| Event | Payload |
| --- | --- |
| `rw:curfew:started` | `{ at }` |
| `rw:curfew:ended` | `{ at }` |
| `rw:curfew:caught` | `{ characterId, catcherId, role, house, points, count }`, `points` is positive, `count` includes this time |

The chronicle gets an entry of the kind `curfew` for the first time caught and for the first time somebody was caught, each once per character.

## Radial menu (client events)

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-curfew:query` | menu to curfew | `{}`, asks for the state |
| `rw-curfew:state` | curfew to menu | `{ canCatch }`, true during curfew for those who may catch |
| `rw-curfew:act` | menu to curfew | `{ action: "catch" }` |

## Net events

To the client: `rw-curfew:open` `{ locale, texts, view }`, `rw-curfew:sheet` `{ sheet, nearby }`, `rw-curfew:close`, `rw-curfew:bell` `{ kind, title, text, locale, texts }`, `rw-curfew:rights` `{ canCatch }`.

From the client: `rw-curfew:catch`, `rw-curfew:look` `{ characterId }`, `rw-curfew:close`, `rw-curfew:ready`. At most 8 orders in ten seconds per account, one at a time.

## Commands

| Command | |
| --- | --- |
| `/curfew` | opens the punishment book |
| `/curfew catch` | catches, like the menu |
| `/curfew here` | shows region and position, permission `world` |

## Pages

The punishment book has a dial with the hours of the night on the left and the entries on the right. Students see their own sheet only. Those who may catch also see the entries since the last curfew began and can look up somebody next to them. `page/index.html#student`, `#empty`, `#catcher` and `#alone` show the variants outside the game.

The bell is a page of its own without focus: `page/bell.html#start`, `#catcher`, `#end`, `#hint`.
