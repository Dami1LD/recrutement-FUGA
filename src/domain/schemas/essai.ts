import { z } from "zod";

export const essaiSchema = (now: Date) =>
  z.object({ debut: z.date(), fin: z.date() }).superRefine((e, ctx) => {
    if (e.debut.getTime() <= now.getTime()) {
      ctx.addIssue({ code: "custom", path: ["debut"], message: "L'essai doit être dans le futur" });
    }
    if (e.fin.getTime() <= e.debut.getTime()) {
      ctx.addIssue({ code: "custom", path: ["fin"], message: "La fin doit suivre le début" });
    }
  });
