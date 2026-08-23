package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.ContainerLevelAccess;
import net.minecraft.world.inventory.CraftingMenu;

public class UtilityCommands {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        // /fly
        dispatcher.register(Commands.literal("fly")
            .requires(src -> src.hasPermission(2))
            .executes(ctx -> toggleFly(ctx, ctx.getSource().getPlayerOrException()))
            .then(Commands.argument("player", EntityArgument.player())
                .executes(ctx -> toggleFly(ctx, EntityArgument.getPlayer(ctx, "player")))));

        // /heal
        dispatcher.register(Commands.literal("heal")
            .requires(src -> src.hasPermission(2))
            .executes(ctx -> healPlayer(ctx, ctx.getSource().getPlayerOrException()))
            .then(Commands.argument("player", EntityArgument.player())
                .executes(ctx -> healPlayer(ctx, EntityArgument.getPlayer(ctx, "player")))));

        // /feed
        dispatcher.register(Commands.literal("feed")
            .requires(src -> src.hasPermission(2))
            .executes(ctx -> feedPlayer(ctx, ctx.getSource().getPlayerOrException()))
            .then(Commands.argument("player", EntityArgument.player())
                .executes(ctx -> feedPlayer(ctx, EntityArgument.getPlayer(ctx, "player")))));

        // /workbench / /craft
        dispatcher.register(Commands.literal("workbench")
            .executes(UtilityCommands::openWorkbench));
        dispatcher.register(Commands.literal("craft")
            .executes(UtilityCommands::openWorkbench));

        // /enderchest / /ec
        dispatcher.register(Commands.literal("enderchest")
            .executes(UtilityCommands::openEnderChest));
        dispatcher.register(Commands.literal("ec")
            .executes(UtilityCommands::openEnderChest));

        // /god
        dispatcher.register(Commands.literal("god")
            .requires(src -> src.hasPermission(2))
            .executes(ctx -> toggleGod(ctx, ctx.getSource().getPlayerOrException()))
            .then(Commands.argument("player", EntityArgument.player())
                .executes(ctx -> toggleGod(ctx, EntityArgument.getPlayer(ctx, "player")))));

        // /near
        dispatcher.register(Commands.literal("near")
            .executes(ctx -> listNear(ctx, 100))
            .then(Commands.argument("radius", IntegerArgumentType.integer(1))
                .executes(ctx -> listNear(ctx, IntegerArgumentType.getInteger(ctx, "radius")))));

        // /seen
        dispatcher.register(Commands.literal("seen")
            .then(Commands.argument("player", StringArgumentType.string())
                .executes(UtilityCommands::showSeen)));

        // /nickname / /nick
        dispatcher.register(Commands.literal("nickname")
            .then(Commands.literal("set")
                .then(Commands.argument("nick", StringArgumentType.string())
                    .executes(ctx -> setNick(ctx, ctx.getSource().getPlayerOrException(), StringArgumentType.getString(ctx, "nick")))))
            .then(Commands.literal("clear")
                .executes(ctx -> setNick(ctx, ctx.getSource().getPlayerOrException(), null)))
            .then(Commands.literal("setother")
                .requires(src -> src.hasPermission(2))
                .then(Commands.argument("player", EntityArgument.player())
                    .then(Commands.argument("nick", StringArgumentType.string())
                        .executes(ctx -> setNick(ctx, EntityArgument.getPlayer(ctx, "player"), StringArgumentType.getString(ctx, "nick")))))));

