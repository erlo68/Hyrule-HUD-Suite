# Hyrule HUD Suite

A Longshot API port based on **PixelSage's Hyrule HUD mods**. It starts with the HUD of Time port and puts the supported
displays in one `.lsmod`. You can turn each display on or off in **Mods → Hyrule HUD Suite**.

| Project | In this release |
| --- | --- |
| [HUD of Time](https://github.com/pixel-sage-mods/hud-of-time) | Game clock with 12- and 24-hour formats, a sun or moon, and a background opacity slider. Starts on in 24-hour format. |
| [Always-On Rupee Counter](https://github.com/pixel-sage-mods/always-on-rupee-counter) | Current rupees and optional wallet limit, using the game's own rupee icons. Includes a background opacity slider and optional wallet upgrade colors. On by default. |
| [Hyrule Armory](https://github.com/pixel-sage-mods/hyrule-armory) | Equipped gear, Slingshot or arrow, and selected spell under the D-pad, with a carousel for each category. The idle display starts on. |
| [Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade) | D-pad mask carousel that follows Happy Mask Shop progress. |
| [Hyrule Magic](https://github.com/pixel-sage-mods/hyrule-magic) | Infinite Magic with native refill. Starts off. |

The supported displays use Longshot's HUD layout. The clock stacks above the wallet at the bottom left. Both panels
hide in the pause menu and return in the same order. The player can reposition the displays through **Mods → HUD layout**.
The Armory idle display needs a Longshot build with `game.flags.text`.

The clock and wallet backgrounds start at 60% opacity. The sliders range from 0% (icons and text only) to 100% (the original plate).

## Permissions

Longshot asks for all seven required permissions together before the suite starts. Accept that prompt to enable the
suite. Longshot keeps those grants in the same profile until they are cleared, such as when a local package replacement
changes the mod's contents.

## Controls

Each display has an optional keyboard or controller shortcut in **Mod Settings**. All shortcuts start unbound.
Set shortcuts in the suite's settings or in **Mods → Keybinds**. Longshot marks shared keys and controller chords there, including conflicts with
the base controls. The suite leaves a conflicting key or chord inactive until you resolve the conflict. Each
shortcut can still use its other binding. Ordinary controller shortcuts leave the buttons available to the game.

Carousel hold controls start enabled. Change **Enable carousel hold controls** in Hyrule HUD Suite's Mod Settings or under **Mods → Commands**.
Use **Masquerade hold button** or **Armory hold button** to change the D-pad direction or turn that hold off.

Turn off **Show Armory while idle** to hide the entire Armory display between holds. Tapping the Armory button
still equips the Slingshot or bow. You can toggle the idle display with its own optional shortcut.

- **D-pad Up** still toggles the assigned mask when tapped. Hold it for 200 ms to open the animated Masquerade
  carousel near the D-pad HUD. On current Longshot builds it sits beside the existing mask icon when one is assigned.
  Use **LT / RT** to slide between carried masks. Masks unlocked at the shop are dimmed
  until borrowed. Release Up to equip the chosen mask, restore the triggers, and return to the game's single equipped-mask icon.
- **Equip Slingshot or bow** defaults to **D-pad Down** and has its own keyboard or controller binding. A tap equips
  Child Link’s Slingshot or Adult Link’s bow with the saved arrow type. The bow defaults to normal arrows. The bottom slot
  shows the Slingshot as soon as Child Link obtains it, even with a spell selected. Hold the Armory button for 200 ms to
  expand the HUD. The **right stick** selects swords on the left, tunics above, shields on the right, and the Slingshot
  or arrows below. Click **R3** to cycle fairy magic in the center.
  The square cards grow to twice their idle size, available gear stacks outward, and magic shows one spell.
  Armory remembers Adult Link’s last arrow and each age’s last spell for the loaded save. The game uses one shared Quick Select slot.
  Return the stick to neutral between flicks. Each valid step equips its choice. Releasing Down
  shrinks the cards and restores normal camera and R3 input. The left stick remains available for movement.

Armory shows unlocked gear. It dims and skips gear that Link cannot use at the moment,
such as age-restricted equipment or ranged gear when ammunition runs out. With native Armory holds active, the bow,
arrows and fairy spells are hidden in the original wheel. The original entries are available again while another mod
has exclusive control of the controller.

Enable **Armory unequip slots** to add an **Unequip** choice to swords and shields. Flick through the group
to clear that equipment slot. The idle HUD shows a minus sign in the cleared slot. Armory refreshes its gear
when Link changes age.

The carousel uses the stock game’s equipment actor IDs. Mods that replace those actors share their existing
slots. Equipment added under new actor IDs needs explicit carousel support.

Native assignments and magic refill require the hooks in [Longshot PR #3624](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3624).
On builds without those hooks, the hold controls browse equipment and masks. **Infinite Magic** uses the game's native
refill when Link has acquired magic.

## Carousel previews

Open **Armory carousel** or **Masquerade carousel** from **Mods → Commands** during play, or assign each its own
opener in the suite's Mod Settings. Both carousel switches default to on, and their shortcuts start unbound. The
Previous and Next cards wrap around. Armory shows tabs for groups with unlocked gear. Close with Esc or B.

Armory reads your inventory. Masquerade shows the masks unlocked by the Happy Mask Shop quest.
The browser previews masks and gear without equipping them.

## Testing and packaging

From this directory, in a build with Longshot's mod tools:

```text
Longshot.exe mod test
Longshot.exe mod check --types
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
