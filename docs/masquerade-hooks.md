# Masquerade and the Lens of Truth

Hyrule HUD Suite ports [PixelSage’s Hyrule Masquerade](https://github.com/pixel-sage-mods/hyrule-masquerade). **Full switching requires a build containing [Longshot PR #4377](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/4377).** The existing accessory API handles both the assigned item and its worn state.

## What changes with the hooks

Hold **D-pad Up** and use **LT / RT** to browse the cards. Release Up to assign a highlighted item, then tap Up to toggle it. Both ages can use the Lens once Link owns it. Discovering it alone is insufficient.

The shop lends one mask at a time. A mask can be eligible through its pouch count, acquisition flag or a confirmed loan in the trading sequence. Paying off the Bunny Hood unlocks the full set. Assigning a different mask leaves the current loan, shop step and rupees intact. The mod never removes or grants a mask to switch it.

## Earlier builds

On Nightly 1725, Longshot can assign a carried mask but rejects other unlocked masks outside the pouch and the Lens. The carousel still lets you browse dimmed cards. Releasing Up over one shows a hint and keeps your current assignment. Use the pause menu for the Lens or the Happy Mask Shop to change your loan.

## How to verify on a disposable profile

1. Start with a borrowed mask, a previously acquired mask and the owned Lens. Record the shop step, rupees and loan.
2. Hold Up, cycle both ways and release on a different unlocked mask. Confirm that tapping Up toggles it. Repeat with the Lens and check that the carousel wraps from the Lens to Keaton and back.
3. Save and reload. The selected headgear should persist while your original loan, shop step and rupees remain unchanged.
4. Repeat with the other age. On a fresh save, locked masks and an unowned Lens must stay unavailable.
