import { ENV } from "./_core/env";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getSessionCookieName,
  getSessionCookieOptions,
} from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { getSindhuFamilyCapabilities, requireFamilyCapability } from "./_core/family-authorization";

export const appRouter = router({
  family: router({
    accessProfile: protectedProcedure.query(({ ctx }) => {
      const isMaster = Boolean(
        ENV.ownerOpenId && ctx.user.openId === ENV.ownerOpenId,
      );

      if (isMaster) {
        return {
          authenticated: true,
          role: "master" as const,
          capabilities: ["master_authorized"],
          masterControlsVisible: true,
        };
      }

      const role = ctx.user.role === "family" ? "family" : "user";

      return {
        authenticated: true,
        role,
        capabilities: getSindhuFamilyCapabilities(role),
        masterControlsVisible: false,
      };
    }),

    authorizeCapability: protectedProcedure
      .input(z.object({
        capability: z.enum([
          "assistant",
          "whatsapp",
          "youtube",
          "browser",
          "notes",
          "home_devices",
          "supported_bike",
        ]),
      }))
      .query(({ ctx, input }) => {
        const isMaster = Boolean(
          ENV.ownerOpenId && ctx.user.openId === ENV.ownerOpenId,
        );

        if (isMaster) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Family capability endpoint is not a Master endpoint",
          });
        }

        requireFamilyCapability(ctx.user.role, input.capability);

        return {
          authorized: true,
          role: "family" as const,
          capability: input.capability,
        };
      }),
  }),

  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),

    accessProfile: protectedProcedure.query(({ ctx }) => {
      const isMaster = Boolean(
        ENV.ownerOpenId && ctx.user.openId === ENV.ownerOpenId
      );
      const role = isMaster ? "master" : ctx.user.role;

      const familyCapabilities = [
        "assistant",
        "whatsapp",
        "youtube",
        "browser",
        "notes",
        "home_devices",
        "supported_bike",
      ];

      return {
        authenticated: true,
        role,
        capabilities: isMaster
          ? ["master_authorized"]
          : role === "family"
            ? familyCapabilities
            : ["assistant"],
        masterControlsVisible: false,
      };
    }),


    // FAMILY_ROLE_ASSIGNMENT_V1: only an authenticated admin can assign Family.
    setMemberRole: adminProcedure
      .input(z.object({
        userId: z.number().int().positive(),
        role: z.enum(["user", "family"]),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!ENV.ownerOpenId || ctx.user.openId !== ENV.ownerOpenId) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Master authorization required",
          });
        }
        const updated = await db.setNonAdminUserRole(input.userId, input.role);
        if (!updated) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "User not found or protected admin account",
          });
        }
        return { success: true };
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return {
        success: true,
      } as const;
    }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
