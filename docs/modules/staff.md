# rw-staff

State: In use on our server with our own Discord bot. A changed Discord role has not been confirmed in the game yet, and running without `rw-discord` has not been tried in live play.

Staff roles and what they may do. Every module asks the service `permissions` before a staff action.

Provides `permissions`. Requires `characters`, `groups`, `discord`. Without `discord` the permissions work as well, only the comparison with Discord is missing.

## Roles

A role is a group on the player account in Foundations. The account has to be verified, otherwise the player has no role.

| Role | Group, grade |
| --- | --- |
| `support` | `admin` 1 |
| `moderation` | `admin` 2 |
| `administration` | `admin` 3 |
| `lead` | `admin` 4 |
| `gamemaster` | `gamemaster` 1 |
| `development` | `developer` 1 |

The permissions of each role and the modules that check them are in [Services](../services.md#7-permissions-and-roles). They are fixed in `server/permissions.js`; there is no setting for them. The names shown to players are in the language files.

## Roles from Discord

When a player joins and every five minutes after that, the module asks the service `discord` for the roles of the account and sets or removes the groups. It removes only groups it has set itself. A group you have set by hand in Foundations stays, unless Discord gives the same group: then the module takes it over.

The panel actions of Foundations check rights of their own. `examples/foundations/hmp-admin.json` contains rules that fit these roles, see [Foundations settings](../foundations-settings.md#staff).

## Commands

| Command | Permission | Meaning |
| --- | --- | --- |
| `/role` | | shows the own staff roles |
| `/account` | | shows the id of the own game account |
| `/travel` | `travel` | lists the destinations |
| `/travel <destination>` | `travel` | travels there, also to any fast travel id of the game (`FT_…`) |
