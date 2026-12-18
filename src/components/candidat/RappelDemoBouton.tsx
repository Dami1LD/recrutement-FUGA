"use client";

import { envoyerRappelDemo } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { ErreurFormulaire } from "./Champ";
import { useSoumission } from "./use-soumission";

/** Démo : envoie le rappel Slack sans attendre la fenêtre de 2 h. */
export function RappelDemoBouton({ candidatId }: { candidatId: string }) {
  const { enCours, soumettre, echec } = useSoumission();
  return (
    <div className="space-y-2">
      <ErreurFormulaire echec={echec} />
      <Button type="button" variant="outline" className="h-10 w-full" disabled={enCours} onClick={() => soumettre(() => envoyerRappelDemo(candidatId))}>
        {enCours ? "Envoi…" : "Envoyer le rappel maintenant (démo)"}
      </Button>
    </div>
  );
}
