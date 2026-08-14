package net.minecraftforge.event;
import net.minecraftforge.eventbus.api.Event;
import net.minecraft.server.level.ServerLevel;
public class TickEvent extends Event {
   public enum Phase { START, END }
   public Phase phase;
   public static class ServerTickEvent extends TickEvent {}
   public static class ClientTickEvent extends TickEvent {}
   public static class LevelTickEvent extends TickEvent { public net.minecraft.world.level.Level level; }
}
