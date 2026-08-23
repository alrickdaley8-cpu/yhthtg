package com.example.essentialcommands;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.entity.living.LivingDeathEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;

@EventBusSubscriber(modid = EssentialCommands.MODID)
public class PlayerEventListener {
    @SubscribeEvent
    public static void onServerStarted(ServerStartedEvent event) {
        // Automatically load and recreate saved custom dimensions on server start
        DimensionManager.loadSavedDimensions(event.getServer());
    }

    @SubscribeEvent
    public static void onPlayerDeath(LivingDeathEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
            data.setBackLocation(player.getUUID(), TeleportHelper.getCurrentLocation(player));
        }
    }

    @SubscribeEvent
    public static void onPlayerJoin(PlayerEvent.PlayerLoggedInEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
            
            // Restore Flight and God mode statuses
            if (data.isFlyEnabled(player.getUUID())) {
                player.getAbilities().mayfly = true;
                player.onUpdateAbilities();
            }
            if (data.isGodEnabled(player.getUUID())) {
                player.getAbilities().invulnerable = true;
                player.onUpdateAbilities();
            }

            // Set last-seen info
            data.setLastSeen(player.getUUID(), player.getScoreboardName(), System.currentTimeMillis());
            
            player.refreshDisplayName();
            player.refreshTabListName();
        }
    }

    @SubscribeEvent
    public static void onPlayerLoggedOut(PlayerEvent.PlayerLoggedOutEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
            data.setLastSeen(player.getUUID(), player.getScoreboardName(), System.currentTimeMillis());
        }
    }

    @SubscribeEvent
    public static void onNameFormat(PlayerEvent.NameFormat event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
            String nick = data.getNickname(player.getUUID());
            if (nick != null && !nick.isEmpty()) {
                event.setDisplayname(Component.literal(nick));
            }
        }
    }

    @SubscribeEvent
    public static void onTabListNameFormat(PlayerEvent.TabListNameFormat event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            EssentialCommandsSavedData data = EssentialCommandsSavedData.get(player.server);
            String nick = data.getNickname(player.getUUID());
            if (nick != null && !nick.isEmpty()) {
                event.setDisplayName(Component.literal(nick));
            }
        }
    }
}
