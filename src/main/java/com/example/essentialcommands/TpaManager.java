package com.example.essentialcommands;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;
import java.util.*;

public class TpaManager {
    public enum RequestType {
        TPA,
        TPAHERE
    }

    public static class TpaRequest {
        public final UUID requester;
        public final UUID target;
        public final RequestType type;
        public final long timestamp;

        public TpaRequest(UUID requester, UUID target, RequestType type) {
            this.requester = requester;
            this.target = target;
            this.type = type;
            this.timestamp = System.currentTimeMillis();
        }

        public boolean isExpired() {
            // Expire after 60 seconds
            return System.currentTimeMillis() - timestamp > 60000;
        }
    }

    // Target UUID -> List of pending requests from different requesters
    private static final Map<UUID, List<TpaRequest>> pendingRequests = new HashMap<>();

    public static void sendRequest(ServerPlayer requester, ServerPlayer target, RequestType type) {
        // Remove any existing request from this requester to this target
        List<TpaRequest> list = pendingRequests.computeIfAbsent(target.getUUID(), k -> new ArrayList<>());
        list.removeIf(req -> req.requester.equals(requester.getUUID()));

        list.add(new TpaRequest(requester.getUUID(), target.getUUID(), type));

        if (type == RequestType.TPA) {
            requester.sendSystemMessage(Component.literal("§aTeleport request sent to §e" + target.getScoreboardName() + "§a."));
            target.sendSystemMessage(Component.literal("§e" + requester.getScoreboardName() + " §ahas requested to teleport to you.\nType §e/tpaccept §aor §e/tpdeny §ato respond."));
        } else {
            requester.sendSystemMessage(Component.literal("§aTeleport-here request sent to §e" + target.getScoreboardName() + "§a."));
            target.sendSystemMessage(Component.literal("§e" + requester.getScoreboardName() + " §ahas requested that you teleport to them.\nType §e/tpaccept §aor §e/tpdeny §ato respond."));
        }
    }

    public static boolean acceptRequest(ServerPlayer target) {
        List<TpaRequest> list = pendingRequests.get(target.getUUID());
        if (list == null || list.isEmpty()) {
            return false;
        }

        // Get the latest request
        TpaRequest request = null;
        for (int i = list.size() - 1; i >= 0; i--) {
            TpaRequest r = list.get(i);
            if (!r.isExpired()) {
                request = r;
                list.remove(i);
                break;
            } else {
                list.remove(i);
            }
        }

        if (request == null) {
            return false;
        }

        ServerPlayer requesterPlayer = target.server.getPlayerList().getPlayer(request.requester);
        if (requesterPlayer == null) {
            target.sendSystemMessage(Component.literal("§cThe player who sent the request is no longer online."));
            return true;
        }

        EssentialCommandsSavedData data = EssentialCommandsSavedData.get(target.server);

        if (request.type == RequestType.TPA) {
            // Teleport requester to target
            data.setBackLocation(requesterPlayer.getUUID(), TeleportHelper.getCurrentLocation(requesterPlayer));
            TeleportHelper.teleport(requesterPlayer, TeleportHelper.getCurrentLocation(target));
            requesterPlayer.sendSystemMessage(Component.literal("§aTeleport request accepted. Teleporting..."));
            target.sendSystemMessage(Component.literal("§aYou accepted the teleport request."));
        } else {
            // Teleport target to requester
            data.setBackLocation(target.getUUID(), TeleportHelper.getCurrentLocation(target));
            TeleportHelper.teleport(target, TeleportHelper.getCurrentLocation(requesterPlayer));
            requesterPlayer.sendSystemMessage(Component.literal("§aYour teleport-here request was accepted."));
            target.sendSystemMessage(Component.literal("§aTeleporting to §e" + requesterPlayer.getScoreboardName() + "§a..."));
        }

        return true;
    }

    public static boolean denyRequest(ServerPlayer target) {
        List<TpaRequest> list = pendingRequests.get(target.getUUID());
        if (list == null || list.isEmpty()) {
            return false;
        }

        // Get the latest request
        TpaRequest request = null;
        for (int i = list.size() - 1; i >= 0; i--) {
            TpaRequest r = list.get(i);
            if (!r.isExpired()) {
                request = r;
                list.remove(i);
                break;
            } else {
                list.remove(i);
            }
        }

        if (request == null) {
            return false;
        }

        ServerPlayer requesterPlayer = target.server.getPlayerList().getPlayer(request.requester);
        if (requesterPlayer != null) {
            requesterPlayer.sendSystemMessage(Component.literal("§cYour teleport request to §e" + target.getScoreboardName() + " §cwas denied."));
        }

        target.sendSystemMessage(Component.literal("§aYou denied the teleport request."));
        return true;
    }
}
