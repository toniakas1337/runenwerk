# rw-trade: trade between characters and shop counters

State: Not confirmed in live play yet. The server part has been tested with stand-ins for the game and the database, not in the game itself.

Two characters who stand next to each other swap goods and galleons in one shared window. Shop counters in the world sell goods of a character or a job, also while nobody stands behind them.

Provides no service, because no other module has a use for one yet. Requires `characters`, `db`, `notify`, `inventory`, `money`, `world`. Optional: `jobs` (without it a counter can only belong to a character), `permissions` (without it nobody can set up counters), `alchemy` (names of ingredients and potions).

From `inventory` the module needs `list(player)` and `describe(item)`. Without them the window opens with an error text and nothing can be traded.

## Hand to hand

- `/trade` or the menu entry shows who stands nearby. The other side gets a question and has `answerSeconds` to agree. Whoever declines cannot be asked by the same character again for `pauseSeconds`.
- Both put goods and galleons on the table. Every change takes both confirmations back and raises the revision. A confirmation names the revision it was given for and is refused if the table has changed since, or changed less than `settleSeconds` ago.
- A gift is a trade where one side puts nothing down.
- The trade is called off when one side closes the window, leaves, walks further away than `distanceM`, or when nothing changes for `idleMinutes`. Until the exchange everything stays in the bags, so nothing has to be returned.
- A character is in one trade or one request at a time.

The exchange, in this order:

1. Both still play their character and stand close enough. Goods and galleons are counted again, and the room for native goods is checked, less what the taker gives away of the same item.
2. The trade is written down as `open`.
3. Everything is taken from both sides. If something is missing now, what was taken goes back.
4. Everything is given. If something does not fit while both are there, what was given is taken again and everything goes back. If one of them has left meanwhile, the trade is completed and their share waits for them.
5. The trade is marked `done` or `undone`.

What cannot be handed back or handed over waits in `rw_trade_goods` with `counter_id` empty. It is delivered a few seconds after the character is ready, and whenever they open a trade or a counter. Galleons go to the bank account.

If the server stops in the middle of step 3 or 4, the trade stays `open`. The next start marks it `broken` and writes both characters into the log. Nothing is repaired automatically, because the module cannot know which half had happened.

## Shop counters

- The staff sets up a counter where they stand (staff panel, section "Places" or "Manage", or `/shop manage`) and gives it to a character or a job. It is a spot with a prompt, a marker on the map and, if `characterModel` is set, a figure behind it.
- The interact key opens the counter. Its keepers see the goods, their bag and the till, everybody else sees the goods for sale. A keeper of a job does not need to be on duty.
- A counter holds each kind of goods once. New goods of the same kind take the new price for all pieces and count as brought by the last keeper who added to them.
- Goods sold out stay visible to the keepers only, until they clear the space.
- Buyers pay from the pouch if it holds enough, otherwise from the bank account, never from both. The price the buyer saw is sent along, a changed price refuses the purchase. Keepers cannot buy at their own counter.
- The till is the sum of all sales not paid out. Emptying it pays into the bank account of the keeper who does it, with the reference `rw-trade:till:<payout id>`, so never twice.
- A character who owns a counter is told about each sale while they are online.

What happens when a counter changes hands:

| Case | Goods | Till |
| --- | --- | --- |
| a keeper loses the job | stay on the counter for the others in the job, they no longer have access from the next click on | stays |
| the staff gives the counter to someone else | back to whoever brought them, also later if they are offline or have no room | to the account of the owner; for a job to the last keeper who put goods in |
| the staff takes the counter down | the same | the same |

If a job counter had sales, it had a keeper, so there is always somebody the till can go to.

Money sink: `feePercent` keeps a share of every sale, rounded down for each purchase. It is `0` by default. There is no rent.

