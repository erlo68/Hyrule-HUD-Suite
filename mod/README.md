# Hyrule HUD Suite

A Longshot API port based on **PixelSage's Hyrule HUD mods**. It starts with the HUD of Time port and puts the supported
displays in one `.lsmod`. You can turn each display on or off in **Mods → Hyrule HUD Suite**.

| Project | In this release |
| --- | --- |
| [HUD of Time](https://github.com/pixel-sage-mods/hud-of-time) | Game clock with 12- and 24-hour formats, a sun or moon, and a background opacity slider. Starts on in 24-hour format. |
| [Always-On Rupee Counter](https://github.com/pixel-sage-mods/always-on-rupee-counter) | Current rupees and optional wallet limit, using the game's own rupee icons. Includes a background opacity slider and optional wallet upgrade colors. On by default. |
| [Hyrule Armory](https://github.com/pixel-sage-mods/hyrule-armory) | Equipped gear, Slingshot or arrow, and selected spell under the D-pad, with a carousel for each category. The idle display starts on. |
| [Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade) | D-pad headgear carousel for shop masks and the Lens of Truth once obtained. |
| [Hyrule Magic](https://github.com/pixel-sage-mods/hyrule-magic) | Infinite Magic with native refill. Starts off. |

The clock stacks above the wallet at the bottom left. Both panels hide in the pause menu and return in the same
order. Reposition these two panels through **Mods → HUD layout**. Armory and Masquerade follow the game's D-pad
icon positions when available, including when switching between 16:9 and 21:9.

The suite moves the native Echo Gem indicator just to the right of Navi, leaving the space below the D-pad for
Armory. Longshot applies the layout patch at startup, so the Gem stays there even with Armory off. If another mod
changes the same player HUD layout, check the mod load order.

This development version targets Longshot Nightly **1725**. The Armory idle display needs `game.flags.text`. Boots
controls require Longshot's boots assignment and wear APIs, and Infinite Magic requires the native refill API.

On supported builds, Armory hides the original boots picture while it controls the assigned boots, even with its
idle display off. Masquerade hides the mask or Lens picture while its carousel or preview is open. Closing
Masquerade or turning off Armory boots controls restores the corresponding picture. Builds without D-pad HUD
support keep both stock icons and the previous width-based positions for Armory and Masquerade.

The clock and wallet backgrounds start at 60% opacity. The sliders range from 0% (icons and text only) to 100% (the original plate).

## Permissions

Longshot asks for all eight required permissions together before the suite starts. The suite reads only the
HUD layout setting from the widescreen mod through `settings.read`. Accept the prompt to enable the
suite. Longshot keeps those grants in the same profile until they are cleared, such as when a local package replacement
changes the mod's contents.

## Controls

Display and browser shortcuts start unbound. Set them in **Mod Settings** or **Mods → Keybinds**, where Longshot marks
shared keys and chords, including conflicts with the base controls. The suite disables duplicate bindings for its
own shortcuts. Release the shared input before using the other binding on that row. Ordinary controller shortcuts leave the
buttons available to the game.

If a shortcut includes a carousel hold button, the suite ignores held inputs on that shortcut row, including a held
keyboard key. Longshot only distinguishes a key tap that begins and ends between frames. The carousel still handles
the mapped D-pad tap and hold. For reliable keyboard input, choose a different controller binding or clear it.
Clearing it on **Equip Slingshot or bow** also removes the shared tap.

Carousel hold controls start enabled. Change **Enable carousel hold controls** in Hyrule HUD Suite's Mod Settings or under **Mods → Commands**.
Use **Masquerade hold button** or **Armory hold button** to change or disable that hold.
You can switch items as soon as the carousel starts opening. Release any trigger you were already holding or centre
the right stick before using it again.

Turn off **Show Armory while idle** to hide the entire Armory display between holds. You can toggle the idle display with its own optional shortcut.
An idle category with no selection shows one owned option in a dimmed card. Sword and shield slots keep their empty marker when the optional unequip slots are enabled.

- **D-pad Up** toggles the assigned mask or Lens when tapped. Hold it for 200 ms to open the animated Masquerade
  carousel near the D-pad HUD. Use **LT / RT** to browse headgear and release Up to assign the selection and restore
  the triggers. Nightly 1725 dims shop masks until borrowed. On builds that let you assign a mask without borrowing
  it, the preview shows **Unlocked**. **In inventory** means you carry the mask. A build with Lens support in the
  accessory API can assign the Lens from Masquerade.
- **Equip Slingshot or bow** defaults to **D-pad Down** and has its own keyboard or controller binding. A tap equips
  Child Link’s Slingshot or Adult Link’s bow with the saved arrow type when there is ammunition. The bow defaults to normal arrows.
  The bottom slot shows the Slingshot as soon as Child Link obtains it, even with a spell selected. When the ranged shortcut
  shares the Down hold and the ranged weapon is unavailable, the tap reaches the game unless Armory has a working control
  for the assigned boots. Hold the Armory button for 200 ms to
  expand the HUD. The **right stick** selects swords on the left, tunics above, shields on the right, and the Slingshot
  or arrows below. Click **R3** to cycle fairy magic in the center.
  The square cards grow as space allows, available gear stacks outward, and magic shows one spell.
  Armory remembers Adult Link’s last arrow and each age’s last spell for the loaded save. The game uses one shared Quick Select slot.
  Return the stick to neutral between flicks. Each valid step equips its choice. Releasing Down
  shrinks the cards and restores normal camera and R3 input. The left stick remains available for movement.
- **Armory boots controls** starts enabled on compatible builds. The default buttons are **LT** for Hover Boots and **RT** for Iron Boots
  while Armory is open. The acquired pairs appear at the top left and right, respectively, and shrink with the idle HUD. Press the same trigger
  again to take that pair off. Its icon dims and the native assignment is preserved. Release Armory's hold button
  to restore the controller's usual bindings. Reassign either button in Mod Settings. Armory shows the chosen
  buttons beside the Boots cards while open. A binding shared by both pairs or with the Armory hold button is inactive.

Armory shows unlocked gear. It dims and skips gear that Link cannot use at the moment,
such as age-restricted equipment or ranged gear when ammunition runs out. With native Armory holds active, the bow,
arrows and fairy spells are hidden in the original wheel. The original entries are available again while another mod
has exclusive control of the controller.

Enable **Armory unequip slots** to add an **Unequip** choice to swords and shields. Flick through the group
to clear that equipment slot. The idle HUD shows a minus sign in the cleared slot. Armory refreshes its gear
when Link changes age.

The carousel uses the stock game’s equipment actor IDs. Mods that replace those actors share their existing
slots. Equipment added under new actor IDs needs explicit carousel support.

On builds with hold support but without the native equipment APIs, the hold controls can browse equipment and headgear as
previews. **Infinite Magic** uses the game's refill when Link has acquired magic. [Longshot PR #3624](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3624)

## Carousel previews

Open **Armory carousel** or **Masquerade carousel** from **Mods → Commands** during play, or assign each its own
opener in the suite's Mod Settings. The carousel switches default to on, and their shortcuts start unbound. The
Previous and Next cards wrap around. Armory shows tabs for groups with unlocked gear. Close with Esc or B.

Armory reads your inventory. Masquerade shows the masks unlocked by the Happy Mask Shop quest and the Lens once obtained.

## Testing and packaging

Run these commands from this directory using a build with Longshot's mod tools.

```text
Longshot.exe mod check --types
Longshot.exe mod format --check
Longshot.exe mod test
Longshot.exe mod pack
```

Turn off the standalone HUD of Time and any original HUD packages with overlapping displays when testing the suite.

For an index release, host the source in a standalone repository and point the manifest's `sourceCode` to it. The
manifest's owner prefix must match an account or organisation authorized to submit the mod. Pin a commit or a hosted
`.lsmod` and its content hash in `mods/<owner>/<name>.toml`. A Big Bean approves the first listing. See the
[LongshotMods submission guide](https://git.magicbean.dev/MagicBeanDev/LongshotMods#what-is-checked).

## Credit and licence

Original projects by **PixelSage**. Infinite Magic is based on the magic implementation in **MelianLuthien's
Wayfarer**. See [NOTICE.md](NOTICE.md) for source and release links. The suite's port code is GPL-3.0-or-later
([LICENSE](LICENSE)). PixelSage's original MIT notice is retained in [LICENSE-PIXELSAGE](LICENSE-PIXELSAGE).
