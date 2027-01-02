import * as items from "longshot/items";
import type { FakeGame, Tests, UiTreeNode } from "longshot/testing";
import { snapshotCarousel } from "../src/carousels.tsx";
import { bootButtonLabel } from "../src/boots-controls.ts";
import { dpadOverride, legacyShortcutPosition, resumeAnchor, supportsDpadHud } from "../src/dpad-hud.ts";
import { setMaskShopStage, supportsUnlockedHeadgear } from "./mask-shop-fixture.ts";

function start(game: FakeGame, age: "child" | "adult" = "adult") {
  return game
    .grant("input.write", "items.read")
    .setSetting("carousel_hold_controls", true)
    .enterMap("test-field", { age });
}

function equipment(game: FakeGame, slot: string, value: string) {
  Reflect.apply(game.setFlag, game, [`PlayerStatus.${slot}`, value, { kind: "text" }]);
}

function armoryStrips(game: FakeGame, count = 5): UiTreeNode[] {
  const nodes = game.ui.nodes("hud");
  const root = nodes.find(
    (node) =>
      node.parent === 0 && nodes.filter((child) => child.parent === node.id && child.kind === "Box").length === count,
  );
  return root ? nodes.filter((node) => node.parent === root.id && node.kind === "Box") : [];
}

function cardAt(game: FakeGame, strip: UiTreeNode | undefined, x = 0, y = 0): UiTreeNode {
  const card = game.ui.nodes("hud").find((node) => {
    if (node.parent !== strip?.id) return false;
    const [left, top] = game.ui.look(node).translate;
    return left === x && top === y;
  });
  if (!card) throw new Error(`Missing Armory card at offset ${x}, ${y}`);
  return card;
}

async function flick(game: FakeGame, x: number, y: number) {
  game.input.setPad({ right: { x: 0, y: 0 } });
  await game.frames(2);
  game.input.setPad({ right: { x, y } });
  await game.frames(12);
}

// Seven 30 ms frames put the last sample 180 ms after the press.
// The next frame is the first to cross the 200 ms hold threshold.
async function beforeOpening(game: FakeGame, button: "dpadUp" | "dpadDown") {
  game.input.setPad({ buttons: { [button]: true } });
  await game.frames(7, { dt: 0.03 });
}

