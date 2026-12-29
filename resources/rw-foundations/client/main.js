// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const HmpInput = Imports.get("hmp-lib").input;

const RESOURCE = "rw-foundations";

function lock(module, id) {
  HmpInput.controls.acquire({ resource: module, id });
}

function release(module, id) {
  return HmpInput.controls.release({ resource: module, id });
}

Core.provide(RESOURCE, "input", { lock, release });
