// Longshot-native port of HUD of Time, originally created by PixelSage.
// Original source (MIT): https://github.com/pixel-sage-mods/hud-of-time

import { useSetting } from "longshot/ui";

import { HudPlate } from "./HudPlate.tsx";
import { formatTime, isDaytime } from "./clock.ts";

export function ClockPlate({ minute }: { minute: number }) {
  const [format] = useSetting("time_format");
  const [style] = useSetting("clock_style");
  const [size] = useSetting("clock_size");
  const [opacity] = useSetting("time_background_opacity");

  const [time, period] = formatTime(minute, format).split(" ");
  return (
    <HudPlate
      kind="clock"
      day={isDaytime(minute)}
      value={time!}
      detail={period}
      lowKey={style === 1}
      size={size}
      opacity={opacity}
    />
  );
}
