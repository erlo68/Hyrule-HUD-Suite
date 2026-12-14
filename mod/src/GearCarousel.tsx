import * as ui from "longshot/ui";

import { EquipmentIcon } from "./carousels.tsx";
import type { Item } from "./carousels.tsx";
import { maskStrip, useShortcutAnchor } from "./dpad-hud.ts";

const WIDTH = 192;
const CARD_SIZE = 58;
const SPACING = 65;
const D_PAD_X = 110;
const STOCK_HEADGEAR_CLEARANCE = 130;
const MOTION = { duration: 0.16, easing: "ease-out" } as const;
const { Box, Text, styles, useGame } = ui;

const s = styles({
  hud: {
    size: { width: WIDTH },
    flexDirection: "column",
    alignItems: "center",
    enter: { opacity: 0, translate: { y: 12 }, scale: 0.9, ...MOTION },
  },
  strip: { size: { width: WIDTH, height: CARD_SIZE + 8 }, overflow: "hidden" },
  card: {
    position: "absolute",
    inset: { left: (WIDTH - CARD_SIZE) / 2, top: 4 },
    size: { width: CARD_SIZE, height: CARD_SIZE },
    alignItems: "center",
    justifyContent: "center",
    transition: { translate: MOTION, scale: MOTION, opacity: MOTION },
  },
  icon: { size: { width: 48, height: 48 } },
  focus: {
    position: "absolute",
    inset: { left: (WIDTH - CARD_SIZE) / 2, top: 4 },
    size: { width: CARD_SIZE, height: CARD_SIZE },
    border: 2,
    borderColor: "#fff1ce",
    borderRadius: 3,
    boxShadow: { x: 0, y: 0, blur: 5, spread: 0, color: "#ffe6b981" },
  },
  empty: {
    size: { height: 22 },
    maxSize: { width: WIDTH },
    padding: { left: 8, right: 8 },
    font: "game",
    fontSize: 17,
    fontWeight: "bold",
    color: "#fff1ce",
    textAlign: "center",
    textWrapMode: "noWrap",
    background: "#180f08bb",
    borderRadius: 3,
  },
});

export function GearCarousel({ items, position }: { items: readonly Item[]; position: number | null }) {
  const count = items.length;
  const itemAt = (index: number) => items[((index % count) + count) % count];
  const anchor = useShortcutAnchor(maskStrip);
  const width = useGame(() => {
    const picture = typeof ui.screen === "function" ? ui.screen() : null;
    return picture ? picture.width / picture.scale : 1920;
  });
  // With no native override, leave room for the original picture on older builds.
  const clearance = !maskStrip.hidden && items.some((item) => item.equipped) ? STOCK_HEADGEAR_CLEARANCE : 0;
  const x = maskStrip.hidden
    ? (anchor?.x ?? D_PAD_X * (width / 1920)) - WIDTH / 2
    : D_PAD_X * (width / 1920 - 1) + clearance;
  const y = maskStrip.hidden ? (anchor?.y ?? 196) - (count ? CARD_SIZE + 8 : 22) / 2 : 149;
  return (
    <Box style={[s.hud, { translate: { x, y } }]}>
      {count === 0 ? (
        <Text style={s.empty}>No headgear available</Text>
      ) : (
        <Box style={s.strip}>
          {Array.from({ length: 2 * count + 1 }, (_, i) => i - count).map((offset) => {
            if (position === null && offset === 0) return null;
            if (count === 1 && (position === null ? offset !== 1 : offset !== 0)) return null;
            const index = position === null ? (offset > 0 ? offset - 1 : offset) : position + offset;
            const item = itemAt(index);
            if (!item) return null;
            // Repeat by carousel position so the cards slide through the centre when wrapping.
            const visible = Math.abs(offset) <= 1 && !(count === 2 && offset < 0 && position !== null);
            const opacity = visible ? (item.eligible ? 1 : 0.35) : 0;
            return (
              <Box
                key={index}
                style={[s.card, { translate: { x: offset * SPACING }, scale: offset === 0 ? 1 : 0.86, opacity }]}
              >
                <EquipmentIcon actor={item.actor} style={s.icon} />
              </Box>
            );
          })}
          <Box style={s.focus} />
        </Box>
      )}
    </Box>
  );
}
