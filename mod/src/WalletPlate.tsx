// Based on Always-On Rupee Counter by PixelSage.
import { state } from "longshot/player";
import { useGame, useSetting } from "longshot/ui";

import { HudPlate } from "./HudPlate.tsx";

export function WalletPlate() {
  const count = useGame(() => state()?.rupees ?? null);
  const max = useGame(() => state()?.maxRupees ?? null);
  const [format] = useSetting("rupee_format");
  const [walletColors] = useSetting("wallet_colors");
  const [style] = useSetting("rupee_style");
  const [size] = useSetting("rupee_size");
  const [opacity] = useSetting("rupee_background_opacity");
  if (count === null) return null;

  const capacity = max !== null && max > 0 ? max : null;
  const tier = walletColors ? (capacity ?? 0) : 0;
  const gem = tier >= 1000 ? "red" : tier >= 500 ? "blue" : "green";
  return (
    <HudPlate
      kind="wallet"
      gem={gem}
      value={String(count)}
      detail={format === 1 && capacity !== null ? `/ ${capacity}` : undefined}
      full={capacity !== null && count === capacity}
      lowKey={style === 1}
      size={size}
      opacity={opacity}
    />
  );
}
