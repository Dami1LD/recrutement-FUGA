"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DomainError, champsDepuisZod } from "@/domain/errors";
import { essaiSaisieSchema } from "@/domain/schemas/essai";
import { audioSchema, typeAudio } from "@/domain/schemas/audio";
import { rapportSchema, transcriptionSchema } from "@/domain/schemas/rapport";
import { refusSchema } from "@/domain/schemas/refus";
import { getRole } from "@/server/role";
import { safeAction, type ActionResult } from "@/server/safe-action";
import * as debrief from "@/server/services/debrief";
import * as entretien from "@/server/services/entretien";
import * as essai from "@/server/services/essai";
import * as rappels from "@/server/services/rappels";
import * as refus from "@/server/services/refus";
import * as validation from "@/server/services/validation";

function rafraichir(id: string): void {
  revalidatePath(`/candidats/${id}`);
  revalidatePath("/");
}

/** Rapport IA depuis une transcription, sans transition : la version brute est conservée, le rapport validé reste celui de l'humain (`validerEntretien`). */
export async function genererRapport(id: string, transcription: unknown): Promise<ActionResult<entretien.RapportGenere>> {
  return safeAction("rapport_genere", async () => {
    const candidatId = z.uuid().parse(id);
    return entretien.generer(await getRole(), candidatId, transcriptionSchema.parse(transcription));
  });
}

/** Transcrit un enregistrement (FormData { audio }) ; l'audio n'est ni stocké ni loggé. Ne touche pas au quota par candidat. */
export async function transcrireAudio(id: string, formData: FormData): Promise<ActionResult<{ texte: string }>> {
  return safeAction("audio_transcrit", async () => {
    const candidatId = z.uuid().parse(id);
    const audio = audioSchema.safeParse(formData.get("audio"));
    // Message explicite : une issue Zod sans chemin ne serait rattachée à aucun champ affiché.
    if (!audio.success) throw new DomainError("VALIDATION", audio.error.issues[0].message);
    const octets = new Uint8Array(await audio.data.arrayBuffer());
    return { texte: await entretien.transcrire(await getRole(), candidatId, octets, typeAudio(audio.data.type, audio.data.name)!) };
  });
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

/** Démo : envoie le rappel Slack tout de suite, sans condition de fenêtre (ouvert aux deux rôles). */
export async function envoyerRappelDemo(id: string): Promise<ActionResult<{ envoye: true }>> {
  return safeAction("rappel_demo", async () => {
    const candidatId = z.uuid().parse(id);
    await rappels.envoyer(candidatId);
    rafraichir(candidatId);
    return { envoye: true as const };
  });
}

/** Le schéma dépend du contrat et de l'essai : le service le construit depuis la base. */
export async function enregistrerDebrief(id: string, saisie: unknown): Promise<ActionResult<null>> {
  return safeAction("debrief_enregistre", async () => {
    const candidatId = z.uuid().parse(id);
    await debrief.enregistrer(await getRole(), candidatId, saisie);
    rafraichir(candidatId);
    return null;
  });
}

/** Débrief positif : infos administratives → VALIDE_RH. Débrief négatif : clôture → REFUSE (saisie ignorée). */
export async function validerRH(id: string, saisieAdmin?: unknown): Promise<ActionResult<null>> {
  return safeAction("validation_rh", async () => {
    const candidatId = z.uuid().parse(id);
    await validation.validerRH(await getRole(), candidatId, saisieAdmin);
    rafraichir(candidatId);
    return null;
  });
}

export async function refuser(id: string, saisie: unknown): Promise<ActionResult<null>> {
  return safeAction("refus", async () => {
    const candidatId = z.uuid().parse(id);
    const { motif } = refusSchema.parse(saisie);
    await refus.refuser(await getRole(), candidatId, motif);
    rafraichir(candidatId);
    return null;
  });
}
