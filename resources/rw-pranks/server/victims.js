// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { SECOND_MS } = require("./config.js");
const { attempt, isOnline } = require("./base.js");

const FULL_BODY = "FullBody";

const spells = new Map();

function choose(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function lift(playerId) {
  const spell = spells.get(playerId);
  if (!spell) return;
  clearTimeout(spell.timer);
  spells.delete(playerId);
  const { player, victim, clip } = spell;
  if (!isOnline(player)) return;
  if (victim.face) attempt(() => player.setFacialEmotion(null));
  if (clip && player.clip?.path === clip) attempt(() => player.stopClip());
  if (victim.activity && player.getActivity?.()?.id === victim.activity) attempt(() => player.finishActivity());
  if (victim.animal) attempt(() => player.setAnimalForm(null));
}

function strike(player, { victim }) {
  lift(player.id);
  const clip = victim.clips?.length ? choose(victim.clips) : "";
  spells.set(player.id, { player, victim, clip, timer: setTimeout(() => lift(player.id), victim.seconds * SECOND_MS) });
  if (victim.animal) attempt(() => player.setAnimalForm({ species: victim.animal, size: victim.animalSize ?? 1 }));
  if (victim.face) attempt(() => player.setFacialEmotion(victim.face));
  if (victim.ability) attempt(() => player.playAbility(victim.ability, FULL_BODY));
  if (clip) attempt(() => player.playClip(clip, { loop: true, upperBody: victim.upperBody === true }));
  if (victim.activity) attempt(() => player.startActivity(victim.activity, victim.variant));
}

module.exports = { strike, lift, cleanUp: () => [...spells.keys()].forEach(lift) };
