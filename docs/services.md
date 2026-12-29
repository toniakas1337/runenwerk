# Services, shared events, permissions and commands

Everything that crosses a module boundary: the API of the core, the services with their arguments and answers, the shared events, permission and group names, chat commands and the few direct contacts between modules. Pages for the single modules are in [modules](modules/).

1. [Conventions](#1-conventions)
2. [Core API](#2-core-api-rw-core)
3. [Server services](#3-server-services)
4. [Client services](#4-client-services)
5. [Error codes](#5-error-codes)
6. [Shared events](#6-shared-events)
7. [Permissions and roles](#7-permissions-and-roles)
8. [Groups, jobs, houses](#8-groups-jobs-houses)
9. [Chat commands](#9-chat-commands)
10. [Contacts between modules, ids and menu entries](#10-contacts-between-modules-ids-and-menu-entries)
11. [Settings, files and environment](#11-settings-files-and-environment)

## 1. Conventions

### Terms

| Term | Meaning |
| --- | --- |
| `player` | The engine's player object. Passed in and out unchanged. |
| player number | `player.id`, valid for the current connection only. |
| character | The played character. Shape `Character`: `{ id, name }`. `characterId` is its database id. |
| player account | The login of a person. Shape `Account` in `characters`, `groups` and `admin`. |
| bank account | Account at the bank. Shape `BankAccount`, only in `money`. Player accounts and bank accounts have separate id ranges. |
| `module` | Name of the calling resource, for example `"rw-jobs"`. The bridge registers things at Foundations under exactly this name. |
| `actor` | The acting player (`player`) in calls that somebody triggers. |
| `target` | The affected player. In `house`, `jobs` and `money.account` also a `characterId`, in `admin` also a player number. |
| `place` | `{ x, y, z, area, yaw }`. Coordinates in centimetres, `area` is the `areaId` from `player.location()`, `yaw` the facing in degrees (optional). |
| `context` | The last argument of calls that are logged. |

"Promise" in a return column means the call is used with `await`. Everything else answers at once.

Times are milliseconds unless the text says otherwise.

### Values from Foundations and the engine

Services return their own shapes, never Foundations objects. These values are the ones Foundations uses: transaction `kind` and `status`, the `action` of `money.canAccess`, the `kind` of `notify.info`, the `scope` of `rw:groups:changed`. The tables below give every value.

Passed through unchanged: `player`; house ids `gryffindor`, `hufflepuff`, `ravenclaw`, `slytherin`; bank account numbers (`HMP-…`) and the bank account `name` (`<character name>'s account`); spell names from the spell catalogue (`Levioso`) and loadout slots (`native:<SpellName>`); item ids of the game (`WoundCleaning`, `BroomFlyingClass1`); character model ids (`GerboldOllivander`); weather ids (`Clear`, `Rainy`); fast travel ids (`FT_HW_GreatHall`); `area` and `region` ids; texts Foundations writes into a transaction memo (`Shop purchase`, `<job> salary`); error codes starting with `HMP_`; engine events (`playerDisconnected`, `playerInventoryUpdated`, `playerLocationChanged`, `playerVoiceTierChange`, `playerDied`, `playerDownedEnded`, `pvpDefeat`, `chatCommand`, `resourceStart`, `resourceStop`).

### Service handles

Handles are named after the service in PascalCase: `Characters`, `Groups`, `Meta`, `Db`, `Notify`, `Money`, `House`, `Jobs`, `Spells`, `Inventory`, `World`, `Pvp`, `Admin`, `Emotes`, `Permissions`, `Discord`, `Keys`, `Downed`, `School`, `Chronicle`, `Post`, `Alchemy`, `Needs`, `HousePoints`, `Curfew`, `Paper`, `Library`, `Homework`, `Rumors`, and `Input` in the client.

## 2. Core API (rw-core)

Server, `Imports.get("rw-core").core`.

| Name | Returns |
| --- | --- |
| `service(name, parts)` | handle: object with one function per part. `parts` is optional on the server (default: the parts in the provider's manifest), required in the client. |
| `has(name)` | `boolean` |
| `provide(module, name, parts)` | nothing. Throws if another module already provides `name`. |
| `when(module, names, run)` | nothing. Calls `run` once when all services in `names` are provided. |
| `config(module, defaults)` | settings object: `data/<module>.json` merged over `defaults` |
| `limiter({ amount, windowMs })` | `{ allow(who), forget(who) }`. `allow` returns `boolean`. |
| `isBlocked(text, extra)` | `boolean`, whether a text written by a player contains a word that is not allowed, see below. |
| `modules()` | list of `ModuleInfo` |
| `locale(module)` | `{ code, text(key, values), plural(key, count, values), table(prefix) }` |
| `serverName()` | text |
| `registerPlace(module, kind)` | nothing. Announces a kind of place that the staff can set, see below. |
| `places()` | what rw-panel reads and calls: `{ overview(player), read(player, key), show(key), set(player, key, values), remove(player, key, id), open(player, key) }` |
| `registerDesk(module, desk)` | nothing. Announces a management page of the module, see below. |
| `desks()` | what rw-panel reads and calls: `{ overview(player), read(player, key), open(player, key) }` |
| `registerWindow(module, window)` | nothing. Announces a window every player may open, for the letter on Esc, see below. |
| `windows()` | what rw-pause reads and calls: `{ overview(player), open(player, key) }` |
| `registerSight(module, sight)` | nothing. Announces things a character may know about in the world, see below. |
| `sights()` | `{ around(player, character) }`, all entries of all sights for this character |
| `settings()` | what rw-panel reads and writes, see below: `{ modules(), read(module), set(module, id, value), reset(module, id), textMax }`. Checks no permission itself. |

`has(name, part)` answers whether the service exists and also provides this part, for parts that came later than the service.

`ModuleInfo`:

- `name`
- `version`
- `provides` (list of service names)
- `requires`
- `optional`
- `missing` (required services without provider)

### Word filter

`isBlocked(text, extra = [])` checks against `blockedWords` in `data/rw-core.json` and the words in `extra`. A list in the settings file replaces the default one completely. An entry matches a whole word, a `*` at its start or end lets the word go on there (`"hure*"`, `"*fuck*"`). Upper case, accents, invisible characters, digits and Cyrillic letters used as lookalikes, stretched and spelled-out words are seen through. It reads the first 20000 characters. Do not run it on reports to the staff, or nobody can quote an insult.

Used by rw-homework (setting `blocked`), rw-paper (`blocked`), rw-pets (`name.blocked`), rw-rumors and rw-societies (`blockedWords`). Each passes its own list as `extra`, all of them empty by default and in the same form.

### Kinds of places

The section "Places" of the staff panel shows what the running modules announce here. It knows no module by name. A module announces its kinds once its own data is loaded, usually in `server/setup.js`, one call per kind:

```js
Core.registerPlace("rw-pets", {
  id: "shop",
  order: 90,
  group: Locale.text("setup.title"),
  name: Locale.text("setup.name"),
  about: Locale.text("setup.about"),
  may: (player) => Staff.may(player, "shops"),
  list: () => Shops.all().map(({ id, title, place }) => ({ id, name: title, place })),
  missing: () => (Shops.all().length ? [] : [Locale.text("setup.missing")]),
  fields: () => [{ id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: 32 }],
  set: (player, values) => settle(() => Staff.createShop(player, null, values)),
  remove: (player, id) => settle(() => remove(player, { id })),
  open: (player) => open(player, { mode: "staff" }),
});
```

| Part | Needed | Meaning |
| --- | --- | --- |
| `id` | yes | lower case, unique in the module |
| `order` | | position in the list, small numbers first. Taken: rw-arrival 10, rw-bank 20, rw-combat 30, rw-needs 40, rw-school 50, rw-alchemy 60, rw-trade 70, rw-housing 75, rw-travel 80, rw-pets 90, rw-pranks 100, rw-library 110, rw-curfew 120, rw-rumors 130, rw-paper 140 |
| `group`, `name`, `about` | | heading, name of the kind, one or two sentences about it, all already in the language of the server |
| `isSingle` | | `true` if there is only one; setting it again moves it |
| `may(player)` | yes | `boolean` or a promise. Asked again before every read, set, remove and open. One answer counts for all kinds of a module in the overview, so all kinds of a module share the same `may`. |
| `list()` | yes | `[{ id, name, note, place, isFixed }]` or a promise. `place` as everywhere, `note` is optional, `isFixed` hides "remove" |
| `count()` | | number, if `list` is expensive |
| `missing()` | | list of sentences, one per thing still to do; empty if nothing is needed |
| `fields()` | | what the form asks for, see below. Without it one click sets the place. |
| `here(player)` | | a sentence about the spot the player stands on, shown above the list |
| `set(player, values)` | | sets the place where the player stands, answers `{ text }` or `{ error }`, both ready to be shown. Without it the panel only lists, as for the lodgings of rw-housing. |
| `remove(player, id)` | | same answer. The core only passes on ids that `list` contains. Without it nothing can be removed here. |
| `open(player)` | | opens the module's own staff page, for everything that is more than a spot |

Fields: `{ id, kind, label, hint, value, only }`, where `value` is the default and `only: { field, value }` shows a field only while another one has that value. Kinds: `text` (`max`), `slug` (`max`, the panel turns the entry into lower case letters, digits and hyphens), `number` (`min`, `max`), `choice` (`options: [{ id, name }]`), `switch`. rw-panel checks type, length, range and options on the server; the module still checks the meaning.

Errors of a class of the module's own do not survive the way between two resources, so `set` and `remove` turn a refusal into `{ error }` themselves. A kind whose `list` fails stays in the overview as unreadable and does not disturb the others. When a module stops, the core drops its kinds.

`places().show(key)` returns `[{ id, name, place }]` without staff notes and without asking `may`, so the caller decides which kinds it may show to whom.

Kinds of the modules:

| Module | Kinds | Form | Remarks |
| --- | --- | --- | --- |
| rw-arrival | `platform`, `ollivander`, `hat` | | one each, setting it again moves it |
| rw-bank | `counter` | name | |
| rw-combat | `hospital-wing` | | one |
| rw-needs | `table-hall`, `table-inn` | | the name is given automatically; an own one only with `/table set` |
| rw-school | `study-desk`, `exam-desk` | name | |
| rw-alchemy | `cauldron`, `shelf`, `patch` | ingredient, only for `patch` | |
| rw-trade | `counter` | name, owner | |
| rw-housing | `lodging` | | only listed, set up on the module's own page |
| rw-travel | `fireplace`, `stop` | name and details | |
| rw-pets | `shop` | name | |
| rw-pranks | `shop`, `detention`, `quiet` | | `quiet` is optional and never missing |
| rw-library | `shelf-open`, `shelf-forbidden` | name | |
| rw-curfew | `allowed-spot` | name, who, radius | optional, has `here` |
| rw-rumors | `board` | name, whether a board is put up | |
| rw-paper | `stand` | name | |

Names of desks (rw-school), tables (rw-needs) and bank counters (rw-bank) are also their ids. They consist of letters, also with umlauts, digits, spaces, `.`, `'` and `-`, start with a letter or a digit and have at most 24 characters. A name that differs from an existing one only in case or accents replaces it, and the place moves.

### Management pages

The section "Manage" of the staff panel lists the staff pages of the running modules and opens them. A module announces each page once, usually in `server/setup.js` next to its kinds of places:

```js
Core.registerDesk("rw-trade", {
  id: "counters",
  order: 70,
  group: Locale.text("setup.desk.group"),
  name: Locale.text("setup.desk.name"),
  about: Locale.text("setup.desk.about"),
  may: Views.mayManage,
  open,
});
```

| Part | Needed | Meaning |
| --- | --- | --- |
| `id` | yes | lower case, unique in the module |
| `order` | | position in the list. Taken: rw-needs 40, rw-school 50, rw-library 55, rw-homework 60, rw-trade 70, rw-housing 75, rw-travel 80, rw-pets 90, rw-pranks 100, rw-paper 110, 200 and 210, rw-post 220, rw-rumors 230, rw-societies 240 |
| `group`, `name`, `about` | | heading, name of the page, one or two sentences about it, all already in the language of the server |
| `may(player)` | yes | `boolean` or a promise. Asked for the list and again before opening. |
| `open(player)` | yes | opens the module's own page for this player. The panel has closed by then. The page still checks the permission for everything it does. |

A module without a page of its own here, but with a kind of place that has `open`, appears with that page. When a module stops, the core drops its pages.

### Windows for the letter on Esc

rw-pause shows the letter on Esc. A module announces a window that belongs there once, usually where it registers its command:

```js
Core.registerWindow("rw-post", {
  id: "mailbox",
  order: 230,
  name: Locale.text("window.name"),
  about: Locale.text("window.about"),
  open: openSafely,
});
```

| Part | Needed | Meaning |
| --- | --- | --- |
| `id` | yes | lower case, unique in the module. The key of the window is `module/id`. |
| `order` | | position in `overview`. Taken: rw-school `book` 210, rw-chronicle `journal` 220, rw-post `mailbox` 230, rw-handbook `handbook` 310, `rules` 320, `report` 330 |
| `name`, `about` | | the entry and one short sentence about it, already in the language of the server |
| `may(player)` | | `boolean` or a promise. Without it everybody may. Asked for the list and again before opening. |
| `open(player)` | yes | opens the window for this player. The letter has closed by then. The module keeps its own limits and checks. |

The letter shows only windows whose key is in `entries` of rw-pause. When a module stops, the core drops its windows and the entry is gone the next time the letter opens.

### Sights

A sight is a list of places a character knows about: shops, stops, the rooms of a society the character belongs to. A module announces one with `registerSight`, another module, a map for example, reads all of them with `Core.sights().around(player, character)`.

```js
Core.registerSight("rw-trade", {
  id: "counter",
  kind: "shop",
  list: async (player, character) => Counters.all().map(({ id, title, place }) => ({ id, name: title, place })),
});
```

| Part | Meaning |
| --- | --- |
| `id` | lower case, unique in the module |
| `kind` | a word for the sort of place, lower case |
| `list(player, character)` | `[{ id, name, place, note, live }]`, `note` and `live` are optional. Return only what this character may know. |

`around` adds `key` (`module/sight/id`) and `kind` to every entry. rw-trade, rw-travel, rw-club and rw-societies announce sights. No module in this repository reads them.

### Settings

`settings()` covers every module that has called `config(module, defaults)`. A setting is one leaf of the defaults, its `id` is the path joined with `/` (`hunger/perHour`). `read(module)` returns `[{ id, path, kind, preset, value, isChanged, isWaiting }]` or `null` if the file of the module is broken. `kind` is `number`, `text`, `switch` or `list`; a `list` is only shown. `isWaiting` means the value in the file differs from the one the module runs with.

`set` and `reset` answer `{ before, value }` or `{ error }` with `gone` (unknown or hidden), `type` (does not fit the type of the default) or `failed` (file not readable or not writable). They write only this one value into `data/<module>.json`, by way of a second file that is renamed, and keep everything else in it, also what the defaults do not know. A value equal to the default is taken out of the file. Nothing is reloaded: a change takes effect with the next start of the server. The type is all that is checked, so a module still has to cope with an odd number.

Never shown and never written:

- the modules rw-core, rw-db, rw-discord and rw-foundations;
- every name, and everything below it, that contains `key`, `secret`, `token`, `passw`, `webhook`, `url`, `channel`, `guild`, `socket`, `credential`, `endpoint`, `dsn`, or a whole word such as `id`, `host`, `port`, `ip`, `address`, `database`, `user`, `login`, `auth`;
- settings that decide who learns the author of an anonymous text: `penName.editorsSeeAuthor` of rw-paper and `permissions` of rw-paper, rw-rumors and rw-societies (`SEALED` in `rw-core/server/settings.js`, a new setting of this sort has to be added there);
- every value with `://` in it or that is a number of 15 digits or more.

A module that needs a secret does not put it into its defaults. The caller of `settings()` has to check who asks: rw-panel lets only the permission `staff` through, for reading as well, and logs every change with the old and the new value.

Client, `Imports.get("rw-core").core`: `service(name, parts)`, `provide(module, name, parts)`, `has(name)`, `when(module, names, run)`, same meaning.

The block `runenwerk` in the `package.json` of a module names what it provides, requires and can use:

| Module | `provides` | `requires` | `optional` |
| --- | --- | --- | --- |
| rw-alchemy | `alchemy: ["recipes", "ingredients", "canBrew", "stock"]` | `characters`, `db`, `notify`, `inventory`, `money`, `world` | `school`, `jobs`, `permissions`, `display` |
| rw-arrival |  | `characters`, `meta`, `db`, `notify`, `money`, `house`, `spells`, `world` | `permissions`, `display` |
| rw-bank |  | `characters`, `groups`, `meta`, `db`, `money`, `world` | `permissions` |
| rw-chronicle | `chronicle: ["add", "list", "milestones"]` | `characters`, `db`, `notify` | `permissions`, `house`, `jobs`, `school` |
| rw-club |  | `characters`, `groups`, `db`, `notify` | `permissions`, `house`, `school`, `housepoints`, `chronicle` |
| rw-combat | `downed: ["is", "isWeak", "knockOut", "revive"]` | `characters`, `meta`, `db`, `notify`, `spells`, `world`, `pvp` | `permissions`, `jobs`, `inventory`, `school` |
| rw-curfew | `curfew: ["isOn", "since", "isCatcher"]` | `characters`, `groups`, `db`, `notify` | `permissions`, `admin`, `house`, `jobs`, `school`, `downed`, `chronicle`, `housepoints` |
| rw-discord | `discord: ["get"]` |  |  |
| rw-display | `display: ["offer"]` | `characters`, `notify`, `permissions` |  |
| rw-duel |  | `characters`, `groups`, `meta`, `spells`, `pvp` |  |
| rw-foundations | see below |  |  |
| rw-handbook | `keys: ["list"]` | `characters` |  |
| rw-homework | `homework: ["results"]` | `characters`, `db`, `notify`, `school`, `library` | `groups`, `permissions`, `housepoints`, `chronicle` |
| rw-housepoints | `housepoints: ["award"]` | `characters`, `groups`, `house`, `permissions` |  |
| rw-housetasks |  | `characters`, `db`, `notify`, `house` | `groups`, `permissions`, `school`, `chronicle` |
| rw-housing |  | `characters`, `db`, `notify`, `inventory`, `money`, `world` | `permissions`, `groups`, `jobs`, `downed`, `alchemy`, `chronicle` |
| rw-hud |  | `characters`, `house`, `money` | `permissions`, `needs` |
| rw-jobs |  | `characters`, `groups`, `jobs`, `permissions` |  |
| rw-library | `library: ["books", "book", "isRead", "questions", "check", "open"]` | `characters`, `db`, `notify`, `spells`, `world` | `permissions`, `groups`, `jobs`, `school`, `curfew`, `chronicle`, `downed` |
| rw-menu |  | `characters` | `permissions`, `keys`, `house`, `money`, `jobs`, `emotes` |
| rw-needs | `needs: ["get", "feed"]` | `characters`, `meta`, `db`, `notify`, `world` | `permissions`, `inventory`, `money`, `downed`, `display` |
| rw-panel |  | `characters`, `permissions`, `admin`, `db` | `groups`, `house`, `jobs`, `money`, `needs`, `downed`, `inventory`, `school`, `paper` |
| rw-paper | `paper: ["roleOf", "appoint", "dismiss"]` | `characters`, `db`, `notify`, `world` | `permissions`, `money`, `chronicle`, `rumors` |
| rw-pause |  | `characters` | `house`, `school`, `money` |
| rw-pets |  | `characters`, `db`, `notify`, `inventory`, `money`, `world` | `permissions`, `post`, `downed`, `school`, `chronicle`, `display` |
| rw-post | `post: ["registerCarrier"]` | `characters`, `db`, `money`, `notify` | `permissions`, `downed` |
| rw-pranks |  | `characters`, `groups`, `db`, `notify`, `world` | `inventory`, `money`, `permissions`, `admin`, `house`, `housepoints`, `jobs`, `school`, `downed`, `chronicle`, `display` |
| rw-rumors | `rumors: ["suspension"]` | `characters`, `db`, `notify`, `world` | `permissions`, `groups`, `jobs`, `downed`, `school`, `admin`, `chronicle` |
| rw-school | `school: ["year", "knows", "learned", "teaches", "calendar", "inClass", "next", "running", "rooms", "subjects", "grades", "file", "setYear", "setTopic", "setTeaching"]` | `characters`, `db`, `notify`, `spells`, `world` | `permissions`, `inventory`, `house`, `meta`, `homework` |
| rw-societies | `societies: ["of"]` | `characters`, `db`, `notify`, `money`, `world` | `permissions`, `groups`, `downed`, `admin`, `pvp`, `chronicle` |
| rw-staff | `permissions: ["roles", "of", "can", "all"]` | `characters`, `groups`, `discord` |  |
| rw-trade |  | `characters`, `db`, `notify`, `inventory`, `money`, `world` | `jobs`, `permissions`, `alchemy`, `display` |
| rw-travel |  | `characters`, `db`, `notify`, `money`, `world` | `permissions`, `groups`, `downed`, `admin`, `chronicle` |

`provides` of rw-foundations:

```json
{
  "characters": ["active", "isActive", "session", "sessions", "playerOf", "find", "byNumber", "names", "byName"],
  "groups": ["has", "of", "set", "remove", "ofAccount", "setAccount", "removeAccount"],
  "meta": ["get", "set", "delete"],
  "db": ["query"],
  "notify": ["info", "ask"],
  "money": ["cash", "give", "take", "account", "accountByNumber", "canAccess", "deposit", "withdraw", "transfer", "credit", "debit", "transaction", "discard", "history"],
  "house": ["of", "set", "clear", "count", "standings", "award"],
  "jobs": ["register", "get", "list", "positions", "onDuty", "toggleDuty", "hire", "setGrade", "dismiss"],
  "spells": ["isLocked", "lock", "unlock", "bonusLoadouts", "loadout", "setLoadout", "registerRule", "grant", "revoke", "missing"],
  "world": ["registerSpot", "setMarker", "removeMarker", "registerSpawn", "send"],
  "pvp": ["registerRule", "isOpen", "setOpen"],
  "admin": ["list", "entry", "isNoclip", "toggleNoclip", "goTo", "bring", "freeze", "unfreeze", "kick", "warn", "warnings", "ban", "environment", "setTime", "setWeather", "resetEnvironment", "history"],
  "emotes": ["list", "play", "stop", "favorites", "toggleFavorite"],
  "inventory": ["knows", "has", "give", "take", "count", "list", "describe", "search", "swap", "register"]
}
```

The bridge loads one file per service, `server/<service>.js`. `delete` cannot be a function name; export it as a property (`module.exports = { get, set, delete: remove }`).

## 3. Server services

| Name | Provider |
| --- | --- |
| `characters` | rw-foundations |
| `groups` | rw-foundations |
| `meta` | rw-foundations |
| `db` | rw-foundations |
| `notify` | rw-foundations |
| `money` | rw-foundations |
| `house` | rw-foundations |
| `jobs` | rw-foundations |
| `spells` | rw-foundations |
| `world` | rw-foundations |
| `pvp` | rw-foundations |
| `admin` | rw-foundations |
| `emotes` | rw-foundations |
| `inventory` | rw-foundations |
| `alchemy` | rw-alchemy |
| `chronicle` | rw-chronicle |
| `downed` | rw-combat |
| `curfew` | rw-curfew |
| `discord` | rw-discord |
| `display` | rw-display |
| `keys` | rw-handbook |
| `homework` | rw-homework |
| `housepoints` | rw-housepoints |
| `library` | rw-library |
| `needs` | rw-needs |
| `paper` | rw-paper |
| `post` | rw-post |
| `rumors` | rw-rumors |
| `school` | rw-school |
| `societies` | rw-societies |
| `permissions` | rw-staff |

### characters

| Name | Returns | Meaning |
| --- | --- | --- |
| `active(player)` | `Character` or `null` | The character the player is playing. |
| `isActive(player, characterId)` | `boolean` | Whether the player still plays exactly this character. |
| `session(player)` | `Session` or `null` | Session of the player, `null` while not logged in. |
| `sessions()` | `Session[]` | All logged-in players, also those without a character. |
| `playerOf(characterId)` | `player` or `null` | The player who plays this character right now. |
| `find(text, asker)` | `player` or `null` | Finds a player from typed text: `me` is `asker`, `#12` the player number, otherwise the exact nickname. No or several hits: `null`. |
| `byNumber(number)` | `player` or `null` | Player for a player number. |
| `names(characterIds)` | Promise `[{ id, name }]` | Names for characters, also offline ones. Unknown ids are missing in the answer. |
| `byName(name)` | Promise `[{ id, name }]` | Active characters with exactly this name, also offline ones, upper and lower case alike. At most two rows: two mean the name is ambiguous. |

| Shape | Fields |
| --- | --- |
| `Character` | `id` number, `name` text |
| `Account` | `id` number, `launcherId` text (id of the launcher login, same value as `player.accountId`, otherwise `""`), `isVerified` boolean |
| `Session` | `player`, `account` (`Account`), `character` (`Character` or `null`) |

### groups

| Name | Returns | Meaning |
| --- | --- | --- |
| `has(player, group)` | Promise `boolean` | Whether the player has the group through account or character. Without session `false`. |
| `of(player)` | Promise `Group[]` | All groups of the player from account and character, each once with the higher grade. Without session `[]`. |
| `set(characterId, group, grade, module)` | Promise | Gives the character the group or changes the grade. |
| `remove(characterId, group)` | Promise `boolean` | Removes the group from the character. `false` if it was not set. |
| `ofAccount(accountId)` | Promise `Group[]` | Groups set on the player account. |
| `setAccount(accountId, group, grade, module)` | Promise | Gives the player account the group or changes the grade. |
| `removeAccount(accountId, group)` | Promise `boolean` | Removes the group from the player account. |

`Group`:

- `group` text
- `grade` number
- `module` text (who set it, otherwise `""`)

Every change fires `rw:groups:changed`. Group keys: section 8.

### meta

| Name | Returns | Meaning |
| --- | --- | --- |
| `get(characterId, key)` | Promise value or `undefined` | Reads the value. |
| `set(characterId, key, value)` | Promise | Writes the value. It must be storable as JSON. |
| `delete(characterId, key)` | Promise `boolean` | Deletes the value. |

`key` has the form `rw-<module>:<what>`. The stored value is the owning module's business; no module reads another module's key.

### db

| Name | Returns | Meaning |
| --- | --- | --- |
| `query(sql, values)` | Promise | Runs exactly one statement. `?` with `values` as a list or `:name` with `values` as an object. |

`SELECT` returns a list of row objects; everything else `{ affectedRows, insertId, … }` (passed through). Time columns arrive as text `YYYY-MM-DD HH:MM:SS`, `BIGINT` and `DECIMAL` as text.

### notify

| Name | Returns | Meaning |
| --- | --- | --- |
| `info(player, { title, text, kind })` | nothing | Short notice. `text` required (up to 320 characters), `title` up to 64. |
| `ask(player, { title, text, yes, no })` | Promise `true`, `false` or `null` | Window with the button `yes` and, if `no` is given, a second one. `true` on `yes`, `false` on `no`, `null` without answer. `title` and `yes` required. |

| Argument field | Name |
| --- | --- |
| title | `title` |
| text | `text` |
| kind | `kind` |
| confirm label | `yes` |
| cancel label | `no` |

`kind`: `"success"`, `"warning"`, `"error"`, without value neutral.

### money

All amounts are whole galleons greater than 0.

| Name | Returns | Meaning |
| --- | --- | --- |
| `cash(player)` | Promise number | Galleons in the pouch. |
| `give(player, amount)` | Promise number | Puts galleons into the pouch. |
| `take(player, amount)` | Promise number | Takes galleons out of the pouch. |
| `account(target)` | Promise `BankAccount` | Personal bank account of the character. `target` is a `player` or a `characterId`. Created if missing. |
| `accountByNumber(number)` | Promise `BankAccount` or `null` | Bank account for an account number. |
| `canAccess(player, accountId, action)` | Promise `boolean` | Whether the player's character may do that on the account. |
| `deposit(player, accountId, amount)` | Promise `Transaction` | Pouch to account. |
| `withdraw(player, accountId, amount)` | Promise `Transaction` | Account to pouch. |
| `transfer(fromAccountId, toAccountId, amount, context)` | Promise `Transaction` | Between two accounts. |
| `credit(accountId, amount, context)` | Promise `Transaction` | Credits newly created money. |
| `debit(accountId, amount, context)` | Promise `Transaction` | Debits, the money disappears. |
| `transaction(reference)` | Promise `Transaction` or `null` | Finds a transaction by its reference. |
| `discard(reference, reason)` | Promise `Transaction` | Closes an open transaction as failed. |
| `history(accountId, limit)` | Promise `Transaction[]` | Latest transactions, newest first, at most 200. |

`action` of `canAccess`: `"view"`, `"deposit"`, `"withdraw"`, `"transfer"`, `"manage"`.

`context` of `transfer`, `credit`, `debit`:

| Name | Note |
| --- | --- |
| `module` | required |
| `actor` | acting `player`; without it the transaction counts as made by the system |
| `memo` | up to 120 characters, shown to players |
| `reference` | optional; letters, digits and `_ . : -`, up to 96 characters; a second transaction with the same reference is rejected |

`BankAccount`:

- `id` number
- `number` text (`HMP-…`)
- `balance` number
- `characterId` number or `null`
- `name` text
- `currency` text (`"galleons"`)
- `active` boolean

`Transaction`:

- `reference` text
- `kind`
- `fromAccount` (bank account id or `null`)
- `toAccount` (bank account id or `null`)
- `amount` number
- `memo` text
- `module` text
- `status`
- `at` (milliseconds)

| Value | Name |
| --- | --- |
| `kind` | `credit` |
| `kind` | `debit` |
| `kind` | `transfer` |
| `kind` | `deposit` |
| `kind` | `withdraw` |
| `status` | `pending` |
| `status` | `completed` |
| `status` | `compensated` |
| `status` | `failed` |

Only `completed` counts as booked in a history. Error codes: section 5.

### house

| Name | Returns | Meaning |
| --- | --- | --- |
| `of(target)` | Promise house id or `null` | House of the character. `target` is a `player` or a `characterId`. |
| `set(target, house, context)` | Promise | Assigns the character to the house. |
| `clear(target, context)` | Promise `boolean` | Takes the character out of its house. `false` if it had none. |
| `count()` | Promise `[{ house, members }]` | Active characters per house. Houses without a character are missing. |
| `standings()` | Promise `[{ house, points }]` | Points of all houses. |
| `award(house, amount, context)` | Promise | Books points, `amount` positive or negative. |

| Shape | Name |
| --- | --- |
| row of `count` | `house`, `members` |
| row of `standings` | `house`, `points` |
| `context` of `set`, `clear` | `module`, `actor` (optional), `reason` |
| `context` of `award` | `module`, `actor`, `reason`, `reference` (required, unique) |

`set` and `clear` fire `rw:house:changed` when the house really changes.

### jobs

| Name | Returns | Meaning |
| --- | --- | --- |
| `register({ id, module, name, grades, payIntervalMs })` | function to unregister | Registers a job. Salary every `payIntervalMs` (at least one minute), only on duty, as a new credit to the bank account. |
| `get(id)` | `Job` or `null` | A registered job. |
| `list(module)` | `Job[]` | All jobs this module registered. Without `module` all. |
| `positions(target)` | Promise `Position[]` | Current employments of the character. `target` is a `player` or a `characterId`. |
| `onDuty(player, jobId)` | `boolean` | Whether the player is on duty in this job. |
| `toggleDuty(player, jobId)` | Promise `boolean` | Clocks in or out. `true` if on duty afterwards. |
| `hire(characterId, jobId, grade, context)` | Promise | Hires the character. |
| `setGrade(characterId, jobId, grade, context)` | Promise | Changes the grade of a current employment. |
| `dismiss(characterId, jobId, context)` | Promise | Ends the employment. |

Argument of `register`:

- `id`
- `module`
- `name`
- `grades`
- `grades[].grade`
- `grades[].name`
- `grades[].salary`
- `grades[].canManage` (this grade may hire others)
- `payIntervalMs`

| Shape | Name |
| --- | --- |
| `Job` | `id`, `module`, `name`, `grades: [{ grade, name, salary }]` |
| `Position` | `job` (the job id), `grade` number, `primary` boolean, `characterId` number |
| `context` of `hire`, `setGrade`, `dismiss` | `module`, `reason` |

`hire`, `setGrade` and `dismiss` fire `rw:jobs:changed`, every paid salary `rw:jobs:paid`. `positions` can contain jobs no module has registered right now; `get(id)` is then `null`. Job ids: section 8.

### spells

| Name | Returns | Meaning |
| --- | --- | --- |
| `isLocked(player)` | `boolean` | Whether any lock stops the player from casting. |
| `lock(player, { module, id, reason })` | `boolean` | Locks casting and aiming. `true` if something changed. |
| `unlock(player, module, id)` | `boolean` | Releases exactly this lock. |
| `bonusLoadouts(player)` | Promise number or `null` | The character's own number of extra spell sets (0 to 3), `null` if nothing is set. |
| `loadout(player)` | Promise list or `null` | The four spell sets with four slots each, `null` if nothing is stored yet. |
| `setLoadout(player, sets, { module, reason })` | Promise `boolean` | Writes the whole loadout. |
| `registerRule({ id, module, priority, spells, bonusLoadouts, group })` | function to unregister | Allows all characters of the group `group` the spells in `spells` (list of catalogue names) and gives them `bonusLoadouts` extra sets. |
| `grant(player, name, { module, reason })` | Promise `boolean` | Grants the active character the spell for good. |
| `revoke(player, name, { module, reason })` | Promise `boolean` | Takes a personal grant away. |
| `missing(player, names)` | Promise list of names | The names not personally granted to the active character. |

| Argument field | Name |
| --- | --- |
| lock, grant, revoke, setLoadout | `module`, `id`, `reason` |
| registerRule | `id`, `module`, `priority`, `spells`, `bonusLoadouts`, `group` |

Loadout: list of four sets, each a list of four slots. A slot is `null` or text like `native:<SpellName>` (passed through).

### inventory

| Name | Returns | Meaning |
| --- | --- | --- |
| `knows(item)` | `boolean` | Whether the game's catalogue has the item id. |
| `has(player, item)` | `boolean` | Whether the character holds the item right now. |
| `give(player, item, amount)` | Promise `boolean` | Puts the item into the inventory. |
| `take(player, item, amount)` | Promise `boolean` | Takes it out again. |

rw-school and rw-combat pass a fourth argument `{ module, reason }`. The bridge ignores it.

For items of the game:

| Function | Returns | Meaning |
| --- | --- | --- |
| `count(player, item)` | number | How many of the item the character holds right now. |
| `swap(player, { take, give })` | Promise `boolean` | Takes and gives several items in one step. Both are lists of `{ item, amount }` and optional. Either everything happens or nothing: `false` if something is missing, rejects on any other error. Does not check the stack limits of the game and does not know registered ids. |

For everything that can change hands:

| Function | Returns | Meaning |
| --- | --- | --- |
| `list(player)` | Promise list of `{ item, name, category, limit, amount }` | Everything tradable the active character carries, each item once. Leaves out galleons, equipment, single pieces with a variation and items somebody is wearing. Rejects without an active character. |
| `describe(item)` | `{ item, name, category, limit }` or `null` | The same facts about one item. Accepts any upper or lower case, `item` in the answer is the id to go on with. `null` for unknown and for untradable items. |
| `search(text, most)` | list of the same facts | Tradable items whose id or name contains the text, sorted by name, at most `most`. |

`name` comes from the item catalogue of Foundations, `limit` is the most a character can hold, or `null` if there is no such limit. Registered ids are included, their `limit` is `null`.

Items of a module's own:

| Function | Returns | Meaning |
| --- | --- | --- |
| `register({ id, module, name, text, category, weight, maxStack, run })` | function to unregister | Registers an item the game does not have at the Foundations inventory, usable and used up on use. `id` is 1 to 64 characters of lower-case letters, digits, `:`, `_` and `-`. `run(player)` is called when a player uses the item from the Foundations inventory; if it throws, the item is not used up. Throws if another module owns the id. |

`give`, `take` and `count` accept a registered id as well and then work on the Foundations inventory of the character. `count` answers with a Promise number for a registered id, so use it with `await`. `knows` and `has` only look at the game's own catalogue and inventory and answer `false` for a registered id.

### world

| Name | Returns | Meaning |
| --- | --- | --- |
| `registerSpot({ id, module, name, text, place, radius, world, priority, character, run })` | function to unregister | Spot in the world that can be used with F. `run(player)` is called on use. |
| `setMarker({ id, module, name, place, audience, showOnHud })` | Promise text | Sets or changes a permanent marker. Returns the marker key for `Blips.setRoute` in the client. |
| `removeMarker(id, module)` | `boolean` | Removes the marker. |
| `registerSpawn({ id, module, name, text, place })` | function to unregister | Place offered in the choice on entering the world. |
| `send(player, { id, name, place })` | Promise | Brings the player there with a loading screen. Resolves when the journey has started. |

| Argument field | Name |
| --- | --- |
| registerSpot | `id` |
| | `module` |
| | `name` |
| | `text` |
| | `place` |
| | `place.area` |
| | `place.yaw` |
| | `radius` (centimetres) |
| | `world` (optional, whole number: the virtual world in which the spot can be used) |
| | `priority` (optional number: decides between spots in reach of each other, the higher one wins) |
| | `character` (optional) |
| | `character.model` (model id of the game) |
| | `character.name` (name tag, optional) |
| | `run` |
| setMarker | `audience` (list of `player`, without it everybody in the area) |
| | `showOnHud` |
| registerSpawn, send | `id`, `module`, `name`, `text`, `place` |

The `id` of a spot and of a spawn is unique across all modules, the `id` of a marker within the module. Spawn ids: 1 to 32 characters of lower-case letters, digits, `_` and `-`, not `last`. After the arrival `rw:character:ready` fires again.

### pvp

| Name | Returns | Meaning |
| --- | --- | --- |
| `registerRule({ id, module, priority, decide })` | function to unregister | `decide(hit)` runs on every hit and answers at once, without `await`. Higher `priority` decides first. |
| `isOpen()` | `boolean` | Whether all players can hit each other right now. |
| `setOpen(on, { module, reason })` | `boolean` | Switches that for the whole server. `true` if something changed. |

`hit`, passed to `decide`:

- `attacker` (player number)
- `victim` (player number)
- `spell` text
- `damage` number

`decide` returns `true` (allow), `false` (drop), `undefined` (leave it to the next rule) or a verdict:

- `allow`
- `damage`
- `minHealth`

Every verdict field is optional.

### admin

`actor` is always the acting staff member, `target` a `player` or a player number.

| Name | Returns | Meaning |
| --- | --- | --- |
| `list(actor)` | Promise `Entry[]` | All logged-in players. |
| `entry(actor, target)` | Promise `Entry` | One player. |
| `isNoclip(player)` | `boolean` | Whether the player is in noclip. |
| `toggleNoclip(actor, reason)` | Promise `boolean` | Toggles the actor's own noclip. `true` if it is on afterwards. |
| `goTo(actor, target, reason)` | Promise | Brings `actor` to `target`. |
| `bring(actor, target, reason)` | Promise | Brings `target` to `actor`. |
| `freeze(actor, target, reason)` | Promise `boolean` | Holds `target` in place. `false` if the game refuses. |
| `unfreeze(actor, target, reason)` | Promise `boolean` | Releases `target`. |
| `kick(actor, target, reason)` | Promise | Disconnects `target`. |
| `warn(actor, target, reason)` | Promise | Warns the player account of `target`. |
| `warnings(actor, target)` | Promise `[{ at, reason }]` | Warnings of the player account, newest first. |
| `ban(actor, target, reason, hours)` | Promise | Bans the player account and disconnects `target`. `hours` 0 means for good. |
| `environment(actor)` | Promise `{ hour, minute, weather }` or `null` | Time and weather of the world. |
| `setTime(actor, hour, minute, reason)` | Promise | Sets the time of the world. |
| `setWeather(actor, weather, reason)` | Promise | Sets the weather, `weather` is the game's id. |
| `resetEnvironment(actor, reason)` | Promise | Resets time and weather. |
| `history(actor, limit, accountId)` | Promise `Line[]` | Latest actions from the Foundations log, at most 200. With `accountId` only those against this player account. `[]` if `actor` may not see the log. |

`Entry`:

- `number` (player number)
- `nickname` text
- `account` (`Account`)
- `account.launcherId`
- `account.isVerified`
- `character` (`Character` or `null`)
- `area` text
- `region` text
- `frozen` boolean
- `dead` boolean

`Line`:

- `at` (milliseconds)
- `action` text
- `actorCharacterId`
- `actorAccountId`
- `targetCharacterId`
- `targetAccountId`
- `reason` text
- `error` text
- `hasFailed` boolean

| Shape | Name |
| --- | --- |
| row of `warnings` | `at`, `reason` |
| result of `environment` | `hour`, `minute`, `weather` |

`action` in a `Line`:

| Foundations | Name |
| --- | --- |
| `player.goto` | `go-to` |
| `player.bring` | `bring` |
| `player.freeze` | `freeze` |
| `player.release` | `unfreeze` |
| `player.revive` | `revive` |
| `player.kick` | `kick` |
| `player.noclip.enable` | `noclip-on` |
| `player.noclip.disable` | `noclip-off` |
| `moderation.warn` | `warn` |
| `moderation.ban` | `ban` |
| `moderation.unban` | `unban` |
| `environment.time` | `set-time` |
| `environment.weather` | `set-weather` |
| `environment.reset` | `reset-environment` |

Actions the bridge does not know keep the Foundations name. Error codes: section 5.

### emotes

| Name | Returns | Meaning |
| --- | --- | --- |
| `list()` | `string[]` | Names of all emotes the server offers, sorted. These are the alias names of Foundations. |
| `play(player, name)` | Promise `boolean` | Plays the emote. `false` if there is no emote of that name. |
| `stop(player)` | `boolean` | Stops the player's running emote. |
| `favorites(player)` | Promise `string[]` | Names of the player's favourites in the order they were marked. The first eight fill the emote wheel of the game. |
| `toggleFavorite(player, name)` | Promise `string[]` | Marks or unmarks a favourite, returns the new list. An unknown name changes nothing. |

The favourites are those of Foundations, per player account. Foundations stores animation paths in two spellings; the bridge reads both and writes the short one, so the page of Foundations shows the same stars. A favourite without an alias name, which only staff can mark on that page, is left out of `favorites`, but it still takes a place on the wheel of that person.

### discord (rw-discord)

| Name | Returns | Meaning |
| --- | --- | --- |
| `get(accountId, fresh)` | Promise list of role ids | Staff roles of the Discord account linked to this launcher id (`Account.launcherId`, 32 hex characters). At most 8. `[]` for an invalid id. With `fresh` true the bot is asked again, otherwise the answer from the join check is reused. |

The list holds role ids as in section 7. Which names the bot may use is described in [Discord bridge](discord-bridge.md).

### keys

| Name | Returns | Meaning |
| --- | --- | --- |
| `list()` | `[[key, text], …]` | The key list of the handbook: `key` is a key name for `Key.getLabel` or free text (`"Alt + Scroll"`), `text` what the key does, already in the server's language. A fresh copy on every call. |

### downed

| Name | Returns | Meaning |
| --- | --- | --- |
| `is(characterId)` | `boolean` | Whether this character lies unconscious right now. |
| `isWeak(characterId)` | `boolean` | Whether this character is still weakened after getting up. `false` while unconscious. |
| `revive(player, context)` | `boolean` | Gets an unconscious player up at full health. `false` if the player was not down. Fires `rw:combat:revived` with `via: "staff"`. |
| `knockOut(player, context)` | `boolean` | Lets the active character fall unconscious, with the same consequences as after a lost fight. `false` without a character or if the player is already down. Fires `rw:combat:downed` with `attacker: null`. |

`context`: `{ module, reason }`, written to the log.

### school

| Name | Returns | Meaning |
| --- | --- | --- |
| `year(characterId)` | Promise number or `null` | Year of the character, 1 to 7, `8` after graduation, `null` without a school record. |
| `knows(characterId, topic)` | Promise `boolean` | Whether the character has learned the topic. `topic` is a topic id. |
| `learned(characterId)` | Promise list of topic ids | Everything the character has learned. |
| `teaches(characterId, subject)` | Promise `boolean` | Whether the character may teach the subject. `subject` is a subject id. |
| `calendar()` | `Calendar` | The school calendar at this moment. |
| `inClass(characterId)` | `boolean` | Whether the character teaches a running lesson, or is enrolled in one and was near at the last tick. |
| `subjects(year)` | `[{ id, name, isCompulsory, isSecret }]` | The subjects taught in this year, without `year` all of them. |
| `grades()` | list of texts | The grades from the settings `exam.grades`, best first. |
| `file(character)` | Promise `{ year, years, isGraduated, topics, subjects }` | What the staff sees about a character: `topics` as `[{ id, name, subject, year, isLearned }]`, `subjects` as `[{ id, name, isTaught }]`. |
| `setYear(player, characterId, year)` | Promise `{ text }` or `{ error }` | Puts the character into this year, also after graduation. |
| `setTopic(player, characterId, topic, on)` | Promise `{ text }` or `{ error }` | Gives or takes a learned topic, with everything that hangs on it, a spell for example. |
| `setTeaching(player, characterId, subject, on)` | Promise `{ text }` or `{ error }` | Allows or forbids the character to teach the subject. |
| `running()` | list of `{ id, subject, year, room }` | The lessons under way, without secret subjects. |
| `rooms()` | list of `{ id, name }` | The rooms from the settings. |
| `next(characterId)` | Promise `{ subject, topic, at, room }` or `null` | The next or running lesson the character teaches or is enrolled in. `subject` and `topic` are names, `at` is the start in milliseconds. Secret subjects come without `topic`. |

The three setters check the permission `school` of `player` themselves and need `player` to have an active character. They are the same steps as on the staff page of the schoolbook.

`Calendar`:

| Name | Meaning |
| --- | --- |
| `schoolYear` | number of the school year from 1, `0` before the first one |
| `term` | `1` or `2`, `0` before the first school year |
| `week` | week within the school year from 1, `0` before the first school year |
| `weeks` | length of a school year in weeks |
| `examWeek` | boolean |
| `start` | start of the school year, milliseconds |
| `end` | end of the school year, milliseconds |
| `termEnd` | end of the first term, milliseconds |
| `examStart` | start of the exam week, milliseconds |

Topic ids and subject ids are content of the school settings, see [rw-school](modules/school.md).

### chronicle (rw-chronicle)

| Function | Returns | Meaning |
| --- | --- | --- |
| `add(characterId, { module, kind, key, values, at, mark, routine, visibility })` | Promise id or `null` | Writes an entry. `module` is the module whose language file holds `key`. With `mark` the entry exists only once per character. `null` if nothing was written. Rejects on invalid data. |
| `list(characterId, { withPrivate, limit })` | Promise list of entries | Newest first, only public entries unless `withPrivate` is `true`. |
| `milestones(characterId)` | Promise `{ year, hasGraduated, spells, duels, duelsWon, days }` | The counted milestones, `year` is `null` without school. |

Fields of an entry and the names of the values are in [modules/chronicle.md](modules/chronicle.md).

### post (rw-post)

| Function | Returns | Meaning |
| --- | --- | --- |
| `registerCarrier({ id, module, priority, decide })` | function to unregister | Lets another module decide who carries the post. `decide({ characterId, recipientId, kind })` runs for every letter and may return a Promise. It answers with `{ speed, perch }` or nothing, details in [modules/post.md](modules/post.md). |

### alchemy (rw-alchemy)

| Function | Returns | Meaning |
| --- | --- | --- |
| `recipes()` | list of `{ id, name, topic, item, needs, amount, isStrong, price, fallback }` | All recipes in force. `item` is the potion, `needs` a list of `{ id, amount }` with ingredient ids. |
| `ingredients()` | list of `{ id, name, item }` | All ingredients in force. |
| `canBrew(player, recipeId)` | Promise `boolean` | Whether the character knows the recipe, has the job for it and carries the ingredients. |
| `stock(item)` | Promise number | How many of the potion stand on all shelves together. |

Settings and rules are in [modules/alchemy.md](modules/alchemy.md).

### needs (rw-needs)

| Function | Returns | Meaning |
| --- | --- | --- |
| `get(player)` | `Needs` or `null` | Hunger and thirst of the character the player plays, `null` without a character or before the values are loaded. Answers at once. |
| `feed(player, { hunger, thirst, reason })` | `Needs` or `null` | Adds to hunger and thirst, both optional, negative numbers take away. The result stays between the floor of the settings and 100. `reason` is a short word of the caller and is passed on in `rw:needs:changed`. |

`Needs`: `{ hunger, thirst, state, hungry, thirsty, fedUntil }`. `hunger` and `thirst` are whole numbers from 0 to 100, 100 is full. `state` is `"fed"`, `"normal"` or `"low"`. `hungry` and `thirsty` say which of the two is low. `fedUntil` is the time in milliseconds until which a shared meal keeps the character fed, `0` without one. Settings and rules are in [modules/needs.md](modules/needs.md).

### housepoints (rw-housepoints)

| Function | Returns | Meaning |
| --- | --- | --- |
| `award(characterId, amount, { module, actor, reason, reference })` | Promise `boolean` | Books house points for the house of this character, a negative `amount` deducts. `false` if the character has no house. `actor` is the acting player and may be missing. `reference` is unique for the award, as at `house.award`. Fires `rw:housepoints:awarded`. |

It does not ask for permissions, knows no cap and writes nothing into the chat; that is up to the caller. Whoever awards to a house without a character uses `house.award`.

### curfew (rw-curfew)

| Function | Returns | Meaning |
| --- | --- | --- |
| `isOn()` | `boolean` | Whether it is curfew right now. |
| `since()` | number | When the current night began, in milliseconds. Outside curfew the start of the last night, `0` before rw-curfew is ready. |
| `isCatcher(player)` | `boolean` | Whether this player may catch right now: only during curfew, by the settings `catchers` of rw-curfew, a job only on duty. |

### paper (rw-paper)

| Function | Returns | Meaning |
| --- | --- | --- |
| `roleOf(characterId)` | text | Role in the newspaper office, `"chief"` for the editor in chief, `""` for nobody of the office. |
| `appoint(player, characterId)` | Promise `{ text }` or `{ error }` | Makes the character editor in chief. The character has to be in the game. Whoever held the post before loses it. |
| `dismiss(player, characterId)` | Promise `{ text }` or `{ error }` | Takes the post away again. |

Both check the permission of rw-paper for `player` themselves and need `player` to have an active character.

### library (rw-library)

Only about the long books with chapters. `book` is the id of a book, `chapter` counts from 0.

| Function | Returns | Meaning |
| --- | --- | --- |
| `books(filter)` | list of books | All long books, or those that match `{ kind, subject, year, hasQuestions }`. |
| `book(id)` | `{ id, kind, subject, year, title, author, about, chapters: [{ title, questions }] }` or `null` | One book, also if it stands on no shelf. `questions` is a number. |
| `isRead(characterId, book, chapter)` | Promise `boolean` | Whether the character has read the chapter. |
| `questions(book, chapter)` | `[{ ask, answers }]` | The questions about a chapter, without the right answers. |
| `check(book, chapter, picks)` | `[boolean]` | One answer for each question. |
| `open(player, book, chapter)` | Promise `boolean` | Opens the reader on this one book. Fires `rw:library:closed` with `source: "task"` when it closes. |

The format of the books is in [modules/library-books.md](modules/library-books.md).

### homework (rw-homework)

| Function | Returns | Meaning |
| --- | --- | --- |
| `results(schoolYear, characterId = 0)` | Promise `[{ characterId, subject, year, grades, missed }]` | One entry per character, subject and class. `grades` holds the grades of all pieces that count, `missed` the number of pieces not handed in. `0` means all characters. |

rw-school uses it for the reports: homework can move an exam grade, by the settings `homework.weight`, `homework.maxSteps` and `homework.least` of rw-school.

### rumors (rw-rumors)

| Function | Returns | Meaning |
| --- | --- | --- |
| `suspension(account)` | Promise `{ reason, until }` or `null` | The writing ban of a player account, `until` in milliseconds. `account` is the `Account` id from `characters`. |

A module in which players write asks for it before it accepts a text. rw-paper does.

### societies (rw-societies)

| Function | Returns | Meaning |
| --- | --- | --- |
| `of(characterId)` | list of `{ id, name }` | The societies this character belongs to. Membership is secret: never show the answer to anybody but the character itself. |

### display (rw-display)

Server part `offer`, client parts `open`, `update`, `settle`, `close` and `isOpen`. Described in [modules/display.md](modules/display.md).

### permissions

| Name | Returns | Meaning |
| --- | --- | --- |
| `roles(player)` | Promise `[{ id, name }]` | Staff roles of the player. `[]` without a verified account. |
| `of(player)` | Promise list of permission ids | All permissions of the player, sorted, each once. |
| `can(player, permission)` | Promise `boolean` | Whether the player has the permission. |
| `all()` | `[{ id, name, permissions }]` | All roles with their permissions. |

| Shape | Name |
| --- | --- |
| row of `roles` | `id` (role id, section 7), `name` (display name in the server's language) |
| row of `all` | `id`, `name`, `permissions` (list of permission ids) |

## 4. Client services

### input

Provided by the client script of `rw-foundations` at the client core.

```js
const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
```

| Name | Returns | Meaning |
| --- | --- | --- |
| `lock(module, id)` | nothing | Takes the control of the character away while a window is open. Throws if the same lock is already held. |
| `release(module, id)` | `boolean` | Releases the lock. `false` if it was not held. |

`module` is the resource name. The `id` belongs to the module alone; no other module uses it. Client services are not listed in the manifest.

### map

No module in this repository provides it. If one does, rw-pause uses it for the entry and the key `map`: `open({ key })` opens the map, `key` is the key that also closes it. Without the service rw-pause opens the map of the game.

## 5. Error codes

`err.code` of errors from `money` and `admin`. The original error is in `err.cause`. All other errors arrive unchanged with a code starting with `HMP_`; modules do not evaluate those.

| Foundations | Name |
| --- | --- |
| `HMP_BANK_FUNDS` | `money:insufficient` |
| `HMP_BANK_CASH` | `money:insufficient-cash` |
| `HMP_BANK_BUSY` | `money:busy` |
| `HMP_BANK_ACCESS` | `money:no-access` |
| `HMP_BANK_ACCOUNT` | `money:no-account` |
| `HMP_ADMIN_FORBIDDEN` | `admin:forbidden` |
| `HMP_ADMIN_PLAYER_NOT_FOUND`, `HMP_ADMIN_SESSION_MISSING` | `admin:not-found` |
| `HMP_ADMIN_SELF_TARGET` | `admin:self` |
| `HMP_ADMIN_WORLD_MISMATCH` | `admin:other-world` |
| `HMP_ADMIN_AREA_MISMATCH` | `admin:other-area` |
| `HMP_ADMIN_LOCATION_UNAVAILABLE` | `admin:loading` |
| `HMP_ADMIN_TELEPORT_REJECTED` | `admin:travel-rejected` |
| `HMP_ADMIN_TELEPORT_TIMEOUT` | `admin:travel-timeout` |
| `HMP_ADMIN_TELEPORT_FAILED` | `admin:travel-failed` |
| `HMP_ADMIN_PLAYER_DISCONNECTED` | `admin:disconnected` |
| `HMP_ADMIN_ACTION_UNAVAILABLE` | `admin:unavailable` |
| `HMP_ADMIN_UNVERIFIED_BAN` | `admin:ban-unverified` |
| `HMP_ADMIN_ENVIRONMENT_REJECTED` | `admin:environment-rejected` |

Users of the codes: rw-bank (all five `money:*`), rw-panel (all `admin:*` and `money:insufficient`).

## 6. Shared events

All run on the server through `Events.on(name, run)`.

| Name | Emitted by | Payload |
| --- | --- | --- |
| `rw:session:ready` | rw-foundations (`characters`) | `Session`, `character` is `null` |
| `rw:session:gone` | rw-foundations (`characters`) | `Session`, `character` is `null` |
| `rw:character:ready` | rw-foundations (`characters`) | `{ player, character }` |
| `rw:character:gone` | rw-foundations (`characters`) | `{ player, character }` |
| `rw:groups:changed` | rw-foundations (`groups`) | `{ scope, id, group, grade }` |
| `rw:house:changed` | rw-foundations (`house`) | `{ player, characterId, house, previous }` |
| `rw:jobs:changed` | rw-foundations (`jobs`) | `{ characterId, job, grade }` |
| `rw:jobs:paid` | rw-foundations (`jobs`) | `{ characterId, job, amount }` |
| `rw:money:account` | rw-foundations (`money`) | `{ transaction }` |
| `rw:school:learned` | rw-school | `{ characterId, topic, kind, subject, via }` |
| `rw:school:promoted` | rw-school | `{ characterId, year, graduated, promoted }` |
| `rw:school:yearEnd` | rw-school | `{ schoolYear }` |
| `rw:combat:downed` | rw-combat | `{ victim, attacker }` |
| `rw:combat:revived` | rw-combat | `{ characterId, via, helper }` |
| `rw:arrival:wand` | rw-arrival | `{ characterId }` |
| `rw:arrival:sorted` | rw-arrival | `{ characterId, house, wish, isWish }` |
| `rw:duel:ended` | rw-duel | `{ a, b, outcome, winner, loser, seconds }` |
| `rw:chronicle:added` | rw-chronicle | `{ characterId, id, module, kind, key, values, at, visibility, schoolYear, year }`, `values` is empty for a private entry |
| `rw:needs:changed` | rw-needs | `{ player, characterId, hunger, thirst, state, hungry, thirsty, fedUntil, reason }`, when a whole number or the state changes and once after loading |
| `rw:needs:state` | rw-needs | `{ player, characterId, state, previous }`, only when the state changes |
| `rw:post:sent` | rw-post | `{ id, kind, sender, recipient }` |
| `rw:post:delivered` | rw-post | `{ id, kind, sender, recipient }` |
| `rw:post:read` | rw-post | `{ id, kind, sender, recipient }` |
| `rw:post:howler` | rw-post | `{ id, sender, recipient, heardBy }` |
| `rw:post:reported` | rw-post | `{ id, letter, kind, sender, recipient }` |
| `rw:alchemy:gathered` | rw-alchemy | `{ characterId, ingredient, item, amount, place }` |
| `rw:alchemy:brewed` | rw-alchemy | `{ characterId, recipe, item, amount, quality }`, on bottling |
| `rw:alchemy:spoiled` | rw-alchemy | `{ characterId, recipe }` |
| `rw:alchemy:sold` | rw-alchemy | `{ sellerId, buyerId, item, amount, price, via }`, `price` is the total, id `0` is the shop, `via` is `hand`, `shelf` or `shop` |
| `rw:alchemy:used` | rw-alchemy | `{ characterId, recipe, item, remaining }` |
| `rw:housepoints:awarded` | rw-housepoints | `{ characterId, house, amount, reason, by }`, `amount` is negative for a deduction, `by` is the `characterId` of the acting character or `null` |
| `rw:curfew:started` | rw-curfew | `{ at }` |
| `rw:curfew:ended` | rw-curfew | `{ at }` |
| `rw:curfew:caught` | rw-curfew | `{ characterId, catcherId, role, house, points, count }`, `points` is what was really charged |
| `rw:trade:exchanged` | rw-trade | `{ dealId, sides: [{ characterId, coins, goods: [{ item, amount }] }] }`, each side with what it gave |
| `rw:trade:sold` | rw-trade | `{ saleId, counterId, sellerId, buyerId, item, amount, price, fee, paidFrom }` |
| `rw:travel:arrived` | rw-travel | `{ journeyId, characterId, kind, from: { id, title }, to: { id, title }, price }`, `kind` is `floo` or `carriage` |
| `rw:pranks:wentOff` | rw-pranks | `{ prankId, characterId, good, victims }`, `victims` is a list of character ids; names the prankster |
| `rw:pranks:escaped` | rw-pranks | `{ characterId, prankId, good, victims, reputation }`, `victims` is a number |
| `rw:pranks:caught` | rw-pranks | `{ characterId, catcherId, role, house, points, count, hasDetention }` |
| `rw:pranks:detentionDone` | rw-pranks | `{ characterId }` |
| `rw:pets:adopted` | rw-pets | `{ characterId, petId, kind, via }`, `via` is `shop` or `gift` |
| `rw:pets:left` | rw-pets | `{ characterId, petId, kind, via }` |
| `rw:pets:fed` | rw-pets | `{ characterId, petId, kind, item }` |
| `rw:pets:hungry` | rw-pets | `{ characterId, petId, kind, mood }`, on every change downwards, `mood` is `hungry` or `starving` |
| `rw:library:sitting` | rw-library | `{ characterId, book, step, outcome }`, `outcome` is `passed`, `failed` or `left` |
| `rw:library:finished` | rw-library | `{ characterId, book, kind, step, spell }`, also for ordinary books; for a long book once all chapters are read, with `kind: "open"`, `step: 0` and `spell: ""` |
| `rw:library:noise` | rw-library | `{ shelfId, area, heardBy }`, deliberately without the character |
| `rw:library:chapter` | rw-library | `{ characterId, book, chapter, kind, subject, year }`, once per character and chapter |
| `rw:library:closed` | rw-library | `{ characterId, source, book, chapter }`, `source` is `shelf`, `own` or `task` (opened by the service), `book` and `chapter` are `null` if none was open |
| `rw:school:attended` | rw-school | `{ lessonId, characterId, teacherId, subject, topic, kind, minutes }` |
| `rw:club:evening` | rw-club | `{ tournamentId, title, winner, characterIds }`, `winner` is a character id or `null` |
| `rw:homework:set` | rw-homework | `{ taskId, teacherId, subject, year, book, chapter, dueAt }` |
| `rw:homework:done` | rw-homework | `{ characterId, taskId, subject, year, book, chapter, grade, hasEssay }`, `grade` is `null` as long as an essay waits for its grade |
| `rw:homework:detention` | rw-homework | `{ characterId, teacherId, taskId, reason }` |
| `rw:housing:rented` | rw-housing | `{ characterId, lodgingId, tenancyId, title, rent }` |
| `rw:housing:ended` | rw-housing | `{ characterId, lodgingId, tenancyId, reason }`, `reason` is `left`, `arrears` or `evicted` |
| `rw:paper:published` | rw-paper | `{ issueId, number, name, motto, dateline, publishedAt, articles }`, details in [modules/paper.md](modules/paper.md); never the author behind a pen name |
| `rw:paper:retracted` | rw-paper | `{ scope, issueId, number, articleId, at }`, `scope` is `issue` or `article` |
| `rw:rumors:started` | rw-rumors | `{ id }` |
| `rw:rumors:famous` | rw-rumors | `{ id, listeners }` |
| `rw:rumors:pinned` | rw-rumors | `{ id, boardId }` |
| `rw:rumors:confiscated` | rw-rumors | `{ id, boardId, characterId }`, the character who tore the notice off |
| `rw:rumors:reported` | rw-rumors | `{ id, kind }` |
| `rw:rumors:removed` | rw-rumors | `{ id, kind }` |

rw-societies and rw-housetasks fire no shared event. The events of rw-rumors deliberately do not name an author.

Payload fields:

| Event | Name | Meaning |
| --- | --- | --- |
| `rw:session:ready`, `rw:session:gone` | `player` | |
| | `account` | `Account` with `id`, `launcherId`, `isVerified` |
| | `character` | always `null` here |
| `rw:character:ready`, `rw:character:gone` | `player` | |
| | `character` | `Character` with `id`, `name` |
| `rw:groups:changed` | `scope` | `"account"` (`id` is the player account id), `"character"` (`id` is the `characterId`) |
| | `id` | |
| | `group` | |
| | `grade` | `null` if the group was removed |
| `rw:house:changed` | `player` | `null` if the character is offline |
| | `characterId` | |
| | `house` | `null` if the character has no house any more |
| | `previous` | the house before or `null` |
| `rw:jobs:changed` | `characterId` | |
| | `job` | job id |
| | `grade` | `null` after a dismissal |
| `rw:jobs:paid` | `characterId` | |
| | `job` | |
| | `amount` | |
| `rw:money:account` | `transaction` | `Transaction` as in `money`; `fromAccount` and `toAccount` name the bank accounts |
| `rw:school:learned` | `characterId` | |
| | `topic` | topic id |
| | `kind` | `"spell"`, `"recipe"`, `"knowledge"`, `"flight"` |
| | `subject` | subject id |
| | `via` | `"lesson"`, `"selfStudy"`, `"staff"` |
| `rw:school:promoted` | `characterId` | |
| | `year` | the year that applies from now on |
| | `graduated` | boolean |
| | `promoted` | boolean, `false` if the character repeats the year |
| `rw:school:yearEnd` | `schoolYear` | number of the school year that ended |
| `rw:combat:downed` | `victim` | `characterId` of the unconscious character |
| | `attacker` | `characterId` of the winner or `null` |
| `rw:combat:revived` | `characterId` | |
| | `via` | `"staff"`, `"hospital-wing"`, `"helped"` |
| | `helper` | `characterId` of the helper with `via: "helped"`, otherwise `null` |
| `rw:arrival:sorted` | `house` | the house the character got |
| | `wish` | the house the player asked for |
| | `isWish` | boolean, whether both are the same |
| `rw:duel:ended` | `a`, `b` | `characterId` of the challenger and of the challenged character |
| | `outcome` | `"win"`, `"forfeit"` or `"draw"` |
| | `winner`, `loser` | `characterId`, both `null` in a draw |
| | `seconds` | length of the duel without the countdown |

When they fire:

- `rw:session:ready`: a player is logged in, no character chosen yet. `rw:session:gone`: the session has ended; `characters.session(player)` is already `null`.
- `rw:character:ready`: the character stands in the world, after choosing the spawn and after every `world.send`. Can fire several times for the same character. It does not fire for players who are already there when a module starts; the module gets those from `characters.sessions()`. `rw:character:gone`: the character is put away, on switching or disconnecting.
- `rw:jobs:changed` fires on hiring, on a changed grade and on dismissal.
- `rw:arrival:wand` fires when the wand is paid at Ollivander's. `rw:arrival:sorted` fires right after the hat has set the house, so `rw:house:changed` belongs to the same moment. It does not fire for a character who already had a house.
- `rw:duel:ended` fires only for duels that were really fought: not for one given up during the countdown, and not for one that was broken off (distance, disconnect, death, fault).
- `rw:money:account` fires for every completed transaction, deposit and withdrawal. Cash in the pouch changes without it; listen to `playerInventoryUpdated` for that.
- `rw:housepoints:awarded` fires for points that go through the service `housepoints`, for example for tournaments of rw-club, good homework of rw-homework and deductions of rw-curfew and rw-pranks. `/housepoints`, rw-panel and rw-housetasks award to a house without a character and do not fire it.
- `rw:school:attended` fires at the end of a lesson, once for each participant who was there long enough, not for exams and not for a lesson that was too short to count.
- `rw:club:evening` fires when a tournament has a result, not when it is cancelled. `characterIds` are all who were signed up.
- `rw:homework:done` fires when a piece is handed in.
- `rw:curfew:caught` fires after the points are charged.
- A handler catches its own errors. Otherwise the error runs back into the call that fired the event.

Listeners: `rw:session:*` and `rw:character:*` in almost every module; `rw:groups:changed` in rw-panel, rw-chronicle, rw-curfew, rw-pranks and rw-pets; `rw:house:changed` in rw-hud, rw-chronicle, rw-club, rw-curfew and rw-pranks; `rw:money:account` and `rw:needs:changed` in rw-hud; `rw:jobs:changed` and `rw:jobs:paid` in rw-jobs and rw-chronicle, `rw:jobs:changed` also in rw-curfew and rw-pranks; `rw:combat:downed` also in rw-pranks and rw-pets, `rw:combat:revived` also in rw-pets; `rw:post:sent` and `rw:post:delivered` in rw-pets; `rw:duel:ended` also in rw-club, `rw:school:promoted` also in rw-curfew; `rw:school:learned`, `rw:school:promoted`, `rw:combat:*`, `rw:arrival:*`, `rw:duel:ended`, `rw:post:read`, `rw:post:howler`, `rw:alchemy:brewed` and `rw:housepoints:awarded` in rw-chronicle; `rw:library:closed` in rw-homework.

rw-housetasks counts what the houses do and listens to `rw:school:attended`, `rw:school:learned`, `rw:alchemy:brewed`, `rw:alchemy:gathered`, `rw:duel:ended`, `rw:club:evening`, `rw:post:read`, `rw:library:finished`, `rw:homework:done`, `rw:needs:changed`, `rw:pets:fed` and `rw:travel:arrived`, besides `rw:house:changed` and `rw:groups:changed`.

No module in this repository listens to `rw:school:yearEnd`, `rw:chronicle:added`, `rw:needs:state`, the events of rw-curfew, rw-trade, rw-pranks, rw-housing, rw-paper and rw-rumors, `rw:homework:set`, `rw:homework:detention` and the other events of rw-post, rw-alchemy, rw-pets and rw-library.

## 7. Permissions and roles

Defined in `rw-staff/server/permissions.js`. Other modules only ask `permissions.can(player, id)` or read `permissions.of(player)`.

### Permission ids

| Name | Checked by |
| --- | --- |
| `view` | rw-panel (open the panel, every query) |
| `travel` | rw-staff (`/travel`), rw-panel (also "travel there" under Places), rw-societies (goes to the entrance or into the room of a society, setting `permissions.visit`) |
| `noclip` | rw-panel |
| `freeze` | rw-panel |
| `heal` | rw-panel (also food and drink) |
| `warn` | rw-panel, rw-chronicle (removes an entry), rw-pets (renames animals of others, setting `permissions.names`), rw-societies (steps in, setting `permissions.act`) |
| `kick` | rw-panel |
| `ban` | rw-panel |
| `house` | rw-panel |
| `prefect` | rw-housepoints (`/prefect`), rw-panel |
| `housepoints` | rw-housepoints, rw-panel |
| `announce` | rw-panel |
| `audit` | rw-panel, rw-housing (inspects a lodging, setting `permissions.inspect`), rw-societies (opens the staff page, setting `permissions.see`) |
| `jobs` | rw-jobs (`/job <who> …`), rw-panel |
| `money` | rw-panel |
| `inventory` | rw-panel (gives items) |
| `appearance` | no module |
| `spells` | no module |
| `environment` | rw-panel |
| `world` | rw-panel (knocks a character out), rw-bank (`/bank set`), rw-arrival (`/arrival`), rw-combat (`/hospitalwing`), rw-needs (`/table`), rw-alchemy (`/alchemy`, places in the satchel), rw-curfew (`/curfew here`), rw-trade (`/shop manage`, setting `permission`), rw-travel (`/floo manage`, `/carriage manage`, setting `permission`), rw-pranks (`/pranks manage`, setting `staff.permission`), rw-pets (`/pet manage`, setting `permissions.shops`), rw-library (`/library manage`, setting `permissions.shelves`), rw-housing (`/lodging manage`, setting `permissions.manage`), rw-rumors (notice boards, setting `permissions.boards`), rw-paper (`/paper manage`, setting `permissions.stands`) |
| `school` | rw-school (staff actions), rw-panel (year, topics, subjects, editor in chief), rw-club (leads club evenings, setting `leaders.permission`), rw-library (reading traces, setting `permissions.traces`), rw-homework (sets and grades in every subject, setting `permission`), rw-housetasks (draws a new task, setting `permission`), rw-paper (appoints the editor in chief, setting `permissions.chief`) |
| `restart` | rw-hud (`/restart`), rw-panel |
| `staff` | rw-panel (settings, only `lead`) |
| `reconcile` | no module |
| `letters` | rw-post (reported letters, suspensions from the owl post), rw-rumors (reports, all texts, writing bans, setting `permissions.texts`), rw-paper (all texts, retractions, setting `permissions.texts`) |

### Role ids

| Role | Group, grade | Permissions |
| --- | --- | --- |
| `support` | `admin` 1 | `view`, `travel`, `noclip`, `freeze`, `heal`, `warn`, `kick` |
| `moderation` | `admin` 2 | support plus `ban`, `house`, `prefect`, `housepoints`, `announce`, `audit`, `letters` |
| `administration` | `admin` 3 | moderation plus `jobs`, `money`, `inventory`, `appearance`, `spells`, `environment`, `world`, `school`, `restart` |
| `lead` | `admin` 4 | administration plus `staff`, `reconcile` |
| `gamemaster` | `gamemaster` 1 | `view`, `travel`, `noclip`, `heal`, `housepoints`, `announce`, `environment`, `jobs`, `school` |
| `development` | `developer` 1 | `view`, `travel`, `noclip`, `environment`, `world`, `restart`, `audit` |

The display names of the roles are in the language files of rw-staff, keys `roles.<id>`. How a Discord role becomes one of these roles is described in [Discord bridge](discord-bridge.md) and [rw-staff](modules/staff.md).

## 8. Groups, jobs, houses

### Group keys

Groups live in Foundations (`hmp_account_groups`, `hmp_character_groups`).

| Name | On | Set by | Read by |
| --- | --- | --- | --- |
| `admin` | player account | rw-staff | rw-staff, Foundations (`hmp-admin`, `hmp-houses`) |
| `gamemaster` | player account | rw-staff | rw-staff, Foundations (`hmp-admin`, `hmp-houses`) |
| `developer` | player account | rw-staff | rw-staff, Foundations (`hmp-admin`) |
| `teacher` | character, grade 1 | rw-jobs (mirrors the job `teacher`) | rw-housepoints, rw-bank (no pocket money), rw-curfew, rw-pranks, rw-library (only without the service `curfew`), rw-club, rw-homework and rw-housetasks (setting `exemptGroups`), rw-rumors (setting `boards.wardens`), Foundations (`hmp-houses`) |
| `prefect` | character, grade 1 | rw-housepoints, rw-panel | rw-housepoints, rw-panel, rw-curfew, rw-pranks, rw-library (only without the service `curfew`), rw-rumors (setting `boards.wardens`) |
| `duelist` | character, grade 0, only during a duel | rw-duel | rw-duel (spell rule), rw-club (sees whether a duel is running), rw-travel, rw-pranks, rw-pets, rw-housing, rw-societies |
| `job:<jobId>` | character | Foundations, as long as the character has the job | nobody in Runenwerk |

The fourth argument of `groups.set` and `groups.setAccount` is the caller's module name. rw-staff only touches account groups whose `module` is `"rw-staff"`.

### Job ids

Jobs are content of the settings of rw-jobs. These places use an id by name:

| Name | Used outside the settings |
| --- | --- |
| `teacher` | rw-jobs mirrors this job into the group `teacher` |
| `healer` | rw-combat, setting `healerJob` |
| `alchemist` | |
| `innkeeper` | |
| `caretaker` | rw-curfew, settings `exempt.jobs` and `catchers.jobs`; rw-pranks, setting `catchers.jobs`; rw-library, setting `noise.jobs` (only without the service `curfew`); rw-rumors, setting `boards.wardens.jobs` |

rw-panel reads the jobs of the module named in its setting `jobsFrom` (default `"rw-jobs"`).

### Houses

House ids `gryffindor`, `hufflepuff`, `ravenclaw`, `slytherin` come from Foundations.

## 9. Chat commands

Arguments in angle brackets are values, the other words are typed literally. `<who>` is `me`, a nickname or `#<player number>`.

| Module | Name | Permission |
| --- | --- | --- |
| rw-bank | `/bank` | at a counter |
| rw-bank | `/bank set <name>` | `world` |
| rw-bank | `/bank remove <name>` | `world` |
| rw-bank | `/bank list` | `world` |
| rw-jobs | `/duty [job]` | |
| rw-jobs | `/job` | |
| rw-jobs | `/job <who> <job> <grade>` | `jobs` |
| rw-jobs | `/job <who> <job> off` | `jobs` |
| rw-duel | `/duel [name or #number]` | |
| rw-duel | `/accept` | |
| rw-duel | `/decline` | |
| rw-duel | `/forfeit` | |
| rw-arrival | `/arrival` | `world` |
| rw-arrival | `/arrival platform` | `world` |
| rw-arrival | `/arrival ollivander` | `world` |
| rw-arrival | `/arrival hat` | `world` |
| rw-arrival | `/arrival <place> remove` | `world` |
| rw-arrival | `/arrival reset` | `world` |
| rw-arrival | `/wand` | |
| rw-arrival | `/sorting` | |
| rw-handbook | `/help [chapter]`, `/handbook [chapter]` | |
| rw-handbook | `/unstuck` | |
| rw-handbook | `/report <text>` | |
| rw-housepoints | `/housepoints`, `/cup` | |
| rw-housepoints | `/housepoints <house> <number> <reason>`, `/cup <house> <number> <reason>` | `housepoints`, or group `teacher`, or group `prefect` (deduct only) |
| rw-housepoints | `/prefect <who> on` | `prefect` |
| rw-housepoints | `/prefect <who> off` | `prefect` |
| rw-hud | `/restart <minutes> [reason]` | `restart` |
| rw-hud | `/restart cancel` | `restart` |
| rw-combat | `/revive` | |
| rw-combat | `/hospitalwing` | `world` |
| rw-combat | `/hospitalwing set` | `world` |
| rw-combat | `/hospitalwing remove` | `world` |
| rw-combat | `/hospitalwing show` | `world` |
| rw-panel | `/staff`, `/panel` | `view` |
| rw-school | `/school` | |
| rw-chronicle | `/chronicle` | |
| rw-post | `/post` | |
| rw-staff | `/travel [destination]` | `travel` |
| rw-staff | `/role` | |
| rw-staff | `/account` | |
| rw-needs | `/eat` | |
| rw-needs | `/table` | `world` |
| rw-needs | `/table set hall [name]`, `/table set inn [name]` | `world` |
| rw-needs | `/table remove <name>` | `world` |
| rw-needs | `/table list` | `world` |
| rw-alchemy | `/potions` | |
| rw-alchemy | `/alchemy set <kind>`, `/alchemy remove <name>`, `/alchemy list` | `world` |
| rw-club | `/club` | |
| rw-curfew | `/curfew` | |
| rw-curfew | `/curfew catch` | group `teacher` or `prefect`, or the job `caretaker` on duty |
| rw-curfew | `/curfew here` | `world` |
| rw-trade | `/trade` | |
| rw-trade | `/shop` | at a counter |
| rw-trade | `/shop manage` | `world` |
| rw-travel | `/floo` | at a fireplace |
| rw-travel | `/carriage` | at a stop |
| rw-travel | `/floo manage`, `/carriage manage` | `world` |
| rw-pranks | `/pranks` | |
| rw-pranks | `/pranks catch` | group `teacher` or `prefect`, or the job `caretaker` on duty |
| rw-pranks | `/pranks manage` | `world` |
| rw-pets | `/pet`, `/pet call` | |
| rw-pets | `/pet manage` | `world` |
| rw-library | `/library`, `/library list` | |
| rw-library | `/library manage` | `world`, traces `school` |
| rw-homework | `/homework` | |
| rw-housetasks | `/housetask` | |
| rw-housing | `/lodging`, `/lodgings` | |
| rw-housing | `/lodging manage` | `world` or `audit` |
| rw-societies | `/society`, `/society sign` | |
| rw-societies | `/society manage` | `audit` |
| rw-rumors | `/rumors`, `/rumors board` | |
| rw-rumors | `/rumors manage` | `letters` or `world` |
| rw-paper | `/paper`, `/paper archive`, `/paper write` | |
| rw-paper | `/paper desk`, `/paper plan` | editorial office |
| rw-paper | `/paper office` | editorial office, `school` or `letters` |
| rw-paper | `/paper texts` | `letters` |
| rw-paper | `/paper manage` | `world` |

For names of desks, tables and bank counters the rule under [Kinds of places](#kinds-of-places) applies. The commands `/bank` and `/table` take the name as typed, several words included, and removing finds a name whatever its case or accents.

`<job>` is a job id, `<house>` the start of a house id, `<place>` one of `platform`, `ollivander`, `hat`, `<chapter>` the start of a handbook chapter id or of its title (section 10).

Destinations of `/travel` (fixed list in rw-staff; a fast travel id of the game, `FT_…`, still works as well):

- `hogsmeade`
- `north`
- `south`
- `west`
- `hall`
- `library`
- `hospitalwing`
- `dungeon`
- `astronomy`
- `greenhouse`
- `boathouse`
- `viaduct`
- `gryffindor`
- `hufflepuff`
- `ravenclaw`
- `slytherin`

Emotes: `/e <name>`, `/e m`, `/e c` and `/emotes` are commands of Foundations (`hmp-emotes`), not of Runenwerk. The emote names are aliases in `data/hmp-emotes.json` of Foundations. The wheel of rw-menu needs five of them, see [Foundations settings](foundations-settings.md#emotes).

## 10. Contacts between modules, ids and menu entries

No module reads another module's metadata key or table. The contacts between modules outside services and shared events are the ones below.

### rw-menu to rw-hud (client events, both sides in the client)

| Name | Direction | Payload |
| --- | --- | --- |
| `rw-hud:query` | menu to hud | none. The hud answers with `rw-hud:settings`. |
| `rw-hud:set` | menu to hud | any of `{ on, location, character, voice, spells, health, hints, map }`, booleans |
| `rw-hud:voice` | menu to hud | `{ tier }` (0 to 2) or `{}` for the next tier |
| `rw-hud:settings` | hud to menu | `{ on, location, character, voice, spells, health, hints, map, tier, tiers, missing }` |

| Field | Name | Meaning |
| --- | --- | --- |
| whole hud | `on` | boolean |
| place and time | `location` | boolean |
| character and house | `character` | boolean |
| voice range | `voice` | boolean |
| current voice tier | `tier` | 0 to 2 |
| range per tier | `tiers` | list of metres, index is the tier |
| spell device | `spells` | boolean, off brings the spell bar of the game back |
| health and potions | `health` | boolean, off brings the display of the game back |
| key hints | `hints` | boolean |
| ring around the map | `map` | boolean, only counts if `map.ring` is on in the settings |
| switches without effect | `missing` | list of part names the menu leaves out |

The settings page of rw-menu sends the part name to its own client script and that puts it into `rw-hud:set` as the field name. The part names in rw-menu are therefore exactly `on`, `location`, `character`, `voice`, `spells`, `health`, `hints`, `map`.

Settings of the lower hud in `data/rw-hud.json`: `native.spells` and `native.health` name the HUD groups of the game each part replaces (an empty list switches the part off), `order` the slot per segment clockwise from the top, `lowHealth` the share at which health turns red, `keys` the hints, and `device`, `spellsOnly`, `healthOnly`, `map` and `tool` the place and size as fractions of the screen height, measured from the named edge. `map.ring` and `tool.frame` are off by default.

### rw-menu to rw-duel (client events, both sides in the client)

| Name | Direction | Payload |
| --- | --- | --- |
| `rw-duel:query` | menu to duel | `{}`. The duel answers with `rw-duel:state`. |
| `rw-duel:act` | menu to duel | `{ action }` |
| `rw-duel:state` | duel to menu | `{ state, opponent }` |

| Value | Name |
| --- | --- |
| `action` | `challenge` |
| `action` | `accept` |
| `action` | `decline` |
| `action` | `withdraw` |
| `action` | `forfeit` |
| `state` | `idle` |
| `state` | `challenged` (somebody challenged me) |
| `state` | `challenging` (I challenged somebody) |
| `state` | `duel` (countdown or running) |

`opponent` is the opponent's character name, `""` in the state `idle`. rw-duel sends the same `action` values to its own server.

### rw-menu to rw-curfew (client events, both sides in the client)

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-curfew:query` | menu to curfew | `{}`. The curfew answers with `rw-curfew:state`. |
| `rw-curfew:act` | menu to curfew | `{ action }`, only `catch` |
| `rw-curfew:state` | curfew to menu | `{ canCatch }`, boolean. Also sent on every change. |

The entry `curfew-catch` is only shown while `canCatch` is `true`. Without rw-curfew nobody answers and it stays hidden.

### rw-menu to rw-pranks (client events, both sides in the client)

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-pranks:query` | menu to pranks | `{}`. The pranks answer with `rw-pranks:state`. |
| `rw-pranks:act` | menu to pranks | `{ action }`, only `catch` |
| `rw-pranks:state` | pranks to menu | `{ canCatch }`, boolean. Also sent on every change. |

The entry `pranks-catch` is only shown while `canCatch` is `true`. Without rw-pranks nobody answers and it stays hidden.

### What rw-pause listens to (client events)

rw-pause sends nothing to other modules. In the client it reads events that already exist, so a change to them concerns the letter too:

| Event | From | Used for |
| --- | --- | --- |
| `rw-hud:state`, `rw-hud:part`, `rw-hud:time` | rw-hud | place and time in the letter |
| `rw-hud:restart` | rw-hud | line about the restart, closes in the last ten seconds |
| `rw-combat:condition` | rw-combat | `downed` closes the letter and keeps Esc quiet |
| `rw-duel:state` | rw-duel | `challenged` and `duel` close the letter |
| `rw-travel:depart`, `rw-arrival:hat` | rw-travel, rw-arrival | close the letter |

It also closes when the health drops, when the figure is moved more than 20 metres at once and on a spell that hits the player. rw-pause holds the pause menu of the game (`Game.setPauseMenuEnabled(false)`) only while its page has reported ready and a character is active. If the page does not confirm within a second that the letter is drawn, or falls silent, the hold is released and Esc opens the menu of the game again. No other module may call `setPauseMenuEnabled` or `setMenuPageEnabled`.

### rw-panel to rw-hud (server events)

| Name | Payload | Reply |
| --- | --- | --- |
| `rw-hud:restart:set` | `{ minutes, reason, reply }` | `reply(text)`: `""` on success, otherwise a sentence for the staff member, in the server's language |
| `rw-hud:restart:cancel` | `{ reply }` | `reply(text)` as above |
| `rw-hud:restart:status` | `{ reply }` | `reply(plan)`: `null` or the plan |

The plan:

| Name | Meaning |
| --- | --- |
| `remaining` | milliseconds until the restart |
| `reason` | text |
| `source` | `"file"` (from `data/rw-restart.json`), `"game"` (set in the game) |

rw-panel waits two seconds for the reply and then reports that rw-hud does not answer.

### rw-menu defaults (`server/defaults.js`)

The entries point at commands and events of other modules. Ids, actions and commands:

| Entry | Section | Target |
| --- | --- | --- |
| `wand` | `personal` | action `wand` |
| `gait` | `personal` | action `gait` |
| `duty` | `personal` | `/duty` (rw-jobs) |
| `jobs` | `personal` | `/job` (rw-jobs) |
| `schoolbook` | `school` | `/school` (rw-school) |
| `wave` | `emotes` | `/e` and the name from the setting `emotes.wave` |
| `bow` | `emotes` | `/e` and the name from the setting `emotes.bow` |
| `clap` | `emotes` | `/e` and the name from the setting `emotes.clap` |
| `laugh` | `emotes` | `/e` and the name from the setting `emotes.laugh` |
| `sit` | `emotes` | `/e` and the name from the setting `emotes.sit` |
| `all-emotes` | `emotes` | action `emotes`, opens the emote screen |
| `stop-emote` | `emotes` | action `stop-emote` |
| `duel-accept` | `actions` | action `duel-accept`, sends `accept` |
| `duel-decline` | `actions` | action `duel-decline`, sends `decline` |
| `duel-challenge` | `actions` | action `duel-challenge`, sends `challenge` |
| `duel-withdraw` | `actions` | action `duel-withdraw`, sends `withdraw` |
| `duel-forfeit` | `actions` | action `duel-forfeit`, sends `forfeit` |
| `revive` | `actions` | `/revive` (rw-combat) |
| `report` | `options` | `/help get-help` (rw-handbook) |
| `unstuck` | `actions` | `/unstuck` (rw-handbook) |
| `main-menu` | `options` | action `main-menu` |
| `handbook` | `options` | `/help` (rw-handbook) |
| `hud` | `options` | action `hud`, sends `rw-hud:set` |
| `voice` | `options` | action `voice`, sends `rw-hud:voice` |
| `staff-panel` | `options`, staff only | `/staff` (rw-panel) |
| `chronicle` | `personal` | `/chronicle` (rw-chronicle) |
| `post` | `belongings` | `/post` (rw-post) |
| `eat` | `belongings` | `/eat` (rw-needs) |
| `potions` | `belongings` | `/potions` (rw-alchemy) |
| `pet` | `belongings` | `/pet` (rw-pets) |
| `pranks` | `belongings` | `/pranks` (rw-pranks) |
| `rumors` | `belongings` | `/rumors` (rw-rumors) |
| `homework` | `school` | `/homework` (rw-homework) |
| `housetask` | `school` | `/housetask` (rw-housetasks) |
| `library` | `school` | `/library list` (rw-library) |
| `paper` | `school` | `/paper` (rw-paper) |
| `lodging` | `personal` | `/lodging` (rw-housing) |
| `societies` | `personal` | `/society` (rw-societies) |
| `secret-sign` | `emotes` | `/society sign` (rw-societies) |
| `curfew-catch` | `actions` | action `curfew-catch`, sends `rw-curfew:act` |
| `pranks-catch` | `actions` | action `pranks-catch`, sends `rw-pranks:act` |
| `curfew` | `personal` | `/curfew` (rw-curfew) |
| `club` | `school` | `/club` (rw-club) |
| `trade` | `actions` | `/trade` (rw-trade) |
| `to-handbook` | shortcut | `/help` |
| `to-emote-menu` | shortcut | action `emotes`, shows the key from `keys.emotes` |
| `to-staff-panel` | shortcut | `/staff` |
| `to-schoolbook` | shortcut | `/school` |

The duel entries are only shown in the matching duel state: `duel-challenge` in `idle`, `duel-accept` and `duel-decline` in `challenged`, `duel-withdraw` in `challenging`, `duel-forfeit` in `duel`.

The sections are, in this order: `personal`, `school`, `belongings`, `emotes`, `actions`, `options`. Within a section the entries follow the order of `server/defaults.js`.

There is no section for the staff. Its only entry is `staff-panel` under `options`; the staff pages of the modules open from the staff panel, sections "Places" and "Manage".

The wheel has up to six sections with up to eight visible entries each. The server leaves out what is for staff only, the client what does not fit the moment, and only then the page takes the first eight. A section without an entry for the player is not sent. With up to four sections the wheel is cut into quarters, with five into fifths, with six into sixths. At the start rw-menu warns if a section can show more than eight entries at once or if an entry names a section that does not exist. A `sections` list in `data/rw-menu.json` replaces the whole default list.

`emotes` in `data/rw-menu.json` names the emote behind `wave`, `bow`, `clap`, `laugh` and `sit`. `emoteLabels` maps an emote name to the text the emote screen shows for it, for example `"armscrossed": "Cross arms"`. Names consist of `a-z`, `0-9`, `_` and `-` (at most 24 characters), a text has at most 32 characters. An emote without an entry shows its name. The search looks at the text and at the name and ignores accents. The default of `emoteLabels` is empty.

The emote screen of rw-menu opens with `keys.emotes` (default `f6`, `""` for none), from the wheel and from the main menu. Without the service `emotes` the screen, the actions `emotes` and `stop-emote` and both emote keys are left out. Empty `menuKey` of `hmp-emotes` if its key collides with this one; `/e m` still opens the page of Foundations.

The field names of the settings of rw-menu are internal to that module.

### Handbook chapters

`/help <chapter>` opens the handbook at a chapter. The argument is matched without regard to case, first as a prefix of the id, then as a prefix of the title in the server's language. rw-menu uses the id `get-help`.

`first-steps`, `voice`, `keys`, `commands`, `emotes`, `housepoints`, `duel`, `money-and-jobs`, `rules`, `get-help`.

### Ids in shared namespaces

Spot ids and spawn ids are unique across all modules, so they are fixed here. Marker ids, lock ids and rule ids are per module and listed only where the number next to them matters.

| Kind | Module | Name |
| --- | --- | --- |
| spot | rw-arrival | `ollivander` |
| spot | rw-bank | `bankcounter:<name>` |
| spot | rw-school | `schooldesk:<name>` |
| spot | rw-needs | `diningtable:<name>` |
| spot | rw-alchemy | `alchemy:<name>` |
| spot | rw-trade | `shopcounter:<id>` |
| spot | rw-travel | `travel:<id>` |
| spot | rw-pranks | `pranks:<id>` |
| spot | rw-pets | `petshop:<id>` |
| spot | rw-library | `libraryshelf:<id>` |
| spot | rw-housing | `housing:door:<id>`, `housing:exit:<id>`, `housing:chest:<id>` |
| spot | rw-rumors | `noticeboard:<id>`; `rumornote:<id>` with priority -10 |
| spot | rw-paper | `paperstand:<id>` |
| carrier (`post`) | rw-pets | `own-owl`, priority 100 |
| spawn (registered) | rw-arrival | `platform` |
| spawn (`world.send`) | rw-arrival | `rw-hat` |
| spawn (`world.send`) | rw-combat | `hospital-wing` |

Rules at `pvp` and `spells`. The priorities decide the order between modules:

| Service | Module | Role | Priority |
| --- | --- | --- | --- |
| `pvp` | rw-duel | `duel-guard` | 4000 |
| `pvp` | rw-societies | `society-room` | 3500 |
| `pvp` | rw-combat | `place` | 3000 |
| `pvp` | rw-duel | `duel-only` | 2000 |
| `pvp` | rw-combat | `castle-peace` | 100 |
| `spells` | rw-duel | `duel-set` | 500 |

Virtual worlds, so that two modules do not send players into the same one: rw-housing uses 400000 plus the id of the lodging, rw-societies 73000 plus the id of the society.

## 11. Settings, files and environment

### rw-core

`data/rw-core.json`.

| Name | Default |
| --- | --- |
| `serverName` | `"Our Server"` |
| `locale` | `"en"` |
| `blockedWords` | list of German and English words in `server/words.js`; a list in the file replaces it completely, see [Word filter](#word-filter) |

Language files: `resources/<module>/locales/<code>.json`. Overrides of a server: `data/locales/<code>/<module>.json`. The placeholder for a count is `{count}`.

### rw-foundations

`data/rw-foundations.json`: `{ "services": { "money": false } }`. The keys are the service names. A service set to `false` is not provided and its shared events are not emitted.

`clock.mode` is `game` (default: the clock of the world runs as Foundations sets it) or `real`: the world clock runs at the speed of the real clock and is set to the time of the server process, checked every 20 seconds. When staff set the time by hand through `admin.setTime`, the real clock pauses for `clock.holdMin` minutes (default 60); `admin.resetEnvironment` ends the pause.

With `clock.mode: "real"` the world also follows the real calendar: day and month, the season (winter from December to February, spring from March, summer from June, autumn from September) and the decoration (Christmas from 1 December to 6 January, Halloween from 24 October to 1 November, otherwise none). It pauses together with the clock. `clock.calendar: false` turns it off; then date, season and decoration stay as Foundations sets them.

### Setting keys a second module depends on

| Module | Key | Default | Refers to |
| --- | --- | --- | --- |
| rw-panel | `jobsFrom` | `"rw-jobs"` | resource name of the module whose jobs the panel offers |
| rw-combat | `healerJob` | `"healer"` | job id of rw-jobs |
| rw-jobs | `jobs` | keys `teacher`, `healer`, `alchemist`, `innkeeper`, `caretaker` | job ids, section 8 |

The settings of a module are on its page in `modules/`. The items in `care.food` of rw-pets are item ids of rw-needs plus its own `pet_treat`.

All other setting keys are internal to their module.

### rw-pause

`data/rw-pause.json`, everything optional:

| Key | Default | Meaning |
| --- | --- | --- |
| `entries` | `[["map","inventory","gear"],["rw-school/book","rw-chronicle/journal","rw-post/mailbox"],["rw-handbook/handbook","rw-handbook/rules","rw-handbook/report"],["settings","quit"]]` | groups of the letter: pages of the game, windows as `module/id`, `quit` |
| `lockedPages` | `["talents","quests","collections","challenges","mail"]` | pages of the game nobody can open, neither in its menu nor by key |
| `keys` | `{ "map": "m", "inventory": "i", "gear": "" }` | default keys, players change them under Controls. Empty means no key. |
| `live` | `house`, `year`, `place`, `online`, `purse`, `lesson`, `restart`, all `true` | what envelope and slip show |

### Files a script on the host can write

rw-hud reads both every five seconds.

| File | Content | Effect |
| --- | --- | --- |
| `data/rw-restart.json` | `{ "at": <milliseconds>, "reason": "<text>" }` | Announces a restart at this time and counts down. The script that wrote the file restarts the server itself. rw-hud deletes the file when nobody is online: then the restart can come at once. Removing the file earlier calls the restart off. |
| `data/rw-announce.json` | `{ "text": "<3 to 200 characters>" }` | Sends the text to everybody once and deletes the file. |

### Environment

| Name | Read by |
| --- | --- |
| `RW_DISCORD_KEY` | rw-discord, rw-handbook |
| `RW_DISCORD_SOCKET` | rw-discord, rw-handbook |

Both are described in [Discord bridge](discord-bridge.md).
