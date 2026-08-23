package com.example.essentialcommands;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.context.CommandContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.network.chat.Component;

public class TpaCommand {
    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("tpa")
            .then(Commands.argument("target", EntityArgument.player())
                .executes(ctx -> sendTpa(ctx, TpaManager.RequestType.TPA))));

        dispatcher.register(Commands.literal("tpahere")
            .then(Commands.argument("target", EntityArgument.player())
                .executes(ctx -> sendTpa(ctx, TpaManager.RequestType.TPAHERE))));

        dispatcher.register(Commands.literal("tpaccept")
            .executes(TpaCommand::acceptTpa));

        dispatcher.register(Commands.literal("tpdeny")
            .executes(TpaCommand::denyTpa));
    }

    private static int sendTpa(CommandContext<CommandSourceStack> ctx, TpaManager.RequestType type) {
        ServerPlayer requester = ctx.getSource().getPlayer();
        if (requester == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        try {
            ServerPlayer target = EntityArgument.getPlayer(ctx, "target");
            if (requester.getUUID().equals(target.getUUID())) {
                ctx.getSource().sendFailure(Component.literal("§cYou cannot teleport to yourself!"));
                return 0;
            }

            TpaManager.sendRequest(requester, target, type);
            return 1;
        } catch (Exception e) {
            ctx.getSource().sendFailure(Component.literal("§cPlayer not found."));
            return 0;
        }
    }

    private static int acceptTpa(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer target = ctx.getSource().getPlayer();
        if (target == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        if (TpaManager.acceptRequest(target)) {
            return 1;
        } else {
            ctx.getSource().sendFailure(Component.literal("§cYou have no pending teleport requests."));
            return 0;
        }
    }

    private static int denyTpa(CommandContext<CommandSourceStack> ctx) {
        ServerPlayer target = ctx.getSource().getPlayer();
        if (target == null) {
            ctx.getSource().sendFailure(Component.literal("Only players can use this command."));
            return 0;
        }

        if (TpaManager.denyRequest(target)) {
            return 1;
        } else {
            ctx.getSource().sendFailure(Component.literal("§cYou have no pending teleport requests."));
            return 0;
        }
    }
}
