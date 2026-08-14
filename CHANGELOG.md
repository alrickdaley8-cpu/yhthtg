# Changelog

## 1.0.4 — naming & UI correctness (2026-08-14)

A follow-up to 1.0.3. That release fixed everything that *rendered* wrong
(missing models, broken icons, an unobtainable advancement, the recipe book).
What was left is that **44 distinct items and mobs shared an identical display
name**, so you could not tell them apart in the creative tab, in JEI, or from a
tooltip. Built with `tools/build_content_update_104.py` from
`speedforce_by_yofadda-1.0.3-forge-1.20.1.jar`. All **971 compiled `.class`
files are byte-for-byte identical** — only 4 resource entries changed.

### The HUD showed the wrong version
`ModIDOverlayOverlay` draws the lang string `…mod_id_overlay.label_100`
straight onto the screen, and its value was still the literal text `1.0.1`.
A 1.0.3 install displayed "1.0.1" in-game. It now tracks the real version, and
the build aborts if that key ever disappears.

### 28 invisible-armour pieces were indistinguishable from the real thing
Every suit ships a second `_inv_` copy of all four pieces, using the same
inventory model *and* the same name — `flash_suit_chestplate` and
`flash_suit_inv_chestplate` both read "Flash Suit Chestplate".

They are not redundant duplicates. Each `*Item$Chestplate` class overrides
`getArmorTexture`: the normal pieces return e.g.
`textures/entities/deathgrip`, while **every** `_inv_` piece returns
`textures/entities/invflash` — a 179-byte, fully blank 160×160 PNG. They are
the worn-but-not-rendered variants. Each is now suffixed **" (Invisible)"**.

### 6 portals and 4 mobs collapsed into 3 names
- All six portal entities (black/blue/green/pink/red/yellow) and their six
  spawn eggs read "Speedforce Portal" → now colour-prefixed.
- `speedforce_double` / `speedforce_sentry` both read "Speedforce Sentry", and
  `neg_speed_force_double` / `neg_speedforce_sentry` both read "Negative
  Speedforce Sentry". These are genuinely different registered entity types
  (both `PathfinderMob` subclasses), so the "double" ones became
  **"… Double"**.

**Zero duplicate item or entity display names now remain.**

### Removed a dead spawner entry
Both `lightning_cluster` and `black_lightning_cluster` declared
`spawners.ambient = [{type: lightning_bolt, weight: 20, minCount: 4,
maxCount: 4}]`. `LightningBolt` is not a `Mob`, so `NaturalSpawner` can never
turn that into a spawn — it is dead config whose only possible effect is log
noise. Dropped from both. Nothing else in the biomes was touched.

### Deliberately left alone
Investigated and confirmed correct as-is, so **not** changed:

- **Worldgen features/carvers stay empty.** Both dimensions set
  `default_block` *and* `default_fluid` to `minecraft:void_air`, and the
  surface rule places `void_air` — there is no solid terrain for a feature to
  generate on. The empty feature lists match an intentionally void realm.
- **No entity loot tables added.** Mob drops run in code via
  `BlueprintDropChanceProcedure` and `ReverseFlashDiesProcedure`, both bound to
  `LivingDeathEvent` and both spawning `ItemEntity` directly. Loot JSON would
  **double every drop**.
- **The empty `speedforce:runnable` block tag stays empty** — no `.class` file
  references it, so it is a dead tag, not a broken feature.
- Machine-block loot tables stay absent (those blocks override `getDrops`).

Also verified clean this pass: all 22 sound events resolve to real `.ogg`
files with subtitles, no model points at a missing texture, all 50 recipes and
37 advancements reference only real items, and every tag entry resolves.

## 1.0.3 — content update (2026-08-14)

Fixes broken content and adds the missing data files that the mod's own
recipes and items needed to work. Built with `tools/build_content_update.py`
from `speedforce_by_yofadda-1.0.2-forge-1.20.1.jar`. All **971 compiled
`.class` files are byte-for-byte identical** — every change is a JSON/TOML
resource that Minecraft reads at runtime.

**36 new files, 4 rewritten, +14.4 KB.**

### Fixed — 11 of the 12 spawn eggs rendered as the missing-model cube

Only `reverse_flash_spawn_egg` shipped an item model. The other eleven had
none, so they showed as the purple-and-black error cube in the creative tab
and in hand. Each now gets the same `item/template_spawn_egg` model that the
one working egg already used, which tints itself from the egg's registered
colours:

`dark_matter_proj`, `neg_speed_force_double`, `neg_speedforce_sentry`,
`speedforce_double`, `speedforce_sentry`, and the six
`speedforce_portal_*` colours (black, blue, green, pink, red, yellow).

### Fixed — three advancement icons were invisible or broken

| Advancement | Was | Now |
|---|---|---|
| A State of Cellular Excitement | `minecraft:air` — drew nothing | `flash_suit_chestplate` |
| Protecting Your Fellow Man | `minecraft:air` — drew nothing | `totem_of_undying` |
| Yo remember this thing called PHYSICS?? | `minecraft:fire` — a block with **no item form**, so it resolved to the missing-texture placeholder | `iron_chestplate` |

