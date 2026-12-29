# rw-post: owl post and howlers

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

A character writes a letter to another character, pays postage from the pouch, and an owl delivers it after a few minutes. A howler is a short letter that shouts itself out: everybody near the recipient reads it. Players open the mailbox in the radial menu under Belongings, the staff opens reported letters from the staff panel (F7), section "Manage". `/post` is the silent fallback.

Provides `post`. Requires `characters`, `db`, `money`, `notify`. Optional: `permissions` (staff view), `downed` (no howler while unconscious).

## How it works

- The recipient is found by the exact character name (`characters.byName`), also when offline. An answer uses the letter instead of the name, so it also reaches a name that exists twice.
- A letter waits in the table until `arrives_at`. Every seven seconds the module delivers what is due. A restart loses nothing.
- When a letter arrives, the recipient gets a notice and an owl sits on the shoulder for a while. Who is away gets one notice for everything on the next entry.
- Limits are counted per player account, not per character. A block hits all characters of the sender's account; the list only shows the character the letter came from.
- Read letters disappear after `readDays`, unread ones after `unreadDays`. Kept letters stay.
- A howler can be opened by hand. Otherwise it goes off `howler.waitS` after the notice, also after a new login. While the character is unconscious it waits. It cannot be thrown away unopened.
- After going off, a howler stays in the mailbox as a readable letter, so it can be reported as well.

## Reports

A report copies the letter into `rw_post_reports`. The staff only ever see these copies, never the mailbox. The view needs the permission `letters` (moderation and up). Staff do not see reports against their own account. There are two answers: the letter was fine, or the sender's account may not send post for a number of days. A suspension also takes back everything of that account that is still in the air. It can be lifted.

Reports do not go to Discord. rw-handbook talks to the bot itself and has no service for it. Online staff with the permission get a notice in the game.

## Settings (`data/rw-post.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `flightMin.letter`, `flightMin.howler` | `4`, `2` | minutes until the owl arrives |
| `postage.letter`, `postage.howler` | `1`, `15` | galleons from the pouch, `0` is free |
| `length.letter`, `length.howler` | `1200`, `160` | characters, at most 4000 |
| `perHour` | `8` | letters and howlers per account and hour |
| `perRecipientHour` | `4` | of these to the same character |
| `howlerCooldownMin` | `60` | minutes between two howlers of an account |
| `mailbox` | `40` | letters per mailbox, those in the air included |
| `kept` | `20` | letters a character can keep |
| `readDays`, `unreadDays` | `14`, `60` | days until letters are cleared away |
| `howler.waitS` | `90` | seconds until a howler goes off by itself |
| `howler.radiusM` | `15` | metres within which it is heard |
| `howler.voice` | `""` | `female`, `male` or empty for a random voice |
| `owl.species` | `"Owl"` | animal on the shoulder (`Player.perches()`), empty for none |
| `owl.seconds` | `20` | how long it stays |
| `reportsPerHour` | `5` | reports per character and hour |
| `suspensionDays` | `[1, 7, 30]` | choices for the staff, at most four |
| `timeZone` | `"Europe/Berlin"` | for dates in notices |

## Tables

| Table | Content |
| --- | --- |
| `rw_post_letters` | all letters with sender, sender's account, recipient, text, carrier's perch and the times as milliseconds. Removed letters stay for at least two days, so that throwing them away does not reset a limit. |
| `rw_post_blocks` | from which accounts a character takes no post |
| `rw_post_reports` | copies of reported letters, `status` is `open`, `dismissed` or `suspended` |
| `rw_post_suspensions` | accounts that may not send post, with the end |

## Service `post`

`registerCarrier({ id, module, priority, decide })` returns a function to unregister. Higher `priority` is asked first, the first answer counts. When the module stops, its carriers are gone.

`decide({ characterId, recipientId, kind })` runs when a character sends something. It may return a Promise. The answer:

| Field | Meaning |
| --- | --- |
| `speed` | divides the flight time, `2` is twice as fast. Kept between `0.25` and `4`. |
| `perch` | what sits on the shoulder of the sender and the recipient, a `PerchOptions` object of the engine. `null` for nothing, left out for the owl from the settings. |

No answer leaves the letter to the next carrier, in the end to the plain owl. An animal that already sits on a shoulder is never replaced.

## Shared events

`kind` is `letter` or `howler`, `sender` and `recipient` are character ids. The text is never part of an event.

| Event | Payload | When |
| --- | --- | --- |
| `rw:post:sent` | `{ id, kind, sender, recipient }` | the owl has left |
| `rw:post:delivered` | `{ id, kind, sender, recipient }` | the owl has arrived, also when the recipient is offline |
| `rw:post:read` | `{ id, kind, sender, recipient }` | a letter is opened for the first time |
| `rw:post:howler` | `{ id, sender, recipient, heardBy }` | a howler goes off, `heardBy` is a list of character ids with the recipient |
| `rw:post:reported` | `{ id, letter, kind, sender, recipient }` | a letter is reported, `id` is the report |

## Net events

From the client: `rw-post:write` `{ kind, to, text, replyTo }`, `rw-post:read` `{ id }`, `rw-post:act` `{ action, id }` with `keep`, `discard`, `block`, `unblock`, `report`, `rw-post:review` `{ action, id, days, account }` with `dismiss`, `suspend`, `lift` or without action to read the list.

To the client: `rw-post:open`, `rw-post:state`, `rw-post:letter`, `rw-post:sent`, `rw-post:done`, `rw-post:error`, `rw-post:reports`, `rw-post:off`, `rw-post:shout`.
