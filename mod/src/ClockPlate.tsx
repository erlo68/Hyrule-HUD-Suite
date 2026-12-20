// Longshot-native port of HUD of Time, originally created by PixelSage.
// Original source (MIT): https://github.com/pixel-sage-mods/hud-of-time

import { state } from "longshot/game";
import { Canvas, useGame, useSetting } from "longshot/ui";
import type { Draw } from "longshot/ui";

import { formatTime, isDaytime, minuteOfDay } from "./clock.ts";

import { HudPlate } from "./HudPlate.tsx";
import { plate, withOpacity } from "./plate.ts";

const MOON: [number, number][] = [];
for (let i = 0; i <= 16; i++) {
  const angle = -Math.PI / 2 - (i * Math.PI) / 16;
  MOON.push([28 + Math.cos(angle) * 11, 26 + Math.sin(angle) * 11]);
}
for (let i = 0; i <= 16; i++) {
  const angle = Math.PI / 2 + (i * Math.PI) / 16;
  MOON.push([32 + Math.cos(angle) * 8, 26 + Math.sin(angle) * 8]);
}

function drawSun(d: Draw): void {
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    d.line({
      x1: 28 + Math.cos(angle) * 12,
      y1: 26 + Math.sin(angle) * 12,
      x2: 28 + Math.cos(angle) * 17,
      y2: 26 + Math.sin(angle) * 17,
      color: "#ffe894",
      lineWidth: 2.5,
    });
  }
  d.circle({ x: 28, y: 26, r: 8, fill: "#ffd34f", stroke: "#fff0a8", lineWidth: 1.5 });
}

function drawMoon(d: Draw): void {
  d.path({ points: MOON, closed: true, fill: "#dce8ff", stroke: "#ffffff", lineWidth: 1 });
  d.circle({ x: 43, y: 15, r: 1.5, fill: "#a9c7ff" });
  d.circle({ x: 47, y: 23, r: 1, fill: "#dce8ff" });
}

export function ClockPlate() {
  // useGame compares the minute, so the mod sends no UI work while the displayed value is unchanged.
  const minute = useGame(() => minuteOfDay(state().timeOfDay));
  const [format] = useSetting("time_format");
  const [opacity] = useSetting("time_background_opacity");
  if (minute === null) return null;

  const day = isDaytime(minute);
  const text = formatTime(minute, format);
  return (
    <HudPlate opacity={opacity}>
      <Canvas
        style={plate.face}
        onDraw={(d) => {
          if (day) drawSun(d);
          else drawMoon(d);
          if (opacity > 0) {
            d.line({ x1: 54, y1: 10, x2: 54, y2: 42, color: withOpacity("#d8c17a80", opacity), lineWidth: 1 });
          }
          d.text(text, {
            x: 64,
            y: 11,
            size: 26,
            weight: "bold",
            color: "#fff8df",
            shadow: "#000000e0",
          });
        }}
      />
    </HudPlate>
  );
}
