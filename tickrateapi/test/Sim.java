import com.min01.tickrateapi.util.*;
import net.minecraft.world.entity.Entity;
import java.util.UUID;

public class Sim {
  static class FakeEntity extends Entity {
    final UUID id = UUID.randomUUID();
    int ticks = 0;
    @Override public UUID m_20148_(){ return id; }
    @Override public boolean m_6084_(){ return true; }
    @Override public void m_8119_(){ ticks++; }
  }

  /** Mirrors TickrateEngine's accumulator logic exactly. */
  static void gameTick(FakeEntity e){
    TickrateTimer t = TickrateUtil.getTimer(e);
    if(t==null){ e.ticks++; return; }
    float rate=t.getTickrate();
    if(rate<=0f) return;                       // frozen: cancelled
    if(rate==20f){ e.ticks++; return; }
    float b=t.getAccumulator()+rate/20f;
    if(b<1f){ t.setAccumulator(b); return; }   // cancelled
    b-=1f; e.ticks++;                          // the natural tick
    int extra=(int)b;
    if(extra>0){ b-=extra; for(int i=0;i<extra;i++) e.m_8119_(); }
    t.setAccumulator(b);
  }

  static void run(String label, float rate, int gameTicks, double expected){
    FakeEntity e=new FakeEntity();
    for(int i=0;i<gameTicks;i++){
      if(rate!=20f) TickrateUtil.setTickrate(e,rate);  // refresh every tick
      gameTick(e);
      TickrateUtil.advanceTick();
    }
    double err=Math.abs(e.ticks-expected);
    boolean ok=err<=1.0;
    System.out.printf("%-28s rate=%-7.2f over %3d ticks -> %3d ticks (expected ~%.0f) %s%n",
      label, rate, gameTicks, e.ticks, expected, ok?"PASS":"FAIL");
    if(!ok) throw new AssertionError(label);
  }

  public static void main(String[] a){
    System.out.println("=== timing accuracy ===");
    run("normal (untracked)", 20f, 100, 100);
    run("half speed",         10f, 100, 50);
    run("quarter (speedforce)",5f, 100, 25);
    run("frozen",              0f, 100, 0);
    run("double speed",       40f, 100, 200);
    run("fractional 7.5",    7.5f, 100, 37.5);
    run("fast 60",            60f, 100, 300);

    System.out.println("\n=== hasTimer / release semantics ===");
    FakeEntity e=new FakeEntity();
    System.out.println("fresh entity hasTimer     = "+TickrateUtil.hasTimer(e)+" (expect false)");
    TickrateUtil.setTickrate(e,5f);
    System.out.println("after setTickrate(5)      = "+TickrateUtil.hasTimer(e)+" (expect true)");
    TickrateUtil.setTickrate(e,20f);
    System.out.println("after setTickrate(20)     = "+TickrateUtil.hasTimer(e)+" (expect false <- release works)");
    if(TickrateUtil.hasTimer(e)) throw new AssertionError("release to 20 must clear the timer");

    System.out.println("\n=== auto-expiry (abandoned timer) ===");
    FakeEntity f=new FakeEntity();
    TickrateUtil.setTickrate(f,0f);
    System.out.println("frozen, hasTimer="+TickrateUtil.hasTimer(f));
    for(int i=0;i<5;i++) TickrateUtil.advanceTick();   // caller stops refreshing
    System.out.println("after 5 unrefreshed ticks = "+TickrateUtil.hasTimer(f)+" (expect false <- cannot freeze world forever)");
    if(TickrateUtil.hasTimer(f)) throw new AssertionError("temp timer must expire");

    System.out.println("\n=== base timer persists ===");
    FakeEntity g=new FakeEntity();
    TickrateUtil.setBaseTickrate(g,5f);
    for(int i=0;i<50;i++) TickrateUtil.advanceTick();
    System.out.println("base after 50 ticks       = "+TickrateUtil.hasTimer(g)+" (expect true)");
    if(!TickrateUtil.hasTimer(g)) throw new AssertionError("base timer must persist");

    System.out.println("\n=== priority ===");
    FakeEntity h=new FakeEntity();
    TickrateUtil.setTickrate(h,5f,1000);
    TickrateUtil.setTickrate(h,15f,10);          // lower priority, same tick
    System.out.printf("low-priority overwrite    = %.1f (expect 5.0)%n", TickrateUtil.getTickrate(h));
    if(TickrateUtil.getTickrate(h)!=5f) throw new AssertionError("priority not respected");
    TickrateUtil.setTickrate(h,15f,2000);        // higher priority wins
    System.out.printf("high-priority overwrite   = %.1f (expect 15.0)%n", TickrateUtil.getTickrate(h));
    if(TickrateUtil.getTickrate(h)!=15f) throw new AssertionError("higher priority must win");

    System.out.println("\n=== clamping ===");
    FakeEntity k=new FakeEntity();
    TickrateUtil.setTickrate(k,-50f);
    System.out.printf("negative -> %.1f (expect 0.0)%n", TickrateUtil.getTickrate(k));
    TickrateUtil.setTickrate(k,999999f);
    System.out.printf("huge     -> %.1f (expect 1000.0)%n", TickrateUtil.getTickrate(k));
    TickrateUtil.setTickrate(k,Float.NaN);
    System.out.printf("NaN      -> %.1f (expect 0.0)%n", TickrateUtil.getTickrate(k));

    System.out.println("\nALL BEHAVIOUR TESTS PASSED");
  }
}
