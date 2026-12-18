"use client";

import { useState } from "react";
import { genererRapport } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AlerteCitation } from "@/domain/citations";
import { TRANSCRIPTION_MAX, TRANSCRIPTION_MIN, type Rapport } from "@/domain/schemas/rapport";
import { ErreurChamp, ErreurFormulaire } from "./Champ";
import { useSoumission } from "./use-soumission";

type Props = {
  candidatId: string;
  restantes: number;
  onGenere: (rapport: Rapport, alertes: AlerteCitation[]) => void;
};

/** Transcription collée → rapport IA pré-remplissant le formulaire ; en cas d'échec, le formulaire reste utilisable à la main. */
export function GenerateurRapport({ candidatId, restantes: initiales, onGenere }: Props) {
  const { enCours, soumettre, echec } = useSoumission();
  const [transcription, setTranscription] = useState("");
  const [restantes, setRestantes] = useState(initiales);
  const longueur = transcription.trim().length;
  const valide = longueur >= TRANSCRIPTION_MIN && longueur <= TRANSCRIPTION_MAX;
  const pluriel = restantes > 1 ? "s" : "";

  return (
    <section className="space-y-2 rounded-lg border p-3">
      <ErreurFormulaire echec={echec} />
      <label htmlFor="transcription" className="text-sm font-medium">
        Transcription de l&apos;entretien
      </label>
      <Textarea
        id="transcription"
        rows={6}
        placeholder="Collez la transcription ici…"
        value={transcription}
        onChange={(e) => setTranscription(e.target.value)}
      />
      <ErreurChamp nom="transcription" erreur={longueur > TRANSCRIPTION_MAX ? `${TRANSCRIPTION_MAX} caractères maximum` : undefined} />
      <p className="text-xs text-muted-foreground">
        {longueur} / {TRANSCRIPTION_MIN} à {TRANSCRIPTION_MAX} caractères · {restantes} génération{pluriel} restante{pluriel}
      </p>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full"
        disabled={enCours || !valide || restantes === 0}
        onClick={() =>
          soumettre(
            () => genererRapport(candidatId, transcription),
            (r) => {
              setRestantes(r.restantes);
              onGenere(r.rapport, r.alertes);
            },
          )
        }
      >
        {enCours ? "Génération…" : "Générer le rapport"}
      </Button>
    </section>
  );
}
