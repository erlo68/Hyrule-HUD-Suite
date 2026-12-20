import { equipmentEligible } from "longshot/items";
import type { FakeGame } from "longshot/testing";

// Both hosts declare the same equipment API. Probe the independent Lens change
// so the mask tests can still catch a broken quest step or unlock rule.
export async function supportsUnlockedHeadgear(game: FakeGame) {
  const lens = "Armor_GlassTruth";
  game.setHeld(lens, 1);
  await game.frames(1);
  const supported = equipmentEligible("accessory", lens) === true;
  game.setHeld(lens, 0);
  await game.frames(1);
  return supported;
}

const QUEST = "Step_SubEvent_MaskSalesman";
const STEPS = [
  "NotReady",
  "Ready",
  "UntilRentMaskOfKeaton",
  "Step01_Hint",
  "Step01",
  "Step02",
  "UntilRentMaskOfSkull",
  "Step03_Hint",
  "Step03",
  "Step04",
  "UntilRentMaskOfSpooky",
  "Step05_Hint",
  "Step05",
  "Step06",
  "UntilRentMaskOfBunny",
  "Step07_Hint",
  "Step07",
  "Step08",
  "Complete",
];

export function setMaskShopStage(game: FakeGame, stage: string) {
  game.setGameDataList({ enums: { [QUEST]: STEPS } });
  // The fake engine accepts enum names; the SDK's setFlag declaration lists numbers only.
  Reflect.apply(game.setFlag, game, [QUEST, stage, { kind: "enum" }]);
}
