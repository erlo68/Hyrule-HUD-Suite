import * as items from "longshot/items";
import type { FakeGame, Tests, UiTreeNode } from "longshot/testing";
import { snapshotCarousel } from "../src/carousels.tsx";
import { setMaskShopStage } from "./mask-shop-fixture.ts";

function start(game: FakeGame, age: "child" | "adult" = "adult") {
  return game
    .grant("input.write", "items.read")
    .setSetting("carousel_hold_controls", true)
    .enterMap("test-field", { age });
}

function equipment(game: FakeGame, slot: string, value: string) {
  Reflect.apply(game.setFlag, game, [`PlayerStatus.${slot}`, value, { kind: "text" }]);
}

function armoryStrips(game: FakeGame): UiTreeNode[] {
  const nodes = game.ui.nodes("hud");
  const root = nodes.find(
    (node) =>
      node.parent === 0 && nodes.filter((child) => child.parent === node.id && child.kind === "Box").length === 5,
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

export default {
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

  "holding Up slides the mask cards above the D-pad and restores the triggers on release": async (game, assert) => {
    game.grant("input.write", "items.read").enterMap("test-field", { age: "child" });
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
    assert.ok(
      layout.x + leftOffset > 130 && layout.x + leftOffset + layout.width < 400,
      "clear of the stock mask at 21:9",
    );
    assert.ok(layout.y + topOffset > 100 && layout.y + topOffset + layout.height < 255, "above the D-pad");
    const cards = nodes.filter(
      (node) => node.root === root.id && nodes.some((child) => child.kind === "Icon" && child.parent === node.id),
    );
    const skull = cards.find((card) => game.ui.look(card).opacity > 0 && game.ui.look(card).opacity < 0.5);
    assert.ok(skull, "an unborrowed mask appears dimmed");
    const keaton = cards.find((card) => game.ui.look(card).translate[0] === 0);
    if (!keaton) throw new Error("Missing centred Keaton card");
    const clear = game.ui.color("#00000000");
    for (const card of cards) {
      assert.deepEqual(game.ui.look(card).background, clear, "the masks have transparent cards");
      const { width, height } = game.ui.layout(card);
      assert.equal(width, height, "the mask card is square");
    }

    game.input.setPad({ buttons: { zr: true } });
    await game.frames(3);
    assert.equal(game.input.gameReads.buttons.zr, false);
    assert.ok(game.ui.look(keaton).translate[0] < 0, "RT slides the current card left");
    await game.frames(12);
    assert.equal(game.ui.look(keaton).translate[0], -195, "RT skips two dimmed mask cards");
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

  "holding Down previews all five groups without native eligibility and assignment hooks": async (game, assert) => {
    game.removeFeature("items.equipmentEligible");
    game.removeFeature("items.nativeItemEligible");
    game.removeFeature("items.nativeItemSelected");
    game.removeFeature("items.setEquipment");
    start(game).setSetting("hyrule_armory", false);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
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
    const swordCards = nodes
      .filter((node) => node.parent === swords.id)
      .sort((a, b) => game.ui.look(a).translate[0] - game.ui.look(b).translate[0]);
    const [kokiriSword, biggoron] = swordCards;
    if (!kokiriSword || !biggoron) throw new Error("Missing alternative swords");
    const restrictedSword = game.ui.look(kokiriSword).opacity;
    assert.ok(restrictedSword > 0 && restrictedSword < 0.5, "owned but wrong age");
    const swordEdge =
      game.ui.layout(kokiriSword).x + hudX + game.ui.look(swords).translate[0] + game.ui.look(kokiriSword).translate[0];
    assert.ok(swordEdge >= 0, "the rear sword fits");
    const actors = snapshotCarousel("armory", false).flatMap((group) => group.items.map((item) => item.actor));
    for (const actor of ["Armor_Adult_Goron", "Item_Arrow_Ice", "Item_FaroreWind", "Weapon_Shield_Deku"]) {
      assert.ok(!actors.includes(actor), `${actor} has not been unlocked`);
    }
    const zora = cardAt(game, armor, 0, -10);
    const mirror = cardAt(game, shields, 10);
    const fire = cardAt(game, arrows, 0, 10);
    const light = cardAt(game, arrows, 0, 20);
    const normal = cardAt(game, arrows);
    assert.ok(!game.ui.nodes("hud").some((node) => node.parent === magic.id), "an unassigned spell stays hidden");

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
    await game.frames(2);
    const [, hiddenShield, hiddenSword] = armoryStrips(game);
    for (const slot of [hiddenSword, hiddenShield]) {
      if (slot) assert.ok(!game.ui.nodes("hud").some((node) => node.parent === slot.id));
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
    assert.ok(expanded && game.ui.look(expanded).scale === 1);

    game.setState({ age: "child" });
    await game.frames(16);
    assert.throws(() => game.ui.image(`item:${adultSword}`));
    assert.throws(() => game.ui.image(`item:${adultShield}`));
    assert.throws(() => game.ui.image(`item:${adultTunic}`));
    assert.throws(() => game.ui.image(`item:${fireArrow}`));
    assert.equal(game.ui.image(`item:${slingshot}`).src, `item:${slingshot}`);
    assert.throws(() => game.ui.image(`item:${din}`));
    assert.equal(game.ui.image(`item:${defaultTunic}`).src, `item:${defaultTunic}`);
    const [idle, emptyShield, emptySword] = armoryStrips(game);
    assert.ok(idle && game.ui.look(idle).scale === 0.5, "old hold closed on an age change in the same map");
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
    assert.equal(x - idleX, 2, "the idle centre accounts for the stock D-pad offset");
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
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(items.nativeItemSelected("Item_Arrow_Fire"), true, "the keyboard works with the shared D-pad tap");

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
    assert.doesNotMatch(game.ui.text(), /No masks available/);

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
    assert.match(game.ui.text(), /No masks available/);
    game.setSetting("carousel_hold_controls", false);
    await game.frames(2);
    assert.doesNotMatch(game.ui.text(), /No masks available/);
    assert.equal(game.input.gameReads.buttons.dpadUp, true);
  },
} satisfies Tests;
