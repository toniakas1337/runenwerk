// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PROPS = "/Game/Environment/Hogwarts/Meshes/Props";
const SANCTUARY = "/Game/Gameplay/Sanctuary/Meshes/Props";

function mesh(folder, name) {
  return { path: `${folder}/${name}.${name}` };
}

const FLASK = mesh(SANCTUARY, "SM_Sanc_GlassContainer_Dwiz_01A");

module.exports = {
  wand: mesh(PROPS, "SM_HW_DAO_HandBox_A"),

  "pet:owl": mesh("/Game/RiggedObjects/Creatures/Owl", "SK_EagleOwl"),

  "prank-toadbox": mesh(PROPS, "SM_HW_DAO_JewelryBox_A"),
  "prank-bats": mesh(PROPS, "SM_HW_DAO_Bat"),
  "prank-raincloud": mesh(PROPS, "SM_HW_DAO_WizardySphere_B"),
  "prank-dungbomb": mesh(PROPS, "SM_HW_Pot_A"),
  "prank-slippowder": mesh(PROPS, "SM_HW_Urn_A"),
  "prank-dancedust": mesh(SANCTUARY, "SM_Sanc_SkullJar_Dwiz_01A"),

  apple: mesh("/Game/Environment/BanditCamps/Bandit_Camp_Shared_Props/Food", "SM_BCProps_Apple_A_2bite"),

  WoundCleaning: FLASK,
  Edurus: FLASK,
  Maxima: FLASK,
  AMFillPotion: FLASK,
  AutoDamagePotion: FLASK,
  FelixFelicis: FLASK,
  InvisibilityPotion: FLASK,
  HorklumpJuice: FLASK,
  LeechJuice: FLASK,

  Dittany_Byproduct: mesh(PROPS, "SM_HW_PC_PotionsIngredient_DriedHerbs1"),
  Mandrake_Byproduct: mesh(PROPS, "SM_HW_PC_PotionsIngredient_Plants2"),
  VenomousTentacula_Byproduct: mesh(PROPS, "SM_HW_PC_PotionsIngredient_Tentacles"),
  ChompingCabbage_Byproduct: mesh(PROPS, "SM_HW_PC_PotionsIngredient_Leaves"),
  Spider_Fang: mesh(PROPS, "SM_HW_PC_PotionsIngredient_Teeth"),
};
