#!/usr/bin/env python3
"""Compile and run the tickrateapi test suite.

Runs against the built jar if one exists, otherwise against build/classes.

    python3 test/run_tests.py [path/to/tickrateapi.jar]
"""

import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = ROOT / "build"
STUBS = BUILD / "stubs"
CLASSES = BUILD / "classes"
DEFAULT_JAR = ROOT.parent / "tickrateapi-1.0.0-forge-1.20.1.jar"

TESTS = [
    ("Link", "signature + linkage checks"),
    ("Sim", "tickrate timing, expiry, priority, clamping"),
    ("Flash", "Speedforce Flash Time integration"),
]


def find_tool(env_var, patterns, what):
    val = os.environ.get(env_var)
    if val and Path(val).exists():
        return val
    for pat in patterns:
        hits = sorted(Path("/").glob(pat.lstrip("/")))
        if hits:
            return str(hits[0])
    sys.exit(f"error: could not find {what}; set ${env_var}")


def main():
    jar = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_JAR
    java = find_tool("JAVA_BIN", ["/tmp/jdkpkg/**/bin/java", "/usr/bin/java"], "java")
    ecj = find_tool("ECJ_JAR",
                    ["/tmp/jdtls/**/org.eclipse.jdt.core.compiler.batch*.jar",
                     "/**/org.eclipse.jdt.core.compiler.batch*.jar"], "ECJ")

    if not STUBS.exists():
        sys.exit("error: build/stubs missing - run `python3 build.py` first")

    under_test = jar if jar.exists() else CLASSES
    if not Path(under_test).exists():
        sys.exit("error: nothing to test - run `python3 build.py` first")
    print(f"testing: {under_test}\n")

    out = HERE / "out"
    cp = os.pathsep.join([str(under_test), str(STUBS)])

    r = subprocess.run(
        [java, "-jar", ecj, "-source", "17", "-target", "17", "-nowarn",
         "-proc:none", "-cp", cp, "-d", str(out)]
        + [str(HERE / f"{n}.java") for n, _ in TESTS],
        capture_output=True, text=True)
    if r.returncode != 0:
        sys.stdout.write(r.stdout)
        sys.stderr.write(r.stderr)
        sys.exit("error: tests failed to compile")

    failed = []
    for name, desc in TESTS:
        print(f"{'=' * 62}\n{name} - {desc}\n{'=' * 62}")
        r = subprocess.run([java, "-cp", cp + os.pathsep + str(out), name],
                           capture_output=True, text=True)
        sys.stdout.write(r.stdout)
        if r.returncode != 0:
            sys.stderr.write(r.stderr)
            failed.append(name)
        print()

    if failed:
        sys.exit(f"FAILED: {', '.join(failed)}")
    print("all test suites passed")


if __name__ == "__main__":
    main()
