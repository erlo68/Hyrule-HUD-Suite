import type { Assert, FakeGame } from "longshot/testing";

type Kind = "clock" | "wallet";

// Each plate owns a canvas and a separate readout. Identify it by the symbol,
// which remains visible even when both plates share a background or have none.
export function plate(game: FakeGame, kind: Kind) {
  const symbol = kind === "clock" ? /^images\/(sun|moon)\.png$/ : /^images\/rupee-(green|blue|red)\.png$/;
  const hud = game.ui.nodes("hud");
  const matches = hud
    .filter((node) => node.kind === "Canvas")
    .flatMap((canvas) => {
      const commands = game.ui.canvas(canvas);
      const images = commands.filter((cmd) => cmd.op === "image");
      return images.filter((cmd) => symbol.test(String(cmd.src))).map((icon) => ({ canvas, commands, images, icon }));
    });
  if (matches.length !== 1) throw new Error(`Expected one ${kind} symbol, found ${matches.length}`);
  const { canvas, commands, images, icon } = matches[0]!;
  const panel = hud.find((node) => node.id === canvas.parent);
  if (!panel) throw new Error(`Missing ${kind} panel`);
  const bounds = game.ui.layout(canvas);
  const centerX = bounds.x + game.ui.look(panel).translate[0] + Number(icon.x) + Number(icon.w) / 2;

  // Ignore the translucent shadow. The gold highlights repeat the same text.
  const text = game.ui.findAll({ kind: "Text" }, { within: panel }).flatMap((node) => {
    const { color, opacity } = game.ui.look(node);
    return color[3] === 1 && opacity === 1 ? [{ value: node.text, color, bounds: game.ui.layout(node) }] : [];
  });
  const label = [...new Set(text.map((part) => part.value))].join(" ");
  return { bounds, centerX, icon, images, commands, text, label };
}

export async function checkOpacity(game: FakeGame, assert: Assert, kind: Kind, label: string, icon: string) {
  const style = kind === "clock" ? "clock_style" : "rupee_style";
  const slider = kind === "clock" ? "time_background_opacity" : "rupee_background_opacity";
  for (const lowKey of [0, 1] as const) {
    game.setSetting(style, lowKey);
    await game.frames(2);
    const original = plate(game, kind);
    assert.equal(original.label, label);
    assert.equal(original.icon.src, icon);
    assert.equal(original.icon.tint, null);
    assert.equal(game.setting(slider), 60);
    for (const [percent, overlay, underlay] of [
      [60, "99", "d6"],
      [50, "80", "bf"],
      [0, "00", "00"],
      [100, "ff", "ff"],
    ] as const) {
      game.setSetting(slider, percent);
      await game.frames(2);
      const current = plate(game, kind);
      assert.deepEqual(current.bounds, original.bounds);
      assert.deepEqual(current.icon, original.icon);
      assert.deepEqual(current.text, original.text);
      if (percent === 0) {
        assert.deepEqual(current.commands, [original.icon]);
      } else {
        assert.equal(current.images.length, 2);
        assert.equal(current.images[0]?.src, lowKey ? "images/low-key.png" : `images/${kind}.png`);
        const alpha = game.hasFeature("ui.hud.underGameHud") ? underlay : overlay;
        assert.deepEqual(current.images[0]?.tint, game.ui.color(`#ffffff${alpha}`));
      }
    }
    game.setSetting(slider, 60);
  }
}
