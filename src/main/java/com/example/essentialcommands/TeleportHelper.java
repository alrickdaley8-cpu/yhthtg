package com.example.essentialcommands;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;

public class TeleportHelper {
    public static void teleport(ServerPlayer player, EssentialCommandsSavedData.Location loc) {
        ResourceKey<Level> key = ResourceKey.create(Registries.DIMENSION, ResourceLocation.parse(loc.dimension));
        ServerLevel level = player.server.getLevel(key);
        if (level == null) {
            level = player.server.overworld();
        }
        player.teleportTo(level, loc.x, loc.y, loc.z, loc.yaw, loc.pitch);
    }

    public static EssentialCommandsSavedData.Location getCurrentLocation(ServerPlayer player) {
        return new EssentialCommandsSavedData.Location(
            player.level().dimension().location().toString(),
            player.getX(), player.getY(), player.getZ(),
            player.getYRot(), player.getXRot()
        );
    }
}
