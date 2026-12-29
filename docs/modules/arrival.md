# rw-arrival

State: The way from the platform over the wand to the hat and the house has been checked in the game. The wand as an object in the shop came later and has not been confirmed.

The first steps of a new character: start money, a wand from Ollivander's shop, the Sorting Hat.

Requires `characters`, `meta`, `db`, `notify`, `money`, `house`, `spells`, `world`. Optional: `permissions` (setting the places), `display` (the wand as an object in the shop).

## How it works

1. A new character gets the start money. If the platform is set, it is offered as a place to enter the world.
2. Until it has a wand the character cannot cast. A marker shows the way to the shop, where F opens the counter. Whoever has less money than the wand costs pays what is in the purse.
3. Then the character is taken to the hat and names the house it wishes and an alternative. It gets the wish, unless that house has at least `lead` characters more than the smallest one and the alternative has fewer.

A character that already has a house skips all of this. Without a wand shop the wand is left out, without a place for the hat the ceremony opens where the character stands.

## Commands

| Command | Permission | Meaning |
| --- | --- | --- |
| `/wand` | | buys the wand at the shop, if F does not react |
| `/sorting` | | opens the ceremony again if it was interrupted, or names the house |
| `/arrival platform`, `/arrival ollivander`, `/arrival hat` | `world` | sets the place at the own position |
| `/arrival <place> remove` | `world` | removes it |
| `/arrival reset` | `world` | repeats the arrival with the own character |

The places can be set in the staff panel as well, section "Places".

## Settings (`data/rw-arrival.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `startMoney` | `50` | galleons for a new character |
| `wandPrice` | `7` | price of the wand |
| `lead` | `10` | from this lead over the smallest house on the alternative counts |
| `ollivanderCharacter` | `true` | puts the shopkeeper of the game behind the counter |
