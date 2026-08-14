package net.minecraftforge.event.entity.living;
import net.minecraftforge.eventbus.api.Event; import net.minecraft.world.entity.LivingEntity;
public class LivingEvent extends Event {
   public LivingEntity getEntity(){ return null; }
   public static class LivingTickEvent extends LivingEvent {}
}
