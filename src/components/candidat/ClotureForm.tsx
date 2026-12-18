"use client";

import { validerRH } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { ErreurFormulaire } from "./Champ";
import { useSoumission } from "./use-soumission";

/** Débrief négatif : la clôture RH passe la fiche en REFUSE, sans fiche Payfit. */
export function ClotureForm({ candidatId }: { candidatId: string }) {
  const { enCours, soumettre, echec } = useSoumission();
  return (
    <div className="space-y-3">
      <ErreurFormulaire echec={echec} />
      <Button className="h-11 w-full" disabled={enCours} onClick={() => soumettre(() => validerRH(candidatId))}>
        {enCours ? "Clôture…" : "Valider la clôture (refus)"}
      </Button>
    </div>
  );
}
