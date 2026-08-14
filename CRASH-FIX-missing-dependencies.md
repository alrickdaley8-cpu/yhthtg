# Crash fix — `NoClassDefFoundError: software/bernie/geckolib/animatable/GeoItem`

**Instance:** `C:\Users\Alrick\AppData\Roaming\.minecraft\versions\ju\mods\`
**Minecraft 1.20.1 · Forge 47.4.22 · Java 17.0.15**

---

## Verdict

Nothing is wrong with the mod or with the jar you're running. **Three library mods that
`speedforce_by_yofadda` needs are simply not in your mods folder.**

Good news first: `tickrateapi 1.0.0-forge-1.20.1` — the jar built in the previous session —
loaded cleanly as `COMMON_SET` with no errors. That dependency is now satisfied and is not
part of this crash.

---

## Why it crashed instead of showing a friendly "missing dependency" screen

This is an MCreator quirk. In `META-INF/mods.toml` the mod declares:

```toml
[[dependencies.speedforce_by_yofadda]]
    modId="geckolib"
    mandatory=false      # <-- lying
[[dependencies.speedforce_by_yofadda]]
    modId="playeranimator"
    mandatory=false      # <-- lying
[[dependencies.speedforce_by_yofadda]]
    modId="curios_api"
    mandatory=false      # <-- lying
```

All three are marked `mandatory=false`, so Forge happily starts loading the mod. But the
code uses them unconditionally — there are no `ModList.get().isLoaded(...)` guards anywhere.
So instead of Forge's polite "you are missing GeckoLib" screen, the JVM blows up the moment
it touches a class that `implements GeoItem`.

Verified crash path (from the bytecode line-number table of `SpeedforceByYofaddaMod`):

```
line 53  pc=41  SpeedforceByYofaddaModItems.REGISTRY   <-- crash line
```

Line 53 triggers static init of the item registry, which loads every item class — several of
which implement `software.bernie.geckolib.animatable.GeoItem`. Class not present → `NoClassDefFoundError`.

---

## Full dependency audit

I scanned the constant pool of all **1,718 classes** in the jar and counted every reference
to a package that is not vanilla Minecraft, Forge, or the JDK. The complete list:

| Package | Class refs | Classes using it | Provided by | Status |
|---|---:|---:|---|---|
| `software/bernie` | 299 | 84 | **GeckoLib** | ❌ MISSING — the crash |
| `dev/kosmx` | 278 | 56 | **playerAnimator** | ❌ MISSING |
| `top/theillusivec4` | 21 | 11 | **Curios API** | ❌ MISSING |
| `com/min01` | 1 | 1 | tickrateapi | ✅ satisfied |

That is the exhaustive list — there is no fourth surprise waiting for you after you install these.

---

## Fix — install these three jars

Drop all three into `...\.minecraft\versions\ju\mods\` alongside what you already have.

### 1. GeckoLib — **must be 4.x, not 5.x**

- **Download:** https://www.curseforge.com/minecraft/mc-mods/geckolib/files/6027567
  (`geckolib-forge-1.20.1-4.7.jar`) — or Modrinth: https://modrinth.com/mod/geckolib/version/LwI6czff

**Why the version matters:** the mod calls into `software.bernie.geckolib.core.animation.*`
(`AnimationController`, `AnimatableManager`, `AnimationState`, `RawAnimation`,
`AnimationProcessor`). GeckoLib **5** relocated all of those out of the `core` package, so a
5.x jar would give you the exact same `NoClassDefFoundError` with a different class name.
In practice 1.20.1 never received a GeckoLib 5 build, so any 1.20.1 jar is safe — 4.7 is the
newest and is what I'd use.

Its asset format is also consistent with 4.x: the models are `format_version 1.12.0` and the
animations are `format_version 1.8.0`, both living at `assets/speedforce_by_yofadda/geo/` and
`.../animations/` (GeckoLib 5 moved those directories too).

### 2. playerAnimator

- **Download:** https://modrinth.com/mod/playeranimator/version/1.0.2-rc1%2B1.20-forge
  (`player-animation-lib-forge-1.0.2-rc1+1.20.jar`)

This is a **separate mod** — it is *not* bundled inside GeckoLib on 1.20.1, which is a common
misconception. 56 classes in the mod use it, mostly the `procedures/*` classes that drive the
running/phasing player animations.

### 3. Curios API

- **Download:** https://www.curseforge.com/minecraft/mc-mods/curios/files/6418456
  (`curios-forge-5.14.1+1.20.1.jar`) — or Modrinth: https://modrinth.com/mod/curios/version/5.14.1+1.20.1

Take the **main** jar, not the `-api` or `-sources` jar.

**Version note:** the mod calls `CuriosApi.getCuriosHelper()` and `ICuriosHelper#findEquippedCurio`.
`ICuriosHelper` was deprecated back in Curios 5.2.0 but is still fully present and functional
throughout the 5.x/1.20.1 line — it isn't actually removed until 1.21.4. So 5.14.1 is fine.

Curios is genuinely required here, not cosmetic: the mod ships
`data/curios/tags/items/belt.json` and `body.json`, and registers the Kinetic Dark Matter
Generator and Time-Space GPS as curio items with their own renderers.

---

## Resulting mods folder

```
speedforce_by_yofadda-1.0.2-forge-1.20.1.jar
tickrateapi-1.0.0-forge-1.20.1.jar               <- already working
geckolib-forge-1.20.1-4.7.jar                    <- ADD
player-animation-lib-forge-1.0.2-rc1+1.20.jar    <- ADD
curios-forge-5.14.1+1.20.1.jar                   <- ADD
radium-mc1.20.1-0.12.4.jar
embeddium-0.3.31.jar
oculus-1.8.0.jar
tlskincape-1.32.jar
```

Your existing Embeddium + Oculus combo is fine with GeckoLib 4.7 — the old
"GeckoAnimFix" compat mod is explicitly **not** needed on 1.20.1+ GeckoLib and should not be added.

---

## Optional: make Forge report this properly instead of crashing

If you'd like, I can flip those three `mandatory=false` entries to `mandatory=true` and
rebuild the jar as `1.0.3`. That changes no behaviour when the deps are installed, but if one
ever goes missing again you'd get Forge's readable "Missing or unsupported mandatory
dependencies" screen naming the exact mod, instead of a stack trace. Say the word.
