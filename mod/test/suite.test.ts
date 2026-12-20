import type { FakeGame, Tests } from "longshot/testing";
import { hudInset } from "../src/hud-layout.ts";

const canvases = (game: FakeGame) => game.ui.findAll({ kind: "Canvas" }).flatMap((node) => game.ui.canvas(node));

const canvasLabels = (game: FakeGame) =>
  canvases(game)
    .filter((command) => command.op === "text")
    .map((command) => command.text);

function plateLayout(game: FakeGame, label: string) {
  const canvas = game.ui
    .findAll({ kind: "Canvas" })
    .find((node) => game.ui.canvas(node).some((cmd) => cmd.op === "text" && cmd.text === label));
  if (!canvas) throw new Error(`Missing canvas for ${label}`);
  return game.ui.layout(canvas);
}

function loadEquipment(game: FakeGame) {
  // This nightly's test runner accepts text flags, but its generated setFlag type only declares numeric values.
  const textFlags = {
    "PlayerStatus.EquipWeapon": "Weapon_Sword_Master",
    "PlayerStatus.EquipShield": "Weapon_Shield_Mirror",
  };
  for (const [name, value] of Object.entries(textFlags)) {
    Reflect.apply(game.setFlag, game, [name, value, { kind: "text" }]);
  }
}

