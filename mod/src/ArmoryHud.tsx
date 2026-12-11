import { has } from "longshot";
import type { Age } from "longshot";
import { state } from "longshot/game";
import permissions from "longshot/permissions";
import { now } from "longshot/time";
import * as ui from "longshot/ui";

import { assignArmoryRanged, EquipmentIcon, hasSlingshot, readNativeShortcut } from "./carousels.tsx";
import type { Group, GroupId, ShortcutChoice, ShortcutGroup } from "./carousels.tsx";
import { DEFAULT_TUNIC, SLINGSHOT, readEquipment } from "./equipment.ts";

const { Box, Text, mount, styles, useGame, useSetting } = ui;
const CARD_SIZE = 78;
const SLOT_PITCH = 84;
const IDLE_SCALE = 0.5;
const IDLE_CENTER_OFFSET_X = -2;
const STACK_STEP = 10;
const HUD_MARGIN = 14;
const SLOT_CENTER_X = 96;
const D_PAD_X = HUD_MARGIN + SLOT_CENTER_X;
const HUD_HEIGHT = 308;
const SHORTCUT_REFRESH_MS = 200;
const MOTION = { duration: 0.16, easing: "ease-out" } as const;
const SLOTS = {
  magic: [0, 0],
  shields: [1, 0],
  swords: [-1, 0],
  armor: [0, -1],
  ranged: [0, 1],
} as const satisfies Partial<Record<GroupId, readonly [number, number]>>;

export type ArmorySelection = Readonly<{
  groups: readonly Group[];
  positions: readonly (number | null)[];
  native: boolean;
}>;

type ShortcutChoices = Record<ShortcutGroup, string | null>;

const s = styles({
  hud: {
    size: { width: 332, height: HUD_HEIGHT },
  },
  slot: {
    position: "absolute",
    inset: { left: SLOT_CENTER_X - CARD_SIZE / 2, top: 78 - CARD_SIZE / 2 },
    size: { width: CARD_SIZE, height: CARD_SIZE },
    transition: { translate: MOTION, scale: MOTION },
    enter: { scale: IDLE_SCALE, ...MOTION },
  },
  card: {
    position: "absolute",
    inset: { left: 0, top: 0 },
    size: { width: CARD_SIZE, height: CARD_SIZE },
    alignItems: "center",
    justifyContent: "center",
    background: "#21190eea",
    border: 1,
    borderColor: "#8d795b",
    borderRadius: 3,
    transition: { translate: MOTION, scale: MOTION, opacity: MOTION },
  },
  selected: {
    border: 2,
    borderColor: "#fff1ce",
    boxShadow: { x: 0, y: 0, blur: 4, spread: 0, color: "#ffe6b981" },
  },
  icon: { size: { width: 68, height: 68 } },
  hint: {
    position: "absolute",
    inset: { left: 108, top: HUD_HEIGHT + 5 },
    size: { width: 108 },
    font: "game",
    fontSize: 13,
    color: "#fff1ce",
    background: "#180f08bb",
    textAlign: "center",
  },
});

function GearStack({
  group,
  position,
  equipped,
  expanded,
  direction,
  leftStackSpace,
  x,
  y,
}: {
  group: Group | undefined;
  position: number | null;
  equipped: string | null;
  expanded: boolean;
  direction: readonly [number, number];
  leftStackSpace: number;
  x: number;
  y: number;
}) {
  const items = group?.items ?? [];
  const single = group?.id === "magic";
  const [dx, dy] = direction;
  const step = dx < 0 ? Math.min(STACK_STEP, leftStackSpace / Math.max(1, items.length - 1)) : STACK_STEP;
  return (
    <Box
      style={[
        s.slot,
        {
          translate: { x, y },
          scale: expanded ? 1 : IDLE_SCALE,
        },
      ]}
    >
      {expanded && group
        ? Array.from({ length: single ? Number(position !== null) : items.length }, (_, index) => {
            // Paint the furthest choice first so the current card covers the rest.
            const depth = single ? 0 : items.length - index - 1;
            const start = position ?? 0;
            const item = items[(((start + depth) % items.length) + items.length) % items.length];
            if (!item) return null;
            return (
              <Box
                key={item.actor}
                style={[
                  s.card,
                  depth === 0 && position !== null && s.selected,
                  { opacity: item.eligible ? 1 : 0.35, translate: { x: dx * depth * step, y: dy * depth * step } },
                ]}
              >
                <EquipmentIcon actor={item.actor} style={s.icon} />
              </Box>
            );
          })
        : equipped !== null && (
            <Box style={s.card}>
              <EquipmentIcon actor={equipped} style={s.icon} />
            </Box>
          )}
    </Box>
  );
}

