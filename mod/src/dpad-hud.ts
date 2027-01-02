import { NotAvailableError } from "longshot";
import type { Handle } from "longshot";
import permissions from "longshot/permissions";
import { now } from "longshot/time";
import * as ui from "longshot/ui";
import type { DpadHudElement } from "longshot/ui";
import { readHudInset } from "./hud-layout.ts";

// Older Nightlies expose setHudVisibility for the minimap alone.
export const supportsDpadHud = typeof ui.dpadIconAnchor === "function" && typeof ui.setHudVisibility === "function";

// On both 16:9 and ultrawide the native shortcut centres are 144 virtual pixels
// from the HUD's left edge. Use that distance when an unassigned icon has no anchor.
const STOCK_D_PAD_X = 144;
export const LEGACY_HUD_MARGIN = 14;

// Longshot can report no shortcut centre for 200 ms after the last menu draw.
// Retain the last position only on resume, until a fresh anchor or the timeout.
export function resumeAnchor() {
  let last: ReturnType<typeof ui.dpadIconAnchor> = null;
  let until = -1;
  return {
    resume() {
      until = now() + 250;
    },
    read(point: ReturnType<typeof ui.dpadIconAnchor>) {
      if (!point && last && until >= 0 && now() < until) return last;
      until = -1;
      last = point;
      return point;
    },
  };
}

export function dpadOverride(direction: DpadHudElement) {
  let handle: Handle | undefined;
  let available = supportsDpadHud;
  const position = resumeAnchor();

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
    direction,
    setHidden,
    get hidden() {
      return handle !== undefined;
    },
    resume: position.resume,
    anchor: () => position.read(handle && permissions.has("ui.hud") ? ui.dpadIconAnchor(direction) : null),
  };
}

export const armoryBoots = dpadOverride("dpadDown");
export const maskStrip = dpadOverride("dpadUp");

// The old stacked HUD was measured separately for the mask strip and Armory at 1920×1080.
export function legacyShortcutPosition(direction: DpadHudElement, picture: ReturnType<typeof ui.screen>) {
  const width = picture ? picture.width / picture.scale : 1920;
  const height = picture ? picture.height / picture.scale : 1080;
  return { x: (direction === "dpadUp" ? 110 : 107) * (width / 1920), y: undefined, height };
}

export function useShortcutPosition(icon: ReturnType<typeof dpadOverride>, visible = true) {
  return ui.useGame(
    () => {
      if (!supportsDpadHud || (icon.direction === "dpadUp" && !icon.hidden)) {
        return legacyShortcutPosition(icon.direction, visible && typeof ui.screen === "function" ? ui.screen() : null);
      }
      const anchor = visible ? icon.anchor() : null;
      // An unassigned shortcut (notably Child Link's) may have no native picture.
      const x = anchor?.x ?? STOCK_D_PAD_X + (visible ? readHudInset() : 0);
      return { x, y: anchor?.y, height: 1080 };
    },
    (a, b) => a.x === b.x && a.y === b.y && a.height === b.height,
  );
}
