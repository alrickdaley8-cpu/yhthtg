#!/usr/bin/env python3
"""
Content update pass for "Speedforce By Yo Fadda" (Forge 1.20.1, MCreator).

Builds 1.0.3 on top of the 1.0.2 polish pass. The mod ships only as a compiled
jar and no Forge toolchain exists here, so all 971 .class files are copied
through byte-for-byte. Everything below lives in assets/ + data/ + META-INF/,
which Minecraft reads at runtime, so the changes take effect with no recompile.

Unlike build_polished_jar.py (which only rewrites files that already exist),
this script can also ADD new entries to the jar.

What it fixes / adds
--------------------
A. Spawn egg models (11 new files).
   11 of the 12 spawn eggs have no item model at all, so they render as the
   purple/black missing-model cube in the creative tab and in hand. Only
   reverse_flash_spawn_egg shipped a model. Each new model is
   {"parent": "item/template_spawn_egg"} -- the vanilla spawn egg model, which
   tints itself from the ForgeSpawnEggItem's two colours, exactly like the one
   egg that already worked.

B. Broken advancement icons (3 files rewritten).
   - adv_phasing        icon was minecraft:air  -> renders nothing
   - adv_phase_entity   icon was minecraft:air  -> renders nothing
   - adv_physics        icon was minecraft:fire -> "fire" is a block with no
                        item form, so ItemStack resolution yields the
                        missing-texture placeholder.
   Replaced with real items that match each advancement's meaning.

C. adv_physics was unobtainable (1 file rewritten).
   Its only criterion is minecraft:impossible, and unlike every other
   impossible-triggered advancement in the mod, its id appears in ZERO .class
   files -- nothing ever grants it. (Verified by scanning all 971 classes for
   every advancement id: adv_physics is the only one absent.) Its description
   is "Careful, your regular armor isn't as fast as you are", so it is now
   granted by a real trigger: taking damage while wearing non-mod armor.

D. Recipe book unlocks (25 new files).
   The mod ships 25 crafting recipes but zero recipe advancements, and no code
   calls awardRecipes. In 1.20.1 a recipe with no unlock trigger never enters
   the player's recipe book, so none of these ever show up in the book or as
   the "new recipe" toast -- the player has to already know the layout. Each
   new advancement uses the standard vanilla pattern (inventory_changed on a
   key ingredient -> recipe_unlocked reward) so recipes appear as they become
   craftable.

E. mods.toml dependency ids (rewritten).
   The Curios dependency is declared as modId="curios_api", but the actual mod
   id is "curios" -- so that dependency line matched nothing and was silently
   inert. Fixed, and the three real dependencies the code hard-requires
   (geckolib, playeranimator, curios) are flipped to mandatory=true with real
   version ranges. Without this Forge lets the game start and then crashes with
   NoClassDefFoundError: software/bernie/geckolib/animatable/GeoItem during
   item registration; with it, Forge shows a readable "missing mods" screen.

F. Machine block loot tables are intentionally absent -- FabricatorBlock,
   SFCentrifugeBlock, STARONBlock and SpatiotemporalAnomolyReactorBlock all
   override m_49635_ (getDrops) in code, so they drop from bytecode, not JSON.
   Deliberately NOT touched.

Usage:  python3 tools/build_content_update.py <input.jar> <output.jar>
"""

import json
import os
import re
import sys
import zipfile

NS = "speedforce_by_yofadda"
MODS_TOML = "META-INF/mods.toml"
NEW_VERSION = "1.0.3"

# --------------------------------------------------------------------------
# A. spawn egg item models
# --------------------------------------------------------------------------
# reverse_flash_spawn_egg already ships this exact model; these are the other 11.
SPAWN_EGGS = [
    "dark_matter_proj_spawn_egg",
    "neg_speed_force_double_spawn_egg",
    "neg_speedforce_sentry_spawn_egg",
    "speedforce_double_spawn_egg",
    "speedforce_portal_black_spawn_egg",
    "speedforce_portal_blue_spawn_egg",
    "speedforce_portal_green_spawn_egg",
    "speedforce_portal_pink_spawn_egg",
    "speedforce_portal_red_spawn_egg",
    "speedforce_portal_yellow_spawn_egg",
    "speedforce_sentry_spawn_egg",
]

SPAWN_EGG_MODEL = {"parent": "item/template_spawn_egg"}

# --------------------------------------------------------------------------
# B. advancement icon repairs
# --------------------------------------------------------------------------
ICON_FIXES = {
    # phasing = vibrating through solid blocks -> the suit that lets you do it
    "adv_phasing": f"{NS}:flash_suit_chestplate",
    # phasing another entity to save them -> totem, the vanilla "saved" item
    "adv_phase_entity": "minecraft:totem_of_undying",
    # "your regular armor isn't as fast as you are" -> burnt regular armor
    "adv_physics": "minecraft:iron_chestplate",
}

