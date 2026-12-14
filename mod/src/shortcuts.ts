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
  return chord
    ?.toLowerCase()
    .split("+")
    .map((button) =>
      button
        .replace(/^dpad/, "")
        .replace(/^lstick$/, "ls")
        .replace(/^rstick$/, "rs"),
    )
    .sort()
    .join("+");
}
function sameBinding(a: KeybindValue, b: KeybindValue) {
  return a.key === b.key && a.pad === b.pad;
}

function registerAction(key: Shortcut, configured: KeybindValue, effective: KeybindValue) {
  if (sameBinding(configured, effective)) return action(key);

  // Longshot snapshots the setting when it creates the action. Keep the player's binding for the Keybinds page.
  settings.set(key, effective);
  try {
    return action(key);
  } finally {
    settings.set(key, configured);
  }
}

export function startShortcuts(equipmentAvailable: boolean, armory: ReturnType<typeof mountArmoryHud>) {
  const displays = equipmentAvailable ? SHORTCUTS : SHORTCUTS.slice(0, 2);
  const available: Binding[] = displays.map(([key, target]) => ({
    key,
    run: () => {
      if (state().mode === "play") settings.set(target, !settings.get(target));
    },
  }));
  for (const kind of CAROUSEL_KINDS) {
    available.push({ key: CAROUSELS[kind].shortcut, run: () => openCarousel(kind) });
  }
  available.push({ key: EQUIP_RANGED, run: () => armory.equipRanged() });
  const actions = new Map<Shortcut, { handle: Action; binding: KeybindValue }>();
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
      const equipRanged = key === EQUIP_RANGED;
      const enabled = canRead && (!equipRanged || rangedEnabled);
      const keyAvailable =
        enabled &&
        keyboard !== undefined &&
        !configured.some((other) => other.key !== key && other.keyboard === keyboard);
      const padAvailable =
        enabled && pad !== undefined && !configured.some((other) => other.key !== key && other.pad === pad);
      const tap = equipRanged && padAvailable ? armoryTapButton(binding.pad) : undefined;
      if (tap) sharedTap = tap;
      const effective: KeybindValue = {
        key: keyAvailable ? binding.key : null,
        pad: padAvailable && !padShortcutConflictsWithHold(binding.pad) ? binding.pad : null,
      };
      const useAction = effective.key !== null || effective.pad !== null;
      const current = actions.get(key);
      if (current && !sameBinding(current.binding, effective)) {
        current.handle.release();
        actions.delete(key);
      }
      if (useAction && !actions.has(key)) {
        const handle = registerAction(key, binding, effective);
        handle.pressed.on(run);
        actions.set(key, { handle, binding: effective });
      }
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
