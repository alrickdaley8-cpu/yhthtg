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

public class HomeCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("sethome")
            .executes(ctx -> setHome(ctx, "home"))
            .then(Commands.argument("name", StringArgumentType.string())
                .executes(ctx -> setHome(ctx, StringArgumentType.getString(ctx, "name")))));

        dispatcher.register(Commands.literal("home")
            .executes(ctx -> teleportHome(ctx, "home"))
            .then(Commands.argument("name", StringArgumentType.string())
                .suggests((ctx, builder) -> {
                    ServerPlayer player = ctx.getSource().getPlayer();
                    if (player != null) {
                        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
                        Map<String, EssentialCommandsSavedData.Location> homes = data.getHomes(player.getUUID());
                        return SharedSuggestionProvider.suggest(homes.keySet(), builder);
                    }
                    return builder.buildFuture();
                })
                .executes(ctx -> teleportHome(ctx, StringArgumentType.getString(ctx, "name")))));

        dispatcher.register(Commands.literal("delhome")
            .executes(ctx -> deleteHome(ctx, "home"))
            .then(Commands.argument("name", StringArgumentType.string())
                .suggests((ctx, builder) -> {
                    ServerPlayer player = ctx.getSource().getPlayer();
                    if (player != null) {
                        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
                        Map<String, EssentialCommandsSavedData.Location> homes = data.getHomes(player.getUUID());
                        return SharedSuggestionProvider.suggest(homes.keySet(), builder);
                    }
                    return builder.buildFuture();
                })
                .executes(ctx -> deleteHome(ctx, StringArgumentType.getString(ctx, "name")))));

        dispatcher.register(Commands.literal("homes")
            .executes(HomeCommand::listHomes));
    }

    private static int setHome(CommandContext<CommandSourceStack> ctx, String name) {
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

        data.setHome(player.getUUID(), name, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aHome '" + name + "' set successfully!"), false);
        return 1;
    }

    private static int teleportHome(CommandContext<CommandSourceStack> ctx, String name) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        EssentialCommandsSavedData.Location loc = data.getHome(player.getUUID(), name);
        if (loc == null) {
            ctx.getSource().sendFailure(Component.literal("§cHome '" + name + "' not found."));
            return 0;
        }

        // Save back location before teleporting
        data.setBackLocation(player.getUUID(), TeleportHelper.getCurrentLocation(player));

        TeleportHelper.teleport(player, loc);
        ctx.getSource().sendSuccess(() -> Component.literal("§aTeleported to home '" + name + "'."), false);
        return 1;
    }

    private static int deleteHome(CommandContext<CommandSourceStack> ctx, String name) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        if (data.deleteHome(player.getUUID(), name)) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aHome '" + name + "' deleted successfully!"), false);
            return 1;
        } else {
            ctx.getSource().sendFailure(Component.literal("§cHome '" + name + "' not found."));
            return 0;
        }
    }

    private static int listHomes(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        Map<String, EssentialCommandsSavedData.Location> homes = data.getHomes(player.getUUID());
        if (homes.isEmpty()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§eYou have no homes set."), false);
        } else {
            String list = String.join(", ", homes.keySet());
            ctx.getSource().sendSuccess(() -> Component.literal("§aYour homes: §e" + list), false);
        }
        return 1;
    }
}
