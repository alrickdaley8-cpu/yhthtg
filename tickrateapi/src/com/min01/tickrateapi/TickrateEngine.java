package com.min01.tickrateapi;

import com.min01.tickrateapi.util.TickrateTimer;
import com.min01.tickrateapi.util.TickrateUtil;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.EntityLeaveLevelEvent;
import net.minecraftforge.event.entity.living.LivingEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/**
 * Applies the tickrates recorded in {@link TickrateUtil} to living entities.
 *
 * <h2>How it works</h2>
 * Each entity carries a fractional accumulator. Every game tick the entity is
 * credited {@code tickrate / 20} ticks of "budget":
 * <ul>
 *   <li>budget &lt; 1 - the entity is running slow. Some ticks it has nothing
 *       banked, and its tick is cancelled. At a tickrate of 5 it earns 0.25
 *       per tick, so it ticks once every four game ticks.</li>
 *   <li>budget &gt; 1 - the entity is running fast. It ticks normally, and the
 *       whole extra ticks it has banked are run immediately as catch-up.</li>
 * </ul>
 * Because the accumulator keeps the remainder, non-integer rates such as 7.5
 * stay accurate over time rather than rounding to a stutter.
 *
 * <h2>Scope</h2>
 * This is an event-based implementation, so it governs the entities Forge
 * gives us a cancellable tick for: living entities. That covers players, mobs
 * and the entities a speedster mod cares about. It does not retime block
 * entities or the weather.
 */
@Mod.EventBusSubscriber(modid = TickrateApiMod.MODID)
public class TickrateEngine {

   /** Hard cap on catch-up ticks per entity per game tick. */
   private static final int MAX_CATCHUP = 20;

   /**
    * Cancelling {@code LivingTickEvent} is what makes an entity run slow.
    */
   @SubscribeEvent
   public static void onLivingTick(LivingEvent.LivingTickEvent event) {
      LivingEntity entity = event.getEntity();
      if (entity == null) {
         return;
      }
      TickrateTimer timer = TickrateUtil.getTimer(entity);
      if (timer == null) {
         return;
      }

      float rate = timer.getTickrate();

      // Frozen: never tick.
      if (rate <= 0.0F) {
         event.setCanceled(true);
         return;
      }

      // Vanilla speed: leave it alone entirely.
      if (rate == TickrateUtil.DEFAULT_TICKRATE) {
         return;
      }

      float budget = timer.getAccumulator() + rate / TickrateUtil.DEFAULT_TICKRATE;

      if (budget < 1.0F) {
         // Nothing banked yet - skip this tick.
         timer.setAccumulator(budget);
         event.setCanceled(true);
         return;
      }

      // Spend one whole tick on the tick that is about to happen naturally.
      budget -= 1.0F;

      // Anything still whole is catch-up: run it by hand.
      int extra = (int) budget;
      if (extra > 0) {
         if (extra > MAX_CATCHUP) {
            extra = MAX_CATCHUP;
         }
         budget -= extra;
         runCatchUp(entity, extra);
      }

      timer.setAccumulator(budget);
   }

   /**
    * Run extra ticks for a fast entity.
    *
    * <p>Guarded by a re-entrancy flag: {@code tick()} fires
    * {@code LivingTickEvent} again, and without the flag a fast entity would
    * recurse into this method and stack-overflow.
    */
   private static void runCatchUp(Entity entity, int count) {
      if (REENTRANT.get().booleanValue()) {
         return;
      }
      REENTRANT.set(Boolean.TRUE);
      try {
         for (int i = 0; i < count; i++) {
            if (!entity.m_6084_()) {
               break;
            }
            entity.m_8119_();
         }
      } catch (Throwable t) {
         // A modded entity throwing inside a catch-up tick must not take the
         // server down; the entity simply misses the extra tick.
      } finally {
         REENTRANT.set(Boolean.FALSE);
      }
   }

   private static final ThreadLocal<Boolean> REENTRANT = new ThreadLocal<Boolean>() {
      @Override
      protected Boolean initialValue() {
         return Boolean.FALSE;
      }
   };

   /** Drive the tick counter and expire stale temporary timers. */
   @SubscribeEvent
   public static void onServerTick(TickEvent.ServerTickEvent event) {
      if (event.phase == TickEvent.Phase.END) {
         TickrateUtil.advanceTick();
      }
   }

   /** Stop tracking entities that have gone away, so the maps cannot grow forever. */
   @SubscribeEvent
   public static void onLeave(EntityLeaveLevelEvent event) {
      Entity entity = event.getEntity();
      if (entity != null && !entity.m_6084_()) {
         TickrateUtil.removeTimer(entity);
      }
   }
}