### Fixed — "PHYSICS??" was impossible to earn

Its only criterion was `minecraft:impossible`, which never fires on its own.
Every *other* impossible-triggered advancement in the mod is granted from
code — verified by scanning all 971 classes for each advancement id, and
`adv_physics` is the **only** one that appears in none of them. It was
unobtainable in any playthrough.

It now uses `minecraft:entity_hurt_player` gated on wearing ordinary
(non-mod) armor, matching its own description: *"Careful, your regular armor
isn't as fast as you are."*

### Added — recipe book unlocks for all 25 recipes

The mod ships 25 crafting recipes but had **zero** recipe advancements, and
no code calls `awardRecipes`. In 1.20.1 a recipe with no unlock trigger never
enters the player's recipe book — no "new recipe" toast, no entry in the
book, so a player who didn't already know the grid layout could never
discover it.

Each recipe now has a standard vanilla unlock advancement under
`advancements/recipes/`, triggered by picking up a key ingredient (the
mod-namespace one where there is one, so unlocks track progression):

| Unlocked by | Recipes |
|---|---|
| `star_capacitor` | Fabricator, S.T.A.R. Reactor, Dark Matter Energy Core, Time/Space GPS |
| `thermo_weave_fiber` | Thermo Weave cowl / chestplate / leggings / boots, Reinforced Iron Helmet |
| `dark_matter` | Star Capacitor |
| `dm_flask` | Dark Matter |
| `pdm_flask` | Super Compressed Dark Matter Vial |
| `super_compressed_dark_matter_vial` | Dark Matter Capsule |
| `dark_matter_energy_core` | Kinetic Dark Matter Generator |
| `kinetic_dark_matter_generator` | Speedforce Harvester |
| `speedforce_harvester_chestplate` | Speedforce Dampener |
| `injector` | Centrifuge |
| `reinforced_iron_helmet` | Deathgrip Helmet |
| vanilla ingredient | Flask, Injector, Empty Capsule, Flash Ring, Lab Coat, Power Bar, Thermo Weave Fiber |

### Fixed — the Curios dependency was declared under the wrong mod id

`META-INF/mods.toml` listed `modId="curios_api"`. The actual mod id is
**`curios`**, so that dependency line matched nothing and was silently inert.

The three dependencies the bytecode hard-requires are now `mandatory=true`
with real version ranges:

| Mod | Range | Why bounded |
|---|---|---|
| `geckolib` | `[4.2,5)` | GeckoLib 5 relocates every class the mod calls and moves assets to `assets/<ns>/geckolib/` |
| `curios` | `[5.2,6)` | `ICuriosHelper` / `SlotTypePreset`, both called here, are removed after the 5.x line |
| `playeranimator` | `[1.0,)` | no known incompatible release |

Previously Forge would start the game with these missing and then crash
during item registration with
`NoClassDefFoundError: software/bernie/geckolib/animatable/GeoItem`.
Now it shows the normal readable "missing dependencies" screen instead. See
`CRASH-FIX-missing-dependencies.md` for the exact files to install.

### Deliberately not changed

`Fabricator`, `SF Centrifuge`, `STAR ON` and `Spatiotemporal Anomoly Reactor`
have no block loot-table JSON, but all four override `getDrops` (`m_49635_`)
in bytecode — their drops come from code, not JSON. Adding loot tables would
have caused **double drops**. `SpeedforceDampenerBlock`, which does *not*
override it, is the one that correctly ships a loot table.

## 1.0.2 — polish pass (2026-08-14)

Player-facing polish and localization bug fixes. **No gameplay, balance, or
behaviour changes.** All 971 compiled `.class` files are byte-for-byte
identical to 1.0.1(Patch1); only four resource files were rewritten.

Built with `tools/build_polished_jar.py` from
`speedforce_by_yofadda-1.0.1(Patch1)-forge-1.20.1.jar`.

### Fixed — subtitles never appeared (accessibility)

Twenty sound events had **no `subtitle` field at all** in `sounds.json`, and
all 27 `subtitles.*` entries in `en_us.json` were **empty strings**. Together
this meant players with the Subtitles accessibility option enabled got nothing
for almost every sound the mod plays. Both halves are now fixed, so every
sound the mod registers has a real, readable subtitle:

| Sound | Subtitle |
|---|---|
| `sf_loop` / `sf_break` | Speedforce hums / Speedforce ruptures |
| `staron` / `staroff` | Reactor powers up / Reactor powers down |
| `dm_launch` / `dm_rocket` / `dm_boom` | Dark Matter capsule launches / Rocket roars / Dark Matter detonates |
| `dm_proj_launch` / `dm_proj_rocket` / `dm_proj_boom` | Dark Matter projectile launches / soars / detonates |
| `sf_stormon` / `speedforcestorm_on` | Speedforce storm gathers / rages |
| `sparkloop` / `speedshock` | Lightning crackles / Speedforce impact |
| `quickvibe` / `vibetear` | Body vibrates / Matter tears apart |
| `speedpunches` / `speedmining` | Flurry of punches / Hands blur through stone |
| `soundbarrier_whistle` / `soundbarrier_break` | Air whistles past / Sound barrier breaks |
| `speedbarrier_whistle` / `speedbarrier_break` / `speedbreak` | Speed barrier whines / shatters / Speedforce snaps |
| `necksnap` / `helmhit` | Neck snaps / Cowl takes a hit |
| `ringprep` / `ringshoot` / `suitstretch` | Flash ring clicks open / Suit bursts from ring / Suit stretches on |

