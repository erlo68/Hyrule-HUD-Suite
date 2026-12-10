// Hyrule Magic originated with PixelSage. Infinite Magic adapts MelianLuthien's Wayfarer.
import { has } from "longshot";
import { update } from "longshot/game";
import permissions from "longshot/permissions";
import * as player from "longshot/player";
import settings from "longshot/settings";
import type { Subscription } from "longshot";

export function startMagic() {
  const canRefill = has("player.magic") && has("player.refillMagic");
  if (!canRefill) {
    if (has("settings.setLocked")) {
      settings.setLocked("infinite_magic", "This Longshot build does not support native magic refill.");
    }
    return;
  }

  let refill: Subscription | undefined;
  function sync() {
    if (permissions.has("state.write") && settings.get("infinite_magic")) {
      refill ??= update.on(() => {
        const meter = player.magic();
        if (meter?.acquired && meter.current < meter.capacity) player.refillMagic();
      });
    } else {
      refill?.off();
      refill = undefined;
    }
  }

  settings.changed.on(["infinite_magic"], sync);
  permissions.changed.on(({ permission }) => {
    if (permission === "state.write") sync();
  });
  sync();
}
