// Equipment used by Hyrule Armory and Hyrule Masquerade, originally by PixelSage.
import { has, UnknownNameError } from "longshot";
import { flags, state } from "longshot/game";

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
export function unlockedMasks() {
  if (!has("game.flags.enumValue") || !has("game.flags.enumValues")) return [];
  try {
    const current = flags.enumValue(MASK_SHOP_QUEST);
    if (current === null) return [];
    const steps = flags.enumValues(MASK_SHOP_QUEST);
    const progress = steps.indexOf(current);
    return SHOP_MASKS.filter(({ unlockStep }) => {
      const unlock = steps.indexOf(unlockStep);
      return unlock !== -1 && unlock <= progress;
    });
  } catch (error) {
    if (error instanceof UnknownNameError) return [];
    throw error;
  }
}

export type EquipSlot = "EquipWeapon" | "EquipShield" | "EquipArmor" | "EquipHeadArmor";

export function eligibleAge(actor: string, slot: EquipSlot, age: "child" | "adult" | null): boolean {
  if (slot === "EquipHeadArmor" || actor === DEFAULT_TUNIC || actor === "Weapon_Shield_Hylian") return true;
  if (actor === "Weapon_Sword_Kokiri" || actor === "Weapon_Shield_Deku") return age === "child";
  return age === "adult";
}

export function readEquipment(slot: EquipSlot): string | null {
  const game = state();
  if (game.mode !== "play" || game.loading) return null;
  // The flag can still contain the adult tunic while Child Link wears the Kokiri Tunic.
  if (slot === "EquipArmor" && game.age === "child") return "";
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
