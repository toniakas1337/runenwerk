# Discord bridge

`rw-discord` lets only those game accounts join that are linked to a member of your Discord server. `rw-handbook` sends `/report` to your staff on Discord. Both talk to a Discord bot over HTTP on a unix socket. The bot is not part of this repository. This page describes what it has to answer.

Without the bridge delete `rw-discord` from your server. `/report` then tells the player that reports are not available.

## Connection

| Variable | Meaning |
| --- | --- |
| `RW_DISCORD_KEY` | shared secret, required. Use a long random value. |
| `RW_DISCORD_SOCKET` | path of the unix socket, default `/bruecke/bruecke.sock` |

Set both in the environment of the game server process, never in a file of this repository. Every request is a `POST` with a JSON body and the header `Authorization: Bearer <RW_DISCORD_KEY>`. The bot has five seconds to answer. An answer to `rw-discord` has status 200, is JSON and at most 2048 characters long. Anything else counts as an outage, and nobody new can join until the bot answers again.

The paths, fields and reason codes are German words. They are fixed parts of the protocol.

`accountId` is the id of the player's game account, 32 hexadecimal characters.

## `/beitritt`: may this account join

Request: `{ "accountId": "<account id>" }`

| Answer | Effect |
| --- | --- |
| `{ "erlaubt": true, "team": ["support"] }` | The player joins. `team` holds the staff roles, `[]` for players. |
| `{ "erlaubt": false, "grund": "unverbunden", "code": "<code>" }` | The account is not linked yet. The player sees the code and redeems it with your bot in the channel `codeChannel`. The text says the code is valid for 15 minutes. |
| `{ "erlaubt": false, "grund": "fehlt" }` | The linked person has left your Discord server. |
| `{ "erlaubt": false, "grund": "unbestaetigt" }` | The person has not confirmed age and rules yet in the channel `rulesChannel`. |

## `/team`: staff roles of an account

Request: `{ "accountId": "<account id>" }`, answer: `{ "team": ["moderation"] }`, at most eight roles are read.

`rw-staff` asks when a player joins and again every five minutes.

## `/meldung`: a report to the staff

| Field | Meaning |
| --- | --- |
| `accountId` | account of the player who reports |
| `figur` | name of the character |
| `ort` | region of the game |
| `text` | the report, at most 400 characters |
| `nahe` | names of up to ten characters nearby |

Status 200 tells the player that the report has arrived. The body of the answer is not read.

## Role names

`team` should contain the role ids of Runenwerk: `support`, `moderation`, `administration`, `lead`, `gamemaster`, `development`. The German names `projektleitung`, `spielleitung` and `entwicklung` are part of the protocol as well and stand for `lead`, `gamemaster` and `development`. Any other name gives no rights, so your bot has to translate the names of your Discord roles into these.
