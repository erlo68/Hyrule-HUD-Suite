// Held carousels use Longshot's public pad filter, managed HUD, and native assignments where available.
import { has } from "longshot";
import { state, update } from "longshot/game";
import { pad } from "longshot/input";
import { claimant, command, registry } from "longshot/mods";
import permissions from "longshot/permissions";
import settings from "longshot/settings";
import { now } from "longshot/time";
import { mount, notify } from "longshot/ui";
import type { Age, PadButtons, Stick, Subscription } from "longshot";
import type { Mounted } from "longshot/ui";

import {
  CAROUSELS,
  assignCarouselItem,
  canChangeCarousel,
  carouselWindowActive,
  setArmoryWheelHidden,
  snapshotCarousel,
} from "./carousels.tsx";
import type { Carousel, Group, GroupId, Item, ShortcutGroup } from "./carousels.tsx";
import type { mountArmoryHud } from "./ArmoryHud.tsx";
import { MaskCarousel } from "./MaskCarousel.tsx";

const DIRECTIONS = [null, "dpadUp", "dpadDown", "dpadLeft", "dpadRight"] as const;
const HOLD_SETTINGS = [
  "carousel_hold_controls",
  "mask_hold_button",
  "armory_hold_button",
  "masquerade_carousel",
  "armory_carousel",
  "equip_arrow_shortcut",
] as const;
const HOLD_MS = 200;
const STICK_DEADZONE = 0.35;
const STICK_THRESHOLD = 0.65;

type Direction = NonNullable<(typeof DIRECTIONS)[number]>;
type Binding = Readonly<{ kind: Carousel; button: Direction }>;
type Step = { group: GroupId; direction: 1 | -1 };
type Gesture = {
  binding: Binding;
  map: string;
  age: Age | null;
  startedAt: number;
  active: boolean;
  stickReady: boolean;
  steps: Step[];
  mask: Item | null;
};

function configuredBindings(): Binding[] {
  const mask = settings.get("masquerade_carousel") && DIRECTIONS[settings.get("mask_hold_button")];
  const armory = settings.get("armory_carousel") && DIRECTIONS[settings.get("armory_hold_button")];
  // Duplicates leave the native button registered to neither carousel.
  if (mask && mask === armory) return [];
  const bindings: Binding[] = [];
  if (mask) bindings.push({ kind: "masquerade", button: mask });
  if (armory) bindings.push({ kind: "armory", button: armory });
  return bindings;
}

export function padShortcutConflictsWithHold(chord: string | null): boolean {
  if (
    !chord ||
    !settings.get("carousel_hold_controls") ||
    !permissions.has("input.write") ||
    !has("input.pad.intercept")
  ) {
    return false;
  }
  const buttons = chord.toLowerCase().split("+");
  return configuredBindings().some(({ button }) => {
    const dpad = button.toLowerCase();
    return buttons.includes(dpad) || buttons.includes(dpad.slice(4));
  });
}

function matchesButton(chord: string | null, button: Direction): boolean {
  const name = button.toLowerCase();
  const pad = chord?.toLowerCase();
  return pad === name || pad === name.slice(4);
}

export function armoryTapButton(chord: string | null): Direction | undefined {
  if (!padShortcutConflictsWithHold(chord)) return undefined;
  const button = configuredBindings().find((binding) => binding.kind === "armory")?.button;
  return button && matchesButton(chord, button) ? button : undefined;
}

function neutral(stick: Stick) {
  return Math.max(Math.abs(stick.x), Math.abs(stick.y)) <= STICK_DEADZONE;
}

function stickGroup(stick: Stick): GroupId | undefined {
  const { x, y } = stick;
  if (Math.abs(x) >= Math.abs(y) && Math.abs(x) >= STICK_THRESHOLD) return x < 0 ? "swords" : "shields";
  if (Math.abs(y) > Math.abs(x) && Math.abs(y) >= STICK_THRESHOLD) return y < 0 ? "ranged" : "armor";
  return undefined;
}

function nextEligible(group: Group, index: number, direction: 1 | -1): number {
  const length = group.items.length;
  const start = index < 0 ? (direction === 1 ? length - 1 : 0) : index;
  for (let distance = 1; distance <= length; distance++) {
    const candidate = (start + direction * distance + length) % length;
    if (group.items[candidate]?.eligible) return candidate;
  }
  return index;
}

function isShortcut(group: GroupId): group is ShortcutGroup {
  return group === "ranged" || group === "magic";
}

