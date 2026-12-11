# Hyrule HUD Suite

Five HUD and equipment features for Longshot, based on the original mods by **PixelSage**. The suite uses Longshot’s native equipment, Quick Select, and magic APIs.

[Download the latest release](https://github.com/erlo68/Hyrule-HUD-Suite/releases/latest) · [PixelSage’s original repositories](https://github.com/pixel-sage-mods) · [Credits and licences](mod/NOTICE.md)

## Install

1. Download the `.lsmod` from **Releases** and add it through the Longshot Launcher’s **Mods** page.
2. Enable **Hyrule HUD Suite** and accept Longshot’s grouped seven-permission prompt.
3. In the game, open **Insert → Mods → Hyrule HUD Suite** to customise the displays and controls.

The clock starts in 24-hour format, and the wallet shows the balance and capacity. Both backgrounds start at 60% opacity. The idle Armory display and D-pad carousel controls start on. Unequip slots and Infinite Magic start off.

If you have the earlier local build under `magicbean/hyrule-hud-suite`, disable it before enabling this release. The hosted release uses the `erlo68/hyrule-hud-suite` ID.

The full feature set was tested on Longshot Nightly **1421**. On builds without the native equipment APIs, the carousels work as previews. Infinite Magic requires Longshot’s native refill API.

## Features

| Module | What it does |
| --- | --- |
| **HUD of Time** | Shows the in-game time in 12- or 24-hour format, with a sun or moon. Its background fades independently from 0% to 100%. |
| **Always-On Rupee Counter** | Shows current rupees with an optional wallet capacity. Uses the game’s wallet-tier rupee artwork, with optional upgrade colors and its own background opacity slider. |
| **Hyrule Armory** | Shows equipped swords, tunics, and shields alongside the last fairy spell and either Child Link’s Slingshot or Adult Link’s saved arrow. The HUD expands into directional stacks and refreshes when Link changes age. Only unlocked gear appears. Owned but unusable gear is dimmed and skipped. Optional **Unequip** cards clear the sword or shield and leave a minus sign on the idle HUD. |
| **Hyrule Masquerade** | Opens an animated mask carousel beside the D-pad’s existing mask icon while you hold Up. The Happy Mask Shop quest determines which masks appear. Unborrowed masks are dimmed. Between holds, the original D-pad slot shows the assigned mask. |
| **Infinite Magic** | Uses the game’s native refill to maintain Link’s magic after a meter has been acquired. Turn it on separately in Mod Settings. |

The clock stays above the rupee counter after pausing or toggling either display. Reposition the HUD panels in **Mods → HUD layout**. Armory supports stock equipment and mods that replace its stock item IDs.

![HUD of Time and the rupee count stacked at the bottom left, with a transparent background](docs/images/clock-and-wallet.png)

## Armory controls

![Diagram showing how holding D-pad Down opens Armory, the right-stick directions, R3 for magic, and tapping D-pad Down to equip the Slingshot or bow](docs/images/armory-controls.svg)

**Hold D-pad Down** for about 200 ms to open Armory. Flick the **right stick** up for tunics, left for swords, right for shields, or down for the Slingshot or arrows. **Click the right stick in (R3)** to cycle fairy spells. Return the stick to neutral between flicks. Each step equips its selection. Release the D-pad to restore normal camera and R3 controls.

**Tap D-pad Down** to equip the Slingshot as Child Link. Once you obtain it, the bottom slot keeps showing it even while a fairy spell is selected. As Adult Link, the same tap equips the bow with your saved arrow type, or normal arrows if you haven’t picked one yet. Both shortcuts require ammunition. You can rebind **Equip Slingshot or bow** separately.

Armory remembers Adult Link’s last arrow and each age’s last fairy spell. It hides bow, arrow, and fairy spell entries from the original **LB / RB** wheel while Armory holds are active. If another mod takes exclusive control of the controller, those stock entries return until Armory can accept input again. Other wheel items, including bottles, stay available.

![Child Link’s idle equipment HUD and the expanded Armory when D-pad Down is held](docs/images/armory-child.png)

## Masquerade controls

![Diagram showing how to hold D-pad Up, browse with LT and RT, and release Up to assign the selected mask](docs/images/masquerade-controls.svg)

Tap **D-pad Up** to toggle the assigned mask as usual. **Hold Up** to open the carousel, use **LT / RT** to browse the available masks, and **release Up** to assign the highlighted one. The triggers return to their normal bindings when the carousel closes.

![Adult Link’s idle HUD, the open Masquerade carousel, and the expanded Armory with fairy magic and a fire arrow](docs/images/adult-carousels.png)

## Mod Settings

Open **Insert → Mods → Hyrule HUD Suite** to configure the displays, opacity, equipment options, and hold directions. The three display toggles, both carousel browsers, and the Slingshot and bow shortcut have configurable bindings. **Mods → Keybinds** shows shared keys and chords. When two suite bindings conflict, the other key or chord for each shortcut stays active.

![Hyrule HUD Suite Mod Settings showing the module switches, time format, opacity sliders, and carousel options](docs/images/mod-settings.png)

The **Armory carousel** and **Masquerade carousel** commands open browsable previews in **Mods → Commands**. You can assign each preview its own opener. The previews show available equipment and masks. Use the D-pad holds to equip them.

## Credits

**PixelSage** created the original [HUD of Time](https://github.com/pixel-sage-mods/hud-of-time), [Always-On Rupee Counter](https://github.com/pixel-sage-mods/always-on-rupee-counter), [Hyrule Armory](https://github.com/pixel-sage-mods/hyrule-armory), [Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade), and [Hyrule Magic](https://github.com/pixel-sage-mods/hyrule-magic). The original Infinite Magic implementation credits **MelianLuthien’s Wayfarer**.

This Longshot port is GPL-3.0-or-later. The [full credits](mod/NOTICE.md), [port licence](LICENSE), and [PixelSage MIT notice](mod/LICENSE-PIXELSAGE) are included.

## Develop

The mod lives in [`mod/`](mod/). With the Longshot builder on your PATH, run:

```text
Longshot.exe mod check mod --types
Longshot.exe mod format mod --check
Longshot.exe mod test mod
Longshot.exe mod pack mod
```
