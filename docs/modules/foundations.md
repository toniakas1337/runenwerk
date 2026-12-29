# rw-foundations

State: In use on our server. Characters, house, money, jobs, duels and the panel actions that were tried work in the game. Not every function has been confirmed there. With `clock.mode: "real"` the season has been seen to be right; the pause after setting the time by hand has not been confirmed.

The bridge to ArcaneMP Foundations. It is the only module that uses the `hmp-*` resources and offers them as services in the names and shapes of Runenwerk. It also forwards their events as [shared events](../services.md#6-shared-events).

Provides `characters`, `groups`, `meta`, `db`, `notify`, `money`, `house`, `jobs`, `spells`, `world`, `pvp`, `admin`, `emotes`, `inventory`, and the client service `input`. All of them are described in [Services](../services.md#3-server-services).

## Settings (`data/rw-foundations.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `services.<name>` | `true` | `false` switches a service off, so that another module can provide it. Its shared events are not sent either. |
| `clock.mode` | `"game"` | `game`: the clock of the world runs as Foundations set it. `real`: it follows the clock of the server process. |
| `clock.holdMin` | `60` | minutes the real clock pauses after staff have set the time by hand |
| `clock.calendar` | `true` | only with `real`: date, season and decoration follow the calendar, Christmas from 1 December to 6 January, Halloween from 24 October to 1 November |

## Replacing a service

1. Write a module that provides the service with the same functions and answers.
2. Switch the service off here.
