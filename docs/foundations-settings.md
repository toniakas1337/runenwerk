# Foundations settings

Foundations bring commands, keys and content of their own. Some of them overlap with Runenwerk. These are the settings in the `data/hmp-*.json` files of Foundations that we recommend together with it. All names refer to Foundations 0.15.0; read their documentation for the details.

## Avoid doubles

| File | Setting | Why |
| --- | --- | --- |
| `hmp-duels.json` | `enableCommands: false`, `clash.enabled: false`, `ranking.enabled: false` | `rw-duel` and `rw-club` run the duels |
| `hmp-pvp.json` | `enableCommands: false` | `rw-combat` decides who may hit whom |
| `hmp-spells.json` | `enableCommands: false` | spells are learned in `rw-school` |
| `hmp-emotes.json` | `menuKey: ""` | `rw-menu` has an emote screen of its own, default key F6 |
| `hmp-shops.json` | `shops: []` | if `rw-trade` runs your shops |
| `hmp-business.json` | `businesses: []` | the same |

## Spells

New characters should know little, otherwise there is nothing to learn at school. The rule `closed-testing-starter` in `hmp-spells.json` gives spells to everybody. Reduce its list `spells`, for example to `["Lumos"]`.

## Staff

`rw-staff` decides what a role may do in the modules. The actions of `hmp-admin` behind the staff panel check rights of their own, so both have to agree. `examples/foundations/hmp-admin.json` contains the `roleRules` that match the roles of `rw-staff`, and `protectedGroups` for the three staff groups.

## Houses

| Setting in `hmp-houses.json` | Suggestion |
| --- | --- |
| `hourglasses` | `true`, the hourglasses in the castle show the house points |
| `greatHallBanners` | `"leader"` |
| `allowNegativePoints` | `false` |
| `commonRoomGroups` | `admin`, `gamemaster` and `teacher` with `minimumGrade: 1`, if staff and teachers may enter all common rooms |

## Emotes

The wheel of `rw-menu` has five emotes: `wave`, `bow`, `clap`, `laugh` and `sit`. Each one sends `/e <name>`, and Foundations only know a name that is listed under `aliases` in `hmp-emotes.json`. `examples/foundations/hmp-emotes.json` contains aliases for these five. Merge them into your file.

If your aliases have other names, set them in `data/rw-menu.json`:

```json
{
  "emotes": { "wave": "greet" }
}
```

## World

| File | Setting | Why |
| --- | --- | --- |
| `hmp-loot.json` | `suppressGameLoot` | keeps the chests and plants of the game from flooding the economy of `rw-alchemy` and `rw-trade` |
| `hmp-world.json` | `policy.population.exclusions.types` | removes the characters of the game that players would otherwise play |
| `hmp-blips.json` | `showAllPlayers: false` | the map no longer shows where everybody is |

## Prompt for F

With ArcaneMP 1.20.0 and Foundations 0.15.0 the prompt of `hmp-interact` can show a question mark instead of the key, and the key press does not arrive. This happens between the two, not in Runenwerk. Many modules have a chat command that does the same as F at the spot, for example `/bank`, `/shop` or `/wand`.
