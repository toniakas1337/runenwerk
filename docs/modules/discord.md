# rw-discord

State: Joining with and without a linked account has been checked in the game, together with our own bot. No other bot has been tried.

Lets only those game accounts join that are linked to a member of the Discord server. It asks a Discord bot over a local socket; what the bot has to answer is described in [Discord bridge](../discord-bridge.md).

Provides `discord`. It requires no service and works even if the core does not run: then its texts are English.

**Without the bot this module rejects every player.** Leave it out if you have none.

## What a player sees

| Situation | Answer |
| --- | --- |
| account not linked | a code to redeem on Discord |
| no longer a member | a request to join the Discord server again |
| age and rules not confirmed | the channel in which to confirm them |
| bot not reachable, key missing | a request to try again later |

## Settings (`data/rw-discord.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `invite` | `""` | invitation to your Discord server, added to the texts in brackets |
| `rulesChannel` | `"rules"` | channel in which members confirm the rules |
| `codeChannel` | `"link-your-game"` | channel in which the code is redeemed |

The texts ask the player to confirm age and rules on Discord. If your server asks for something else, change `unconfirmed` and `unlinked` in `data/locales/<code>/rw-discord.json`.

The variables `RW_DISCORD_KEY` and `RW_DISCORD_SOCKET` belong into the environment of the server process. The staff panel does not show the settings of this module.
