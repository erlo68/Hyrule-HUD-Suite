import { has, LimitError, NewerDataError, QuotaError } from "longshot";
import type { Subscription } from "longshot";
import { flags, state, update } from "longshot/game";
import permissions from "longshot/permissions";
import { state as playerState } from "longshot/player";
import settings from "longshot/settings";
import { save } from "longshot/storage";

const SETTING = "giant_wallet_9999";
const MARKER = "giant_wallet_extended";
const CAPACITY = "PouchContentMaxNum.Rupee";
const GIANT = 1000;
const EXTENDED = 9999;
const WALLET_FLAGS = [CAPACITY, "PouchData.Item_Wallet_Large.StockNum", "IsGet.Item_Wallet_Large"];

// This changes only the pouch limit. The game still handles every pickup, purchase and save.
export function startGiantWallet() {
  const canLock = has("settings.setLocked");
  if (
    !has("game.flags.getMany") ||
    !has("game.flags.set") ||
    !has("player.state.maxRupees") ||
    !has("storage.save.loaded") ||
    !has("storage.save.flags.get") ||
    !has("storage.save.flags.set")
  ) {
    if (canLock) settings.setLocked(SETTING, "This Longshot build cannot change the Giant's Wallet limit.");
    return;
  }

  let watch: Subscription | undefined;
  let loads: Subscription | undefined;
  let managed = false;
  let locked: string | null = null;
  let attempted = false;

  function lock(reason: string | null) {
    if (locked === reason || !canLock) return;
    locked = reason;
    settings.setLocked(SETTING, reason);
  }

  function stopWatching() {
    watch?.off();
    watch = undefined;
    managed = false;
  }

  function storageFailed(error: unknown) {
    if (!(error instanceof NewerDataError || error instanceof QuotaError || error instanceof LimitError)) throw error;
    stopWatching();
    lock("Wallet changes are unavailable because Longshot could not access the wallet data for this save.");
  }

  // Record the extension before the game can save it. A paused save can commit the switch before
  // the next playable frame, so only clear the marker once the game reports its normal limit again.
  function mark(value: boolean) {
    try {
      save.flags.set(MARKER, value ? 1 : 0);
      managed = value;
      return true;
    } catch (error) {
      storageFailed(error);
      return false;
    }
  }

  function sync() {
    attempted = false;
    lock(null);
    if (!permissions.has("storage")) {
      loads?.off();
      loads = undefined;
      stopWatching();
      return;
    }
    // Two slots can have the same toggle value and different outstanding resets.
    loads ??= save.loaded.on(sync);
    if (!permissions.has("state.write") || !permissions.has("state.read")) {
      stopWatching();
      return;
    }
    try {
      managed = save.flags.get(MARKER) === 1;
      if (managed || settings.get(SETTING)) watch ??= update.on(apply);
      else stopWatching();
    } catch (error) {
      storageFailed(error);
    }
  }

  function apply() {
    const game = state();
    if (game.loading || game.mode === "title") {
      attempted = false;
      lock(null);
      return;
    }
    if (game.mode !== "play") return;
    const player = playerState();
    if (player?.maxRupees == null || player.rupees == null) return;
    const enabled = settings.get(SETTING);
    const { maxRupees, rupees } = player;
    const overLimit = enabled && maxRupees === EXTENDED && rupees > GIANT;
    lock(overLimit ? "Spend down to 1,000 rupees to restore the normal limit." : null);
    if (!enabled && !managed) return;
    if (maxRupees !== GIANT && maxRupees !== EXTENDED) {
      attempted = false;
      return;
    }
    const target = enabled ? EXTENDED : GIANT;
    if (maxRupees === target) {
      attempted = false;
      if (managed === enabled) return;
    } else if (attempted) return;
    const [limit, held, obtained] = flags.getMany(WALLET_FLAGS);
    if (limit !== maxRupees || !((held ?? 0) > 0 || obtained === 1)) return;
    if (maxRupees === target) {
      // Also recognise an enabled save from the earlier build that predates the marker.
      if (mark(enabled) && !enabled) stopWatching();
      return;
    }
    // A pickup can arrive between the menu change and the next playable frame.
    if (!enabled && rupees > GIANT) {
      try {
        settings.set(SETTING, true);
      } catch (error) {
        storageFailed(error);
      }
      return;
    }
    if (enabled && !managed && !mark(true)) return;
    attempted = flags.set(CAPACITY, target);
  }

  settings.changed.on(SETTING, sync);
  permissions.changed.on(({ permission }) => {
    if (permission === "state.write" || permission === "state.read" || permission === "storage") sync();
  });
  sync();
}
