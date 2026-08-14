#!/usr/bin/env python3
"""Build tickrateapi-1.0.0-forge-1.20.1.jar.

Compiles src/ against the minimal Minecraft/Forge stubs in stubs/ and packages
the result. The stubs exist only to satisfy the compiler: they are NOT written
into the jar, so at runtime every one of those symbols resolves against the
real Minecraft and Forge classes provided by the game.

Requires ECJ (the Eclipse batch compiler) and a JRE. Point at them with
$ECJ_JAR and $JAVA_BIN, or let the script find them.

Usage:
    python3 build.py [output.jar]
"""

import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "src"
STUBS = HERE / "stubs"
RES = HERE / "resources"
BUILD = HERE / "build"
DEFAULT_OUT = HERE.parent / "tickrateapi-1.0.0-forge-1.20.1.jar"


def find_tool(env_var, patterns, what):
    val = os.environ.get(env_var)
    if val and Path(val).exists():
        return val
    for pat in patterns:
        hits = sorted(Path("/").glob(pat.lstrip("/")))
        if hits:
            return str(hits[0])
    sys.exit(
        f"error: could not locate {what}.\n"
        f"       set ${env_var} to its path and re-run."
    )


def run(cmd):
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.stdout.write(proc.stdout)
        sys.stderr.write(proc.stderr)
        sys.exit(f"error: command failed: {' '.join(cmd[:3])} ...")
    return proc.stdout


def javac(java, ecj, sources, classpath, outdir):
    outdir.mkdir(parents=True, exist_ok=True)
    cmd = [java, "-jar", ecj, "-source", "17", "-target", "17",
           "-nowarn", "-proc:none", "-d", str(outdir)]
    if classpath:
        cmd += ["-cp", os.pathsep.join(str(c) for c in classpath)]
    cmd += [str(s) for s in sources]
    out = run(cmd)
    if out.strip():
        print(out.strip())


def main():
    out_jar = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT

    java = find_tool("JAVA_BIN", ["/tmp/jdkpkg/**/bin/java", "/usr/bin/java"], "a java binary")
    ecj = find_tool(
        "ECJ_JAR",
        ["/tmp/jdtls/**/org.eclipse.jdt.core.compiler.batch*.jar",
         "/**/org.eclipse.jdt.core.compiler.batch*.jar"],
        "the ECJ compiler jar",
    )
    print(f"java : {java}")
    print(f"ecj  : {ecj}")

    if BUILD.exists():
        shutil.rmtree(BUILD)
    stub_out = BUILD / "stubs"
    cls_out = BUILD / "classes"

    print("\n[1/3] compiling stubs (compile-time only)")
    javac(java, ecj, sorted(STUBS.rglob("*.java")), [], stub_out)

    print("[2/3] compiling tickrateapi")
    javac(java, ecj, sorted(SRC.rglob("*.java")), [stub_out], cls_out)

    print("[3/3] packaging")
    classes = sorted(cls_out.rglob("*.class"))
    if not classes:
        sys.exit("error: no classes were produced")

    out_jar.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_jar, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr("META-INF/MANIFEST.MF", "Manifest-Version: 1.0\r\n\r\n")
        for f in classes:
            z.write(f, str(f.relative_to(cls_out)))
        for f in sorted(RES.rglob("*")):
            if f.is_file():
                z.write(f, str(f.relative_to(RES)))

    # Guard: a stub leaking into the jar would shadow real Minecraft classes
    # and break the game, so fail loudly rather than ship it.
    with zipfile.ZipFile(out_jar) as z:
        names = z.namelist()
    leaked = [n for n in names
              if n.startswith(("net/minecraft/", "net/minecraftforge/", "com/mojang/"))]
    if leaked:
        sys.exit(f"error: stub classes leaked into the jar: {leaked[:5]}")

    print(f"\nwrote {out_jar}  ({out_jar.stat().st_size:,} bytes, {len(names)} entries)")
    for n in names:
        print(f"  {n}")


if __name__ == "__main__":
    main()
