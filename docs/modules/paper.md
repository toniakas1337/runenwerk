# rw-paper: the school newspaper

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Characters write articles in the game, an editorial office reads and corrects them, the editor-in-chief publishes them as a numbered issue. Everybody reads it from the menu or at a newspaper stand, older issues stay in the archive.

In the radial menu it is under School. The staff reaches its pages through the staff panel (F7), sections "Places" and "Manage".

Provides `paper`: `roleOf(characterId)`, `appoint(player, characterId)` and `dismiss(player, characterId)`, described in [services.md](../services.md#paper-rw-paper). Requires `characters`, `db`, `notify`, `world`. Optional: `permissions` (without it nobody can appoint a chief, see all texts or place stands), `money` (the fee), `chronicle` (entry for the first printed article), `rumors` (its writing bans hold here, too).

## Writing

- An article has a headline, a section, a text in paragraphs and, if wanted, a pen name. Every character can write.
- The page saves the draft while typing, and once more when it closes. A draft survives closing the window, a lost connection and a restart. Only the last keystrokes before a crash can be missing.
- The keyboard belongs to the page while it is open, so nobody walks while typing.
- Handing in checks the lengths, the words (`Core.isBlocked` and `blocked`) and the pen name. A pen name must not be the name of another character or a pen name somebody else has used, also not with a full stop or hyphen in between. Accounts with a writing ban cannot hand in. A refused article stays a draft.
- `article.perDay` counts every hand-in of an account within 24 hours, also when a returned article is handed in again.
- The author can take an article back until it is printed.
- The page says next to the pen name that it hides the author from the readers, not from the staff, and whether the editors see the name.

## The office

| Role | May |
| --- | --- |
| Editor | read, correct, accept and return articles, arrange the next issue, look at the preview |
| Deputy | the same, and publish once the chief has been away for `office.deputyAfterDays` |
| Chief | the same, publish, take on and dismiss editors, name a deputy |

- The staff appoints the chief, a new one replaces the old one. Staff members with `permissions.chief` or `permissions.texts` can dismiss everybody in the office at any time.
- Returning needs a remark, the author reads it above the article. Corrections keep the version that was handed in.
- Correcting an accepted article puts it back on the desk, somebody has to accept it again.
- Remarks go through the word filter. An editor with a writing ban can accept, but not correct or return.
- Editors never correct or accept their own article, nor one by another character of their account. The chief may, if `office.chiefAcceptsOwn` is on.
- Every decision carries the revision the editor saw. If the article has changed meanwhile, the decision is refused.
- If the chief has been away for `office.reportAfterDays`, or if there is no chief, staff members with `permissions.chief` get a notice when they join. Without a chief nothing is published.

## Publishing

Nothing is printed unless an editor accepted it and the chief published it. An issue has between `issue.articlesMin` and `issue.articlesMax` articles, and `issue.hoursBetween` hours lie between two issues. The number counts up and is never used twice. The date shows the real day and month, with the year moved back by `yearsBack`.

The order is: copy the texts to `rw_paper_print`, set the issue to `published`, set its articles to `printed`, write the log, fire `rw:paper:published`, then fees, chronicle and notices. If the last part fails, it is repeated at the next start. The fee goes to the bank account under the reference `rw-paper:fee:<articleId>`, so it is never paid twice. The bank does not take a failed reference again, so the next try has `:2` at the end, then `:3`. The chronicle entry is private if the first article was signed with a pen name.

Players online get a notice, the others when they join next, if the issue is not older than `notice.maxAgeDays`.

## Supervision

- Staff members with `permissions.texts` see every article that was ever handed in, with the real author, the account, every version with the person who wrote it, the history and a writing ban of the account. Drafts that were never handed in stay private. Nobody else ever receives the author behind a pen name, unless `penName.editorsSeeAuthor` is on.
- Everybody can report a printed article, once per account and with a reason. The staff online is told, whoever joins later hears how many articles are reported. Reported articles are at the top of the page. The staff lets an article stand or retracts it, both close the reports. Nobody decides about reports on an article of their own account.
- Writing bans are set and lifted in rw-rumors. This module only asks for them.
- They can retract a single article or a whole issue. A reason is required and logged. Authors read it at their article.
- A retraction cannot be undone. The printed copy is emptied in the tables. The original stays in `rw_paper_article` and `rw_paper_version` for the staff.
- Whoever is reading the issue at that moment has the page closed.
- If an author deletes an article that was handed in, the staff still finds it for `keepDays`.

## Settings (`data/rw-paper.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `name` | `""` | name of the newspaper, empty for the one in the language file ("Der Wasserspeier", "The Gargoyle") |
| `motto` | `""` | line below the name, empty for the one in the language file |
| `yearsBack` | `135` | years subtracted from the date |
| `isShownOutside` | `false` | tells authors and the chief that printed articles also appear on the website and in Discord; switch it on when both are connected |
| `permissions.chief` | `"school"` | appoint and dismiss the chief |
| `permissions.texts` | `"letters"` | see all texts and reports, retract, dismiss people of the office |
| `permissions.stands` | `"world"` | place and remove stands |
| `sections` | `news`, `sport`, `gossip`, `opinion`, `stories`, `notices` | ids, or `{ id, name }` for own ones |
| `article.headlineMin`, `article.headlineMax` | `4`, `90` | length of the headline |
| `article.bodyMin`, `article.bodyMax` | `120`, `6000` | length of the text |
| `article.openMax` | `5` | drafts, returned and submitted articles per account |
| `article.perDay` | `3` | hand-ins per account in 24 hours |
| `penName.isAllowed` | `true` | pen names |
| `penName.max` | `32` | length of a pen name |
| `penName.editorsSeeAuthor` | `false` | editors, who are players, see who is behind a pen name; the page tells authors when it is on |
| `blocked` | `[]` | words refused in addition to the filter of rw-core, same form |
| `reports.perHour` | `5` | reports per account in an hour |
| `office.editorsMax` | `4` | people besides the chief |
| `office.chiefAcceptsOwn` | `true` | the chief may accept own articles |
| `office.remarkMax` | `400` | length of remarks and reasons |
| `office.deputyAfterDays` | `7` | absence of the chief after which the deputy may publish |
| `office.reportAfterDays` | `21` | absence of the chief after which the staff is told |
| `issue.articlesMin`, `issue.articlesMax` | `2`, `10` | articles per issue |
| `issue.hoursBetween` | `20` | pause between two issues |
| `fee.amount` | `5` | galleons for a printed article, `0` for none |
| `fee.articlesPerAuthor` | `1` | paid articles per author and issue |
| `notice.maxAgeDays` | `14` | how long a new issue is announced on joining |
| `stands.limit` | `12` | most stands |
| `stands.reachMetres` | `2.5` | distance for the prompt |
| `stands.mapMarker` | `true` | marker on the map |
| `nearMetres` | `10` | characters suggested when taking on editors |
| `keepDays` | `180` | how long deleted articles that were handed in are kept |

## Commands

| Command | Opens |
| --- | --- |
| `/paper` | the latest issue, or the archive if there is none |
| `/paper archive` | all issues |
| `/paper write` | own articles |
| `/paper desk`, `/paper plan` | articles handed in, next issue (office) |
| `/paper office` | the people of the office (office, `school`, `letters`) |
| `/paper texts` | all texts (`letters`) |
| `/paper manage` | the stands (`world`) |

Without the right to a page the archive opens instead.

## Shared events

| Event | Data |
| --- | --- |
| `rw:paper:published` | `{ issueId, number, name, motto, dateline, publishedAt, articles }`, `articles` is a list of `{ articleId, position, section, sectionName, headline, byline, excerpt }`; `excerpt` is the start of the first paragraph, about 220 characters |
| `rw:paper:retracted` | `{ scope, issueId, number, articleId, at }`, `scope` is `issue` or `article`, `articleId` is `null` for an issue |

Neither contains the real author behind a pen name or the reason of a retraction. If the last article of an issue is retracted, an event for the article and one for the issue follow each other.

Listens to `rw:character:ready`, `rw:character:gone`, `rw:session:gone`.

## Net events

| Event | Direction | Data |
| --- | --- | --- |
| `rw-paper:open` | to the client | `{ locale, texts, view }` for the book, `{ locale, texts, issue }` for the newspaper |
| `rw-paper:state` | to the client | `{ action, view, issue, text, error }` |
| `rw-paper:saved` | to the client | `{ id, seq, isSaved }` |
| `rw-paper:settled` | to the client | `{ text }` |
| `rw-paper:close` | to the client | |
| `rw-paper:do` | to the server | `{ action, … }` |
| `rw-paper:draft` | to the server | `{ id, seq, section, headline, body, penName }` |
| `rw-paper:close` | to the server | |

## For the website and Discord

Read only `rw_paper_issue` and `rw_paper_print`. All other tables contain real authors, drafts, remarks or reasons and must never be shown outside.

All issues, newest first:

```sql
SELECT id, number, name, motto, dateline, published_at
FROM rw_paper_issue WHERE status = 'published' ORDER BY number DESC;
```

The articles of one issue, the first is the lead on the front page:

```sql
SELECT p.article_id, p.position, p.section, p.section_name, p.headline, p.body, p.byline
FROM rw_paper_print p JOIN rw_paper_issue i ON i.id = p.issue_id
WHERE p.issue_id = ? AND i.status = 'published' AND p.status = 'printed' ORDER BY p.position;
```

- Always keep both status conditions. The rows in `rw_paper_print` can exist shortly before the issue is published.
- `body` is plain text written by players. Escape it, never insert it as HTML. In Discord also switch off mentions (`allowed_mentions: { parse: [] }`) and escape Markdown. Paragraphs are separated by line breaks, split on `\n` and leave out empty lines.
- `byline` is what the readers see, the name of the character or the pen name.
- Times are milliseconds since 1970.
- On `rw:paper:published`: show the issue, post it in Discord and keep the message id under `issueId`.
- On `rw:paper:retracted` with `scope` `article`: take the article out everywhere and edit the message. With `scope` `issue`: remove the issue and delete the message. Clear caches, feeds and previews as well.
- The events reach only resources on the game server and are not repeated. Website and bot run outside, so they should compare by table, once a minute is enough:

```sql
SELECT id, number, status, published_at, changed_at
FROM rw_paper_issue WHERE status <> 'planned' AND changed_at >= ? ORDER BY changed_at;
```

`changed_at` moves on publishing and on every retraction. Remember the highest value seen, ask from there again and treat rows already handled as no change. A row with `status = 'retracted'` means the issue has to disappear. For a published one read the articles again.

## Tables

Times are `BIGINT UNSIGNED` in milliseconds. Character and account ids are `BIGINT UNSIGNED`, all other ids `INT UNSIGNED`.

`rw_paper_issue`, one row per issue, for the public:

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | id | primary key |
| `status` | `VARCHAR(12)` | `planned`, `published`, `retracted` |
| `number` | `INT UNSIGNED NULL` | unique, `NULL` while planned |
| `name`, `motto` | `VARCHAR(64)`, `VARCHAR(160)` | as they were on publishing |
| `dateline` | `VARCHAR(64)` | the printed date, for example `26. Dezember 1891` |
| `published_at` | time, `NULL` | `NULL` while planned |
| `changed_at` | time | last publishing or retraction |
| `is_settled` | `TINYINT(1)` | fees, chronicle and notices are done, internal |

`rw_paper_print`, one row per printed article, for the public:

| Column | Type | Meaning |
| --- | --- | --- |
| `issue_id`, `position` | id, `SMALLINT UNSIGNED` | primary key, `position` starts at 1 |
| `article_id` | id | the same as in the events |
| `status` | `VARCHAR(12)` | `printed` or `retracted`; when retracted `headline`, `body` and `byline` are empty |
| `section` | `VARCHAR(32)` | id of the section |
| `section_name` | `VARCHAR(64)` | its name as printed |
| `headline` | `VARCHAR(160)` | |
| `body` | `MEDIUMTEXT` | plain text |
| `byline` | `VARCHAR(160)` | character or pen name |

`rw_paper_article`, the working copy, internal:

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | id | primary key |
| `character_id`, `account_id` | ids | real author |
| `status` | `VARCHAR(12)` | `draft`, `submitted`, `returned`, `accepted`, `printed`, `retracted`, `discarded` |
| `section`, `headline`, `body`, `pen_name` | `VARCHAR(32)`, `VARCHAR(160)`, `MEDIUMTEXT`, `VARCHAR(64)` | the text |
| `remark` | `VARCHAR(1000)` | remark of the editors or reason of the retraction |
| `is_corrected` | `TINYINT(1)` | changed by the office |
| `is_unseen` | `TINYINT(1)` | the author has not seen the news yet |
| `revision` | `INT UNSIGNED` | goes up with changes, protects against outdated decisions |
| `issue_id`, `position` | id, `SMALLINT UNSIGNED`, both `NULL` | place in an issue |
| `created_at`, `changed_at`, `submitted_at` | time | `submitted_at` is 0 if never handed in |

`rw_paper_version`, every text handed in or corrected, internal:

| Column | Type | Meaning |
| --- | --- | --- |
| `id`, `article_id` | ids | |
| `kind` | `VARCHAR(12)` | `submitted` or `corrected` |
| `character_id`, `account_id` | ids | who handed in or corrected |
| `section`, `headline`, `body`, `pen_name` | as above | the text at that time |
| `made_at` | time | |

`rw_paper_member`, the office:

| Column | Type | Meaning |
| --- | --- | --- |
| `character_id` | id | primary key |
| `role` | `VARCHAR(8)` | `chief`, `deputy`, `editor` |
| `since_at`, `seen_at` | time | joined the office, last in the game |

`rw_paper_reader`, who knows which issue:

| Column | Type | Meaning |
| --- | --- | --- |
| `character_id` | id | primary key |
| `told_number`, `read_number` | `INT UNSIGNED` | highest number announced and read |

`rw_paper_report`, reports about printed articles, internal:

| Column | Type | Meaning |
| --- | --- | --- |
| `id`, `article_id`, `issue_id` | ids | one row per account and article |
| `reporter_id`, `reporter_account` | ids | who reported it |
| `reason` | `VARCHAR(1000)` | |
| `reported_at` | time | |
| `status` | `VARCHAR(10)` | `open`, `dismissed`, `removed` |

`rw_paper_log`, never deleted by the module, internal:

| Column | Type | Meaning |
| --- | --- | --- |
| `id`, `made_at` | id, time | |
| `action` | `VARCHAR(24)` | `submit`, `withdraw`, `correct`, `accept`, `return`, `publish`, `keep-article`, `retract-article`, `retract-issue`, `appoint-chief`, `hire`, `deputy-on`, `deputy-off`, `dismiss`, `resign`, `stand-set`, `stand-remove` |
| `article_id`, `issue_id`, `target_id` | ids, `NULL` | what or who it was about |
| `character_id`, `account_id` | ids | who did it |
| `reason` | `VARCHAR(1000)` | reason, remark or name of the stand |

`rw_paper_stand`, the stands:

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | id | primary key |
| `title` | `VARCHAR(40)` | name at the prompt and on the map |
| `area_id` | `VARCHAR(96)` | area of the game |
| `x`, `y`, `z`, `yaw` | `DOUBLE` | place and direction |