export function startHoldControls(
  armory: ReturnType<typeof mountArmoryHud>,
  equipOnTap?: (button: Direction) => boolean,
) {
  if (!has("input.pad.intercept")) {
    if (has("settings.setLocked")) {
      settings.setLocked("carousel_hold_controls", "This Longshot build does not support controller input filters.");
    }
    return;
  }

  const keybinds = registry("keybinds");
  let registered: { remove(): void }[] = [];
  let bindings: readonly Binding[] = [];
  let filter: Subscription | undefined;
  let render: Subscription | undefined;
  let prior: PadButtons | undefined;
  let session: Gesture | null = null;
  let completedMask: Gesture | null = null;
  let armoryFiltersWheel = false;
  let wheelHidden = false;
  let shown: {
    session: Gesture;
    window?: Mounted;
    groups: readonly Group[];
    cursors: number[];
    positions: (number | null)[];
    shortcut: string | undefined;
  } | null = null;

  function clearPanel() {
    shown?.window?.unmount();
    if (shown?.session.binding.kind === "armory") armory.show(null);
    shown = null;
  }

  function syncWheel() {
    const hide = armoryFiltersWheel && claimant("input.pad") === null;
    if (hide !== wheelHidden) {
      if (permissions.has("input.write")) setArmoryWheelHidden(hide);
      wheelHidden = hide;
    }
  }

  function draw() {
    // An exclusive controller claim may come and go without any change to this mod's settings.
    syncWheel();
    const game = state();
    const finished = completedMask;
    completedMask = null;
    const current = finished ?? session;
    if (
      !current?.active ||
      game.mode !== "play" ||
      game.loading ||
      current.map !== game.map ||
      current.age !== game.age ||
      carouselWindowActive()
    ) {
      clearPanel();
      return;
    }
    const native = canChangeCarousel(current.binding.kind);
    const masks = current.binding.kind === "masquerade";
    if (shown?.session !== current) {
      clearPanel();
      const groups = snapshotCarousel(current.binding.kind);
      const choices = masks ? null : armory.readShortcuts();
      let shortcut: string | undefined;
      const cursors = groups.map((group) => {
        const { id } = group;
        if (isShortcut(id)) {
          const equipped = group.items.find((item) => item.equipped);
          if (equipped) {
            shortcut = equipped.actor;
            armory.remember({ group: id, actor: equipped.actor });
          }
          const selected = group.items.findIndex((item) => item.actor === (equipped?.actor ?? choices?.[id]));
          if (selected !== -1) return selected;
        }
        const index = group.initialIndex;
        return group.items[index]?.eligible || (native && index === -1) ? index : nextEligible(group, -1, 1);
      });
      const positions = cursors.map((cursor, index) => {
        const group = groups[index];
        const item = group?.items[cursor];
        return item && (group.id !== "magic" || item.equipped || item.actor === choices?.magic) ? cursor : null;
      });
      const window = masks
        ? mount(<MaskCarousel items={groups[0]?.items ?? []} position={positions[0] ?? null} />, {
            surface: "hud",
            region: "top-left",
            margin: 14,
            hideWithGame: true,
          })
        : undefined;
      shown = { session: current, window, groups, cursors, positions, shortcut };
      if (!masks) armory.show({ groups, positions, native });
    }
    const cursors = [...shown.cursors];
    const positions = [...shown.positions];
    let changed = false;
    for (const step of current.steps.splice(0)) {
      const index = shown.groups.findIndex((group) => group.id === step.group);
      const group = shown.groups[index];
      const cursor = cursors[index];
      if (!group || cursor === undefined) continue;
      const next = nextEligible(group, cursor, step.direction);
      const item = group.items[next];
      if (!item?.eligible) continue;
      const shortcut = isShortcut(group.id);
      // Ranged weapons and spells share the same native slot. A one-item group can reclaim it.
      if (next === cursor && (!shortcut || shown.shortcut === item.actor)) continue;
      if (group.id === "masks") {
        current.mask = item.equipped ? null : item;
      } else if (native && !assignCarouselItem(group.id, item)) continue;
      if (isShortcut(group.id)) {
        shown.shortcut = item.actor;
        if (native) armory.remember({ group: group.id, actor: item.actor });
      }
      const count = group.items.length;
      const position = positions[index];
      positions[index] =
        position == null
          ? step.direction > 0
            ? next
            : next - count
          : position + ((count + (next - cursor) * step.direction) % count) * step.direction;
      cursors[index] = next;
      changed = true;
    }
    if (finished) {
      if (native && current.mask) assignCarouselItem("masks", current.mask);
      clearPanel();
      return;
    }
    if (changed) {
      shown.cursors = cursors;
      shown.positions = positions;
      if (masks) {
        shown.window?.update(<MaskCarousel items={shown.groups[0]?.items ?? []} position={positions[0] ?? null} />);
      } else {
        armory.show({ groups: shown.groups, positions, native });
      }
    }
  }

  function route(draft: Parameters<Parameters<typeof pad.intercept>[0]>[0]) {
    const buttons = { ...draft.buttons };
    const previous = prior;
    prior = buttons;
    const game = state();
    if (
      !draft.connected ||
      game.mode !== "play" ||
      game.loading ||
      game.map === null ||
      carouselWindowActive() ||
      claimant("input.pad") !== null
    ) {
      session = null;
      completedMask = null;
      return;
    }

    if (
      session &&
      (session.map !== game.map ||
        session.age !== game.age ||
        !bindings.some(
          (binding) => binding.kind === session?.binding.kind && binding.button === session.binding.button,
        ))
    ) {
      session = null;
    }
    if (!session && previous) {
      const pressed = bindings.filter(({ button }) => buttons[button] && !previous[button]);
      if (pressed.length === 1 && pressed[0]) {
        session = {
          binding: pressed[0],
          map: game.map,
          age: game.age,
          startedAt: now(),
          active: false,
          stickReady: false,
          steps: [],
          mask: null,
        };
      }
    }
    const current = session;
    if (!current) return;

    const { button, kind } = current.binding;
    if (!buttons[button]) {
      if (!current.active) {
        const equippedRanged = kind === "armory" && equipOnTap?.(button);
        // Give the tap back to the game if Armory could not equip a ranged weapon.
        if (!equippedRanged) draft.buttons[button] = true;
      } else if (kind === "masquerade") completedMask = current;
      session = null;
      return;
    }
    draft.buttons[button] = false;

    const wasActive = current.active;
    if (!wasActive && now() - current.startedAt >= HOLD_MS) {
      current.active = true;
      current.stickReady = neutral(draft.right);
    }
    if (!current.active) return;

    if (kind === "masquerade") {
      draft.buttons.zl = false;
      draft.buttons.zr = false;
      if (wasActive && previous) {
        const left = buttons.zl && !previous.zl;
        const right = buttons.zr && !previous.zr;
        if (left !== right) current.steps.push({ group: "masks", direction: left ? -1 : 1 });
      }
    } else {
      const stick = { ...draft.right };
      draft.right.x = 0;
      draft.right.y = 0;
      draft.buttons.rs = false;
      if (wasActive && buttons.rs && previous && !previous.rs) {
        current.stickReady = neutral(stick);
        current.steps.push({ group: "magic", direction: 1 });
      } else if (neutral(stick)) current.stickReady = true;
      else if (wasActive && current.stickReady) {
        const group = stickGroup(stick);
        if (group !== undefined) {
          current.stickReady = false;
          current.steps.push({ group, direction: 1 });
        }
      }
    }
  }

  function sync() {
    const configured = settings.get("carousel_hold_controls") ? configuredBindings() : [];
    const sharedTap = equipOnTap && armoryTapButton(settings.get("equip_arrow_shortcut").pad);
    for (const entry of registered) entry.remove();
    // The ranged shortcut setting already lists a shared tap-and-hold button.
    registered = configured
      .filter(({ kind, button }) => kind !== "armory" || button !== sharedTap)
      .map(({ kind, button }) =>
        keybinds.add({ id: `${kind}Hold`, label: `Hold for ${CAROUSELS[kind].title}`, pad: button }),
      );
    bindings = permissions.has("input.write") ? configured : [];
    armoryFiltersWheel =
      has("items.setQuickSelectHidden") &&
      bindings.some(({ kind }) => kind === "armory") &&
      canChangeCarousel("armory");
    syncWheel();
    if (bindings.length) {
      filter ??= pad.intercept(route);
      render ??= update.on(draw);
    } else {
      filter?.off();
      render?.off();
      filter = undefined;
      render = undefined;
      prior = undefined;
      session = null;
      completedMask = null;
      clearPanel();
    }
  }

  command(
    {
      id: "enableCarouselHolds",
      label: "Enable carousel hold controls",
      help: "Enable the configured D-pad holds to open Armory and Masquerade.",
    },
    () => {
      const configured = configuredBindings();
      if (!configured.length) {
        notify("Choose distinct carousel hold buttons in Hyrule HUD Suite settings.");
        return;
      }
      settings.set("carousel_hold_controls", true);
      const preview = configured.some(({ kind }) => !canChangeCarousel(kind));
      notify(
        preview
          ? "Carousel holds enabled. Equipping gear needs a supported Longshot build."
          : "Carousel controls are ready.",
      );
    },
  );
  settings.changed.on([...HOLD_SETTINGS], sync);
  permissions.changed.on(({ permission, granted }) => {
    if (permission === "items.read" && !granted) {
      session = null;
      completedMask = null;
      clearPanel();
    }
    if (permission === "input.write" || permission === "state.write" || permission === "items.read") sync();
  });
  sync();
}
