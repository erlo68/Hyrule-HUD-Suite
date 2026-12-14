import { NotAvailableError } from "longshot";
import type { Handle } from "longshot";
import permissions from "longshot/permissions";
import * as ui from "longshot/ui";
import type { DpadHudElement } from "longshot/ui";

// Older Nightlies expose setHudVisibility for the minimap alone.
export const supportsDpadHud = typeof ui.dpadIconAnchor === "function" && typeof ui.setHudVisibility === "function";

export function dpadOverride(direction: DpadHudElement) {
  let handle: Handle | undefined;
  let available = supportsDpadHud;

  function setHidden(hide: boolean) {
    if (!hide || !permissions.has("ui.hud")) {
      handle?.release();
      handle = undefined;
    } else if (available && !handle) {
      try {
        handle = ui.setHudVisibility(direction, false);
      } catch (error) {
        // The script API can be present without a matching draw site in the host.
        if (!(error instanceof NotAvailableError)) throw error;
        available = false;
      }
    }
  }

  return {
    setHidden,
    get hidden() {
      return handle !== undefined;
    },
    anchor: () => (handle && permissions.has("ui.hud") ? ui.dpadIconAnchor(direction) : null),
  };
}

export const armoryBoots = dpadOverride("dpadDown");
export const maskStrip = dpadOverride("dpadUp");

export function useShortcutAnchor(icon: ReturnType<typeof dpadOverride>, visible = true) {
  return ui.useGame(
    () => (visible ? icon.anchor() : null),
    (a, b) => a?.x === b?.x && a?.y === b?.y,
  );
}