# --------------------------------------------------------------------------
# C. make adv_physics obtainable
# --------------------------------------------------------------------------
# Vanilla trigger. Fires when the player takes any damage; the condition
# requires that the chest slot is ordinary (non-mod) armor. This matches the
# advancement's own description rather than inventing new behaviour.
PHYSICS_CRITERIA = {
    "adv_physics_0": {
        "trigger": "minecraft:entity_hurt_player",
        "conditions": {
            "player": [
                {
                    "condition": "minecraft:entity_properties",
                    "entity": "this",
                    "predicate": {
                        "equipment": {
                            "chest": {
                                "items": [
                                    "minecraft:leather_chestplate",
                                    "minecraft:chainmail_chestplate",
                                    "minecraft:iron_chestplate",
                                    "minecraft:golden_chestplate",
                                    "minecraft:diamond_chestplate",
                                    "minecraft:netherite_chestplate",
                                ]
                            }
                        }
                    },
                }
            ]
        },
    }
}

# --------------------------------------------------------------------------
# D. recipe book unlocks
# --------------------------------------------------------------------------
# recipe name -> the ingredient whose acquisition unlocks it. Chosen as the
# mod-namespace ingredient where one exists (so the unlock tracks mod
# progression), else the most distinctive vanilla ingredient.
RECIPE_UNLOCKS = {
    "centrifuge_recipe": f"{NS}:injector",
    "dark_matter_recipe": f"{NS}:dm_flask",
    "deathgrip_helmet_recipe": f"{NS}:reinforced_iron_helmet",
    "dm_capsule_recipe": f"{NS}:super_compressed_dark_matter_vial",
    "dm_energy_core_recipe": f"{NS}:star_capacitor",
    "empty_capsule_recipe": "minecraft:fire_charge",
    "fabricator_recipe": f"{NS}:star_capacitor",
    "flash_ring_recipe": "minecraft:iron_trapdoor",
    "flask_recipe": "minecraft:glass",
    "injector_recipe": "minecraft:pointed_dripstone",
    "kdmg_recipe": f"{NS}:dark_matter_energy_core",
    "lab_coat_recipe": "minecraft:white_wool",
    "powerbar_recipe": "minecraft:cake",
    "reinforced_iron_helmet_recipe": f"{NS}:thermo_weave_fiber",
    "scdm_vial_recipe": f"{NS}:pdm_flask",
    "sf_dampener_recipe": f"{NS}:speedforce_harvester_chestplate",
    "sf_harvester_recipe": f"{NS}:kinetic_dark_matter_generator",
    "star_capacitor_recipe": f"{NS}:dark_matter",
    "star_recipe": f"{NS}:star_capacitor",
    "thermo_weave_boots_recipe": f"{NS}:thermo_weave_fiber",
    "thermo_weave_chestplate_recipe": f"{NS}:thermo_weave_fiber",
    "thermo_weave_cowl_recipe": f"{NS}:thermo_weave_fiber",
    "thermo_weave_fiber_recipe": "minecraft:string",
    "thermo_weave_leggings_recipe": f"{NS}:thermo_weave_fiber",
    "time_space_gps_recipe": "minecraft:recovery_compass",
}


def recipe_advancement(recipe: str, ingredient: str) -> dict:
    """Standard vanilla recipe-unlock advancement."""
    rid = f"{NS}:{recipe}"
    return {
        "parent": "minecraft:recipes/root",
        "rewards": {"recipes": [rid]},
        "criteria": {
            "has_ingredient": {
                "trigger": "minecraft:inventory_changed",
                "conditions": {"items": [{"items": [ingredient]}]},
            },
            "has_the_recipe": {
                "trigger": "minecraft:recipe_unlocked",
                "conditions": {"recipe": rid},
            },
        },
        "requirements": [["has_ingredient", "has_the_recipe"]],
    }


