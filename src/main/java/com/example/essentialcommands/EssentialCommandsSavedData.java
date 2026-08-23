package com.example.essentialcommands;

import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.datafix.DataFixTypes;
import net.minecraft.world.level.saveddata.SavedData;
import java.util.*;

public class EssentialCommandsSavedData extends SavedData {
    public static class Location {
        public final String dimension;
        public final double x, y, z;
        public final float yaw, pitch;

        public Location(String dimension, double x, double y, double z, float yaw, float pitch) {
            this.dimension = dimension;
            this.x = x;
            this.y = y;
            this.z = z;
            this.yaw = yaw;
            this.pitch = pitch;
        }

        public CompoundTag toNBT() {
            CompoundTag tag = new CompoundTag();
            tag.putString("dimension", dimension);
            tag.putDouble("x", x);
            tag.putDouble("y", y);
            tag.putDouble("z", z);
            tag.putFloat("yaw", yaw);
            tag.putFloat("pitch", pitch);
            return tag;
        }

        public static Location fromNBT(CompoundTag tag) {
            return new Location(
                tag.getString("dimension"),
                tag.getDouble("x"),
                tag.getDouble("y"),
                tag.getDouble("z"),
                tag.getFloat("yaw"),
                tag.getFloat("pitch")
            );
        }
    }

    private final Map<UUID, Map<String, Location>> playerHomes = new HashMap<>();
    private final Map<String, Location> warps = new HashMap<>();
    private Location spawn = null;
    
    // Persistent player states
    private final Map<UUID, Location> backLocations = new HashMap<>();
    private final Map<UUID, Boolean> flyEnabled = new HashMap<>();
    private final Map<UUID, Boolean> godEnabled = new HashMap<>();
    private final Map<UUID, String> nicknames = new HashMap<>();
    private final Map<UUID, Long> lastSeen = new HashMap<>();
    private final Map<String, Long> lastSeenByName = new HashMap<>();
    private final Map<String, String> nicknameNameMapping = new HashMap<>();

    // Custom dimensions generated
    private final Map<String, String> customDimensions = new HashMap<>();

    public EssentialCommandsSavedData() {}

    public static EssentialCommandsSavedData get(MinecraftServer server) {
        return server.overworld().getDataStorage().computeIfAbsent(
            factory(),
            "essential_commands"
        );
    }

    public static SavedData.Factory<EssentialCommandsSavedData> factory() {
        return new SavedData.Factory<>(
            EssentialCommandsSavedData::new,
            EssentialCommandsSavedData::load,
            DataFixTypes.LEVEL
        );
    }

    public Map<String, Location> getHomes(UUID uuid) {
        return playerHomes.getOrDefault(uuid, Collections.emptyMap());
    }

    public Location getHome(UUID uuid, String name) {
        Map<String, Location> homes = playerHomes.get(uuid);
        return homes != null ? homes.get(name) : null;
    }

    public void setHome(UUID uuid, String name, Location loc) {
        playerHomes.computeIfAbsent(uuid, k -> new HashMap<>()).put(name, loc);
        setDirty();
    }

    public boolean deleteHome(UUID uuid, String name) {
        Map<String, Location> homes = playerHomes.get(uuid);
        if (homes != null && homes.remove(name) != null) {
            setDirty();
            return true;
        }
        return false;
    }

    public Map<String, Location> getWarps() {
        return warps;
    }

    public Location getWarp(String name) {
        return warps.get(name.toLowerCase());
    }

    public void setWarp(String name, Location loc) {
        warps.put(name.toLowerCase(), loc);
        setDirty();
    }

    public boolean deleteWarp(String name) {
        if (warps.remove(name.toLowerCase()) != null) {
            setDirty();
            return true;
        }
        return false;
    }

    public Location getSpawn() {
        return spawn;
    }

    public void setSpawn(Location loc) {
        this.spawn = loc;
        setDirty();
    }

    public Location getBackLocation(UUID uuid) {
        return backLocations.get(uuid);
    }

    public void setBackLocation(UUID uuid, Location loc) {
        backLocations.put(uuid, loc);
        setDirty();
    }

