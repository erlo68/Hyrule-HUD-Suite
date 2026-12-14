import type { PadButtons, PadDevice } from "longshot";
import settings from "longshot/settings";

import { HOVER_BOOTS, IRON_BOOTS } from "./equipment.ts";
import type { Boots } from "./equipment.ts";

const PAD_BUTTONS = [
  null,
  "zl",
  "zr",
  "l",
  "r",
  "a",
  "b",
  "x",
  "y",
  "ls",
  "plus",
  "minus",
  "dpadUp",
  "dpadDown",
  "dpadLeft",
  "dpadRight",
] as const satisfies readonly (keyof PadButtons | null)[];

export const BOOT_BUTTON_SETTINGS = ["hover_boots_button", "iron_boots_button"] as const;
export type BootButton = NonNullable<(typeof PAD_BUTTONS)[number]>;
export type BootBinding = Readonly<{ actor: Boots; button: BootButton; label: string }>;

export function configuredArmoryBootBindings(): BootBinding[] {
  const hover = PAD_BUTTONS[settings.get("hover_boots_button")];
  const iron = PAD_BUTTONS[settings.get("iron_boots_button")];
  const bindings: BootBinding[] = [];
  if (hover) bindings.push({ actor: HOVER_BOOTS, button: hover, label: "Toggle Hover Boots in Armory" });
  if (iron) bindings.push({ actor: IRON_BOOTS, button: iron, label: "Toggle Iron Boots in Armory" });
  return bindings;
}

const COMMON_LABELS: Record<BootButton, string> = {
  zl: "LT",
  zr: "RT",
  l: "LB",
  r: "RB",
  a: "A",
  b: "B",
  x: "X",
  y: "Y",
  ls: "L3",
  plus: "Menu",
  minus: "View",
  dpadUp: "↑",
  dpadDown: "↓",
  dpadLeft: "←",
  dpadRight: "→",
};
const SWITCH_LABELS: Partial<Record<BootButton, string>> = {
  zl: "ZL",
  zr: "ZR",
  l: "L",
  r: "R",
  plus: "+",
  minus: "−",
};
const PLAYSTATION_LABELS: Partial<Record<BootButton, string>> = {
  zl: "L2",
  zr: "R2",
  l: "L1",
  r: "R1",
  a: "✕",
  b: "○",
  x: "□",
  y: "△",
  plus: "Options",
  minus: "Share",
};

export function bootButtonLabel(button: BootButton, device: PadDevice) {
  if (device === "nintendo") return SWITCH_LABELS[button] ?? COMMON_LABELS[button];
  if (device === "ps4" || device === "ps5") return PLAYSTATION_LABELS[button] ?? COMMON_LABELS[button];
  return COMMON_LABELS[button];
}
