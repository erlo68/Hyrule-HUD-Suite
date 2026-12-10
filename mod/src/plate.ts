import { styles } from "longshot/ui";
import type { StyleRef } from "longshot/ui";

const frame = {
  background: "#111a2be8",
  border: 2,
  borderColor: "#d8c17a",
  borderRadius: 12,
  boxShadow: { x: 0, y: 3, blur: 8, spread: 0, color: "#00000090" },
} as const;

const panelLayout = {
  size: { width: 188, height: 56 },
  alignItems: "center",
  justifyContent: "center",
  border: 2,
} as const;

export const plate = styles({
  panel: {
    ...frame,
    ...panelLayout,
  },
  face: { size: { width: 184, height: 52 } },
  walletIcon: {
    position: "absolute",
    inset: { left: 9, top: 8 },
    size: { width: 36, height: 36 },
  },
});

/** Scale a paint colour's alpha while preserving its original colour and translucency. */
export function withOpacity(color: `#${string}`, percent: number): `#${string}` {
  const alpha = color.length === 9 ? Number.parseInt(color.slice(7), 16) : 255;
  const scaled = Math.round((alpha * percent) / 100);
  return `#${color.slice(1, 7)}${scaled.toString(16).padStart(2, "0")}`;
}

/** Fade the plate's paint only, so the content and its layout are unchanged. */
export function backgroundStyle(opacity: number): StyleRef {
  if (opacity === 100) return plate.panel;
  return [
    plate.panel,
    {
      background: withOpacity(frame.background, opacity),
      borderColor: withOpacity(frame.borderColor, opacity),
      boxShadow: opacity === 0 ? null : { ...frame.boxShadow, color: withOpacity(frame.boxShadow.color, opacity) },
    },
  ];
}
