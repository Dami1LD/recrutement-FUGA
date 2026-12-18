"use client";

import { useState } from "react";
import { enregistrerDebrief } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Contrat } from "@/domain/types/contrat";
import { Champ, ErreurChamp, ErreurFormulaire, ariaChamp } from "./Champ";
import { lireNombre, lireTexte } from "./saisie";
import { useSoumission } from "./use-soumission";

type Decision = "oui" | "non";

/** Seuls les champs applicables au contrat sont affichés, donc envoyés (le serveur rejette les autres). */
function saisieDebrief(decision: Decision | null, contrat: Contrat, data: FormData) {
  if (decision === null) return {};
  const explication = lireTexte(data, "explication");
  if (decision === "non") return { decision: false, explication };
  return {
    decision: true,
    explication,
    dateDebut: lireTexte(data, "dateDebut"),
    ...(contrat !== "cdi" && { dateFin: lireTexte(data, "dateFin") }),
    ...(contrat === "extra" && { heuresSemaine: lireNombre(data, "heuresSemaine") }),
  };
}

type Props = { candidatId: string; contrat: Contrat };

export function DebriefForm({ candidatId, contrat }: Props) {
  const { enCours, soumettre, echec, erreur } = useSoumission();
  const [decision, setDecision] = useState<Decision | null>(null);

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const saisie = saisieDebrief(decision, contrat, new FormData(e.currentTarget));
        soumettre(() => enregistrerDebrief(candidatId, saisie));
      }}
    >
      <ErreurFormulaire echec={echec} />
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Embauche ?</legend>
        <div className="flex gap-4">
          {(["oui", "non"] as const).map((valeur) => (
            <label key={valeur} className="flex items-center gap-2 text-sm">
              <input type="radio" name="decision" value={valeur} checked={decision === valeur} onChange={() => setDecision(valeur)} />
              {valeur === "oui" ? "Oui" : "Non"}
            </label>
          ))}
        </div>
        <ErreurChamp nom="decision" erreur={erreur("decision")} />
      </fieldset>
      <Champ nom="explication" label="Explication" erreur={erreur("explication")}>
        <Textarea {...ariaChamp("explication", erreur("explication"))} rows={3} />
      </Champ>
      {decision === "oui" && (
        <>
          <Champ nom="dateDebut" label="Début du contrat" erreur={erreur("dateDebut")}>
            <Input {...ariaChamp("dateDebut", erreur("dateDebut"))} type="date" />
          </Champ>
          {contrat !== "cdi" && (
            <Champ nom="dateFin" label="Fin du contrat" erreur={erreur("dateFin")}>
              <Input {...ariaChamp("dateFin", erreur("dateFin"))} type="date" />
            </Champ>
          )}
          {contrat === "extra" && (
            <Champ nom="heuresSemaine" label="Heures par semaine (1 à 48)" erreur={erreur("heuresSemaine")}>
              <Input {...ariaChamp("heuresSemaine", erreur("heuresSemaine"))} type="number" inputMode="numeric" min={1} max={48} step={1} />
            </Champ>
          )}
        </>
      )}
      <Button type="submit" size="lg" className="h-11 w-full" disabled={enCours || decision === null}>
        {enCours ? "Enregistrement…" : "Enregistrer le débrief"}
      </Button>
    </form>
  );
}
