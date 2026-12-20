import permissions from "longshot/permissions";
import settings, { readChanged } from "longshot/settings";
import * as ui from "longshot/ui";

// The game's Banc/DreamWorld maps. Ordinary dungeon boss rooms have different names.
const HALL_MAPS = new Set([
  "EnemyMuseum",
  "BossRushIntervalRoom",
  "BarinadeStage",
  "BigOctoStage",
  "BongoBongoStage",
  "DarkLinkStage",
  "DeadHandStage",
  "DinolfosStage",
  "DodongoStage",
  "FlareDancerStage",
  "GanonStage",
  "GanondorfStage",
  "GerudoThiefStage",
  "GohmaStage",
  "IronKnuckleBlackStage",
  "IronKnuckleWhiteStage",
  "LizalfosStage",
  "MegStage",
  "MorphaStage",
  "NaboruStage",
  "PhantomGanonStage",
  "StalfosStage",
  "StalfosWeakStage",
  "TwinrovaStage",
  "VolvagiaStage",
  "WolfosStage",
  "WolfosWhiteStage",
]);

export function inHall(map: string | null) {
  return map !== null && HALL_MAPS.has(map);
}

const HUD_LAYOUT = "system/widescreen:hud_layout";
let middle = false;
let watch: { off(): void } | undefined;

function syncLayout() {
  watch?.off();
  watch = undefined;
  middle = false;
  if (!permissions.has("settings.read")) return;
  // As in system/damage, generated SettingId knows only this mod's own settings.
  middle = settings.get(HUD_LAYOUT as never) === 1;
  watch = readChanged.on(({ mod, id, value }) => {
    if (`${mod}:${id}` === HUD_LAYOUT) middle = value === 1;
  });
}

syncLayout();
permissions.changed.on(({ permission }) => {
  if (permission === "settings.read") syncLayout();
});

// The mod HUD spans the target even when the game keeps its HUD inside the centre 16:9.
// Native D-pad anchors already include this offset.
export function hudInset(picture: ReturnType<typeof ui.screen>, centered: boolean) {
  if (!centered || !picture || picture.width * 9 <= picture.height * 16) return 0;
  return (picture.width - (picture.height * 16) / 9) / (2 * picture.scale);
}

export function readHudInset() {
  return hudInset(middle && typeof ui.screen === "function" ? ui.screen() : null, middle);
}