    public boolean isFlyEnabled(UUID uuid) {
        return flyEnabled.getOrDefault(uuid, false);
    }

    public void setFlyEnabled(UUID uuid, boolean enabled) {
        flyEnabled.put(uuid, enabled);
        setDirty();
    }

    public boolean isGodEnabled(UUID uuid) {
        return godEnabled.getOrDefault(uuid, false);
    }

    public void setGodEnabled(UUID uuid, boolean enabled) {
        godEnabled.put(uuid, enabled);
        setDirty();
    }

    public String getNickname(UUID uuid) {
        return nicknames.get(uuid);
    }

    public void setNickname(UUID uuid, String nick) {
        if (nick == null) {
            nicknames.remove(uuid);
        } else {
            nicknames.put(uuid, nick);
        }
        setDirty();
    }

    public void setNicknameNameMapping(String rawName, String nick) {
        if (nick == null) {
            nicknameNameMapping.remove(rawName);
        } else {
            nicknameNameMapping.put(rawName, nick);
        }
        setDirty();
    }

    public void setLastSeen(UUID uuid, String name, long timestamp) {
        lastSeen.put(uuid, timestamp);
        lastSeenByName.put(name, timestamp);
        setDirty();
    }

    public Long getLastSeen(String name) {
        return lastSeenByName.get(name);
    }

    public Map<String, String> getCustomDimensions() {
        return customDimensions;
    }

    public void addCustomDimension(String name, String type) {
        customDimensions.put(name, type);
        setDirty();
    }

    public void removeCustomDimension(String name) {
        customDimensions.remove(name);
        setDirty();
    }

    @Override
    public CompoundTag save(CompoundTag tag, HolderLookup.Provider lookupProvider) {
        // Save homes
        CompoundTag homesTag = new CompoundTag();
        for (Map.Entry<UUID, Map<String, Location>> entry : playerHomes.entrySet()) {
            CompoundTag playerHomesTag = new CompoundTag();
            for (Map.Entry<String, Location> homeEntry : entry.getValue().entrySet()) {
                playerHomesTag.put(homeEntry.getKey(), homeEntry.getValue().toNBT());
            }
            homesTag.put(entry.getKey().toString(), playerHomesTag);
        }
        tag.put("homes", homesTag);

        // Save warps
        CompoundTag warpsTag = new CompoundTag();
        for (Map.Entry<String, Location> entry : warps.entrySet()) {
            warpsTag.put(entry.getKey(), entry.getValue().toNBT());
        }
        tag.put("warps", warpsTag);

        // Save spawn
        if (spawn != null) {
            tag.put("spawn", spawn.toNBT());
        }

        // Save back locations
        CompoundTag backTag = new CompoundTag();
        for (Map.Entry<UUID, Location> entry : backLocations.entrySet()) {
            backTag.put(entry.getKey().toString(), entry.getValue().toNBT());
        }
        tag.put("backLocations", backTag);

        // Save fly
        CompoundTag flyTag = new CompoundTag();
        for (Map.Entry<UUID, Boolean> entry : flyEnabled.entrySet()) {
            flyTag.putBoolean(entry.getKey().toString(), entry.getValue());
        }
        tag.put("flyEnabled", flyTag);

        // Save god
        CompoundTag godTag = new CompoundTag();
        for (Map.Entry<UUID, Boolean> entry : godEnabled.entrySet()) {
            godTag.putBoolean(entry.getKey().toString(), entry.getValue());
        }
        tag.put("godEnabled", godTag);

        // Save nicknames
        CompoundTag nicksTag = new CompoundTag();
        for (Map.Entry<UUID, String> entry : nicknames.entrySet()) {
            nicksTag.putString(entry.getKey().toString(), entry.getValue());
        }
        tag.put("nicknames", nicksTag);

        // Save last seen mapping
        CompoundTag lastSeenTag = new CompoundTag();
        for (Map.Entry<UUID, Long> entry : lastSeen.entrySet()) {
            lastSeenTag.putLong(entry.getKey().toString(), entry.getValue());
        }
        tag.put("lastSeen", lastSeenTag);

        CompoundTag lastSeenByNameTag = new CompoundTag();
        for (Map.Entry<String, Long> entry : lastSeenByName.entrySet()) {
            lastSeenByNameTag.putLong(entry.getKey(), entry.getValue());
        }
        tag.put("lastSeenByName", lastSeenByNameTag);

        // Save custom dimensions
        CompoundTag dimsTag = new CompoundTag();
        for (Map.Entry<String, String> entry : customDimensions.entrySet()) {
            dimsTag.putString(entry.getKey(), entry.getValue());
        }
        tag.put("customDimensions", dimsTag);

        return tag;
    }

