import { Box, useGame } from "longshot/ui";
import type { UiNode } from "longshot/ui";
import { readHudInset } from "./hud-layout.ts";
import { backgroundStyle } from "./plate.ts";

export function HudPlate({ opacity, children }: { opacity: number; children: UiNode }) {
  const inset = useGame(readHudInset);
  const panel = <Box style={backgroundStyle(opacity)}>{children}</Box>;
  // Symmetric padding also works when the player moves a plate to the right or centre.
  return inset ? <Box style={{ padding: { left: inset, right: inset } }}>{panel}</Box> : panel;
}
