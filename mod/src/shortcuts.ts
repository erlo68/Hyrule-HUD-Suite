import { state } from "longshot/game";
import { action } from "longshot/input";
import permissions from "longshot/permissions";
import settings from "longshot/settings";
import type { Action, KeybindValue } from "longshot";

import type { mountArmoryHud } from "./ArmoryHud.tsx";
import type { BootBinding } from "./boots-controls.ts";
import { CAROUSELS, CAROUSEL_KINDS, openCarousel } from "./carousels.tsx";
import { readArmoryBoots, readEquipment } from "./equipment.ts";
import { armoryTapButton, padShortcutConflictsWithHold } from "./hold-controls.tsx";
import { inHall } from "./hud-layout.ts";

const SHORTCUTS = [
  ["clock_shortcut", "hud_of_time"],
  ["wallet_shortcut", "rupee_counter"],
  ["armory_shortcut", "hyrule_armory"],
] as const;

const EQUIP_RANGED = "equip_arrow_shortcut";
type Shortcut =
  | (typeof SHORTCUTS)[number][0]
  | (typeof CAROUSELS)[keyof typeof CAROUSELS]["shortcut"]
  | typeof EQUIP_RANGED;
type Binding = Readonly<{ key: Shortcut; run(): void }>;

function canonicalPad(chord: string | null) {
  if (!chord) return undefined;
  const buttons = chord
    .toLowerCase()
    .split("+")
    .map((button) =>
      button
        .trim()
        .replace(/^dpad/, "")
        .replace(/^lstick$/, "ls")
        .replace(/^rstick$/, "rs"),
    );
  return [...new Set(buttons)].sort().join("+");
}

function sameBinding(a: KeybindValue, b: KeybindValue) {
  return a.key === b.key && a.pad === b.pad;
}

export function startShortcuts(equipmentAvailable: boolean, armory: ReturnType<typeof mountArmoryHud>) {
  const displays = equipmentAvailable ? SHORTCUTS : SHORTCUTS.slice(0, 2);
  const available: Binding[] = displays.map(([key, target]) => ({
    key,
    run: () => {
      const game = state();
      if (game.mode === "play" && !inHall(game.map)) settings.set(target, !settings.get(target));
    },
  }));
  for (const kind of CAROUSEL_KINDS) {
    available.push({ key: CAROUSELS[kind].shortcut, run: () => openCarousel(kind) });
  }
  available.push({ key: EQUIP_RANGED, run: () => armory.equipRanged() });
  const actions = new Map<Shortcut, { handle: Action; binding: KeybindValue; press?: () => void }>();
  let sharedTap: ReturnType<typeof armoryTapButton>;

  function sync() {
    const canRead = permissions.has("input.read");
    const rangedEnabled = settings.get("armory_carousel") && settings.get("carousel_hold_controls");
    const configured = available.map(({ key, run }) => {
      const binding = settings.get(key);
      return { key, run, binding, keyboard: binding.key?.toLowerCase(), pad: canonicalPad(binding.pad) };
    });

    sharedTap = undefined;
    for (const { key, run, binding, keyboard, pad } of configured) {
      // Longshot rebinds live actions on settings changes. Never rewrite a
      // player's keybind to filter it, even temporarily.
      let current = actions.get(key);
      if (current && (!canRead || !sameBinding(current.binding, binding))) {
        current.handle.release();
        actions.delete(key);
        current = undefined;
      }
      if (!canRead || (!keyboard && !pad)) continue;
      if (!current) {
        const handle = action(key);
        handle.pressed.on(() => actions.get(key)?.press?.());
        current = { handle, binding };
        actions.set(key, current);
      }
      current.press = undefined;
      if (key === EQUIP_RANGED && !rangedEnabled) continue;

      const sameKey = configured.filter((other) => keyboard && other.key !== key && other.keyboard === keyboard);
      const samePad = configured.filter((other) => pad && other.key !== key && other.pad === pad);
      const reserved = padShortcutConflictsWithHold(binding.pad);
      if (key === EQUIP_RANGED && !samePad.length) sharedTap = armoryTapButton(binding.pad);
      const keyAllowed = !!keyboard && !sameKey.length;
      const padAllowed = !!pad && !samePad.length && !reserved;
      if (!keyAllowed && !padAllowed) continue;

      // Actions see physical chords, while the carousel sees mapped buttons.
      // On a reserved row only a between-frame keyboard tap is unambiguous.
      // The carousel handles its own tap on release.
      const { handle } = current;
      if (reserved) {
        current.press = () => {
          if (!handle.held()) run();
        };
        continue;
      }

      // All actions sharing an input become held together, even after remapping.
      const peers = sameKey.length ? sameKey : samePad;
      current.press = () => {
        if (peers.length && (handle.held() ? peers.every((peer) => actions.get(peer.key)?.handle.held()) : !keyAllowed))
          return;
        run();
      };
    }
  }

  settings.changed.on(
    available.map(({ key }) => key),
    sync,
  );
  permissions.changed.on(({ permission }) => {
    if (permission === "input.read" || permission === "input.write") sync();
  });
  settings.changed.on(
    ["carousel_hold_controls", "mask_hold_button", "armory_hold_button", "armory_carousel", "masquerade_carousel"],
    sync,
  );
  sync();
  return (button: string, bootBindings: readonly BootBinding[]) => {
    if (button !== sharedTap) return false;
    if (armory.equipRanged()) return true;
    if (button !== "dpadDown" || !bootBindings.length) return false;

    // Reserve an empty ranged tap only if Armory can toggle the assigned boots.
    const assigned = readEquipment("EquipBoot");
    return (
      bootBindings.some(({ actor }) => actor === assigned) && readArmoryBoots().some(({ actor }) => actor === assigned)
    );
  };
}
