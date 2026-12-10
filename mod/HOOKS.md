# Longshot hooks needed for Hyrule HUD Suite

Hyrule HUD Suite ports PixelSage's HUD mods. The native hooks below are available in the test build of
[Longshot PR #3624](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3624). The clock, wallet, HUD layout, and controller routing use public
Longshot APIs. `items.held()` reads inventory counts, and `game.flags.text()` reads equipped actor names. The mask
flag is the D-pad assignment and can name a mask Link is carrying without wearing it. The equipment text flags are
read-only. [Longshot equipment flag API](https://git.magicbean.dev/MagicBeanDev/Longshot/pulls/3473)

## Carousel hooks

| Hook or API operation | Required behaviour |
| --- | --- |
| Read native equipment and Quick Select eligibility | Return the selected actor and the eligible owned choices for swords, tunics, shields, arrows and fairy magic. Use the game's age and context checks, including bow and arrow availability. For magic, distinguish whether an item can be selected from whether it can be cast now. The drawer uses this result to dim and skip unavailable choices. |
| Equip or clear gear | Run the native equip-by-name or clear operation and emit the game's equipment-change notification. Recheck eligibility when the operation runs on the game's owning thread. Report whether it applied so the HUD can keep the actual selection on a rejected change. |
| Select a native arrow or spell | `items.selectNativeItem()` calls the game's Quick Select assignment operation. Confirming a choice updates the native selection and icon. Selecting leaves ammunition and magic available for the player's next use. |
| Hide a Quick Select entry | `items.setQuickSelectHidden()` filters the original wheel on its next list build. The player's inventory and active assignment remain available. |
| Read and change mask assignment and wear state | Expose the assigned actor, whether it is worn, and the native wear eligibility of carried masks. Provide checked assign, clear and toggle-wear operations. Keep borrowed ownership and quest progress intact. A Happy Mask Shop borrowable-list query is needed only if the drawer also shows masks available from the shop. |
| Suppress a native HUD slot (pending) | Temporarily hide only the D-pad accessory icon in the gameplay HUD while Masquerade is open. Expose a per-mod handle that restores the icon when released or the mod stops. Leave the D-pad, the worn mask, and its assignment intact. |

These operations should reject ownership, age or context failures at commit time, including a load, a cutscene, or a
pause that starts after the carousel opens. Verify that cancelling keeps the previous selection and releasing the
D-pad restores the corresponding controller inputs. Both drawers already arbitrate their hold bindings through the
public pad filter.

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
