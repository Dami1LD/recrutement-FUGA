"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DomainError, champsDepuisZod } from "@/domain/errors";
import { essaiSaisieSchema } from "@/domain/schemas/essai";
import { rapportSchema } from "@/domain/schemas/rapport";
import { getRole } from "@/server/role";
import { safeAction, type ActionResult } from "@/server/safe-action";
import * as entretien from "@/server/services/entretien";
import * as essai from "@/server/services/essai";

function rafraichir(id: string): void {
  revalidatePath(`/candidats/${id}`);
  revalidatePath("/");
}

/** Rapport corrigé + essai (saisies brutes du formulaire) : APPEL_RH → ESSAI_PLANIFIE. */
export async function validerEntretien(id: string, rapport: unknown, saisieEssai: unknown): Promise<ActionResult<null>> {
  return safeAction("entretien_valide", async () => {
    const candidatId = z.uuid().parse(id);
    const r = rapportSchema.safeParse(rapport);
    const e = essaiSaisieSchema(new Date()).safeParse(saisieEssai);
    if (!r.success || !e.success) {
      const issues = [...(r.success ? [] : r.error.issues), ...(e.success ? [] : e.error.issues)];
      throw new DomainError("VALIDATION", "Formulaire invalide", champsDepuisZod(issues));
    }
    await entretien.valider(await getRole(), candidatId, r.data, e.data);
    rafraichir(candidatId);
    return null;
  });
}

export async function modifierEssai(id: string, saisieEssai: unknown): Promise<ActionResult<null>> {
  return safeAction("essai_modifie", async () => {
    const candidatId = z.uuid().parse(id);
    const e = essaiSaisieSchema(new Date()).parse(saisieEssai);
    await essai.modifier(await getRole(), candidatId, e);
    rafraichir(candidatId);
    return null;
  });
}
