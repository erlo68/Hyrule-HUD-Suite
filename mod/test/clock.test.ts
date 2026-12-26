import type { Tests } from "longshot/testing";

import { formatTime, isDaytime, minuteOfDay } from "../src/clock.ts";
import { checkOpacity, plate } from "./hud-plate.ts";

export default {
  "formats every edge of the 12-hour and 24-hour clocks": (_game, assert) => {
    assert.equal(formatTime(0, 0), "12:00 AM");
    assert.equal(formatTime(5, 0), "12:05 AM");
    assert.equal(formatTime(12 * 60, 0), "12:00 PM");
    assert.equal(formatTime(23 * 60 + 59, 0), "11:59 PM");
    assert.equal(formatTime(0, 1), "00:00");
    assert.equal(formatTime(23 * 60 + 59, 1), "23:59");
  },

  "converts the game's hours to minutes and recognises day and night": (_game, assert) => {
    assert.equal(minuteOfDay(null), null);
    assert.equal(minuteOfDay(12.5), 12 * 60 + 30);
    assert.equal(minuteOfDay(24), 0);
    assert.ok(!isDaytime(5 * 60 + 59));
    assert.ok(isDaytime(6 * 60));
    assert.ok(isDaytime(17 * 60 + 59));
    assert.ok(!isDaytime(18 * 60));
  },

  "shows nothing on the title screen, then the game's time on its HUD plate": async (game, assert) => {
    await game.frames(2);
    assert.equal(game.ui.nodes("hud").length, 0);
    game
      .setSetting("rupee_counter", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field", { timeOfDay: 9.5 });
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "09:30");
    assert.deepEqual(plate(game, "clock").bounds, { x: 28, y: 996, width: 192, height: 56 });
  },

  "draws the clock at the same size and edge margin at 21:9": async (game, assert) => {
    const width = 2520;
    const height = 1080;
    game.ui.host(game.manifest.id, "settings", { width, height });
    await game.frames(2);
    const blank = game.ui.snapshot();
    const png = new DataView(blank.buffer, blank.byteOffset, blank.byteLength);
    assert.equal(png.getUint32(16), width, "rendered PNG width");
    assert.equal(png.getUint32(20), height, "rendered PNG height");

    game
      .setSetting("rupee_counter", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field", { timeOfDay: 23 + 59 / 60 });
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "23:59");
    assert.deepEqual(plate(game, "clock").bounds, {
      x: 28,
      y: height - 28 - 56,
      width: 192,
      height: 56,
    });
    assert.notDeepEqual(game.ui.snapshot(), blank, "the clock is painted at ultrawide resolution");
  },

  "draws a sun by day and a moon by night": async (game, assert) => {
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 12 });
    await game.frames(1);
    assert.equal(plate(game, "clock").icon.src, "images/sun.png");
    game.setState({ timeOfDay: 21 });
    await game.frames(1);
    assert.equal(plate(game, "clock").icon.src, "images/moon.png");
  },

  "the 12 Hour setting changes the same clock": async (game, assert) => {
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 13.25 });
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "13:15");
    game.setSetting("time_format", 0);
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "1:15 PM");
    game.setState({ timeOfDay: 0 });
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "12:00 AM");
  },

  "clock plate opacity fades continuously without changing the icon, time, or layout": async (game, assert) => {
    game
      .setSetting("rupee_counter", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field", { timeOfDay: 21 });
    await checkOpacity(game, assert, "clock", "21:00", "images/moon.png");
  },

  "sends nothing until the displayed minute changes": async (game, assert) => {
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 10 });
    await game.frames(2);
    const commits = game.ui.commits;
    await game.frames(30);
    assert.equal(game.ui.commits, commits);
    game.setState({ timeOfDay: 10 + 59 / 3600 });
    await game.frames(1);
    assert.equal(game.ui.commits, commits, "the same displayed minute");
    game.setState({ timeOfDay: 10 + 60 / 3600 });
    await game.frames(1);
    assert.equal(plate(game, "clock").label, "10:01");
    assert.equal(game.ui.commits, commits + 1);
  },

  "hides with the game's own HUD": async (game, assert) => {
    await game.frames(2);
    const blank = game.ui.snapshot();
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 7 });
    await game.frames(1);
    assert.notDeepEqual(game.ui.snapshot(), blank, "the clock is drawn while the game HUD is visible");
    game.setGameHudShown(false);
    await game.frames(1);
    assert.deepEqual(game.ui.snapshot(), blank, "the HUD surface stops drawing the clock");
    game.setGameHudShown(true);
    await game.frames(1);
    assert.notDeepEqual(game.ui.snapshot(), blank, "the clock returns with the game HUD");
  },

  "without state.read the mod cannot start": async (game, assert) => {
    game.revoke("state.read");
    await assert.rejects(game.frames(1), /PermissionError/);
  },
} satisfies Tests;