def blob(obj) -> bytes:
    return (json.dumps(obj, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


# --------------------------------------------------------------------------
# E. mods.toml dependency correctness
# --------------------------------------------------------------------------
def fix_mods_toml(raw: bytes) -> bytes:
    text = raw.decode("utf-8")
    nl = "\r\n" if "\r\n" in text else "\n"
    unix = text.replace("\r\n", "\n")

    unix = re.sub(r'^version="[^"]*"', f'version="{NEW_VERSION}"', unix,
                  count=1, flags=re.MULTILINE)

    # The real Curios mod id is "curios". "curios_api" matches nothing, so the
    # dependency block was dead weight.
    unix = unix.replace('modId="curios_api"', 'modId="curios"')

    # Make the three hard dependencies actually mandatory, with ranges that
    # match what the bytecode calls (GeckoLib 4.x -- 5.x moved the packages;
    # Curios 5.x -- ICuriosHelper is gone in later lines).
    ranges = {
        "geckolib": "[4.2,5)",
        "playeranimator": "[1.0,)",
        "curios": "[5.2,6)",
    }
    for mod_id, vrange in ranges.items():
        pattern = re.compile(
            r'(\[\[dependencies\.' + NS + r'\]\]\s*\n'
            r'\s*modId="' + re.escape(mod_id) + r'"\s*\n'
            r'\s*mandatory=)false(\s*\n'
            r'\s*versionRange=")\[0,\)(")',
            re.MULTILINE,
        )
        new, n = pattern.subn(r"\g<1>true\g<2>" + vrange + r"\g<3>", unix)
        if n:
            unix = new
            print(f"  mods.toml: {mod_id} -> mandatory=true, versionRange={vrange}")
        else:
            print(f"    WARNING could not harden dependency {mod_id}")

    return unix.replace("\n", nl).encode("utf-8")


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src, dst = sys.argv[1], sys.argv[2]

    additions: dict[str, bytes] = {}

    # A -------------------------------------------------------------------
    for egg in SPAWN_EGGS:
        additions[f"assets/{NS}/models/item/{egg}.json"] = blob(SPAWN_EGG_MODEL)
    print(f"A. spawn egg models queued: {len(SPAWN_EGGS)}")

    # D -------------------------------------------------------------------
    for recipe, ingredient in RECIPE_UNLOCKS.items():
        path = f"data/{NS}/advancements/recipes/{recipe}.json"
        additions[path] = blob(recipe_advancement(recipe, ingredient))
    print(f"D. recipe-book unlock advancements queued: {len(RECIPE_UNLOCKS)}")

    with zipfile.ZipFile(src) as zin:
        names = set(zin.namelist())

        if MODS_TOML not in names:
            print(f"ERROR: {MODS_TOML} not found in {src}")
            return 1

        # every recipe we unlock must really exist
        for recipe in RECIPE_UNLOCKS:
            p = f"data/{NS}/recipes/{recipe}.json"
            if p not in names:
                print(f"ERROR: unlock references missing recipe {p}")
                return 1

        # never silently clobber something that already ships
        clash = sorted(n for n in additions if n in names)
        if clash:
            print("ERROR: would overwrite existing entries:", clash)
            return 1

        tmp = dst + ".tmp"
        patched = 0
        classes = 0
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED,
                             compresslevel=9) as zout:
            for info in zin.infolist():
                data = zin.read(info.filename)
                if info.filename.endswith(".class"):
                    classes += 1

                name = info.filename
                if name == MODS_TOML:
                    print("Patching", name)
                    data = fix_mods_toml(data)
                    patched += 1
                elif name.startswith(f"data/{NS}/advancements/") \
                        and name.endswith(".json"):
                    stem = os.path.basename(name)[:-5]
                    if stem in ICON_FIXES or stem == "adv_physics":
                        adv = json.loads(data.decode("utf-8"))
                        if stem in ICON_FIXES:
                            old = adv["display"]["icon"].get("item")
                            adv["display"]["icon"] = {"item": ICON_FIXES[stem]}
                            print(f"  {stem}: icon {old} -> "
                                  f"{ICON_FIXES[stem]}")
                        if stem == "adv_physics":
                            adv["criteria"] = PHYSICS_CRITERIA
                            print(f"  {stem}: criteria impossible -> "
                                  f"entity_hurt_player (was unobtainable)")
                        data = blob(adv)
                        patched += 1

                out = zipfile.ZipInfo(name, date_time=info.date_time)
                out.compress_type = zipfile.ZIP_DEFLATED
                out.external_attr = info.external_attr
                out.internal_attr = info.internal_attr
                out.create_system = info.create_system
                zout.writestr(out, data)

            for name in sorted(additions):
                zi = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = 0o644 << 16
                zout.writestr(zi, additions[name])

        os.replace(tmp, dst)

    print(f"\nPatched {patched} existing files, added {len(additions)} new "
          f"files, copied {classes} .class files through unmodified.")
    a, b = os.path.getsize(src), os.path.getsize(dst)
    print(f"{src}  {a / 1048576:.2f} MB")
    print(f"{dst}  {b / 1048576:.2f} MB  ({(b - a) / 1024:+.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
