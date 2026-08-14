package com.min01.tickrateapi.util;

/**
 * Holds the tickrate state for a single entity.
 *
 * <p>{@code accumulator} carries the fractional part of a tick between game
 * ticks so that non-integer tickrates stay smooth over time instead of
 * rounding away. A tickrate of 5 means the entity is allowed to tick once
 * every four game ticks; a tickrate of 40 means it ticks twice per game tick.
 */
public class TickrateTimer {
   /** Vanilla tickrate. */
   public static final float DEFAULT_TICKRATE = 20.0F;
   /** Priority used when a caller does not specify one. */
   public static final int DEFAULT_PRIORITY = 1000;

   private float tickrate;
   private int priority;
   /** Base timers persist; temporary ones expire when no longer refreshed. */
   private boolean permanent;
   /** Server tick on which this timer was last written. */
   private long lastSet;
   private float accumulator;

   public TickrateTimer(float tickrate, int priority, boolean permanent, long now) {
      this.tickrate = tickrate;
      this.priority = priority;
      this.permanent = permanent;
      this.lastSet = now;
      this.accumulator = 0.0F;
   }

   public static TickrateTimer createDefault() {
      return new TickrateTimer(DEFAULT_TICKRATE, DEFAULT_PRIORITY, false, 0L);
   }

   public static TickrateTimer createWithTickrate(float tickrate) {
      return new TickrateTimer(tickrate, DEFAULT_PRIORITY, false, 0L);
   }

   public float getTickrate() { return this.tickrate; }
   public void setTickrate(float tickrate) { this.tickrate = tickrate; }

   public int getPriority() { return this.priority; }
   public void setPriority(int priority) { this.priority = priority; }

   public boolean isPermanent() { return this.permanent; }
   public void setPermanent(boolean permanent) { this.permanent = permanent; }

   public long getLastSet() { return this.lastSet; }
   public void setLastSet(long lastSet) { this.lastSet = lastSet; }

   public float getAccumulator() { return this.accumulator; }
   public void setAccumulator(float accumulator) { this.accumulator = accumulator; }

   @Override
   public String toString() {
      return "TickrateTimer[rate=" + this.tickrate + ", priority=" + this.priority
           + ", permanent=" + this.permanent + "]";
   }
}
