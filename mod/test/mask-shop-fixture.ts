import type { FakeGame } from "longshot/testing";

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
