// Hyrule HUD Suite is based on the original projects by PixelSage.
import { has } from "longshot";
import type { GameState } from "longshot";
import { state, update } from "longshot/game";
import { pad } from "longshot/input";
import permissions from "longshot/permissions";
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
import { hudInPlay, watchHudPause } from "./hud-layout.ts";
import type { HudPhase } from "./hud-layout.ts";
import { startMagic } from "./magic.ts";
import { UNDER_GAME_HUD } from "./plate.ts";
import { startShortcuts } from "./shortcuts.ts";

function readStatus(game: GameState, walletEnabled: boolean) {
  const player = walletEnabled ? playerState() : null;
  return {
    map: game.map,
    age: game.age,
    minute: minuteOfDay(game.timeOfDay),
    count: player?.rupees ?? null,
    capacity: player?.maxRupees ?? null,
  } as const;
}

function startHud(armory: ReturnType<typeof mountArmoryHud>) {
  let wallet: Mounted | undefined;
  let clock: Mounted | undefined;
  let last: ReturnType<typeof readStatus> | undefined;
  let behindMenu = false;
  const canStage = UNDER_GAME_HUD && has("game.paused");
  const watchMenuButtons = UNDER_GAME_HUD && has("input.pad.state");
  let menuHeld = false;
  let hideThrough = -1;
  // Older runtimes reject unknown mount options. Keep the same stack and let the game paint its area title last.
  const placement = {
    surface: "hud",
    region: "bottom-left",
    margin: 28,
    ...(UNDER_GAME_HUD ? { underGameHud: true } : {}),
  } as const;

  function sync() {
    const game = state();
    const playing = hudInPlay(game);
    // The underlay uses the previous submission. Clear it for the menu's background capture
    // while the game processes + or −. A rejected or held press cannot keep the plates hidden.
    if (watchMenuButtons && permissions.has("input.read")) {
      const { plus, minus } = pad.state().buttons;
      if (playing && !menuHeld && (plus || minus)) hideThrough = game.frame + 1;
      menuHeld = plus || minus;
    }
    // The player can disappear before the pause event, and the gameplay picture
    // can return before the unpause event. Only stage a view from this field.
    const sameField =
      canStage &&
      !game.loading &&
      game.map !== null &&
      last?.map === game.map &&
      last.age === game.age &&
      (game.mode === "paused" || game.mode === "play");
    const walletEnabled = get("rupee_counter");
    const status = playing ? readStatus(game, walletEnabled) : sameField ? last : undefined;
    if (playing || !status) behindMenu = false;
    let phase: HudPhase;
    if (!status) phase = "hidden";
    else if (game.frame <= hideThrough || (!playing && !behindMenu)) phase = "capture";
    else phase = playing ? "play" : "menu";
    armory.setPhase(phase);
    const visible = phase === "play" || phase === "menu";
    const showWallet = visible && walletEnabled && status?.count != null;
    const showClock = visible && status?.minute != null && get("hud_of_time");

    // Longshot stacks a region from its edge in mount order. Insert a returning wallet before the clock.
    if (!showClock || (showWallet && !wallet)) {
      clock?.unmount();
      clock = undefined;
    }
    if (!showWallet) {
      wallet?.unmount();
      wallet = undefined;
    }
    if (showWallet && (!wallet || status.count !== last?.count || status.capacity !== last.capacity)) {
      const plate = <WalletPlate count={status.count} max={status.capacity} />;
      if (wallet) wallet.update(plate);
      else wallet = mount(plate, { ...placement, id: "wallet", title: "Always-On Rupee Counter" });
    }
    if (showClock && (!clock || status.minute !== last?.minute)) {
      const plate = <ClockPlate minute={status.minute} />;
      if (clock) clock.update(plate);
      else clock = mount(plate, { ...placement, id: "clock", title: "HUD of Time" });
    }
    last = status;
  }

  sync();
  update.on(sync);
  changed.on(["hud_of_time", "rupee_counter"], sync);
  return (paused: boolean, nativeMenu: boolean) => {
    if (paused) {
      behindMenu = canStage && nativeMenu;
      if (behindMenu) hideThrough = state().frame + 1;
      else last = undefined;
    } else hideThrough = -1;
    sync();
  };
}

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
const syncPause = startHud(armory);
const equipOnTap = has("input.action") ? startShortcuts(equipmentAvailable, armory) : undefined;
const closeCarousel = registerCarousels();
const cancelHold = startHoldControls(armory, equipOnTap);
watchHudPause((paused, nativeMenu) => {
  syncPause(paused, nativeMenu);
  if (paused) {
    closeCarousel();
    cancelHold?.();
  }
});
startMagic();
