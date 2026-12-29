# Getting started

This is an early alpha build. A lot of it is unfinished, and some things do not work as intended yet. Some modules have only been tried on our own server, others not in live play at all. Interfaces, settings and database tables may change without notice. It is not meant for a live server yet: try it on a test server with a database you can lose. The page of each module says what has been confirmed in the game.

## What you need

- An ArcaneMP server, version 1.20.0 or newer.
- ArcaneMP Foundations, version 0.15.0 or newer. Foundations are a separate project with their own licence. They are not part of this repository; get them from ArcaneMP and follow their `INSTALL.md`.
- MariaDB 10.6 or newer. Foundations also run with MySQL, but `rw-bank`, `rw-housing` and `rw-rumors` use `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`, which MySQL does not know. On MySQL these three modules do not finish their setup.
- A Discord bot of your own if you want to use `rw-discord`. See [Discord bridge](discord-bridge.md). Without a bot leave this module out.

`<server>` below is the folder of your ArcaneMP server, the one that contains `resources/`.

## 1. Install Foundations

Set up Foundations and their database first, and start the server once without Runenwerk. Runenwerk uses the same database through Foundations, so there is nothing else to configure for it.

## 2. Copy the modules

`install.sh` copies the modules and the page kit. It runs in any bash, on Windows for example in Git Bash:

```sh
bash install.sh <server>
```

It replaces the folders of the modules in `<server>/resources` and does not touch `<server>/data`.

By hand it is two steps:

1. Copy every folder from `resources/` to `<server>/resources/`.
2. Copy the content of `resources/rw-core/kit/` into a folder `page/kit/` of every module that has a folder `page/`. The game serves the pages of each module from its own folder, so each one needs its own copy. Without it the windows stay without style and do not work.

Repeat the second step after every update.

## 3. Choose the modules

Every folder in `resources/` is a module. `rw-core` and `rw-foundations` are always needed. Leave out what you do not want by deleting its folder from `<server>/resources`. The table in [Services](services.md#2-core-api-rw-core) shows what each module requires and what it can use. Four seconds after the last module has started, `rw-core` writes into the log which required services are missing.

**`rw-discord` rejects everybody as long as it cannot reach a Discord bridge.** Delete its folder if you have none. `rw-staff` then keeps working, but `rw-core` reports that it is still waiting for `discord`, and staff rights have to be set in Foundations, see below.

## 4. Settings

Every module reads `<server>/data/<module>.json`. All files are optional. What you leave out keeps its default. Objects are merged, a list in the file replaces the whole default list.

Start with `data/rw-core.json`:

```json
{
  "serverName": "My Server",
  "locale": "en"
}
```

`examples/data/` contains a few files to start from. Copy only the ones you need and change them. The settings of each module are on its page in [modules](README.md#modules).

`rw-panel` shows and changes most of these settings in the game. A change is written into the same files and takes effect with the next start of the server.

Some settings of Foundations should be changed as well, so that both do not offer the same thing twice. They are listed in [Foundations settings](foundations-settings.md).

## 5. Language

`locale` in `data/rw-core.json` sets the language of all modules, `en` and `de` are included. A text that is missing in the chosen language comes from the English file.

To change single texts, write only these into `data/locales/<code>/<module>.json`, with the same keys as in the `locales/` folder of the module:

```json
{
  "page": {
    "chapters": {
      "rules": {
        "age": "We play from the age of 18."
      }
    }
  }
}
```

These files win over the ones of the module and survive an update.

For a new language copy `locales/en.json` of every module to `locales/<code>.json` and translate it.

## 6. Staff rights

Staff roles come from groups on the player account in Foundations: `admin` with the grades 1 to 4 (support, moderation, administration, lead), `gamemaster` and `developer`. The account has to be verified. What each role may do is in [rw-staff](modules/staff.md).

- With `rw-discord` and a bot the groups follow the Discord roles by themselves.
- Without them set the groups with the tools of Foundations. For the first administrator Foundations have a bootstrap secret, described in the documentation of `hmp-admin`.

## 7. First start in the game

Most modules need places in the world: the bank counter, the shop for the wand, tables, desks, notice boards. Nothing is set after the installation.

1. Log in with an account that has the role `lead` or `administration`.
2. Open the staff panel with F7 or `/staff`.
3. The section "Places" lists every kind of place and what is still missing. Walk to the spot, choose the kind and set it.
4. The section "Manage" opens the staff pages of the modules, for shops, travel, lodgings and others.

`rw-arrival` works without its places too: without a wand shop new characters go straight to the hat, without a place for the hat the ceremony opens where the character stands.

Set the start of your school year in `data/rw-school.json` before the first lesson, see [rw-school](modules/school.md).

## Time zone

Lessons, meals, curfew and the real clock use the time zone of the server process. Set the variable `TZ` if it is not yours. `rw-post` (`timeZone`) and `rw-housetasks` (`week.timeZone`) have a setting of their own, default `Europe/Berlin`.

## Updates

Run `install.sh` again and restart the server. Tables are extended by the modules themselves. Keep your own changes in `data/` and, for the look, in a folder of your own ([Look](look.md)), not in `resources/`.
