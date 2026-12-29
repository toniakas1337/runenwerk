# Look

All windows are web pages in `resources/<module>/page/`. What they share is the page kit in `resources/rw-core/kit/`: style sheets, scripts, fonts and pictures. There is no build step. Every script of the kit defines globals, the scripts of a page share them.

`install.sh` copies the kit into `page/kit/` of every module. Change the kit in one place and install again.

## Your own look

Keep your changes in a folder of your own and pass it to the script:

```sh
bash install.sh <server> my-look
```

Files in `my-look/` replace files of the same name in the kit. Files in `my-look/modules/<module>/` replace files of that module, for example `my-look/modules/rw-hud/page/logo.png`.

| File | What it does |
| --- | --- |
| `theme.css` | All colours as custom properties, for example `--rw-gold` for the accent and `--rw-paper` for text. Copy the one from the kit and change the values. |
| `crests.js`, `crests.css` | The signs and colours of the four houses. A drawing with the id `crest-<house>` and the view box `0 0 100 120` is used wherever a house is shown. |
| `art/` | Pictures of the book in which many windows are drawn. |
| `modules/rw-hud/page/logo.png` | Sign shown by the hud |
| `modules/rw-pause/page/art/` | Pictures of the letter on Esc |

## Files of the kit

| File | Content |
| --- | --- |
| `base.css`, `base.js`, `text.js` | Needed on every page, in this order, before anything else |
| `theme.css` | Colours |
| `parts.css`, `parts.js`, `shapes.js`, `sparks.js` | Buttons, frames, signs, effects |
| `content.css`, `prose.css` | Lists, tables, running text. `content.css` loads `prose.css`. |
| `book.css`, `book.js`, `binding.css`, `opening.css`, `pages.css`, `pages.js` | The open book |
| `forms.css`, `forms.js` | Forms and amounts |
| `crests.css`, `crests.js` | House signs |
| `fonts/` | IM Fell English, Cinzel and Alegreya Sans under the SIL Open Font License, licence texts included |

## Texts on a page

A page contains no text for players. HTML names a key, the server sends the texts:

```html
<h1 data-t="title"></h1>
<input data-t-placeholder="search" />
```

| Name | Does |
| --- | --- |
| `setTexts(code, table)` | Stores the language and the texts and fills the page |
| `t(key, values)` | Returns a text, `{name}` is filled from `values` |
| `plural(key, count, values)` | Picks `key.one`, `key.other` and so on by the rules of the language |
| `applyTexts(root)` | Fills parts that were built later |
| `loadPreviewTexts(url)` | Loads a language file of the module outside the game |

## Preview without the game

Most pages have a `preview.js` that fills them with sample data when they are opened in a browser. Serve `resources/<module>/` with any web server after the kit has been copied and open `page/index.html`.
