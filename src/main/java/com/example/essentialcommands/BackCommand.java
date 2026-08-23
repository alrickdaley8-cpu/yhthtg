package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;

public class BackCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("back")
            .executes(BackCommand::teleportBack));
    }

    private static int teleportBack(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        EssentialCommandsSavedData.Location loc = data.getBackLocation(player.getUUID());
        if (loc == null) {
            ctx.getSource().sendFailure(Component.literal("§cNo previous location found."));
            return 0;
        }

        // Save current location as back location before teleporting (toggles back-and-forth)
        EssentialCommandsSavedData.Location currentLoc = TeleportHelper.getCurrentLocation(player);
        data.setBackLocation(player.getUUID(), currentLoc);

        TeleportHelper.teleport(player, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aTeleported to your previous location."), false);
        return 1;
    }
}
