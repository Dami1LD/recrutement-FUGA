"use client";

import { refuser } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Champ, ErreurFormulaire, ariaChamp } from "./Champ";
import { lireTexte } from "./saisie";
import { useSoumission } from "./use-soumission";

/** Refus à n'importe quelle étape non finale : le motif est obligatoire. */
export function RefusForm({ candidatId }: { candidatId: string }) {
  const { enCours, soumettre, echec, erreur } = useSoumission();
  return (
    <details className="rounded-lg border p-3" open={Boolean(echec)}>
      <summary className="cursor-pointer text-sm font-medium text-destructive">Refuser ce candidat</summary>
      <form
        noValidate
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const motif = lireTexte(new FormData(e.currentTarget), "motif");
          soumettre(() => refuser(candidatId, { motif }));
        }}
      >
        <ErreurFormulaire echec={echec} />
        <Champ nom="motif" label="Motif du refus" erreur={erreur("motif")}>
          <Textarea {...ariaChamp("motif", erreur("motif"))} rows={2} />
        </Champ>
        <Button type="submit" variant="destructive" className="h-10 w-full" disabled={enCours}>
          {enCours ? "Refus…" : "Confirmer le refus"}
        </Button>
      </form>
    </details>
  );
}