        dispatcher.register(Commands.literal("nick")
            .then(Commands.literal("set")
                .then(Commands.argument("nick", StringArgumentType.string())
                    .executes(ctx -> setNick(ctx, ctx.getSource().getPlayerOrException(), StringArgumentType.getString(ctx, "nick")))))
            .then(Commands.literal("clear")
                .executes(ctx -> setNick(ctx, ctx.getSource().getPlayerOrException(), null)))
            .then(Commands.literal("setother")
                .requires(src -> src.hasPermission(2))
                .then(Commands.argument("player", EntityArgument.player())
                    .then(Commands.argument("nick", StringArgumentType.string())
                        .executes(ctx -> setNick(ctx, EntityArgument.getPlayer(ctx, "player"), StringArgumentType.getString(ctx, "nick")))))));
    }

    private static int toggleFly(CommandContext<CommandSourceStack> ctx, ServerPlayer player) {
        boolean current = player.getAbilities().mayfly;
        player.getAbilities().mayfly = !current;
        if (!player.getAbilities().mayfly) {
            player.getAbilities().flying = false;
        }
        player.onUpdateAbilities();

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        data.setFlyEnabled(player.getUUID(), !current);

        String msg = !current ? "§aFlight enabled." : "§cFlight disabled.";
        player.sendSystemMessage(Component.literal(msg));
        if (player != ctx.getSource().getPlayer()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aToggled flight for " + player.getScoreboardName()), true);
        }
        return 1;
    }

    private static int healPlayer(CommandContext<CommandSourceStack> ctx, ServerPlayer player) {
        player.setHealth(player.getMaxHealth());
        player.getFoodData().eat(20, 20f);
        player.clearFire();
        player.removeAllEffects();
        player.sendSystemMessage(Component.literal("§aYou have been healed."));
        if (player != ctx.getSource().getPlayer()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aHealed " + player.getScoreboardName()), true);
        }
        return 1;
    }

    private static int feedPlayer(CommandContext<CommandSourceStack> ctx, ServerPlayer player) {
        player.getFoodData().eat(20, 20f);
        player.sendSystemMessage(Component.literal("§aYour hunger has been restored."));
        if (player != ctx.getSource().getPlayer()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aFed " + player.getScoreboardName()), true);
        }
        return 1;
    }

    private static int openWorkbench(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        player.openMenu(new SimpleMenuProvider(
            (id, inv, p) -> new CraftingMenu(id, inv, ContainerLevelAccess.create(player.level(), player.blockPosition())),
            Component.translatable("container.crafting")
        ));
        return 1;
    }

    private static int openEnderChest(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        player.openMenu(new SimpleMenuProvider(
            (id, inv, p) -> ChestMenu.threeRows(id, inv, player.getEnderChestInventory()),
            Component.translatable("container.enderchest")
        ));
        return 1;
    }

    private static int toggleGod(CommandContext<CommandSourceStack> ctx, ServerPlayer player) {
        boolean current = player.getAbilities().invulnerable;
        player.getAbilities().invulnerable = !current;
        player.onUpdateAbilities();

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        data.setGodEnabled(player.getUUID(), !current);

        String msg = !current ? "§aGod mode enabled." : "§cGod mode disabled.";
        player.sendSystemMessage(Component.literal(msg));
        if (player != ctx.getSource().getPlayer()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§aToggled god mode for " + player.getScoreboardName()), true);
        }
        return 1;
    }

    private static int listNear(CommandContext<CommandSourceStack> ctx, int radius) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        java.util.List<ServerPlayer> nearby = new java.util.ArrayList<>();
        for (ServerPlayer other : player.server.getPlayerList().getPlayers()) {
            if (other != player && other.level().dimension() == player.level().dimension()) {
                double dist = player.distanceTo(other);
                if (dist <= radius) {
                    nearby.add(other);
                }
            }
        }

        if (nearby.isEmpty()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§eNo players nearby within " + radius + " blocks."), false);
        } else {
            ctx.getSource().sendSuccess(() -> Component.literal("§aPlayers nearby within " + radius + " blocks:"), false);
            for (ServerPlayer other : nearby) {
                double dist = player.distanceTo(other);
                ctx.getSource().sendSuccess(() -> Component.literal(String.format("§e- %s (%.1f blocks)", other.getScoreboardName(), dist)), false);
            }
        }
        return 1;
    }

    private static int showSeen(CommandContext<CommandSourceStack> ctx) {
        String targetName = StringArgumentType.getString(ctx, "player");
        
        // Find if online first
        ServerPlayer target = ctx.getSource().getServer().getPlayerList().getPlayerByName(targetName);
        if (target != null) {
            ctx.getSource().sendSuccess(() -> Component.literal("§e" + targetName + " §ais currently §aonline§a."), false);
            return 1;
        }

        // Try offline saved data
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
        Long lastSeen = data.getLastSeen(targetName);
        if (lastSeen == null) {
            ctx.getSource().sendFailure(Component.literal("§cPlayer " + targetName + " has not been seen on this server."));
            return 0;
        }

        long diff = System.currentTimeMillis() - lastSeen;
        long secs = diff / 1000;
        long mins = secs / 60;
        long hours = mins / 60;
        long days = hours / 24;

        String ago;
        if (days > 0) ago = days + " days ago";
        else if (hours > 0) ago = hours + " hours ago";
        else if (mins > 0) ago = mins + " minutes ago";
        else ago = secs + " seconds ago";

        ctx.getSource().sendSuccess(() -> Component.literal("§e" + targetName + " §awas last seen §e" + ago + "§a."), false);
        return 1;
    }

    private static int setNick(CommandContext<CommandSourceStack> ctx, ServerPlayer player, String nick) {
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
        data.setNickname(player.getUUID(), nick);
        data.setNicknameNameMapping(player.getScoreboardName(), nick);

        player.refreshDisplayName();
        player.refreshTabListName();

        if (nick == null) {
            player.sendSystemMessage(Component.literal("§aYour nickname has been cleared."));
            if (player != ctx.getSource().getPlayer()) {
                ctx.getSource().sendSuccess(() -> Component.literal("§aCleared nickname for " + player.getScoreboardName()), true);
            }
        } else {
            player.sendSystemMessage(Component.literal("§aYour nickname has been set to: " + nick));
            if (player != ctx.getSource().getPlayer()) {
                ctx.getSource().sendSuccess(() -> Component.literal("§aSet nickname for " + player.getScoreboardName() + " to " + nick), true);
            }
        }
        return 1;
    }
}
