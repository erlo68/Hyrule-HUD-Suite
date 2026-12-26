import type { FakeGame, Tests } from "longshot/testing";
import { plate } from "./hud-plate.ts";

const SETTING = "giant_wallet_9999";
const LIMIT = "PouchContentMaxNum.Rupee";
const BALANCE = "PlayerStatus.CurrentRupee";
const STOCK = "PouchData.Item_Wallet_Large.StockNum";
const MARKER = "giant_wallet_extended";

async function field(game: FakeGame) {
  game.grant("state.write", "storage").enterMap("test-field").setPlayer({ rupees: 123, maxRupees: 1000 });
  await game.frames(2);
  game.loadSlot(0);
  await game.frames(2);
}

async function switchOffWhilePaused(game: FakeGame) {
  await field(game);
  game.setFlag(STOCK, 1, { kind: "int" }).setPlayer({ rupees: 500 }).setSetting(SETTING, true);
  await game.frames(4);
  game.setState({ mode: "paused" }).setSetting(SETTING, false);
  await game.frames(2);
}

export default {
  "only an acquired Giant's Wallet is extended, independently of the visible counter": async (game, assert) => {
    await field(game);
    assert.equal(game.setting(SETTING), false);
    // setPlayer supplies the game's own capacity flag. Do not set it by name in this test.
    assert.equal(game.flag(LIMIT), 1000);
    game.setSetting("rupee_counter", false).setSetting(SETTING, true);
    await game.frames(3);
    assert.equal(game.writes.length, 0, "a capacity alone is not proof of ownership");
    game.setFlag(STOCK, 1, { kind: "int" });
    for (const maxRupees of [200, 500, 1500]) {
      game.setPlayer({ maxRupees });
      await game.frames(3);
      assert.equal(game.flag(LIMIT), maxRupees);
    }
    game.setPlayer({ maxRupees: 1000 });
    await game.frames(8);
    assert.equal(game.flag(LIMIT), 9999);
    assert.equal(game.flag(BALANCE), 123);
    game.setSetting("rupee_counter", true);
    await game.frames(2);
    assert.equal(plate(game, "wallet").label, "123 / 9999");
    game.setSetting(SETTING, false);
    await game.frames(4);
    assert.equal(plate(game, "wallet").label, "123 / 1000");
    assert.deepEqual(
      game.writes.map(({ flag, value }) => [flag, value]),
      [
        [LIMIT, 9999],
        [LIMIT, 1000],
      ],
    );
    assert.equal(game.faults.length, 0);
  },

  "the wallet toggle cannot discard a balance over 1000": async (game, assert) => {
    await field(game);
    game.setFlag("IsGet.Item_Wallet_Large", 1, { kind: "bool" }).setSetting(SETTING, true);
    await game.frames(4);
    game.setPlayer({ rupees: 996 }).takeItem("Obj_Rupee_Blue");
    await game.frames(3);
    assert.throws(() => game.setSetting(SETTING, false));
    assert.equal(game.flag(LIMIT), 9999);
    assert.equal(game.flag(BALANCE), 1001);
    game.setPlayer({ rupees: 9997 }).takeItem("Obj_Rupee_Red");
    await game.frames(3);
    assert.equal(game.flag(BALANCE), 9999);
    assert.equal(plate(game, "wallet").label, "9999 / 9999");
    game.setPlayer({ rupees: 1000 });
    await game.frames(2);
    game.setSetting(SETTING, false);
    await game.frames(4);
    assert.equal(game.flag(LIMIT), 1000);
    assert.equal(game.flag(BALANCE), 1000);
    game.takeItem("Obj_Rupee_Green");
    await game.frames(3);
    assert.equal(game.flag(BALANCE), 1000);
    assert.equal(game.faults.length, 0);
  },

  "wallet changes wait for play and stay with the selected save": async (game, assert) => {
    await field(game);
    game.setFlag(STOCK, 1, { kind: "int" }).setState({ mode: "paused" }).setSetting(SETTING, true);
    await game.frames(4);
    assert.equal(game.writes.length, 0);
    game.setState({ mode: "play" });
    await game.frames(4);
    assert.equal(game.flag(LIMIT), 9999);
    game.saveGame(0);
    await game.frames(2);
    game.loadSlot(1).setPlayer({ rupees: 56, maxRupees: 1000 });
    await game.frames(4);
    assert.equal(game.setting(SETTING), false);
    assert.equal(game.flag(LIMIT), 1000);
    game.loadSlot(0).setPlayer({ rupees: 123, maxRupees: 1000 });
    await game.frames(4);
    assert.equal(game.setting(SETTING), true);
    assert.equal(game.flag(LIMIT), 9999);
    assert.equal(game.faults.length, 0);
  },

  "turning off a paused wallet survives a map load before play resumes": async (game, assert) => {
    await switchOffWhilePaused(game);
    game.setState({ mode: "loading" });
    await game.frames(3);
    assert.equal(game.flag(LIMIT), 9999);
    game.enterMap("test-village");
    await game.frames(1);
    assert.equal(game.storedFlags()[MARKER], 1, "queuing the write does not confirm the new capacity");
    await game.frames(3);
    assert.equal(game.flag(LIMIT), 1000);
    assert.equal(game.flag(BALANCE), 500);
    assert.equal(game.storedFlags()[MARKER], 0);
    assert.equal(game.faults.length, 0);
  },

  "a reset follows its save across a restart when both toggles are off": async (game, assert) => {
    await switchOffWhilePaused(game);
    assert.equal(game.setting(SETTING), false);
    assert.equal(game.flag(LIMIT), 9999);
    game.saveGame(0);
    await game.frames(2);
    assert.equal(game.storedFlags(0)[MARKER], 1);
    game.fresh();
    await game.frames(2);
    game.loadSlot(1).enterMap("test-field");
    game.setFlag(STOCK, 1, { kind: "int" }).setPlayer({ rupees: 89, maxRupees: 9999 });
    await game.frames(4);
    assert.equal(game.setting(SETTING), false);
    assert.equal(game.flag(LIMIT), 9999, "a different save with the same capacity is left alone");
    assert.equal(game.flag(BALANCE), 89);
    assert.deepEqual(game.storedFlags(), {});
    game.loadSlot(0).setPlayer({ rupees: 500, maxRupees: 9999 });
    await game.frames(4);
    assert.equal(game.setting(SETTING), false);
    assert.equal(game.flag(LIMIT), 1000);
    assert.equal(game.flag(BALANCE), 500);
    game.saveGame(0);
    await game.frames(2);
    assert.equal(game.storedFlags(0)[MARKER], 0);
    assert.equal(game.faults.length, 0);
  },

  "a pending reset cannot discard a pickup or a later decision to keep the upgrade": async (game, assert) => {
    await switchOffWhilePaused(game);
    game.setPlayer({ rupees: 1001 }).setState({ mode: "play" });
    await game.frames(4);
    assert.equal(game.setting(SETTING), true);
    assert.equal(game.flag(LIMIT), 9999);
    assert.equal(game.flag(BALANCE), 1001);
    game.setPlayer({ rupees: 800 });
    await game.frames(2);
    game.setState({ mode: "paused" }).setSetting(SETTING, false);
    await game.frames(2);
    game.setSetting(SETTING, true).setState({ mode: "play" });
    await game.frames(4);
    assert.equal(game.flag(LIMIT), 9999);
    assert.equal(game.flag(BALANCE), 800);
    assert.equal(game.writes.filter(({ flag }) => flag === LIMIT).length, 1);
    assert.equal(game.faults.length, 0);
  },

  "a reset cannot spill into a slot whose wallet data is newer than the running mod": async (game, assert) => {
    game.seedStorage("save", { "": { [MARKER]: 1 } }, { slot: 2, modVersion: "9.0.0" });
    await switchOffWhilePaused(game);
    game.saveGame(0);
    await game.frames(2);
    game.loadSlot(2).setState({ mode: "play" });
    await game.frames(4);
    assert.equal(game.flag(LIMIT), 9999);
    assert.deepEqual(game.storedFlags(2), { [MARKER]: 1 });
    game.loadSlot(0);
    await game.frames(4);
    assert.equal(game.flag(LIMIT), 1000);
    assert.equal(game.flag(BALANCE), 500);
    assert.equal(game.faults.length, 0);
  },
} satisfies Tests;
