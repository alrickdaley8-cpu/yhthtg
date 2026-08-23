package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;

public class SpawnCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("spawn")
            .executes(SpawnCommand::teleportSpawn));

        dispatcher.register(Commands.literal("setspawn")
            .requires(src -> src.hasPermission(2))
            .executes(SpawnCommand::setSpawn));
    }

    private static int teleportSpawn(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        EssentialCommandsSavedData.Location loc = data.getSpawn();
        
        if (loc == null) {
            // Default to overworld spawn
            var overworld = player.server.overworld();
            var spawnPos = overworld.getSharedSpawnPos();
            var spawnAngle = overworld.getSharedSpawnAngle();
            loc = new EssentialCommandsSavedData.Location(
                "minecraft:overworld",
                spawnPos.getX() + 0.5, spawnPos.getY(), spawnPos.getZ() + 0.5,
                spawnAngle, 0.0f
            );
        }

        // Save back location before teleporting
        data.setBackLocation(player.getUUID(), TeleportHelper.getCurrentLocation(player));

        TeleportHelper.teleport(player, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aTeleported to spawn."), false);
        return 1;
    }

    private static int setSpawn(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        String dimension = player.level().dimension().location().toString();
        EssentialCommandsSavedData.Location loc = new EssentialCommandsSavedData.Location(
            dimension, player.getX(), player.getY(), player.getZ(), player.getYRot(), player.getXRot()
        );

        data.setSpawn(loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aSpawn set successfully!"), true);
        return 1;
    }
}
