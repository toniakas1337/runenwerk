# rw-housepoints

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

House points in the game: teachers award and deduct, prefects deduct, everybody sees the standings. The points are stored by Foundations.

Provides `housepoints`, with which other modules award points to the house of a character. Requires `characters`, `groups`, `house`, `permissions`.

## Commands

| Command | Who | Meaning |
| --- | --- | --- |
| `/housepoints`, `/cup` | everybody | shows the standings |
| `/housepoints <house> <number> <reason>` | group `teacher` or permission `housepoints` | awards, a negative number deducts |
| the same with a negative number | group `prefect` | deducts |
| `/prefect <who> on`, `/prefect <who> off` | permission `prefect` | makes a character a prefect or ends it |

`<house>` can be shortened, `/cup gry 5 for a good answer` is enough. The reason needs at least 5 characters, only the first 120 are kept. The award is announced to everybody in the chat. The command refuses a deduction that would take a house below zero.

## Settings (`data/rw-housepoints.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `maxPoints` | `50` | most points per award |
| `cooldownS` | `20` | seconds between two awards of the same character |
