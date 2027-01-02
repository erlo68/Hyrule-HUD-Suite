import type { FakeGame, Tests } from "longshot/testing";
import { maskStatus, snapshotCarousel } from "../src/carousels.tsx";
import { setMaskShopStage, supportsUnlockedHeadgear } from "./mask-shop-fixture.ts";

const ARMORY = "Armory carousel";
const MASQUERADE = "Masquerade carousel";

function bind(game: FakeGame, name: string, key: string) {
  game.setSetting(name, { key, pad: null });
}

function equipment(game: FakeGame, name: string, value: string) {
  // The fake engine accepts text values. The SDK's setFlag declaration still lists numbers only.
  Reflect.apply(game.setFlag, game, [`PlayerStatus.${name}`, value, { kind: "text" }]);
}

async function press(game: FakeGame, label: string) {
  game.ui.activate(game.ui.find({ kind: "Pressable", label }));
  await game.frames(2);
}

export default {
  "the pause event dismisses a shortcut carousel before the mode changes": async (game, assert) => {
    game.grant("input.read", "ui.window", "items.read").enterMap("test-field");
    bind(game, "open_masquerade_carousel", "F8");
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(3);
    assert.ok(game.ui.window(MASQUERADE)?.focused);
    game.setGamePaused(true);
    await game.frames(1);
    assert.ok(!game.ui.window(MASQUERADE)?.focused);
    game.input.tapKey("F8");
    await game.frames(3);
    assert.ok(!game.ui.window(MASQUERADE)?.focused);
    assert.equal(game.faults.length, 0);
  },

  "an assignable mask can be unlocked without being in the pouch": (_game, assert) => {
    const unlocked = { equipped: false, carried: false, eligible: true };
    assert.equal(maskStatus(unlocked), "Unlocked");
    assert.equal(maskStatus({ ...unlocked, carried: true }), "In inventory");
    assert.equal(maskStatus({ ...unlocked, equipped: true }), "Assigned mask");
    assert.equal(maskStatus({ ...unlocked, eligible: false }), "Available at the Mask Shop");
  },

  "Masquerade starts on the assigned mask and moves both ways without equipping": async (game, assert) => {
    game.grant("input.read", "ui.window", "items.read").enterMap("test-field");
    const unlocked = await supportsUnlockedHeadgear(game);
    setMaskShopStage(game, "Step05_Hint");
    bind(game, "open_masquerade_carousel", "F8");
    equipment(game, "EquipHeadArmor", "Armor_Child_Mask_Bunny");
    game.setHeld("Item_Mask_Spooky", 1);
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(3);
    assert.ok(game.ui.window(MASQUERADE)?.focused);
    assert.match(game.ui.text(), /Bunny Hood Assigned mask/);
    assert.match(game.ui.text(), /4 of 4/);
    assert.doesNotMatch(game.ui.text(), /Mask of Truth/);
    await press(game, "Previous item");
    assert.match(game.ui.text(), /Spooky Mask In inventory/);
    assert.match(game.ui.text(), /3 of 4/);
    await press(game, "Previous item");
    assert.match(game.ui.text(), unlocked ? /Skull Mask Unlocked/ : /Skull Mask Available at the Mask Shop/);
    assert.match(game.ui.text(), /2 of 4/);
    await press(game, "Next item");
    assert.match(game.ui.text(), /3 of 4/);
    assert.equal(game.writes.length, 0);
    assert.equal(game.grants.length, 0);

    game.ui.nav("back");
    await game.frames(2);
    assert.equal(game.ui.window(MASQUERADE), null);
  },

  "Masquerade follows shop progress even with locked masks in the pouch": async (game, assert) => {
    game.grant("items.read").enterMap("test-field", { age: "child" });
    const unlocked = await supportsUnlockedHeadgear(game);
    game.setHeld("Item_Mask_Truth", 1);
    const names = [
      "Keaton Mask",
      "Skull Mask",
      "Spooky Mask",
      "Bunny Hood",
      "Goron Mask",
      "Zora Mask",
      "Gerudo Mask",
      "Mask of Truth",
    ];
    for (const [stage, count, acquired] of [
      ["NotReady", 0, 0],
      ["Ready", 1, 0],
      ["UntilRentMaskOfKeaton", 1, 0],
      ["Step01_Hint", 2, 1],
      ["UntilRentMaskOfSkull", 2, 1],
      ["Step03_Hint", 3, 2],
      ["UntilRentMaskOfSpooky", 3, 2],
      ["Step05_Hint", 4, 3],
      ["UntilRentMaskOfBunny", 4, 3],
      ["Step07_Hint", 8, 4],
      ["Complete", 8, 8],
    ] as const) {
      setMaskShopStage(game, stage);
      await game.frames(1);
      const masks = snapshotCarousel("masquerade")[0]?.items ?? [];
      assert.deepEqual(
        masks.map(({ label }) => label),
        names.slice(0, count),
        stage,
      );
      assert.deepEqual(
        masks.filter(({ eligible }) => eligible).map(({ label }) => label),
        names.slice(0, count).filter((name, index) => name === "Mask of Truth" || (unlocked && index < acquired)),
        stage,
      );
    }
    assert.equal(game.writes.length, 0);
    assert.equal(game.grants.length, 0);
  },

  "Masquerade shows the Lens independently of the Mask Shop and highlights its native assignment": async (
    game,
    assert,
  ) => {
    const lens = "Armor_GlassTruth";
    game.grant("items.read", "state.write").enterMap("test-field", { age: "child" });
    game.removeFeature("items.equipmentEligible");
    setMaskShopStage(game, "NotReady");
    await game.frames(1);
    assert.deepEqual(snapshotCarousel("masquerade"), []);

    game.setHeld(lens, 1);
    await game.frames(1);
    const unlocked = snapshotCarousel("masquerade")[0];
    assert.deepEqual(
      unlocked?.items.map(({ actor, eligible }) => [actor, eligible]),
      [[lens, false]],
    );

    game.setState({ age: "adult" });
    equipment(game, "EquipHeadArmor", lens);
    await game.frames(1);
    const assigned = snapshotCarousel("masquerade")[0];
    assert.equal(assigned?.initialIndex, 0);
    assert.equal(assigned?.items[0]?.equipped, true);
    assert.equal(game.writes.length, 0);
  },

  "Armory previews both equipment rows and fits at 21:9": async (game, assert) => {
    game.grant("input.read", "ui.window", "items.read").enterMap("test-field", { age: "adult" });
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    bind(game, "open_armory_carousel", "F8");
    equipment(game, "EquipWeapon", "Weapon_Sword_Master");
    equipment(game, "EquipShield", "Weapon_Shield_Mirror");
    game.setHeld("Weapon_Shield_Deku", 1);
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(3);
    const window = game.ui.window(ARMORY);
    assert.ok(window?.open);
    const png = game.ui.snapshot();
    const header = new DataView(png.buffer, png.byteOffset, png.byteLength);
    assert.equal(header.getUint32(16), 2520);
    assert.equal(header.getUint32(20), 1080);
    assert.ok(window && window.x >= 0 && window.x + window.width <= 2520);
    assert.match(game.ui.text(), /Master Sword Equipped/);
    assert.match(game.ui.text(), /1 of 1/);
    assert.doesNotMatch(game.ui.text(), /Biggoron|Hylian Shield|Fairy magic|Normal Arrow/);
    await press(game, "Shields");
    assert.match(game.ui.text(), /Mirror Shield Equipped/);
    assert.match(game.ui.text(), /2 of 2/);
    await press(game, "Next item");
    assert.match(game.ui.text(), /Deku Shield Age restricted/);
    assert.equal(game.writes.length, 0);

    game.enterMap("other-test-field");
    await game.frames(2);
    assert.equal(game.ui.window(ARMORY), null);
  },

  "carousel switches are independent and duplicate shortcuts do nothing": async (game, assert) => {
    game.grant("input.read", "ui.window", "items.read").enterMap("test-field");
    bind(game, "open_armory_carousel", "F8");
    bind(game, "open_masquerade_carousel", "F8");
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.ui.window(ARMORY), null);
    assert.equal(game.ui.window(MASQUERADE), null);

    bind(game, "open_masquerade_carousel", "F9");
    game.setSetting("armory_carousel", false);
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.ui.window(ARMORY), null);
    game.input.tapKey("F9");
    await game.frames(2);
    assert.ok(game.ui.window(MASQUERADE)?.open);
    assert.match(game.ui.text(), /No headgear available/);
    game.setSetting("masquerade_carousel", false);
    await game.frames(2);
    assert.equal(game.ui.window(MASQUERADE), null);
  },

  "the shop list is visible without inventory count support": async (game, assert) => {
    game.removeFeature("items.held").enterMap("test-field");
    setMaskShopStage(game, "Ready");
    bind(game, "open_masquerade_carousel", "F8");
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.prompts.length, 0);
    assert.ok(game.ui.window(MASQUERADE)?.open);
    assert.match(game.ui.text(), /Keaton Mask Available at the Mask Shop/);
    assert.doesNotMatch(game.ui.text(), /Skull Mask|Mask of Truth/);
    assert.equal(game.faults.length, 0);
  },

  "a controller chord opens the carousel and UI confirm advances without changing equipment": async (game, assert) => {
    game.grant("input.read", "ui.window", "items.read").enterMap("test-field");
    setMaskShopStage(game, "Step01_Hint");
    game.setSetting("open_masquerade_carousel", { key: null, pad: "L+ZR" });
    await game.frames(2);
    game.input.setPad({ buttons: { l: true, zr: true } });
    await game.frames(2);
    assert.ok(game.ui.window(MASQUERADE)?.focused);
    game.input.setPad({ buttons: { l: false, zr: false } });
    game.ui.nav("confirm");
    await game.frames(2);
    assert.match(game.ui.text(), /2 of 2/);
    assert.equal(game.writes.length, 0);
  },
} satisfies Tests;
