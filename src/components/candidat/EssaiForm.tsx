"use client";

import { modifierEssai } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { ErreurFormulaire } from "./Champ";
import { EssaiFields, lireEssai, type SaisieEssai } from "./EssaiFields";
import { useSoumission } from "./use-soumission";

type Props = { candidatId: string; defaut: SaisieEssai };

/** Modification des horaires d'un essai planifié (remet le rappel Slack à zéro). */
export function EssaiForm({ candidatId, defaut }: Props) {
  const { enCours, soumettre, echec, erreur } = useSoumission();

  return (
    <form
      key={`${defaut.debut}|${defaut.fin}`}
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const saisie = lireEssai(e.currentTarget);
        soumettre(() => modifierEssai(candidatId, saisie));
      }}
    >
      <ErreurFormulaire echec={echec} />
      <EssaiFields defaut={defaut} erreur={erreur} />
      <Button type="submit" variant="outline" className="h-10 w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Modifier l'essai"}
      </Button>
    </form>
  );
}
