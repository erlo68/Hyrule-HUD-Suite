# Longshot hooks needed for Hyrule HUD Suite

Hyrule HUD Suite ports PixelSage's HUD mods. The suite uses Longshot's public APIs for the clock, wallet, HUD layout,
controller routing, and native equipment. The equipment and Quick Select APIs landed in
[Longshot PR #3624](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3624), and boots assignment and wear landed in
[Longshot PR #3967](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3967).
`items.held()` reads inventory counts, and `game.flags.text()` reads equipped actor names. The mask
flag is the D-pad assignment and can name a mask Link is carrying without wearing it. The equipment text flags are
read-only. [Longshot equipment flag API](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3473)

## Carousel hooks

| Hook or API operation | Required behaviour |
| --- | --- |
| Read native equipment and Quick Select eligibility | Return the selected actor and the eligible owned choices for swords, tunics, shields, arrows and fairy magic. Use the game's age and context checks, including bow and arrow availability. For magic, distinguish whether an item can be selected from whether it can be cast now. The drawer uses this result to dim and skip unavailable choices. |
| Equip or clear gear | Run the native equip-by-name or clear operation and emit the game's equipment-change notification. Recheck eligibility when the operation runs on the game's owning thread. Report whether it applied so the HUD can keep the actual selection on a rejected change. |
| Select a native arrow or spell | `items.selectNativeItem()` calls the game's Quick Select assignment operation. Confirming a choice updates the native selection and icon. Selecting leaves ammunition and magic available for the player's next use. |
| Hide a Quick Select entry | `items.setQuickSelectHidden()` filters the original wheel on its next list build. The player's inventory and active assignment remain available. |
| Read and change the D-pad Up assignment and wear state | Expose the assigned actor, whether it is active, and native eligibility. The accessory API needs to accept carried masks and the Lens of Truth (`Armor_GlassTruth`). Provide checked assign, clear and toggle operations. Keep borrowed ownership and quest progress intact. |
| Read and change the D-pad Down boots | The `boots` equipment slot assigns Iron or Hover Boots. `items.equipmentWorn` and `items.setEquipmentWorn` let Armory toggle wear while preserving the assignment. [Longshot PR #3967](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3967) |
| Hide a D-pad picture and follow its position | `setHudVisibility` hides `dpadDown` for Armory boots controls and `dpadUp` while Masquerade is open. `dpadIconAnchor` reports the centre for a fixed HUD root with `stack: false`. Releasing the handle restores native control of that picture. [Longshot PR #3975](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3975) |

These operations should reject ownership, age or context failures at commit time, including a load, a cutscene, or a
pause that starts after the carousel opens. Verify that cancelling keeps the previous selection and releasing the
D-pad restores the corresponding controller inputs. Both drawers already arbitrate their hold bindings through the
public pad filter.

## Echo Gem placement

The suite uses a Longshot asset patch to move the Echo Gem (`Item_AgonyStone`) to the right of Navi.
This works without a new hook. Nightly 1725 draws it in
[`PlayerStatus_00` → `Pa_AgonyStone_00`](https://git.magicbean.dev/MagicBeanDev/Longshot/src/commit/c3608ac0f49179e6e33732589aa0277c30cba783/game/mods/widescreen/src/names.rs#L211).
The D-pad Down override only controls the boots. The patch changes the horizontal and vertical placement of
`Pa_AgonyStone_00` and the two age positions in `AgonyStonePos` inside `PlayerStatus_00.buil`.
The original art, visibility and proximity effects remain under game control.

Moving the Gem only while Armory is active would require an additional hook. A reversible offset for the native
HUD element in virtual HUD pixels would let the suite do this.
Apply it after Longshot has placed the HUD. Preserve the game's visibility, pulse animation and sound.
Armory should release the offset when hidden or unloaded. The game should then restore the original position,
including on an age change, layout change or reload. No inventory or save edits are needed.

Check Child and Adult Link with and without the Gem, including Adult Link with boots. Test the idle and
expanded layouts at 16:9 and ultrawide with both Screen's edges and Middle 16:9.

## Native area names and HUD draw order

The small location title belongs to the game's `Location_00` layout. Keep its original coordinates, animation,
shadow and underline. The clock and wallet should draw behind it. The optional area-name banner at the top
of the screen is a separate Longshot feature.

When `has("ui.hud.underGameHud")` is true, the suite mounts just the clock and wallet with
`{ surface: "hud", underGameHud: true }`. Their region, margin and stacking stay the same. Longshot draws
them into the gameplay picture before the native interface, so the area title can fade over the panels.
The game's linear-light blend makes translucent dark plates look lighter on bright ground. For that layer
only, the suite adjusts background opacity to keep the overlay's contrast. Icons and text stay unchanged.
Nightly 1959 lacks that hook. It gets ordinary HUD roots in the same position, where they can cover the title.

## Magic hooks

| Hook or API operation | Required behaviour |
| --- | --- |
| Read live magic meter state | Expose current and maximum usable magic, meter acquisition, and whether a refill or consumption transition is active. |
| Refill magic | Give Infinite Magic a checked refill or a native drain policy that keeps the player meter and HUD in sync. Apply it only when the meter has been acquired and the player is in a valid gameplay state. Verify spells and the Lens of Truth, including behaviour when the feature is switched off. |

Infinite Magic adapts MelianLuthien's Wayfarer. [Hyrule Magic credits](https://github.com/pixel-sage-mods/hyrule-magic/blob/main/NOTICE.md)

## Upstream code locations

These are main-relative offsets from PixelSage's source for game update `v131072`, build ID
`E0F3CCFAF50065AE4EA01EB5AEB13B1A45DA3348`. Use them to locate and verify the corresponding routines for each
supported build before naming public API sites.

| Upstream function or site | Offset | Source |
| --- | --- | --- |
| Quick Select list filter | `0x596AF0` | [Armory hooks](https://github.com/pixel-sage-mods/hyrule-armory/blob/main/docs/HOOKS.md) |
| Equip by name, clear equipped slot, equipment-change notification | `0xA7ACD0`, `0x33A6A40`, `0x33AC230` | [Masquerade equipment contract](https://github.com/pixel-sage-mods/hyrule-masquerade/blob/main/docs/INTERFACE_CONTRACT.md#4-equipment-the-games-own-functions-only-main-relative-build-e0f3ccfa) |
| Read equipped actor, mask visibility for category 9 | `0xA7A860`, `0x2D04A0` | [Masquerade equipment contract](https://github.com/pixel-sage-mods/hyrule-masquerade/blob/main/docs/INTERFACE_CONTRACT.md#4-equipment-the-games-own-functions-only-main-relative-build-e0f3ccfa) |
| Player update used by Infinite Magic | `0x49D8C0` | [Infinite Magic hook declaration](https://github.com/pixel-sage-mods/hyrule-magic/blob/main/infinite-magic/hsml/native/runtime/mods/infinite-magic/upstream/infinite-magic.json) |
