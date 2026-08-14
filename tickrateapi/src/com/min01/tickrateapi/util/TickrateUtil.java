package com.min01.tickrateapi.util;

import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import net.minecraft.world.entity.Entity;

/**
 * Public entry point for tickrate manipulation.
 *
 * <p>Two kinds of timer exist:
 * <ul>
 *   <li><b>base</b> ({@link #setBaseTickrate}) - permanent. Set it once; it
 *       stays until removed.</li>
 *   <li><b>temporary</b> ({@link #setTickrate}) - must be re-applied every
 *       tick. If a caller stops refreshing it, it expires on its own after
 *       {@link #EXPIRY_TICKS} server ticks and the entity silently returns to
 *       its base rate. That expiry is deliberate: it means a mod that slows
 *       the world down and then crashes, unloads, or simply forgets to clean
 *       up cannot leave the world permanently frozen.</li>
 * </ul>
 *
 * <p>When two callers fight over the same entity in the same tick, the higher
 * {@code priority} wins; equal priorities are last-write-wins.
 *
 * <p>Entities are tracked by {@link UUID} rather than by reference so that a
 * timer survives an entity being reloaded, and so the client-side copy of an
 * entity resolves to the same timer in singleplayer.
 */
public final class TickrateUtil {
   /** Vanilla tickrate, in ticks per second. */
   public static final float DEFAULT_TICKRATE = 20.0F;

   /**
    * How many server ticks a temporary timer survives without being refreshed.
    * Two would be enough for a caller that runs every tick; three tolerates a
    * caller that runs slightly irregularly.
    */
   public static final int EXPIRY_TICKS = 3;

   private static final Map<UUID, TickrateTimer> BASE = new ConcurrentHashMap<UUID, TickrateTimer>();
   private static final Map<UUID, TickrateTimer> TEMP = new ConcurrentHashMap<UUID, TickrateTimer>();

   /** Server tick counter, advanced by the event handler. */
   private static volatile long currentTick = 0L;

   private TickrateUtil() {}

   // ------------------------------------------------------------------
   // Temporary tickrate
   // ------------------------------------------------------------------

   /**
    * Temporarily change the tickrate of an entity. <b>Must be called every
    * tick</b> for the effect to persist.
    *
    * <p>Passing exactly {@link #DEFAULT_TICKRATE} clears the temporary timer
    * instead of storing one, so that {@link #hasTimer} reports {@code false}
    * again. Callers that ramp an entity back to 20 to "release" it therefore
    * see the entity actually become untracked, rather than being stuck with a
    * timer that never goes away.
    */
   public static void setTickrate(Entity entity, float tickrate) {
      setTickrate(entity, tickrate, TickrateTimer.DEFAULT_PRIORITY);
   }

   /** As {@link #setTickrate(Entity, float)}, with an explicit priority. */
   public static void setTickrate(Entity entity, float tickrate, int priority) {
      if (entity == null) {
         return;
      }
      UUID id = entity.m_20148_();
      if (id == null) {
         return;
      }
      if (tickrate == DEFAULT_TICKRATE) {
         TEMP.remove(id);
         return;
      }
      TickrateTimer timer = TEMP.get(id);
      if (timer == null) {
         TEMP.put(id, new TickrateTimer(clamp(tickrate), priority, false, currentTick));
         return;
      }
      // Higher priority wins within a tick; equal priority is last-write-wins.
      if (priority >= timer.getPriority() || timer.getLastSet() != currentTick) {
         timer.setTickrate(clamp(tickrate));
         timer.setPriority(priority);
      }
      timer.setLastSet(currentTick);
   }

   // ------------------------------------------------------------------
   // Permanent tickrate
   // ------------------------------------------------------------------

   /** Permanently change the tickrate of an entity. Only needs calling once. */
   public static void setBaseTickrate(Entity entity, float tickrate) {
      setBaseTickrate(entity, tickrate, TickrateTimer.DEFAULT_PRIORITY);
   }

