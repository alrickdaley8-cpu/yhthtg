#!/usr/bin/env python3
"""
Content update pass for "Speedforce By Yo Fadda" (Forge 1.20.1, MCreator).

Builds 1.0.4 on top of the 1.0.3 content update. As with 1.0.2 and 1.0.3 the
mod ships only as a compiled jar and no Forge toolchain exists here, so all
971 .class files are copied through byte-for-byte. Every change below lives in
assets/ + data/ + META-INF/, which Minecraft reads at runtime, so it all takes
effect with no recompile.

This pass is a naming / UI-correctness pass. 1.0.3 fixed the things that
rendered wrong (missing models, broken icons, unobtainable advancement,
recipe book). What is left, and what this fixes, is that a large number of
distinct items and mobs share an identical display name, so the player cannot
tell them apart in the creative tab, in JEI, or in a tooltip.

What it fixes
-------------
A. The HUD prints the wrong version number (1 lang key).
   ModIDOverlayOverlay renders the lang string
   gui.speedforce_by_yofadda.mod_id_overlay.label_100 directly onto the
   screen. Its value is still the literal text "1.0.1", so a 1.0.3 install
   displays "1.0.1" in-game. Retargeted to the version being built, and the
   build now fails if that key ever stops existing.

B. 28 invisible-armour variants had names identical to the real armour.
   Every suit ships a second "_inv_" copy of all four pieces. Both copies use
   the same inventory model and the same texture, so in the creative tab
   flash_suit_chestplate and flash_suit_inv_chestplate are pixel-identical
   and both read "Flash Suit Chestplate".
   They are not duplicates. Each *Item$Chestplate class overrides
   getArmorTexture; the normal pieces return e.g.
   textures/entities/deathgrip, while every _inv_ piece returns
   textures/entities/invflash -- a 179-byte fully blank 160x160 PNG. So the
   _inv_ pieces are the worn-but-not-rendered variants used when a suit
   should be equipped invisibly. Suffixed " (Invisible)" so the pair can be
   told apart.

C. 6 portal entities + their 6 spawn eggs all read "Speedforce Portal".
   Six separate entity types (black/blue/green/pink/red/yellow) share one
   name, so all six spawn eggs are indistinguishable. Colour-prefixed.

D. 4 mobs collapse into 2 names.
   speedforce_double and speedforce_sentry both read "Speedforce Sentry";
   neg_speed_force_double and neg_speedforce_sentry both read "Negative
   Speedforce Sentry". They are genuinely different registered entity types
   (both PathfinderMob subclasses). The "double" ones are renamed to
   "... Double" so the spawn eggs are usable.

E. Dead lightning_bolt spawner entry removed from both biomes.
   lightning_cluster and black_lightning_cluster each declare
   spawners.ambient = [{type: lightning_bolt, weight: 20, ...}].
   LightningBolt is not a Mob, so NaturalSpawner.getMobForSpawn can only ever
   fail on it ("Failed to create mob" / "Trying to spawn a non-mob"); it can
   never produce a spawn. It is dead config whose only possible effect is log
   noise, so it is dropped. Nothing else in the biomes is touched.

Deliberately NOT touched
------------------------
* Worldgen features/carvers stay empty. Both dimensions set default_block and
  default_fluid to minecraft:void_air and the surface rule places void_air, so
  there is no solid terrain for a feature to generate on. The empty feature
  lists are consistent with an intentionally void realm, not an oversight.
* No entity loot tables are added. Mob drops are handled in code by
  BlueprintDropChanceProcedure and ReverseFlashDiesProcedure, both bound to
  LivingDeathEvent and both spawning ItemEntity directly. Adding loot JSON
  would double every drop.
* Machine block loot tables stay absent -- those blocks override getDrops.
* The empty speedforce:runnable block tag is left empty: no .class file
  references it, so it is a dead tag, not a broken feature.
* The legacy "speedforcebyyofadda" (no underscores) lang keys are left in
  place; they are inert leftovers and removing them cannot help anything.

Usage:  python3 tools/build_content_update_104.py <input.jar> <output.jar>
"""

import json
import re
import sys
import zipfile

NS = "speedforce_by_yofadda"
MODS_TOML = "META-INF/mods.toml"
LANG = f"assets/{NS}/lang/en_us.json"
NEW_VERSION = "1.0.4"

# --------------------------------------------------------------------------
# A. the on-screen version string
# --------------------------------------------------------------------------
VERSION_KEY = f"gui.{NS}.mod_id_overlay.label_100"

# --------------------------------------------------------------------------
# C. portal colours
# --------------------------------------------------------------------------
PORTAL_COLOURS = ["black", "blue", "green", "pink", "red", "yellow"]

# --------------------------------------------------------------------------
# D. sentry / double disambiguation
# --------------------------------------------------------------------------
DOUBLE_RENAMES = {
    "speedforce_double": "Speedforce Double",
    "neg_speed_force_double": "Negative Speedforce Double",
}

