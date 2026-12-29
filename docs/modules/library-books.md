# Book files of the library

Long books live as one JSON file each in `resources/rw-library/books/<id>.json`. The short books of the first version stay in the locale files and keep working. This page is the contract between the people who write books and the code that loads them.

## Shape

```json
{
  "id": "charms-1",
  "kind": "textbook",
  "subject": "charms",
  "year": 1,
  "shelf": "open",
  "de": {
    "title": "…",
    "author": "…",
    "about": "One sentence for the shelf.",
    "chapters": [
      {
        "title": "…",
        "text": ["First paragraph.", "Second paragraph."],
        "questions": [
          { "ask": "…?", "answers": ["…", "…", "…", "…"], "right": 2 }
        ]
      }
    ]
  }
}
```

| Field | Meaning |
| --- | --- |
| `id` | Equal to the file name. Lower-case letters, digits and hyphens, 3 to 32 characters. |
| `kind` | `textbook`, `history`, `reference` or `story`. |
| `subject`, `year` | Textbooks only: subject id of rw-school (`charms`, `defence`, `transfiguration`, `potions`, `herbology`, `flying`) and the class it is written for. |
| `shelf` | `open` for everything written so far. `forbidden` is reserved. |
| `de`, `en` | One block per language. `de` is required, `en` may be missing: the server then shows the German text. |
| `title`, `author`, `about` | Title, invented author, one sentence for the shelf (at most 140 characters). |
| `chapters[].title` | Chapter heading. |
| `chapters[].text` | Paragraphs as plain text. No markup, no line breaks inside a paragraph. |
| `chapters[].questions` | Questions about this chapter. `answers` has exactly four entries, `right` is the index of the only right one. |

## Rules for the content

- A textbook has exactly 8 chapters, one for each week of a school year. Each chapter has 250 to 400 words and exactly 5 questions.
- Other books have 4 to 8 chapters of 250 to 450 words. `history` and `reference` carry 3 questions per chapter so that a teacher can set them as homework. `story` has none: `"questions": []`.
- A question can be answered from the text of its chapter alone, and only from it. The wrong answers are plausible. The right answer is not always in the same position and not always the longest.
- If a block `en` exists it has the same number of chapters and questions, and the same `right` in each question.
- Everything is our own text. Nothing is taken or retold from the novels, the films or the game, and no title or author of a book that exists in that world is used. Known spells, plants and creatures are named and described in our own words.
