package com.mojang.brigadier.arguments;
import com.mojang.brigadier.context.CommandContext;
public class FloatArgumentType implements ArgumentType<Float> {
   public static FloatArgumentType floatArg(float min, float max){ return null; }
   public static float getFloat(CommandContext<?> ctx, String name){ return 0f; }
}
