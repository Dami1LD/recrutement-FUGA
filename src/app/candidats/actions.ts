"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DomainError, champsDepuisZod } from "@/domain/errors";
import { candidatSchema } from "@/domain/schemas/candidat";
import { ROLES } from "@/domain/types/role";
import { validerCv } from "@/domain/validators/cv";
import { ecrireRole, getRole } from "@/server/role";
import { safeAction, type ActionResult } from "@/server/safe-action";
import { creer } from "@/server/services/candidats";

export async function setRole(formData: FormData): Promise<void> {
  const role = z.enum(ROLES).parse(formData.get("role"));
  await ecrireRole(role);
  revalidatePath("/", "layout");
}

/** État du formulaire : résultat + valeurs saisies (React vide les champs après l'action). */
export type CreerCandidatState = (ActionResult<never> & { values: Record<string, string> }) | null;

async function lireCv(formData: FormData): Promise<{ octets: Uint8Array | null; erreur: string | null }> {
  const fichier = formData.get("cv");
  if (!(fichier instanceof File) || fichier.size === 0) return { octets: null, erreur: null };
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const erreur = validerCv({ mime: fichier.type, taille: fichier.size, octets });
  return { octets: erreur ? null : octets, erreur };
}

export async function creerCandidat(_prev: CreerCandidatState, formData: FormData): Promise<CreerCandidatState> {
  const values = Object.fromEntries([...formData].filter((e): e is [string, string] => typeof e[1] === "string"));

  const resultat = await safeAction("candidat_cree", async () => {
    const role = await getRole();
    const fiche = candidatSchema.safeParse(values);
    const cv = await lireCv(formData);
    const champs = {
      ...(fiche.success ? {} : champsDepuisZod(fiche.error.issues)),
      ...(cv.erreur ? { cv: cv.erreur } : {}),
    };
    if (!fiche.success || cv.erreur) throw new DomainError("VALIDATION", "Formulaire invalide", champs);
    return creer(role, fiche.data, cv.octets);
  });

  if (resultat.ok) {
    revalidatePath("/");
    redirect(`/candidats/${resultat.data.id}${resultat.data.cvEnregistre ? "" : "?cv=echec"}`);
  }
  return { ...resultat, values };
}
