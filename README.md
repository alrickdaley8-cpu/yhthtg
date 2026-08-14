# Speedforce By Yo Fadda — Forge 1.20.1

A speedster mod for Minecraft 1.20.1 (Forge). Run at impossible speeds, wall-run,
phase through blocks, throw supersonic punches, and build a Dark Matter lab.

| | |
|---|---|
| **Current build** | `speedforce_by_yofadda-1.0.2-forge-1.20.1.jar` |
| **Minecraft** | 1.20.1 |
| **Loader** | Forge 47+ |
| **Mod ID** | `speedforce_by_yofadda` |
| **Authors** | yofadda (made with MCreator) |

## Installation

1. Install **Minecraft Forge 47.x** for 1.20.1.
2. Drop `speedforce_by_yofadda-1.0.2-forge-1.20.1.jar` into your `mods/` folder.
3. Install the required dependency below into the same folder.

### Dependencies

| Mod | Required? | Notes |
|---|---|---|
| [Tickrate API](https://www.curseforge.com/minecraft/mc-mods/tickrate-api) | **Required** | Time-dilation / slow-motion (Flash Time). A working clean-room build is included here as `tickrateapi-1.0.0-forge-1.20.1.jar` — see [`tickrateapi/`](tickrateapi/) |
| Curios API | Optional | Enables the GPS (belt) and Kinetic Dark Matter Generator (body) slots |
| GeckoLib | Optional | Animated blocks and entities |
| PlayerAnimator | Optional | Player running/phasing animations |

Both `1.0.1(Patch1)` and `1.0.2` are present in this repo. **Only install one** —
they share the same mod ID and Forge will refuse to load duplicates.

## Controls

Bindable under **Options → Controls → "Speed Force By Yo Fadda"**:

Toggle SpeedForce · Increase Speed · Decrease Speed · Speedforce Blitz ·
Speedforce Jump · Vibrate (phasing) · Cyclone · Wall Running (set to your
sprint key) · Open Menu

## Repository layout

```
speedforce_by_yofadda-1.0.1(Patch1)-forge-1.20.1.jar   original upstream build
speedforce_by_yofadda-1.0.2-forge-1.20.1.jar           polished build (install this)
tickrateapi-1.0.0-forge-1.20.1.jar                     required dependency (install this too)
CHANGELOG.md                                            what changed and why
tools/build_polished_jar.py                             reproducible patch script
tools/lang_fixes.json                                   every string change, reviewable
tools/lang_diff.txt                                     generated before/after diff
tickrateapi/                                            source + tests for the dependency
```

## Rebuilding 1.0.2 from the original

The mod is distributed only as a compiled jar — there is no Java source in this
repo — so the polish pass edits the resources Minecraft reads at runtime
(`assets/`, `data/`, `META-INF/mods.toml`, `pack.mcmeta`) and copies all
bytecode through untouched. No JDK or Forge toolchain is needed:

```bash
python3 tools/build_polished_jar.py \
  "speedforce_by_yofadda-1.0.1(Patch1)-forge-1.20.1.jar" \
  "speedforce_by_yofadda-1.0.2-forge-1.20.1.jar"
```

To change or add a string, edit `tools/lang_fixes.json` and re-run the script.

### Verifying a rebuild

```bash
python3 - <<'PY'
import zipfile, hashlib
a = zipfile.ZipFile("speedforce_by_yofadda-1.0.1(Patch1)-forge-1.20.1.jar")
b = zipfile.ZipFile("speedforce_by_yofadda-1.0.2-forge-1.20.1.jar")
diff = [n for n in a.namelist()
        if hashlib.sha256(a.read(n)).digest() != hashlib.sha256(b.read(n)).digest()]
print("changed entries:", diff)
PY
```

Expected output — and nothing else:

```
changed entries: ['META-INF/mods.toml',
                  'assets/speedforce_by_yofadda/lang/en_us.json',
                  'assets/speedforce_by_yofadda/sounds.json',
                  'pack.mcmeta']
```

## What's in 1.0.2

Localization and metadata polish only — no gameplay or balance changes, and
fully save-compatible with 1.0.1. Highlights: every sound now has a working
subtitle (they were all blank before), the Controls category is named, effect
and item names no longer show internal debug strings like `SwimmingEffect` or
`CONFIGGG`, the seven identical "Flash Ring" items are now distinguishable, and
typos such as "Anomoly" and "Callorie" are corrected. See
[CHANGELOG.md](CHANGELOG.md) for the full list.

## Credits

Created by **yofadda** using [MCreator](https://mcreator.net/).
