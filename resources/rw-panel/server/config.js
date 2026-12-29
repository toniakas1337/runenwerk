// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const KEY = /^[a-z0-9]{1,12}$/;
const FAST_TRAVEL = /^FT_[A-Za-z0-9_]{2,60}$/;
const WEATHER = /^[A-Za-z0-9_]{2,60}$/;
const MODULE = /^[a-z0-9_-]{2,60}$/;
const RESOURCE = "rw-panel";
const JOBS_FROM = "rw-jobs";
const POINTS_MAX = 500;
const MONEY_MAX = 10000;

const Locale = Core.locale(RESOURCE);

const config = Core.config(RESOURCE, {
  key: "f7",
  jobsFrom: JOBS_FROM,
  pointsMax: POINTS_MAX,
  moneyMax: MONEY_MAX,
  travel: [
    { group: "hogsmeade", id: "FT_CentralHogsmeade" },
    { group: "hogsmeade", id: "FT_Hogsmeade_North" },
    { group: "hogsmeade", id: "FT_Hogsmeade_South" },
    { group: "hogsmeade", id: "FT_Hogsmeade_West" },
    { group: "castle", id: "FT_HW_GreatHall" },
    { group: "castle", id: "FT_HW_Library" },
    { group: "castle", id: "FT_HW_HospitalWing" },
    { group: "castle", id: "FT_HW_HogwartsDungeon" },
    { group: "castle", id: "FT_HW_AstronomyTower" },
    { group: "castle", id: "FT_HW_Greenhouses" },
    { group: "castle", id: "FT_HW_Boathouse" },
    { group: "castle", id: "FT_HW_ViaductCourtyard" },
    { group: "common-rooms", id: "FT_HW_GryffindorCommonRoom" },
    { group: "common-rooms", id: "FT_HW_HufflepuffCommonRoom" },
    { group: "common-rooms", id: "FT_HW_RavenclawCommonRoom" },
    { group: "common-rooms", id: "FT_HW_SlytherinCommonRoom" },
  ],
  weather: [
    { id: "Clear" },
    { id: "LightClouds_01" },
    { id: "Overcast_01" },
    { id: "Misty_01" },
    { id: "LightRain_01" },
    { id: "Rainy" },
    { id: "Stormy_01" },
    { id: "SnowLight_01" },
    { id: "Snow_01" },
  ],
});

const groupNames = new Map(Object.entries(Locale.table("travel.groups.")));
const placeNames = new Map(Object.entries(Locale.table("travel.places.")));
const weatherNames = new Map(Object.entries(Locale.table("weather.names.")));

function whole(value, fallback) {
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function rows(list) {
  return (Array.isArray(list) ? list : []).filter((row) => row !== null && typeof row === "object" && !Array.isArray(row));
}

function nameOf(row, names) {
  return typeof row.name === "string" && row.name ? row.name : (names.get(row.id) ?? String(row.id));
}

const key = KEY.test(String(config.key ?? "").toLowerCase()) ? String(config.key).toLowerCase() : "f7";
const jobsFrom = MODULE.test(config.jobsFrom ?? "") ? config.jobsFrom : JOBS_FROM;
const travel = rows(config.travel)
  .map((row) => ({ group: String(groupNames.get(row.group) ?? row.group), name: nameOf(row, placeNames), id: String(row.id) }))
  .filter((destination) => FAST_TRAVEL.test(destination.id));
const weather = rows(config.weather)
  .map((row) => ({ id: String(row.id), name: nameOf(row, weatherNames) }))
  .filter((preset) => WEATHER.test(preset.id));
const limits = {
  points: whole(config.pointsMax, POINTS_MAX),
  money: whole(config.moneyMax, MONEY_MAX),
};

module.exports = { key, jobsFrom, travel, weather, limits };
