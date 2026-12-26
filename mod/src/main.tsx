// Hyrule HUD Suite is based on the original projects by PixelSage.
import { has } from "longshot";
import { state, update } from "longshot/game";
import { state as playerState } from "longshot/player";
import { changed, get, setLocked } from "longshot/settings";
import { mount } from "longshot/ui";
import type { Mounted } from "longshot/ui";

import { ClockPlate } from "./ClockPlate.tsx";
import { mountArmoryHud } from "./ArmoryHud.tsx";
import { WalletPlate } from "./WalletPlate.tsx";
import { BOOT_BUTTON_SETTINGS } from "./boots-controls.ts";
import { registerCarousels } from "./carousels.tsx";
import { minuteOfDay } from "./clock.ts";
import { supportsBootsControls } from "./equipment.ts";
import { startGiantWallet } from "./giant-wallet.ts";
import { startHoldControls } from "./hold-controls.tsx";
import { inHall } from "./hud-layout.ts";
import { startMagic } from "./magic.ts";
import { UNDER_GAME_HUD } from "./plate.ts";
import { startShortcuts } from "./shortcuts.ts";

function startStatusHud() {
  let wallet: Mounted | undefined;
  let clock: Mounted | undefined;
  // Older runtimes reject unknown mount options. Keep the same stack and let the game paint its area title last.
  const placement = {
    surface: "hud",
    region: "bottom-left",
    margin: 28,
    ...(UNDER_GAME_HUD ? { underGameHud: true } : {}),
  } as const;

  function sync() {
    const game = state();
    const playing = game.mode === "play" && !game.loading && !inHall(game.map);
    const showWallet = playing && get("rupee_counter") && playerState()?.rupees != null;
    const showClock = playing && get("hud_of_time") && minuteOfDay(game.timeOfDay) !== null;

    // Longshot stacks a region from its edge in mount order. Insert a returning wallet before the clock.
    if (!showClock || (showWallet && !wallet)) {
      clock?.unmount();
      clock = undefined;
    }
    if (!showWallet) {
      wallet?.unmount();
      wallet = undefined;
    }
    if (showWallet && !wallet) {
      wallet = mount(<WalletPlate />, { ...placement, id: "wallet", title: "Always-On Rupee Counter" });
    }
    if (showClock && !clock) {
      clock = mount(<ClockPlate />, { ...placement, id: "clock", title: "HUD of Time" });
    }
  }

  sync();
  update.on(sync);
  changed.on(["hud_of_time", "rupee_counter"], sync);
}

startStatusHud();
startGiantWallet();
const equipmentAvailable = has("game.flags.text");
if (has("settings.setLocked") && !supportsBootsControls()) {
  for (const id of ["boots_carousel", ...BOOT_BUTTON_SETTINGS] as const) {
    setLocked(id, "Armory boots controls need a Longshot build with boots equipment and wear support.");
  }
}
if (!equipmentAvailable && has("settings.setLocked")) {
  for (const id of ["hyrule_armory", "armory_shortcut"] as const) {
    setLocked(id, "This display requires a Longshot build with equipment flag reads.");
  }
}
const armory = mountArmoryHud();
const equipOnTap = has("input.action") ? startShortcuts(equipmentAvailable, armory) : undefined;
registerCarousels();
startHoldControls(armory, equipOnTap);
startMagic();
