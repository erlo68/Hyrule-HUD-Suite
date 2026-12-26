// Longshot-native port of HUD of Time, originally created by PixelSage.
// Original source (MIT): https://github.com/pixel-sage-mods/hud-of-time

import { state } from "longshot/game";
import { useGame, useSetting } from "longshot/ui";

import { HudPlate } from "./HudPlate.tsx";
import { formatTime, isDaytime, minuteOfDay } from "./clock.ts";

export function ClockPlate() {
  // The host sends no UI work while the displayed minute is unchanged.
  const minute = useGame(() => minuteOfDay(state().timeOfDay));
  const [format] = useSetting("time_format");
  const [style] = useSetting("clock_style");
  const [size] = useSetting("clock_size");
  const [opacity] = useSetting("time_background_opacity");
  if (minute === null) return null;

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
