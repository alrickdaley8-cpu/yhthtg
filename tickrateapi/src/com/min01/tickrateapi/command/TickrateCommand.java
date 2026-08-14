package com.min01.tickrateapi.command;

import com.min01.tickrateapi.util.TickrateUtil;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.FloatArgumentType;
import com.mojang.brigadier.builder.RequiredArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;

import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.util.List;

/**
 * Registers {@code /setTickrate}, plus a lowercase {@code /settickrate} alias
 * (Brigadier literals are case-sensitive).
 *
 * <h2>Why the syntax is not the upstream selector syntax</h2>
 * Upstream's {@code /setTickrate entity <selector> <rate>} needs
 * {@code EntityArgument}, whose obfuscated 1.20.1 names could not be verified
 * in this build environment. Rather than emit an unverifiable obfuscated call
 * that would crash at runtime, this command is built only from Brigadier
 * (never obfuscated) and from mappings confirmed against real 1.20.1 bytecode.
 * The result is a smaller command surface that is guaranteed to link.
 *
 * <p>This costs nothing for Speedforce By Yo Fadda, which drives the API
 * through {@code TickrateUtil} directly, and whose own {@code
 * CancelTickrateCommand} intercepts and blocks every {@code settickrate*}
 * command before it can execute anyway.
 */
@Mod.EventBusSubscriber
public class TickrateCommand {

   @SubscribeEvent
   public static void onRegisterCommands(RegisterCommandsEvent event) {
      register(event.getDispatcher(), "setTickrate");
      register(event.getDispatcher(), "settickrate");
   }

   private static void register(CommandDispatcher<CommandSourceStack> dispatcher, String name) {
      dispatcher.register(
         Commands.m_82127_(name)
            // /setTickrate <rate>            - retime whoever ran it
            .then(rateArg().executes(ctx -> applySelf(ctx, false)))
            // /setTickrate permanent <rate>  - same, but a base timer
            .then(Commands.m_82127_("permanent")
               .then(rateArg().executes(ctx -> applySelf(ctx, true))))
            // /setTickrate nearby <radius> <rate>
            .then(Commands.m_82127_("nearby")
               .then(RequiredArgumentBuilder.<CommandSourceStack, Float>argument(
                        "radius", FloatArgumentType.floatArg(0.0F, 512.0F))
                  .then(rateArg().executes(ctx -> applyNearby(ctx)))))
            // /setTickrate clear
            .then(Commands.m_82127_("clear").executes(ctx -> clear(ctx)))
      );
   }

   private static RequiredArgumentBuilder<CommandSourceStack, Float> rateArg() {
      return RequiredArgumentBuilder.<CommandSourceStack, Float>argument(
         "rate", FloatArgumentType.floatArg(0.0F, 1000.0F));
   }

   private static int applySelf(CommandContext<CommandSourceStack> ctx, boolean permanent) {
      Entity self = ctx.getSource().m_81373_();
      if (self == null) {
         return 0;
      }
      float rate = FloatArgumentType.getFloat(ctx, "rate");
      if (permanent) {
         TickrateUtil.setBaseTickrate(self, rate);
      } else {
         TickrateUtil.setTickrate(self, rate);
      }
      feedback(self, "Tickrate set to " + rate + (permanent ? " (permanent)" : ""));
      return 1;
   }

   private static int applyNearby(CommandContext<CommandSourceStack> ctx) {
      CommandSourceStack source = ctx.getSource();
      Level level = source.getUnsidedLevel();
      if (level == null) {
         return 0;
      }
      float radius = FloatArgumentType.getFloat(ctx, "radius");
      float rate = FloatArgumentType.getFloat(ctx, "rate");

      Vec3 center = source.m_81371_();
      AABB box = new AABB(center, center).m_82400_(radius);
      List<Entity> found = level.m_45933_(null, box);

      int count = 0;
      if (found != null) {
         for (Entity e : found) {
            // A base timer is used here because a command runs once, and a
            // temporary timer would expire a few ticks later.
            TickrateUtil.setBaseTickrate(e, rate);
            count++;
         }
      }
      feedback(source.m_81373_(), "Tickrate of " + count + " entities set to " + rate);
      return count;
   }

   private static int clear(CommandContext<CommandSourceStack> ctx) {
      TickrateUtil.clearAll();
      feedback(ctx.getSource().m_81373_(), "Cleared all tickrate timers");
      return 1;
   }

   private static void feedback(Entity target, String message) {
      if (target instanceof Player) {
         ((Player) target).m_5661_(Component.m_237113_(message), false);
      }
   }
}
