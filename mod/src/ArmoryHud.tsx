import { has } from "longshot";
import type { Age } from "longshot";
import { state } from "longshot/game";
import { pad } from "longshot/input";
import permissions from "longshot/permissions";
import { now } from "longshot/time";
import * as ui from "longshot/ui";

import { bootButtonLabel } from "./boots-controls.ts";
import type { BootBinding } from "./boots-controls.ts";
import { assignArmoryRanged, EquipmentIcon, hasSlingshot, readNativeShortcut, snapshotCarousel } from "./carousels.tsx";
import type { Group, GroupId, ShortcutChoice, ShortcutGroup } from "./carousels.tsx";
import { armoryBoots, supportsDpadHud, useShortcutAnchor } from "./dpad-hud.ts";
import { DEFAULT_TUNIC, HOVER_BOOTS, SLINGSHOT, eligibleAge, readArmoryBoots, readEquipment } from "./equipment.ts";

const { Box, ButtonPrompt, Text, mount, styles, useGame, useSetting } = ui;
const CARD_SIZE = 78;
const SLOT_PITCH = 84;
const IDLE_SCALE = 0.5;
const STACK_STEP = 10;
const HUD_MARGIN = 14;
const EDGE_CLEARANCE = 4;
const SLOT_CENTER_X = 96;
const SLOT_CENTER_Y = 78;
const STOCK_D_PAD_X = 107;
// Keep the top equipment row just below the glyph as the cards expand.
const BOOTS_TO_IDLE_CENTER = 20;
const HUD_HEIGHT = 308;
const SHORTCUT_REFRESH_MS = 200;
const INVENTORY_REFRESH_MS = 200;
const MOTION = { duration: 0.16, easing: "ease-out" } as const;
const SLOTS = {
  magic: [0, 0],
  shields: [1, 0],
  swords: [-1, 0],
  armor: [0, -1],
  ranged: [0, 1],
} as const satisfies Partial<Record<GroupId, readonly [number, number]>>;
const IDLE_EQUIPMENT_SLOTS = { swords: "EquipWeapon", shields: "EquipShield", armor: "EquipArmor" } as const;

export type ArmorySelection = Readonly<{
  groups: readonly Group[];
  positions: readonly (number | null)[];
  native: boolean;
  bootBindings: readonly BootBinding[];
}>;

type ShortcutChoices = Record<ShortcutGroup, string | null>;
type IdleItems = Partial<Record<keyof typeof SLOTS, string>>;
const NO_IDLE_ITEMS: IdleItems = {};