export default {
  "the wallet shows its balance and capacity with the game's wallet-tier icons": async (game, assert) => {
    game.setSetting("hud_of_time", false).enterMap("test-field").setPlayer({ rupees: 945, maxRupees: 1000 });
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), ["945 / 1000"]);
    assert.equal(game.ui.image("item:Obj_Rupee_Red").src, "item:Obj_Rupee_Red");
    game.setPlayer({ rupees: 456, maxRupees: 500 });
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), ["456 / 500"]);
    assert.equal(game.ui.image("item:Obj_Rupee_Blue").src, "item:Obj_Rupee_Blue");
    game.setSetting("rupee_format", 0).setSetting("wallet_colors", false);
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), ["456"]);
    assert.equal(game.ui.image("item:Obj_Rupee_Green").src, "item:Obj_Rupee_Green");
  },

  "wallet plate opacity fades without changing the icon, count, or layout": async (game, assert) => {
    game
      .setSetting("hud_of_time", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field")
      .setPlayer({ rupees: 28, maxRupees: 200 });
    await game.frames(2);
    const box = game.ui.find({ kind: "Box" });
    const icon = game.ui.find({ kind: "Icon" });
    const iconLayout = game.ui.layout(icon);
    const boxLayout = game.ui.layout(box);
    const iconOpacity = game.ui.look(icon).opacity;
    const count = canvases(game).find((command) => command.op === "text");
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2b8b"));
    assert.deepEqual(canvases(game).find((command) => command.op === "line")?.color, game.ui.color("#d8c17a4d"));

    game.setSetting("rupee_background_opacity", 50);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2b74"));
    assert.deepEqual(canvases(game).find((command) => command.op === "line")?.color, game.ui.color("#d8c17a40"));
    assert.deepEqual(
      canvases(game).find((command) => command.op === "text"),
      count,
    );
    assert.equal(game.ui.look(icon).opacity, iconOpacity);

    game.setSetting("rupee_background_opacity", 0);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#00000000"));
    assert.deepEqual(game.ui.layout(box), boxLayout);
    assert.deepEqual(game.ui.layout(icon), iconLayout);
    assert.deepEqual(canvasLabels(game), ["28 / 200"]);
    assert.ok(!canvases(game).some((command) => command.op === "line"));

    game.setSetting("rupee_background_opacity", 100);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2be8"));
  },

  "the clock, wallet and Armory displays switch independently in play": async (game, assert) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    assert.deepEqual(canvasLabels(game).sort(), ["09:30", "83 / 200"]);
    assert.equal(game.ui.image("item:Weapon_Sword_Master").src, "item:Weapon_Sword_Master");
    assert.equal(game.ui.image("item:Weapon_Shield_Mirror").src, "item:Weapon_Shield_Mirror");

    game.setSetting("hyrule_armory", false).setSetting("hud_of_time", false);
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), ["83 / 200"]);
    assert.throws(() => game.ui.image("item:Weapon_Sword_Master"));

    game.setSetting("rupee_counter", false).setSetting("hud_of_time", true);
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), ["09:30"]);
  },

  "the clock stays above the wallet after pausing or toggling the wallet at 21:9": async (game, assert) => {
    const width = 2520;
    const height = 1080;
    game.ui.host(game.manifest.id, "settings", { width, height });
    game.enterMap("test-field", { age: "adult", timeOfDay: 21 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    game.setSetting("hyrule_armory", true);
    await game.frames(2);
    const png = game.ui.snapshot();
    const header = new DataView(png.buffer, png.byteOffset, png.byteLength);
    assert.equal(header.getUint32(16), width);
    assert.equal(header.getUint32(20), height);

    const boxFor = (label: string) => plateLayout(game, label);
    const wallet = boxFor("83 / 200");
    const clock = boxFor("21:00");
    assert.equal(wallet.x, clock.x);
    assert.ok(clock.y + clock.height < wallet.y, "clock is fully above the wallet");
    const gear = game.ui
      .nodes("hud")
      .filter((node) => node.kind === "Icon")
      .map((node) => game.ui.layout(node))
      .filter(({ y }) => y < clock.y);
    assert.equal(gear.length, 3, "idle Armory shows the equipped sword, shield and tunic icons");
    assert.ok(
      gear.every(({ x, width: iconWidth }) => x >= 0 && x + iconWidth < 300),
      "Armory is on the left",
    );

    game.setGamePaused(true).setState({ mode: "paused" }).setPlayer(null);
    await game.frames(2);
    assert.deepEqual(canvasLabels(game), [], "both panels disappear in the pause menu");
    game
      .setGamePaused(false)
      .enterMap("test-field", { age: "adult", timeOfDay: 21 })
      .setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    assert.deepEqual(boxFor("83 / 200"), wallet);
    assert.deepEqual(boxFor("21:00"), clock);

    game.setSetting("rupee_counter", false);
    await game.frames(2);
    assert.deepEqual(boxFor("21:00"), { ...clock, y: wallet.y }, "the clock can stand alone at the bottom");
    game.setSetting("rupee_counter", true);
    await game.frames(2);
    assert.deepEqual(boxFor("83 / 200"), wallet);
    assert.deepEqual(boxFor("21:00"), clock);
  },

  "older builds keep the clock and wallet available without equipment flag reads": async (game, assert) => {
    game.removeFeature("game.flags.text");
    game.setSetting("hyrule_armory", true);
    game.enterMap("test-field", { timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    assert.deepEqual(canvasLabels(game).sort(), ["09:30", "83 / 200"]);
    assert.equal(game.faults.length, 0);
  },

  "the keyboard and pad shortcuts toggle only their display and ignore duplicates": async (game, assert) => {
    game.grant("input.read");
    game.setSetting("clock_shortcut", { key: "F8", pad: null });
    game.setSetting("wallet_shortcut", { key: null, pad: "L+R" });
    game.enterMap("test-field", { timeOfDay: 7 }).setPlayer({ rupees: 28, maxRupees: 200 });
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false);
    assert.equal(game.setting("rupee_counter"), true);

    game.input.setPad({ buttons: { l: true, r: true } });
    await game.frames(2);
    assert.equal(game.setting("rupee_counter"), false);
    assert.equal(game.input.gameReads.buttons.l, true, "the native controls keep the button");
    game.input.setPad({ buttons: { l: false, r: false } });

    game.setSetting("wallet_shortcut", { key: "F8", pad: null });
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false);
    assert.equal(game.setting("rupee_counter"), false);
  },
  "conflicts disable only the shared keyboard key or pad chord": async (game, assert) => {
    game.enterMap("test-field");
    game.setSetting("clock_shortcut", { key: "F8", pad: "Y" });
    game.setSetting("wallet_shortcut", { key: "F8", pad: "X" });
    await game.frames(2);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), true);
    assert.equal(game.setting("rupee_counter"), true);
    game.input.holdKey("F8");
    await game.frames(3);
    assert.equal(game.setting("hud_of_time"), true);
    assert.equal(game.setting("rupee_counter"), true);
    game.input.releaseKey("F8");
    await game.frames(2);
    game.input.setPad({ buttons: { y: true } });
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false);
    game.input.setPad({ buttons: { x: true, y: false } });
    await game.frames(2);
    assert.equal(game.setting("rupee_counter"), false);
    game.input.setPad({ buttons: { x: false } });

    game.setSetting("clock_shortcut", { key: "F8", pad: "Y" });
    game.setSetting("wallet_shortcut", { key: "F9", pad: "Y" });
    await game.frames(2);
    game.input.setPad({ buttons: { y: true } });
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false);
    assert.equal(game.setting("rupee_counter"), false);
    game.input.tapKey("F8");
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false, "a held chord and its key share a single native action");
    game.input.setPad({ buttons: { y: false } });
    await game.frames(2);
    game.input.tapKey("F8");
    game.input.tapKey("F9");
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), true, "the keyboard works after releasing the blocked chord");
    assert.equal(game.setting("rupee_counter"), true);
    assert.deepEqual(game.setting("clock_shortcut"), { key: "F8", pad: "Y" });
    assert.deepEqual(game.setting("wallet_shortcut"), { key: "F9", pad: "Y" });

    game.setSetting("wallet_shortcut", { key: "F9", pad: "X" });
    await game.frames(2);
    game.input.setPad({ buttons: { y: true } });
    await game.frames(2);
    assert.equal(game.setting("hud_of_time"), false, "removing the conflict restores the original binding");
    assert.equal(game.faults.length, 0);
  },

  "reordered chords conflict even when one shortcut has no keyboard alternative": async (game, assert) => {
    game.enterMap("test-field");
    game.setSetting("clock_shortcut", { key: "F7", pad: "L+R" });
    game.setSetting("wallet_shortcut", { key: null, pad: "r + l" });
    await game.frames(3);
    game.input.setPad({ buttons: { l: true, r: true } });
    await game.frames(3);
    assert.equal(game.setting("hud_of_time"), true);
    assert.equal(game.setting("rupee_counter"), true);
    game.input.setPad({ buttons: { l: false, r: false } });
    await game.frames(1);
    game.input.holdKey("F7");
    await game.frames(3);
    assert.equal(game.setting("hud_of_time"), false);
    assert.equal(game.setting("rupee_counter"), true);
    assert.equal(game.faults.length, 0);
  },

  "the Hall suppresses plates, gear and holds, then restores them in the field": async (game, assert) => {
    const visit = (map: string) => {
      game.enterMap(map, { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
      loadEquipment(game);
    };
    visit("HyruleField_Adult");
    await game.frames(2);
    game.input.setPad({ buttons: { dpadDown: true } });
    await game.frames(20);
    assert.equal(game.input.gameReads.buttons.dpadDown, false);
    for (const map of ["EnemyMuseum", "BossRushIntervalRoom", "GohmaStage"]) {
      visit(map);
      await game.frames(3);
      game.input.setPad({ buttons: { dpadDown: false, dpadUp: true, zr: true } });
      await game.frames(20);
      assert.deepEqual(canvasLabels(game), [], map);
      assert.equal(game.ui.nodes("hud").filter((node) => node.kind === "Icon").length, 0, map);
      assert.equal(game.input.gameReads.buttons.dpadUp, true);
      assert.equal(game.input.gameReads.buttons.zr, true);
      game.input.setPad({ buttons: { dpadUp: false, zr: false } });
      await game.frames(2);
    }
    visit("InsideTheDekuTree");
    await game.frames(3);
    assert.deepEqual(canvasLabels(game).sort(), ["09:30", "83 / 200"]);
    assert.equal(game.ui.image("item:Weapon_Sword_Master").src, "item:Weapon_Sword_Master");
    assert.equal(game.faults.length, 0);
  },

  "clock and wallet follow live HUD layout changes at 21:9 with Extended menus": async (game, assert) => {
    const widescreen = game.systemMod("widescreen");
    widescreen.setSetting("ultrawide_menus", 3).setSetting("hud_layout", 0);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    game.enterMap("test-field", { timeOfDay: 21 }).setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    const clock = plateLayout(game, "21:00");
    const wallet = plateLayout(game, "83 / 200");

    widescreen.setSetting("hud_layout", 1);
    await game.frames(3);
    assert.deepEqual(plateLayout(game, "21:00"), { ...clock, x: clock.x + 300 });
    assert.deepEqual(plateLayout(game, "83 / 200"), { ...wallet, x: wallet.x + 300 });

    widescreen.setSetting("hud_layout", 0);
    await game.frames(3);
    assert.deepEqual(plateLayout(game, "21:00"), clock);
    assert.deepEqual(plateLayout(game, "83 / 200"), wallet);
    assert.equal(game.faults.length, 0);
  },

  "Middle 16:9 insets only the excess width, in virtual HUD pixels": (_game, assert) => {
    const wide = { width: 2520, height: 1080, scale: 1 };
    assert.equal(hudInset(wide, false), 0);
    assert.equal(hudInset(wide, true), 300);
    assert.equal(hudInset({ width: 3440, height: 1440, scale: 4 / 3 }, true), 330);
    assert.equal(hudInset({ width: 1920, height: 1080, scale: 1 }, true), 0);
    assert.equal(hudInset({ width: 1280, height: 1024, scale: 2 / 3 }, true), 0);
    assert.equal(hudInset(null, true), 0);
  },

  "all eight permissions are required at enable time": (game, assert) => {
    assert.deepEqual([...(game.manifest.permissions ?? [])].sort(), [
      "input.read",
      "input.write",
      "items.read",
      "settings.read",
      "state.read",
      "state.write",
      "ui.hud",
      "ui.window",
    ]);
    assert.equal(game.manifest.optionalPermissions, undefined);
  },
} satisfies Tests;
