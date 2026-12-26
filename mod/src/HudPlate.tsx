import { Box, Canvas, Text, measure, useGame } from "longshot/ui";
import type { Color } from "longshot/ui";
import { readHudInset } from "./hud-layout.ts";
import { PLATE_SCALES, PLATE_WIDTH, drawPlate, plateLayout } from "./plate.ts";
import type { PlateProps } from "./plate.ts";

// The System menu's medium display face, with even digit advances for changing times.
const numerals = (size: number) =>
  ({
    font: "game",
    fontWeight: 500,
    fontSize: size,
    fontVariantNumeric: "tabular",
    letterSpacing: size * 0.025,
    textWrapMode: "noWrap",
    flexShrink: 0,
    // The menu digits sit high in the font's line box. Centre the visible ink on the icon.
    translate: { y: size * 0.11 },
  }) as const;

const GOLD = ["#f7a507", "#ffb609", "#ffc607", "#ffd31c", "#ffdf42", "#ffe674", "#fff1a0"] as const;
const VALUE_SIZE = 23;
const DETAIL_SIZE = 15;
const GAP = 4;

function Readout({ props, scale }: { props: PlateProps; scale: number }) {
  const { value, detail } = props;
  const full = props.kind === "wallet" && props.full;
  const layout = plateLayout(props);
  // Leave the final 20 units of the fade clear even for a full 9999 / 9999 wallet.
  const available = PLATE_WIDTH - layout.readoutLeft - 20;
  const height = layout.height * scale;
  const left = layout.readoutLeft * scale;
  const width = available * scale;
  // Reserve the digits of a full wallet even at zero. A pickup never resizes the readout.
  const longest = props.kind === "wallet" && detail ? detail.slice(2) : value;
  const face = numerals(VALUE_SIZE);
  const primary = Math.max(measure(longest, face).width, measure(value, face).width);
  const secondary = detail ? GAP + measure(detail, numerals(DETAIL_SIZE)).width : 0;
  const unit = scale * Math.min(1, available / Math.max(1, primary + secondary));

  function line(color: Color, small: Color, dy: number) {
    return (
      <Box
        style={{
          position: "absolute",
          inset: { left: 0, top: dy },
          size: { width, height },
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "flexStart",
          gap: GAP * unit,
        }}
      >
        <Text style={{ ...numerals(VALUE_SIZE * unit), color }}>{value}</Text>
        {detail && <Text style={{ ...numerals(DETAIL_SIZE * unit), color: small }}>{detail}</Text>}
      </Box>
    );
  }

  return (
    <Box style={{ position: "absolute", inset: { left, top: 0 }, size: { width, height } }}>
      {line("#130a04ef", "#130a04ef", 1.3 * scale)}
      {full ? line("#ed9405", "#ed9405", 0) : line(layout.ink, layout.secondary, 0)}
      {/* Keep the full gold text behind its highlights so fractional HUD scales cannot open gaps. */}
      {full &&
        GOLD.map((color, i) => {
          const bottom = height / 2 + (3 - i) * 2.1 * unit;
          return (
            <Box
              key={color}
              style={{
                position: "absolute",
                inset: { left: 0, top: 0 },
                size: { width, height: bottom },
                overflow: "clip",
              }}
            >
              {line(color, color, 0)}
            </Box>
          );
        })}
    </Box>
  );
}

export function HudPlate(props: PlateProps) {
  const inset = useGame(readHudInset);
  const scale = PLATE_SCALES[props.size] ?? 1;
  const { height, iconX } = plateLayout(props);
  const size = { width: PLATE_WIDTH * scale, height: height * scale };
  // Scale Low-key around the icon so mixed sizes still line up in the left HUD stack.
  const shift = props.lowKey ? iconX * (1 - scale) : 0;
  const panel = (
    <Box style={{ size, translate: { x: shift } }}>
      <Canvas style={{ size }} onDraw={(d) => drawPlate(d, props, scale)} />
      <Readout props={props} scale={scale} />
    </Box>
  );
  // Symmetric padding also works when the player moves a plate to the right or centre.
  return inset ? <Box style={{ padding: { left: inset, right: inset } }}>{panel}</Box> : panel;
}
