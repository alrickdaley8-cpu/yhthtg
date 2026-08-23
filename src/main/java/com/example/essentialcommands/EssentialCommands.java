package com.example.essentialcommands;

import org.slf4j.Logger;
import com.mojang.logging.LogUtils;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;

@Mod(EssentialCommands.MODID)
public class EssentialCommands {
    public static final String MODID = "essentialcommands";
    public static final Logger LOGGER = LogUtils.getLogger();

    public EssentialCommands() {
        LOGGER.info("Initializing Essential Commands mod for NeoForge 1.21.1...");
        
        // Register events
        NeoForge.EVENT_BUS.register(CommandRegistration.class);
        NeoForge.EVENT_BUS.register(PlayerEventListener.class);
    }
}