    public static EssentialCommandsSavedData load(CompoundTag tag, HolderLookup.Provider lookupProvider) {
        EssentialCommandsSavedData data = new EssentialCommandsSavedData();

        // Load homes
        if (tag.contains("homes")) {
            CompoundTag homesTag = tag.getCompound("homes");
            for (String uuidStr : homesTag.getAllKeys()) {
                try {
                    UUID uuid = UUID.fromString(uuidStr);
                    CompoundTag playerHomesTag = homesTag.getCompound(uuidStr);
                    Map<String, Location> homes = new HashMap<>();
                    for (String homeName : playerHomesTag.getAllKeys()) {
                        homes.put(homeName, Location.fromNBT(playerHomesTag.getCompound(homeName)));
                    }
                    data.playerHomes.put(uuid, homes);
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        // Load warps
        if (tag.contains("warps")) {
            CompoundTag warpsTag = tag.getCompound("warps");
            for (String warpName : warpsTag.getAllKeys()) {
                data.warps.put(warpName, Location.fromNBT(warpsTag.getCompound(warpName)));
            }
        }

        // Load spawn
        if (tag.contains("spawn")) {
            data.spawn = Location.fromNBT(tag.getCompound("spawn"));
        }

        // Load back locations
        if (tag.contains("backLocations")) {
            CompoundTag backTag = tag.getCompound("backLocations");
            for (String uuidStr : backTag.getAllKeys()) {
                try {
                    data.backLocations.put(UUID.fromString(uuidStr), Location.fromNBT(backTag.getCompound(uuidStr)));
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        // Load fly
        if (tag.contains("flyEnabled")) {
            CompoundTag flyTag = tag.getCompound("flyEnabled");
            for (String uuidStr : flyTag.getAllKeys()) {
                try {
                    data.flyEnabled.put(UUID.fromString(uuidStr), flyTag.getBoolean(uuidStr));
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        // Load god
        if (tag.contains("godEnabled")) {
            CompoundTag godTag = tag.getCompound("godEnabled");
            for (String uuidStr : godTag.getAllKeys()) {
                try {
                    data.godEnabled.put(UUID.fromString(uuidStr), godTag.getBoolean(uuidStr));
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        // Load nicknames
        if (tag.contains("nicknames")) {
            CompoundTag nicksTag = tag.getCompound("nicknames");
            for (String uuidStr : nicksTag.getAllKeys()) {
                try {
                    data.nicknames.put(UUID.fromString(uuidStr), nicksTag.getString(uuidStr));
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        // Load last seen
        if (tag.contains("lastSeen")) {
            CompoundTag lastSeenTag = tag.getCompound("lastSeen");
            for (String uuidStr : lastSeenTag.getAllKeys()) {
                try {
                    data.lastSeen.put(UUID.fromString(uuidStr), lastSeenTag.getLong(uuidStr));
                } catch (IllegalArgumentException e) {
                    // Ignore
                }
            }
        }

        if (tag.contains("lastSeenByName")) {
            CompoundTag lastSeenByNameTag = tag.getCompound("lastSeenByName");
            for (String name : lastSeenByNameTag.getAllKeys()) {
                data.lastSeenByName.put(name, lastSeenByNameTag.getLong(name));
            }
        }

        // Load custom dimensions
        if (tag.contains("customDimensions")) {
            CompoundTag dimsTag = tag.getCompound("customDimensions");
            for (String dimName : dimsTag.getAllKeys()) {
                data.customDimensions.put(dimName, dimsTag.getString(dimName));
            }
        }

        return data;
    }
}
