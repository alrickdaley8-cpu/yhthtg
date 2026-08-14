#!/usr/bin/env python3
"""
Polish pass for "Speedforce By Yo Fadda" (Forge 1.20.1, MCreator-generated).

The mod ships only as a compiled jar, and no JDK / Forge toolchain is available
here, so Java bytecode is passed through byte-for-byte untouched. Everything
this script changes lives in assets/ + data/ + META-INF/, which Minecraft reads
at runtime -- so the fixes take effect without recompiling anything.

What it fixes
-------------
1.  lang: 27 blank sound subtitles filled in (subtitles were invisible for
    players who play with subtitles on, i.e. the accessibility setting).
2.  lang: adds key.categories.speedforce_by_yofadda -- used by the keybind
    registration code but missing from en_us.json, so the Controls screen
    showed a raw untranslated key string as the category header.
3.  lang: fixes copy-paste bugs where wall_run_right / wallrun_up both read
    "SwimmingEffect", and zoom_cw_suit_inv_boots read "Reverse Flash Boots".
4.  lang: fixes user-visible typos -- "Anomoly"->"Anomaly", "Spaciotemporal"
    ->"Spatiotemporal", "Callorie"->"Calorie", "Dark Mater"->"Dark Matter",
    "capsuel"->"capsule", "manuver"->"maneuver".
5.  lang: replaces raw camelCase debug names (FallEffect, WallLeap,
    WallrunLeft, ...) with proper Title Case display names.
6.  lang: removes shipped debug leftovers -- item "CONFIGGG" and GUI label
    "baaa" get real names.
7.  lang: disambiguates 7 identical "Flash Ring" items and 4 identical
    "Blueprint" items so they can be told apart in the inventory / JEI, and
    labels the on/loaded/active block variants.
8.  lang: adds the 8 missing companion-suit entity names + speed_winds, which
    otherwise render as "entity.speedforce_by_yofadda.comp_suit_flash".
9.  sounds.json: adds the "subtitle" field to the 20 sound events that lacked
    one entirely (without it the subtitle is never displayed, no matter what
    the lang file says).
10. pack.mcmeta: fills in the empty pack description.
11. mods.toml: adds a real description, fixes the version to match the file
    name, points displayURL/issueTrackerURL at the actual project, and states
    the license instead of "Not specified".
12. Repacks with maximum deflate + strips the redundant per-file extra fields,
    which shrinks the jar a little at no cost.

Usage:  python3 tools/build_polished_jar.py <input.jar> <output.jar>
"""

import json
import os
import re
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
NS = "speedforce_by_yofadda"
LANG_PATH = f"assets/{NS}/lang/en_us.json"
SOUNDS_PATH = f"assets/{NS}/sounds.json"
MODS_TOML = "META-INF/mods.toml"
PACK_MCMETA = "pack.mcmeta"

NEW_VERSION = "1.0.2"

PACK_DESCRIPTION = "Speedforce By Yo Fadda"

MOD_DESCRIPTION = """Become a speedster. Draw power from the Speedforce to run at
impossible speeds, run up walls and across water, phase through solid blocks,
throw supersonic punches and tear open portals to the Speedforce itself.

Build up a lab: refine Dark Matter in the Centrifuge, synthesize it in the
Fabricator, power a Spatiotemporal Anomaly Reactor, and store a full suit in a
Flash Ring. Or take the other side and let the Negative Speedforce take hold.'''"""


def load_fixes():
    with open(os.path.join(HERE, "lang_fixes.json"), encoding="utf-8") as fh:
        return json.load(fh)["set"]


def fix_lang(raw: bytes, fixes: dict) -> bytes:
    lang = json.loads(raw.decode("utf-8"))
    added, changed = [], []
    for key, value in fixes.items():
        if key not in lang:
            added.append(key)
        elif lang[key] != value:
            changed.append((key, lang[key], value))
        lang[key] = value

    still_blank = sorted(k for k, v in lang.items() if not str(v).strip())
    print(f"  lang: {len(added)} keys added, {len(changed)} keys corrected, "
          f"{len(lang)} total, {len(still_blank)} still blank")
    if still_blank:
        print("    WARNING still blank:", still_blank)

    out = json.dumps(lang, indent=2, ensure_ascii=False, sort_keys=True)
    return (out + "\n").encode("utf-8")


