import type { Assert, FakeGame, Tests } from "longshot/testing";
import { hudInset } from "../src/hud-layout.ts";
import { checkOpacity, plate } from "./hud-plate.ts";

function fieldPlates(game: FakeGame, assert: Assert, time: "09:30" | "21:00") {
  const clock = plate(game, "clock");
  const wallet = plate(game, "wallet");
  assert.equal(clock.label, time);
  assert.equal(clock.icon.src, time === "09:30" ? "images/sun.png" : "images/moon.png");
  assert.equal(wallet.label, "83 / 200");
  assert.equal(wallet.icon.src, "images/rupee-green.png");
  return { clock: clock.bounds, wallet: wallet.bounds };
}

// Inspect both primitives independently so a missing icon cannot hide leftover text.
function expectNoPlates(game: FakeGame, assert: Assert, where: string) {
  const hud = game.ui.nodes("hud");
  assert.deepEqual(
    hud.filter((node) => node.kind === "Text").map((node) => node.text),
    [],
    where,
  );
  assert.equal(hud.filter((node) => node.kind === "Canvas").length, 0, where);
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
  "Armory and both status panels use the native HUD underlay when supported": async (game, assert) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(3);
    const below = () => game.ui.tree().filter((root) => "underGameHud" in root && root.underGameHud === true);
    const expected = game.hasFeature("ui.hud.underGameHud") ? 1 : 0;
    fieldPlates(game, assert, "09:30");
    assert.equal(below().length, 3 * expected);
    game.setSetting("hud_of_time", false);
    await game.frames(3);
    assert.equal(below().length, 2 * expected);
    game.setSetting("rupee_counter", false);
    await game.frames(3);
    assert.equal(below().length, expected);
    game.setSetting("hyrule_armory", false);
    await game.frames(2);
    assert.equal(below().length, 0);
    assert.equal(game.faults.length, 0);
  },

  "wallet tiers use the same gems in both styles and update with the balance": async (game, assert) => {
    game.setSetting("hud_of_time", false).enterMap("test-field");
    for (const style of [0, 1] as const) {
      game.setSetting("rupee_style", style).setSetting("rupee_format", 1).setSetting("wallet_colors", true);
      for (const [rupees, maxRupees, gem] of [
        [1001, 9999, "red"],
        [945, 1000, "red"],
        [456, 500, "blue"],
        [83, 200, "green"],
      ] as const) {
        game.setPlayer({ rupees, maxRupees });
        await game.frames(2);
        const wallet = plate(game, "wallet");
        assert.equal(wallet.label, `${rupees} / ${maxRupees}`);
        assert.equal(wallet.icon.src, `images/rupee-${gem}.png`);
        assert.ok(Math.abs(Number(wallet.icon.w) / Number(wallet.icon.h) - 22 / 39) < 0.001);
      }
      game.setSetting("rupee_format", 0).setSetting("wallet_colors", false).setPlayer({ rupees: 456, maxRupees: 500 });
      await game.frames(2);
      const wallet = plate(game, "wallet");
      assert.equal(wallet.label, "456");
      assert.equal(wallet.icon.src, "images/rupee-green.png");
    }
  },

  "wallet plate opacity fades without changing the icon, count, or layout": async (game, assert) => {
    game
      .setSetting("hud_of_time", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field")
      .setPlayer({ rupees: 28, maxRupees: 200 });
    await checkOpacity(game, assert, "wallet", "28 / 200", "images/rupee-green.png");
  },

  "a full wallet fits its capacity and turns gold until Link spends a rupee": async (game, assert) => {
    game.setSetting("hud_of_time", false).enterMap("test-field");
    for (const style of [0, 1] as const) {
      for (const size of [0, 1, 2] as const) {
        game.setSetting("rupee_style", style).setSetting("rupee_size", size);
        for (const maxRupees of [200, 500, 1000, 9999]) {
          game.setSetting("rupee_format", 1).setPlayer({ rupees: maxRupees, maxRupees });
          await game.frames(2);
          const full = plate(game, "wallet");
          assert.equal(full.label, `${maxRupees} / ${maxRupees}`);
          for (const value of [String(maxRupees), `/ ${maxRupees}`]) {
            const layers = full.text.filter((part) => part.value === value);
            assert.deepEqual(layers[0]?.color, game.ui.color("#ed9405"));
            assert.deepEqual(layers.at(-1)?.color, game.ui.color("#fff1a0"));
            for (const { bounds } of layers) {
              assert.ok(bounds.width > 0 && bounds.x + bounds.width < full.bounds.x + full.bounds.width, value);
            }
          }
          assert.equal(
            full.commands.some((cmd) => cmd.op === "path"),
            style === 0,
            "only Fancy adds a glint",
          );

          game.setSetting("rupee_format", 0);
          await game.frames(2);
          const current = plate(game, "wallet");
          assert.equal(current.label, String(maxRupees));
          assert.deepEqual(current.text.at(-1)?.color, game.ui.color("#fff1a0"));

          game.setPlayer({ rupees: maxRupees - 1, maxRupees });
          await game.frames(2);
          const spent = plate(game, "wallet");
          assert.equal(spent.label, String(maxRupees - 1));
          assert.deepEqual(
            spent.text.map((part) => part.color),
            [game.ui.color(style === 0 ? "#fff5d8" : "#fffdf4")],
          );
          assert.ok(!spent.commands.some((cmd) => cmd.op === "path"));
        }
      }
    }
    assert.equal(game.faults.length, 0);
  },

  "clock and wallet styles are independent and every Low-key size pair aligns the icons": async (game, assert) => {
    game
      .setSetting("hyrule_armory", false)
      .enterMap("test-field", { timeOfDay: 21 })
      .setPlayer({ rupees: 83, maxRupees: 200 });
    game.setSetting("rupee_style", 1);
    await game.frames(2);
    assert.equal(plate(game, "clock").images[0]?.src, "images/clock.png");
    assert.equal(plate(game, "wallet").images[0]?.src, "images/low-key.png");
    game.setSetting("clock_style", 1).setSetting("rupee_style", 0);
    await game.frames(2);
    assert.equal(plate(game, "clock").images[0]?.src, "images/low-key.png");
    assert.equal(plate(game, "wallet").images[0]?.src, "images/wallet.png");

    game.setSetting("rupee_style", 1);
    const heights = [28.8, 36, 45] as const;
    for (const clockSize of [0, 1, 2] as const) {
      for (const walletSize of [0, 1, 2] as const) {
        game.setSetting("clock_size", clockSize).setSetting("rupee_size", walletSize);
        await game.frames(2);
        const clock = plate(game, "clock");
        const wallet = plate(game, "wallet");
        assert.equal(clock.label, "21:00");
        assert.equal(wallet.label, "83 / 200");
        assert.equal(clock.images[0]?.src, "images/low-key.png");
        assert.equal(wallet.images[0]?.src, "images/low-key.png");
        assert.ok(Math.abs(clock.bounds.height - heights[clockSize]) <= 1);
        assert.ok(Math.abs(wallet.bounds.height - heights[walletSize]) <= 1);
        assert.ok(clock.bounds.y + clock.bounds.height < wallet.bounds.y);
        assert.ok(Math.abs(clock.centerX - wallet.centerX) < 0.6, `icon alignment ${clockSize}/${walletSize}`);
      }
    }
    assert.equal(game.faults.length, 0);
  },

  "the clock, wallet and Armory displays switch independently in play": async (game, assert) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    fieldPlates(game, assert, "09:30");
    assert.equal(game.ui.image("item:Weapon_Sword_Master").src, "item:Weapon_Sword_Master");
    assert.equal(game.ui.image("item:Weapon_Shield_Mirror").src, "item:Weapon_Shield_Mirror");

    game.setSetting("hyrule_armory", false).setSetting("hud_of_time", false);
    await game.frames(2);
    assert.equal(plate(game, "wallet").label, "83 / 200");
    assert.equal(game.ui.nodes("hud").filter((node) => node.kind === "Canvas").length, 1);
    assert.ok(!game.ui.nodes("hud").some((node) => node.text === "09:30"));
    assert.throws(() => game.ui.image("item:Weapon_Sword_Master"));

    game.setSetting("rupee_counter", false).setSetting("hud_of_time", true);
    await game.frames(2);
    assert.equal(plate(game, "clock").label, "09:30");
    assert.equal(game.ui.nodes("hud").filter((node) => node.kind === "Canvas").length, 1);
    assert.ok(!game.ui.nodes("hud").some((node) => node.text === "83" || node.text === "/ 200"));
  },

  "two Large Fancy panels stay stacked at the default bottom-left anchor": async (game, assert) => {
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    game.setSetting("clock_size", 2).setSetting("rupee_size", 2);
    game.enterMap("KakarikoVillage_Child", { timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    const { clock, wallet } = fieldPlates(game, assert, "09:30");
    assert.equal(clock.height, 70);
    assert.equal(wallet.height, 70);
    assert.equal(clock.x, 28);
    assert.equal(wallet.x, 28);
    assert.ok(clock.y + clock.height < wallet.y);
    assert.equal(wallet.y + wallet.height, 1080 - 28);
  },

  "pause clears the capture then stages the complete idle HUD below the menu before play returns": async (
    game,
    assert,
  ) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    const hasGear = () => game.ui.nodes("hud").some((node) => node.kind === "Icon");
    assert.ok(hasGear());

    // The pause manager changes first. Link's last update can still count as play for 250 ms.
    game.setGamePaused(true);
    await game.frames(1);
    expectNoPlates(game, assert, "first pause frame");
    assert.equal(hasGear(), false);
    game.setSetting("rupee_counter", false).setSetting("rupee_counter", true);
    await game.frames(12);
    const staged = () => {
      if (game.hasFeature("ui.hud.underGameHud")) {
        assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
        assert.ok(hasGear());
        const roots = game.ui.tree().filter((root) => root.surface === "hud");
        assert.equal(roots.length, 3);
        assert.ok(roots.every((root) => root.underGameHud === true));
      } else {
        expectNoPlates(game, assert, "legacy overlay");
        assert.equal(hasGear(), false);
      }
    };
    staged();

    game.setState({ mode: "paused", timeOfDay: null }).setPlayer(null);
    await game.frames(12);
    staged();
    game.setGamePaused(false);
    await game.frames(1);
    staged();
    game.setState({ mode: "play", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
    assert.ok(hasGear());
    assert.equal(game.faults.length, 0);
  },

  "pause with an immediate player snapshot loss keeps the last field view and resumes live reads": async (
    game,
    assert,
  ) => {
    if (!game.hasFeature("ui.hud.underGameHud")) return;
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    game.setGamePaused(true).setState({ mode: "paused", timeOfDay: null }).setPlayer(null);
    await game.frames(6);
    assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
    assert.ok(game.ui.nodes("hud").some((node) => node.kind === "Icon"));
    game.setGamePaused(false).setState({ mode: "play", timeOfDay: 21 }).setPlayer({ rupees: 97, maxRupees: 500 });
    await game.frames(2);
    assert.equal(plate(game, "clock").label, "21:00");
    assert.equal(plate(game, "wallet").label, "97 / 500");
    assert.equal(game.faults.length, 0);
  },

  "no paused HUD leaks onto a different map or returns during a load": async (game, assert) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    game.setGamePaused(true);
    await game.frames(5);
    game.setState({ mode: "paused", map: "EnemyMuseum" });
    await game.frames(2);
    assert.equal(game.ui.nodes("hud").length, 0);
    game.setState({ mode: "loading", loading: true, map: "test-field" });
    await game.frames(2);
    assert.equal(game.ui.nodes("hud").length, 0);
    game.setState({ mode: "paused", loading: false });
    await game.frames(2);
    assert.equal(game.ui.nodes("hud").length, 0);
    assert.equal(game.faults.length, 0);
  },

  "a runtime without the HUD underlay never paints over the pause menu": async (game, assert) => {
    game.removeFeature("ui.hud.underGameHud");
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    assert.ok(game.ui.tree().every((root) => root.underGameHud !== true));
    game.setGamePaused(true);
    await game.frames(1);
    assert.equal(game.ui.nodes("hud").length, 0);
    game.setState({ mode: "paused" });
    await game.frames(10);
    assert.equal(game.ui.nodes("hud").length, 0);
    game.setGamePaused(false).setState({ mode: "play" });
    await game.frames(2);
    assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
    assert.equal(game.faults.length, 0);
  },

  "the underlay clears before a menu capture and recovers if the game ignores the press": async (game, assert) => {
    game.grant("input.read").enterMap("test-field", { age: "adult", timeOfDay: 9.5 });
    game.setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    for (const button of ["plus", "minus"] as const) {
      game.input.setPad({ buttons: { [button]: true } });
      await game.frames(1);
      if (game.hasFeature("ui.hud.underGameHud")) expectNoPlates(game, assert, "before the pause manager changes");
      assert.equal(game.input.gameReads.buttons[button], true, "the native menu still gets the press");
      assert.equal(
        game.ui.nodes("hud").some((node) => node.kind === "Icon"),
        !game.hasFeature("ui.hud.underGameHud"),
      );
      await game.frames(2);
      assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
      assert.ok(game.ui.nodes("hud").some((node) => node.kind === "Icon"));
      game.input.setPad({ buttons: { [button]: false } });
      await game.frames(1);
    }
    assert.equal(game.faults.length, 0);
  },

  "a brief pause can end before the mode changes without duplicating HUD elements": async (game, assert) => {
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    const initialRoots = game.ui.tree().length;
    for (let i = 0; i < 3; i++) {
      game.setGamePaused(true);
      await game.frames(1);
      expectNoPlates(game, assert, "quick pause");
      game.setGamePaused(false);
      await game.frames(1);
      assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
      assert.equal(game.ui.tree().length, initialRoots);
    }
    assert.equal(game.faults.length, 0);
  },

  "older builds can still hide and restore the HUD using the game mode alone": async (game, assert) => {
    game.removeFeature("game.paused");
    game.enterMap("test-field", { age: "adult", timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    loadEquipment(game);
    await game.frames(2);
    const positions = fieldPlates(game, assert, "09:30");
    game.setState({ mode: "paused" });
    await game.frames(2);
    expectNoPlates(game, assert, "mode-only pause");
    assert.ok(!game.ui.nodes("hud").some((node) => node.kind === "Icon"));
    game.setState({ mode: "play" });
    await game.frames(2);
    assert.deepEqual(fieldPlates(game, assert, "09:30"), positions);
    assert.equal(game.faults.length, 0);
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

    for (const style of [0, 1] as const) {
      game.setSetting("clock_style", style).setSetting("rupee_style", style);
      await game.frames(2);
      const { clock, wallet } = fieldPlates(game, assert, "21:00");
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
      expectNoPlates(game, assert, "pause menu");
      game
        .setGamePaused(false)
        .enterMap("test-field", { age: "adult", timeOfDay: 21 })
        .setPlayer({ rupees: 83, maxRupees: 200 });
      await game.frames(2);
      assert.deepEqual(fieldPlates(game, assert, "21:00"), { clock, wallet });

      game.setSetting("rupee_counter", false);
      await game.frames(2);
      assert.equal(plate(game, "clock").label, "21:00");
      assert.deepEqual(
        plate(game, "clock").bounds,
        { ...clock, y: wallet.y },
        "the clock can stand alone at the bottom",
      );
      game.setSetting("rupee_counter", true);
      await game.frames(2);
      assert.deepEqual(fieldPlates(game, assert, "21:00"), { clock, wallet });
    }
  },

  "older builds keep the clock and wallet available without equipment flag reads": async (game, assert) => {
    game.removeFeature("game.flags.text");
    game.setSetting("hyrule_armory", true);
    game.enterMap("test-field", { timeOfDay: 9.5 }).setPlayer({ rupees: 83, maxRupees: 200 });
    await game.frames(2);
    fieldPlates(game, assert, "09:30");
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
    for (const style of [0, 1] as const) {
      game.setSetting("clock_style", style).setSetting("rupee_style", style);
      visit("HyruleField_Adult");
      await game.frames(2);
      fieldPlates(game, assert, "09:30");
      assert.equal(game.ui.image("item:Weapon_Sword_Master").src, "item:Weapon_Sword_Master");
      game.input.setPad({ buttons: { dpadDown: true } });
      await game.frames(20);
      assert.equal(game.input.gameReads.buttons.dpadDown, false);
      for (const map of ["EnemyMuseum", "BossRushIntervalRoom", "GohmaStage"]) {
        visit(map);
        await game.frames(3);
        game.input.setPad({ buttons: { dpadDown: false, dpadUp: true, zr: true } });
        await game.frames(20);
        expectNoPlates(game, assert, map);
        assert.equal(game.ui.nodes("hud").filter((node) => node.kind === "Icon").length, 0, map);
        assert.equal(game.input.gameReads.buttons.dpadUp, true);
        assert.equal(game.input.gameReads.buttons.zr, true);
        game.input.setPad({ buttons: { dpadUp: false, zr: false } });
        await game.frames(2);
      }
      visit("InsideTheDekuTree");
      await game.frames(3);
      fieldPlates(game, assert, "09:30");
      assert.equal(game.ui.image("item:Weapon_Sword_Master").src, "item:Weapon_Sword_Master");
    }
    assert.equal(game.faults.length, 0);
  },

  "clock and wallet follow live HUD layout changes at 21:9 with Extended menus": async (game, assert) => {
    const widescreen = game.systemMod("widescreen");
    widescreen.setSetting("ultrawide_menus", 3).setSetting("hud_layout", 0);
    game.ui.host(game.manifest.id, "settings", { width: 2520, height: 1080 });
    game.enterMap("test-field", { timeOfDay: 21 }).setPlayer({ rupees: 83, maxRupees: 200 });
    for (const style of [0, 1] as const) {
      game.setSetting("clock_style", style).setSetting("rupee_style", style);
      await game.frames(2);
      const { clock, wallet } = fieldPlates(game, assert, "21:00");
      for (const bounds of [clock, wallet]) {
        assert.equal(bounds.x, 28);
        assert.equal(bounds.width, 192);
        assert.equal(bounds.height, style === 0 ? 56 : 36);
      }

      widescreen.setSetting("hud_layout", 1);
      await game.frames(3);
      assert.deepEqual(fieldPlates(game, assert, "21:00"), {
        clock: { ...clock, x: clock.x + 300 },
        wallet: { ...wallet, x: wallet.x + 300 },
      });

      widescreen.setSetting("hud_layout", 0);
      await game.frames(3);
      assert.deepEqual(fieldPlates(game, assert, "21:00"), { clock, wallet });
    }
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

  "all nine permissions are required at enable time": (game, assert) => {
    assert.deepEqual([...(game.manifest.permissions ?? [])].sort(), [
      "input.read",
      "input.write",
      "items.read",
      "settings.read",
      "state.read",
      "state.write",
      "storage",
      "ui.hud",
      "ui.window",
    ]);
    assert.equal(game.manifest.optionalPermissions, undefined);
  },
} satisfies Tests;
