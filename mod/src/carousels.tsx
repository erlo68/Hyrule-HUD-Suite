// Carousels based on PixelSage's Hyrule Armory and Hyrule Masquerade.
import { has } from "longshot";
import { state, update } from "longshot/game";
import * as inventory from "longshot/items";
import { command } from "longshot/mods";
import permissions from "longshot/permissions";
import settings from "longshot/settings";
import { Box, Icon, Pressable, Text, Window, mount, notify, styles, useState } from "longshot/ui";
import type { EquipmentSlot, Subscription } from "longshot";
import type { Mounted, StyleRef } from "longshot/ui";
import { dpadOverride } from "./dpad-hud.ts";
import { inHall } from "./hud-layout.ts";

import {
  ARMOR,
  ARROWS,
  DEKU_SEEDS,
  DEFAULT_TUNIC,
  FAIRY_MAGIC,
  LENS_OF_TRUTH,
  SHIELDS,
  SLINGSHOT,
  SWORDS,
  eligibleAge,
  readEquipment,
  unlockedMasks,
} from "./equipment.ts";
import type { EquipSlot } from "./equipment.ts";

export const CAROUSELS = {
  armory: {
    title: "Armory carousel",
    setting: "armory_carousel",
    shortcut: "open_armory_carousel",
    command: "browseArmory",
  },
  masquerade: {
    title: "Masquerade carousel",
    setting: "masquerade_carousel",
    shortcut: "open_masquerade_carousel",
    command: "browseMasks",
  },
} as const;
export type Carousel = keyof typeof CAROUSELS;
export const CAROUSEL_KINDS = ["armory", "masquerade"] as const;

export type Item = Readonly<{ actor: string; label: string; status: string; equipped: boolean; eligible: boolean }>;
export type GroupId = "swords" | "armor" | "shields" | "ranged" | "magic" | "masks";
export type Group = Readonly<{ id: GroupId; label: string; items: readonly Item[]; initialIndex: number }>;
export type ShortcutGroup = "ranged" | "magic";
export type ShortcutChoice = { group: ShortcutGroup; actor: string };

const SHORTCUTS: readonly ShortcutChoice[] = [
  ...Object.keys(ARROWS).map((actor) => ({ group: "ranged" as const, actor })),
  ...Object.keys(FAIRY_MAGIC).map((actor) => ({ group: "magic" as const, actor })),
];

const NATIVE_SLOTS: Record<Exclude<EquipSlot, "EquipBoot">, EquipmentSlot> = {
  EquipWeapon: "weapon",
  EquipArmor: "tunic",
  EquipShield: "shield",
  EquipHeadArmor: "accessory",
};
const GROUP_SLOTS: Partial<Record<GroupId, EquipmentSlot>> = {
  swords: "weapon",
  armor: "tunic",
  shields: "shield",
  masks: "accessory",
};

function nativeItem(actor: string) {
  return actor === "Item_Arrow_Normal" ? "Weapon_Range_Bow" : actor;
}

export function readNativeShortcut(): ShortcutChoice | undefined {
  return SHORTCUTS.find(({ actor }) => inventory.nativeItemSelected(nativeItem(actor)) === true);
}

export function supportsCarouselChanges(kind: Carousel) {
  return (
    has("items.setEquipment") &&
    (kind === "masquerade" || (has("items.clearEquipment") && has("items.selectNativeItem")))
  );
}

export function canChangeCarousel(kind: Carousel) {
  return supportsCarouselChanges(kind) && permissions.has("items.read") && permissions.has("state.write");
}

export function assignCarouselItem(group: GroupId, item: Item) {
  if (!item.eligible) return false;
  if (group === "ranged") return assignArmoryRanged(item.actor);
  if (!canChangeCarousel(group === "masks" ? "masquerade" : "armory")) return false;
  const slot = GROUP_SLOTS[group];
  if (slot) {
    if (item.actor === "" || item.actor === DEFAULT_TUNIC) return inventory.clearEquipment(slot);
    return inventory.setEquipment(slot, item.actor);
  }
  return assignNativeShortcut(item.actor);
}

function assignNativeShortcut(selection: string) {
  const actor = nativeItem(selection);
  return (
    (has("items.nativeItemSelected") && inventory.nativeItemSelected(actor) === true) ||
    inventory.selectNativeItem(actor)
  );
}

export function assignArmoryRanged(actor: string) {
  if (!canChangeCarousel("armory") || !canReadInventory()) return false;
  const { age } = state();
  if (age === "child") {
    return (
      actor === SLINGSHOT && hasSlingshot() && (inventory.held(DEKU_SEEDS) ?? 0) > 0 && assignNativeShortcut(actor)
    );
  }
  return (
    age === "adult" &&
    Object.hasOwn(ARROWS, actor) &&
    (inventory.held("Weapon_Range_Bow") ?? 0) > 0 &&
    (inventory.held("Item_Arrow_Normal") ?? 0) > 0 &&
    assignNativeShortcut(actor)
  );
}

