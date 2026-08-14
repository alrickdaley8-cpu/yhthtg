# Changelog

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
