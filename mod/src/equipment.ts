// Equipment used by Hyrule Armory and Hyrule Masquerade, originally by PixelSage.
import { has, UnknownNameError } from "longshot";
import { flags, state } from "longshot/game";
import * as items from "longshot/items";
import permissions from "longshot/permissions";

export const SWORDS: Readonly<Record<string, string>> = {
  Weapon_Sword_Kokiri: "Kokiri Sword",
  Weapon_Sword_Master: "Master Sword",
  Weapon_Sword_Giant: "Giant’s Knife",
  Weapon_Sword_Biggoron: "Biggoron’s Sword",
  Weapon_Sword_BrokenGiant: "Broken Giant’s Knife",
};
export const SHIELDS: Readonly<Record<string, string>> = {
  Weapon_Shield_Deku: "Deku Shield",
  Weapon_Shield_Hylian: "Hylian Shield",
  Weapon_Shield_Mirror: "Mirror Shield",
};
export const DEFAULT_TUNIC = "Armor_Adult_Normal";
export const ARMOR: Readonly<Record<string, string>> = {
  [DEFAULT_TUNIC]: "Kokiri Tunic",
  Armor_Adult_Goron: "Goron Tunic",
  Armor_Adult_Zora: "Zora Tunic",
};
export const ARROWS: Readonly<Record<string, string>> = {
  Item_Arrow_Normal: "Normal Arrow",
  Item_Arrow_Fire: "Fire Arrow",
  Item_Arrow_Ice: "Ice Arrow",
  Item_Arrow_Light: "Light Arrow",
};
export const SLINGSHOT = "Weapon_Range_SlingShot";
export const DEKU_SEEDS = "Item_DekuSeed";
export const LENS_OF_TRUTH = "Armor_GlassTruth";
export const HOVER_BOOTS = "Armor_Adult_HoverBoot";
export const IRON_BOOTS = "Armor_Adult_HeavyBoot";
export type Boots = typeof HOVER_BOOTS | typeof IRON_BOOTS;
export const FAIRY_MAGIC: Readonly<Record<string, string>> = {
  Item_DinFire: "Din’s Fire",
  Item_FaroreWind: "Farore’s Wind",
  Item_NayruLove: "Nayru’s Love",
};
const MASK_SHOP_QUEST = "Step_SubEvent_MaskSalesman";
// PixelSage's Masquerade unlocks these masks cumulatively as the shop quest progresses.
const SHOP_MASKS = [
  { actor: "Armor_Child_Mask_Keaton", label: "Keaton Mask", unlockStep: "Ready" },
  { actor: "Armor_Child_Mask_Skull", label: "Skull Mask", unlockStep: "Step01_Hint" },
  { actor: "Armor_Child_Mask_Spooky", label: "Spooky Mask", unlockStep: "Step03_Hint" },
  { actor: "Armor_Child_Mask_Bunny", label: "Bunny Hood", unlockStep: "Step05_Hint" },
  { actor: "Armor_Child_Mask_Goron", label: "Goron Mask", unlockStep: "Step07_Hint" },
  { actor: "Armor_Child_Mask_Zora", label: "Zora Mask", unlockStep: "Step07_Hint" },
  { actor: "Armor_Child_Mask_Gerudo", label: "Gerudo Mask", unlockStep: "Step07_Hint" },
  { actor: "Armor_Child_Mask_Truth", label: "Mask of Truth", unlockStep: "Step07_Hint" },
];
const MASK_FLAGS = SHOP_MASKS.map(({ actor }) => `IsGet.${actor}`);

function shopUnlocks() {
  if (!has("game.flags.enumValue") || !has("game.flags.enumValues")) return new Set<string>();
  try {
    const current = flags.enumValue(MASK_SHOP_QUEST);
    if (current === null) return new Set<string>();
    const steps = flags.enumValues(MASK_SHOP_QUEST);
    const progress = steps.indexOf(current);
    return new Set(steps.slice(0, progress + 1));
  } catch (error) {
    if (error instanceof UnknownNameError) return new Set<string>();
    throw error;
  }
}

export function unlockedMasks(current: string | null) {
  // The current loan and prior acquisitions can be ahead of the quest step.
  // Read these independently, without granting an item or advancing the shop.
  const steps = shopUnlocks();
  const acquired = has("game.flags.getMany") ? flags.getMany(MASK_FLAGS) : [];
  return SHOP_MASKS.filter(
    ({ actor, unlockStep }, index) => actor === current || acquired[index] === 1 || steps.has(unlockStep),
  );
}

export type EquipSlot = "EquipWeapon" | "EquipShield" | "EquipArmor" | "EquipHeadArmor" | "EquipBoot";

export function eligibleAge(actor: string, slot: EquipSlot, age: "child" | "adult" | null): boolean {
  if (slot === "EquipHeadArmor" || actor === DEFAULT_TUNIC || actor === "Weapon_Shield_Hylian") return true;
  if (actor === "Weapon_Sword_Kokiri" || actor === "Weapon_Shield_Deku") return age === "child";
  return age === "adult";
}

export function readEquipment(slot: EquipSlot, inMenu = false): string | null {
  const game = state();
  if ((game.mode !== "play" && !(inMenu && game.mode === "paused")) || game.loading) return null;
  // The flags can still contain the adult tunic or boots after changing to Child Link.
  if ((slot === "EquipArmor" || slot === "EquipBoot") && game.age === "child") return "";
  try {
    const actor = flags.text(`PlayerStatus.${slot}`);
    const stockGear = slot === "EquipWeapon" ? SWORDS : slot === "EquipShield" ? SHIELDS : null;
    // The game can keep the other age's assignment in these flags after a switch.
    return actor && stockGear && Object.hasOwn(stockGear, actor) && !eligibleAge(actor, slot, game.age) ? "" : actor;
  } catch (error) {
    if (error instanceof UnknownNameError) return null;
    throw error;
  }
}

export function supportsBootsControls() {
  return (
    has("game.flags.text") &&
    has("items.held") &&
    has("items.equipmentEligible") &&
    has("items.setEquipment") &&
    has("items.equipmentWorn") &&
    has("items.setEquipmentWorn")
  );
}

type BootStatus = { actor: Boots; worn: boolean };

export function readArmoryBoots(menuBoots?: readonly BootStatus[]): readonly BootStatus[] {
  const game = state();
  if (
    (game.mode !== "play" && !(menuBoots && game.mode === "paused")) ||
    game.loading ||
    game.age !== "adult" ||
    !supportsBootsControls() ||
    !permissions.has("items.read") ||
    !permissions.has("state.write")
  )
    return [];

  const assigned = readEquipment("EquipBoot", !!menuBoots);
  const worn = items.equipmentWorn("boots");
  if (assigned === null || worn === null) return menuBoots ?? [];
  // The equipment screen can change the assignment while the inventory is unavailable.
  const owned = menuBoots
    ? menuBoots.map(({ actor }) => actor)
    : ([HOVER_BOOTS, IRON_BOOTS] as const).filter((actor) => (items.held(actor) ?? 0) > 0);
  return owned.map((actor) => ({ actor, worn: worn && assigned === actor }));
}

export function toggleBoots(actor: Boots) {
  const choice = readArmoryBoots().find((boot) => boot.actor === actor);
  if (!choice) return false;
  if (choice.worn) return items.setEquipmentWorn("boots", false);
  if (items.equipmentEligible("boots", actor) !== true) return false;
  const assigned = readEquipment("EquipBoot");
  return (assigned === actor || items.setEquipment("boots", actor)) && items.setEquipmentWorn("boots", true);
}
