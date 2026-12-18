"use client";

import { enregistrerDebrief } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Contrat } from "@/domain/types/contrat";
import { Champ, ErreurFormulaire, ariaChamp } from "./Champ";
import { lireNombre, lireTexte } from "./saisie";
import { useSoumission } from "./use-soumission";

/** Seuls les champs applicables au contrat sont affichés, donc envoyés (le serveur rejette les autres). */
function saisieDebrief(contrat: Contrat, data: FormData) {
  return {
    decision: true,
    explication: lireTexte(data, "explication"),
    dateDebut: lireTexte(data, "dateDebut"),
    ...(contrat !== "cdi" && { dateFin: lireTexte(data, "dateFin") }),
    ...(contrat === "extra" && { heuresSemaine: lireNombre(data, "heuresSemaine") }),
  };
}

type Props = { candidatId: string; contrat: Contrat };

export function DebriefForm({ candidatId, contrat }: Props) {
  const { enCours, soumettre, echec, erreur } = useSoumission();

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const saisie = saisieDebrief(contrat, new FormData(e.currentTarget));
        soumettre(() => enregistrerDebrief(candidatId, saisie));
      }}
    >
      <ErreurFormulaire echec={echec} />
      <Champ nom="explication" label="Explication" erreur={erreur("explication")}>
        <Textarea {...ariaChamp("explication", erreur("explication"))} rows={3} />
      </Champ>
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
      <Button type="submit" size="lg" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer le débrief (embauche)"}
      </Button>
    </form>
  );
}
