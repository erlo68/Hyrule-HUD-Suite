import type { FakeGame, Tests, UiDraw } from "longshot/testing";

import { formatTime, isDaytime, minuteOfDay } from "../src/clock.ts";

const command = (game: FakeGame, op: UiDraw["op"]): UiDraw | undefined => game.ui.canvas().find((c) => c.op === op);
const shownTime = (game: FakeGame): string | undefined => command(game, "text")?.text as string | undefined;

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
    assert.equal(shownTime(game), "09:30");
    assert.deepEqual(game.ui.layout(game.ui.find({ kind: "Box" })), { x: 28, y: 996, width: 188, height: 56 });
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
    assert.equal(shownTime(game), "23:59");
    assert.deepEqual(game.ui.layout(game.ui.find({ kind: "Box" })), {
      x: 28,
      y: height - 28 - 56,
      width: 188,
      height: 56,
    });
    assert.notDeepEqual(game.ui.snapshot(), blank, "the clock is painted at ultrawide resolution");
  },

  "draws a sun by day and a moon by night": async (game, assert) => {
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 12 });
    await game.frames(1);
    assert.ok(
      game.ui.canvas().some((c) => c.op === "circle" && c.r === 8),
      "the sun",
    );
    assert.ok(!game.ui.canvas().some((c) => c.op === "path"), "no moon by day");
    game.setState({ timeOfDay: 21 });
    await game.frames(1);
    assert.ok(
      game.ui.canvas().some((c) => c.op === "path"),
      "the crescent moon",
    );
    assert.ok(!game.ui.canvas().some((c) => c.op === "circle" && c.r === 8), "no sun at night");
  },

  "the 12 Hour setting changes the same clock": async (game, assert) => {
    game.setSetting("rupee_counter", false).enterMap("test-field", { timeOfDay: 13.25 });
    await game.frames(1);
    assert.equal(shownTime(game), "13:15");
    game.setSetting("time_format", 0);
    await game.frames(1);
    assert.equal(shownTime(game), "1:15 PM");
  },

  "clock plate opacity fades continuously without changing the icon, time, or layout": async (game, assert) => {
    game
      .setSetting("rupee_counter", false)
      .setSetting("hyrule_armory", false)
      .enterMap("test-field", { timeOfDay: 21 });
    await game.frames(2);
    const box = game.ui.find({ kind: "Box" });
    const layout = game.ui.layout(box);
    const text = command(game, "text");
    const moon = command(game, "path");
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2b8b"));
    assert.deepEqual(command(game, "line")?.color, game.ui.color("#d8c17a4d"));

    game.setSetting("time_background_opacity", 50);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2b74"));
    assert.deepEqual(command(game, "line")?.color, game.ui.color("#d8c17a40"));
    assert.deepEqual(command(game, "text"), text);
    assert.deepEqual(command(game, "path"), moon);

    game.setSetting("time_background_opacity", 0);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#00000000"));
    assert.deepEqual(game.ui.layout(box), layout);
    assert.equal(shownTime(game), "21:00");
    assert.ok(command(game, "path"), "the moon stays visible");
    assert.equal(command(game, "line"), undefined, "the decorative divider disappears");

    game.setSetting("time_background_opacity", 100);
    await game.frames(2);
    assert.deepEqual(game.ui.look(box).background, game.ui.color("#111a2be8"));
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
    assert.equal(shownTime(game), "10:01");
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