### Fixed — missing keybind category

`SpeedforceByYofaddaModKeyMappings` registers its keys under
`key.categories.speedforce_by_yofadda`, but that key was absent from
`en_us.json`, so the Options → Controls screen displayed the raw untranslated
string as the section header. Now reads **"Speed Force By Yo Fadda"**.

### Fixed — wrong names from copy-paste

| Key | Was | Now |
|---|---|---|
| `effect…wall_run_right` | `SwimmingEffect` | Wall Running (Right) |
| `effect…wallrun_up` | `SwimmingEffect` | Wall Running (Up) |
| `item…zoom_cw_suit_inv_boots` | `Reverse Flash Boots` | Zoom Boots |

### Fixed — typos in visible text

* `Anomoly` → **Anomaly** (reactor block, 4 keys)
* `Spaciotemporal` → **Spatiotemporal** (S.T.A.R advancement description)
* `Hyper Callorie Power Bar` → **Hyper Calorie Power Bar**
* `Dark Mater Capsule` → **Dark Matter Capsule**
* `capsuel` → **capsule** (S.T.A.R GUI launch button)
* `manuver` → **maneuver** (Neck Snap Maneuver effect)

### Fixed — raw debug names shown to players

Effects displayed their internal camelCase identifiers. Now Title Case:
`FallEffect` → Speedforce Landing, `Leap` → Speedforce Leap, `WallLeap` →
Wall Leap, `WallrunLeft` → Wall Running (Left), `SwimmingEffect` → Speed
Swimming, `Running` → Speedforce Running, `Carrow` → Arrow Catch,
`Dm Proj Launch` → Dark Matter Launch, `Torn` → Torn Apart.

### Fixed — leftover development strings

* Item `CONFIGGG` → **Speedforce Config**
* GUI label `baaa` → **Nutrition**
* Config screen `button_a` was an empty string → **Apply**

### Improved — items you couldn't tell apart

Seven separate items were all called just "Flash Ring" and four were all just
"Blueprint", which made them indistinguishable in the inventory, in creative
search and in recipe viewers:

* **Flash Ring (Flash Suit / Kid Flash Suit / Reverse Flash Suit / Zoom Suit /
  Flash Tech Suit / Deathgrip Suit / Impulse Suit)**
* **Blueprint: Flash Suit / Kid Flash Suit / Deathgrip Suit / Zoom Suit**
* `Injector` (charged variant) → **Injector (Charged)**
* `Speedforce Harvester` (charged variant) → **Speedforce Harvester (Charged)**
* `Flask` → **Empty Flask**
* Block variants labelled: **Fabricator (Running)**, **Centrifuge (Loaded)**,
  **Speedforce Dampener (Active)**

### Added — missing entity names

Eight entities had no translation and rendered as raw keys such as
`entity.speedforce_by_yofadda.comp_suit_flash`. Added names for the seven
companion-suit entities and Speed Winds. Also
`Dark Matter Proj` → **Dark Matter Projectile**.

### Improved — mod metadata

* `mods.toml` had **no description at all**; the mod now has a real one in the
  Mods list instead of a blank panel.
* `pack.mcmeta` description was `""` → **"Speedforce By Yo Fadda"**.
* `version` was `1.0.11` while the file was named `1.0.1(Patch1)` → now
  **1.0.2**, matching the file name.
* `license="Not specified"` → **"All Rights Reserved"** (Forge warns on the
  placeholder).
* `displayURL` pointed at `mcreator.net` → now the project repo, and an
  `issueTrackerURL` was added.

### Notes

* Jar is ~28 KB smaller (max-deflate repack, zero content lost).
* Requires **TickrateAPI** (mandatory). Curios, GeckoLib and PlayerAnimator
  remain optional, as before.
* Fully save-compatible and multiplayer-compatible with 1.0.1(Patch1): no
  registry names, recipes, tags, loot tables or entity IDs were touched, so
  existing worlds load unchanged.

### Verification performed

* Byte-compared all 1,718 entries: exactly 4 differ (`en_us.json`,
  `sounds.json`, `pack.mcmeta`, `mods.toml`).
* All 971 `.class` files byte-identical; all parse as valid Java 17 bytecode.
* All 409 `.png`/`.ogg` binary assets byte-identical.
* Every JSON/mcmeta in the output parses; `mods.toml` validated with a real
  TOML parser; zip integrity check passes.
* JVM successfully opened the jar and loaded the mod's main class (failing
  only on absent Forge classes, as expected outside a Minecraft runtime).
* Confirmed zero blank lang values and zero sound events without a subtitle
  remain.
