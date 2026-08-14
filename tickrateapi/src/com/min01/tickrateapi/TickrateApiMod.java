package com.min01.tickrateapi;

import net.minecraftforge.fml.common.Mod;

/**
 * Tickrate API - a small library for per-entity tickrate manipulation.
 *
 * <p>The mod id must stay {@code tickrateapi}: dependent mods declare it in
 * their {@code mods.toml}, and Forge refuses to load them if nothing provides it.
 */
@Mod(TickrateApiMod.MODID)
public class TickrateApiMod {
   public static final String MODID = "tickrateapi";

   public TickrateApiMod() {
      // Everything is wired through @Mod.EventBusSubscriber; nothing to do here.
   }
}