## Settings (`data/rw-trade.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `permission` | `"world"` | permission for setting up counters |
| `blocked` | `[]` | item ids that can neither be traded nor sold |
| `keepDays` | `180` | days trades and paid out sales are kept |
| `hand.distanceM` | `3` | distance for a trade |
| `hand.answerSeconds` | `30` | time to answer the question |
| `hand.pauseSeconds` | `60` | pause after a request that was declined or not answered |
| `hand.settleSeconds` | `2` | time after a change before anybody can confirm |
| `hand.idleMinutes` | `5` | a table without changes is cleared after this time |
| `hand.maxGoods` | `8` | kinds of goods on each side, at most 8 |
| `hand.maxCoins` | `5000` | galleons on each side |
| `counters.limit` | `60` | counters on the server |
| `counters.reachM` | `3` | radius of the prompt; an open window closes beyond twice the distance |
| `counters.maxKinds` | `12` | kinds of goods on a counter |
| `counters.maxPieces` | `200` | pieces on a counter |
| `counters.maxPrice` | `200` | highest price for one piece |
| `counters.feePercent` | `0` | share of every sale that leaves the game |
| `counters.takesAccount` | `true` | the bank account pays if the pouch is not enough |
| `counters.mapMarker` | `true` | marker on the map |
| `counters.characterModel` | `""` | model of the figure behind the counter, empty for none |

A value that is not usable is replaced by its default with a warning in the log.

Names of items come from `alchemy`, then from `items.<item id>` in the language files, then from the inventory.

## Tables

| Table | Content |
| --- | --- |
| `rw_trade_counter` | counters with owner, last keeper and place |
| `rw_trade_goods` | goods on the counters; rows without `counter_id` wait for `character_id`, the item `galleons` stands for money |
| `rw_trade_sale` | every purchase, `status` `open`, `done`, `undone` or `broken`; `payout_id = 0` is still in the till |
| `rw_trade_payout` | every time a till was emptied |
| `rw_trade_deal` | every trade from hand to hand, same `status` |
| `rw_trade_line` | who gave what to whom in a trade, galleons as the item `galleons` |

References of the money service: `rw-trade:sale:<id>`, `rw-trade:refund:<id>`, `rw-trade:till:<payout id>`, `rw-trade:due:<id>`. Payments from the pouch have no reference, they are in `rw_trade_sale` and `rw_trade_line`.

## Shared events

| Event | Payload |
| --- | --- |
| `rw:trade:exchanged` | `{ dealId, sides: [{ characterId, coins, goods: [{ item, amount }] }] }`, what each side gave |
| `rw:trade:sold` | `{ saleId, counterId, sellerId, buyerId, item, amount, price, fee, paidFrom }`, `price` for all pieces |

## Net events

| Event | Direction | Payload |
| --- | --- | --- |
| `rw-trade:open` | to the client | `{ locale, texts, view, text }` |
| `rw-trade:state` | to the client | `{ view, text, error }` |
| `rw-trade:settled` | to the client | `{ text }`, the last order is through, the page may send the next one |
| `rw-trade:done` | to the client | `{ text }`, the exchange has happened, the window closes by itself |
| `rw-trade:close` | both | `{}` |
| `rw-trade:do` | to the server | `{ action, … }` |

A view has `mode` `people`, `waiting`, `trade`, `shop`, `keeper` or `staff`. Actions: people `invite { to }`, `look`; waiting `withdraw`; trade `put { item, amount }`, `coins { amount }`, `confirm { revision, isConfirmed }`; shop `buy { id, amount, price }`; keeper `stock { item, amount, price }`, `price { id, price }`, `takeBack { id, amount }`, `empty`; staff `create { title, kind, owner }`, `assign { id, kind, owner }`, `remove { id }` with `kind` `person` or `job`.

## Commands

`/trade` opens the list of people nearby, `/shop` the counter in reach, `/shop manage` the staff page. All of them are only the fallback for the radial menu (Actions), the interact key and the staff panel.
