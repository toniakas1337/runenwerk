# rw-bank

State: Paying in, withdrawing and transferring have been checked in the game. Pocket money has not been confirmed.

Bank counters in the world: pay in, withdraw, transfer to another account number, and the last twelve movements. Students get pocket money for the time they play.

Requires `characters`, `groups`, `meta`, `db`, `money`, `world`. Optional: `permissions` (setting counters). The accounts themselves belong to Foundations.

## How it works

- F at a counter opens the window. `/bank` does the same close to a counter.
- A transfer shows the recipient before it is sent. If the recipient is online, a line in the chat tells them.
- Pocket money goes to the bank account after every `intervalMin` played minutes. Characters in the group `teacher` get none.

## Commands

| Command | Permission | Meaning |
| --- | --- | --- |
| `/bank` | | opens the counter |
| `/bank set <name>` | `world` | sets a counter at the own position |
| `/bank remove <name>` | `world` | removes it |
| `/bank list` | `world` | lists all counters |

## Settings (`data/rw-bank.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `rangeM` | `6` | metres from the counter within which the bank works |
| `mapMarker` | `true` | shows the counters on the map |
| `characterModel` | `"PrivateGoblinBanker"` | character model of the game behind the counter, `""` for none |
| `allowance` | `3` | pocket money in galleons, `0` switches it off |
| `intervalMin` | `60` | played minutes for one payment |

## Table

`rw_bank_counters`: name, area, position and facing of each counter.