export function setArmoryWheelHidden(hidden: boolean) {
  const arrowActors = Object.keys(ARROWS);
  const combinedBowActors = arrowActors.flatMap((actor) => {
    const type = actor.slice("Item_Arrow_".length);
    return [`Pouch_Range_BowAndArrow_${type}`, `Weapon_Range_BowAndArrow_${type}`];
  });
  for (const actor of ["Weapon_Range_Bow", ...arrowActors, ...combinedBowActors, ...Object.keys(FAIRY_MAGIC)]) {
    inventory.setQuickSelectHidden(actor, hidden);
  }
}

const s = styles({
  body: { padding: 18, gap: 12, size: { width: "100%" } },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  category: { padding: { left: 16, right: 16, top: 8, bottom: 8 }, border: 1, borderColor: "#a18a55", borderRadius: 8 },
  active: { background: "#594829" },
  categoryText: { color: "#fff8df", fontSize: 17, fontWeight: "bold" },
  side: {
    size: { width: 140, height: 126 },
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 8,
    background: "#182237",
    border: 1,
    borderColor: "#7a6a4b",
    borderRadius: 10,
  },
  current: {
    size: { width: 260, height: 156 },
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: 10,
    background: "#202d44",
    border: 2,
    borderColor: "#e1c788",
    borderRadius: 12,
  },
  icon: { size: { width: 54, height: 54 } },
  sideIcon: { size: { width: 36, height: 36 } },
  item: { color: "#fff8df", fontSize: 23, fontWeight: "bold", textWrapMode: "noWrap" },
  sideItem: { color: "#fff8df", fontSize: 14, textAlign: "center", textWrapMode: "noWrap" },
  arrow: { color: "#e1c788", fontSize: 19, fontWeight: "bold" },
  meta: { color: "#d8c17a", fontSize: 15 },
  muted: { color: "#bdc8db", fontSize: 15, textAlign: "center" },
});

function canReadInventory() {
  return has("items.held") && permissions.has("items.read");
}

export function hasSlingshot() {
  return canReadInventory() && (inventory.held(SLINGSHOT) ?? 0) > 0;
}

export function maskStatus({
  equipped,
  carried,
  eligible,
}: {
  equipped: boolean;
  carried: boolean;
  eligible: boolean;
}) {
  if (equipped) return "Assigned mask";
  if (carried) return "In inventory";
  return eligible ? "Unlocked" : "Available at the Mask Shop";
}

