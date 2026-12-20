# Hyrule HUD Suite

Change gear, swap masks and check the time without opening the pause menu. Hyrule HUD Suite brings five of **PixelSage’s** mods to Longshot in one package. Turn each feature on or off independently.

[Download the latest release](https://github.com/erlo68/Hyrule-HUD-Suite/releases/latest) · [PixelSage’s original repositories](https://github.com/pixel-sage-mods) · [Credits and licences](mod/NOTICE.md)

![Adult Link’s HUD while idle, with Masquerade open, and with Armory open showing Hover Boots on the left and Iron Boots on the right](docs/images/adult-carousels.png)

**Hold D-pad Down** to change gear or toggle boots. **Hold D-pad Up** to browse masks and the Lens of Truth. Tap Down for the Slingshot or bow, or tap Up to toggle your assigned mask or Lens.

## Install

**0.8.11 prerelease.** To equip the Lens of Truth and switch between unlocked masks without changing your loan, use a build containing [Longshot PR #4377](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/4377). Earlier builds show a hint for unsupported choices.

1. Download the `.lsmod` from **Releases** and add it through the Longshot Launcher’s **Mods** page.
2. Enable **Hyrule HUD Suite** and accept the permissions prompt. This revision adds `settings.read` for Longshot’s **HUD layout** setting.
3. In the game, open **Insert → Mods → Hyrule HUD Suite** to customise the displays and controls.

If you still have the earlier local build under `magicbean/hyrule-hud-suite`, disable it before enabling `erlo68/hyrule-hud-suite`.

## Features

| Module | What it does |
| --- | --- |
| **HUD of Time** | Shows the in-game time with a sun or moon. Choose 12- or 24-hour time. |
| **Always-On Rupee Counter** | Shows your balance beside the game’s rupee icon. Add the wallet limit and change the icon colour with each wallet upgrade. |
| **Hyrule Armory** | Shows gear below the D-pad and expands when you hold Down. Cycle swords, shields, tunics, arrows and fairy magic. Adult Link can toggle Hover Boots and Iron Boots directly. Child Link gets a Slingshot shortcut. |
| **Hyrule Masquerade** | Browse masks as you unlock them at the Happy Mask Shop. The Lens of Truth joins the carousel once you obtain it. |
| **Infinite Magic** | Keeps the magic meter full once you acquire it. Off by default. |

The clock starts in 24-hour format above the rupee counter. Each background has its own opacity slider, set to 60% by default. Set it to 0% to keep only the icon and text. Move the panels in **Mods → HUD layout**. Their order stays the same after pausing.

![The clock above the rupee counter, showing 10:44 and 242 of 500 rupees](docs/images/clock-and-wallet.png)

## Armory controls

![Hold D-pad Down for Armory. Flick the right stick for gear, press R3 for magic, LT for Hover Boots or RT for Iron Boots. Tap Down to equip the Slingshot or bow.](docs/images/armory-controls.svg)

**Hold D-pad Down** for about 200 ms to expand Armory. You can keep moving with the left stick. Release Down to return the camera, right stick and triggers to their usual controls.

| While holding Down | Action |
| --- | --- |
| Flick the right stick **up** | Cycle tunics |
| Flick **left** or **right** | Cycle swords on the left or shields on the right |
| Flick **down** | Select Child Link’s Slingshot or cycle Adult Link’s normal, fire, ice and light arrows |
| Press the right stick **in (R3)** | Cycle fairy spells |
| Press **LT** or **RT** as Adult Link | Toggle Hover Boots on the left or Iron Boots on the right |

Each flick equips the selection. Let the stick return to centre between flicks. Armory refreshes when Link changes age, hides locked gear and skips dimmed items that Link cannot use.

### Boots controls

While Armory is open, press **LT** to put on Hover Boots or **RT** to put on Iron Boots. Press the same trigger again to take that pair off. You can switch straight from one pair to the other. The game remembers the assigned pair even when you take it off.

Each pair you own stays in its upper corner, including on the smaller idle HUD. A dimmed pair is off. The button next to each pair shows your current binding while Armory is open.

In **Mod Settings**, use **Toggle Hover Boots in Armory** and **Toggle Iron Boots in Armory** to rebind the buttons. Pick two different buttons and keep the Armory hold button free. Conflicting boot bindings are ignored. Turning off **Armory boots controls** restores the game’s D-pad boots icon.

### Back to the Slingshot or bow

**Tap D-pad Down** after using a spell to equip Child Link’s Slingshot or Adult Link’s bow. The bottom slot keeps showing the Slingshot once Child Link owns it, even with a spell selected. The bow uses the last arrow type you chose, starting with normal arrows. You don’t have to cycle through them again. Both shortcuts require ammunition.

You can rebind **Equip Slingshot or bow** separately. If the shortcut shares Down with Armory and you can’t use the ranged item, the tap passes through to the game unless Armory can toggle the assigned boots.

![Child Link’s idle equipment HUD and the expanded Armory when D-pad Down is held](docs/images/armory-child.png)

### Idle HUD and item wheel

- Armory stays directly under the D-pad. The suite moves the native **Echo Gem** indicator just to the right of Navi, even when Armory is off. This layout change applies at game startup. Other mods that edit the same player HUD layout can take precedence.
- Turn off **Show Armory while idle** to see gear only while holding Down. Otherwise, each slot shows your current selection or a dimmed item you own. Armory remembers the last spell for each age.
- Enable **Armory unequip slots** to put away a sword or shield. A minus sign marks the empty slot.
- While Armory controls are active, the **LB / RB** wheel leaves out the bow, arrows and fairy spells. Bottles stay available. If another mod takes exclusive control of the controller, the original entries return.

## Masquerade controls

![Hold D-pad Up, browse masks and the Lens of Truth with LT or RT, then release Up to assign your selection](docs/images/masquerade-controls.svg)

**Tap D-pad Up** to toggle the assigned mask or Lens. **Hold Up** and press **LT / RT** to browse the masks unlocked by shop progress, masks you previously acquired, your current assignment and the owned Lens. **Release Up** to assign a highlighted item that Longshot supports. The triggers return to normal when the carousel closes.

Dimmed cards can be browsed. On Nightly 1725, use the pause menu to assign the Lens and the Happy Mask Shop to change your loan. Releasing Up on a dimmed card shows a hint and keeps your current assignment. See [Masquerade support and reproduction steps](docs/masquerade-hooks.md).

## Mod Settings

Open **Insert → Mods → Hyrule HUD Suite** to change the displays, opacity, equipment options and hold buttons. The idle HUD, hold controls and boot controls start enabled. **Mods → Keybinds** flags shared keys and chords. The suite ignores duplicate shortcuts. Release the shared key or chord before using the other binding on that row.

If a shortcut includes a carousel’s D-pad hold, Longshot reports the controller button and a held keyboard key as the same action. The suite ignores both on that shortcut row, even after a controller remap. A keyboard tap only gets through if you press and release it between game frames. For reliable keyboard use, clear the controller field or choose a button outside the carousel holds. Clearing the controller field for **Equip Slingshot or bow** also removes the shared tap.

Both carousels accept new inputs as soon as they start opening. If the right stick was already moving the camera, centre it before flicking it to switch gear.

![Hyrule HUD Suite Mod Settings showing the module switches, time format, opacity sliders and carousel options](docs/images/mod-settings.png)

Open **Armory carousel** or **Masquerade carousel** in **Mods → Commands** for a preview. You can bind a separate shortcut for each preview. Use the hold controls during play to equip items.

## Compatibility

This prerelease was tested on Nightly **1725** and a Windows build with [Longshot PR #4377](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/4377). On ultrawide screens, **HUD layout → Middle 16:9** keeps the clock, wallet and gear in the central area even with **Ultrawide menus → Extended**. The suite hides its HUD and releases its carousel controls in the Hall of Fallen Foes.

Armory hides the original boots icon while it controls the assigned boots, even with its idle display off. Masquerade hides the mask or Lens icon only while open. Disabling either feature restores the corresponding icon without changing Link’s equipment.

Older builds may keep the original icons and placement. Equipping boots and assigning the Lens require Longshot’s native boots and accessory APIs. On builds with hold support but without equipment APIs, the carousels can still work as previews. Infinite Magic requires the native refill API. Armory supports stock equipment and mods that replace existing item IDs.

## Credits

**PixelSage** created the original [HUD of Time](https://github.com/pixel-sage-mods/hud-of-time), [Always-On Rupee Counter](https://github.com/pixel-sage-mods/always-on-rupee-counter), [Hyrule Armory](https://github.com/pixel-sage-mods/hyrule-armory), [Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade), and [Hyrule Magic](https://github.com/pixel-sage-mods/hyrule-magic). The original Infinite Magic implementation credits **MelianLuthien’s Wayfarer**.

This Longshot port is GPL-3.0-or-later. The [full credits](mod/NOTICE.md), [port licence](LICENSE), and [PixelSage MIT notice](mod/LICENSE-PIXELSAGE) are included.

## Develop

The mod lives in [`mod/`](mod/). With the Longshot builder on your PATH, run these commands from the repository root.

```text
cd mod
Longshot.exe mod check --types
Longshot.exe mod format --check
Longshot.exe mod test
Longshot.exe mod pack
```
