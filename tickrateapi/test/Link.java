import java.lang.reflect.*;
public class Link {
  public static void main(String[] a) throws Exception {
    Class<?> u = Class.forName("com.min01.tickrateapi.util.TickrateUtil");
    Class<?> ent = Class.forName("net.minecraft.world.entity.Entity");
    Method m1 = u.getMethod("setTickrate", ent, float.class);
    Method m2 = u.getMethod("hasTimer", ent);
    System.out.println("RESOLVED setTickrate -> " + m1);
    System.out.println("RESOLVED hasTimer    -> " + m2);
    if(!Modifier.isPublic(m1.getModifiers())||!Modifier.isStatic(m1.getModifiers())) throw new AssertionError("setTickrate not public static");
    if(!Modifier.isPublic(m2.getModifiers())||!Modifier.isStatic(m2.getModifiers())) throw new AssertionError("hasTimer not public static");
    if(m1.getReturnType()!=void.class) throw new AssertionError("setTickrate must return void");
    if(m2.getReturnType()!=boolean.class) throw new AssertionError("hasTimer must return boolean");
    // exercise with null entity (must not throw)
    m1.invoke(null, null, 5.0f);
    Object r = m2.invoke(null, (Object)null);
    System.out.println("null-safety OK, hasTimer(null)=" + r);
    System.out.println("ALL LINK CHECKS PASSED");
  }
}
