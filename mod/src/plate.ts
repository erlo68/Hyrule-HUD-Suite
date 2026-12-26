import { has } from "longshot";
import type { Feature } from "longshot";
import type { Draw } from "longshot/ui";

export const UNDER_GAME_HUD = has("ui.hud.underGameHud" as Feature);
export const PLATE_WIDTH = 192;
export const PLATE_SCALES = [0.8, 1, 1.25] as const;

// All positions are in unscaled HUD units, with the icon centred vertically.
const FANCY = { height: 56, iconX: 30, readoutLeft: 62, ink: "#fff5d8", secondary: "#eeddb9" } as const;
const LOW_KEY = { height: 36, iconX: 24, readoutLeft: 44, ink: "#fffdf4", secondary: "#dee3ec" } as const;

export type PlateProps = {
  lowKey: boolean;
  size: number;
  opacity: number;
  value: string;
  detail?: string;
} & ({ kind: "clock"; day: boolean } | { kind: "wallet"; gem: "green" | "blue" | "red"; full: boolean });

export function plateLayout(props: PlateProps) {
  return props.lowKey ? LOW_KEY : FANCY;
}

function drawBackground(d: Draw, props: PlateProps, scale: number) {
  // The game blends in linear light. Square the light passing through the dark plate to
  // approximate the overlay's contrast on bright ground. Keep the PNG fade and both endpoints.
  const opacity = props.opacity / 100;
  const alpha = Math.round(255 * (UNDER_GAME_HUD ? 1 - (1 - opacity) ** 2 : opacity))
    .toString(16)
    .padStart(2, "0");
  d.image(props.lowKey ? "images/low-key.png" : `images/${props.kind}.png`, {
    x: 0,
    y: 0,
    w: PLATE_WIDTH * scale,
    h: plateLayout(props).height * scale,
    fit: "fill",
    tint: `#ffffff${alpha}`,
  });
  if (!props.lowKey && props.kind === "wallet" && props.full) drawGlint(d, scale, alpha);
}

/** The symbol and numbers stay opaque even when the background slider is at zero. */
export function drawPlate(d: Draw, props: PlateProps, scale: number) {
  if (props.opacity > 0) drawBackground(d, props, scale);
  const { iconX, height } = plateLayout(props);
  const x = iconX * scale;
  const y = (height / 2) * scale;
  if (props.kind === "clock") {
    const diameter = (props.day ? 30 : 28) - (props.lowKey ? 4 : 0);
    d.image(props.day ? "images/sun.png" : "images/moon.png", {
      x,
      y,
      size: diameter * scale,
    });
  } else {
    // Keep the Fancy gem's proportions and centre it on the clock icon's axis.
    const h = (props.lowKey ? 26 : 39) * scale;
    const w = h * (22 / 39);
    d.image(`images/rupee-${props.gem}.png`, {
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      fit: "fill",
    });
  }
}

/** A small four-point reflection on the upper-right edge of the wallet frame. */
function drawGlint(d: Draw, scale: number, alpha: string) {
  const x = 38 * scale;
  const y = 11 * scale;
  const r = 4 * scale;
  const k = 0.85 * scale;
  d.circle({ x, y, r: 2.3 * scale, fill: `#ffb032${alpha}` });
  d.path({
    points: [x - r, y - r, x, y - k, x + r, y - r, x + k, y, x + r, y + r, x, y + k, x - r, y + r, x - k, y],
    closed: true,
    fill: `#fffbd8${alpha}`,
  });
}
