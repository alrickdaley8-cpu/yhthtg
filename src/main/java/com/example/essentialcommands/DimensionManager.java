package com.example.essentialcommands;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ChunkProgressListener;
import net.minecraft.server.level.ChunkProgressListenerFactory;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.dimension.LevelStem;
import net.minecraft.world.level.storage.DerivedLevelData;
import net.minecraft.world.level.storage.LevelStorageSource;
import net.minecraft.server.level.RandomSequences;
import java.lang.reflect.Field;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.Executor;

public class DimensionManager {

    public static ServerLevel createDynamicDimension(MinecraftServer server, String dimensionName, String templateType) {
        ResourceLocation resLoc = ResourceLocation.fromNamespaceAndPath(EssentialCommands.MODID, dimensionName.toLowerCase());
        ResourceKey<Level> worldKey = ResourceKey.create(Registries.DIMENSION, resLoc);

        // Check if level already exists
        ServerLevel existing = server.getLevel(worldKey);
        if (existing != null) {
            return existing;
        }

        try {
            // Find fields by type in MinecraftServer
            ChunkProgressListenerFactory progressListenerFactory = null;
            LevelStorageSource.LevelStorageAccess storageSource = null;
            Executor executor = null;

            for (Field field : MinecraftServer.class.getDeclaredFields()) {
                if (field.getType() == ChunkProgressListenerFactory.class) {
                    field.setAccessible(true);
                    progressListenerFactory = (ChunkProgressListenerFactory) field.get(server);
                } else if (field.getType() == LevelStorageSource.LevelStorageAccess.class) {
                    field.setAccessible(true);
                    storageSource = (LevelStorageSource.LevelStorageAccess) field.get(server);
                } else if (field.getType() == Executor.class) {
                    field.setAccessible(true);
                    executor = (Executor) field.get(server);
                }
            }

            if (progressListenerFactory == null || storageSource == null) {
                throw new IllegalStateException("Failed to find private server fields for dynamic dimension creation.");
            }
            if (executor == null) {
                executor = server;
            }

            // Get LevelStem registry
            Registry<LevelStem> stemRegistry = server.registryAccess().registryOrThrow(Registries.LEVEL_STEM);
            
            ResourceKey<LevelStem> stemKey;
            if ("nether".equalsIgnoreCase(templateType)) {
                stemKey = LevelStem.NETHER;
            } else if ("end".equalsIgnoreCase(templateType)) {
                stemKey = LevelStem.END;
            } else {
                stemKey = LevelStem.OVERWORLD;
            }

            LevelStem levelStem = stemRegistry.get(stemKey);
            if (levelStem == null) {
                levelStem = stemRegistry.get(LevelStem.OVERWORLD);
            }

            // Create DerivedLevelData
            DerivedLevelData derivedLevelData = new DerivedLevelData(server.getWorldData(), server.getWorldData().overworldData());

            // Create ChunkProgressListener
            ChunkProgressListener chunkListener = progressListenerFactory.create(11);

            // Instantiate ServerLevel
            ServerLevel newWorld = new ServerLevel(
                server,
                executor,
                storageSource,
                derivedLevelData,
                worldKey,
                levelStem,
                chunkListener,
                server.getWorldData().isDebugWorld(),
                net.minecraft.world.level.levelgen.BiomeManager.obfuscateSeed(server.getWorldData().worldGenOptions().seed()),
                Collections.emptyList(), // special spawners
                false, // tickTime (false for non-overworld worlds)
                (RandomSequences) null
            );

            // Register WorldBorder listener (delegate overworld border)
            server.overworld().getWorldBorder().addListener(new net.minecraft.world.level.border.BorderChangeListener.DelegateBorderChangeListener(newWorld.getWorldBorder()));

            // Add level to MinecraftServer's levels map
            Map<ResourceKey<Level>, ServerLevel> levels = server.forgeGetWorldMap();
            levels.put(worldKey, newWorld);

            // Post load event (for compatibility with other mods)
            net.neoforged.neoforge.common.NeoForge.EVENT_BUS.post(new net.neoforged.neoforge.event.level.LevelEvent.Load(newWorld));

            EssentialCommands.LOGGER.info("Successfully registered custom dimension: " + worldKey.location());
            return newWorld;

        } catch (Exception e) {
            EssentialCommands.LOGGER.error("Error creating custom dimension: ", e);
            return null;
        }
    }

    public static void loadSavedDimensions(MinecraftServer server) {
        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(server);
        Map<String, String> dims = data.getCustomDimensions();
        if (!dims.isEmpty()) {
            EssentialCommands.LOGGER.info("Loading " + dims.size() + " saved custom dimensions...");
            for (Map.Entry<String, String> entry : dims.entrySet()) {
                createDynamicDimension(server, entry.getKey(), entry.getValue());
            }
        }
    }
}
