// HUD of Time was created by PixelSage: https://github.com/pixel-sage-mods/hud-of-time
// This Longshot API port keeps the original behaviour without executable hooks or game-derived files.

const MINUTES_PER_DAY = 24 * 60;
const DAY_START = 6 * 60;
const NIGHT_START = 18 * 60;

/** The game's hours as the minute the clock displays, wrapped to one day. */
export function minuteOfDay(hours: number | null): number | null {
  if (hours === null) return null;
  const wrapped = ((hours % 24) + 24) % 24;
  // The host's value comes from whole game seconds. The epsilon avoids losing a minute to floating-point conversion.
  return Math.floor(wrapped * 60 + 1e-7) % MINUTES_PER_DAY;
}

/** Whether the displayed minute belongs to the game's daytime phase. */
export function isDaytime(minute: number): boolean {
  return minute >= DAY_START && minute < NIGHT_START;
}

const twoDigits = (value: number): string => value.toString().padStart(2, "0");

/** Format a minute for the setting's choice: 0 is 12 Hour, 1 is 24 Hour. */
export function formatTime(minute: number, format: number): string {
  const hour = Math.floor(minute / 60) % 24;
  const minutes = twoDigits(minute % 60);
  if (format === 1) return `${twoDigits(hour)}:${minutes}`;
  return `${hour % 12 || 12}:${minutes} ${hour < 12 ? "AM" : "PM"}`;
}
