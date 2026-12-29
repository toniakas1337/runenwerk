# Architecture

| Part | Resource | Task |
| --- | --- | --- |
| Core | `rw-core` | Registers and hands out services, reads settings and language files, limits requests, checks at start what is missing. Contains no game content and does not know Foundations. |
| Bridge | `rw-foundations` | The only resource that uses the `hmp-*` resources of Foundations. Offers their functions as services. Each service can be switched off in `data/rw-foundations.json` when a module of your own takes over. |
| Modules | `rw-<name>` | Everything else. |

## Rules for modules

1. A module depends on `rw-core` only. `Imports.get` fetches nothing but the core: `const Core = Imports.get("rw-core").core;`
2. `hmp-*` resources and `hmp:…` events appear in `rw-foundations` only.
3. The engine of ArcaneMP can be used by every module directly: `Events`, `World`, `Voice`, `Web`, `Key`, `Game` and so on.
4. Another module is reached through services and shared events, never through its files, its tables or its metadata.
5. Nothing that belongs to one server is fixed in the code. The server name comes from `Core.serverName()`, everything else from the settings.
6. Services return plain values: numbers, texts, lists, flat objects, functions, and engine objects such as `player`. ArcaneMP copies what one resource hands to another, so a `Map`, a `Proxy` or a class does not arrive.
7. Text for players is in `locales/`, never in the code.

Exceptions: `rw-discord` has to reject players even if the core does not run, so the core is only optional there. `rw-menu`, `rw-pause` and `rw-panel` exchange a few events with other modules directly; they are listed in [Services](services.md#10-contacts-between-modules-ids-and-menu-entries).

## A module

```
resources/my-weather/
  package.json
  server/main.js
  client/main.js
  page/index.html
  locales/en.json
  locales/de.json
```

```json
{
  "name": "my-weather",
  "version": "0.1.0",
  "private": true,
  "mafiahub": {
    "serverScripts": ["server/main.js"],
    "resourceDependencies": [{ "name": "rw-core", "version": "0.3.0" }],
    "errorBehavior": "stop"
  },
  "runenwerk": {
    "provides": { "weather": ["today"] },
    "requires": ["characters", "notify"],
    "optional": ["money"]
  }
}
```

`provides` names each service with its functions. `requires` and `optional` name services, not modules.

```js
const Core = Imports.get("rw-core").core;

const RESOURCE = "my-weather";

const Characters = Core.service("characters");
const Notify = Core.service("notify");
const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, { forecast: "rain" });

Core.provide(RESOURCE, "weather", { today: () => config.forecast });

Core.when(RESOURCE, ["characters", "notify"], () => {
  for (const { player, character } of Characters.sessions()) {
    if (character) Notify.info(player, { text: Locale.text("hello", { name: character.name }) });
  }
});

Events.on("rw:character:ready", ({ player, character }) => {
  Notify.info(player, { text: Locale.text("hello", { name: character.name }) });
});
```

- `Core.service(name)` can stand at the top of the file, even if the provider starts later. The service is looked up when one of its functions is called.
- `Core.when(module, names, run)` runs the setup once all named services are there.
- `Core.has(name)` asks for an optional service before it is used.
- In the client `Core.service(name, parts)` needs the list of functions, because the client cannot read manifests.

## Start and stop

Modules may start in any order. When a module stops, the core removes its services, places, pages and windows. Two modules cannot provide the same service: the second one gets an error. To replace a module, remove the old one or switch the service off in `data/rw-foundations.json`.

## Data

Modules store data in two ways: in tables of their own (`rw_<module>_…`, see [Database](database.md)) and in the metadata of a character through the service `meta`, under keys that start with the name of the module.
