# Hyrule HUD Suite

Change gear, swap masks and check the time without opening the pause menu. Hyrule HUD Suite brings five of **PixelSage’s** mods to Longshot in one package. Turn each feature on or off independently.

[Published releases](https://github.com/erlo68/Hyrule-HUD-Suite/releases) · [PixelSage’s original repositories](https://github.com/pixel-sage-mods) · [Credits and licences](mod/NOTICE.md)

![Adult Link’s HUD while idle, with Masquerade open, and with Armory open showing Hover Boots on the left and Iron Boots on the right](docs/images/adult-carousels.png)

**Hold D-pad Down** to change gear or toggle boots. **Hold D-pad Up** to browse masks and the Lens of Truth. Tap Down for the Slingshot or bow, or tap Up to toggle your assigned mask or Lens.

## Install

**[Download Hyrule HUD Suite 0.8.12](https://github.com/erlo68/Hyrule-HUD-Suite/releases/download/v0.8.12/erlo68.hyrule-hud-suite_0.8.12.lsmod)** or find **Hyrule HUD Suite** in Longshot’s mod browser. Check the version shown in the browser if you want the new clock, wallet and grouped settings.

1. If you downloaded the file, choose **Mods → Add mods → Add a file** and select the intact `.lsmod`. You can also install from the browser.
2. Enable **Hyrule HUD Suite** and accept the permissions prompt. The suite uses `settings.read` to follow Longshot’s **HUD layout** setting and `storage` to remember the wallet upgrade separately for each save.
3. In the game, open **Insert → Mods → Hyrule HUD Suite** to customise the displays and controls.

If you still have the earlier local build under `magicbean/hyrule-hud-suite`, disable it before enabling `erlo68/hyrule-hud-suite`.

## Features

| Module | What it does |
| --- | --- |
| **HUD of Time** | Shows the in-game time with a sun or moon. Choose 12- or 24-hour time. |
| **Always-On Rupee Counter** | Shows your balance beside a faceted gem. Add the wallet limit and change the gem colour with each wallet upgrade. The numbers turn gold when the wallet is full. |
| **Hyrule Armory** | Shows gear below the D-pad and expands when you hold Down. Cycle swords, shields, tunics, arrows and fairy magic. Adult Link can toggle Hover Boots and Iron Boots directly. Child Link gets a Slingshot shortcut. |
| **Hyrule Masquerade** | Browse masks as you unlock them at the Happy Mask Shop. The Lens of Truth joins the carousel once you obtain it. |
| **Infinite Magic** | Keeps the magic meter full once you acquire it. Off by default. |

The clock starts in 24-hour format above the rupee counter. Choose **Clock style** and **Rupee counter style** independently. **Fancy** (default) adds gold frames and a brushstroke background. **Low-key** puts the unframed icons on a slim, rounded strip. For a minimal wallet, pair Low-key with **Rupee display → Current Only**.

Each display has its own size and background opacity. Both start at Medium and 60% opacity. Set opacity to 0% to keep only the icon and text. Move the panels in **Mods → HUD layout**. Their order stays the same after pausing.

On builds with `ui.hud.underGameHud`, the game's location name fades in over both panels. Older builds, including Nightly 1959, place the panels above the name.

![Low-key on the left and Fancy on the right, each showing the moon, time and a blue rupee with 346 of 500 rupees](docs/images/clock-and-wallet.png)

### Giant’s Wallet

Load your save and open **Rupee Counter → 9,999-rupee Giant's Wallet**. This optional setting raises the limit from 1,000 to 9,999 once you obtain the Giant’s Wallet. It starts off for each save and works even when the counter is hidden. You keep your current balance. The smaller wallets keep their normal limits.

To switch back, spend down to 1,000 rupees or less and turn off the setting. The limit returns to 1,000 when play resumes, even if you saved while paused and reloaded. If you plan to remove the suite, wait for the limit to return to 1,000 and save again first.

The pause menu's live rupee total shows the active limit. The item's original description still lists 1,000.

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

You can browse dimmed cards. Releasing Up on one shows a hint and keeps your current assignment. On older builds without the mask and Lens hooks, use the pause menu to assign the Lens and the Happy Mask Shop to change your loan. See [Masquerade support and reproduction steps](docs/masquerade-hooks.md).

## Mod Settings

Open **Insert → Mods → Hyrule HUD Suite** and expand the section you want. **Shared Controls** starts open. Its switch enables the hold buttons for both carousels. Each feature keeps its shortcuts alongside its settings.

| Section | What you can change |
| --- | --- |
| **HUD of Time** | Clock visibility, time format, style, size, background opacity and toggle shortcut |
| **Rupee Counter** | Balance and wallet limit, optional 9,999-rupee Giant’s Wallet, gem colours, style, size, background opacity and toggle shortcut |
| **Armory** | Carousel, idle display, unequip slots, hold button, Slingshot or bow shortcut and browser shortcut |
| **Armory Boots** | Boot controls and separate buttons for Hover Boots and Iron Boots |
| **Masquerade** | Mask and Lens carousel, hold button and browser shortcut |
| **Infinite Magic** | Automatic refill of an acquired magic meter |

The idle HUD, hold controls and boot controls start enabled. **Mods → Keybinds** flags shared keys and chords. The suite ignores duplicate shortcuts. Release the shared key or chord before using the other binding on that row.

If a shortcut includes a carousel’s D-pad hold, Longshot reports the controller button and a held keyboard key as the same action. The suite ignores both on that shortcut row, even after a controller remap. A keyboard tap only gets through if you press and release it between game frames. For reliable keyboard use, clear the controller field or choose a button outside the carousel holds. Clearing the controller field for **Equip Slingshot or bow** also removes the shared tap.

Both carousels accept new inputs as soon as they start opening. If the right stick was already moving the camera, centre it before flicking it to switch gear.

![Hyrule HUD Suite 0.8.12 settings with all seven feature sections collapsed](docs/images/mod-settings.png)

The screenshot predates the wallet reset fix. The current build requests nine permissions together, including `storage`.

Open **Armory carousel** or **Masquerade carousel** in **Mods → Commands** for a preview. You can bind a separate shortcut for each preview. Use the hold controls during play to equip items.

## Compatibility

**0.8.12 works with or without the HUD layering hook.** On builds with `ui.hud.underGameHud`, area names appear in front of the clock and rupee counter. On other builds the displays use the usual HUD layer and can briefly cover an area name. You can install the suite now without waiting for the hook.

On ultrawide screens, **HUD layout → Middle 16:9** keeps the clock, wallet and gear in the central area even with **Ultrawide menus → Extended**. The suite hides its HUD and releases its carousel controls in the Hall of Fallen Foes.

The release passed all 69 mod tests with the **Windows Nightly 1959** tools and a separate Longshot build with the hook. In-game checks covered both draw orders, ultrawide placement and restoring the wallet limit after a paused save and restart. [Longshot’s accessory support](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/4377) lets Masquerade assign the Lens of Truth and switch between unlocked masks without changing your loan.

Armory hides the original boots icon while it controls the assigned boots, even with its idle display off. Masquerade hides the mask or Lens icon only while open. Disabling either feature restores the corresponding icon without changing Link’s equipment.

Older builds may keep the original icons and placement. Equipping boots and assigning the Lens require Longshot’s native boots and accessory APIs. On builds with hold support but without equipment APIs, the carousels can still work as previews. Infinite Magic requires the native refill API. Armory supports stock equipment and mods that replace existing item IDs.

## Credits

**PixelSage** created the original [HUD of Time](https://github.com/pixel-sage-mods/hud-of-time), [Always-On Rupee Counter](https://github.com/pixel-sage-mods/always-on-rupee-counter), [Hyrule Armory](https://github.com/pixel-sage-mods/hyrule-armory), [Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade), and [Hyrule Magic](https://github.com/pixel-sage-mods/hyrule-magic). The original Infinite Magic implementation credits **MelianLuthien’s Wayfarer**.

This Longshot port is GPL-3.0-or-later. The [full credits](mod/NOTICE.md), [port licence](LICENSE), and [PixelSage MIT notice](mod/LICENSE-PIXELSAGE) are included.

## Develop

The mod lives in [`mod/`](mod/). [Set up the widescreen test fixture](mod/README.md#testing-and-packaging), put the Longshot builder on your PATH and run these commands from the repository root.

```text
cd mod
Longshot.exe mod check --types
Longshot.exe mod format --check
Longshot.exe mod test
Longshot.exe mod pack
```
