package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import net.minecraft.commands.CommandSourceStack;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.neoforge.event.RegisterCommandsEvent;

public class CommandRegistration {
    @SubscribeEvent
    public static void onRegisterCommands(RegisterCommandsEvent event) {
        CommandDispatcher<CommandSourceStack> dispatcher = event.getDispatcher();
        
        HomeCommand.register(dispatcher);
        WarpCommand.register(dispatcher);
        SpawnCommand.register(dispatcher);
        TpaCommand.register(dispatcher);
        BackCommand.register(dispatcher);
        UtilityCommands.register(dispatcher);
        DimensionCommand.register(dispatcher);
    }
}
