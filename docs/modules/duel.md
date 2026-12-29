# rw-duel

State: Challenging, accepting and the end of a duel have been checked in the game. Breaking off a duel, a duel while weakened and interference by others have not been confirmed.

Duels between two characters. One challenges, the other accepts, a countdown runs, both fight with the same spells until one is defeated, gives up or the time is over.

Requires `characters`, `groups`, `meta`, `spells`, `pvp`. Fires `rw:duel:ended`, which `rw-club` uses for its ranking.

## How it works

- `/duel` or the radial menu challenges the character close by. J accepts, N declines.
- For the duel both get the duel spells in one of their spell sets. Afterwards the old set comes back. If the connection or the server breaks off, it comes back the next time the character enters the world.
- Nobody dies: the defeated character kneels.
- The duel is broken off without a winner if both get too far apart, somebody leaves or dies.
- Bystanders within `earshotM` read the result in the chat.
- After a duel or a challenge that did not lead to one, the same challenge is blocked for `cooldownS`.

## Commands

`/duel [name or #number]`, `/accept`, `/decline`, `/forfeit`

## Settings (`data/rw-duel.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `radiusM` | `8` | how close both have to stand |
| `answerS` | `30` | seconds to answer a challenge |
| `cooldownS` | `60` | seconds before the same challenge is possible again |
| `countdownS` | `5` | countdown |
| `durationMin` | `5` | longest duel, then it is a draw |
| `maxDistanceM` | `40` | distance at which the duel is broken off |
| `earshotM` | `30` | who reads the result |
| `duelOnly` | `true` | blocks hits between players outside a duel. `rw-combat` decides before this rule, so fighting outside the castle stays possible with it. |
| `spells` | `Expelliarmus`, `Depulso`, `Descendo`, `Flipendo` | up to four spell names of the game |
| `keys.accept`, `keys.decline` | `j`, `n` | keys |
