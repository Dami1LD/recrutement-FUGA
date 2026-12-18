import { z } from "zod";
import { datetimeLocalVersUtc } from "../dates";

export const essaiSchema = (now: Date) =>
  z.object({ debut: z.date(), fin: z.date() }).superRefine((e, ctx) => {
    if (e.debut.getTime() <= now.getTime()) {
      ctx.addIssue({ code: "custom", path: ["debut"], message: "L'essai doit être dans le futur" });
    }
    if (e.fin.getTime() <= e.debut.getTime()) {
      ctx.addIssue({ code: "custom", path: ["fin"], message: "La fin doit suivre le début" });
    }
  });

const saisieDatetime = z.string().transform((valeur, ctx) => {
  const date = datetimeLocalVersUtc(valeur);
  if (!date) {
    ctx.addIssue({ code: "custom", message: "Date et heure invalides" });
    return z.NEVER;
  }
  return date;
});

/** Saisie de formulaire (datetime-local, heure de Paris) → essai validé avec des instants UTC. */
export const essaiSaisieSchema = (now: Date) =>
  z.object({ debut: saisieDatetime, fin: saisieDatetime }).pipe(essaiSchema(now));
export type EssaiInput = z.output<ReturnType<typeof essaiSaisieSchema>>;
