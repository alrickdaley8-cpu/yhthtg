package net.minecraftforge.event;
import net.minecraftforge.eventbus.api.Event;
import com.mojang.brigadier.CommandDispatcher;
import net.minecraft.commands.CommandSourceStack;
public class RegisterCommandsEvent extends Event {
   public CommandDispatcher<CommandSourceStack> getDispatcher(){ return null; }
}