# --------------------------------------------------------------------------
# E. biomes carrying the dead spawner entry
# --------------------------------------------------------------------------
BIOMES = ["lightning_cluster", "black_lightning_cluster"]


def blob(obj) -> bytes:
    return (json.dumps(obj, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def fix_lang(raw: bytes) -> bytes:
    lang = json.loads(raw.decode("utf-8"))
    before = dict(lang)

    # A ---------------------------------------------------------------- 
    if VERSION_KEY not in lang:
        raise SystemExit(f"ERROR: {VERSION_KEY} missing -- HUD overlay changed, "
                         "check ModIDOverlayOverlay before shipping")
    lang[VERSION_KEY] = NEW_VERSION
    print(f"A. HUD version string -> {NEW_VERSION} "
          f"(was {before[VERSION_KEY]!r})")

    # B ----------------------------------------------------------------
    inv = 0
    for key in list(lang):
        if key.startswith(f"item.{NS}.") and "_inv_" in key:
            if not lang[key].endswith(" (Invisible)"):
                lang[key] = lang[key] + " (Invisible)"
                inv += 1
    print(f"B. invisible armour pieces suffixed: {inv}")

    # C ----------------------------------------------------------------
    portals = 0
    for colour in PORTAL_COLOURS:
        pretty = f"{colour.capitalize()} Speedforce Portal"
        for key in (f"entity.{NS}.speedforce_portal_{colour}",
                    f"item.{NS}.speedforce_portal_{colour}_spawn_egg"):
            if key not in lang:
                raise SystemExit(f"ERROR: expected lang key missing: {key}")
            lang[key] = pretty + (" Spawn Egg" if key.startswith("item.") else "")
            portals += 1
    print(f"C. portal entity/egg names disambiguated: {portals}")

    # D ----------------------------------------------------------------
    doubles = 0
    for ent, pretty in DOUBLE_RENAMES.items():
        for key in (f"entity.{NS}.{ent}", f"item.{NS}.{ent}_spawn_egg"):
            if key not in lang:
                raise SystemExit(f"ERROR: expected lang key missing: {key}")
            lang[key] = pretty + (" Spawn Egg" if key.startswith("item.") else "")
            doubles += 1
    print(f"D. sentry/double names disambiguated: {doubles}")

    # verify we actually removed the collisions we set out to remove
    for prefix in (f"item.{NS}.", f"entity.{NS}."):
        seen = {}
        for key, val in lang.items():
            if key.startswith(prefix):
                seen.setdefault(val, []).append(key)
        dupes = {v: k for v, k in seen.items() if len(k) > 1}
        if dupes:
            print(f"   NOTE remaining duplicate {prefix} names: {dupes}")

    return blob(lang)


def fix_biome(name: str, raw: bytes) -> bytes:
    biome = json.loads(raw.decode("utf-8"))
    ambient = biome.get("spawners", {}).get("ambient", [])
    kept = [e for e in ambient if e.get("type") != "lightning_bolt"]
    if len(kept) != len(ambient):
        biome["spawners"]["ambient"] = kept
        print(f"E. {name}: dropped {len(ambient) - len(kept)} lightning_bolt "
              "spawner entry")
    return blob(biome)


def fix_mods_toml(raw: bytes) -> bytes:
    text = raw.decode("utf-8")
    nl = "\r\n" if "\r\n" in text else "\n"
    unix = text.replace("\r\n", "\n")
    unix, n = re.subn(r'^version="[^"]*"', f'version="{NEW_VERSION}"', unix,
                      count=1, flags=re.MULTILINE)
    if not n:
        raise SystemExit("ERROR: could not bump version in mods.toml")
    print(f"   mods.toml: version -> {NEW_VERSION}")
    return unix.replace("\n", nl).encode("utf-8")


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src, dst = sys.argv[1], sys.argv[2]

    with zipfile.ZipFile(src) as zin:
        names = set(zin.namelist())
        for required in (MODS_TOML, LANG):
            if required not in names:
                print(f"ERROR: {required} not found in {src}")
                return 1

        tmp = dst + ".tmp"
        classes = patched = 0
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED,
                             compresslevel=9) as zout:
            for info in zin.infolist():
                name = info.filename
                data = zin.read(name)
                if name.endswith(".class"):
                    classes += 1

                if name == LANG:
                    print("Patching", name)
                    data = fix_lang(data)
                    patched += 1
                elif name == MODS_TOML:
                    print("Patching", name)
                    data = fix_mods_toml(data)
                    patched += 1
                else:
                    for biome in BIOMES:
                        if name == f"data/{NS}/worldgen/biome/{biome}.json":
                            data = fix_biome(biome, data)
                            patched += 1
                            break

                out = zipfile.ZipInfo(name, date_time=info.date_time)
                out.compress_type = info.compress_type
                out.external_attr = info.external_attr
                out.internal_attr = info.internal_attr
                out.create_system = info.create_system
                zout.writestr(out, data)

        import os
        os.replace(tmp, dst)

    print(f"\nclasses copied through unchanged: {classes}")
    print(f"entries patched: {patched}")
    print("wrote", dst)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