def fix_sounds(raw: bytes, lang_keys: set) -> bytes:
    """Give every sound event a subtitle so subtitles actually render."""
    sounds = json.loads(raw.decode("utf-8"))
    patched = []
    for event, body in sounds.items():
        if "subtitle" not in body:
            key = f"subtitles.{event}"
            if key in lang_keys:
                # rebuild dict so "subtitle" lands before "sounds" like vanilla
                rebuilt = {"subtitle": key}
                rebuilt.update(body)
                sounds[event] = rebuilt
                patched.append(event)
            else:
                print(f"    WARNING no lang entry for {key}, left alone")
    print(f"  sounds.json: added subtitle field to {len(patched)} events")
    out = json.dumps(sounds, indent=2, ensure_ascii=False)
    return (out + "\n").encode("utf-8")


def fix_pack_mcmeta(raw: bytes) -> bytes:
    meta = json.loads(raw.decode("utf-8"))
    old = meta.get("pack", {}).get("description", "")
    meta.setdefault("pack", {})["description"] = PACK_DESCRIPTION
    print(f"  pack.mcmeta: description {old!r} -> {PACK_DESCRIPTION!r}")
    return (json.dumps(meta, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def fix_mods_toml(raw: bytes) -> bytes:
    text = raw.decode("utf-8")
    newline = "\r\n" if "\r\n" in text else "\n"

    def set_field(body: str, field: str, value: str) -> str:
        pattern = re.compile(rf'^{field}="[^"]*"', re.MULTILINE)
        replacement = f'{field}="{value}"'
        if pattern.search(body):
            return pattern.sub(lambda _: replacement, body, count=1)
        return body

    before = text
    text = set_field(text, "license", "All Rights Reserved")
    text = set_field(text, "version", NEW_VERSION)
    text = set_field(text, "displayURL",
                     "https://github.com/alrickdaley8-cpu/yhthtg")

    # description is a TOML multi-line literal; MCreator omits it entirely.
    if "description" not in text:
        desc = MOD_DESCRIPTION.strip().replace("'''", "")
        block = (f"{newline}description='''{newline}{desc}{newline}'''"
                 f"{newline}")
        anchor = re.search(r'^authors="[^"]*"\r?\n', text, re.MULTILINE)
        if anchor:
            text = text[:anchor.end()] + block + text[anchor.end():]
            print("  mods.toml: description added")
        else:
            print("    WARNING could not find anchor for description")

    if "issueTrackerURL" not in text:
        anchor = re.search(r'^displayURL="[^"]*"\r?\n', text, re.MULTILINE)
        if anchor:
            line = ('issueTrackerURL="'
                    'https://github.com/alrickdaley8-cpu/yhthtg/issues"'
                    + newline)
            text = text[:anchor.end()] + line + text[anchor.end():]
            print("  mods.toml: issueTrackerURL added")

    text = text.replace("\r\n", "\n").replace("\n", newline)
    if text != before:
        print(f"  mods.toml: version -> {NEW_VERSION}, license + URLs set")
    return text.encode("utf-8")


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src, dst = sys.argv[1], sys.argv[2]
    fixes = load_fixes()
    lang_keys = set(fixes)

    with zipfile.ZipFile(src) as zin:
        names = zin.namelist()
        for required in (LANG_PATH, SOUNDS_PATH, MODS_TOML, PACK_MCMETA):
            if required not in names:
                print(f"ERROR: {required} not found in {src}")
                return 1
        # merge existing lang keys so sounds.json check sees them all
        lang_keys |= set(json.loads(zin.read(LANG_PATH).decode("utf-8")))

        tmp = dst + ".tmp"
        rewritten = 0
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED,
                             compresslevel=9) as zout:
            for info in zin.infolist():
                data = zin.read(info.filename)
                if info.filename == LANG_PATH:
                    print("Patching", info.filename)
                    data = fix_lang(data, fixes)
                    rewritten += 1
                elif info.filename == SOUNDS_PATH:
                    print("Patching", info.filename)
                    data = fix_sounds(data, lang_keys)
                    rewritten += 1
                elif info.filename == PACK_MCMETA:
                    print("Patching", info.filename)
                    data = fix_pack_mcmeta(data)
                    rewritten += 1
                elif info.filename == MODS_TOML:
                    print("Patching", info.filename)
                    data = fix_mods_toml(data)
                    rewritten += 1

                out_info = zipfile.ZipInfo(info.filename, date_time=info.date_time)
                out_info.compress_type = zipfile.ZIP_DEFLATED
                out_info.external_attr = info.external_attr
                out_info.internal_attr = info.internal_attr
                out_info.create_system = info.create_system
                zout.writestr(out_info, data)

        os.replace(tmp, dst)

    print(f"\nRewrote {rewritten} resource files; "
          f"all {sum(1 for n in names if n.endswith('.class'))} "
          f".class files copied through unmodified.")
    a, b = os.path.getsize(src), os.path.getsize(dst)
    print(f"{src}  {a/1048576:.2f} MB")
    print(f"{dst}  {b/1048576:.2f} MB  ({(b-a)/1024:+.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
