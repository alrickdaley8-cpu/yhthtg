# Tickrate API — Forge 1.20.1

A small library mod for per-entity tickrate manipulation: speed up, slow down
or freeze individual entities.

Speedforce By Yo Fadda declares `tickrateapi` as a **mandatory** dependency, so
Forge refuses to load the game without it. This is a clean-room implementation
of that API, built to satisfy exactly what the mod calls.

| | |
|---|---|
| **Jar** | `../tickrateapi-1.0.0-forge-1.20.1.jar` (~9 KB) |
| **Mod ID** | `tickrateapi` |
| **Minecraft / Loader** | 1.20.1 · Forge 47+ |

## Install

Drop `tickrateapi-1.0.0-forge-1.20.1.jar` into `mods/` alongside the Speedforce
jar. No configuration needed.

## Why this exists, and what it is not

This was written from scratch against the **call sites in the Speedforce
bytecode** — it is not a copy of min01's mod and shares no code with it. It
implements the two methods Speedforce actually links against, plus the
surrounding API needed to make them behave sensibly.

If you can reach CurseForge, **prefer the official
[Tickrate API](https://www.curseforge.com/minecraft/mc-mods/tickrate-api) by
min01**: it covers dimension-wide and area tickrates, particles, and block
entities, which this does not. This exists for the offline case, and it
implements the subset Speedforce needs.

### Scope

Implemented:

* per-entity tickrate, temporary and permanent
* priority arbitration between callers
* automatic expiry of abandoned timers
* fractional rates (7.5 tps is exact over time, not a stutter)
* `/setTickrate` command

Not implemented (present in the official mod):

* dimension-wide and area-based tickrate
* particle and block-entity retiming
* the F3+B tickrate-area debug overlay
* `EntityTickEvent`

Because this is event-based rather than mixin-based, it retimes **living
entities** — players and mobs, which is what Speedforce's Flash Time targets.
It does not retime block entities or weather.

## API

```java
import com.min01.tickrateapi.util.TickrateUtil;

// Temporary — must be called every tick, expires ~3 ticks after you stop.
TickrateUtil.setTickrate(entity, 5.0F);            // quarter speed
TickrateUtil.setTickrate(entity, 0.0F);            // frozen
TickrateUtil.setTickrate(entity, 5.0F, 2000);      // with priority

// Permanent — call once.
TickrateUtil.setBaseTickrate(entity, 40.0F);       // double speed

// Queries.
TickrateUtil.hasTimer(entity);
TickrateUtil.getTickrate(entity);

// Removal.
TickrateUtil.removeTimer(entity);
TickrateUtil.clearAll();
```

### Two behaviours worth knowing

**`setTickrate(entity, 20.0F)` clears the timer** rather than storing a
"20 tps" one, so `hasTimer` goes back to `false`. Speedforce relies on this:
`FlashTimeTickrateProcedure` ramps an entity 5 → 8 → 11 → 14 → 17 → 20 as it
leaves the Flash Time zone and uses `hasTimer` to decide when to stop tracking
it. Had 20 been stored as a live timer, `hasTimer` would stay `true` forever
and every entity that ever entered the zone would be re-ramped for the rest of
the session.

**Temporary timers expire after 3 unrefreshed ticks.** A mod that slows the
world and then crashes, unloads, or forgets to clean up cannot leave the world
permanently in slow motion — it self-heals.

## Command

`/setTickrate` (and lowercase `/settickrate`):

```
/setTickrate <rate>                    retime whoever ran it
/setTickrate permanent <rate>          same, as a base timer
/setTickrate nearby <radius> <rate>    retime everything within radius
/setTickrate clear                     drop all timers
```

This is **not** the upstream selector syntax (`/setTickrate entity @e[...]
<rate>`). Building that needs `EntityArgument`, whose obfuscated 1.20.1 name
could not be verified in the offline environment this was built in; emitting an
unverified obfuscated call would have compiled fine and then crashed at
runtime. Every symbol used here was confirmed against real 1.20.1 bytecode
instead.

That costs Speedforce nothing: it drives the API through `TickrateUtil`
directly, and its own `CancelTickrateCommand` intercepts and blocks every
`settickrate*` command before it can run anyway ("Ha! Nice Try Lmao.").

## How the retiming works

Each entity keeps a fractional accumulator. Every game tick it is credited
`tickrate / 20` ticks of budget:

* **budget < 1** — running slow, so `LivingTickEvent` is cancelled. At rate 5
  it earns 0.25/tick and therefore ticks once every four game ticks.
* **budget ≥ 1** — it ticks normally, and any whole ticks still banked are run
  immediately as catch-up (capped at 20 per tick, re-entrancy guarded).

Keeping the remainder is what makes non-integer rates accurate over time.

## Building

Needs a JRE and ECJ (the Eclipse batch compiler); no Gradle, no ForgeGradle,
no network.

```bash
python3 build.py                    # -> ../tickrateapi-1.0.0-forge-1.20.1.jar
python3 test/run_tests.py           # compile + run all three suites
```

Override tool discovery with `JAVA_BIN` and `ECJ_JAR` if needed.

`stubs/` holds hand-written, signature-only Minecraft and Forge classes that
exist purely to satisfy the compiler. They are **never packaged** — `build.py`
fails the build if one leaks into the jar, since a stub `net/minecraft/...`
class would shadow the real game class and break Minecraft. At runtime every
one of those symbols binds to the real classes Forge provides.

Every obfuscated (SRG) name used — `m_20148_` (`getUUID`), `m_8119_` (`tick`),
`m_6084_` (`isAlive`), `m_45933_` (`getEntities`), `m_82400_` (`inflate`),
`m_81373_`, `m_81371_`, `m_5661_`, `m_237113_`, `m_82127_` — was taken from the
Speedforce jar's own constant pool, which is ground truth for this exact
Minecraft version.

## Tests

`python3 test/run_tests.py` runs three suites against the built jar:

* **Link** — reflectively resolves `setTickrate(Entity,float)` and
  `hasTimer(Entity)`, asserting the exact modifiers, parameters and return
  types the Speedforce bytecode expects, and checks null-safety.
* **Sim** — timing accuracy at 0/5/7.5/10/20/40/60 tps, release semantics,
  auto-expiry, base-timer persistence, priority arbitration, clamping of
  negative/huge/NaN input.
* **Flash** — replays the decompiled `FlashTimeTickrateProcedure` logic
  verbatim: entities inside the 32-block radius drop to 5 tps, entities outside
  are untouched, a mob leaving the zone ramps back and is fully released, and
  an abrupt end to Flash Time self-heals.

## Caveat

This has been verified by compilation, bytecode-signature matching, JVM
linkage, and behavioural simulation, but **it has not been run inside an actual
Minecraft client** — there is no Minecraft or Forge in the build environment.
The logic is tested and the linkage is proven; a real in-game smoke test is
still worth doing.

## License

MIT. Clean-room implementation. "Tickrate API" and the `com.min01` package name
originate with min01, whose API shape this deliberately matches for
compatibility.