export default {
  "Armory bridges the missing D-pad anchor only while the menu closes": async (game, assert) => {
    const position = resumeAnchor();
    const previous = { x: 144, y: 358 };
    const moved = { x: 444, y: 367 };
    position.resume();
    assert.equal(position.read(null), null, "an unassigned slot still uses the normal fallback");
    assert.deepEqual(position.read(previous), previous);
    await game.frames(20);
    position.resume();
    await game.frames(12);
    assert.deepEqual(position.read(null), previous);
    assert.deepEqual(position.read(moved), moved, "a live layout change wins immediately");
    assert.equal(position.read(null), null, "a later missing anchor is not a pause");
    position.read(previous);
    position.resume();
    await game.frames(20);
    assert.equal(position.read(null), null, "a missing icon cannot keep a stale position indefinitely");
  },

  "Armory resumes at its settled idle size on the first frame, including both boots": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true).setSetting("boots_carousel", true);
    game.setHeld("Armor_Adult_HeavyBoot", 1).setHeld("Armor_Adult_HoverBoot", 1);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    const sizes = () => armoryStrips(game, 7).map((slot) => game.ui.look(slot).scale);
    await game.frames(16);
    const idle = sizes();
    assert.deepEqual(idle, Array(7).fill(0.5));

    for (const expanded of [false, true]) {
      if (expanded) {
        await beforeOpening(game, "dpadDown");
        await game.frames(4, { dt: 0.03 });
        const opening = sizes();
        assert.equal(opening.length, 7);
        assert.ok(opening.every((scale) => scale > 0.5 && scale < 1));
        await game.frames(12);
        assert.deepEqual(sizes(), Array(7).fill(1));
      }
      game.setGamePaused(true);
      await game.frames(1);
      assert.deepEqual(sizes(), []);
      game.input.setPad({ buttons: { dpadDown: false } });
      game.setState({ mode: "paused" });
      await game.frames(12);
      if (game.hasFeature("ui.hud.underGameHud")) {
        assert.deepEqual(sizes(), idle, "idle slots are already staged under the pause menu");
        assert.ok(!game.ui.nodes("hud").some((node) => node.kind === "ButtonPrompt"));
        game.ui.image("item:Armor_Adult_HeavyBoot");
        game.ui.image("item:Armor_Adult_HoverBoot");
      }
      game.setGamePaused(false);
      await game.frames(1);
      game.setState({ mode: "play" });
      for (let frame = 1; frame <= 12; frame++) {
        await game.frames(1);
        assert.deepEqual(sizes(), idle, `idle size on resume frame ${frame}`);
      }
    }
    assert.equal(game.faults.length, 0);
  },

  "equipment picked in the pause menu is already in the idle HUD before unpausing": async (game, assert) => {
    if (!game.hasFeature("ui.hud.underGameHud")) return;
    start(game).grant("state.write").setSetting("hyrule_armory", true);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    equipment(game, "EquipShield", "Weapon_Shield_Mirror");
    equipment(game, "EquipWeapon", "Weapon_Sword_Biggoron");
    await game.frames(6);
    game.setGamePaused(true);
    await game.frames(4);
    game.setState({ mode: "paused" }).setPlayer(null);
    await game.frames(4);
    equipment(game, "EquipArmor", "Armor_Adult_Zora");
    equipment(game, "EquipShield", "Weapon_Shield_Hylian");
    equipment(game, "EquipWeapon", "Weapon_Sword_Master");
    const updated = () => {
      for (const actor of ["Armor_Adult_Zora", "Weapon_Shield_Hylian", "Weapon_Sword_Master"]) {
        assert.equal(game.ui.image(`item:${actor}`).src, `item:${actor}`);
      }
      assert.throws(() => game.ui.image("item:Armor_Adult_Normal"));
    };
    await game.frames(4);
    updated();
    game.setGamePaused(false).setState({ mode: "play" });
    await game.frames(1);
    updated();
    assert.equal(game.faults.length, 0);
  },

  "staged adult gear does not follow a change of age through a menu": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true).setSetting("boots_carousel", true);
    game.setHeld("Armor_Adult_HeavyBoot", 1);
    equipment(game, "EquipArmor", "Armor_Adult_Zora");
    await game.frames(5);
    game.ui.image("item:Armor_Adult_Zora");
    game.ui.image("item:Armor_Adult_HeavyBoot");
    game.setGamePaused(true);
    await game.frames(5);
    game.setState({ mode: "paused", age: "child" });
    await game.frames(2);
    assert.equal(game.ui.nodes("hud").length, 0);
    game.setGamePaused(false).setState({ mode: "play" });
    await game.frames(2);
    assert.throws(() => game.ui.image("item:Armor_Adult_Zora"));
    assert.throws(() => game.ui.image("item:Armor_Adult_HeavyBoot"));
    assert.equal(game.faults.length, 0);
  },

  "Armory still grows when deliberately opened from hidden idle": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", false);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    await game.frames(2);
    await beforeOpening(game, "dpadDown");
    // The filter accepts the hold, then the next update draws its first frame.
    await game.frames(2, { dt: 0.03 });
    const [slot] = armoryStrips(game);
    if (!slot) throw new Error("Armory did not open");
    assert.equal(game.ui.look(slot).scale, 0.5);
    await game.frames(3);
    const opening = game.ui.look(slot).scale;
    assert.ok(opening > 0.5 && opening < 1);
    await game.frames(10);
    assert.equal(game.ui.look(slot).scale, 1);
    assert.equal(game.faults.length, 0);
  },

  "the pause event cancels a held mask without assigning it on release": async (game, assert) => {
    start(game, "child").grant("state.write").setSetting("hyrule_armory", false);
    setMaskShopStage(game, "Step03_Hint");
    const keaton = "Armor_Child_Mask_Keaton";
    const skull = "Armor_Child_Mask_Skull";
    game.setHeld(keaton, 1).setHeld(skull, 1);
    equipment(game, "EquipHeadArmor", skull);
    await game.frames(2);
    await beforeOpening(game, "dpadUp");
    game.input.setPad({ buttons: { zl: true } });
    await game.frames(3, { dt: 0.03 });
    assert.ok(
      game.ui.nodes("hud").some((node) => node.kind === "Icon"),
      "mask strip is open",
    );

    game.setGamePaused(true);
    await game.frames(1);
    assert.ok(!game.ui.nodes("hud").some((node) => node.kind === "Icon"), "mask strip closes on pause");
    await game.frames(1);
    assert.equal(game.input.gameReads.buttons.zl, true);
    game.input.setPad({ buttons: { dpadUp: false, zl: false } });
    await game.frames(2);
    game.setGamePaused(false);
    await game.frames(2);
    assert.equal(game.flag("PlayerStatus.EquipHeadArmor"), skull);
    assert.equal(game.faults.length, 0);
  },

  "the pause event cancels Armory and returns the right stick to the menu": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", false);
    equipment(game, "EquipWeapon", "Weapon_Sword_Master");
    await game.frames(2);
    await beforeOpening(game, "dpadDown");
    await game.frames(3, { dt: 0.03 });
    assert.equal(armoryStrips(game).length, 5, "Armory is open");
    game.setGamePaused(true);
    await game.frames(1);
    assert.equal(armoryStrips(game).length, 0);
    game.input.setPad({ right: { x: 1 } });
    await game.frames(2);
    assert.equal(game.input.gameReads.right.x, 1);
    game.setGamePaused(false);
    await game.frames(15);
    assert.equal(armoryStrips(game).length, 0, "holding through pause does not start another gesture");
    assert.equal(game.faults.length, 0);
  },

  "Masquerade accepts a new trigger on its opening frame and ignores a pre-held one": async (game, assert) => {
    start(game, "child").grant("state.write");
    setMaskShopStage(game, "Step03_Hint");
    const keaton = "Armor_Child_Mask_Keaton";
    const skull = "Armor_Child_Mask_Skull";
    game.setHeld(keaton, 1).setHeld(skull, 1);
    // Keaton is the one accessory assignable by the stock test engine.
    equipment(game, "EquipHeadArmor", skull);
    await game.frames(2);
    for (const preHeld of [true, false]) {
      game.input.setPad({ buttons: { zl: preHeld } });
      await beforeOpening(game, "dpadUp");
      assert.equal(game.input.gameReads.buttons.zl, preHeld, "the native trigger works before opening");
      game.input.setPad({ buttons: { zl: true } });
      await game.frames(1, { dt: 0.03 });
      assert.equal(game.input.gameReads.buttons.zl, false, "carousel has taken the trigger");
      game.input.setPad({ buttons: { dpadUp: false, zl: false } });
      await game.frames(2);
      assert.equal(game.flag("PlayerStatus.EquipHeadArmor"), preHeld ? skull : keaton);
    }
    assert.equal(game.faults.length, 0);
  },

  "Armory accepts a flick, R3 and boots as expansion starts without repeating held input": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true);
    const goron = "Armor_Adult_Goron";
    const zora = "Armor_Adult_Zora";
    const iron = "Armor_Adult_HeavyBoot";
    game.setHeld(goron, 1).setHeld(zora, 1).setHeld(iron, 1).setHeld("Item_DinFire", 1);
    equipment(game, "EquipArmor", goron);
    await game.frames(15);
    for (const preHeld of [true, false]) {
      game.input.setPad({ right: { y: preHeld ? 1 : 0 }, buttons: { zr: preHeld } });
      await beforeOpening(game, "dpadDown");
      assert.equal(game.input.gameReads.right.y, preHeld ? 1 : 0);
      game.input.setPad({ right: { y: 1 }, buttons: { zr: true } });
      await game.frames(1, { dt: 0.03 });
      assert.equal(game.input.gameReads.right.y, 0);
      // The input filter queues the edge for the next game update.
      await game.frames(1);
      assert.equal(game.flag("PlayerStatus.EquipArmor"), preHeld ? goron : zora);
      assert.equal(items.equipmentWorn("boots"), !preHeld);
      await game.frames(5);
      assert.equal(game.flag("PlayerStatus.EquipArmor"), preHeld ? goron : zora);
      assert.equal(items.equipmentWorn("boots"), !preHeld);
      game.input.setPad({ right: { y: 0 }, buttons: { dpadDown: false, zr: false } });
      await game.frames(12);
    }
    await beforeOpening(game, "dpadDown");
    game.input.setPad({ buttons: { rs: true } });
    await game.frames(1, { dt: 0.03 });
    assert.equal(game.input.gameReads.buttons.rs, false);
    game.input.setPad({ buttons: { rs: false } });
    await game.frames(1);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true);
    assert.equal(game.faults.length, 0);
  },

  "legacy D-pad positions scale with virtual width and fall back to 1920×1080": (_game, assert) => {
    assert.equal(legacyShortcutPosition("dpadDown", null).x, 107);
    assert.equal(legacyShortcutPosition("dpadUp", null).x, 110);
    const wide = { width: 3360, height: 1440, scale: 4 / 3 };
    assert.equal(legacyShortcutPosition("dpadDown", wide).x, (107 * 2520) / 1920);
    assert.equal(legacyShortcutPosition("dpadUp", wide).x, (110 * 2520) / 1920);
    assert.equal(legacyShortcutPosition("dpadDown", wide).height, 1080);
  },

  "short D-pad taps reach the native controls once on release": async (game, assert) => {
    start(game);
    await game.frames(2);
    for (const button of ["dpadUp", "dpadDown"] as const) {
      game.input.setPad({ buttons: { [button]: true } });
      await game.frames(5);
      assert.equal(game.input.gameReads.buttons[button], false);
      assert.doesNotMatch(game.ui.text(), /carousel/);
      game.input.setPad({ buttons: { [button]: false } });
      await game.frames(1);
      assert.equal(game.input.gameReads.buttons[button], true, "the release replays the tap");
      await game.frames(1);
      assert.equal(game.input.gameReads.buttons[button], false, "the replay is one frame");
    }
    assert.equal(game.faults.length, 0);
  },

  "an empty ranged tap reaches native Boots when Armory cannot toggle the assigned pair": async (game, assert) => {
    const iron = "Armor_Adult_HeavyBoot";
    start(game).grant("state.write").setHeld(iron, 1);
    equipment(game, "EquipBoot", iron);

    for (const [enabled, button, replay] of [
      [true, 2, false],
      [false, 2, true],
      [true, 0, true],
      [true, 2, false],
    ] as const) {
      game.setSetting("boots_carousel", enabled).setSetting("iron_boots_button", button);
      await game.frames(2);
      game.input.setPad({ buttons: { dpadDown: true } });
      await game.frames(3);
      assert.equal(game.input.gameReads.buttons.dpadDown, false, "the press can still become an Armory hold");
      game.input.setPad({ buttons: { dpadDown: false } });
      await game.frames(1);
      assert.equal(game.input.gameReads.buttons.dpadDown, replay, `Boots enabled=${enabled}, binding=${button}`);
      await game.frames(1);
      assert.equal(game.input.gameReads.buttons.dpadDown, false);
    }

    game.setSetting("boots_carousel", false).setHeld("Weapon_Range_Bow", 1).setHeld("Item_Arrow_Normal", 20);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(3);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(1);
    assert.equal(items.nativeItemSelected("Weapon_Range_Bow"), true, "a usable bow still gets the tap");
    assert.equal(game.input.gameReads.buttons.dpadDown, false);
    assert.equal(game.faults.length, 0);
  },

  "holding Up slides the mask cards, follows picture size, and restores triggers on release": async (game, assert) => {
    game.grant("input.write", "items.read").enterMap("test-field", { age: "child" });
    const unlocked = await supportsUnlockedHeadgear(game);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    setMaskShopStage(game, "Step05_Hint");
    equipment(game, "EquipHeadArmor", "Armor_Child_Mask_Keaton");
    game.setHeld("Item_Mask_Bunny", 1).setHeld("Item_Mask_Truth", 1);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadUp: true } });
    await game.frames(15);
    const nodes = game.ui.nodes("hud");
    const root = nodes.find(
      (node) =>
        node.parent === 0 && nodes.filter((child) => child.root === node.id && child.kind === "Icon").length > 1,
    );
    if (!root) throw new Error("Missing Masquerade HUD");
    assert.doesNotMatch(game.ui.text(root), /Mask|Hood/);
    assert.ok(game.ui.look(root).opacity < 1, "the selector animates in");
    await game.frames(12);
    const layout = game.ui.layout(root);
    const [leftOffset, topOffset] = game.ui.look(root).translate;
    const left = layout.x + leftOffset;
    if (supportsDpadHud) {
      // The test host has no native HUD draw, so the strip uses the measured fallback.
      assert.ok(Math.abs(left + layout.width / 2 - 144) < 1, "centred over D-pad Up at 21:9");
    } else {
      assert.ok(left > 130 && left + layout.width < 400, "clear of the stock mask at 21:9");
    }
    assert.ok(layout.y + topOffset > 100 && layout.y + topOffset + layout.height < 255, "above the D-pad");
    const cards = nodes.filter(
      (node) => node.root === root.id && nodes.some((child) => child.kind === "Icon" && child.parent === node.id),
    );
    const skull = cards.find((card) => game.ui.look(card).translate[0] === 65);
    if (!skull) throw new Error("Missing neighbouring Skull Mask");
    const opacity = game.ui.look(skull).opacity;
    assert.ok(unlocked ? opacity === 1 : opacity > 0 && opacity < 0.5, "only an unavailable neighbour is dimmed");
    const keaton = cards.find((card) => game.ui.look(card).translate[0] === 0);
    if (!keaton) throw new Error("Missing centred Keaton card");
    const clear = game.ui.color("#00000000");
    for (const card of cards) {
      assert.deepEqual(game.ui.look(card).background, clear, "the masks have transparent cards");
      const { width, height } = game.ui.layout(card);
      assert.equal(width, height, "the mask card is square");
    }

    for (const width of [1920, 2520]) {
      game.ui.host(game.manifest.id, "settings", { width, height: 1080 });
      await game.frames(24);
      const actualOffset = game.ui.look(root).translate[0];
      const expectedOffset = supportsDpadHud ? leftOffset : leftOffset + (110 * (width - 2520)) / 1920;
      assert.ok(Math.abs(actualOffset - expectedOffset) < 1, `Masquerade follows the D-pad at ${width}px`);
      assert.equal(game.ui.look(keaton).translate[0], 0, "resizing keeps the selected mask centered in the carousel");
    }

    game.input.setPad({ buttons: { zr: true } });
    await game.frames(3);
    assert.equal(game.input.gameReads.buttons.zr, false);
    assert.ok(game.ui.look(keaton).translate[0] < 0, "RT slides the current card left");
    await game.frames(12);
    assert.equal(game.ui.look(keaton).translate[0], -65, "RT can browse an unlocked mask outside the pouch");
    game.input.setPad({ buttons: { zr: false } });
    await game.frames(2);
    game.input.setPad({ buttons: { zr: false, zl: true } });
    await game.frames(3);
    assert.equal(game.input.gameReads.buttons.zl, false);
    assert.ok(game.ui.look(keaton).translate[0] < 0, "the card is still sliding to the centre");
    await game.frames(12);
    assert.equal(game.ui.look(keaton).translate[0], 0);
    assert.equal(game.input.gameReads.buttons.dpadUp, false);

    game.input.setPad({ buttons: { dpadUp: false, zl: true, zr: true } });
    await game.frames(1);
    assert.equal(game.input.gameReads.buttons.dpadUp, false, "a completed hold does not equip the native assignment");
    assert.equal(game.input.gameReads.buttons.zl, true);
    assert.equal(game.input.gameReads.buttons.zr, true);
    await game.frames(1);
    assert.throws(() => game.ui.look(root), /not laid out/, "the held mask cards are gone on release");
    assert.equal(game.writes.length, 0);
  },

  "one loan, previously acquired masks and the Lens remain browsable without changing the shop": async (
    game,
    assert,
  ) => {
    start(game, "child").grant("state.write");
    setMaskShopStage(game, "Step01_Hint");
    equipment(game, "EquipHeadArmor", "Armor_Child_Mask_Bunny");
    game.setHeld("Armor_Child_Mask_Bunny", 1).setHeld("Armor_GlassTruth", 1);
    game.setFlag("IsGet.Armor_Child_Mask_Spooky", 1, { kind: "bool" });
    await game.frames(2);
    const masks = snapshotCarousel("masquerade")[0];
    assert.deepEqual(
      masks?.items.map((item) => item.label),
      ["Keaton Mask", "Skull Mask", "Spooky Mask", "Bunny Hood", "Lens of Truth"],
    );
    assert.equal(masks?.initialIndex, 3);
    game.input.setPad({ buttons: { dpadUp: true } });
    await game.frames(25);
    const nodes = game.ui.nodes("hud");
    const strip = nodes.find(
      (n) => n.parent === 0 && nodes.filter((i) => i.root === n.id && i.kind === "Icon").length > 5,
    );
    if (!strip) throw new Error("Missing hold strip");
    const card = nodes.find(
      (n) =>
        n.root === strip.id &&
        nodes.some((i) => i.parent === n.id && i.kind === "Icon") &&
        game.ui.look(n).translate[0] === 0,
    );
    if (!card) throw new Error("Missing Bunny Hood card");
    game.input.setPad({ buttons: { zr: true } });
    await game.frames(15);
    assert.equal(game.ui.look(card).translate[0], -65, "RT moves from Bunny Hood to the Lens");
    game.input.setPad({ buttons: { zr: false, dpadUp: false } });
    await game.frames(3);
    assert.equal(game.grants.length, 0);
    assert.equal(game.writes.length, 0);
    assert.equal(snapshotCarousel("masquerade")[0]?.initialIndex, 3);
    assert.equal(game.faults.length, 0);
  },

  "D-pad overrides can restore the boots and mask icons independently": async (game, assert) => {
    start(game).setSetting("boots_carousel", false);
    await game.frames(2);
    const boots = dpadOverride("dpadDown");
    const mask = dpadOverride("dpadUp");
    boots.setHidden(true);
    mask.setHidden(true);
    assert.equal(boots.hidden, supportsDpadHud);
    assert.equal(mask.hidden, supportsDpadHud);
    mask.setHidden(false);
    assert.equal(mask.hidden, false);
    assert.equal(boots.hidden, supportsDpadHud);
    boots.setHidden(false);
    assert.equal(boots.hidden, false);
    assert.equal(boots.anchor(), null);
    assert.equal(game.writes.length, 0);
    assert.equal(game.faults.length, 0);
  },

  "Armory toggles owned boots with the triggers and keeps each pair in its corner": async (game, assert) => {
    const iron = "Armor_Adult_HeavyBoot";
    const hover = "Armor_Adult_HoverBoot";
    const slot = "PlayerStatus.EquipBoot";
    start(game).grant("state.write").setSetting("hyrule_armory", false);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    const bootIcon = (actor: string) => game.ui.image(`item:${actor}`);
    const bootSlot = (actor: string, idle = false) => {
      bootIcon(actor);
      const pitch = idle ? 42 : 84;
      const expectedX = actor === hover ? -pitch : pitch;
      const slot = game.ui.nodes("hud").find((node) => {
        const [x, y] = game.ui.look(node).translate;
        return node.kind === "Box" && x === expectedX && y === (idle ? -42 : 6);
      });
      if (!slot) throw new Error(`Missing boots slot for ${actor}`);
      return slot;
    };
    const opacity = (actor: string) => game.ui.look(cardAt(game, bootSlot(actor))).opacity;

    game.setHeld(iron, 1);
    await game.frames(2);
    game.input.setPad({ buttons: { rs: true, zl: true } });
    await game.frames(2);
    assert.equal(game.input.gameReads.buttons.rs, true);
    assert.equal(game.input.gameReads.buttons.zl, true);
    assert.throws(() => bootIcon(iron));

    game.input.setPad({ buttons: { rs: false, zl: false, dpadDown: true } });
    await game.frames(24);
    assert.throws(() => bootIcon(hover), undefined, "unowned Hover Boots stay hidden");
    assert.ok(opacity(iron) < 0.5);
    game.input.setPad({ buttons: { zl: true } });
    await game.frames(3);
    assert.equal(game.input.gameReads.buttons.zl, false);
    assert.equal(items.equipmentWorn("boots"), false);
    game.input.setPad({ buttons: { zl: false } });
    game.setHeld(hover, 1);
    await game.frames(12);
    const [left, hoverY] = game.ui.look(bootSlot(hover)).translate;
    const [right, ironY] = game.ui.look(bootSlot(iron)).translate;
    assert.ok(left < 0 && right > 0 && hoverY === ironY);
    assert.ok(opacity(hover) < 0.5);

    for (const [trigger, actor, worn] of [
      ["zr", iron, true],
      ["zl", hover, true],
      ["zl", hover, false],
      ["zr", iron, true],
      ["zr", iron, false],
    ] as const) {
      game.input.setPad({ buttons: { [trigger]: true } });
      await game.frames(16);
      assert.equal(game.input.gameReads.buttons[trigger], false);
      assert.equal(game.flag(slot), actor);
      assert.equal(items.equipmentWorn("boots"), worn, "holding a trigger only toggles once");
      assert.equal(opacity(actor) > 0.9, worn);
      assert.ok(opacity(actor === iron ? hover : iron) < 0.5);
      game.input.setPad({ buttons: { [trigger]: false } });
      await game.frames(2);
    }
    game.input.setPad({ buttons: { dpadDown: false, zl: true, zr: true } });
    await game.frames(2);
    assert.equal(game.input.gameReads.buttons.zl, true);
    assert.equal(game.input.gameReads.buttons.zr, true);
    assert.throws(() => bootIcon(iron));
    assert.throws(() => bootIcon(hover));

    game.setSetting("hyrule_armory", true);
    await game.frames(16);
    const idleIron = bootSlot(iron, true);
    const idleHover = bootSlot(hover, true);
    assert.equal(game.ui.look(idleIron).scale, 0.5);
    assert.equal(game.ui.look(idleHover).scale, 0.5);
    assert.equal(items.setEquipmentWorn("boots", true), true);
    await game.frames(14);
    assert.equal(game.ui.look(cardAt(game, idleIron)).opacity, 1);
    assert.ok(game.ui.look(cardAt(game, idleHover)).opacity < 0.5);
    assert.equal(items.setEquipmentWorn("boots", false), true);

    game.setHeld("Weapon_Range_Bow", 1);
    for (const arrows of [0, 20]) {
      game.setHeld("Item_Arrow_Normal", arrows);
      game.input.setPad({ buttons: { dpadDown: true, zl: false, zr: false } });
      await game.frames(3);
      game.input.setPad({ buttons: { dpadDown: false } });
      await game.frames(2);
      assert.equal(game.input.gameReads.buttons.dpadDown, false, "the ranged shortcut keeps the tap");
      assert.equal(game.flag(slot), iron);
      assert.equal(items.equipmentWorn("boots"), false);
      assert.equal(items.nativeItemSelected("Weapon_Range_Bow"), arrows > 0);
    }

    game.setState({ age: "child" });
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(16);
    game.input.setPad({ buttons: { zl: true, zr: true } });
    await game.frames(2);
    assert.throws(() => bootIcon(iron));
    assert.equal(game.input.gameReads.buttons.zl, true, "Child Link keeps the triggers");
    assert.equal(game.input.gameReads.buttons.zr, true);
    assert.equal(game.faults.length, 0);
  },

  "Armory shows boot button caps only while held and uses the reassigned controller buttons": async (game, assert) => {
    const hover = "Armor_Adult_HoverBoot";
    const iron = "Armor_Adult_HeavyBoot";
    start(game)
      .grant("state.write", "input.read")
      .setSetting("hyrule_armory", true)
      .setSetting("hover_boots_button", 3)
      .setSetting("iron_boots_button", 8)
      .setHeld(hover, 1)
      .setHeld(iron, 1);
    const prompts = () => game.ui.nodes("hud").filter((node) => node.kind === "ButtonPrompt");
    await game.frames(2);
    assert.equal(prompts().length, 0);
    assert.equal(bootButtonLabel("l", "ps5"), "L1");
    assert.equal(bootButtonLabel("y", "ps5"), "△");

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(24);
    assert.equal(prompts().length, 2);
    game.input.setPad({ buttons: { zl: true, zr: true } });
    await game.frames(2);
    assert.equal(game.input.gameReads.buttons.zl, true);
    assert.equal(game.input.gameReads.buttons.zr, true);
    assert.equal(items.equipmentWorn("boots"), false);
    game.input.setPad({ buttons: { zl: false, zr: false, l: true } });
    await game.frames(4);
    assert.equal(game.input.gameReads.buttons.l, false);
    assert.equal(game.flag("PlayerStatus.EquipBoot"), hover);
    game.input.setPad({ buttons: { l: false, y: true } });
    await game.frames(4);
    assert.equal(game.input.gameReads.buttons.y, false);
    assert.equal(game.flag("PlayerStatus.EquipBoot"), iron);
    assert.equal(items.equipmentWorn("boots"), true);

    game.setSetting("iron_boots_button", 3);
    game.input.setPad({ buttons: { y: false, l: false } });
    await game.frames(2);
    assert.equal(prompts().length, 0, "a duplicate assignment disables both prompts");
    game.input.setPad({ buttons: { l: true } });
    await game.frames(2);
    assert.equal(game.input.gameReads.buttons.l, true);
    assert.equal(game.flag("PlayerStatus.EquipBoot"), iron);

    game.setSetting("iron_boots_button", 13);
    await game.frames(2);
    assert.equal(prompts().length, 1, "the Armory hold button cannot also toggle boots");
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(prompts().length, 0);
    assert.equal(game.input.gameReads.buttons.l, true);
    assert.equal(game.faults.length, 0);
  },

  "holding Down previews all five groups without native eligibility and assignment hooks": async (game, assert) => {
    game.removeFeature("items.equipmentEligible");
    game.removeFeature("items.nativeItemEligible");
    game.removeFeature("items.nativeItemSelected");
    game.removeFeature("items.setEquipment");
    start(game).setSetting("hyrule_armory", false);
    game.ui.host(game.manifest.id, "settings", { width: 1920, height: 1080 });
    equipment(game, "EquipWeapon", "Weapon_Sword_Master");
    equipment(game, "EquipShield", "Weapon_Shield_Hylian");
    equipment(game, "EquipArmor", "");
    for (const actor of [
      "Weapon_Sword_Kokiri",
      "Weapon_Sword_Biggoron",
      "Weapon_Shield_Mirror",
      "Armor_Adult_Zora",
      "Weapon_Range_Bow",
      "Item_Arrow_Fire",
      "Item_Arrow_Light",
      "Item_DinFire",
      "Item_NayruLove",
    ]) {
      game.setHeld(actor, 1);
    }
    game.setHeld("Item_Arrow_Normal", 20);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true }, left: { x: 0.6 } });
    await game.frames(15);
    const [magic, shields, swords, armor, arrows] = armoryStrips(game);
    if (!magic || !shields || !swords || !arrows || !armor) throw new Error("Missing directional Armory strips");
    const [centerX, centerY] = game.ui.look(magic).translate;
    assert.ok(game.ui.look(shields).translate[0] > centerX);
    assert.ok(game.ui.look(swords).translate[0] < centerX);
    assert.ok(game.ui.look(armor).translate[1] < centerY);
    assert.ok(game.ui.look(arrows).translate[1] > centerY);
    await game.frames(12);
    const nodes = game.ui.nodes("hud");
    const hud = nodes.find((node) => node.id === swords.parent);
    if (!hud) throw new Error("Missing Armory HUD");
    const [hudX] = game.ui.look(hud).translate;
    const centreLayout = game.ui.layout(magic);
    const dpadX = centreLayout.x + centreLayout.width / 2 + hudX + game.ui.look(magic).translate[0];
    assert.ok(Math.abs(dpadX - (supportsDpadHud ? 144 : 107)) < 1, "the 16:9 Armory aligns with the D-pad");
    const swordCards = nodes
      .filter((node) => node.parent === swords.id)
      .sort((a, b) => game.ui.look(a).translate[0] - game.ui.look(b).translate[0]);
    const [kokiriSword, biggoron] = swordCards;
    if (!kokiriSword || !biggoron) throw new Error("Missing alternative swords");
    const restrictedSword = game.ui.look(kokiriSword).opacity;
    assert.ok(restrictedSword > 0 && restrictedSword < 0.5, "owned but wrong age");
    const swordLayout = game.ui.layout(kokiriSword);
    const swordLook = game.ui.look(swords);
    const swordEdge =
      swordLayout.x +
      swordLayout.width / 2 +
      hudX +
      swordLook.translate[0] +
      (game.ui.look(kokiriSword).translate[0] - swordLayout.width / 2) * swordLook.scale;
    assert.ok(swordEdge >= 0, "the rear sword fits");
    assert.equal(game.ui.look(magic).translate[0], 0, "the left stack does not push the centre to the right");
    const actors = snapshotCarousel("armory", false).flatMap((group) => group.items.map((item) => item.actor));
    for (const actor of ["Armor_Adult_Goron", "Item_Arrow_Ice", "Item_FaroreWind", "Weapon_Shield_Deku"]) {
      assert.ok(!actors.includes(actor), `${actor} has not been unlocked`);
    }
    const zora = cardAt(game, armor, 0, -10);
    const mirror = cardAt(game, shields, 10);
    const fire = cardAt(game, arrows, 0, 10);
    const light = cardAt(game, arrows, 0, 20);
    const normal = cardAt(game, arrows);
    assert.ok(game.ui.look(cardAt(game, magic)).opacity < 0.5, "an owned but unassigned spell is dimmed");

    await flick(game, -0.9, 0);
    assert.equal(cardAt(game, swords, 0).id, biggoron.id, "left moves to the eligible sword");
    await game.frames(6);
    assert.equal(cardAt(game, swords, 0).id, biggoron.id, "one step per flick");
    await flick(game, 0, 0.9);
    assert.equal(cardAt(game, armor, 0).id, zora.id, "up moves to the eligible tunic");
    const kokiri = cardAt(game, armor, 0, -10);
    await flick(game, 0, 0.9);
    assert.equal(cardAt(game, armor, 0).id, kokiri.id, "up wraps to Kokiri");
    await flick(game, 0.9, 0);
    assert.equal(cardAt(game, shields, 0).id, mirror.id, "right moves to the eligible shield");
    await flick(game, 0, -0.9);
    assert.equal(cardAt(game, arrows, 0).id, fire.id);
    await flick(game, 0, -0.9);
    assert.equal(cardAt(game, arrows, 0).id, light.id, "down skips Ice Arrow");
    await flick(game, 0, -0.9);
    assert.equal(cardAt(game, arrows, 0).id, normal.id, "down wraps to normal arrows");
    game.input.setPad({ buttons: { rs: true } });
    await game.frames(12);
    assert.equal(game.ui.nodes("hud").filter((node) => node.parent === magic.id).length, 1, "only one spell card");
    assert.equal(game.ui.image("item:Item_NayruLove").src, "item:Item_NayruLove", "R3 skips Farore’s Wind");
    assert.throws(() => game.ui.image("item:Item_DinFire"), undefined, "other owned spells remain hidden");
    assert.equal(game.input.gameReads.buttons.rs, false, "the click stays with the carousel");
    assert.deepEqual(game.input.gameReads.right, { x: 0, y: 0 });
    assert.ok(game.input.gameReads.left.x > 0.5, "the left stick stays with movement");

    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(1);
    assert.ok(game.input.gameReads.right.y < -0.8, "right stick restored on release");
    assert.equal(game.input.gameReads.buttons.rs, true, "right-stick click restored on release");
    assert.equal(game.input.gameReads.buttons.dpadDown, false);
    await game.frames(1);
    assert.equal(armoryStrips(game).length, 0);
    assert.equal(game.writes.length, 0);
  },

  "holding Down equips a native shield and assigns a native spell": async (game, assert) => {
    start(game, "child").grant("state.write").setSetting("hyrule_armory", true);
    equipment(game, "EquipShield", "Weapon_Shield_Deku");
    game.setHeld("Weapon_Shield_Deku", 1).setHeld("Weapon_Shield_Hylian", 1).setHeld("Item_DinFire", 1);
    await game.frames(2);
    const [, shield] = armoryStrips(game);
    if (!shield) throw new Error("Missing idle shield slot");
    assert.equal(game.ui.nodes("hud").filter((node) => node.parent === shield.id).length, 1, "idle shows one shield");
    assert.throws(() => game.ui.image("item:Weapon_Shield_Hylian"), undefined, "unused gear stays out of the idle HUD");
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    assert.ok(armoryStrips(game).length === 5);
    await flick(game, 0.9, 0);
    assert.equal(game.flag("PlayerStatus.EquipShield"), "Weapon_Shield_Hylian");
    game.input.setPad({ buttons: { rs: true } });
    await game.frames(3);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true);
    game.input.setPad({ buttons: { dpadDown: false, rs: false } });
    await game.frames(2);
    assert.equal(game.ui.image("item:Weapon_Shield_Hylian").src, "item:Weapon_Shield_Hylian");
    assert.throws(() => game.ui.image("item:Weapon_Shield_Deku"), undefined, "release hides the previous shield");
    assert.equal(game.ui.image("item:Item_DinFire").src, "item:Item_DinFire", "idle Armory shows the chosen spell");
    assert.equal(game.faults.length, 0);
  },

  "optional Armory slots clear swords and shields and let the next flick re-equip them": async (game, assert) => {
    start(game, "child").grant("state.write").setSetting("hyrule_armory", true);
    const sword = "Weapon_Sword_Kokiri";
    const shield = "Weapon_Shield_Deku";
    game.setHeld(sword, 1).setHeld(shield, 1);
    equipment(game, "EquipWeapon", sword);
    equipment(game, "EquipShield", shield);
    await game.frames(2);
    assert.ok(
      snapshotCarousel("armory", false).every((group) => group.items.every((item) => item.label !== "Unequip")),
    );

    game.setSetting("armory_unequip_slots", true);
    const groups = snapshotCarousel("armory", true);
    const unequipGroups = groups.filter((group) => group.items.at(-1)?.label === "Unequip");
    assert.deepEqual(
      unequipGroups.map((group) => group.id),
      ["swords", "shields"],
    );
    assert.ok(unequipGroups.every((group) => group.items.at(-1)?.eligible));
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    await flick(game, -0.9, 0);
    await flick(game, 0.9, 0);
    assert.equal(game.flag("PlayerStatus.EquipWeapon"), "");
    assert.equal(game.flag("PlayerStatus.EquipShield"), "");
    assert.equal(items.held(sword), 1);
    assert.equal(items.held(shield), 1);

    game.input.setPad({ buttons: { dpadDown: false }, right: { x: 0, y: 0 } });
    await game.frames(16);
    const [, emptyShield, emptySword] = armoryStrips(game);
    for (const slot of [emptySword, emptyShield]) {
      const card = cardAt(game, slot);
      assert.equal(game.ui.nodes("hud").find((node) => node.parent === card.id)?.kind, "Icon");
    }
    assert.throws(() => game.ui.image(`item:${sword}`));
    assert.throws(() => game.ui.image(`item:${shield}`));
    game.setSetting("armory_unequip_slots", false);
    await game.frames(14);
    const [, idleShield, idleSword] = armoryStrips(game);
    for (const [slot, actor] of [
      [idleSword, sword],
      [idleShield, shield],
    ] as const) {
      assert.equal(game.ui.image(`item:${actor}`).src, `item:${actor}`);
      assert.ok(game.ui.look(cardAt(game, slot)).opacity < 0.5, "owned gear replaces a disabled empty marker");
    }

    game.setSetting("armory_unequip_slots", true);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    await flick(game, -0.9, 0);
    await flick(game, 0.9, 0);
    assert.equal(game.flag("PlayerStatus.EquipWeapon"), sword);
    assert.equal(game.flag("PlayerStatus.EquipShield"), shield);
    assert.equal(game.faults.length, 0);
  },

  "Armory refreshes gear, shortcuts and an active hold when Link changes age": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true).setSetting("armory_unequip_slots", true);
    const adultSword = "Weapon_Sword_Master";
    const childSword = "Weapon_Sword_Kokiri";
    const adultShield = "Weapon_Shield_Mirror";
    const adultTunic = "Armor_Adult_Zora";
    const defaultTunic = "Armor_Adult_Normal";
    const fireArrow = "Item_Arrow_Fire";
    const slingshot = "Weapon_Range_SlingShot";
    const din = "Item_DinFire";
    const nayru = "Item_NayruLove";
    for (const actor of [adultSword, childSword, adultShield, adultTunic, "Weapon_Range_Bow", fireArrow, din, nayru]) {
      game.setHeld(actor, 1);
    }
    game.setHeld("Item_Arrow_Normal", 20).setHeld(slingshot, 1).setHeld("Item_DekuSeed", 20);
    equipment(game, "EquipWeapon", adultSword);
    equipment(game, "EquipShield", adultShield);
    equipment(game, "EquipArmor", adultTunic);
    await game.frames(2);
    assert.equal(items.selectNativeItem(din), true);
    await game.frames(20);
    assert.equal(items.selectNativeItem(fireArrow), true);
    await game.frames(20);
    assert.equal(game.ui.image(`item:${fireArrow}`).src, `item:${fireArrow}`);
    assert.throws(() => game.ui.image(`item:${slingshot}`));

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    const [expanded] = armoryStrips(game);
    assert.ok(expanded && game.ui.look(expanded).scale > 0.5);

    game.setState({ age: "child" });
    await game.frames(16);
    assert.throws(() => game.ui.image(`item:${adultSword}`));
    assert.throws(() => game.ui.image(`item:${adultShield}`));
    assert.throws(() => game.ui.image(`item:${adultTunic}`));
    assert.throws(() => game.ui.image(`item:${fireArrow}`));
    assert.equal(game.ui.image(`item:${slingshot}`).src, `item:${slingshot}`);
    assert.equal(
      game.ui.image(`item:${din}`).src,
      `item:${din}`,
      "the owned spell fills Child Link's empty magic slot",
    );
    assert.equal(game.ui.image(`item:${defaultTunic}`).src, `item:${defaultTunic}`);
    const [idle, emptyShield, emptySword] = armoryStrips(game);
    assert.ok(idle && game.ui.look(idle).scale === 0.5, "old hold closed on an age change in the same map");
    assert.ok(game.ui.look(cardAt(game, idle)).opacity < 0.5, "the Child Link fallback spell is dimmed");
    assert.ok(cardAt(game, emptyShield));
    assert.ok(cardAt(game, emptySword));
    equipment(game, "EquipWeapon", childSword);
    game.input.setPad({ buttons: { dpadDown: false } });
    assert.equal(items.selectNativeItem(nayru), true);
    await game.frames(20);
    assert.equal(game.ui.image(`item:${childSword}`).src, `item:${childSword}`);
    assert.equal(game.ui.image(`item:${nayru}`).src, `item:${nayru}`);

    game.setState({ age: "adult" });
    await game.frames(2);
    assert.throws(() => game.ui.image(`item:${childSword}`));
    assert.throws(() => game.ui.image(`item:${slingshot}`));
    equipment(game, "EquipWeapon", adultSword);
    equipment(game, "EquipShield", adultShield);
    equipment(game, "EquipArmor", adultTunic);
    assert.equal(items.selectNativeItem(fireArrow), true);
    await game.frames(20);
    for (const actor of [adultSword, adultShield, adultTunic, fireArrow, din]) {
      assert.equal(game.ui.image(`item:${actor}`).src, `item:${actor}`);
    }
    assert.throws(() => game.ui.image(`item:${nayru}`));
    assert.throws(() => game.ui.image(`item:${childSword}`));
    assert.equal(game.faults.length, 0);
  },

  "arrows stay dimmed without a usable bow and ammunition": async (game, assert) => {
    start(game);
    game.setHeld("Item_Arrow_Normal", 20).setHeld("Item_Arrow_Fire", 1);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    const [, , , , arrows] = armoryStrips(game);
    assert.ok(game.ui.look(cardAt(game, arrows, 0)).opacity < 0.5, "owning the variant alone is insufficient");
    await flick(game, 0, -0.9);
    assert.throws(() => game.ui.image("item:Item_Arrow_Normal"));

    game.input.setPad({ buttons: { dpadDown: false } });
    game.setHeld("Weapon_Range_Bow", 1).setHeld("Item_Arrow_Normal", 0);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    const [, , , , withBow] = armoryStrips(game);
    assert.ok(game.ui.look(cardAt(game, withBow, 0)).opacity < 0.5, "normal arrows also need ammunition");
    assert.ok(game.ui.look(cardAt(game, withBow, 0, 10)).opacity < 0.5, "Fire Arrows also need ammunition");
  },

  "the pause menu's Kokiri tunic starts the armor carousel on Kokiri": async (game, assert) => {
    start(game);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    game.setHeld("Armor_Adult_Zora", 1);
    await game.frames(2);
    const armor = snapshotCarousel("armory", false).find((group) => group.id === "armor");
    assert.equal(armor?.items.find((item) => item.label === "Kokiri Tunic")?.equipped, true);

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    const [, , , tunics] = armoryStrips(game);
    const kokiri = cardAt(game, tunics, 0);
    const next = cardAt(game, tunics, 0, -10);
    assert.equal(game.ui.image("item:Armor_Adult_Normal").src, "item:Armor_Adult_Normal");
    await flick(game, 0, 0.9);
    assert.equal(cardAt(game, tunics, 0).id, next.id);
  },

  "one arrow type and one spell can take turns in Quick Select during the same hold": async (game, assert) => {
    start(game)
      .grant("state.write")
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld("Item_DinFire", 1);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    const [magic] = armoryStrips(game);
    if (!magic) throw new Error("Missing magic slot");

    for (let turn = 0; turn < 2; turn++) {
      game.input.setPad({ buttons: { rs: true } });
      await game.frames(3);
      assert.equal(items.nativeItemSelected("Item_DinFire"), true);
      assert.equal(game.ui.nodes("hud").filter((node) => node.parent === magic.id).length, 1);
      game.input.setPad({ buttons: { rs: false } });
      await flick(game, 0, -0.9);
      assert.equal(items.nativeItemSelected("Weapon_Range_Bow"), true);
      assert.equal(
        game.ui.nodes("hud").filter((node) => node.parent === magic.id).length,
        1,
        "the previous spell stays visible",
      );
    }
  },

  "idle Armory shows one owned item in a category without an equipped choice": async (game, assert) => {
    start(game)
      .grant("state.write")
      .setSetting("hyrule_armory", true)
      .setHeld("Weapon_Sword_Master", 1)
      .setHeld("Weapon_Shield_Mirror", 1)
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_NayruLove", 1);
    equipment(game, "EquipWeapon", "");
    equipment(game, "EquipShield", "");
    equipment(game, "EquipArmor", "");
    await game.frames(20);
    const [magic, shield, sword, armor, ranged] = armoryStrips(game);
    for (const [slot, actor] of [
      [magic, "Item_NayruLove"],
      [shield, "Weapon_Shield_Mirror"],
      [sword, "Weapon_Sword_Master"],
      [ranged, "Item_Arrow_Normal"],
    ] as const) {
      assert.equal(game.ui.image(`item:${actor}`).src, `item:${actor}`);
      assert.ok(game.ui.look(cardAt(game, slot)).opacity < 0.5, `${actor} is dimmed`);
    }
    assert.equal(game.ui.look(cardAt(game, armor)).opacity, 1, "the native default tunic stays equipped");
    assert.equal(game.flag("PlayerStatus.EquipWeapon"), "");
    assert.equal(items.nativeItemSelected("Item_NayruLove"), false);
    assert.equal(items.nativeItemSelected("Weapon_Range_Bow"), false);

    game.setHeld("Weapon_Shield_Hylian", 1);
    equipment(game, "EquipShield", "Weapon_Shield_Hylian");
    game.setSetting("armory_unequip_slots", true);
    await game.frames(14);
    assert.equal(game.ui.image("item:Weapon_Shield_Hylian").src, "item:Weapon_Shield_Hylian");
    assert.throws(() => game.ui.image("item:Weapon_Shield_Mirror"));
    assert.throws(
      () => game.ui.image("item:Weapon_Sword_Master"),
      undefined,
      "an explicit empty slot keeps its marker",
    );
  },

  "idle Armory stays centered on the D-pad when the picture changes aspect ratio": async (game, assert) => {
    const widescreen = game.systemMod("widescreen");
    start(game).grant("state.write").setSetting("hyrule_armory", true);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");

    for (const [width, layoutMode, expectedX] of [
      [1920, 0, 144],
      [2520, 0, 144],
      [2520, 1, 444],
      [2520, 0, 144],
      [1920, 0, 144],
    ] as const) {
      widescreen.setSetting("hud_layout", layoutMode);
      game.ui.host(game.manifest.id, "settings", { width, height: 1080 });
      await game.frames(24);
      const [magic] = armoryStrips(game);
      const hud = game.ui.nodes("hud").find((node) => node.id === magic?.parent);
      if (!magic || !hud) throw new Error("Missing Armory HUD");
      const layout = game.ui.layout(magic);
      const center = layout.x + layout.width / 2 + game.ui.look(hud).translate[0];
      const expected = supportsDpadHud ? expectedX : (107 * width) / 1920;
      assert.ok(Math.abs(center - expected) < 1, `Armory at ${width}px with HUD layout ${layoutMode}`);
    }
    assert.equal(game.faults.length, 0);
  },

  "Armory retains both shortcuts at 21:9 and doubles its square cards only while held": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    game
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld("Item_Arrow_Fire", 1)
      .setHeld("Item_DinFire", 1)
      .setHeld("Item_NayruLove", 1);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    await game.frames(2);
    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    await game.frames(20);
    assert.equal(items.selectNativeItem("Item_Arrow_Fire"), true);
    await game.frames(20);

    const [magic, shields, swords, armor, arrows] = armoryStrips(game);
    if (!magic || !shields || !swords || !arrows || !armor) throw new Error("Missing directional Armory slots");
    const {
      scale: idleScale,
      translate: [idleX],
    } = game.ui.look(magic);
    const hud = game.ui.nodes("hud").find((node) => node.id === magic.parent);
    if (!hud) throw new Error("Missing Armory HUD");
    const centreLayout = game.ui.layout(magic);
    const dpadX = centreLayout.x + centreLayout.width / 2 + game.ui.look(hud).translate[0] + idleX;
    const expectedX = supportsDpadHud ? 144 : (107 * 2520) / 1920;
    assert.ok(Math.abs(dpadX - expectedX) < 1, "the 21:9 Armory aligns with the D-pad");
    assert.equal(game.ui.image("item:Item_DinFire").src, "item:Item_DinFire");
    assert.equal(game.ui.image("item:Item_Arrow_Fire").src, "item:Item_Arrow_Fire");
    assert.throws(() => game.ui.image("item:Item_Arrow_Normal"), undefined, "idle hides alternate arrows");
    assert.throws(() => game.ui.image("item:Item_NayruLove"), undefined, "idle hides alternate spells");

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    assert.equal(game.ui.look(magic).scale, idleScale * 2);
    const { width, height } = game.ui.layout(cardAt(game, magic));
    assert.equal(width, height);
    const [x, y] = game.ui.look(magic).translate;
    assert.equal(x, idleX, "the idle and expanded Armory share the D-pad centre");
    const gap = game.ui.look(shields).translate[0] - x;
    assert.ok(gap > width && gap < width + 10, "the cards almost touch");
    assert.equal(x - game.ui.look(swords).translate[0], gap);
    assert.equal(y - game.ui.look(armor).translate[1], gap);
    assert.equal(game.ui.look(arrows).translate[1] - y, gap);

    game.input.setPad({ buttons: { rs: true } });
    await game.frames(12);
    assert.equal(items.nativeItemSelected("Item_NayruLove"), true, "R3 advances from the retained spell");
    game.input.setPad({ buttons: { dpadDown: false, rs: false } });
    await game.frames(16);
    assert.equal(game.ui.look(magic).scale, idleScale);
    assert.equal(game.ui.image("item:Item_NayruLove").src, "item:Item_NayruLove");
    assert.equal(game.ui.image("item:Item_Arrow_Fire").src, "item:Item_Arrow_Fire");
    assert.throws(() => game.ui.image("item:Item_Arrow_Normal"), undefined, "release collapses the arrow stack");
    assert.equal(game.faults.length, 0);
  },

  "tapping Down re-equips the remembered arrow from a spell without opening Armory": async (game, assert) => {
    start(game)
      .grant("state.write")
      .setSetting("hyrule_armory", false)
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld("Item_Arrow_Fire", 1)
      .setHeld("Item_DinFire", 1);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    await flick(game, 0, -0.9);
    assert.equal(items.nativeItemSelected("Weapon_Range_Bow"), true);
    await flick(game, 0, -0.9);
    assert.equal(items.nativeItemSelected("Item_Arrow_Fire"), true);
    game.input.setPad({ buttons: { rs: true } });
    await game.frames(3);
    game.input.setPad({ buttons: { dpadDown: false, rs: false } });
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true);

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(4);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true, "the tap completes on release");
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(1);
    assert.equal(items.nativeItemSelected("Item_Arrow_Fire"), true);
    assert.equal(armoryStrips(game).length, 0);
    assert.equal(game.input.gameReads.buttons.dpadDown, false, "a successful arrow tap replaces the native action");
    assert.equal(game.faults.length, 0);
  },

  "Child Link keeps the unlocked Slingshot in the bottom slot while a spell is selected": async (game, assert) => {
    const slingshot = "Weapon_Range_SlingShot";
    const spell = "Item_DinFire";
    const icon = `item:${slingshot}`;
    start(game, "child")
      .grant("state.write")
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld("Item_Arrow_Fire", 1)
      .setHeld(spell, 1);
    await game.frames(2);
    assert.throws(() => game.ui.image(icon), undefined, "the Slingshot is hidden until obtained");
    assert.equal(items.selectNativeItem(spell), true);

    game.setHeld(slingshot, 1);
    await game.frames(2);
    assert.equal(game.ui.image(icon).src, icon, "the idle card stays visible without ammo");
    const empty = snapshotCarousel("armory", false).find((group) => group.id === "ranged");
    assert.deepEqual(
      empty?.items.map(({ actor, eligible }) => [actor, eligible]),
      [[slingshot, false]],
    );

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(4);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(1);
    assert.equal(game.input.gameReads.buttons.dpadDown, true, "an unusable Slingshot leaves the stock tap available");
    assert.equal(items.nativeItemSelected(spell), true);
    const [, , , , bottom] = armoryStrips(game);
    assert.equal(game.ui.nodes("hud").find((node) => node.parent === cardAt(game, bottom).id)?.kind, "Icon");

    game.setSetting("hyrule_armory", false);
    await game.frames(2);
    assert.throws(() => game.ui.image(icon));
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    assert.equal(game.ui.image(icon).src, icon, "the expanded bottom slot stays available");
    assert.throws(() => game.ui.image("item:Item_Arrow_Fire"));
    assert.equal(items.nativeItemSelected(spell), true, "holding Down alone does not equip the Slingshot");
    assert.equal(game.faults.length, 0);
  },

  "remapping physical Down cannot fire a shared ranged shortcut through its keyboard alternative": async (
    game,
    assert,
  ) => {
    const bow = "Weapon_Range_Bow";
    const spell = "Item_DinFire";
    const binding = { key: "F7", pad: "dpadDown" };
    start(game)
      .grant("state.write")
      .setHeld(bow, 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld(spell, 1)
      .setSetting("equip_arrow_shortcut", binding);
    // setPad uses game controls. Give game Left physical Down (12) and game Down physical Left (13).
    game.menu.setBinding("bind_left", { pad: [12, -1], isDefault: false });
    game.menu.setBinding("bind_down", { pad: [13, -1], isDefault: false });
    await game.frames(3);
    assert.equal(items.selectNativeItem(spell), true);

    game.input.setPad({ buttons: { dpadLeft: true } });
    await game.frames(3);
    assert.equal(game.input.gameReads.buttons.dpadLeft, true, "the native remapped input stays available");
    assert.equal(items.nativeItemSelected(spell), true, "physical Down does not fire the action");
    game.input.setPad({ buttons: { dpadLeft: false } });
    await game.frames(2);
    game.input.holdKey("F7");
    await game.frames(3);
    game.input.releaseKey("F7");
    await game.frames(2);
    assert.equal(items.nativeItemSelected(spell), true, "a held key is indistinguishable from the blocked chord");

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(4);
    assert.equal(items.nativeItemSelected(spell), true);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(items.nativeItemSelected(bow), true, "mapped Down still equips on tap release");

    // Positive control for the swap. Without a hold reservation the very same physical press must fire.
    assert.equal(items.selectNativeItem(spell), true);
    game.setSetting("armory_hold_button", 0);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadLeft: true } });
    await game.frames(3);
    assert.equal(items.nativeItemSelected(bow), true, "physical Down is the shortcut once the hold is off");
    assert.deepEqual(game.setting("equip_arrow_shortcut"), binding);
    assert.equal(game.faults.length, 0);
  },

  "the arrow shortcut accepts a new key and pad binding independently of the Armory hold": async (game, assert) => {
    start(game)
      .grant("state.write")
      .setSetting("hyrule_armory", true)
      .setHeld("Weapon_Range_Bow", 1)
      .setHeld("Item_Arrow_Normal", 20)
      .setHeld("Item_Arrow_Fire", 1)
      .setHeld("Item_DinFire", 1);
    await game.frames(2);
    assert.equal(items.selectNativeItem("Item_Arrow_Fire"), true);
    await game.frames(20);
    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    await game.frames(20);

    game.setSetting("equip_arrow_shortcut", { key: "F8", pad: "dpadDown" });
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(25);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true, "opening Armory does not fire the ranged shortcut");
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true, "a completed hold is not a tap");
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_Arrow_Fire"), true, "the keyboard works with the shared D-pad tap");

    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(4);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_Arrow_Fire"), true, "a short tap equips only on release");

    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    game.setSetting("equip_arrow_shortcut", { key: null, pad: "Y" });
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(5);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(1);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true);
    assert.equal(game.input.gameReads.buttons.dpadDown, true, "the former arrow tap reaches the game");
    await game.frames(2);

    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(24);
    const [magic] = armoryStrips(game);
    if (!magic) throw new Error("Missing Armory");
    assert.equal(game.ui.look(magic).scale, 1, "the hold button still opens Armory");
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    game.input.setPad({ buttons: { y: true } });
    await game.frames(2);
    assert.equal(
      items.nativeItemSelected("Item_Arrow_Fire"),
      true,
      "the rebound pad button equips the remembered arrow",
    );
    game.input.setPad({ buttons: { y: false } });
    await game.frames(2);

    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    game.setSetting("clock_shortcut", { key: null, pad: "y" });
    await game.frames(2);
    game.input.setPad({ buttons: { y: true } });
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_DinFire"), true, "a duplicate disables the arrow action");
    assert.equal(game.setting("hud_of_time"), true, "a duplicate also disables the clock action");
    assert.equal(game.faults.length, 0);
  },

  "turning off the idle display hides all Armory cards outside a hold": async (game, assert) => {
    start(game).grant("state.write").setSetting("hyrule_armory", true);
    equipment(game, "EquipArmor", "Armor_Adult_Normal");
    game.setHeld("Item_DinFire", 1).setHeld("Weapon_Range_Bow", 1).setHeld("Item_Arrow_Normal", 20);
    await game.frames(2);
    assert.equal(items.selectNativeItem("Item_DinFire"), true);
    await game.frames(20);
    assert.equal(items.selectNativeItem("Weapon_Range_Bow"), true);
    await game.frames(20);
    assert.equal(armoryStrips(game).length, 5);

    game.setSetting("hyrule_armory", false);
    await game.frames(2);
    assert.equal(armoryStrips(game).length, 0);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(25);
    assert.equal(armoryStrips(game).length, 5);
    assert.equal(game.ui.image("item:Item_DinFire").src, "item:Item_DinFire");

    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(armoryStrips(game).length, 0);
    game.setSetting("hyrule_armory", true);
    await game.frames(2);
    assert.equal(armoryStrips(game).length, 5);
    assert.equal(game.ui.image("item:Item_DinFire").src, "item:Item_DinFire");
    assert.equal(game.faults.length, 0);
  },

  "hold controls pass native input when ungranted, off, duplicated or interrupted by a load": async (game, assert) => {
    game.revoke("input.write").setSetting("hyrule_armory", false).enterMap("test-field");
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    assert.equal(game.input.gameReads.buttons.dpadDown, true);
    assert.equal(armoryStrips(game).length, 0);

    game.input.setPad({ buttons: { dpadDown: false } });
    game.grant("input.write", "items.read");
    game.setSetting("carousel_hold_controls", true);
    game.setSetting("mask_hold_button", 2);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(15);
    assert.equal(game.input.gameReads.buttons.dpadDown, true, "duplicate holds are inactive");
    assert.equal(armoryStrips(game).length, 0);
    assert.doesNotMatch(game.ui.text(), /No headgear available/);

    game.input.setPad({ buttons: { dpadDown: false } });
    game.setSetting("mask_hold_button", 0);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true }, right: { x: 0.8 } });
    await game.frames(15);
    assert.equal(armoryStrips(game).length, 5);
    game.setState({ mode: "loading" });
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    assert.equal(armoryStrips(game).length, 0);
    assert.equal(game.input.gameReads.buttons.dpadDown, false);
    assert.ok(game.input.gameReads.right.x > 0.7);
  },

  "Armory yields to an exclusive controller claim and resumes when it ends": async (game, assert) => {
    start(game).setSetting("hyrule_armory", false);
    game.claimHeldBy("input.pad", "other/controller");
    game.setHeld("Weapon_Sword_Master", 1);
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    assert.equal(game.input.gameReads.buttons.dpadDown, true);
    assert.equal(armoryStrips(game).length, 0);

    game.claimHeldBy("input.pad", null);
    game.input.setPad({ buttons: { dpadDown: false } });
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(28);
    assert.equal(game.input.gameReads.buttons.dpadDown, false);
    assert.equal(armoryStrips(game).length, 5);
    assert.equal(game.faults.length, 0);
  },

  "the Mod Settings switch enables carousel holds without another permission prompt": async (game, assert) => {
    game.setSetting("carousel_hold_controls", false).enterMap("test-field");
    await game.frames(2);
    assert.equal(game.setting("carousel_hold_controls"), false);

    game.setSetting("carousel_hold_controls", true);
    await game.frames(2);
    assert.equal(game.prompts.length, 0);
    game.input.setPad({ buttons: { dpadUp: true } });
    await game.frames(15);
    assert.match(game.ui.text(), /No headgear available/);
    game.setSetting("carousel_hold_controls", false);
    await game.frames(2);
    assert.doesNotMatch(game.ui.text(), /No headgear available/);
    assert.equal(game.input.gameReads.buttons.dpadUp, true);
  },
} satisfies Tests;
