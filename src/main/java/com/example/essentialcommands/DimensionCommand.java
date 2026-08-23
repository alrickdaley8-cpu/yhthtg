package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.level.Level;
import java.util.Map;

public class DimensionCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("dimension")
            .requires(src -> src.hasPermission(2))
            .then(Commands.literal("create")
                .then(Commands.argument("name", StringArgumentType.string())
                    .executes(ctx -> createDimension(ctx, StringArgumentType.getString(ctx, "name"), "overworld"))
                    .then(Commands.argument("type", StringArgumentType.string())
                        .suggests((ctx, builder) -> SharedSuggestionProvider.suggest(new String[]{"overworld", "nether", "end"}, builder))
                        .executes(ctx -> createDimension(ctx, StringArgumentType.getString(ctx, "name"), StringArgumentType.getString(ctx, "type"))))))
            .then(Commands.literal("tp")
                .then(Commands.argument("name", StringArgumentType.string())
                    .suggests((ctx, builder) -> {
                        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
                        return SharedSuggestionProvider.suggest(data.getCustomDimensions().keySet(), builder);
                    })
                    .executes(DimensionCommand::teleportToDimension)))
            .then(Commands.literal("delete")
                .then(Commands.argument("name", StringArgumentType.string())
                    .suggests((ctx, builder) -> {
                        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
                        return SharedSuggestionProvider.suggest(data.getCustomDimensions().keySet(), builder);
                    })
                    .executes(DimensionCommand::deleteDimension)))
            .then(Commands.literal("list")
                .executes(DimensionCommand::listDimensions)));
    }

    private static int createDimension(CommandContext<CommandSourceStack> ctx, String name, String type) {
        name = name.toLowerCase();
        if (!name.matches("^[a-z0-9_-]+$")) {
            ctx.getSource().sendFailure(Component.literal("§cDimension name must be alphanumeric with underscores/hyphens only."));
            return 0;
        }

        MinecraftServer server = ctx.getSource().getServer();
        ResourceLocation resLoc = ResourceLocation.fromNamespaceAndPath(EssentialCommands.MODID, name);
        ResourceKey<Level> worldKey = ResourceKey.create(Registries.DIMENSION, resLoc);

        if (server.getLevel(worldKey) != null) {
            ctx.getSource().sendFailure(Component.literal("§cDimension '" + name + "' already exists!"));
            return 0;
        }

        ctx.getSource().sendSuccess(() -> Component.literal("§aGenerating dimension '" + name + "' of type '" + type + "'..."), true);

        ServerLevel level = DimensionManager.createDynamicDimension(server, name, type);
        if (level != null) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(server);
            data.addCustomDimension(name, type);
            ctx.getSource().sendSuccess(() -> Component.literal("§aSuccessfully generated and loaded dimension '" + name + "'!"), true);
            return 1;
        } else {
            ctx.getSource().sendFailure(Component.literal("§cFailed to generate dimension."));
            return 0;
        }
    }

    private static int teleportToDimension(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer player = ctx.getSource().getPlayer();
        if (player == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        String name = StringArgumentType.getString(ctx, "name").toLowerCase();
        MinecraftServer server = ctx.getSource().getServer();
        ResourceLocation resLoc = ResourceLocation.fromNamespaceAndPath(EssentialCommands.MODID, name);
        ResourceKey<Level> worldKey = ResourceKey.create(Registries.DIMENSION, resLoc);

        ServerLevel targetLevel = server.getLevel(worldKey);
        if (targetLevel == null) {
            ctx.getSource().sendFailure(Component.literal("§cDimension '" + name + "' is not loaded or does not exist."));
            return 0;
        }

        // Save back location before teleporting
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(server);
        data.setBackLocation(player.getUUID(), TeleportHelper.getCurrentLocation(player));

        // Teleport to spawn of the target level
        net.minecraft.core.BlockPos spawnPos = targetLevel.getSharedSpawnPos();
        float spawnAngle = targetLevel.getSharedSpawnAngle();
        player.teleportTo(targetLevel, spawnPos.getX() + 0.5, spawnPos.getY(), spawnPos.getZ() + 0.5, spawnAngle, 0.0f);

        ctx.getSource().sendSuccess(() -> Component.literal("§aTeleported to dimension '" + name + "'."), false);
        return 1;
    }

    private static int deleteDimension(CommandContext<CommandSourceStack> ctx) {
        String name = StringArgumentType.getString(ctx, "name").toLowerCase();
        MinecraftServer server = ctx.getSource().getServer();
        ResourceLocation resLoc = ResourceLocation.fromNamespaceAndPath(EssentialCommands.MODID, name);
        ResourceKey<Level> worldKey = ResourceKey.create(Registries.DIMENSION, resLoc);

        ServerLevel level = server.getLevel(worldKey);
        if (level == null) {
            ctx.getSource().sendFailure(Component.literal("§cDimension '" + name + "' does not exist."));
            return 0;
        }

        // Move all players inside the deleted dimension to overworld spawn
        ServerLevel overworld = server.overworld();
        net.minecraft.core.BlockPos spawnPos = overworld.getSharedSpawnPos();
        float spawnAngle = overworld.getSharedSpawnAngle();

        for (ServerPlayer player : level.players()) {
            player.teleportTo(overworld, spawnPos.getX() + 0.5, spawnPos.getY(), spawnPos.getZ() + 0.5, spawnAngle, 0.0f);
            player.sendSystemMessage(Component.literal("§cThe dimension you were in was deleted. Teleported to spawn."));
        }

        // Unregister from Levels map
        Map<ResourceKey<Level>, ServerLevel> levels = server.forgeGetWorldMap();
        levels.remove(worldKey);

        // Remove from SavedData
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(server);
        data.removeCustomDimension(name);

        ctx.getSource().sendSuccess(() -> Component.literal("§aDimension '" + name + "' deleted and unloaded successfully."), true);
        return 1;
    }

    private static int listDimensions(CommandContext<CommandSourceStack> ctx) {
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(ctx.getSource().getServer());
        Map<String, String> dims = data.getCustomDimensions();

        if (dims.isEmpty()) {
            ctx.getSource().sendSuccess(() -> Component.literal("§eThere are no custom dimensions generated."), false);
        } else {
            ctx.getSource().sendSuccess(() -> Component.literal("§aCustom Dimensions:"), false);
            for (Map.Entry<String, String> entry : dims.entrySet()) {
                ctx.getSource().sendSuccess(() -> Component.literal("§e- " + entry.getKey() + " §7(" + entry.getValue() + ")"), false);
            }
        }
        return 1;
    }
}
