import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { clearAdminSession, isValidAdminCredentials, setAdminSession } from "./_core/adminAuth";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { createSiteReview, deleteSiteGallery, deleteSiteReview, getSiteMetrics, listSiteGallery, listSiteReviews, recordSiteMetric, updateSiteGallery, updateSiteReview } from "./db";

const reviewInput = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(80),
  rating: z.number().int().min(1).max(5),
  website: z.string().max(0).optional(),
});
const adminReviewInput = z.object({
  name: z.string().trim().min(2).max(120),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1200).optional().default(""),
  status: z.enum(["pending", "approved", "rejected"]),
});
const recentSubmissions = new Map<string, number>();
const RATE_LIMIT_MS = 60_000;

function getRequestKey(req: { ip?: string; headers: Record<string, unknown> }) {
  return req.ip || String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  adminAuth: router({
    status: publicProcedure.query(({ ctx }) => ({ authenticated: ctx.adminAuthenticated || ctx.user?.role === "admin" })),
    login: publicProcedure.input(z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1).max(200) })).mutation(({ ctx, input }) => {
      if (!isValidAdminCredentials(input.email, input.password)) throw new TRPCError({ code: "UNAUTHORIZED", message: "E-mail ou senha inválidos." });
      setAdminSession(ctx.res, ctx.req);
      return { success: true as const };
    }),
    logout: publicProcedure.mutation(({ ctx }) => { clearAdminSession(ctx.res, ctx.req); return { success: true as const }; }),
  }),
  reviews: router({
    list: publicProcedure.query(() => listSiteReviews({ approvedOnly: true })),
    create: publicProcedure.input(reviewInput).mutation(async ({ ctx, input }) => {
      if (input.website) throw new TRPCError({ code: "BAD_REQUEST", message: "Envio inválido" });
      const key = getRequestKey(ctx.req);
      const last = recentSubmissions.get(key) ?? 0;
      if (Date.now() - last < RATE_LIMIT_MS) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Aguarde um minuto antes de enviar outra avaliação." });
      }
      recentSubmissions.set(key, Date.now());
      try {
        return await createSiteReview({ name: input.name, rating: input.rating, comment: "", source: "site" });
      } catch {
        recentSubmissions.delete(key);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Não foi possível registrar agora. Tente novamente mais tarde." });
      }
    }),
  }),
  adminReviews: router({
    list: adminProcedure.query(() => listSiteReviews()),
    update: adminProcedure.input(z.object({ id: z.number().int().positive(), data: adminReviewInput })).mutation(({ input }) => updateSiteReview(input.id, input.data)),
    remove: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteSiteReview(input.id)),
  }),
  metrics: router({
    track: publicProcedure.input(z.object({ kind: z.enum(["pageViews", "whatsappClicks", "quoteRequests", "galleryViews"]) })).mutation(({ input }) => recordSiteMetric(input.kind)),
    summary: adminProcedure.query(() => getSiteMetrics()),
  }),
  gallery: router({
    list: publicProcedure.query(() => listSiteGallery(false)),
    adminList: adminProcedure.query(() => listSiteGallery(true)),
    update: adminProcedure.input(z.object({ id: z.number().int().positive(), data: z.object({ src: z.string().url().or(z.string().startsWith("/")), title: z.string().trim().min(2).max(160), description: z.string().trim().min(4).max(1200), sortOrder: z.number().int().min(0), active: z.number().int().min(0).max(1) }) })).mutation(({ input }) => updateSiteGallery(input.id, input.data)),
    remove: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteSiteGallery(input.id)),
  }),
});

export type AppRouter = typeof appRouter;
