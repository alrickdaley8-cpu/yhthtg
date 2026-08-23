package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;
import java.util.Map;

public class WarpCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("setwarp")
            .requires(src -> src.hasPermission(2))
            .then(Commands.argument("name", StringArgumentType.string())
                .executes(WarpCommand::setWarp)));

        dispatcher.register(Commands.literal("warp")
            .then(Commands.argument("name", StringArgumentType.string())
                .suggests((ctx, builder) -> {
                    EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
                    return SharedSuggestionProvider.suggest(data.getWarps().keySet(), builder);
                })
                .executes(WarpCommand::teleportWarp)));

        dispatcher.register(Commands.literal("delwarp")
            .requires(src -> src.hasPermission(2))
            .then(Commands.argument("name", StringArgumentType.string())
                .suggests((ctx, builder) -> {
                    EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
                    return SharedSuggestionProvider.suggest(data.getWarps().keySet(), builder);
                })
                .executes(WarpCommand::deleteWarp)));

        dispatcher.register(Commands.literal("warps")
            .executes(WarpCommand::listWarps));
    }

    private static int setWarp(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        String name = StringArgumentType.getString(ctx, "name").toLowerCase();
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        String dimension = player.level().dimension().location().toString();
        EssentialCommandsSavedData.Location loc = new EssentialCommandsSavedData.Location(
            dimension, player.getX(), player.getY(), player.getZ(), player.getYRot(), player.getXRot()
        );

        data.setWarp(name, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aWarp '" + name + "' set successfully!"), true);
        return 1;
    }

    private static int teleportWarp(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        String name = StringArgumentType.getString(ctx, "name").toLowerCase();
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        EssentialCommandsSavedData.Location loc = data.getWarp(name);
        if (loc == null) {
            ctx.getSource().sendFailure(Component.literal("§cWarp '" + name + "' not found."));
            return 0;
        }

        // Save back location before teleporting
        data.setBackLocation(player.getUUID(), TeleportHelper.getCurrentLocation(player));

        TeleportHelper.teleport(player, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aTeleported to warp '" + name + "'."), false);
        return 1;
    }

    private static int deleteWarp(CommandContext<CommandSourceStack> ctx) {
        String name = StringArgumentType.getString(ctx, "name").toLowerCase();
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
        if (data.deleteWarp(name)) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aWarp '" + name + "' deleted successfully!"), true);
            return 1;
        } else {
            ctx.getSource().sendFailure(Component.literal("§cWarp '" + name + "' not found."));
            return 0;
        }
    }

    private static int listWarps(CommandContext<CommandSourceStack> ctx) {
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
        Map<String, EssentialCommandsSavedData.Location> warps = data.getWarps();
        if (warps.isEmpty()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§eThere are no warps set."), false);
        } else {
            String list = String.join(", ", warps.keySet());
            ctx.getSource().sendSuccess(() -> Component.literal("§aServer warps: §e" + list), false);
        }
        return 1;
    }
}
