# rw-display: goods that stand in the game

State: Not confirmed in live play yet. The right model of the game is not known for many goods; a small chest stands in for them. Staff can assign models.

The stage every shop uses. The camera glides in front of the buyer, the goods float there as real meshes of the game, and the name, price and hints are written next to them. Meshes, rings and effects exist only for the buyer. The module sells nothing: prices, stock, rights and money stay with the shop module on the server.

Provides the server service `display` with `offer`, and a client service of the same name. Requires `characters`, `notify`, `permissions`.

## Client service `display`

`Core.service("display", ["open", "update", "settle", "close", "isOpen"])`. Always ask `Core.has("display")` first, and keep the own window as a fallback.

| Part | What it does |
| --- | --- |
| `open(session)` | starts the scene, `false` if it cannot start: then open the own window |
| `update(owner, { goods, money, extras, text, error })` | new state from the server, every field is optional. `text` celebrates the last purchase, `error` is shown in red |
| `settle(owner, { text })` | the server is done with the order |
| `close(owner)` | ends the scene without calling back |
| `isOpen(owner)` | whether this module has the stage |

The session:

| Field | Meaning |
| --- | --- |
| `owner` | name of the module |
| `title`, `subtitle` | name of the shop and who sells |
| `view` | `"eye"` (default) or `"self"`, where the camera looks back at the buyer |
| `goods` | at least one, see below |
| `money` | `{ cash, balance }`, `null` for what does not apply |
| `extras` | `[{ id, name }]`, quiet lines below the title that lead somewhere else |
| `start` | id of the good chosen first |
| `hasGhosts` | goods missing in an update stay as sold out |
| `onBuy(id, { amount, price, look, way, text })` | send the order to the own server |
| `onPick(id, look)` | the choice rested on a good for a moment |
| `onExtra(id)` | an extra was chosen, the scene is already gone |
| `onClose(reason)` | the buyer left or something interrupted the scene |
| `onFail(reason)` | the scene broke down, open the own window |

A good: `id`, `item` (key of its model), `name`, `text`, `note`, `price`, `stock` (`0` is sold out), `max`, `looks`, `ways` (`[{ id, name }]`), `field` (`{ label, min, max, suggestion, error }`), `reason` (why it cannot be bought), `action`, `confirm` (asked before the order), `isPayout` (the price is paid out), `takesLess` (sold even if the pouch is short).

One row holds 7 goods, two rows 14, in the view `self` 7. More goods are spread over pages.

The scene ends by itself when the buyer is hit, downed, moved, mounted, challenged to a duel, travels, or when another resource takes the camera. Camera and controls are given back in every case.

## Server service `display`

`offer({ module, name, goods })` lists the goods of a module in the staff page. `goods` returns `[{ id, name }]`, `id` being the key of the model. It is a function because stock and names change. The return value takes the offer back.

## Models

"Shop models" in the staff panel (F7, section "Manage") lists every good. A model is picked from the catalogue of the server, from objects within 15 metres or by its path. It floats beside the book, where size, turn and height are set. The server checks the permission with every order.

- Without an own choice the presets of `server/defaults.js` apply, without a preset the stand-in `fallback`.
- A model without a size is fitted to about 21 cm if the game tells its bounds, otherwise it is shown at 60 percent.
- The game has no documented way to move a mesh. The module tries it once per session and otherwise replaces the mesh in small steps to turn it. `turning` switches that.

## Settings (`data/rw-display.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permission` | `"staff"` | permission for the page, held by the project leads only |
| `enabled` | `true` | `false` brings back the windows of the shops |
| `turning` | `"auto"` | `"respawn"` always replaces the mesh, `"off"` keeps the chosen good still |
| `fallback` | jewellery box | model for goods without one |
| `light` | on, 3 candela, 320 cm, 3200 K, 600 s | soft light above the goods. It is a light of the server, so people close by see it too |

## Files

`data/rw-display-models.json` holds the own choices: `{ "models": { "<item>": { "path", "scale", "turn", "lift" } } }`.

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-display:ready` | to the server | none |
| `rw-display:setup` | to the client | `{ locale, texts, settings, models }`, again after every saved model |
| `rw-display:light`, `rw-display:dark` | to the server | `{ x, y, z }`, none |
| `rw-display:models` | to the client | `{ locale, texts, view }`, opens the staff page |
| `rw-display:do` | to the server | `{ action, id, model }` with `save`, `reset`, `catalogue` |
| `rw-display:state`, `rw-display:found`, `rw-display:settled`, `rw-display:close` | to the client | `{ view, text, error }`, `{ paths }`, `{ text }`, none |
| `rw-display:close` | to the server | none, the staff page was closed |
