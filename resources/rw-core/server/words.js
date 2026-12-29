// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Config = require("./config");

const RESOURCE = "rw-core";
const TEXT_MAX = 20000;
const SPLIT_MIN = 6;
const ENDING_MAX = 2;
const ANY = "\\p{L}*";
const HIDDEN = /\p{Default_Ignorable_Code_Point}/gu;
const MARKS = /\p{M}/gu;
const NO_LETTERS = /[^\p{L}]+/gu;
const LONG_RUN = /(.)\1{2,}/gu;
const LOOKALIKES = {
  0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", ß: "ss",
  а: "a", в: "b", е: "e", і: "i", ј: "j", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", ѕ: "s", т: "t", у: "y", х: "x", ԁ: "d", ӏ: "l", һ: "h", ո: "n",
  α: "a", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x", ı: "i",
};
const LOOKALIKE = new RegExp(`[${Object.keys(LOOKALIKES).join("")}]`, "gu");
const BLOCKED_WORDS = [
  "arsch*", "*arschloch*", "hure*", "*hurensohn*", "*fotze*", "nutte*", "schlampe", "schlampen", "flittchen", "miststück*", "*missgeburt*",
  "bastard", "bastarde", "drecksau", "drecksäue", "drecksack", "drecksäcke", "scheißkerl*", "scheißkopf*", "hackfresse*", "halt die fresse", "vollidiot*",
  "fick", "ficke", "*ficken*", "ficker*", "mutterficker*", "kinderficker*", "fickst", "fickt", "fickte*", "gefickt*", "verfickt*", "wichser*", "wichsen", "wichst", "wixer*", "wixxer*", "wixen",
  "pisser", "verpiss*", "penner", "pennern", "spast", "spasten", "spasti", "spastis", "spacko*", "mongo", "mongos", "schwuchtel*", "schlappschwanz*",
  "kanake*", "kanacke*", "neger*", "nigger*", "nigga*", "judensau*", "untermensch*", "hitler*", "sieg heil", "nazi", "nazis",
  "sex", "sexy", "sexuell*", "analsex*", "oralsex*", "anal", "gangbang*", "*porno*", "porn", "porns", "penis", "penisse", "titte", "titten", "muschi", "muschis",
  "vagina*", "vulva", "klitoris", "hodensack*", "sperma", "schwanzlutscher*", "blowjob*", "handjob*", "dildo*", "bumsen", "orgasm*", "masturb*", "onanier*",
  "selbstbefriedig*", "erektion*", "ejakul*", "ejacul*", "entjungfer*", "vergewaltig*", "kinderschänder*", "pädophil*", "paedophil*", "pedophil*", "inzest*",
  "*fuck*", "cunt", "cunts", "bitch*", "whore*", "slut", "sluts", "slutty", "asshole*", "arsehole*", "dickhead*", "cocksucker*", "pussy", "pussies", "twat", "twats",
  "wanker*", "wanking", "faggot*", "retard", "retards", "retarded", "douchebag*", "scumbag*", "rapist*", "rape", "raped", "titties", "boobs", "cumshot*",
  "jerk off", "hentai*", "shemale*", "horny",
];

function isWordList(value) {
  return Array.isArray(value) && value.every((word) => typeof word === "string");
}

function readOwnWords() {
  const { blockedWords } = Config.load(RESOURCE, { blockedWords: BLOCKED_WORDS });
  if (isWordList(blockedWords)) return blockedWords;
  console.warn(`[${RESOURCE}] The setting blockedWords must be a list of words, the default applies.`);
  return BLOCKED_WORDS;
}

function simplify(text) {
  return text.normalize("NFKD").replace(HIDDEN, "").replace(MARKS, "").toLowerCase().replace(/(?<=\p{L})!(?=\p{L})/gu, "i");
}

function readings(text) {
  const plain = simplify(text.slice(0, TEXT_MAX));
  const versions = plain.includes("1") ? [plain, plain.replaceAll("1", "l")] : [plain];
  return versions.map((version) => version.replace(LOOKALIKE, (sign) => LOOKALIKES[sign]));
}

function readEntry(entry) {
  const [plain] = readings(entry);
  const letters = plain.replace(NO_LETTERS, "");
  if (!letters) return null;
  const isOpenAhead = plain.startsWith("*");
  const isOpenBehind = plain.endsWith("*");
  return { letters, isOpenBehind, pattern: `${isOpenAhead ? ANY : ""}${letters}${isOpenBehind ? ANY : ""}` };
}

function spelledOut(parts) {
  const runs = parts.map((part) => (part.length === 1 ? part : " ")).join("").split(" ");
  return runs.filter((run) => run.length > 2);
}

function wordsOf(parts) {
  const words = [...parts, ...spelledOut(parts)];
  return new Set(words.flatMap((word) => [word, word.replace(LONG_RUN, "$1"), word.replace(LONG_RUN, "$1$1")]));
}

function edgesOf(parts) {
  const starts = new Set();
  const ends = new Set();
  let length = 0;
  for (const part of parts) {
    starts.add(length);
    length += part.length;
    ends.add(length);
  }
  return { starts, ends };
}

function isSplitAcross(joined, { starts, ends }, { letters, isOpenBehind }) {
  const endings = Array.from({ length: isOpenBehind ? ENDING_MAX + 1 : 1 }, (_, extra) => extra);
  for (let at = joined.indexOf(letters); at >= 0; at = joined.indexOf(letters, at + 1)) {
    if (starts.has(at) && endings.some((extra) => ends.has(at + letters.length + extra))) return true;
  }
  return false;
}

function hits(text, entries, pattern) {
  const parts = text.split(NO_LETTERS).filter(Boolean);
  if ([...wordsOf(parts)].some((word) => pattern.test(word))) return true;
  const joined = parts.join("");
  const edges = edgesOf(parts);
  return entries.some((entry) => entry.letters.length >= SPLIT_MIN && isSplitAcross(joined, edges, entry));
}

const ownEntries = readOwnWords().map(readEntry).filter(Boolean);

function isBlocked(text, extra = []) {
  if (typeof text !== "string" || !text) return false;
  const entries = [...ownEntries, ...extra.map(readEntry).filter(Boolean)];
  if (!entries.length) return false;
  const pattern = new RegExp(`^(?:${entries.map((entry) => entry.pattern).join("|")})$`, "u");
  return readings(text).some((reading) => hits(reading, entries, pattern));
}

module.exports = { isBlocked };
