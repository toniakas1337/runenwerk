# rw-core

State: In use on our server.

The core connects the modules. It registers services, reads settings and language files, limits requests, filters words and reports at start what is missing. It has no window, no table and no game content. Everything else depends on it.

The complete API is in [Services](../services.md#2-core-api-rw-core).

## Settings (`data/rw-core.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `serverName` | `"Our Server"` | name shown in chat announcements, windows and rejections |
| `locale` | `"en"` | language of all modules, `en` or `de`, or a code you have added files for |
| `blockedWords` | list in `server/words.js` | words not allowed in texts of players, see [Word filter](../services.md#word-filter). A list in the file replaces the default one completely. |

## Check at start

Four seconds after the last module has started, the core writes into the log:

- which module requires a service nobody provides;
- which module announced a service in its manifest and did not register it, or without all of its functions;
- which module is still waiting and therefore not set up;
- the number of modules and all services.

## Language files

The texts of a module come from three files, later ones win: `resources/<module>/locales/en.json`, `resources/<module>/locales/<locale>.json`, `data/locales/<locale>/<module>.json`. Keys are nested objects. `{name}` is a placeholder. Texts that depend on a number have the forms of `Intl.PluralRules`, such as `one` and `other`, and `{count}`.
