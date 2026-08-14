package net.minecraft.world.level;
import java.util.List; import net.minecraft.world.entity.Entity; import net.minecraft.world.phys.AABB;
import net.minecraft.resources.ResourceKey;
public abstract class Level implements LevelAccessor {
   public boolean m_5776_(){ return false; }
   public ResourceKey<Level> m_46472_(){ return null; }
   public List<Entity> m_45933_(Entity e, AABB box){ return null; }
}