export function snapshotCarousel(kind: Carousel, unequipSlots?: boolean): readonly Group[] {
  const canReadItems = canReadInventory();
  const canReadEquipment = has("game.flags.text");
  const { age } = state();
  const countOf = (actor: string) => (canReadItems ? inventory.held(actor) : null);

  if (kind === "masquerade") {
    const current = canReadEquipment ? readEquipment("EquipHeadArmor") : null;
    const items = unlockedMasks(current).map<Item>(({ actor, label }) => {
      const equipped = actor === current;
      const nativeEligible =
        canReadItems && has("items.equipmentEligible") ? inventory.equipmentEligible("accessory", actor) : null;
      // Some builds report masks under the pouch item name.
      const carried = (countOf(actor) ?? 0) > 0 || (countOf(actor.replace("Armor_Child_Mask_", "Item_Mask_")) ?? 0) > 0;
      const eligible = equipped || (nativeEligible ?? carried);
      const status = maskStatus({ equipped, carried, eligible });
      return { actor, label, status, equipped, eligible };
    });
    const lensAssigned = current === LENS_OF_TRUTH;
    if (lensAssigned || (countOf(LENS_OF_TRUTH) ?? 0) > 0) {
      const eligible =
        lensAssigned ||
        (canReadItems &&
          has("items.equipmentEligible") &&
          inventory.equipmentEligible("accessory", LENS_OF_TRUTH) === true);
      items.push({
        actor: LENS_OF_TRUTH,
        label: "Lens of Truth",
        status: lensAssigned
          ? "Assigned headgear"
          : eligible
            ? "In inventory"
            : "Assign in the pause menu on this build",
        equipped: lensAssigned,
        eligible,
      });
    }
    const equippedIndex = items.findIndex((item) => item.equipped);
    return items.length
      ? [
          {
            id: "masks",
            label: "Headgear",
            items,
            initialIndex: canChangeCarousel(kind) ? equippedIndex : Math.max(0, equippedIndex),
          },
        ]
      : [];
  }

  const showEmptySlots = unequipSlots ?? settings.get("armory_unequip_slots");

  function equipmentGroup(
    id: GroupId,
    label: string,
    names: Readonly<Record<string, string>>,
    slot: keyof typeof NATIVE_SLOTS,
  ): Group {
    const current = canReadEquipment ? readEquipment(slot) : null;
    const nativeSlot = NATIVE_SLOTS[slot];
    const items = Object.entries(names).flatMap<Item>(([actor, label]) => {
      const baseTunic = actor === DEFAULT_TUNIC;
      const equipped = actor === current || (baseTunic && current === "");
      const count = baseTunic ? 1 : countOf(actor);
      const ageAllowed = eligibleAge(actor, slot, age);
      const nativeEligible =
        canReadItems && !baseTunic && has("items.equipmentEligible")
          ? inventory.equipmentEligible(nativeSlot, actor)
          : null;
      if (!equipped && (count ?? 0) <= 0 && nativeEligible !== true) return [];
      const eligible = (equipped && ageAllowed) || (nativeEligible ?? (ageAllowed && (count ?? 0) > 0));
      const status = equipped ? "Equipped" : eligible || ageAllowed ? "In inventory" : "Age restricted";
      return [{ actor, label, status, equipped, eligible }];
    });
    if (
      showEmptySlots &&
      (nativeSlot === "weapon" || nativeSlot === "shield") &&
      (items.length > 0 || current !== null)
    ) {
      const equipped = current === "";
      items.push({
        actor: "",
        label: "Unequip",
        status: equipped ? "Unequipped" : "Clear this slot",
        equipped,
        eligible: true,
      });
    }
    const equippedIndex = items.findIndex((item) => item.equipped);
    return {
      id,
      label,
      items,
      initialIndex: canChangeCarousel(kind) ? equippedIndex : Math.max(0, equippedIndex),
    };
  }

  const bow = countOf("Weapon_Range_Bow");
  const child = age === "child";
  const weaponName = child ? "Slingshot" : "bow";
  const ammoName = child ? "Deku Seeds" : "arrows";
  const weapon = child ? countOf(SLINGSHOT) : bow;
  const ammo = countOf(child ? DEKU_SEEDS : "Item_Arrow_Normal");
  const rangedRestriction =
    age === null
      ? "Age restricted"
      : weapon === null || ammo === null
        ? "Weapon or ammo unknown"
        : weapon <= 0
          ? `Needs the ${weaponName}`
          : ammo <= 0
            ? `Out of ${ammoName}`
            : null;

  function inventoryGroup(
    id: GroupId,
    label: string,
    names: Readonly<Record<string, string>>,
    restriction: string | null,
  ): Group {
    const readsAssignment = canReadItems && has("items.nativeItemSelected");
    const items = Object.entries(names).flatMap<Item>(([actor, label]) => {
      // The bow unlocks normal arrows. Ammo affects whether Link can use them now.
      const count = actor === "Item_Arrow_Normal" ? bow : countOf(actor);
      const equipped =
        readsAssignment && restriction !== "Age restricted" && inventory.nativeItemSelected(nativeItem(actor)) === true;
      const nativeEligible =
        canReadItems && has("items.nativeItemEligible") ? inventory.nativeItemEligible(nativeItem(actor)) : null;
      if (!equipped && (count ?? 0) <= 0 && nativeEligible !== true) return [];
      const eligible = restriction === null && (equipped || (nativeEligible ?? (count ?? 0) > 0));
      const status = restriction ?? (equipped ? "Assigned" : "In inventory");
      return [{ actor, label, status, equipped, eligible }];
    });
    return {
      id,
      label,
      items,
      initialIndex: readsAssignment
        ? items.findIndex((item) => item.equipped)
        : Math.max(
            0,
            items.findIndex((item) => item.eligible),
          ),
    };
  }

  return [
    equipmentGroup("swords", "Swords", SWORDS, "EquipWeapon"),
    equipmentGroup("armor", "Armor", ARMOR, "EquipArmor"),
    equipmentGroup("shields", "Shields", SHIELDS, "EquipShield"),
    inventoryGroup(
      "ranged",
      child ? "Slingshot" : "Arrows",
      child ? { [SLINGSHOT]: "Fairy Slingshot" } : ARROWS,
      rangedRestriction,
    ),
    inventoryGroup("magic", "Fairy magic", FAIRY_MAGIC, null),
  ].filter((group) => group.items.length > 0);
}

export function EquipmentIcon({ actor, style }: { actor: string; style: StyleRef }) {
  return actor ? <Icon item={actor} style={style} /> : <Icon name="minus" style={style} />;
}