function ArmoryHud({
  selection,
  readShortcuts,
}: {
  selection: ArmorySelection | null;
  readShortcuts(refresh?: boolean): ShortcutChoices;
}) {
  const [showWhileIdle] = useSetting("hyrule_armory");
  const [showEmptySlots] = useSetting("armory_unequip_slots");
  const idleGear = showWhileIdle && selection === null && has("game.flags.text");
  const sword = useGame(() => (idleGear ? readEquipment("EquipWeapon") : null));
  const shield = useGame(() => (idleGear ? readEquipment("EquipShield") : null));
  const tunic = useGame(() => (idleGear ? readEquipment("EquipArmor") : null));
  const { ranged, magic } = useGame(
    () => readShortcuts(showWhileIdle),
    (a, b) => a.ranged === b.ranged && a.magic === b.magic,
  );
  const equipped = {
    magic,
    shields: shield === "" && !showEmptySlots ? null : shield,
    swords: sword === "" && !showEmptySlots ? null : sword,
    ranged,
    armor: tunic === "" ? DEFAULT_TUNIC : tunic,
  };
  if (!selection && (!showWhileIdle || Object.values(equipped).every((actor) => actor === null))) return null;

  // The left-hand equipment HUD scales its horizontal position with the picture's width.
  const picture = typeof ui.screen === "function" ? ui.screen() : null;
  const width = picture ? picture.width / picture.scale : 1920;
  const height = picture ? picture.height / picture.scale : 1080;
  const x = D_PAD_X * (width / 1920 - 1);
  const y = 270 - (height - HUD_HEIGHT) / 2;
  const expanded = selection !== null;
  const pitch = SLOT_PITCH * (expanded ? 1 : IDLE_SCALE);
  // Match the D-pad's centre unless the expanded sword stack needs room at the screen edge.
  const swordCount = selection?.groups.find((group) => group.id === "swords")?.items.length ?? 0;
  const swordClearance = D_PAD_X + x - SLOT_PITCH - CARD_SIZE / 2 - 4;
  const leftStackSpace = Math.max(swordCount > 1 ? 12 : 0, swordClearance);
  const expandedShift = swordCount > 0 ? leftStackSpace - swordClearance : 0;
  return (
    <Box style={[s.hud, { translate: { x, y } }]}>
      {Object.entries(SLOTS).map(([id, direction]) => {
        const index = selection?.groups.findIndex((group) => group.id === id) ?? -1;
        const [column, row] = direction;
        return (
          <GearStack
            key={id}
            group={selection?.groups[index]}
            position={selection?.positions[index] ?? null}
            equipped={equipped[id as keyof typeof equipped]}
            expanded={expanded}
            direction={direction}
            leftStackSpace={leftStackSpace}
            x={(expanded ? expandedShift : IDLE_CENTER_OFFSET_X) + column * pitch}
            y={(expanded ? 90 : 0) + row * pitch}
          />
        );
      })}
      {selection && !selection.native && <Text style={s.hint}>Preview only</Text>}
    </Box>
  );
}

export function mountArmoryHud() {
  const empty: ShortcutChoices = { ranged: null, magic: null };
  const choices: Record<Age, ShortcutChoices> = { child: empty, adult: empty };
  let lastReadAge: Age | null = null;
  let nextRead = 0;
  function remember({ group, actor }: ShortcutChoice) {
    const { age } = state();
    if (age === null || (age === "child" && group === "ranged")) return;
    if (choices[age][group] !== actor) choices[age] = { ...choices[age], [group]: actor };
  }
  function readShortcuts(refresh = true) {
    const game = state();
    if (game.mode === "title" || !permissions.has("items.read")) {
      choices.child = empty;
      choices.adult = empty;
      lastReadAge = null;
      return empty;
    }
    if (game.mode !== "play" || game.loading || game.age === null) return empty;
    if (refresh && has("items.nativeItemSelected") && (lastReadAge !== game.age || now() >= nextRead)) {
      lastReadAge = game.age;
      nextRead = now() + SHORTCUT_REFRESH_MS;
      const current = readNativeShortcut();
      if (current) remember(current);
    }
    const saved = choices[game.age];
    return game.age === "child" && refresh && hasSlingshot() ? { ...saved, ranged: SLINGSHOT } : saved;
  }
  function readIdleShortcuts(enabled = true) {
    const choices = readShortcuts(enabled);
    return enabled ? choices : empty;
  }
  const hud = mount(<ArmoryHud selection={null} readShortcuts={readIdleShortcuts} />, {
    surface: "hud",
    id: "armory",
    title: "Hyrule Armory",
    region: "left",
    margin: HUD_MARGIN,
    hideWithGame: true,
  });
  return {
    readShortcuts,
    remember,
    equipRanged() {
      const game = state();
      if (game.mode !== "play" || game.loading || game.age === null) return false;
      const actor = game.age === "child" ? SLINGSHOT : (readShortcuts().ranged ?? "Item_Arrow_Normal");
      if (!assignArmoryRanged(actor)) return false;
      remember({ group: "ranged", actor });
      return true;
    },
    show: (selection: ArmorySelection | null) =>
      hud.update(<ArmoryHud selection={selection} readShortcuts={readIdleShortcuts} />),
  };
}