   /** As {@link #setBaseTickrate(Entity, float)}, with an explicit priority. */
   public static void setBaseTickrate(Entity entity, float tickrate, int priority) {
      if (entity == null) {
         return;
      }
      UUID id = entity.m_20148_();
      if (id == null) {
         return;
      }
      if (tickrate == DEFAULT_TICKRATE) {
         BASE.remove(id);
         return;
      }
      BASE.put(id, new TickrateTimer(clamp(tickrate), priority, true, currentTick));
   }

   // ------------------------------------------------------------------
   // Queries
   // ------------------------------------------------------------------

   /** @return {@code true} if this entity currently has any timer attached. */
   public static boolean hasTimer(Entity entity) {
      if (entity == null) {
         return false;
      }
      UUID id = entity.m_20148_();
      return id != null && (TEMP.containsKey(id) || BASE.containsKey(id));
   }

   /** @return the effective tickrate: temporary if present, else base, else 20. */
   public static float getTickrate(Entity entity) {
      TickrateTimer timer = getTimer(entity);
      return timer == null ? DEFAULT_TICKRATE : timer.getTickrate();
   }

   /** @return the effective timer for this entity, or {@code null}. */
   public static TickrateTimer getTimer(Entity entity) {
      if (entity == null) {
         return null;
      }
      UUID id = entity.m_20148_();
      if (id == null) {
         return null;
      }
      TickrateTimer temp = TEMP.get(id);
      return temp != null ? temp : BASE.get(id);
   }

   /** @return {@code true} if the entity is ticking at something other than 20. */
   public static boolean isModified(Entity entity) {
      return getTickrate(entity) != DEFAULT_TICKRATE;
   }

   // ------------------------------------------------------------------
   // Removal
   // ------------------------------------------------------------------

   /** Remove every timer from an entity, returning it to vanilla speed. */
   public static void removeTimer(Entity entity) {
      if (entity == null) {
         return;
      }
      UUID id = entity.m_20148_();
      if (id != null) {
         TEMP.remove(id);
         BASE.remove(id);
      }
   }

   /** Remove only the temporary timer, leaving any base timer in place. */
   public static void removeTemporaryTimer(Entity entity) {
      if (entity == null) {
         return;
      }
      UUID id = entity.m_20148_();
      if (id != null) {
         TEMP.remove(id);
      }
   }

   /** Drop every timer for every entity. */
   public static void clearAll() {
      TEMP.clear();
      BASE.clear();
   }

   /** Live, read-only view of the temporary timers, for debugging. */
   public static Map<UUID, TickrateTimer> getTemporaryTimers() {
      return Collections.unmodifiableMap(TEMP);
   }

   /** Live, read-only view of the base timers, for debugging. */
   public static Map<UUID, TickrateTimer> getBaseTimers() {
      return Collections.unmodifiableMap(BASE);
   }

   // ------------------------------------------------------------------
   // Internals, driven by the event handler
   // ------------------------------------------------------------------

   public static long getCurrentTick() {
      return currentTick;
   }

   /** Advance the tick counter and drop temporary timers nobody refreshed. */
   public static void advanceTick() {
      currentTick++;
      long cutoff = currentTick - EXPIRY_TICKS;
      for (Map.Entry<UUID, TickrateTimer> e : TEMP.entrySet()) {
         if (e.getValue().getLastSet() < cutoff) {
            TEMP.remove(e.getKey());
         }
      }
   }

   /**
    * Clamp to a sane band. Negative rates are meaningless, and an
    * unbounded upper rate would let one bad caller hang the server by asking
    * for millions of catch-up ticks in a single frame.
    */
   private static float clamp(float tickrate) {
      if (tickrate < 0.0F || Float.isNaN(tickrate)) {
         return 0.0F;
      }
      return tickrate > 1000.0F ? 1000.0F : tickrate;
   }
}