function SideItem({ item, previous, onPress }: { item: Item; previous?: boolean; onPress(): void }) {
  const label = previous ? "Previous item" : "Next item";
  return (
    <Pressable
      style={s.side}
      label={label}
      focusKey={previous ? "previous" : "next"}
      autoFocus={!previous}
      onPress={onPress}
    >
      <Text style={s.arrow}>{previous ? "‹" : "›"}</Text>
      <EquipmentIcon style={s.sideIcon} actor={item.actor} />
      <Text style={s.sideItem} maxLines={1}>
        {item.label}
      </Text>
    </Pressable>
  );
}

function CarouselWindow({ kind, groups, onClose }: { kind: Carousel; groups: readonly Group[]; onClose(): void }) {
  const [category, setCategory] = useState(0);
  const [index, setIndex] = useState(Math.max(0, groups[0]?.initialIndex ?? 0));
  const items = groups[category]?.items ?? [];
  const relative = (by: number) => (index + by + items.length) % items.length;
  const current = items[index] ?? items[0];
  const previous = items.length > 1 ? items[relative(-1)] : undefined;
  const next = items.length > 1 ? items[relative(1)] : undefined;

  function chooseCategory(i: number) {
    setIndex(Math.max(0, groups[i]?.initialIndex ?? 0));
    setCategory(i);
  }

  return (
    <Window
      title={CAROUSELS[kind].title}
      width={640}
      height={352}
      resizable={false}
      closeOn={CAROUSELS[kind].shortcut}
      onClose={onClose}
    >
      <Box style={s.body}>
        {groups.length > 1 && (
          <Box style={s.row}>
            {groups.map((tab, i) => (
              <Pressable
                key={tab.label}
                label={tab.label}
                focusKey={tab.label}
                style={category === i ? [s.category, s.active] : s.category}
                onPress={() => chooseCategory(i)}
              >
                <Text style={s.categoryText}>{tab.label}</Text>
              </Pressable>
            ))}
          </Box>
        )}
        {current ? (
          <>
            <Box style={s.row}>
              {previous && <SideItem item={previous} previous onPress={() => setIndex(relative(-1))} />}
              <Box style={s.current}>
                <EquipmentIcon style={s.icon} actor={current.actor} />
                <Text style={s.item} maxLines={1}>
                  {current.label}
                </Text>
                <Text style={s.meta}>{current.status}</Text>
              </Box>
              {next && <SideItem item={next} onPress={() => setIndex(relative(1))} />}
            </Box>
            <Text style={s.muted}>{`${index + 1} of ${items.length} · Preview only`}</Text>
          </>
        ) : (
          <Text style={s.muted}>No headgear available.</Text>
        )}
      </Box>
    </Window>
  );
}

const previewHeadgear = dpadOverride("dpadUp");
let active: { kind: Carousel; window: Mounted; watch: Subscription } | null = null;
export function carouselWindowActive() {
  return active !== null;
}

function close() {
  const old = active;
  active = null;
  old?.watch.off();
  old?.window.unmount();
  previewHeadgear.setHidden(false);
}

export function openCarousel(kind: Carousel) {
  const game = state();
  if (inHall(game.map)) return;
  const spec = CAROUSELS[kind];
  if (!settings.get(spec.setting)) {
    notify(`Enable ${spec.title} in Hyrule HUD Suite settings first.`);
    return;
  }
  if (active?.kind === kind) {
    close();
    return;
  }
  if (game.mode !== "play" || game.loading || game.map === null) {
    notify("Open the carousel during gameplay.");
    return;
  }

  if (!permissions.has("ui.window")) return;
  const groups = snapshotCarousel(kind);
  close();
  const window = mount(
    <CarouselWindow
      kind={kind}
      groups={groups}
      onClose={() => {
        if (active?.window === window) close();
      }}
    />,
    {
      surface: "window",
      open: true,
      focus: true,
    },
  );
  const watch = update.on(() => {
    const now = state();
    if (
      active?.window === window &&
      (now.mode !== "play" ||
        now.loading ||
        now.map !== game.map ||
        now.age !== game.age ||
        !settings.get(spec.setting))
    )
      close();
  });
  active = { kind, window, watch };
  previewHeadgear.setHidden(kind === "masquerade");
}

export function registerCarousels() {
  for (const kind of CAROUSEL_KINDS) {
    const spec = CAROUSELS[kind];
    command({ id: spec.command, label: spec.title, help: "Browse the inventory preview during gameplay." }, () =>
      openCarousel(kind),
    );
  }
  permissions.changed.on(({ permission, granted }) => {
    if (!granted && (permission === "ui.window" || permission === "items.read" || permission === "ui.hud")) close();
  });
}
