import com.min01.tickrateapi.util.*;
import net.minecraft.world.entity.Entity;
import java.util.*;

/** Replays FlashTimeTickrateProcedure verbatim against the real API. */
public class Flash {
  static class E extends Entity {
    final UUID id=UUID.randomUUID(); final String name; double x;
    E(String n,double x){ name=n; this.x=x; }
    @Override public UUID m_20148_(){ return id; }
    @Override public boolean m_6084_(){ return true; }
    @Override public double m_20185_(){ return x; }
    @Override public double m_20186_(){ return 0; }
    @Override public double m_20189_(){ return 0; }
  }
  static final Map<UUID,Integer> recovering=new HashMap<>();

  /** Exact logic decompiled from the mod. */
  static void execute(List<E> all,double x,double y,double z){
    double radius=32.0; float slowRate=5.0f, normalRate=20.0f; int steps=5;
    for(E e:all){ double dx=e.m_20185_()-x; if(dx*dx<=radius*radius){ recovering.remove(e.m_20148_()); TickrateUtil.setTickrate(e,slowRate); } }
    for(E e:all){
      double dx=e.m_20185_()-x; double distSq=dx*dx;
      boolean outside=distSq>radius*radius;
      if(outside && TickrateUtil.hasTimer(e)){
        recovering.putIfAbsent(e.m_20148_(),0);
        int step=recovering.get(e.m_20148_()); ++step;
        if(step>=steps){ TickrateUtil.setTickrate(e,normalRate); recovering.remove(e.m_20148_()); }
        else { float t=(float)step/(float)steps; float rate=slowRate+(normalRate-slowRate)*t;
               TickrateUtil.setTickrate(e,rate); recovering.put(e.m_20148_(),step); }
      }
    }
  }

  public static void main(String[] a){
    E inside=new E("mob near flash",10);
    E outside=new E("mob far away",100);
    List<E> all=Arrays.asList(inside,outside);

    System.out.println("--- Flash Time active at x=0, radius 32 ---");
    for(int t=0;t<3;t++){ execute(all,0,0,0); TickrateUtil.advanceTick(); }
    System.out.printf("inside  rate=%.1f hasTimer=%b  (expect 5.0 / true  -> slowed)%n",
        TickrateUtil.getTickrate(inside),TickrateUtil.hasTimer(inside));
    System.out.printf("outside rate=%.1f hasTimer=%b  (expect 20.0 / false -> untouched)%n",
        TickrateUtil.getTickrate(outside),TickrateUtil.hasTimer(outside));
    if(TickrateUtil.getTickrate(inside)!=5.0f) throw new AssertionError("inside must be slowed");
    if(TickrateUtil.hasTimer(outside)) throw new AssertionError("outside must be untouched");

    System.out.println("\n--- mob walks out of the zone: ramp back to normal ---");
    inside.x=100;
    for(int t=0;t<6;t++){
      execute(all,0,0,0); TickrateUtil.advanceTick();
      System.out.printf("  step %d rate=%.1f hasTimer=%b%n",t+1,TickrateUtil.getTickrate(inside),TickrateUtil.hasTimer(inside));
    }
    System.out.printf("final hasTimer=%b (expect false -> fully released, no permanent slowdown)%n",
        TickrateUtil.hasTimer(inside));
    if(TickrateUtil.hasTimer(inside)) throw new AssertionError("entity must be fully released");

    System.out.println("\n--- Flash Time ends abruptly (mod stops calling) ---");
    E stuck=new E("mob mid-effect",5);
    TickrateUtil.setTickrate(stuck,5f);
    System.out.println("frozen mid-effect hasTimer="+TickrateUtil.hasTimer(stuck));
    for(int i=0;i<5;i++) TickrateUtil.advanceTick();
    System.out.printf("after abrupt stop hasTimer=%b (expect false -> self-heals, world never stays slow)%n",
        TickrateUtil.hasTimer(stuck));
    if(TickrateUtil.hasTimer(stuck)) throw new AssertionError("must self-heal");

    System.out.println("\nFLASH TIME INTEGRATION PASSED");
  }
}