const s = styles({
  hud: {
    size: { width: 332, height: HUD_HEIGHT },
  },
  slot: {
    position: "absolute",
    inset: { left: SLOT_CENTER_X - CARD_SIZE / 2, top: SLOT_CENTER_Y - CARD_SIZE / 2 },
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
  inactive: { background: "#252525e8", borderColor: "#626262", opacity: 0.42 },
  icon: { size: { width: 68, height: 68 } },
  leftPrompt: { position: "absolute", inset: { left: 3, bottom: 3 } },
  rightPrompt: { position: "absolute", inset: { right: 3, bottom: 3 } },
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
  available,
  expanded,
  scale,
  direction,
  leftStackSpace,
  x,
  y,
}: {
  group: Group | undefined;
  position: number | null;
  equipped: string | null;
  available: string | undefined;
  expanded: boolean;
  scale: number;
  direction: readonly [number, number];
  leftStackSpace: number;
  x: number;
  y: number;
}) {
  const items = group?.items ?? [];
  const single = group?.id === "magic";
  const first =
    position ??
    (single
      ? Math.max(
          0,
          items.findIndex((item) => item.eligible),
        )
      : 0);
  const [dx, dy] = direction;
  const step = dx < 0 ? Math.min(STACK_STEP, leftStackSpace / Math.max(1, items.length - 1)) : STACK_STEP;
  const idleActor = equipped ?? available ?? null;
  return (
    <Box
      style={[
        s.slot,
        {
          translate: { x, y },
          scale,
        },
      ]}
    >
      {expanded && group
        ? Array.from({ length: single ? Number(items.length > 0) : items.length }, (_, index) => {
            // Paint the furthest choice first so the current card covers the rest.
            const depth = single ? 0 : items.length - index - 1;
            const item = items[(((first + depth) % items.length) + items.length) % items.length];
            if (!item) return null;
            return (
              <Box
                key={item.actor}
                style={[
                  s.card,
                  depth === 0 && position !== null && s.selected,
                  {
                    opacity: item.eligible && (!single || position !== null) ? 1 : 0.35,
                    translate: { x: dx * depth * step, y: dy * depth * step },
                  },
                ]}
              >
                <EquipmentIcon actor={item.actor} style={s.icon} />
              </Box>
            );
          })
        : idleActor !== null && (
            <Box style={[s.card, equipped === null && s.inactive]}>
              <EquipmentIcon actor={idleActor} style={s.icon} />
            </Box>
          )}
    </Box>
  );
}

function ArmoryHud({
  selection,
  readShortcuts,
  readIdleItems,
}: {
  selection: ArmorySelection | null;
  readShortcuts(refresh?: boolean): ShortcutChoices;
  readIdleItems(): IdleItems;
}) {
  const [showWhileIdle] = useSetting("hyrule_armory");
  const [showEmptySlots] = useSetting("armory_unequip_slots");
  const [showBoots] = useSetting("boots_carousel");
  const visible = showWhileIdle || selection !== null;
  const anchor = useShortcutAnchor(armoryBoots, visible);
  const picture = useGame(
    () => (visible && typeof ui.screen === "function" ? ui.screen() : null),
    (a, b) => a?.width === b?.width && a?.height === b?.height && a?.scale === b?.scale,
  );
  const boots = useGame(
    () => (showBoots && (showWhileIdle || selection !== null) ? readArmoryBoots() : []),
    (a, b) => a.length === b.length && a.every((pair, i) => pair.actor === b[i]?.actor && pair.worn === b[i]?.worn),
  );
  const device = useGame(() =>
    selection?.bootBindings.length && has("input.pad.state") && permissions.has("input.read")
      ? pad.state().device
      : "xbox",
  );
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
  const available = useGame(
    () =>
      !selection && showWhileIdle && Object.values(equipped).some((actor) => actor === null)
        ? readIdleItems()
        : NO_IDLE_ITEMS,
    (a, b) =>
      a.swords === b.swords &&
      a.shields === b.shields &&
      a.armor === b.armor &&
      a.ranged === b.ranged &&
      a.magic === b.magic,
  );
  if (
    !selection &&
    (!showWhileIdle ||
      (!boots.length && Object.values(equipped).every((actor) => actor === null) && !Object.keys(available).length))
  )
    return null;

  // An unassigned shortcut (notably Child Link's) may have no native picture.
  const width = picture ? picture.width / picture.scale : 1920;
  const height = picture ? picture.height / picture.scale : 1080;
  const dpadX = anchor?.x ?? STOCK_D_PAD_X * (width / 1920);
  const x = dpadX - SLOT_CENTER_X - (supportsDpadHud ? 0 : HUD_MARGIN);
  const y = anchor
    ? anchor.y + BOOTS_TO_IDLE_CENTER - SLOT_CENTER_Y
    : 270 - (supportsDpadHud ? 0 : (height - HUD_HEIGHT) / 2);
  const expanded = selection !== null;
  const swordCount = selection?.groups.find((group) => group.id === "swords")?.items.length ?? 0;
  const leftRoom = dpadX - EDGE_CLEARANCE;
  const reserve = swordCount > 1 ? 12 : 0;
  const hasLeftCard = swordCount > 0 || boots.some(({ actor }) => actor === HOVER_BOOTS);
  // Fit the left column within the screen while keeping the centre on the D-pad.
  const openScale = hasLeftCard ? Math.min(1, leftRoom / (SLOT_PITCH + CARD_SIZE / 2 + reserve)) : 1;
  const scale = expanded ? openScale : IDLE_SCALE;
  const pitch = SLOT_PITCH * scale;
  const leftStackSpace = Math.max(0, leftRoom / scale - SLOT_PITCH - CARD_SIZE / 2);
  const centerY = expanded ? 90 : 0;
  return (
    <Box style={[s.hud, { translate: { x, y } }]}>
      {Object.entries(SLOTS).map(([id, direction]) => {
        const index = selection?.groups.findIndex((group) => group.id === id) ?? -1;
        const [column, row] = direction;
        const slot = id as keyof typeof SLOTS;
        return (
          <GearStack
            key={id}
            group={selection?.groups[index]}
            position={selection?.positions[index] ?? null}
            equipped={equipped[slot]}
            available={available[slot]}
            expanded={expanded}
            scale={scale}
            direction={direction}
            leftStackSpace={leftStackSpace}
            x={column * pitch}
            y={centerY + row * pitch}
          />
        );
      })}
      {boots.map(({ actor, worn }) => {
        const left = actor === HOVER_BOOTS;
        const binding = selection?.bootBindings.find((candidate) => candidate.actor === actor);
        return (
          <Box key={actor} style={[s.slot, { translate: { x: left ? -pitch : pitch, y: centerY - pitch }, scale }]}>
            <Box style={[s.card, worn ? s.selected : s.inactive]}>
              <EquipmentIcon actor={actor} style={s.icon} />
            </Box>
            {binding && (
              <Box style={left ? s.leftPrompt : s.rightPrompt}>
                <ButtonPrompt action="key" keyName={bootButtonLabel(binding.button, device)} />
              </Box>
            )}
          </Box>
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
  let idleInventory: { age: Age; map: string | null; nextRead: number; items: IdleItems } | undefined;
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
  function readIdleItems() {
    const game = state();
    if (game.mode !== "play" || game.loading || game.age === null || !permissions.has("items.read")) {
      idleInventory = undefined;
      return NO_IDLE_ITEMS;
    }
    const time = now();
    if (idleInventory?.age === game.age && idleInventory.map === game.map && time < idleInventory.nextRead)
      return idleInventory.items;

    const items: IdleItems = {};
    for (const { id, items: candidates } of snapshotCarousel("armory", false)) {
      if (id === "masks") continue;
      const owned = candidates.filter(
        ({ actor }) =>
          actor && (id === "ranged" || id === "magic" || eligibleAge(actor, IDLE_EQUIPMENT_SLOTS[id], game.age)),
      );
      const choice = owned.find(({ eligible }) => eligible) ?? owned[0];
      if (choice) items[id] = choice.actor;
    }
    idleInventory = { age: game.age, map: game.map, nextRead: time + INVENTORY_REFRESH_MS, items };
    return items;
  }
  const hud = mount(<ArmoryHud selection={null} readShortcuts={readIdleShortcuts} readIdleItems={readIdleItems} />, {
    surface: "hud",
    ...(supportsDpadHud
      ? { stack: false }
      : { id: "armory", title: "Hyrule Armory", region: "left" as const, margin: HUD_MARGIN }),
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
      hud.update(<ArmoryHud selection={selection} readShortcuts={readIdleShortcuts} readIdleItems={readIdleItems} />),
  };
}
