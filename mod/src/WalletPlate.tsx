// Based on Always-On Rupee Counter by PixelSage.
import { state } from "longshot/player";
import { Canvas, Icon, useGame, useSetting } from "longshot/ui";

import { HudPlate } from "./HudPlate.tsx";
import { plate, withOpacity } from "./plate.ts";

// These are the item textures used by the game's rupee HUD. Longshot resolves them from the player's game.
const WALLET_ICONS = { basic: "Obj_Rupee_Green", adult: "Obj_Rupee_Blue", giant: "Obj_Rupee_Red" } as const;

export function WalletPlate() {
  const count = useGame(() => state()?.rupees ?? null);
  const max = useGame(() => state()?.maxRupees ?? null);
  const [format] = useSetting("rupee_format");
  const [walletColors] = useSetting("wallet_colors");
  const [opacity] = useSetting("rupee_background_opacity");
  if (count === null) return null;

  const label = format === 1 && max !== null && max > 0 ? `${count} / ${max}` : String(count);
  const icon =
    walletColors && max !== null && max >= 1000
      ? WALLET_ICONS.giant
      : walletColors && max !== null && max >= 500
        ? WALLET_ICONS.adult
        : WALLET_ICONS.basic;

  return (
    <HudPlate opacity={opacity}>
      <Canvas
        style={plate.face}
        onDraw={(d) => {
          if (opacity > 0) {
            d.line({ x1: 48, y1: 10, x2: 48, y2: 42, color: withOpacity("#d8c17a80", opacity), lineWidth: 1 });
          }
          d.text(label, { x: 56, y: 12, size: 22, weight: "bold", color: "#fff8df", shadow: "#000000e0" });
        }}
      />
      <Icon style={plate.walletIcon} item={icon} />
    </HudPlate>
  );
}
